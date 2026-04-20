"""app/services/stock_service.py - Data-driven stock calculations."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.menu import Menu
from app.models.product import Product
from app.models.recipe import Recipe
from app.models.recipe_item import RecipeItem
from app.schemas.stocks import StockSummaryItem, StocksSummaryResponse

PARIS_TZ = ZoneInfo("Europe/Paris")


async def build_stocks_summary(db: AsyncSession, coverage_days: int = 5) -> StocksSummaryResponse:
    today = datetime.now(PARIS_TZ).date()
    end_date = today + timedelta(days=max(0, coverage_days - 1))

    products = list(
        (
            await db.execute(
                select(Product).where(Product.is_active == True).order_by(Product.name.asc())  # noqa: E712
            )
        ).scalars().all()
    )
    product_by_id = {product.id: product for product in products}

    menus = list(
        (
            await db.execute(
                select(Menu)
                .options(
                    selectinload(Menu.recipe)
                    .selectinload(Recipe.items)
                    .selectinload(RecipeItem.product)
                )
                .where(and_(Menu.date >= today, Menu.date <= end_date))
                .order_by(Menu.date.asc(), Menu.secteur.asc())
            )
        ).scalars().all()
    )

    requirements: dict[int, dict[str, object]] = defaultdict(
        lambda: {
            "required_quantity": 0.0,
            "menu_ulids": set(),
        }
    )

    for menu in menus:
        if menu.recipe is None or menu.planned_servings is None or menu.planned_servings <= 0:
            continue

        for item in menu.recipe.items:
            if item.product_id not in product_by_id:
                continue
            aggregate = requirements[item.product_id]
            aggregate["required_quantity"] = float(aggregate["required_quantity"]) + (
                float(item.quantity_per_serving) * menu.planned_servings
            )
            menu_ulids = aggregate["menu_ulids"]
            assert isinstance(menu_ulids, set)
            menu_ulids.add(menu.ulid)

    items: list[StockSummaryItem] = []
    for product in products:
        aggregate = requirements.get(product.id, {"required_quantity": 0.0, "menu_ulids": set()})
        required_quantity = round(float(aggregate["required_quantity"]), 2)
        remaining_quantity = round(float(product.current_stock) - required_quantity, 2)
        warning_threshold = round(float(product.warning_threshold), 2)
        critical_threshold = round(float(product.critical_threshold), 2)
        labels: list[str] = []

        if critical_threshold > warning_threshold:
            labels.append("Seuils incoherents")

        if remaining_quantity <= critical_threshold:
            status = "critical"
        elif remaining_quantity <= warning_threshold:
            status = "warning"
        else:
            status = "healthy"

        items.append(
            StockSummaryItem(
                product=product.name,
                unit=product.unit,
                required_quantity=required_quantity,
                reference_stock=round(float(product.current_stock), 2),
                remaining_quantity=remaining_quantity,
                warning_threshold=warning_threshold,
                critical_threshold=critical_threshold,
                status=status,
                source_menu_count=len(aggregate["menu_ulids"]),
                labels=labels,
            )
        )

    items.sort(key=lambda item: (item.status != "critical", item.status != "warning", item.remaining_quantity, item.product))

    return StocksSummaryResponse(
        generated_at=datetime.now(PARIS_TZ).isoformat(),
        coverage_days=coverage_days,
        critical_count=sum(1 for item in items if item.status == "critical"),
        warning_count=sum(1 for item in items if item.status == "warning"),
        healthy_count=sum(1 for item in items if item.status == "healthy"),
        items=items,
    )
