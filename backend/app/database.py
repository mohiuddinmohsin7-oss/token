import os
import sqlite3
from contextlib import contextmanager
from app.config import DB_PATH


def get_connection() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB_PATH) or ".", exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS organizations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                hindsight_bank_id TEXT UNIQUE NOT NULL,
                system_prompt TEXT DEFAULT 'You are a helpful, concise engineering assistant.',
                bot_name TEXT DEFAULT 'Token Intel Assistant',
                warn_threshold_usd REAL DEFAULT 0.01,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                org_id INTEGER NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('lead', 'engineer')),
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (org_id) REFERENCES organizations(id)
            );

            CREATE TABLE IF NOT EXISTS virtual_keys (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                org_id INTEGER NOT NULL,
                engineer_label TEXT NOT NULL,
                key_prefix TEXT NOT NULL,
                key_hash TEXT UNIQUE NOT NULL,
                monthly_cap_usd REAL NOT NULL DEFAULT 25.0,
                spent_usd REAL NOT NULL DEFAULT 0.0,
                allowed_models_json TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (org_id) REFERENCES organizations(id)
            );

            CREATE TABLE IF NOT EXISTS request_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                org_id INTEGER NOT NULL,
                virtual_key_id INTEGER,
                prompt_sha256 TEXT NOT NULL,
                caller_fingerprint TEXT NOT NULL,
                input_tokens INTEGER NOT NULL,
                predicted_output_tokens INTEGER NOT NULL,
                actual_output_tokens INTEGER NOT NULL DEFAULT 0,
                requested_model TEXT NOT NULL,
                routed_model TEXT NOT NULL,
                baseline_cost_usd REAL NOT NULL DEFAULT 0.0,
                actual_cost_usd REAL NOT NULL DEFAULT 0.0,
                saved_usd REAL NOT NULL DEFAULT 0.0,
                loop_risk_flag INTEGER NOT NULL DEFAULT 0,
                outcome_status TEXT NOT NULL DEFAULT 'pending' CHECK(outcome_status IN ('pending', 'passed', 'failed')),
                prompt_preview TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (org_id) REFERENCES organizations(id),
                FOREIGN KEY (virtual_key_id) REFERENCES virtual_keys(id)
            );

            -- Local fallback mirror for Hindsight memories when API key is unset or offline
            CREATE TABLE IF NOT EXISTS memory_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                org_id INTEGER NOT NULL,
                bank_id TEXT NOT NULL,
                event_type TEXT NOT NULL CHECK(event_type IN ('retain', 'reflect')),
                content TEXT NOT NULL,
                metadata_json TEXT DEFAULT '{}',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (org_id) REFERENCES organizations(id)
            );
            """
        )