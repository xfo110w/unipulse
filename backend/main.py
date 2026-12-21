import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy import text

from backend.config import settings
from backend.database import AsyncSessionLocal, engine, Base
from backend.monitor.scheduler import start_scheduler, stop_scheduler
from backend.routers import devices, locations, incidents, stats, settings as settings_router, auth
from backend.routers.auth import ensure_env_super_admins_synced
from backend.init_defaults import ensure_default_buildings

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure tables exist and default buildings are seeded
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_default_buildings)

        # Safe migrations using savepoints so PostgreSQL doesn't abort the outer transaction
        for col_name, col_sql in [
            ("is_simulation", "BOOLEAN DEFAULT 0"),
            ("snmp_username", "VARCHAR(50)"),
            ("snmp_security_level", "VARCHAR(20) DEFAULT 'authPriv'"),
            ("snmp_auth_protocol", "VARCHAR(10) DEFAULT 'SHA'"),
            ("snmp_auth_key", "VARCHAR(100)"),
            ("snmp_priv_protocol", "VARCHAR(10) DEFAULT 'AES'"),
            ("snmp_priv_key", "VARCHAR(100)"),
        ]:
            try:
                async with conn.begin_nested():
                    await conn.execute(text(f"ALTER TABLE devices ADD COLUMN {col_name} {col_sql}"))
            except Exception:
                pass

    # Sync initial SUPER_ADMIN_USERS from .env into authorized_users
    async with AsyncSessionLocal() as session:
        await ensure_env_super_admins_synced(session)
        
    # Start background scheduler
    start_scheduler()
    yield
    # Shutdown
    stop_scheduler()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    lifespan=lifespan
)

# CORS configuration (Bearer token auth does not need wildcard credentials)
cors_origins = settings.CORS_ORIGINS
allow_all_origins = cors_origins == ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=not allow_all_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(devices.router)
app.include_router(locations.router)
app.include_router(incidents.router)
app.include_router(stats.router)
app.include_router(settings_router.router)

# Mount Frontend static files if built
frontend_dist_path = os.path.realpath(
    os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")
)

if os.path.exists(frontend_dist_path):
    assets_dir = os.path.join(frontend_dist_path, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Never mask missing API routes with index.html
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")

        cleaned = full_path.lstrip("/\\")
        if cleaned:
            candidate = os.path.realpath(os.path.join(frontend_dist_path, cleaned))
            try:
                within_dist = os.path.commonpath([frontend_dist_path, candidate]) == frontend_dist_path
            except ValueError:
                within_dist = False
            if within_dist and os.path.isfile(candidate):
                return FileResponse(candidate)

        return FileResponse(os.path.join(frontend_dist_path, "index.html"))
else:
    @app.get("/")
    async def root():
        return {
            "system": settings.PROJECT_NAME,
            "version": settings.VERSION,
            "description": settings.DESCRIPTION,
            "docs": "/docs",
            "status": "online"
        }
