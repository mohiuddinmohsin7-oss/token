import json
from typing import Any, Dict, List
import httpx

from app.config import HINDSIGHT_API_KEY, HINDSIGHT_BASE_URL, MODEL_SMALL
from app.database import db_session


async def recall(org_id: int, bank_id: str, prompt: str) -> Dict[str, Any]:
    """
    Calls Hindsight Cloud recall if API key is configured; otherwise queries
    local org-isolated memory_events for deterministic hackathon demos.
    """
    memories: List[Dict[str, Any]] = []

    if HINDSIGHT_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(
                    f"{HINDSIGHT_BASE_URL}/v1/banks/{bank_id}/memories/recall",
                    headers={"Authorization": f"Bearer {HINDSIGHT_API_KEY}"},
                    json={"query": prompt, "top_k": 5},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    memories = data.get("results") or data.get("memories") or []
        except Exception:
            pass

    if not memories:
        with db_session() as conn:
            rows = conn.execute(
                """
                SELECT content, metadata_json, event_type, created_at
                FROM memory_events
                WHERE org_id = ? AND bank_id = ?
                ORDER BY id DESC LIMIT 12
                """,
                (org_id, bank_id),
            ).fetchall()
        prompt_words = {w.lower() for w in prompt.split() if len(w) > 3}
        for r in rows:
            content_l = r["content"].lower()
            overlap = sum(1 for w in prompt_words if w in content_l)
            if overlap > 0 or len(memories) < 3:
                memories.append(
                    {
                        "content": r["content"],
                        "metadata": json.loads(r["metadata_json"] or "{}"),
                        "event_type": r["event_type"],
                        "created_at": r["created_at"],
                        "score": overlap,
                    }
                )

    # Heuristic analysis from recalled memories
    loop_risk = False
    warning_msg = None
    small_model_passed = False
    predicted_output_tokens = max(250, min(1200, len(prompt.split()) * 8))

    for m in memories:
        text = str(m.get("content", "")).lower()
        meta = m.get("metadata") or {}
        if "loop" in text or "retry" in text or meta.get("outcome") == "failed":
            loop_risk = True
            warning_msg = m.get("content")
            predicted_output_tokens = max(predicted_output_tokens, 900)
        if MODEL_SMALL in text or meta.get("model") == MODEL_SMALL:
            if meta.get("outcome") == "passed" or "passed" in text or "succeeded" in text:
                small_model_passed = True

    return {
        "memories": memories[:5],
        "loop_risk": loop_risk,
        "warning": warning_msg,
        "small_model_passed": small_model_passed,
        "predicted_output_tokens": predicted_output_tokens,
        "mode": "cloud" if HINDSIGHT_API_KEY else "local_mock",
    }


async def retain(org_id: int, bank_id: str, content: str, metadata: Dict[str, Any]) -> None:
    """Persist meaningful events locally and to Hindsight Cloud if configured."""
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO memory_events (org_id, bank_id, event_type, content, metadata_json)
            VALUES (?, ?, 'retain', ?, ?)
            """,
            (org_id, bank_id, content, json.dumps(metadata)),
        )

    if HINDSIGHT_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                await client.post(
                    f"{HINDSIGHT_BASE_URL}/v1/banks/{bank_id}/memories/retain",
                    headers={"Authorization": f"Bearer {HINDSIGHT_API_KEY}"},
                    json={"content": content, "metadata": metadata},
                )
        except Exception:
            pass


async def reflect(org_id: int, bank_id: str) -> Dict[str, Any]:
    """On-demand synthesis of org-wide cost & routing lessons."""
    if HINDSIGHT_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{HINDSIGHT_BASE_URL}/v1/banks/{bank_id}/reflect",
                    headers={"Authorization": f"Bearer {HINDSIGHT_API_KEY}"},
                    json={"prompt": "Summarize routing rules, loop risks, and cost-saving lessons."},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    summary = data.get("summary") or json.dumps(data)
                    with db_session() as conn:
                        conn.execute(
                            "INSERT INTO memory_events (org_id, bank_id, event_type, content, metadata_json) VALUES (?, ?, 'reflect', ?, ?)",
                            (org_id, bank_id, summary, json.dumps({"source": "cloud"})),
                        )
                    return {"summary": summary, "mode": "cloud"}
        except Exception:
            pass

    with db_session() as conn:
        stats = conn.execute(
            """
            SELECT COUNT(*) as total,
                   SUM(CASE WHEN loop_risk_flag = 1 THEN 1 ELSE 0 END) as loops,
                   SUM(saved_usd) as saved
            FROM request_logs WHERE org_id = ?
            """,
            (org_id,),
        ).fetchone()
    summary = (
        f"Org Reflection ({stats['total']} requests): "
        f"{stats['loops'] or 0} prompts triggered loop-risk warnings. "
        f"Total estimated savings: ${(stats['saved'] or 0.0):.4f}. "
        f"Rule: Route routine boilerplate/refactors to {MODEL_SMALL}; keep complex multi-file debugging on gpt-oss-120b."
    )
    with db_session() as conn:
        conn.execute(
            "INSERT INTO memory_events (org_id, bank_id, event_type, content, metadata_json) VALUES (?, ?, 'reflect', ?, ?)",
            (org_id, bank_id, summary, json.dumps({"source": "local_mock"})),
        )
    return {"summary": summary, "mode": "local_mock"}