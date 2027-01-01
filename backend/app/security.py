import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

import bcrypt
import jwt
from fastapi import HTTPException, status
from app.config import JWT_ALGORITHM, JWT_EXPIRE_HOURS, JWT_SECRET, RATE_LIMIT_PER_MINUTE

# In-memory sliding window rate limiter: {key_hash_or_id: deque[timestamps]}
_rate_buckets: Dict[str, deque] = defaultdict(deque)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def generate_virtual_key() -> tuple[str, str, str]:
    """Returns (raw_key, key_prefix, key_hash)."""
    raw_key = f"tok_eng_{secrets.token_urlsafe(24)}"
    key_prefix = raw_key[:14] + "..."
    key_hash = sha256_hex(raw_key)
    return raw_key, key_prefix, key_hash


def create_jwt(user_id: int, org_id: int, email: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "org_id": org_id,
        "email": email,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_jwt(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {exc}",
        )


def build_caller_fingerprint(engineer_label: str, user_agent: str, client_ip: str) -> str:
    raw = f"{engineer_label}|{user_agent}|{sha256_hex(client_ip)[:12]}"
    return sha256_hex(raw)[:16]


def enforce_rate_limit(bucket_id: str, limit: int = RATE_LIMIT_PER_MINUTE) -> None:
    now = time.time()
    window = 60.0
    dq = _rate_buckets[bucket_id]
    while dq and now - dq[0] > window:
        dq.popleft()
    if len(dq) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded ({limit} requests/minute). Please retry shortly.",
        )
    dq.append(now)