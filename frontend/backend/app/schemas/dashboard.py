"""app/schemas/dashboard.py - Live dashboard summary payloads."""

from __future__ import annotations

from pydantic import BaseModel

from app.schemas.stocks import StockSummaryItem


class DashboardKpi(BaseModel):
    label: str
    value: str
    detail: str
    trend: str | None = None
    trend_direction: str | None = None


class DashboardAlert(BaseModel):
    severity: str
    title: str
    message: str


class DashboardSeriesPoint(BaseModel):
    date: str
    label: str
    predicted_participation_pct: float | None
    predicted_waste_pct: float | None
    menus_count: int


class DashboardMenuItem(BaseModel):
    ulid: str
    date: str
    secteur: int
    nom_plat: str
    code_plat: str
    entree: str | None = None
    dessert: str | None = None
    predicted_participation_pct: float | None = None
    predicted_waste_pct: float | None = None
    predicted_error: str | None = None
    updated_at: str


class DashboardImportItem(BaseModel):
    id: int
    imported_at: str
    file_name: str
    row_count: int
    selected_date: str | None = None
    cantine_id: int | None = None


class DashboardSummaryResponse(BaseModel):
    generated_at: str
    today_iso: str
    latest_import: DashboardImportItem | None
    total_imports: int
    total_active_users: int
    today_menus_count: int
    week_menus_count: int
    prediction_ready_count: int
    stock_critical_count: int
    kpis: list[DashboardKpi]
    alerts: list[DashboardAlert]
    series: list[DashboardSeriesPoint]
    critical_stocks: list[StockSummaryItem]
    today_menus: list[DashboardMenuItem]
    upcoming_menus: list[DashboardMenuItem]
    recent_menu_updates: list[DashboardMenuItem]
