import logging
from datetime import datetime
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.auth_utils import (
    AuthUser,
    create_access_token,
    get_current_user,
    get_env_super_admins,
    require_super_admin,
)
from backend.config import settings
from backend.database import get_db
from backend.models import AuthorizedUser
from backend.schemas import (
    AuthorizedUserCreate,
    AuthorizedUserRead,
    AuthorizedUserUpdate,
    CurrentUserResponse,
    LoginRequest,
    LoginResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


def _to_user_read(user: AuthorizedUser, env_admins: set[str]) -> AuthorizedUserRead:
    is_env = user.username.strip().lower() in env_admins
    return AuthorizedUserRead(
        id=user.id,
        username=user.username,
        display_name=user.display_name,
        role="SUPER_ADMIN" if is_env else user.role,
        note=user.note,
        is_active=True if is_env else user.is_active,
        added_by=user.added_by or ("ENV_CONFIG" if is_env else None),
        is_env_super_admin=is_env,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


async def ensure_env_super_admins_synced(db: AsyncSession) -> None:
    """Ensures every username in SUPER_ADMIN_USERS (.env) has a synced DB record."""
    env_admins = get_env_super_admins()
    if not env_admins:
        return
    for uname in sorted(env_admins):
        stmt = select(AuthorizedUser).where(func.lower(AuthorizedUser.username) == uname)
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if not existing:
            db.add(
                AuthorizedUser(
                    username=uname,
                    display_name=uname,
                    role="SUPER_ADMIN",
                    note="กำหนดตั้งต้นจาก .env (SUPER_ADMIN_USERS)",
                    is_active=True,
                    added_by="ENV_CONFIG",
                )
            )
        else:
            changed = False
            if existing.role != "SUPER_ADMIN":
                existing.role = "SUPER_ADMIN"
                changed = True
            if not existing.is_active:
                existing.is_active = True
                changed = True
            if changed:
                existing.updated_at = datetime.utcnow()
    await db.commit()


@router.post("/login", response_model=LoginResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    raw_username = (payload.username or "").strip()
    uname_key = raw_username.lower()
    password = (payload.password or "").strip()

    if not raw_username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="กรุณากรอกชื่อผู้ใช้และรหัสผ่าน",
        )

    api_key = settings.BRU_SSO_API_KEY
    sso_configured = bool(api_key and api_key != "your_bru_sso_api_key_here")
    env_admins = get_env_super_admins()

    sso_data: Dict[str, Any] = {}
    display_name = raw_username

    if sso_configured:
        headers = {
            "Content-Type": "application/json",
            "X-API-Key": api_key,
        }
        body = {
            "username": raw_username,
            "password": password,
        }

        try:
            async with httpx.AsyncClient(timeout=15.0, verify=settings.BRU_SSO_VERIFY_SSL) as client:
                resp = await client.post(
                    settings.BRU_SSO_LOGIN_URL,
                    headers=headers,
                    json=body,
                )
        except httpx.ConnectError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="ไม่สามารถเชื่อมต่อไปยังเซิร์ฟเวอร์ BRU SSO ได้ (Connection Error หรือเซิร์ฟเวอร์ปลายทางไม่ตอบสนอง)",
            )
        except httpx.TimeoutException:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="หมดเวลารอการตอบกลับจากเซิร์ฟเวอร์ BRU SSO (Request Timeout)",
            )
        except Exception as e:
            logger.error(f"SSO Login Exception: {e}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"เกิดข้อผิดพลาดในการเชื่อมต่อ SSO: {str(e)}",
            )

        try:
            data = resp.json()
        except Exception:
            data = {"raw": resp.text}

        if resp.status_code in (200, 201):
            if isinstance(data, dict):
                if data.get("ok") is False or data.get("status") is False or data.get("success") is False:
                    err_msg = data.get("message") or data.get("error") or "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
                    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=err_msg)

                user_obj = data.get("user") or data.get("data") or {}
                if isinstance(user_obj, dict):
                    display_name = (
                        user_obj.get("name")
                        or user_obj.get("fullname")
                        or data.get("name")
                        or data.get("fullname")
                        or user_obj.get("username")
                        or user_obj.get("userlogin")
                        or raw_username
                    )
                sso_data = data
            else:
                sso_data = {"response": str(data)}
        elif resp.status_code in (401, 400):
            err_msg = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
            if isinstance(data, dict):
                err_msg = data.get("message") or data.get("detail") or data.get("error") or err_msg
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=err_msg)
        elif resp.status_code == 403:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="API Key สำหรับเชื่อมต่อ SSO ไม่ถูกต้อง หรือไม่ได้รับสิทธิ์เข้าถึง (403 Forbidden)",
            )
        else:
            raise HTTPException(
                status_code=resp.status_code,
                detail=f"เซิร์ฟเวอร์ SSO ตอบกลับสถานะ {resp.status_code}: {resp.text[:150]}",
            )
    else:
        # Prototype / offline mode (must be explicitly enabled via ALLOW_OFFLINE_LOGIN=true)
        if not settings.ALLOW_OFFLINE_LOGIN:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="ยังไม่ได้ตั้งค่า BRU_SSO_API_KEY ในไฟล์ .env จึงไม่สามารถยืนยันตัวตนได้ (หากต้องการทดสอบแบบ Offline กรุณาตั้ง ALLOW_OFFLINE_LOGIN=true ในไฟล์ .env)",
            )
        if not env_admins:
            existing_any = (await db.execute(select(AuthorizedUser.id).limit(1))).scalar_one_or_none()
            if not existing_any:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="ยังไม่ได้กำหนด SUPER_ADMIN_USERS ในไฟล์ .env และยังไม่มีผู้มีสิทธิ์ในระบบ กรุณากำหนดชื่อผู้ใช้ตั้งต้นใน .env ก่อนเข้าสู่ระบบ",
                )
        sso_data = {"mode": "PROTOTYPE"}

    # Strict Allowlist Check: Only SUPER_ADMIN_USERS (.env) or active AuthorizedUser in DB may log in
    stmt = select(AuthorizedUser).where(func.lower(AuthorizedUser.username) == uname_key)
    db_user = (await db.execute(stmt)).scalar_one_or_none()
    now = datetime.utcnow()

    if uname_key in env_admins:
        role = "SUPER_ADMIN"
        if not db_user:
            db_user = AuthorizedUser(
                username=uname_key,
                display_name=str(display_name),
                role="SUPER_ADMIN",
                note="กำหนดตั้งต้นจาก .env (SUPER_ADMIN_USERS)",
                is_active=True,
                added_by="ENV_CONFIG",
                last_login_at=now,
            )
            db.add(db_user)
        else:
            db_user.role = "SUPER_ADMIN"
            db_user.is_active = True
            db_user.last_login_at = now
            if str(display_name) and (not db_user.display_name or db_user.display_name == uname_key):
                db_user.display_name = str(display_name)
        await db.commit()
        effective_display = db_user.display_name or str(display_name)
    elif db_user:
        if not db_user.is_active:
            logger.warning(f"Suspended user login blocked: {uname_key}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="บัญชีของท่านถูกระงับสิทธิ์การใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ (Super Admin)",
            )
        role = db_user.role if db_user.role in ("SUPER_ADMIN", "ADMIN", "VIEWER") else "VIEWER"
        db_user.last_login_at = now
        if str(display_name) and (not db_user.display_name or db_user.display_name == uname_key):
            db_user.display_name = str(display_name)
        await db.commit()
        effective_display = db_user.display_name or str(display_name)
    else:
        logger.warning(f"Unauthorized user login blocked: {uname_key}")
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ขออภัย บัญชีของท่านยังไม่ได้รับสิทธิ์เข้าใช้งานระบบ BRU UniPulse กรุณาติดต่อ Super Admin เพื่อเพิ่มชื่อเข้าสู่ระบบ",
        )

    jwt_token = create_access_token(
        username=uname_key,
        role=role,
        display_name=effective_display,
    )

    return LoginResponse(
        success=True,
        message="เข้าสู่ระบบสำเร็จ (BRU SSO)" if sso_configured else "เข้าสู่ระบบโหมดทดสอบสำเร็จ (ตรวจสอบสิทธิ์ Allowlist แล้ว)",
        username=effective_display,
        sso_username=uname_key,
        role=role,  # type: ignore[arg-type]
        token=jwt_token,
        data={"role": role, "sso_username": uname_key, "sso": sso_data},
    )


@router.get("/me", response_model=CurrentUserResponse)
async def get_me(current_user: AuthUser = Depends(get_current_user)):
    return CurrentUserResponse(
        username=current_user.username,
        display_name=current_user.display_name,
        role=current_user.role,  # type: ignore[arg-type]
        is_env_super_admin=current_user.is_env_super_admin,
    )


@router.get("/users", response_model=List[AuthorizedUserRead])
async def list_authorized_users(
    _: AuthUser = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    await ensure_env_super_admins_synced(db)
    env_admins = get_env_super_admins()
    stmt = select(AuthorizedUser).order_by(AuthorizedUser.id.asc())
    users = (await db.execute(stmt)).scalars().all()
    return [_to_user_read(u, env_admins) for u in users]


@router.post("/users", response_model=AuthorizedUserRead, status_code=status.HTTP_201_CREATED)
async def create_authorized_user(
    payload: AuthorizedUserCreate,
    current_user: AuthUser = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    uname_key = payload.username.strip().lower()
    if not uname_key:
        raise HTTPException(status_code=400, detail="กรุณาระบุชื่อผู้ใช้ BRU SSO")

    env_admins = get_env_super_admins()
    stmt = select(AuthorizedUser).where(func.lower(AuthorizedUser.username) == uname_key)
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing or uname_key in env_admins:
        raise HTTPException(status_code=400, detail=f"ชื่อผู้ใช้ '{uname_key}' มีสิทธิ์อยู่ในระบบแล้ว")

    user = AuthorizedUser(
        username=uname_key,
        display_name=(payload.display_name or "").strip() or None,
        role=payload.role,
        note=(payload.note or "").strip() or None,
        is_active=payload.is_active,
        added_by=current_user.username,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _to_user_read(user, env_admins)


@router.put("/users/{user_id}", response_model=AuthorizedUserRead)
async def update_authorized_user(
    user_id: int,
    payload: AuthorizedUserUpdate,
    current_user: AuthUser = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AuthorizedUser).where(AuthorizedUser.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="ไม่พบผู้ใช้งานนี้ในระบบ")

    env_admins = get_env_super_admins()
    uname_key = user.username.strip().lower()
    is_env = uname_key in env_admins

    if is_env:
        if payload.role is not None and payload.role != "SUPER_ADMIN":
            raise HTTPException(status_code=400, detail="ไม่สามารถลดสิทธิ์ Super Admin ที่กำหนดในไฟล์ .env ได้")
        if payload.is_active is False:
            raise HTTPException(status_code=400, detail="ไม่สามารถระงับสิทธิ์ Super Admin ที่กำหนดในไฟล์ .env ได้")

    if uname_key == current_user.username:
        if payload.role is not None and payload.role != "SUPER_ADMIN":
            raise HTTPException(status_code=400, detail="ไม่สามารถลดสิทธิ์บัญชีของตนเองได้")
        if payload.is_active is False:
            raise HTTPException(status_code=400, detail="ไม่สามารถระงับบัญชีของตนเองได้")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        if k in ("role", "is_active") and v is None:
            continue
        if isinstance(v, str):
            v = v.strip() or None
        setattr(user, k, v)
    user.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(user)
    return _to_user_read(user, env_admins)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_authorized_user(
    user_id: int,
    current_user: AuthUser = Depends(require_super_admin),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AuthorizedUser).where(AuthorizedUser.id == user_id)
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="ไม่พบผู้ใช้งานนี้ในระบบ")

    env_admins = get_env_super_admins()
    uname_key = user.username.strip().lower()

    if uname_key in env_admins:
        raise HTTPException(status_code=400, detail="ไม่สามารถลบ Super Admin ที่กำหนดในไฟล์ .env ได้")
    if uname_key == current_user.username:
        raise HTTPException(status_code=400, detail="ไม่สามารถลบบัญชีของตนเองออกจากระบบได้")

    await db.delete(user)
    await db.commit()
    return None
