# Server Security
JWT_SECRET=change-this-to-a-long-random-secret-key
JWT_EXPIRE_HOURS=24
DB_PATH=/app/data/token_intel.db

# Groq API (Leave blank to use graceful local mock mode for UI testing)
GROQ_API_KEY=
GROQ_BASE_URL=https://api.groq.com/openai/v1

# Hindsight Cloud API (Leave blank to use graceful local SQLite/in-memory mock)
HINDSIGHT_API_KEY=
HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io

# Rate Limiting
RATE_LIMIT_PER_MINUTE=20

# CORS
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173