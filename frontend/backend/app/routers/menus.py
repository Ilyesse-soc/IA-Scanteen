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


def _menu_read(menu) -> MenuRead:
    return MenuRead(
        ulid=menu.ulid,
        date=menu.date,
        secteur=menu.secteur,
        code_plat=menu.code_plat,
        nom_plat=menu.nom_plat,
        entree=menu.entree,
        dessert=menu.dessert,
        is_ferie=menu.is_ferie,
        is_vacances=menu.is_vacances,
        planned_servings=menu.planned_servings,
        recipe_ulid=menu.recipe.ulid if menu.recipe is not None else None,
        predicted_participation=menu.predicted_participation,
        predicted_waste=menu.predicted_waste,
        predicted_at=menu.predicted_at,
        predicted_error=menu.predicted_error,
        created_at=menu.created_at,
        updated_at=menu.updated_at,
    )


@router.get("", response_model=MenuListResponse)
async def list_menus_endpoint(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    from_date: date = Query(..., alias="from"),
    to_date: date = Query(..., alias="to"),
):
    items = await list_menus_between(db, from_date, to_date)
    return MenuListResponse(
        items=[_menu_read(m) for m in items],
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
    return _menu_read(menu)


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
    return _menu_read(menu)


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
    try:
        menu = await update_menu(db, menu, body)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "MENU_UPDATE_INVALID", "message": str(exc)},
        )
    return _menu_read(menu)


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
    return _menu_read(menu)
