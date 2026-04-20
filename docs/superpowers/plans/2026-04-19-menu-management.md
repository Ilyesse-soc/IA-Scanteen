# Menu Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Replace the static `/menu` mockup with a full CRUD calendar (week view, 5 days × 3 secteurs) that auto-runs an AI prediction on every save and caches the result.

**Architecture:** Menu endpoints live in the `dashboard-api` FastAPI backend (`frontend/backend/`), which already owns MariaDB via SQLAlchemy async. Next.js adds thin proxy routes that forward the `access_token` cookie as a Bearer header. Auto-prediction is orchestrated server-side in the FastAPI service: it calls Open-Meteo for weather, then the `ai-api` for prediction rates, and stores `predicted_participation` + `predicted_waste` (0–1 floats) back on the row.

**Tech Stack:** FastAPI 0.115, SQLAlchemy 2 async, aiomysql, httpx 0.28 (all already in `requirements.txt`), Next.js 16 Route Handlers, React 19, shadcn/ui, sonner toasts, date-fns 4, TypeScript 5, zod 4.

---

## Architecture Corrections vs. Design Spec

Two important corrections from what the spec described (for awareness — these are already incorporated into the tasks below):

- **`code_plat` is a string** (e.g. `"VBF"`, `"PLC"`) — the spec's SQL used `INT UNSIGNED`. All tasks use `VARCHAR(20)`.
- **AI response has no `predicted_covers`** — it returns `taux_participation_predit` and `taux_gaspillage_predit` (0–1 floats). Tasks store and display these rates (e.g., "75% participation · 12% gaspillage"), not a cover count.

---

## File Map

**Create:**
- `frontend/sql/002_menus_schema.sql` — DDL for `menus` table
- `frontend/backend/app/models/menu.py` — SQLAlchemy ORM model
- `frontend/backend/app/schemas/menu.py` — Pydantic I/O schemas
- `frontend/backend/app/services/menu_service.py` — CRUD + weather + AI prediction
- `frontend/backend/app/routers/menus.py` — FastAPI router

- `frontend/src/app/api/menus/route.ts` — Next.js proxy: GET list, POST create
- `frontend/src/app/api/menus/[ulid]/route.ts` — Next.js proxy: GET, PATCH, DELETE
- `frontend/src/app/api/menus/[ulid]/predict/route.ts` — Next.js proxy: POST recalculate

- `frontend/src/lib/api/menus.ts` — TypeScript client functions

**Modify:**
- `frontend/backend/app/config.py` — add `ai_api_url`, `canteen_lat`, `canteen_lon`
- `frontend/backend/app/main.py` — include menus router; create table at startup
- `docker-compose.yml` — expose `AI_API_URL` to `dashboard-api`
- `frontend/src/types/index.ts` — add `Menu`, `MenuListResponse`, `MenuCreateRequest`, `MenuUpdateRequest`
- `frontend/src/app/(dashboard)/menu/page.tsx` — full replacement

---

## Task 1: SQL Migration + SQLAlchemy Model

**Files:**
- Create: `frontend/sql/002_menus_schema.sql`
- Create: `frontend/backend/app/models/menu.py`

- [x] **Step 1: Write the SQL migration**

Create `frontend/sql/002_menus_schema.sql`:

```sql
-- ============================================================
-- SmartCanteen — Menus table
-- 002_menus_schema.sql
-- Compatible MariaDB 10.5+ / MySQL 8+
-- ============================================================

SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

CREATE TABLE IF NOT EXISTS `menus` (
  `id`                      BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `ulid`                    CHAR(26)         NOT NULL,
  `date`                    DATE             NOT NULL,
  `secteur`                 TINYINT UNSIGNED NOT NULL,
  `code_plat`               VARCHAR(20)      NOT NULL,
  `nom_plat`                VARCHAR(255)     NOT NULL,
  `entree`                  VARCHAR(255)     NULL,
  `dessert`                 VARCHAR(255)     NULL,
  `is_ferie`                TINYINT(1)       NOT NULL DEFAULT 0,
  `is_vacances`             TINYINT(1)       NOT NULL DEFAULT 0,

  -- Cached AI prediction
  `predicted_participation` FLOAT            NULL,
  `predicted_waste`         FLOAT            NULL,
  `predicted_at`            DATETIME         NULL,
  `predicted_error`         VARCHAR(255)     NULL,

  `created_by`              BIGINT UNSIGNED  NOT NULL,
  `created_at`              DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`              DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_menus_ulid`         (`ulid`),
  UNIQUE KEY `uq_menus_date_secteur` (`date`, `secteur`),
  KEY `idx_menus_date` (`date`),

  CONSTRAINT `chk_menus_secteur` CHECK (`secteur` BETWEEN 1 AND 3),

  CONSTRAINT `fk_menus_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- [x] **Step 2: Write the SQLAlchemy model**

Create `frontend/backend/app/models/menu.py`:

```python
"""app/models/menu.py — SQLAlchemy ORM model for menus table"""

from datetime import date, datetime

from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Date, DateTime,
    Float, ForeignKey, SmallInteger, String, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Menu(Base):
    __tablename__ = "menus"
    __table_args__ = (
        UniqueConstraint("date", "secteur", name="uq_menus_date_secteur"),
        CheckConstraint("secteur BETWEEN 1 AND 3", name="chk_menus_secteur"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    ulid: Mapped[str] = mapped_column(String(26), unique=True, nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    secteur: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    code_plat: Mapped[str] = mapped_column(String(20), nullable=False)
    nom_plat: Mapped[str] = mapped_column(String(255), nullable=False)
    entree: Mapped[str | None] = mapped_column(String(255), nullable=True)
    dessert: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_ferie: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    is_vacances: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")

    predicted_participation: Mapped[float | None] = mapped_column(Float, nullable=True)
    predicted_waste: Mapped[float | None] = mapped_column(Float, nullable=True)
    predicted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    predicted_error: Mapped[str | None] = mapped_column(String(255), nullable=True)

    created_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )
```

- [x] **Step 3: Verify import resolves**

Run from `frontend/backend/`:

```bash
python -c "from app.models.menu import Menu; print('OK')"
```

Expected: `OK`

- [x] **Step 4: Commit**

```bash
git add frontend/sql/002_menus_schema.sql frontend/backend/app/models/menu.py
git commit -m "feat(menus): add menus table SQL migration and SQLAlchemy model"
```

---

## Task 2: Pydantic Schemas

**Files:**
- Create: `frontend/backend/app/schemas/menu.py`

- [x] **Step 1: Write the schemas**

Create `frontend/backend/app/schemas/menu.py`:

```python
"""app/schemas/menu.py — Pydantic I/O schemas for menus"""

from datetime import date as DateType, datetime

from pydantic import BaseModel, Field


class MenuBase(BaseModel):
    date: DateType
    secteur: int = Field(..., ge=1, le=3)
    code_plat: str = Field(..., max_length=20)
    nom_plat: str = Field(..., max_length=255)
    entree: str | None = Field(None, max_length=255)
    dessert: str | None = Field(None, max_length=255)
    is_ferie: bool = False
    is_vacances: bool = False


class MenuCreate(MenuBase):
    pass


class MenuUpdate(BaseModel):
    code_plat: str | None = Field(None, max_length=20)
    nom_plat: str | None = Field(None, max_length=255)
    entree: str | None = Field(None, max_length=255)
    dessert: str | None = Field(None, max_length=255)
    is_ferie: bool | None = None
    is_vacances: bool | None = None


class MenuRead(MenuBase):
    ulid: str
    predicted_participation: float | None
    predicted_waste: float | None
    predicted_at: datetime | None
    predicted_error: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MenuListResponse(BaseModel):
    items: list[MenuRead]
    total: int
```

- [x] **Step 2: Verify import**

```bash
python -c "from app.schemas.menu import MenuCreate, MenuRead, MenuListResponse; print('OK')"
```

Expected: `OK`

- [x] **Step 3: Commit**

```bash
git add frontend/backend/app/schemas/menu.py
git commit -m "feat(menus): add Pydantic schemas for menu CRUD"
```

---

## Task 3: Config Extensions + Service Layer

**Files:**
- Modify: `frontend/backend/app/config.py`
- Modify: `docker-compose.yml`
- Create: `frontend/backend/app/services/menu_service.py`

- [x] **Step 1: Extend `config.py`**

Add three new fields to `Settings` in `frontend/backend/app/config.py` (inside the class body, after `cors_origins`):

```python
    # AI backend (used to auto-predict when a menu is saved)
    ai_api_url: str = "http://localhost:8001/api/v1"

    # Canteen location for Open-Meteo weather (defaults: Paris area)
    canteen_lat: float = 48.7739
    canteen_lon: float = 2.0050
```

- [x] **Step 2: Expose `AI_API_URL` to `dashboard-api` in docker-compose.yml**

In `docker-compose.yml`, under the `dashboard-api` service `environment` block, add:

```yaml
      AI_API_URL: http://ai-api:8000/api/v1
      CANTEEN_LAT: ${NEXT_PUBLIC_CANTEEN_LAT:-48.7739}
      CANTEEN_LON: ${NEXT_PUBLIC_CANTEEN_LON:-2.0050}
```

- [x] **Step 3: Verify config loads**

```bash
python -c "from app.config import get_settings; s = get_settings(); print(s.ai_api_url, s.canteen_lat)"
```

Expected output: `http://localhost:8001/api/v1 48.7739`

- [x] **Step 4: Write the service**

Create `frontend/backend/app/services/menu_service.py`:

```python
"""app/services/menu_service.py — CRUD + auto-prediction for menus"""

import logging
from datetime import date, datetime, timezone

import httpx
import ulid as ulid_lib
from sqlalchemy import and_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.menu import Menu
from app.schemas.menu import MenuCreate, MenuUpdate

logger = logging.getLogger("smartcanteen")

WEATHER_DEFAULTS = {"temperature": 12.0, "humidite": 65.0, "vent": 3.0}


async def list_menus_between(db: AsyncSession, from_date: date, to_date: date) -> list[Menu]:
    stmt = (
        select(Menu)
        .where(and_(Menu.date >= from_date, Menu.date <= to_date))
        .order_by(Menu.date, Menu.secteur)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def get_menu_by_ulid(db: AsyncSession, menu_ulid: str) -> Menu | None:
    stmt = select(Menu).where(Menu.ulid == menu_ulid)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def create_menu(db: AsyncSession, data: MenuCreate, created_by_id: int) -> Menu:
    menu = Menu(
        ulid=str(ulid_lib.new()),
        date=data.date,
        secteur=data.secteur,
        code_plat=data.code_plat,
        nom_plat=data.nom_plat,
        entree=data.entree,
        dessert=data.dessert,
        is_ferie=data.is_ferie,
        is_vacances=data.is_vacances,
        created_by=created_by_id,
    )
    db.add(menu)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise ValueError(f"Un menu existe déjà pour le {data.date} secteur {data.secteur}.")

    await run_prediction(db, menu)
    return menu


async def update_menu(db: AsyncSession, menu: Menu, data: MenuUpdate) -> Menu:
    ai_fields_changed = False
    if data.code_plat is not None and data.code_plat != menu.code_plat:
        menu.code_plat = data.code_plat
        ai_fields_changed = True
    if data.nom_plat is not None and data.nom_plat != menu.nom_plat:
        menu.nom_plat = data.nom_plat
        ai_fields_changed = True
    if data.is_ferie is not None and data.is_ferie != menu.is_ferie:
        menu.is_ferie = data.is_ferie
        ai_fields_changed = True
    if data.is_vacances is not None and data.is_vacances != menu.is_vacances:
        menu.is_vacances = data.is_vacances
        ai_fields_changed = True
    if data.entree is not None:
        menu.entree = data.entree
    if data.dessert is not None:
        menu.dessert = data.dessert

    await db.flush()

    if ai_fields_changed:
        await run_prediction(db, menu)

    return menu


async def delete_menu(db: AsyncSession, menu: Menu) -> None:
    await db.delete(menu)
    await db.flush()


async def run_prediction(db: AsyncSession, menu: Menu) -> None:
    settings = get_settings()
    weather = await _fetch_weather(menu.date, settings.canteen_lat, settings.canteen_lon)

    payload = {
        "date": str(menu.date),
        "secteur": menu.secteur,
        "code_plat": menu.code_plat,
        "plat": menu.nom_plat,
        "is_ferie": menu.is_ferie,
        "is_vacances": menu.is_vacances,
        "temperature": weather["temperature"],
        "humidite": weather["humidite"],
        "vent": weather["vent"],
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(f"{settings.ai_api_url}/predictions", json=payload)

        if res.status_code == 200:
            data = res.json()
            menu.predicted_participation = data["taux_participation_predit"]
            menu.predicted_waste = data["taux_gaspillage_predit"]
            menu.predicted_at = datetime.now(timezone.utc)
            menu.predicted_error = None
        else:
            menu.predicted_participation = None
            menu.predicted_waste = None
            menu.predicted_at = None
            menu.predicted_error = f"AI {res.status_code}"

    except Exception as exc:
        logger.warning("Menu prediction failed for %s: %s", menu.ulid, exc)
        menu.predicted_participation = None
        menu.predicted_waste = None
        menu.predicted_at = None
        menu.predicted_error = str(exc)[:255]

    await db.flush()


async def _fetch_weather(menu_date: date, lat: float, lon: float) -> dict:
    today = date.today()
    base_url = (
        "https://archive-api.open-meteo.com/v1/archive"
        if menu_date < today
        else "https://api.open-meteo.com/v1/forecast"
    )
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": str(menu_date),
        "end_date": str(menu_date),
        "daily": "temperature_2m_mean,relative_humidity_2m_mean,wind_speed_10m_max",
        "timezone": "Europe/Paris",
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(base_url, params=params)
        if res.status_code != 200:
            return WEATHER_DEFAULTS.copy()
        daily = res.json().get("daily", {})
        return {
            "temperature": (daily.get("temperature_2m_mean") or [None])[0] or WEATHER_DEFAULTS["temperature"],
            "humidite": (daily.get("relative_humidity_2m_mean") or [None])[0] or WEATHER_DEFAULTS["humidite"],
            "vent": (daily.get("wind_speed_10m_max") or [None])[0] or WEATHER_DEFAULTS["vent"],
        }
    except Exception:
        return WEATHER_DEFAULTS.copy()
```

- [x] **Step 5: Verify import**

```bash
python -c "from app.services.menu_service import create_menu, run_prediction; print('OK')"
```

Expected: `OK`

- [x] **Step 6: Commit**

```bash
git add frontend/backend/app/config.py docker-compose.yml frontend/backend/app/services/menu_service.py
git commit -m "feat(menus): add config extensions and menu service with CRUD + auto-prediction"
```

---

## Task 4: FastAPI Router + Registration

**Files:**
- Create: `frontend/backend/app/routers/menus.py`
- Modify: `frontend/backend/app/main.py`

- [x] **Step 1: Write the router**

Create `frontend/backend/app/routers/menus.py`:

```python
"""app/routers/menus.py — CRUD endpoints for menu management"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user, require_role
from app.models.user import User
from app.schemas.menu import MenuCreate, MenuListResponse, MenuRead, MenuUpdate
from app.services.menu_service import (
    create_menu,
    delete_menu,
    get_menu_by_ulid,
    list_menus_between,
    run_prediction,
    update_menu,
)

router = APIRouter(prefix="/menus", tags=["Menus"])


@router.get("", response_model=MenuListResponse)
async def list_menus_endpoint(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    from_date: date = Query(..., alias="from"),
    to_date: date = Query(..., alias="to"),
):
    items = await list_menus_between(db, from_date, to_date)
    return MenuListResponse(
        items=[MenuRead.model_validate(m) for m in items],
        total=len(items),
    )


@router.post("", response_model=MenuRead, status_code=status.HTTP_201_CREATED)
async def create_menu_endpoint(
    body: MenuCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin", "predictor"))],
):
    try:
        menu = await create_menu(db, body, current_user.id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "MENU_CONFLICT", "message": str(exc)},
        )
    return MenuRead.model_validate(menu)


@router.get("/{ulid}", response_model=MenuRead)
async def get_menu_endpoint(
    ulid: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    menu = await get_menu_by_ulid(db, ulid)
    if menu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MENU_NOT_FOUND", "message": "Menu introuvable."},
        )
    return MenuRead.model_validate(menu)


@router.patch("/{ulid}", response_model=MenuRead)
async def update_menu_endpoint(
    ulid: str,
    body: MenuUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin", "predictor"))],
):
    menu = await get_menu_by_ulid(db, ulid)
    if menu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MENU_NOT_FOUND", "message": "Menu introuvable."},
        )
    menu = await update_menu(db, menu, body)
    return MenuRead.model_validate(menu)


@router.delete("/{ulid}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_menu_endpoint(
    ulid: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin", "predictor"))],
):
    menu = await get_menu_by_ulid(db, ulid)
    if menu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MENU_NOT_FOUND", "message": "Menu introuvable."},
        )
    await delete_menu(db, menu)


@router.post("/{ulid}/predict", response_model=MenuRead)
async def predict_menu_endpoint(
    ulid: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin", "predictor"))],
):
    menu = await get_menu_by_ulid(db, ulid)
    if menu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MENU_NOT_FOUND", "message": "Menu introuvable."},
        )
    await run_prediction(db, menu)
    return MenuRead.model_validate(menu)
```

- [x] **Step 2: Register the router and ensure table creation in `main.py`**

In `frontend/backend/app/main.py`, add the menus router import and include it:

At the top import block, add:
```python
from app.routers import menus
```

In the `# ── Routers ──` section, add:
```python
app.include_router(menus.router, prefix="/api")
```

Add a new startup handler (after the existing `_ensure_csv_imports_table`):
```python
@app.on_event("startup")
async def _ensure_menus_table() -> None:
    from app.models.menu import Menu  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(lambda sync_conn: Menu.__table__.create(sync_conn, checkfirst=True))
```

- [x] **Step 3: Verify the server starts and docs show the menus routes**

Start the backend:
```bash
cd frontend/backend
uvicorn app.main:app --reload --port 8000
```

Open `http://localhost:8000/docs` and confirm `/api/menus` routes are listed under **Menus** tag.

- [x] **Step 4: Manual API smoke test**

Get an access token first:
```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@company.com","password":"ChangeMe123!"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
```

Create a menu:
```bash
curl -s -X POST http://localhost:8000/api/menus \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "date": "2026-04-21",
    "secteur": 1,
    "code_plat": "VBF",
    "nom_plat": "Bœuf bourguignon",
    "entree": "Salade verte",
    "dessert": "Yaourt",
    "is_ferie": false,
    "is_vacances": false
  }' | python3 -m json.tool
```

Expected: JSON with `ulid`, `predicted_participation` (float or null), `predicted_error` (null or message).

Verify duplicate returns 409:
```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:8000/api/menus \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"date":"2026-04-21","secteur":1,"code_plat":"VBF","nom_plat":"Test","is_ferie":false,"is_vacances":false}'
```

Expected: `409`

- [x] **Step 5: Commit**

```bash
git add frontend/backend/app/routers/menus.py frontend/backend/app/main.py
git commit -m "feat(menus): add FastAPI menus router and register with startup table creation"
```

---

## Task 5: TypeScript Types + Next.js Proxy Routes

**Files:**
- Modify: `frontend/src/types/index.ts`
- Create: `frontend/src/app/api/menus/route.ts`
- Create: `frontend/src/app/api/menus/[ulid]/route.ts`
- Create: `frontend/src/app/api/menus/[ulid]/predict/route.ts`

- [x] **Step 1: Add Menu types to `frontend/src/types/index.ts`**

Append to the bottom of the file:

```typescript
// ─────────────────────────────────────────────────────────────────────────────
// Menus
// ─────────────────────────────────────────────────────────────────────────────

export interface Menu {
  ulid: string;
  date: string;          // YYYY-MM-DD
  secteur: 1 | 2 | 3;
  code_plat: string;
  nom_plat: string;
  entree: string | null;
  dessert: string | null;
  is_ferie: boolean;
  is_vacances: boolean;
  predicted_participation: number | null;  // 0–1 rate
  predicted_waste: number | null;          // 0–1 rate
  predicted_at: string | null;
  predicted_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuListResponse {
  items: Menu[];
  total: number;
}

export interface MenuCreateRequest {
  date: string;
  secteur: 1 | 2 | 3;
  code_plat: string;
  nom_plat: string;
  entree?: string;
  dessert?: string;
  is_ferie: boolean;
  is_vacances: boolean;
}

export interface MenuUpdateRequest {
  code_plat?: string;
  nom_plat?: string;
  entree?: string | null;
  dessert?: string | null;
  is_ferie?: boolean;
  is_vacances?: boolean;
}
```

- [x] **Step 2: Create the list/create proxy route**

Create `frontend/src/app/api/menus/route.ts`:

```typescript
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });

  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Corps JSON invalide." } },
      { status: 400 }
    );
  }

  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });

  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
```

- [x] **Step 3: Create the single-menu proxy route**

Create `frontend/src/app/api/menus/[ulid]/route.ts`:

```typescript
import type { NextRequest } from "next/server";
import type { RouteContext } from "next/dist/server/route-context";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/menus/[ulid]">) {
  const { ulid } = await ctx.params;
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/menus/[ulid]">) {
  const { ulid } = await ctx.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Corps JSON invalide." } },
      { status: 400 }
    );
  }
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeader },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/menus/[ulid]">) {
  const { ulid } = await ctx.params;
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    method: "DELETE",
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });

  if (res.status === 204) return new NextResponse(null, { status: 204 });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
```

- [x] **Step 4: Create the predict proxy route**

Create `frontend/src/app/api/menus/[ulid]/predict/route.ts`:

```typescript
import type { NextRequest } from "next/server";
import type { RouteContext } from "next/dist/server/route-context";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

export async function POST(_req: NextRequest, ctx: RouteContext<"/api/menus/[ulid]/predict">) {
  const { ulid } = await ctx.params;
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${API_URL}/menus/${ulid}/predict`, {
    method: "POST",
    headers: authHeader,
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
```

- [x] **Step 5: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [x] **Step 6: Commit**

```bash
git add frontend/src/types/index.ts \
        frontend/src/app/api/menus/route.ts \
        frontend/src/app/api/menus/[ulid]/route.ts \
        frontend/src/app/api/menus/[ulid]/predict/route.ts
git commit -m "feat(menus): add TypeScript types and Next.js proxy routes for menus API"
```

---

## Task 6: Client API Library

**Files:**
- Create: `frontend/src/lib/api/menus.ts`

- [x] **Step 1: Write the client module**

Create `frontend/src/lib/api/menus.ts`:

```typescript
import type { Menu, MenuCreateRequest, MenuListResponse, MenuUpdateRequest } from "@/types";

export async function listMenusApi(from: string, to: string): Promise<MenuListResponse> {
  const res = await fetch(`/api/menus?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  if (!res.ok) throw new Error("Impossible de charger les menus.");
  return res.json();
}

export async function createMenuApi(data: MenuCreateRequest): Promise<Menu> {
  const res = await fetch("/api/menus", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (res.status === 409) throw new Error("Un menu existe déjà pour ce jour/secteur.");
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? "Erreur lors de la création du menu.");
  }
  return res.json();
}

export async function updateMenuApi(ulid: string, data: MenuUpdateRequest): Promise<Menu> {
  const res = await fetch(`/api/menus/${ulid}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? "Erreur lors de la mise à jour.");
  }
  return res.json();
}

export async function deleteMenuApi(ulid: string): Promise<void> {
  const res = await fetch(`/api/menus/${ulid}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Erreur lors de la suppression.");
}

export async function recalculatePredictionApi(ulid: string): Promise<Menu> {
  const res = await fetch(`/api/menus/${ulid}/predict`, { method: "POST" });
  if (!res.ok) throw new Error("Erreur lors du recalcul de la prédiction.");
  return res.json();
}
```

- [x] **Step 2: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors.

- [x] **Step 3: Commit**

```bash
git add frontend/src/lib/api/menus.ts
git commit -m "feat(menus): add TypeScript client functions for menus API"
```

---

## Task 7: Replace menu/page.tsx

**Files:**
- Modify: `frontend/src/app/(dashboard)/menu/page.tsx` (full rewrite)

- [x] **Step 1: Write the new page**

Replace the entire contents of `frontend/src/app/(dashboard)/menu/page.tsx` with:

```tsx
"use client";

import { useState, useCallback, useEffect } from "react";
import {
  startOfWeek, endOfWeek, addWeeks, addDays, format,
} from "date-fns";
import { fr } from "date-fns/locale";
import { Topbar } from "@/components/topbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ChevronLeft, ChevronRight, Plus, Pencil, Trash2, RefreshCw, Loader2, Cloud, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { useHasRole } from "@/lib/auth/hooks";
import {
  listMenusApi, createMenuApi, updateMenuApi, deleteMenuApi, recalculatePredictionApi,
} from "@/lib/api/menus";
import type { Menu, MenuCreateRequest, MenuUpdateRequest } from "@/types";

const SECTEURS = [1, 2, 3] as const;
const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];

const CODE_PLAT_OPTIONS = [
  { value: "VBF", label: "VBF — Viande bovine française" },
  { value: "VPF", label: "VPF — Viande de porc française" },
  { value: "PLC", label: "PLC — Poulet label" },
  { value: "AB",  label: "AB — Agriculture biologique" },
  { value: "EBR", label: "EBR — Élevage biologique" },
  { value: "BBC", label: "BBC — Bœuf bio certifié" },
  { value: "FLS", label: "FLS — Filière locale saisonnière" },
  { value: "INCONNU", label: "Autre / inconnu" },
];

function isoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function getWeekDays(weekStart: Date): Date[] {
  return [0, 1, 2, 3, 4].map((i) => addDays(weekStart, i));
}

// ── PredictionBadge ──────────────────────────────────────────────────────────

function PredictionBadge({
  menu,
  canWrite,
  onRecalculate,
}: {
  menu: Menu;
  canWrite: boolean;
  onRecalculate: () => void;
}) {
  if (menu.predicted_error) {
    return (
      <div className="flex items-center gap-1.5 mt-2">
        <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-xs gap-1">
          <AlertTriangle size={10} />
          Prédiction indisponible
        </Badge>
        {canWrite && (
          <button
            onClick={onRecalculate}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <RefreshCw size={10} /> Recalculer
          </button>
        )}
      </div>
    );
  }

  if (menu.predicted_participation !== null && menu.predicted_waste !== null) {
    const part = Math.round(menu.predicted_participation * 100);
    const waste = Math.round(menu.predicted_waste * 100);
    return (
      <div className="flex items-center gap-1 mt-2">
        <Cloud size={11} className="text-muted-foreground" />
        <span className="text-xs text-muted-foreground">
          <strong className="text-foreground">{part}%</strong> part.
          {" · "}
          <strong className="text-foreground">{waste}%</strong> gaspillage
        </span>
      </div>
    );
  }

  return null;
}

// ── MenuCard ─────────────────────────────────────────────────────────────────

function MenuCard({
  menu,
  canWrite,
  onEdit,
  onDelete,
  onRecalculate,
}: {
  menu: Menu;
  canWrite: boolean;
  onEdit: (m: Menu) => void;
  onDelete: (m: Menu) => void;
  onRecalculate: (m: Menu) => void;
}) {
  return (
    <div className="rounded-lg border bg-card p-3 space-y-1 relative group min-h-[90px]">
      {menu.entree && (
        <p className="text-[10px] text-muted-foreground leading-tight">{menu.entree}</p>
      )}
      <p className="text-sm font-semibold text-foreground leading-tight">{menu.nom_plat}</p>
      {menu.dessert && (
        <p className="text-[10px] text-muted-foreground leading-tight">{menu.dessert}</p>
      )}
      <PredictionBadge menu={menu} canWrite={canWrite} onRecalculate={() => onRecalculate(menu)} />

      {canWrite && (
        <div className="absolute top-2 right-2 hidden group-hover:flex gap-1">
          <button
            onClick={() => onEdit(menu)}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
          >
            <Pencil size={12} />
          </button>
          <button
            onClick={() => onDelete(menu)}
            className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

// ── Empty cell ───────────────────────────────────────────────────────────────

function EmptyCell({ canWrite, onClick }: { canWrite: boolean; onClick: () => void }) {
  if (!canWrite) {
    return <div className="rounded-lg border border-dashed bg-muted/20 min-h-[90px]" />;
  }
  return (
    <button
      onClick={onClick}
      className="w-full rounded-lg border border-dashed bg-muted/20 min-h-[90px] flex items-center justify-center text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
    >
      <Plus size={16} />
    </button>
  );
}

// ── MenuFormDialog ────────────────────────────────────────────────────────────

interface FormState {
  code_plat: string;
  nom_plat: string;
  entree: string;
  dessert: string;
  is_ferie: boolean;
  is_vacances: boolean;
}

function MenuFormDialog({
  open,
  onClose,
  onSaved,
  prefillDate,
  prefillSecteur,
  editMenu,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (menu: Menu) => void;
  prefillDate?: string;
  prefillSecteur?: 1 | 2 | 3;
  editMenu?: Menu;
}) {
  const isEdit = editMenu !== undefined;

  const [form, setForm] = useState<FormState>({
    code_plat: editMenu?.code_plat ?? "VBF",
    nom_plat: editMenu?.nom_plat ?? "",
    entree: editMenu?.entree ?? "",
    dessert: editMenu?.dessert ?? "",
    is_ferie: editMenu?.is_ferie ?? false,
    is_vacances: editMenu?.is_vacances ?? false,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        code_plat: editMenu?.code_plat ?? "VBF",
        nom_plat: editMenu?.nom_plat ?? "",
        entree: editMenu?.entree ?? "",
        dessert: editMenu?.dessert ?? "",
        is_ferie: editMenu?.is_ferie ?? false,
        is_vacances: editMenu?.is_vacances ?? false,
      });
    }
  }, [open, editMenu]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nom_plat.trim()) {
      toast.error("Le nom du plat est requis.");
      return;
    }
    setLoading(true);
    try {
      let saved: Menu;
      if (isEdit) {
        const patch: MenuUpdateRequest = {
          code_plat: form.code_plat,
          nom_plat: form.nom_plat,
          entree: form.entree || null,
          dessert: form.dessert || null,
          is_ferie: form.is_ferie,
          is_vacances: form.is_vacances,
        };
        saved = await updateMenuApi(editMenu!.ulid, patch);
      } else {
        const payload: MenuCreateRequest = {
          date: prefillDate!,
          secteur: prefillSecteur!,
          code_plat: form.code_plat,
          nom_plat: form.nom_plat,
          entree: form.entree || undefined,
          dessert: form.dessert || undefined,
          is_ferie: form.is_ferie,
          is_vacances: form.is_vacances,
        };
        saved = await createMenuApi(payload);
      }
      toast.success(isEdit ? "Menu mis à jour." : "Menu créé avec prédiction.");
      onSaved(saved);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Modifier le menu" : "Nouveau menu"}</DialogTitle>
        </DialogHeader>

        {!isEdit && prefillDate && prefillSecteur && (
          <p className="text-sm text-muted-foreground -mt-2">
            {prefillDate} — Secteur {prefillSecteur}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Code plat principal</label>
            <select
              value={form.code_plat}
              onChange={(e) => setForm((f) => ({ ...f, code_plat: e.target.value }))}
              className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {CODE_PLAT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Nom du plat <span className="text-destructive">*</span></label>
            <Input
              value={form.nom_plat}
              onChange={(e) => setForm((f) => ({ ...f, nom_plat: e.target.value }))}
              placeholder="ex : Filet de saumon beurre citron"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Entrée</label>
              <Input
                value={form.entree}
                onChange={(e) => setForm((f) => ({ ...f, entree: e.target.value }))}
                placeholder="ex : Salade verte"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Dessert</label>
              <Input
                value={form.dessert}
                onChange={(e) => setForm((f) => ({ ...f, dessert: e.target.value }))}
                placeholder="ex : Yaourt"
              />
            </div>
          </div>

          <div className="flex gap-5">
            {[
              { key: "is_ferie", label: "Jour férié" },
              { key: "is_vacances", label: "Vacances scolaires" },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={form[key as keyof FormState] as boolean}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                  className="w-4 h-4 rounded border-input"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Annuler
            </Button>
            <Button type="submit" disabled={loading} className="gap-2">
              {loading ? (
                <><Loader2 size={14} className="animate-spin" /> Prédiction en cours…</>
              ) : (
                isEdit ? "Enregistrer" : "Créer"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function MenuPage() {
  const canWrite = useHasRole("admin", "predictor");

  const [weekStart, setWeekStart] = useState<Date>(() => {
    const today = new Date();
    return startOfWeek(today, { weekStartsOn: 1 });
  });
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [prefillDate, setPrefillDate] = useState<string | undefined>();
  const [prefillSecteur, setPrefillSecteur] = useState<1 | 2 | 3 | undefined>();
  const [editMenu, setEditMenu] = useState<Menu | undefined>();

  const weekDays = getWeekDays(weekStart);
  const fromIso = isoDate(weekDays[0]);
  const toIso = isoDate(weekDays[4]);

  const loadMenus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMenusApi(fromIso, toIso);
      setMenus(res.items);
    } catch {
      toast.error("Impossible de charger les menus.");
    } finally {
      setLoading(false);
    }
  }, [fromIso, toIso]);

  useEffect(() => {
    void loadMenus();
  }, [loadMenus]);

  const handleSaved = (saved: Menu) => {
    setMenus((prev) => {
      const idx = prev.findIndex((m) => m.ulid === saved.ulid);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
  };

  const handleDelete = async (menu: Menu) => {
    if (!confirm(`Supprimer le menu "${menu.nom_plat}" ?`)) return;
    try {
      await deleteMenuApi(menu.ulid);
      setMenus((prev) => prev.filter((m) => m.ulid !== menu.ulid));
      toast.success("Menu supprimé.");
    } catch {
      toast.error("Erreur lors de la suppression.");
    }
  };

  const handleRecalculate = async (menu: Menu) => {
    try {
      const updated = await recalculatePredictionApi(menu.ulid);
      handleSaved(updated);
      toast.success("Prédiction recalculée.");
    } catch {
      toast.error("Erreur lors du recalcul.");
    }
  };

  const openCreate = (date: string, secteur: 1 | 2 | 3) => {
    setEditMenu(undefined);
    setPrefillDate(date);
    setPrefillSecteur(secteur);
    setDialogOpen(true);
  };

  const openEdit = (menu: Menu) => {
    setEditMenu(menu);
    setPrefillDate(undefined);
    setPrefillSecteur(undefined);
    setDialogOpen(true);
  };

  const getMenu = (day: Date, secteur: 1 | 2 | 3): Menu | undefined =>
    menus.find((m) => m.date === isoDate(day) && m.secteur === secteur);

  const weekLabel = `${format(weekDays[0], "d MMM", { locale: fr })} – ${format(weekDays[4], "d MMM yyyy", { locale: fr })}`;

  return (
    <>
      <Topbar title="Menus" breadcrumb={[{ label: "Dashboard", href: "/" }]} />
      <main className="p-6 space-y-6 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setWeekStart((w) => addWeeks(w, -1))}
              className="p-2 rounded-lg border hover:bg-muted"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold text-sm min-w-[190px] text-center">
              Semaine du {weekLabel}
            </span>
            <button
              onClick={() => setWeekStart((w) => addWeeks(w, 1))}
              className="p-2 rounded-lg border hover:bg-muted"
            >
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
              className="text-sm text-muted-foreground hover:text-foreground border rounded-lg px-3 py-1.5"
            >
              Aujourd'hui
            </button>
          </div>

          {loading && <Loader2 size={16} className="animate-spin text-muted-foreground" />}
        </div>

        {/* Grid */}
        {menus.length === 0 && !loading && (
          <p className="text-sm text-muted-foreground text-center py-8">
            Aucun menu cette semaine —{" "}
            {canWrite ? "commencez par cliquer sur + dans une case." : "revenez plus tard."}
          </p>
        )}

        <div className="space-y-6">
          {weekDays.map((day, i) => (
            <div key={isoDate(day)}>
              <p className="text-sm font-semibold text-foreground mb-2">
                {WEEKDAYS[i]} {format(day, "d MMMM", { locale: fr })}
              </p>
              <div className="grid grid-cols-3 gap-3">
                {SECTEURS.map((secteur) => {
                  const menu = getMenu(day, secteur);
                  return (
                    <div key={secteur}>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">
                        Secteur {secteur}
                      </p>
                      {menu ? (
                        <MenuCard
                          menu={menu}
                          canWrite={canWrite}
                          onEdit={openEdit}
                          onDelete={handleDelete}
                          onRecalculate={handleRecalculate}
                        />
                      ) : (
                        <EmptyCell
                          canWrite={canWrite}
                          onClick={() => openCreate(isoDate(day), secteur)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <MenuFormDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onSaved={handleSaved}
          prefillDate={prefillDate}
          prefillSecteur={prefillSecteur}
          editMenu={editMenu}
        />
      </main>
    </>
  );
}
```

- [x] **Step 2: Type-check**

```bash
cd frontend
npx tsc --noEmit
```

Expected: no errors. Fix any TypeScript errors before continuing.

- [x] **Step 3: Start dev server and verify visually**

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000/menu`. Verify:
- Week navigator shows current week (Mon–Fri)
- ← / → navigate weeks; "Aujourd'hui" resets
- As admin/predictor: `[+]` buttons visible in empty cells, hovering a card shows ✎/🗑
- As reader: `[+]` buttons hidden, no edit icons

- [x] **Step 4: Test create flow**

Click `[+]` on any empty cell. Fill in the form:
- Code plat: `VBF`
- Nom du plat: `Bœuf bourguignon`
- Entrée: `Salade verte`

Submit. Verify:
- Button shows "Prédiction en cours…" spinner while waiting
- Card appears with `predicted_participation` + `predicted_waste` if AI is running, or amber badge if not
- Toast "Menu créé avec prédiction." appears

- [x] **Step 5: Test edit + delete**

Click ✎ on an existing card → modal pre-fills fields → change plat name → Save → card updates.
Click 🗑 → confirm dialog → card disappears.

- [x] **Step 6: Test recalculate**

Force a prediction error: temporarily stop the AI backend. Create a menu. Badge shows "Prédiction indisponible" with "Recalculer" link. Restart AI backend. Click "Recalculer". Badge updates.

- [x] **Step 7: Commit**

```bash
git add frontend/src/app/(dashboard)/menu/page.tsx
git commit -m "feat(menus): replace static mockup with full CRUD week view and auto-prediction"
```

---

## Self-Review Checklist

Before marking this plan complete, verify:

- [x] `code_plat` is `VARCHAR(20)` everywhere (SQL, model, schemas, TypeScript types) — never `INT`
- [x] Prediction fields are `predicted_participation` + `predicted_waste` (floats 0–1) — never `predicted_covers`
- [x] Next.js 16 route handlers use `await ctx.params` (async params)
- [x] `run_prediction` swallows all errors and writes `predicted_error` — never raises
- [x] `create_menu` raises `ValueError` on unique constraint violation (caught by router → 409)
- [x] Reader role sees the page in read-only mode (no `[+]`, no edit icons)
- [x] `docker-compose.yml` passes `AI_API_URL` to `dashboard-api`
