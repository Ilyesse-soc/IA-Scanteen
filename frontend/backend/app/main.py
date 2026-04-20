"""
app/main.py — FastAPI application entrypoint
"""

import logging
import sys

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database import Base, engine
from app.routers import auth, invitations, users
from app.routers import dashboard
from app.routers import csv_imports
from app.routers import inventory
from app.routers import menus
from app.routers import stocks

settings = get_settings()

# ── Structured JSON logging ──────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("smartcanteen")

# ── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title=f"{settings.app_name} API",
    description="API de gestion des accès utilisateurs pour SmartCanteen",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ──────────────────────────────────────────────────────────────────
app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(invitations.router, prefix="/api")
app.include_router(csv_imports.router, prefix="/api")
app.include_router(menus.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(stocks.router, prefix="/api")
app.include_router(inventory.router, prefix="/api")


# ── Ensure CSV imports table exists + drop legacy columns ─────────────────
@app.on_event("startup")
async def _ensure_csv_imports_table() -> None:
    from app.models.csv_import import CsvImport  # noqa: F401
    from sqlalchemy import text as sa_text

    async with engine.begin() as conn:
        await conn.run_sync(lambda sync_conn: CsvImport.__table__.create(sync_conn, checkfirst=True))
        # Drop csv_text if it still exists (legacy column, too large for big CSVs)
        try:
            await conn.execute(sa_text("ALTER TABLE csv_imports DROP COLUMN csv_text"))
        except Exception:
            pass  # Column already absent — nothing to do


@app.on_event("startup")
async def _ensure_menus_table() -> None:
    from app.models.menu import Menu  # noqa: F401
    from app.models.product import Product  # noqa: F401
    from app.models.recipe import Recipe  # noqa: F401
    from app.models.recipe_item import RecipeItem  # noqa: F401
    from sqlalchemy import text as sa_text

    async with engine.begin() as conn:
        await conn.run_sync(lambda sync_conn: Menu.__table__.create(sync_conn, checkfirst=True))
        await conn.run_sync(lambda sync_conn: Product.__table__.create(sync_conn, checkfirst=True))
        await conn.run_sync(lambda sync_conn: Recipe.__table__.create(sync_conn, checkfirst=True))
        await conn.run_sync(lambda sync_conn: RecipeItem.__table__.create(sync_conn, checkfirst=True))
        for stmt in (
            "ALTER TABLE menus ADD COLUMN planned_servings SMALLINT NULL",
            "ALTER TABLE menus ADD COLUMN recipe_id BIGINT UNSIGNED NULL",
        ):
            try:
                await conn.execute(sa_text(stmt))
            except Exception:
                pass


# ── SQLite bootstrap (mode 3 conteneurs) ───────────────────────────────────
@app.on_event("startup")
async def _bootstrap_sqlite_schema() -> None:
    if not settings.database_url.lower().startswith("sqlite"):
        return

    # Importer les modèles pour remplir Base.metadata
    from app.models import audit_log, invitation, refresh_token, user  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


# ── Error Handlers ───────────────────────────────────────────────────────────
@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": detail},
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": "HTTP_ERROR", "message": str(detail)}},
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_request: Request, exc: SQLAlchemyError):
    logger.error("Database error: %s", str(exc))
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "DATABASE_ERROR", "message": "An internal database error occurred."}},
    )


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled exception: %s", str(exc))
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "INTERNAL_ERROR", "message": "An unexpected error occurred."}},
    )


# ── Health check ─────────────────────────────────────────────────────────────
@app.get("/api/health", tags=["Health"])
async def health():
    return {"status": "ok", "app": settings.app_name}
