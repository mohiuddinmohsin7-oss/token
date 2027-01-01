import json
from app.config import MODEL_LARGE, MODEL_SMALL
from app.database import db_session, init_db
from app.security import generate_virtual_key, hash_password, sha256_hex


def seed():
    init_db()
    with db_session() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = 'lead@acme.dev'").fetchone()
        if existing:
            print("Demo org already seeded (lead@acme.dev).")
            return

        cur = conn.execute(
            """
            INSERT INTO organizations (name, hindsight_bank_id, system_prompt, bot_name, warn_threshold_usd)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                "Acme Dev Team",
                "org_acme_demo",
                "You are a concise senior software engineer. Prefer minimal diffs and clean code.",
                "Acme Token Intel",
                0.005,
            ),
        )
        org_id = cur.lastrowid

        conn.execute(
            "INSERT INTO users (org_id, email, password_hash, role) VALUES (?, ?, ?, 'lead')",
            (org_id, "lead@acme.dev", hash_password("demo1234")),
        )
        conn.execute(
            "INSERT INTO users (org_id, email, password_hash, role) VALUES (?, ?, ?, 'engineer')",
            (org_id, "eng02@acme.dev", hash_password("demo1234")),
        )

        k1_raw, k1_prefix, k1_hash = generate_virtual_key()
        k2_raw, k2_prefix, k2_hash = generate_virtual_key()

        cur1 = conn.execute(
            """
            INSERT INTO virtual_keys (org_id, engineer_label, key_prefix, key_hash, monthly_cap_usd, spent_usd, allowed_models_json)
            VALUES (?, 'eng_01', ?, ?, 50.0, 1.42, ?)
            """,
            (org_id, k1_prefix, k1_hash, json.dumps([MODEL_SMALL, MODEL_LARGE])),
        )
        cur2 = conn.execute(
            """
            INSERT INTO virtual_keys (org_id, engineer_label, key_prefix, key_hash, monthly_cap_usd, spent_usd, allowed_models_json)
            VALUES (?, 'eng_02', ?, ?, 25.0, 0.88, ?)
            """,
            (org_id, k2_prefix, k2_hash, json.dumps([MODEL_SMALL, MODEL_LARGE])),
        )

        # Sample historical request logs
        logs = [
            (org_id, cur1.lastrowid, "refactor auth helper", 420, 380, MODEL_LARGE, MODEL_SMALL, 0.00041, 0.00021, 0.00020, 0, "passed"),
            (org_id, cur2.lastrowid, "debug async websocket loop", 1200, 1600, MODEL_LARGE, MODEL_LARGE, 0.00153, 0.00153, 0.0, 1, "failed"),
            (org_id, cur1.lastrowid, "write pytest unit tests", 510, 490, MODEL_LARGE, MODEL_SMALL, 0.00052, 0.00026, 0.00026, 0, "passed"),
        ]
        for l in logs:
            conn.execute(
                """
                INSERT INTO request_logs (
                    org_id, virtual_key_id, prompt_sha256, caller_fingerprint,
                    input_tokens, predicted_output_tokens, actual_output_tokens,
                    requested_model, routed_model, baseline_cost_usd, actual_cost_usd,
                    saved_usd, loop_risk_flag, outcome_status, prompt_preview
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    l[0], l[1], sha256_hex(l[2]), "seedfp01",
                    l[3], l[4], l[4], l[5], l[6], l[7], l[8], l[9], l[10], l[11], l[2]
                ),
            )

        # Sample Hindsight memories
        memories = [
            ("retain", f"Similar pytest/unit-test prompts succeeded reliably on {MODEL_SMALL} (passed).", {"model": MODEL_SMALL, "outcome": "passed"}),
            ("retain", "Similar async websocket debugging prompts looped 6 times and failed on small models.", {"model": MODEL_SMALL, "outcome": "failed"}),
            ("reflect", f"Org rule: Use {MODEL_SMALL} for unit tests and refactors; keep multi-file debugging on {MODEL_LARGE}.", {"source": "seed"}),
        ]
        for ev_type, content, meta in memories:
            conn.execute(
                "INSERT INTO memory_events (org_id, bank_id, event_type, content, metadata_json) VALUES (?, 'org_acme_demo', ?, ?, ?)",
                (org_id, ev_type, content, json.dumps(meta)),
            )

    print("=== Seeded Acme Dev Team ===")
    print("Lead login:     lead@acme.dev / demo1234")
    print("Engineer login: eng02@acme.dev / demo1234")
    print(f"eng_01 key:     {k1_raw}")
    print(f"eng_02 key:     {k2_raw}")


if __name__ == "__main__":
    seed()