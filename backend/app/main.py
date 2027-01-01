import asyncio
import json
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr

from app.config import CORS_ORIGINS, MODEL_LARGE, MODEL_SMALL
from app.database import db_session, init_db
from app.security import (
    build_caller_fingerprint,
    create_jwt,
    decode_jwt,
    enforce_rate_limit,
    generate_virtual_key,
    hash_password,
    sha256_hex,
    verify_password,
)
from app.services import groq_service, hindsight_service
from app.services.token_counter import compare_models, count_tokens, estimate_cost

app = FastAPI(title="Token Intelligence Agent", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


# --- Auth Dependencies ---
def get_current_user(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.split(" ", 1)[1].strip()
    return decode_jwt(token)


def require_lead(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if user.get("role") != "lead":
        raise HTTPException(status_code=403, detail="Org Lead role required")
    return user


def resolve_virtual_key(raw_key: str) -> Dict[str, Any]:
    key_hash = sha256_hex(raw_key)
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT vk.*, o.hindsight_bank_id, o.system_prompt, o.name AS org_name
            FROM virtual_keys vk
            JOIN organizations o ON o.id = vk.org_id
            WHERE vk.key_hash = ?
            """,
            (key_hash,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Invalid virtual key")
    if not row["is_active"]:
        raise HTTPException(status_code=403, detail="Virtual key is revoked")
    return dict(row)


# --- Pydantic Schemas ---
class RegisterOrgIn(BaseModel):
    org_name: str
    email: EmailStr
    password: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class OrgSettingsIn(BaseModel):
    bot_name: Optional[str] = None
    system_prompt: Optional[str] = None
    warn_threshold_usd: Optional[float] = None


class CreateKeyIn(BaseModel):
    engineer_label: str
    monthly_cap_usd: float = 25.0
    allowed_models: List[str] = [MODEL_SMALL, MODEL_LARGE]


class PreflightIn(BaseModel):
    prompt: str
    requested_model: str = MODEL_LARGE


class ChatExecuteIn(BaseModel):
    prompt: str
    requested_model: str = MODEL_LARGE
    selected_model: str = MODEL_SMALL
    virtual_key_id: Optional[int] = None
    max_tokens: int = 1024


class FeedbackIn(BaseModel):
    outcome: str  # "passed" | "failed"


class OpenAIChatIn(BaseModel):
    model: str = MODEL_LARGE
    messages: List[Dict[str, str]]
    max_tokens: Optional[int] = 1024


# --- Health ---
@app.get("/health")
def health():
    return {"status": "ok", "service": "token-intelligence-agent"}


# --- Auth & Org ---
@app.post("/api/auth/register-org")
def register_org(body: RegisterOrgIn):
    with db_session() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (body.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        cur = conn.execute(
            "INSERT INTO organizations (name, hindsight_bank_id) VALUES (?, ?)",
            (body.org_name, f"org_tmp_{sha256_hex(body.email)[:8]}"),
        )
        org_id = cur.lastrowid
        bank_id = f"org_{org_id}"
        conn.execute("UPDATE organizations SET hindsight_bank_id = ? WHERE id = ?", (bank_id, org_id))

        pw_hash = hash_password(body.password)
        u_cur = conn.execute(
            "INSERT INTO users (org_id, email, password_hash, role) VALUES (?, ?, ?, 'lead')",
            (org_id, body.email, pw_hash),
        )
        user_id = u_cur.lastrowid

    token = create_jwt(user_id, org_id, body.email, "lead")
    return {"access_token": token, "org_id": org_id, "bank_id": bank_id, "role": "lead"}


@app.post("/api/auth/login")
def login(body: LoginIn):
    with db_session() as conn:
        user = conn.execute("SELECT * FROM users WHERE email = ?", (body.email,)).fetchone()
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_jwt(user["id"], user["org_id"], user["email"], user["role"])
    return {"access_token": token, "org_id": user["org_id"], "role": user["role"]}


@app.get("/api/org/settings")
def get_org_settings(user: Dict[str, Any] = Depends(get_current_user)):
    with db_session() as conn:
        org = conn.execute("SELECT * FROM organizations WHERE id = ?", (user["org_id"],)).fetchone()
    if not org:
        raise HTTPException(status_code=404, detail="Org not found")
    return dict(org)


@app.put("/api/org/settings")
def update_org_settings(body: OrgSettingsIn, user: Dict[str, Any] = Depends(require_lead)):
    with db_session() as conn:
        org = conn.execute("SELECT * FROM organizations WHERE id = ?", (user["org_id"],)).fetchone()
        if not org:
            raise HTTPException(status_code=404, detail="Org not found")
        conn.execute(
            """
            UPDATE organizations
            SET bot_name = ?, system_prompt = ?, warn_threshold_usd = ?
            WHERE id = ?
            """,
            (
                body.bot_name if body.bot_name is not None else org["bot_name"],
                body.system_prompt if body.system_prompt is not None else org["system_prompt"],
                body.warn_threshold_usd if body.warn_threshold_usd is not None else org["warn_threshold_usd"],
                user["org_id"],
            ),
        )
        updated = conn.execute("SELECT * FROM organizations WHERE id = ?", (user["org_id"],)).fetchone()
    return dict(updated)


# --- Virtual Keys (Lead Only) ---
@app.get("/api/keys")
def list_keys(user: Dict[str, Any] = Depends(get_current_user)):
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, org_id, engineer_label, key_prefix, monthly_cap_usd, spent_usd,
                   allowed_models_json, is_active, created_at
            FROM virtual_keys WHERE org_id = ? ORDER BY id DESC
            """,
            (user["org_id"],),
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/keys")
def create_key(body: CreateKeyIn, user: Dict[str, Any] = Depends(require_lead)):
    raw_key, key_prefix, key_hash = generate_virtual_key()
    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO virtual_keys (org_id, engineer_label, key_prefix, key_hash, monthly_cap_usd, allowed_models_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                user["org_id"],
                body.engineer_label,
                key_prefix,
                key_hash,
                body.monthly_cap_usd,
                json.dumps(body.allowed_models),
            ),
        )
        key_id = cur.lastrowid
    return {
        "id": key_id,
        "engineer_label": body.engineer_label,
        "key_prefix": key_prefix,
        "raw_key": raw_key,  # Returned once only
        "monthly_cap_usd": body.monthly_cap_usd,
        "is_active": 1,
    }


@app.patch("/api/keys/{key_id}/toggle")
def toggle_key(key_id: int, user: Dict[str, Any] = Depends(require_lead)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT id, is_active FROM virtual_keys WHERE id = ? AND org_id = ?",
            (key_id, user["org_id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Virtual key not found")
        new_state = 0 if row["is_active"] else 1
        conn.execute("UPDATE virtual_keys SET is_active = ? WHERE id = ?", (new_state, key_id))
    return {"id": key_id, "is_active": new_state}


# --- Core 4-Step Agentic Loop ---
@app.post("/api/preflight")
async def preflight(body: PreflightIn, user: Dict[str, Any] = Depends(get_current_user)):
    org_id = user["org_id"]
    with db_session() as conn:
        org = conn.execute("SELECT hindsight_bank_id FROM organizations WHERE id = ?", (org_id,)).fetchone()
    bank_id = org["hindsight_bank_id"]

    # Step 1: Local exact token estimation
    input_tokens = count_tokens(body.prompt)

    # Step 2: Hindsight recall
    mem = await hindsight_service.recall(org_id, bank_id, body.prompt)

    # Step 3: Cost comparison & routing recommendation
    comparison = compare_models(input_tokens, mem["predicted_output_tokens"])
    recommended_model = MODEL_SMALL if (mem["small_model_passed"] and not mem["loop_risk"]) else MODEL_LARGE

    return {
        "input_tokens": input_tokens,
        "predicted_output_tokens": mem["predicted_output_tokens"],
        "prompt_sha256": sha256_hex(body.prompt),
        "loop_risk": mem["loop_risk"],
        "warning": mem["warning"],
        "small_model_passed": mem["small_model_passed"],
        "recommended_model": recommended_model,
        "comparison": comparison,
        "memories": mem["memories"],
        "memory_mode": mem["mode"],
    }


@app.post("/api/chat/execute")
async def chat_execute(
    body: ChatExecuteIn,
    request: Request,
    response: Response,
    user: Dict[str, Any] = Depends(get_current_user),
):
    org_id = user["org_id"]
    enforce_rate_limit(f"user:{user['sub']}")

    with db_session() as conn:
        org = conn.execute("SELECT * FROM organizations WHERE id = ?", (org_id,)).fetchone()
        vk = None
        if body.virtual_key_id:
            vk = conn.execute(
                "SELECT * FROM virtual_keys WHERE id = ? AND org_id = ?",
                (body.virtual_key_id, org_id),
            ).fetchone()
            if vk and vk["spent_usd"] >= vk["monthly_cap_usd"]:
                raise HTTPException(status_code=402, detail="Monthly budget cap exceeded for this virtual key.")

    bank_id = org["hindsight_bank_id"]
    prompt_hash = sha256_hex(body.prompt)
    response.headers["X-Payload-SHA256"] = prompt_hash
    client_ip = request.client.host if request.client else "unknown"
    fp = build_caller_fingerprint(user.get("email", "user"), request.headers.get("user-agent", ""), client_ip)

    messages = [
        {"role": "system", "content": org["system_prompt"]},
        {"role": "user", "content": body.prompt},
    ]
    result = await groq_service.chat_completion(body.selected_model, messages, max_tokens=body.max_tokens)

    in_tok = result["prompt_tokens"] or count_tokens(body.prompt)
    out_tok = result["completion_tokens"]
    baseline_cost = estimate_cost(MODEL_LARGE, in_tok, out_tok)
    actual_cost = estimate_cost(body.selected_model, in_tok, out_tok)
    saved_usd = round(max(0.0, baseline_cost - actual_cost), 6)

    with db_session() as conn:
        cur = conn.execute(
            """
            INSERT INTO request_logs (
                org_id, virtual_key_id, prompt_sha256, caller_fingerprint,
                input_tokens, predicted_output_tokens, actual_output_tokens,
                requested_model, routed_model, baseline_cost_usd, actual_cost_usd,
                saved_usd, loop_risk_flag, outcome_status, prompt_preview
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                org_id,
                body.virtual_key_id,
                prompt_hash,
                fp,
                in_tok,
                out_tok,
                out_tok,
                body.requested_model,
                body.selected_model,
                baseline_cost,
                actual_cost,
                saved_usd,
                1 if out_tok > 900 else 0,
                body.prompt[:120],
            ),
        )
        log_id = cur.lastrowid
        if body.virtual_key_id:
            conn.execute(
                "UPDATE virtual_keys SET spent_usd = spent_usd + ? WHERE id = ?",
                (actual_cost, body.virtual_key_id),
            )

    # Step 4: Retain meaningful events asynchronously
    if saved_usd > 0 or out_tok > 900:
        asyncio.create_task(
            hindsight_service.retain(
                org_id,
                bank_id,
                f"Model {body.selected_model} handled prompt ({in_tok} in / {out_tok} out, saved ${saved_usd:.5f}): {body.prompt[:80]}",
                {"engineer_id": user.get("email"), "model": body.selected_model, "outcome": "pending"},
            )
        )

    return {
        "log_id": log_id,
        "reply": result["content"],
        "model": body.selected_model,
        "input_tokens": in_tok,
        "output_tokens": out_tok,
        "actual_cost_usd": actual_cost,
        "saved_usd": saved_usd,
        "latency_ms": result["latency_ms"],
        "payload_sha256": prompt_hash,
        "mode": result["mode"],
    }


@app.post("/api/chat/{log_id}/feedback")
async def chat_feedback(log_id: int, body: FeedbackIn, user: Dict[str, Any] = Depends(get_current_user)):
    if body.outcome not in ("passed", "failed"):
        raise HTTPException(status_code=400, detail="Outcome must be 'passed' or 'failed'")
    org_id = user["org_id"]
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM request_logs WHERE id = ? AND org_id = ?", (log_id, org_id)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Request log not found")
        org = conn.execute("SELECT hindsight_bank_id FROM organizations WHERE id = ?", (org_id,)).fetchone()
        conn.execute("UPDATE request_logs SET outcome_status = ? WHERE id = ?", (body.outcome, log_id))

    note = f"Outcome '{body.outcome}' for model {row['routed_model']} on prompt: {row['prompt_preview']}"
    await hindsight_service.retain(
        org_id,
        org["hindsight_bank_id"],
        note,
        {"engineer_id": user.get("email"), "model": row["routed_model"], "outcome": body.outcome},
    )
    return {"log_id": log_id, "outcome_status": body.outcome}


# --- OpenAI-Compatible Proxy Endpoint (Cursor / Claude Code / OpenCode) ---
@app.post("/v1/chat/completions")
async def openai_proxy(
    body: OpenAIChatIn,
    request: Request,
    response: Response,
    authorization: Optional[str] = Header(default=None),
):
    if not authorization or not authorization.startswith("Bearer tok_eng_"):
        raise HTTPException(status_code=401, detail="Expected Authorization: Bearer tok_eng_...")
    raw_key = authorization.split(" ", 1)[1].strip()
    vk = resolve_virtual_key(raw_key)

    enforce_rate_limit(f"vk:{vk['id']}")
    if vk["spent_usd"] >= vk["monthly_cap_usd"]:
        raise HTTPException(status_code=402, detail="Virtual key monthly dollar cap exceeded.")

    prompt_text = "\n".join(m.get("content", "") for m in body.messages)
    prompt_hash = sha256_hex(prompt_text)
    response.headers["X-Payload-SHA256"] = prompt_hash

    client_ip = request.client.host if request.client else "unknown"
    fp = build_caller_fingerprint(vk["engineer_label"], request.headers.get("user-agent", ""), client_ip)

    mem = await hindsight_service.recall(vk["org_id"], vk["hindsight_bank_id"], prompt_text)
    routed_model = MODEL_SMALL if (mem["small_model_passed"] and not mem["loop_risk"]) else body.model

    result = await groq_service.chat_completion(routed_model, body.messages, max_tokens=body.max_tokens or 1024)
    in_tok = result["prompt_tokens"] or count_tokens(prompt_text)
    out_tok = result["completion_tokens"]
    baseline_cost = estimate_cost(MODEL_LARGE, in_tok, out_tok)
    actual_cost = estimate_cost(routed_model, in_tok, out_tok)
    saved_usd = round(max(0.0, baseline_cost - actual_cost), 6)

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO request_logs (
                org_id, virtual_key_id, prompt_sha256, caller_fingerprint,
                input_tokens, predicted_output_tokens, actual_output_tokens,
                requested_model, routed_model, baseline_cost_usd, actual_cost_usd,
                saved_usd, loop_risk_flag, outcome_status, prompt_preview
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
            """,
            (
                vk["org_id"],
                vk["id"],
                prompt_hash,
                fp,
                in_tok,
                mem["predicted_output_tokens"],
                out_tok,
                body.model,
                routed_model,
                baseline_cost,
                actual_cost,
                saved_usd,
                1 if mem["loop_risk"] else 0,
                prompt_text[:120],
            ),
        )
        conn.execute("UPDATE virtual_keys SET spent_usd = spent_usd + ? WHERE id = ?", (actual_cost, vk["id"]))

    return result["raw"]


# --- Analytics & Memory ---
@app.get("/api/analytics/summary")
def analytics_summary(user: Dict[str, Any] = Depends(get_current_user)):
    org_id = user["org_id"]
    with db_session() as conn:
        totals = conn.execute(
            """
            SELECT COUNT(*) as total_requests,
                   COALESCE(SUM(baseline_cost_usd), 0) as baseline_usd,
                   COALESCE(SUM(actual_cost_usd), 0) as spent_usd,
                   COALESCE(SUM(saved_usd), 0) as saved_usd
            FROM request_logs WHERE org_id = ?
            """,
            (org_id,),
        ).fetchone()
        series = conn.execute(
            """
            SELECT id, routed_model, baseline_cost_usd, actual_cost_usd, saved_usd, outcome_status, created_at
            FROM request_logs WHERE org_id = ? ORDER BY id DESC LIMIT 30
            """,
            (org_id,),
        ).fetchall()
    return {
        "totals": dict(totals),
        "series": list(reversed([dict(r) for r in series])),
    }


@app.get("/api/memory/logs")
def memory_logs(user: Dict[str, Any] = Depends(get_current_user)):
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM memory_events WHERE org_id = ? ORDER BY id DESC LIMIT 50",
            (user["org_id"],),
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/org/reflect")
async def org_reflect(user: Dict[str, Any] = Depends(require_lead)):
    with db_session() as conn:
        org = conn.execute("SELECT hindsight_bank_id FROM organizations WHERE id = ?", (user["org_id"],)).fetchone()
    return await hindsight_service.reflect(user["org_id"], org["hindsight_bank_id"])