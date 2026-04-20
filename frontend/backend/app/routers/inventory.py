"""app/routers/inventory.py - Data-driven inventory and recipe management."""

from __future__ import annotations

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import ulid as ulid_lib
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies.auth import require_role
from app.models.menu import Menu
from app.models.product import Product
from app.models.recipe import Recipe
from app.models.recipe_item import RecipeItem
from app.models.user import User
from app.schemas.inventory import (
    MenuStockPlanListResponse,
    MenuStockPlanRead,
    MenuStockPlanUpdate,
    ProductCreate,
    ProductListResponse,
    ProductRead,
    ProductUpdate,
    RecipeCreate,
    RecipeItemRead,
    RecipeItemsReplace,
    RecipeListResponse,
    RecipeRead,
    RecipeUpdate,
)

router = APIRouter(prefix="/inventory", tags=["Inventory"])
PARIS_TZ = ZoneInfo("Europe/Paris")


def _normalize_key(value: str | None) -> str:
    if not value:
        return ""
    return "".join(ch.lower() for ch in value if ch.isalnum())


def _build_menu_plan_read(menu: Menu) -> MenuStockPlanRead:
    recipe_items_count = len(menu.recipe.items) if menu.recipe is not None else 0
    issues: list[str] = []

    if menu.recipe is None:
        issues.append("Recette manquante")
    elif recipe_items_count == 0:
        issues.append("Ingredients manquants")
    else:
        if menu.recipe.code_plat and menu.recipe.code_plat != menu.code_plat:
            issues.append("Code plat incoherent")
        if _normalize_key(menu.recipe.name) != _normalize_key(menu.nom_plat):
            issues.append("Recette differente du menu")

    if menu.planned_servings is None or menu.planned_servings <= 0:
        issues.append("Portions manquantes")

    return MenuStockPlanRead(
        menu_ulid=menu.ulid,
        date=menu.date.isoformat(),
        secteur=menu.secteur,
        code_plat=menu.code_plat,
        nom_plat=menu.nom_plat,
        entree=menu.entree,
        dessert=menu.dessert,
        planned_servings=menu.planned_servings,
        recipe_ulid=menu.recipe.ulid if menu.recipe is not None else None,
        recipe_name=menu.recipe.name if menu.recipe is not None else None,
        recipe_items_count=recipe_items_count,
        is_ready=len(issues) == 0,
        issues=issues,
    )


async def _load_recipe_read(db: AsyncSession, recipe_id: int) -> RecipeRead:
    recipe = (
        await db.execute(
            select(Recipe).where(Recipe.id == recipe_id)
        )
    ).scalar_one()

    recipe_items = list(
        (
            await db.execute(
                select(RecipeItem, Product)
                .join(Product, Product.id == RecipeItem.product_id)
                .where(RecipeItem.recipe_id == recipe_id)
                .order_by(RecipeItem.id.asc())
            )
        ).all()
    )

    return RecipeRead(
        ulid=recipe.ulid,
        name=recipe.name,
        code_plat=recipe.code_plat,
        items=[
            RecipeItemRead(
                product_ulid=product.ulid,
                product_name=product.name,
                unit=product.unit,
                quantity_per_serving=float(recipe_item.quantity_per_serving),
            )
            for recipe_item, product in recipe_items
        ],
        created_at=recipe.created_at,
        updated_at=recipe.updated_at,
    )


async def _load_menu_plan_read(db: AsyncSession, menu_id: int) -> MenuStockPlanRead:
    menu = (
        await db.execute(
            select(Menu)
            .options(selectinload(Menu.recipe).selectinload(Recipe.items))
            .where(Menu.id == menu_id)
        )
    ).scalar_one()

    return _build_menu_plan_read(menu)


@router.get("/products", response_model=ProductListResponse)
async def list_products(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> ProductListResponse:
    items = list((await db.execute(select(Product).order_by(Product.name.asc()))).scalars().all())
    return ProductListResponse(items=[ProductRead.model_validate(item) for item in items])


@router.post("/products", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
async def create_product(
    body: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> ProductRead:
    existing = (
        await db.execute(select(Product).where(Product.name == body.name.strip()))
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "PRODUCT_EXISTS", "message": "Un produit avec ce nom existe deja."},
        )

    product = Product(
        ulid=str(ulid_lib.new()),
        name=body.name.strip(),
        unit=body.unit.strip(),
        current_stock=body.current_stock,
        warning_threshold=body.warning_threshold,
        critical_threshold=body.critical_threshold,
    )
    db.add(product)
    await db.flush()
    await db.refresh(product)
    return ProductRead.model_validate(product)


@router.patch("/products/{product_ulid}", response_model=ProductRead)
async def update_product(
    product_ulid: str,
    body: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> ProductRead:
    product = (
        await db.execute(select(Product).where(Product.ulid == product_ulid))
    ).scalar_one_or_none()
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PRODUCT_NOT_FOUND", "message": "Produit introuvable."},
        )

    for field in body.model_fields_set:
        setattr(product, field, getattr(body, field))

    if float(product.critical_threshold) > float(product.warning_threshold):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_THRESHOLDS",
                "message": "Le seuil critique doit etre inferieur ou egal au seuil d'alerte.",
            },
        )

    await db.flush()
    await db.refresh(product)
    return ProductRead.model_validate(product)


@router.delete("/products/{product_ulid}")
async def delete_product(
    product_ulid: str,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> dict[str, bool]:
    product = (
        await db.execute(select(Product).where(Product.ulid == product_ulid))
    ).scalar_one_or_none()
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "PRODUCT_NOT_FOUND", "message": "Produit introuvable."},
        )

    linked_recipe_item = (
        await db.execute(select(RecipeItem.id).where(RecipeItem.product_id == product.id).limit(1))
    ).scalar_one_or_none()
    if linked_recipe_item is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "PRODUCT_IN_USE",
                "message": "Impossible de supprimer ce produit car il est utilise dans au moins une recette.",
            },
        )

    await db.delete(product)
    await db.flush()
    return {"ok": True}


@router.get("/recipes", response_model=RecipeListResponse)
async def list_recipes(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> RecipeListResponse:
    items = list(
        (
            await db.execute(
                select(Recipe)
                .options(selectinload(Recipe.items).selectinload(RecipeItem.product))
                .order_by(Recipe.name.asc())
            )
        ).scalars().all()
    )
    return RecipeListResponse(
        items=[
            RecipeRead(
                ulid=item.ulid,
                name=item.name,
                code_plat=item.code_plat,
                items=[
                    RecipeItemRead(
                        product_ulid=recipe_item.product.ulid,
                        product_name=recipe_item.product.name,
                        unit=recipe_item.product.unit,
                        quantity_per_serving=float(recipe_item.quantity_per_serving),
                    )
                    for recipe_item in item.items
                    if recipe_item.product is not None
                ],
                created_at=item.created_at,
                updated_at=item.updated_at,
            )
            for item in items
        ]
    )


@router.post("/recipes", response_model=RecipeRead, status_code=status.HTTP_201_CREATED)
async def create_recipe(
    body: RecipeCreate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> RecipeRead:
    recipe = Recipe(
        ulid=str(ulid_lib.new()),
        slug=f"manual-{ulid_lib.new()}",
        name=body.name.strip(),
        code_plat=body.code_plat.strip() if body.code_plat else None,
    )
    db.add(recipe)
    await db.flush()

    for item in body.items:
        product = (
            await db.execute(select(Product).where(Product.ulid == item.product_ulid))
        ).scalar_one_or_none()
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "PRODUCT_NOT_FOUND", "message": "Produit introuvable pour la recette."},
            )
        db.add(
            RecipeItem(
                recipe_id=recipe.id,
                product_id=product.id,
                quantity_per_serving=item.quantity_per_serving,
            )
        )

    await db.flush()
    return await _load_recipe_read(db, recipe.id)


@router.delete("/recipes/{recipe_ulid}")
async def delete_recipe(
    recipe_ulid: str,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> dict[str, bool]:
    recipe = (
        await db.execute(select(Recipe).where(Recipe.ulid == recipe_ulid))
    ).scalar_one_or_none()
    if recipe is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "RECIPE_NOT_FOUND", "message": "Recette introuvable."},
        )

    linked_menus = list(
        (
            await db.execute(select(Menu).where(Menu.recipe_id == recipe.id))
        ).scalars().all()
    )
    for menu in linked_menus:
        menu.recipe_id = None

    await db.delete(recipe)
    await db.flush()
    return {"ok": True}


@router.patch("/recipes/{recipe_ulid}", response_model=RecipeRead)
async def update_recipe(
    recipe_ulid: str,
    body: RecipeUpdate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> RecipeRead:
    recipe = (
        await db.execute(
            select(Recipe)
            .options(selectinload(Recipe.items).selectinload(RecipeItem.product))
            .where(Recipe.ulid == recipe_ulid)
        )
    ).scalar_one_or_none()
    if recipe is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "RECIPE_NOT_FOUND", "message": "Recette introuvable."},
        )

    for field in body.model_fields_set:
        setattr(recipe, field, getattr(body, field))

    await db.flush()
    return await _load_recipe_read(db, recipe.id)


@router.put("/recipes/{recipe_ulid}/items", response_model=RecipeRead)
async def replace_recipe_items(
    recipe_ulid: str,
    body: RecipeItemsReplace,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> RecipeRead:
    recipe = (
        await db.execute(
            select(Recipe)
            .options(selectinload(Recipe.items))
            .where(Recipe.ulid == recipe_ulid)
        )
    ).scalar_one_or_none()
    if recipe is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "RECIPE_NOT_FOUND", "message": "Recette introuvable."},
        )

    for existing_item in list(recipe.items):
        await db.delete(existing_item)
    await db.flush()

    for item in body.items:
        product = (
            await db.execute(select(Product).where(Product.ulid == item.product_ulid))
        ).scalar_one_or_none()
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "PRODUCT_NOT_FOUND", "message": "Produit introuvable pour la recette."},
            )
        db.add(
            RecipeItem(
                recipe_id=recipe.id,
                product_id=product.id,
                quantity_per_serving=item.quantity_per_serving,
            )
        )

    await db.flush()
    return await _load_recipe_read(db, recipe.id)


@router.get("/menus/plans", response_model=MenuStockPlanListResponse)
async def list_menu_plans(
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
    days: int = Query(7, ge=1, le=30),
) -> MenuStockPlanListResponse:
    today = datetime.now(PARIS_TZ).date()
    end_date = today + timedelta(days=days - 1)
    items = list(
        (
            await db.execute(
                select(Menu)
                .options(selectinload(Menu.recipe).selectinload(Recipe.items))
                .where(and_(Menu.date >= today, Menu.date <= end_date))
                .order_by(Menu.date.asc(), Menu.secteur.asc())
            )
        ).scalars().all()
    )
    return MenuStockPlanListResponse(items=[_build_menu_plan_read(item) for item in items])


@router.patch("/menus/{menu_ulid}/plan", response_model=MenuStockPlanRead)
async def update_menu_plan(
    menu_ulid: str,
    body: MenuStockPlanUpdate,
    db: AsyncSession = Depends(get_db),
    _current_user: User = Depends(require_role("admin")),
) -> MenuStockPlanRead:
    menu = (
        await db.execute(select(Menu).options(selectinload(Menu.recipe)).where(Menu.ulid == menu_ulid))
    ).scalar_one_or_none()
    if menu is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "MENU_NOT_FOUND", "message": "Menu introuvable."},
        )

    if "planned_servings" in body.model_fields_set:
        menu.planned_servings = body.planned_servings

    if "recipe_ulid" in body.model_fields_set:
        if body.recipe_ulid is None:
            menu.recipe_id = None
        else:
            recipe = (
                await db.execute(select(Recipe).where(Recipe.ulid == body.recipe_ulid))
            ).scalar_one_or_none()
            if recipe is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "RECIPE_NOT_FOUND", "message": "Recette introuvable."},
                )
            if recipe.code_plat and recipe.code_plat != menu.code_plat:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "RECIPE_MENU_MISMATCH",
                        "message": "La recette selectionnee ne correspond pas au code plat du menu.",
                    },
                )
            menu.recipe_id = recipe.id

    await db.flush()
    return await _load_menu_plan_read(db, menu.id)
