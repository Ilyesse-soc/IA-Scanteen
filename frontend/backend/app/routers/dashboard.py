"""app/routers/dashboard.py - Live dashboard summary endpoint."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.csv_import import CsvImport
from app.models.menu import Menu
from app.models.user import User
from app.schemas.dashboard import (
    DashboardAlert,
    DashboardImportItem,
    DashboardKpi,
    DashboardMenuItem,
    DashboardSeriesPoint,
    DashboardSummaryResponse,
)
from app.services.stock_service import build_stocks_summary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
PARIS_TZ = ZoneInfo("Europe/Paris")


def _start_of_week(today: date) -> date:
    return today - timedelta(days=today.weekday())


def _menu_to_item(menu: Menu) -> DashboardMenuItem:
    return DashboardMenuItem(
        ulid=menu.ulid,
        date=menu.date.isoformat(),
        secteur=menu.secteur,
        nom_plat=menu.nom_plat,
        code_plat=menu.code_plat,
        entree=menu.entree,
        dessert=menu.dessert,
        predicted_participation_pct=round(menu.predicted_participation * 100, 1)
        if menu.predicted_participation is not None
        else None,
        predicted_waste_pct=round(menu.predicted_waste * 100, 1)
        if menu.predicted_waste is not None
        else None,
        predicted_error=menu.predicted_error,
        updated_at=menu.updated_at.isoformat(),
    )


def _avg(values: list[float | None]) -> float | None:
    valid = [value for value in values if value is not None]
    if not valid:
        return None
    return sum(valid) / len(valid)


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> DashboardSummaryResponse:
    now = datetime.now(PARIS_TZ)
    today = now.date()
    week_start = _start_of_week(today)
    week_end = week_start + timedelta(days=6)
    recent_start = today - timedelta(days=6)

    menus_result = await db.execute(
        select(Menu)
        .where(Menu.date >= recent_start, Menu.date <= week_end)
        .order_by(Menu.date.asc(), Menu.secteur.asc())
    )
    menus = list(menus_result.scalars().all())

    imports_result = await db.execute(
        select(CsvImport).order_by(CsvImport.imported_at.desc()).limit(5)
    )
    imports = list(imports_result.scalars().all())

    latest_import = imports[0] if imports else None
    stocks_summary = await build_stocks_summary(db, coverage_days=5)

    total_imports = int(
        (
            await db.execute(
                select(func.count()).select_from(CsvImport)
            )
        ).scalar_one()
    )
    total_active_users = int(
        (
            await db.execute(
                select(func.count()).select_from(User).where(User.status == "active")
            )
        ).scalar_one()
    )

    today_menus = [menu for menu in menus if menu.date == today]
    week_menus = [menu for menu in menus if week_start <= menu.date <= week_end]
    upcoming_menus = [menu for menu in menus if menu.date >= today][:8]

    predicted_today_avg = _avg([menu.predicted_participation for menu in today_menus])
    predicted_week_avg = _avg([menu.predicted_participation for menu in week_menus])
    waste_week_avg = _avg([menu.predicted_waste for menu in week_menus])

    prediction_ready_count = sum(
        1
        for menu in week_menus
        if menu.predicted_participation is not None and menu.predicted_waste is not None and not menu.predicted_error
    )
    prediction_error_count = sum(1 for menu in week_menus if menu.predicted_error)

    coverage_pct = round((len(week_menus) / 21) * 100, 1)
    prediction_coverage_pct = round((prediction_ready_count / len(week_menus)) * 100, 1) if week_menus else 0.0

    latest_import_age = None
    if latest_import is not None:
        latest_import_age = now.replace(tzinfo=None) - latest_import.imported_at

    alerts: list[DashboardAlert] = []
    if len(today_menus) < 3:
        alerts.append(
            DashboardAlert(
                severity="warning",
                title="Menus du jour incomplets",
                message=f"{len(today_menus)} secteur(s) sur 3 ont un menu publie pour aujourd'hui.",
            )
        )
    if prediction_error_count > 0:
        alerts.append(
            DashboardAlert(
                severity="critical",
                title="Predictions en erreur",
                message=f"{prediction_error_count} menu(s) de la semaine ont une erreur de prediction a verifier.",
            )
        )
    if stocks_summary.critical_count > 0:
        alerts.append(
            DashboardAlert(
                severity="critical",
                title="Stocks critiques detectes",
                message=f"{stocks_summary.critical_count} produit(s) demandent un reassort rapide.",
            )
        )
    if waste_week_avg is not None and waste_week_avg >= 0.22:
        alerts.append(
            DashboardAlert(
                severity="warning",
                title="Gaspillage previsionnel eleve",
                message=f"Gaspillage moyen prevu cette semaine: {waste_week_avg * 100:.1f}%.",
            )
        )
    if latest_import is None:
        alerts.append(
            DashboardAlert(
                severity="info",
                title="Aucun import CSV",
                message="La base ne contient encore aucun import de donnees recentes.",
            )
        )
    elif latest_import_age is not None and latest_import_age > timedelta(days=7):
        alerts.append(
            DashboardAlert(
                severity="info",
                title="Import a rafraichir",
                message=f"Dernier import base il y a {latest_import_age.days} jour(s).",
            )
        )

    if not alerts:
        alerts.append(
            DashboardAlert(
                severity="success",
                title="Flux de donnees nominal",
                message="Les menus et predictions disponibles sont synchronises dans le dashboard.",
            )
        )

    series: list[DashboardSeriesPoint] = []
    for index in range(7):
        day = recent_start + timedelta(days=index)
        day_menus = [menu for menu in menus if menu.date == day]
        avg_participation = _avg([menu.predicted_participation for menu in day_menus])
        avg_waste = _avg([menu.predicted_waste for menu in day_menus])
        series.append(
            DashboardSeriesPoint(
                date=day.isoformat(),
                label=day.strftime("%d/%m"),
                predicted_participation_pct=round(avg_participation * 100, 1) if avg_participation is not None else None,
                predicted_waste_pct=round(avg_waste * 100, 1) if avg_waste is not None else None,
                menus_count=len(day_menus),
            )
        )

    recent_menu_updates = sorted(
        menus,
        key=lambda menu: menu.updated_at,
        reverse=True,
    )[:6]

    latest_import_item = (
        DashboardImportItem(
            id=latest_import.id,
            imported_at=latest_import.imported_at.isoformat(),
            file_name=latest_import.file_name,
            row_count=latest_import.row_count,
            selected_date=latest_import.selected_date,
            cantine_id=latest_import.cantine_id,
        )
        if latest_import is not None
        else None
    )

    kpis = [
        DashboardKpi(
            label="Menus aujourd'hui",
            value=f"{len(today_menus)}/3",
            detail="Secteurs publies pour le service du jour",
            trend=f"{coverage_pct:.1f}% semaine",
            trend_direction="up" if len(today_menus) == 3 else "neutral",
        ),
        DashboardKpi(
            label="Participation moyenne prevue",
            value=f"{predicted_today_avg * 100:.1f}%"
            if predicted_today_avg is not None
            else "--",
            detail="Moyenne calculee sur les menus du jour avec prediction",
            trend=f"{predicted_week_avg * 100:.1f}% semaine"
            if predicted_week_avg is not None
            else "Pas assez de donnees",
            trend_direction="up" if predicted_today_avg is not None else "neutral",
        ),
        DashboardKpi(
            label="Gaspillage previsionnel",
            value=f"{waste_week_avg * 100:.1f}%"
            if waste_week_avg is not None
            else "--",
            detail="Moyenne des predictions de la semaine",
            trend=f"{prediction_coverage_pct:.1f}% predictions disponibles",
            trend_direction="down" if waste_week_avg is not None and waste_week_avg < 0.18 else "neutral",
        ),
        DashboardKpi(
            label="Base de donnees",
            value=str(total_imports),
            detail="Import(s) CSV historises dans la base",
            trend=latest_import.file_name if latest_import is not None else "Aucun import",
            trend_direction="up" if latest_import is not None else "neutral",
        ),
        DashboardKpi(
            label="Stocks critiques",
            value=str(stocks_summary.critical_count),
            detail="Produits en tension sur les menus a venir",
            trend=f"{stocks_summary.warning_count} a surveiller",
            trend_direction="down" if stocks_summary.critical_count > 0 else "up",
        ),
    ]

    return DashboardSummaryResponse(
        generated_at=now.isoformat(),
        today_iso=today.isoformat(),
        latest_import=latest_import_item,
        total_imports=total_imports,
        total_active_users=total_active_users,
        today_menus_count=len(today_menus),
        week_menus_count=len(week_menus),
        prediction_ready_count=prediction_ready_count,
        stock_critical_count=stocks_summary.critical_count,
        kpis=kpis,
        alerts=alerts,
        series=series,
        critical_stocks=stocks_summary.items[:5],
        today_menus=[_menu_to_item(menu) for menu in today_menus],
        upcoming_menus=[_menu_to_item(menu) for menu in upcoming_menus],
        recent_menu_updates=[_menu_to_item(menu) for menu in recent_menu_updates],
    )
