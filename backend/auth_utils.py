import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Any, Callable, Dict, Optional, Set

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import settings
from backend.database import get_db
from backend.models import AuthorizedUser

bearer_scheme = HTTPBearer(auto_error=False)

VALID_ROLES = ("SUPER_ADMIN", "ADMIN", "VIEWER")


@dataclass
class AuthUser:
    username: str
    display_name: str
    role: str
    is_env_super_admin: bool = False


def get_env_super_admins() -> Set[str]:
    raw = settings.SUPER_ADMIN_USERS or ""
    return {u.strip().lower() for u in raw.split(",") if u.strip()}


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(username: str, role: str, display_name: str) -> str:
    """Creates an HS256 signed JWT token using Python stdlib."""
    now = int(time.time())
    exp = now + settings.JWT_EXPIRE_HOURS * 3600
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": username.strip().lower(),
        "role": role,
        "name": display_name,
        "iat": now,
        "exp": exp,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    """Verifies HS256 JWT signature and expiration."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Invalid token format")
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.JWT_SECRET_KEY.encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Invalid token signature")
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        exp = payload.get("exp")
        if not isinstance(exp, (int, float)) or time.time() > exp:
            raise ValueError("Token expired")
        if not payload.get("sub"):
            raise ValueError("Missing subject")
        return payload
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> AuthUser:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="กรุณาเข้าสู่ระบบก่อนใช้งาน",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(credentials.credentials)
    uname = str(payload["sub"]).strip().lower()
    token_name = str(payload.get("name") or uname)

    env_admins = get_env_super_admins()
    stmt = select(AuthorizedUser).where(func.lower(AuthorizedUser.username) == uname)
    db_user = (await db.execute(stmt)).scalar_one_or_none()

    if uname in env_admins:
        display = (db_user.display_name if db_user and db_user.display_name else token_name) or uname
        return AuthUser(
            username=uname,
            display_name=display,
            role="SUPER_ADMIN",
            is_env_super_admin=True,
        )

    if not db_user or not db_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="บัญชีนี้ไม่ได้รับสิทธิ์หรือถูกระงับการใช้งานแล้ว กรุณาเข้าสู่ระบบใหม่",
            headers={"WWW-Authenticate": "Bearer"},
        )

    role = db_user.role if db_user.role in VALID_ROLES else "VIEWER"
    return AuthUser(
        username=uname,
        display_name=db_user.display_name or token_name or uname,
        role=role,
        is_env_super_admin=False,
    )


def require_roles(*allowed_roles: str) -> Callable:
    async def _role_checker(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้ (Permission Denied)",
            )
        return current_user

    return _role_checker


require_viewer = require_roles("SUPER_ADMIN", "ADMIN", "VIEWER")
require_admin = require_roles("SUPER_ADMIN", "ADMIN")
require_super_admin = require_roles("SUPER_ADMIN")


async def verify_agent_access(
    x_agent_key: Optional[str] = Header(None, alias="X-Agent-Key"),
) -> None:
    expected = settings.AGENT_API_KEY
    if expected:
        if not x_agent_key or not hmac.compare_digest(x_agent_key, expected):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or missing X-Agent-Key",
            )
