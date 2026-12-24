import os
import time
import httpx
from fastapi import APIRouter, Depends, HTTPException

from backend.auth_utils import AuthUser, get_env_super_admins, require_admin, require_viewer
from backend.config import settings
from backend.alerts.telegram_notify import send_telegram_message

router = APIRouter(prefix="/api/v1/settings", tags=["Settings"])


def _mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) > 10:
        return f"{secret[:6]}...{secret[-4:]}"
    return "********"


@router.get("/notifications")
async def get_notification_config(_=Depends(require_viewer)):
    """
    Returns current Telegram notification configuration status loaded from .env.
    Tokens and IDs are configured via .env file only (not via web forms).
    """
    bot_token = settings.TELEGRAM_BOT_TOKEN
    chat_id = settings.TELEGRAM_CHAT_ID

    is_configured = bool(
        bot_token
        and chat_id
        and bot_token != "your_telegram_bot_token_here"
        and chat_id != "your_telegram_chat_id_here"
    )

    masked_token = _mask_secret(bot_token) if is_configured else ""

    return {
        "channel": "telegram",
        "telegram_configured": is_configured,
        "telegram_chat_id": chat_id if is_configured else "",
        "telegram_bot_token_masked": masked_token,
        "config_source": ".env file",
    }


@router.get("/system-overview")
async def get_system_settings_overview(current_user: AuthUser = Depends(require_viewer)):
    """
    Returns read-only, masked overview of system configuration loaded from .env
    (Telegram, BRU SSO, Super Admin / JWT Security, and Monitoring Defaults).
    Secrets are never exposed in plaintext.
    """
    # 1. Telegram
    bot_token = settings.TELEGRAM_BOT_TOKEN
    chat_id = settings.TELEGRAM_CHAT_ID
    tg_configured = bool(
        bot_token
        and chat_id
        and bot_token != "your_telegram_bot_token_here"
        and chat_id != "your_telegram_chat_id_here"
    )

    # 2. BRU SSO
    sso_key = settings.BRU_SSO_API_KEY
    sso_configured = bool(sso_key and sso_key != "your_bru_sso_api_key_here")
    can_view_masked_key = current_user.role in ("SUPER_ADMIN", "ADMIN")
    sso_key_masked = (
        _mask_secret(sso_key) if (sso_configured and can_view_masked_key) else ("********" if sso_configured else "")
    )

    # 3. Super Admin & Security
    env_super_admins = sorted(get_env_super_admins())
    is_super_admin = current_user.role == "SUPER_ADMIN"
    jwt_from_env = bool(os.getenv("JWT_SECRET_KEY", "").strip().strip("'\""))
    agent_key_configured = bool(settings.AGENT_API_KEY)

    return {
        "config_source": ".env file",
        "telegram": {
            "configured": tg_configured,
            "chat_id": chat_id if tg_configured else "",
            "bot_token_masked": _mask_secret(bot_token) if tg_configured else "",
        },
        "sso": {
            "configured": sso_configured,
            "login_url": settings.BRU_SSO_LOGIN_URL,
            "api_key_masked": sso_key_masked,
            "verify_ssl": settings.BRU_SSO_VERIFY_SSL,
            "allow_offline_login": settings.ALLOW_OFFLINE_LOGIN,
        },
        "security": {
            "super_admin_count": len(env_super_admins),
            "super_admin_users": env_super_admins if is_super_admin else [],
            "jwt_expire_hours": settings.JWT_EXPIRE_HOURS,
            "jwt_secret_source": ".env (JWT_SECRET_KEY)" if jwt_from_env else "Auto-generated (.jwt_secret)",
            "agent_api_key_configured": agent_key_configured,
        },
        "monitoring": {
            "default_check_interval": settings.DEFAULT_CHECK_INTERVAL,
            "alert_consecutive_failures": settings.ALERT_CONSECUTIVE_FAILURES,
            "ping_timeout": settings.PING_TIMEOUT,
            "port_timeout": settings.PORT_TIMEOUT,
            "http_timeout": settings.HTTP_TIMEOUT,
        },
    }


@router.post("/test-notification")
async def test_notification(_=Depends(require_admin)):
    """
    Sends a test notification via Telegram Bot using TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID from .env.
    """
    test_msg = (
        "🔔 <b>[ทดสอบการแจ้งเตือน / Notification Test]</b>\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        "ระบบ <b>Campus Equipment & Infrastructure Monitoring System</b> สามารถเชื่อมต่อและส่งข้อความแจ้งเตือนผ่าน Telegram ได้สำเร็จ!\n"
        "มหาวิทยาลัยของคุณพร้อมสำหรับการเฝ้าระวังอุปกรณ์แล้ว\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        "🎓 <i>Campus Equipment & Infrastructure Monitoring System</i>"
    )
    success, detail = await send_telegram_message(test_msg, parse_mode="HTML")
    if not success:
        raise HTTPException(
            status_code=400,
            detail=detail or "ไม่สามารถส่งข้อความ Telegram ได้ กรุณาตรวจสอบ TELEGRAM_BOT_TOKEN และ TELEGRAM_CHAT_ID ในไฟล์ .env",
        )
    return {"status": "ok", "message": "ส่งข้อความทดสอบไปยัง Telegram สำเร็จเรียบร้อยแล้ว!"}


@router.post("/test-sso")
async def test_sso_connection(_=Depends(require_admin)):
    """
    Tests network reachability to the configured BRU SSO Login API endpoint
    without submitting any user credentials.
    """
    sso_key = settings.BRU_SSO_API_KEY
    if not sso_key or sso_key == "your_bru_sso_api_key_here":
        raise HTTPException(
            status_code=400,
            detail="ยังไม่ได้กำหนด BRU_SSO_API_KEY ในไฟล์ .env",
        )

    url = settings.BRU_SSO_LOGIN_URL
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=6.0, verify=settings.BRU_SSO_VERIFY_SSL) as client:
            resp = await client.options(url, headers={"X-API-Key": sso_key})
            latency_ms = round((time.perf_counter() - start) * 1000, 1)
            if resp.status_code >= 500:
                raise HTTPException(
                    status_code=502,
                    detail=f"เซิร์ฟเวอร์ BRU SSO ตอบกลับผิดพลาด (HTTP {resp.status_code}, {latency_ms} ms)",
                )
            return {
                "status": "ok",
                "http_status": resp.status_code,
                "latency_ms": latency_ms,
                "message": f"เชื่อมต่อเซิร์ฟเวอร์ BRU SSO สำเร็จ (HTTP {resp.status_code}, {latency_ms} ms)",
            }
    except HTTPException:
        raise
    except httpx.ConnectError:
        raise HTTPException(
            status_code=502,
            detail="ไม่สามารถเชื่อมต่อไปยังเซิร์ฟเวอร์ BRU SSO ได้ (Connection Error)",
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="หมดเวลารอการตอบกลับจากเซิร์ฟเวอร์ BRU SSO (Timeout 6s)",
        )
    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"เกิดข้อผิดพลาดในการเชื่อมต่อ BRU SSO: {str(e)}",
        )
