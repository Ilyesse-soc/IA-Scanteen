"""app/routers/stocks.py - Live stocks projection endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.stocks import StocksSummaryResponse
from app.services.stock_service import build_stocks_summary

router = APIRouter(prefix="/stocks", tags=["Stocks"])


@router.get("/summary", response_model=StocksSummaryResponse)
async def get_stocks_summary(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(get_current_user),
    coverage_days: int = Query(5, ge=1, le=14),
) -> StocksSummaryResponse:
    return await build_stocks_summary(db, coverage_days=coverage_days)
