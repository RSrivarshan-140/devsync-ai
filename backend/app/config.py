import json
import os
import secrets
from pathlib import Path
from cryptography.fernet import Fernet
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")

_KEYS_FILE = BASE_DIR / ".devsync_keys.json"


def _load_or_create_dev_keys() -> dict[str, str]:
    if _KEYS_FILE.exists():
        try:
            data = json.loads(_KEYS_FILE.read_text(encoding="utf-8"))
            if data.get("SESSION_SECRET") and data.get("ENCRYPTION_KEY"):
                return data
        except Exception:
            pass
    data = {
        "SESSION_SECRET": secrets.token_urlsafe(48),
        "ENCRYPTION_KEY": Fernet.generate_key().decode("utf-8"),
    }
    try:
        _KEYS_FILE.write_text(json.dumps(data), encoding="utf-8")
        try:
            os.chmod(_KEYS_FILE, 0o600)
        except Exception:
            pass
    except Exception:
        pass
    return data


_DEV_KEYS = _load_or_create_dev_keys()


def _normalize_database_url(raw: str | None) -> str:
    if not raw or not raw.strip():
        if os.getenv("VERCEL"):
            return "sqlite:////tmp/devsync.db"
        return f"sqlite:///{(BASE_DIR / 'devsync.db').as_posix()}"
    url = raw.strip()
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    return url


class Settings:
    DATABASE_URL: str = _normalize_database_url(os.getenv("DATABASE_URL"))
    IS_SQLITE: bool = DATABASE_URL.startswith("sqlite:")

    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").lower()
    IS_PRODUCTION: bool = ENVIRONMENT == "production"

    SESSION_SECRET: str = os.getenv("SESSION_SECRET") or _DEV_KEYS["SESSION_SECRET"]
    ENCRYPTION_KEY: str = os.getenv("ENCRYPTION_KEY") or _DEV_KEYS["ENCRYPTION_KEY"]

    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    BACKEND_URL: str = os.getenv("BACKEND_URL", "http://localhost:8000").rstrip("/")

    GITHUB_CLIENT_ID: str = os.getenv("GITHUB_CLIENT_ID", "").strip()
    GITHUB_CLIENT_SECRET: str = os.getenv("GITHUB_CLIENT_SECRET", "").strip()
    GITHUB_REDIRECT_URI: str = os.getenv(
        "GITHUB_REDIRECT_URI", f"{BACKEND_URL}/api/auth/github/callback"
    ).strip()

    DEFAULT_GITHUB_USERNAME: str = os.getenv("DEFAULT_GITHUB_USERNAME", "RSrivarshan-140").strip()
    DEFAULT_LEETCODE_USERNAME: str = os.getenv("DEFAULT_LEETCODE_USERNAME", "R-SRIVARSHAN01").strip()

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "").strip()

    LEETCODE_PRIMARY_API: str = os.getenv(
        "LEETCODE_PRIMARY_API", "https://leetcode-api-faisalshohag.vercel.app"
    ).rstrip("/")
    LEETCODE_SECONDARY_API: str = os.getenv(
        "LEETCODE_SECONDARY_API", "https://alfa-leetcode-api.onrender.com"
    ).rstrip("/")

    SESSION_COOKIE_NAME: str = "devsync_session"
    SESSION_MAX_AGE_SECONDS: int = 60 * 60 * 24 * 30  # 30 days

    @property
    def github_oauth_configured(self) -> bool:
        return bool(self.GITHUB_CLIENT_ID and self.GITHUB_CLIENT_SECRET)

    @property
    def ai_provider_name(self) -> str:
        if self.GEMINI_API_KEY:
            return "gemini"
        if self.OPENAI_API_KEY:
            return "openai"
        if self.ANTHROPIC_API_KEY:
            return "anthropic"
        return "data_engine"

    @property
    def database_engine_label(self) -> str:
        return "SQLite (local fallback)" if self.IS_SQLITE else "PostgreSQL"


settings = Settings()
