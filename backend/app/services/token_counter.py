import tiktoken
from app.config import MODEL_LARGE, MODEL_PRICING, MODEL_SMALL

try:
    _ENC = tiktoken.get_encoding("cl100k_base")
except Exception:
    _ENC = None


def count_tokens(text: str) -> int:
    if not text:
        return 0
    if _ENC is not None:
        return len(_ENC.encode(text))
    # Fallback estimate if tiktoken encoding fails to download in offline container
    return max(1, len(text) // 4)


def estimate_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    rates = MODEL_PRICING.get(model, MODEL_PRICING[MODEL_LARGE])
    cost = (input_tokens / 1_000_000) * rates["input"] + (output_tokens / 1_000_000) * rates["output"]
    return round(cost, 6)


def compare_models(input_tokens: int, predicted_output_tokens: int) -> dict:
    small_cost = estimate_cost(MODEL_SMALL, input_tokens, predicted_output_tokens)
    large_cost = estimate_cost(MODEL_LARGE, input_tokens, predicted_output_tokens)
    return {
        "small": {
            "model": MODEL_SMALL,
            "projected_cost_usd": small_cost,
            "rates": MODEL_PRICING[MODEL_SMALL],
        },
        "large": {
            "model": MODEL_LARGE,
            "projected_cost_usd": large_cost,
            "rates": MODEL_PRICING[MODEL_LARGE],
        },
        "estimated_savings_usd": round(max(0.0, large_cost - small_cost), 6),
    }