import os
from dotenv import load_dotenv

load_dotenv()

JWT_SECRET = os.getenv("JWT_SECRET", "dev-secret-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "24"))
DB_PATH = os.getenv("DB_PATH", "/app/data/token_intel.db")

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_BASE_URL = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/")

HINDSIGHT_API_KEY = os.getenv("HINDSIGHT_API_KEY", "").strip()
HINDSIGHT_BASE_URL = os.getenv("HINDSIGHT_BASE_URL", "https://api.hindsight.vectorize.io").rstrip("/")

RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "20"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

MODEL_SMALL = "openai/gpt-oss-20b"
MODEL_LARGE = "openai/gpt-oss-120b"

# Reference rates per 1M tokens (USD)
MODEL_PRICING = {
    MODEL_SMALL: {"input": 0.17, "output": 0.36, "label": "Fast / Cheap (20B)"},
    MODEL_LARGE: {"input": 0.33, "output": 0.71, "label": "Expert / Large (120B)"},
}