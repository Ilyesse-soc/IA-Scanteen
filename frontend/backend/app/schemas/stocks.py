"""app/schemas/stocks.py - Live stock projection payloads."""

from __future__ import annotations

from pydantic import BaseModel


class StockSummaryItem(BaseModel):
    product: str
    unit: str
    required_quantity: float
    reference_stock: float
    remaining_quantity: float
    warning_threshold: float
    critical_threshold: float
    status: str
    source_menu_count: int
    labels: list[str]


class StocksSummaryResponse(BaseModel):
    generated_at: str
    coverage_days: int
    critical_count: int
    warning_count: int
    healthy_count: int
    items: list[StockSummaryItem]
