import os
import secrets
import threading
from pathlib import Path
from typing import List, Optional
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
env_file = BASE_DIR / ".env"

_ENV_LOCK = threading.Lock()
_LAST_ENV_MTIME: Optional[float] = None

# โหลด .env เฉพาะครั้งแรกหรือเมื่อไฟล์ถูกแก้ไข (ไม่เขียนทับตัวแปรด้วย .env.example)
def _load_env_file() -> None:
    global _LAST_ENV_MTIME
    if not env_file.exists():
        return
    try:
        mtime = env_file.stat().st_mtime
    except OSError:
        return
    if _LAST_ENV_MTIME == mtime:
        return
    with _ENV_LOCK:
        if _LAST_ENV_MTIME != mtime:
            load_dotenv(env_file, override=True)
            _LAST_ENV_MTIME = mtime

_load_env_file()

_CACHED_JWT_SECRET: str = ""

class Settings:
    PROJECT_NAME: str = "Campus Equipment & Infrastructure Monitoring System"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "University Equipment & IT Infrastructure Health Monitoring System"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./unipulse.db")
    
    # Scheduler defaults
    DEFAULT_CHECK_INTERVAL: int = int(os.getenv("DEFAULT_CHECK_INTERVAL", "30")) # seconds
    ALERT_CONSECUTIVE_FAILURES: int = int(os.getenv("ALERT_CONSECUTIVE_FAILURES", "2"))
    
    # Timeouts
    PING_TIMEOUT: float = float(os.getenv("PING_TIMEOUT", "1.5"))
    PORT_TIMEOUT: float = float(os.getenv("PORT_TIMEOUT", "1.5"))
    HTTP_TIMEOUT: float = float(os.getenv("HTTP_TIMEOUT", "2.5"))
    
    # Security & IP Validation (SSRF Protection)
    ALLOWED_SUBNETS: str = os.getenv(
        "ALLOWED_SUBNETS",
        "10.153.0.0/16,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"
    )
    ALLOW_SIMULATION_MOCK: bool = os.getenv("ALLOW_SIMULATION_MOCK", "true").lower() in ("true", "1", "yes")
    
    # Telegram Notification Settings (Configured via .env)
    @property
    def TELEGRAM_BOT_TOKEN(self) -> str:
        _load_env_file()
        return os.getenv("TELEGRAM_BOT_TOKEN", "").strip()

    @property
    def TELEGRAM_CHAT_ID(self) -> str:
        _load_env_file()
        return os.getenv("TELEGRAM_CHAT_ID", "").strip()

    # BRU SSO Login Configuration (Configured via .env)
    @property
    def BRU_SSO_LOGIN_URL(self) -> str:
        _load_env_file()
        return os.getenv("BRU_SSO_LOGIN_URL", "https://sso.bru.ac.th/api/login").strip()

    @property
    def BRU_SSO_VERIFY_SSL(self) -> bool:
        _load_env_file()
        return os.getenv("BRU_SSO_VERIFY_SSL", "false").lower() in ("true", "1", "yes")

    @property
    def SUPER_ADMIN_USERS(self) -> str:
        _load_env_file()
        return os.getenv("SUPER_ADMIN_USERS", "").strip()

    @property
    def JWT_EXPIRE_HOURS(self) -> int:
        _load_env_file()
        try:
            return max(1, int(os.getenv("JWT_EXPIRE_HOURS", "24")))
        except ValueError:
            return 24

    @property
    def JWT_SECRET_KEY(self) -> str:
        global _CACHED_JWT_SECRET
        _load_env_file()
        env_secret = os.getenv("JWT_SECRET_KEY", "").strip().strip("'\"")
        if env_secret:
            return env_secret
        if _CACHED_JWT_SECRET:
            return _CACHED_JWT_SECRET
        secret_file = BASE_DIR / ".jwt_secret"
        if secret_file.exists():
            stored = secret_file.read_text(encoding="utf-8").strip()
            if stored:
                _CACHED_JWT_SECRET = stored
                return _CACHED_JWT_SECRET
        _CACHED_JWT_SECRET = secrets.token_hex(32)
        try:
            secret_file.write_text(_CACHED_JWT_SECRET, encoding="utf-8")
        except Exception:
            pass
        return _CACHED_JWT_SECRET

    @property
    def AGENT_API_KEY(self) -> str:
        _load_env_file()
        return os.getenv("AGENT_API_KEY", "").strip().strip("'\"")

    @property
    def BRU_SSO_API_KEY(self) -> str:
        _load_env_file()
        raw_key = os.getenv("BRU_SSO_API_KEY", "").strip()
        return raw_key.strip("'\"")

    @property
    def ALLOW_OFFLINE_LOGIN(self) -> bool:
        _load_env_file()
        return os.getenv("ALLOW_OFFLINE_LOGIN", "false").strip().lower() in ("true", "1", "yes")

    @property
    def CORS_ORIGINS(self) -> List[str]:
        _load_env_file()
        raw = os.getenv("CORS_ORIGINS", "*").strip()
        if not raw or raw == "*":
            return ["*"]
        origins = [o.strip() for o in raw.split(",") if o.strip()]
        return origins or ["*"]

settings = Settings()
