import hmac
import json
import os
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.config import settings
from app.dependencies import get_db
from app.utils.response_utils import error_response

# Import routers skeleton
from app.routers import (
    auth, students, scores, leaderboard, mentor,
    submissions, resume, profile, portfolio, ai, admin,
    student_portfolio
)

is_prod = (settings.ENVIRONMENT or "development").lower() == "production"

if is_prod and settings.SECRET_KEY == "change-this-secret-key-for-production-use":
    print("[SECURITY CRITICAL] Default SECRET_KEY is active in production! Rotate SECRET_KEY immediately.")

app = FastAPI(
    title="Student360 Backend",
    description="Centralized Student Intelligence & Portfolio Platform API",
    version="1.0.0",
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

allowed_origins = [
    settings.FRONTEND_URL,
    "https://kce-student360.vercel.app",
    "https://kce-student360-backend.onrender.com",
]
if not is_prod:
    allowed_origins.extend([
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ])

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(allowed_origins)),
    allow_origin_regex=r"https://kce-student360(-[a-z0-9-]+)?\.vercel\.app",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

@app.on_event("startup")
def startup_db_migrations():
    """Ensure local dev tables/columns exist. In production, skip DDL unless ALLOW_STARTUP_DDL=true."""
    allow_ddl = bool(getattr(settings, "ALLOW_STARTUP_DDL", False)) or (
        os.environ.get("ALLOW_STARTUP_DDL", "").strip().lower() in ("true", "1", "yes")
    )
    if is_prod and not allow_ddl:
        print("[STARTUP] Production mode: skipping automatic create_all/ALTER TABLE DDL.")
        return
    try:
        from app.database import engine, Base
        import app.models  # Register all models
        Base.metadata.create_all(bind=engine)
        
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_image VARCHAR;"))
            conn.execute(text("ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS profile_image VARCHAR;"))
            conn.execute(text("ALTER TABLE portfolio_customizations ADD COLUMN IF NOT EXISTS section_visibility_json TEXT;"))
    except Exception as e:
        print(f"[STARTUP MIGRATION WARNING] {e}")

# SECURITY: Local /uploads StaticFiles mount removed so student files are never
# served unauthenticated from disk. Private Storage objects are served via
# short-lived signed URLs after backend authorization checks.

# Health check route
@app.get("/health", tags=["System"])
def health_check(db: Session = Depends(get_db)):
    try:
        # Perform quick select check to ensure database is online
        db.execute(text("SELECT 1"))
        return {
            "status": "ok",
            "service": "Student360 Backend",
            "database": "connected",
            "database_provider": "supabase"
        }
    except Exception as e:
        return error_response(
            message=f"Database connection failed: {str(e)}",
            code="DATABASE_DISCONNECTED",
            status_code=500
        )

# Include API routers with prefixes
app.include_router(auth.router, prefix="/auth", tags=["Authentication"])
app.include_router(students.router, prefix="/students", tags=["Students"])
app.include_router(scores.router, prefix="/scores", tags=["Scores"])
app.include_router(leaderboard.router, prefix="/leaderboard", tags=["Leaderboard"])
app.include_router(mentor.router, prefix="/mentor", tags=["Mentor Approval"])
app.include_router(submissions.router, prefix="/student", tags=["Student Submissions"])
app.include_router(student_portfolio.router, prefix="/student", tags=["Student Portfolio"])
app.include_router(resume.router, prefix="/students", tags=["Student Resumes"])
app.include_router(profile.router, prefix="/users", tags=["User Profiles"])
app.include_router(portfolio.router, prefix="/portfolio", tags=["Public Portfolios"])
app.include_router(ai.router, prefix="/ai", tags=["AI Analytics"])
app.include_router(admin.router, prefix="/admin", tags=["Admin Portal"])

# Local /uploads directory is intentionally NOT mounted publicly.


def _is_maintenance_active() -> bool:
    """Fail-closed maintenance check: only explicit empty/false/0/off disables it."""
    raw = os.environ.get("MAINTENANCE_MODE")
    if raw is None:
        raw = getattr(settings, "MAINTENANCE_MODE", "false")
    val = str(raw).strip().lower()
    return val not in ("", "false", "0", "off")


def _has_valid_maintenance_bypass(headers) -> bool:
    """Constant-time check against a separately managed >=32-char secret. Ordinary JWTs never bypass."""
    secret = (
        os.environ.get("MAINTENANCE_BYPASS_SECRET")
        or getattr(settings, "MAINTENANCE_BYPASS_SECRET", None)
        or ""
    ).strip()
    if len(secret) < 32:
        return False
    provided = ""
    for k, v in headers:
        if k.lower() == b"x-maintenance-bypass-token":
            provided = v.decode("latin-1", errors="ignore").strip()
            break
    if not provided:
        return False
    return hmac.compare_digest(provided, secret)


class MaintenanceModeMiddleware:
    """Outermost pure-ASGI middleware enforcing fail-closed HTTP 503 during maintenance."""

    def __init__(self, asgi_app):
        self.app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not _is_maintenance_active():
            await self.app(scope, receive, send)
            return

        path = (scope.get("path") or "").rstrip("/") or "/"
        method = (scope.get("method") or "").upper()

        # Minimal non-sensitive health response exempted (no DB query or internal metadata)
        if path == "/health" and method == "GET":
            body = json.dumps({
                "status": "maintenance",
                "service": "Student360 Backend",
                "maintenance": True,
            }).encode("utf-8")
            await send({
                "type": "http.response.start",
                "status": 200,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"cache-control", b"no-store"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            })
            await send({"type": "http.response.body", "body": body})
            return

        if _has_valid_maintenance_bypass(scope.get("headers") or []):
            await self.app(scope, receive, send)
            return

        body = json.dumps({
            "detail": "Student360 is temporarily unavailable for scheduled maintenance."
        }).encode("utf-8")
        await send({
            "type": "http.response.start",
            "status": 503,
            "headers": [
                (b"content-type", b"application/json"),
                (b"cache-control", b"no-store"),
                (b"retry-after", b"300"),
                (b"content-length", str(len(body)).encode("ascii")),
            ],
        })
        await send({"type": "http.response.body", "body": body})


# Wrap AFTER all routes and CORSMiddleware so NOTHING can bypass maintenance mode.
app = MaintenanceModeMiddleware(app)

