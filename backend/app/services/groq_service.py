import time
from typing import Any, Dict, List
import httpx

from app.config import GROQ_API_KEY, GROQ_BASE_URL
from app.services.token_counter import count_tokens


async def chat_completion(
    model: str,
    messages: List[Dict[str, str]],
    max_tokens: int = 1024,
) -> Dict[str, Any]:
    start = time.perf_counter()

    if GROQ_API_KEY:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                f"{GROQ_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "max_tokens": max_tokens,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            latency_ms = int((time.perf_counter() - start) * 1000)
            content = data["choices"][0]["message"]["content"]
            usage = data.get("usage", {})
            return {
                "content": content,
                "prompt_tokens": usage.get("prompt_tokens", 0),
                "completion_tokens": usage.get("completion_tokens", count_tokens(content)),
                "latency_ms": latency_ms,
                "raw": data,
                "mode": "groq_live",
            }

    # Graceful local mock when GROQ_API_KEY is not set
    user_msg = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    mock_reply = (
        f"[Mock {model}] Processed your request cleanly: "
        f"'{user_msg[:120]}'.\n\n"
        f"(Set GROQ_API_KEY in .env to route to live Groq inference.)"
    )
    latency_ms = int((time.perf_counter() - start) * 1000)
    prompt_tokens = sum(count_tokens(m.get("content", "")) for m in messages)
    completion_tokens = count_tokens(mock_reply)
    return {
        "content": mock_reply,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "latency_ms": latency_ms,
        "raw": {
            "id": "chatcmpl-mock",
            "object": "chat.completion",
            "model": model,
            "choices": [
                {
                    "index": 0,
                    "message": {"role": "assistant", "content": mock_reply},
                    "finish_reason": "stop",
                }
            ],
            "usage": {
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "total_tokens": prompt_tokens + completion_tokens,
            },
        },
        "mode": "mock",
    }