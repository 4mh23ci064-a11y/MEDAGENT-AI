import os
from dotenv import load_dotenv

load_dotenv()
from pydantic import BaseModel


def _build_cors_origins() -> list[str]:
    origins = [
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    extra = os.getenv("CORS_ORIGINS", "")
    for item in extra.split(","):
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned not in origins:
            origins.append(cleaned)
    vercel_url = os.getenv("VERCEL_URL", "").strip()
    if vercel_url:
        full = f"https://{vercel_url}" if not vercel_url.startswith("http") else vercel_url
        if full not in origins:
            origins.append(full)
    return origins


class Settings(BaseModel):
    APP_NAME: str = "infiHeal AI"
    APP_VERSION: str = "1.0.0"
    TAGLINE: str = "Your intelligent real-time healthcare companion."
    API_PREFIX: str = "/api"
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    CORS_ORIGINS: list[str] = _build_cors_origins()


settings = Settings()
