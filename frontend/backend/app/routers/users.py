"""
app/routers/users.py — Admin-only user management endpoints
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user, require_role
from app.middleware.audit import get_client_ip, log_audit
from app.models.user import User
from app.schemas.user import (
    ChangeOwnPasswordRequest,
    RoleUpdate,
    StatusUpdate,
    UserListResponse,
    UserRead,
)
from app.services.auth_service import revoke_all_user_tokens
from app.services.user_service import (
    get_user_by_ulid,
    list_users,
    soft_delete_user,
    update_own_password,
    update_user_role,
    update_user_status,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.patch("/me/password", response_model=UserRead)
async def change_own_password_endpoint(
    body: ChangeOwnPasswordRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if body.new_password != body.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "PASSWORD_MISMATCH", "message": "Les mots de passe ne correspondent pas."},
        )

    updated = await update_own_password(db, current_user, body.new_password)

    await log_audit(
        db,
        action="password_changed",
        actor_id=current_user.id,
        payload={"self": True},
        ip_address=get_client_ip(request),
    )

    return UserRead.model_validate(updated)


@router.get("", response_model=UserListResponse)
async def get_users(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: str | None = Query(None, max_length=255),
    role: str | None = Query(None, pattern="^(admin|predictor|reader)$"),
    user_status: str | None = Query(None, alias="status", pattern="^(active|pending|suspended)$"),
):
    users, total = await list_users(db, page=page, limit=limit, search=search, role=role, status=user_status)

    return UserListResponse(
        items=[UserRead.model_validate(u) for u in users],
        total=total,
        page=page,
        limit=limit,
    )


@router.get("/{ulid}", response_model=UserRead)
async def get_user(
    ulid: str,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    user = await get_user_by_ulid(db, ulid)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "USER_NOT_FOUND", "message": "Utilisateur introuvable."},
        )
    return UserRead.model_validate(user)


@router.patch("/{ulid}/role", response_model=UserRead)
async def change_role(
    ulid: str,
    body: RoleUpdate,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    user = await get_user_by_ulid(db, ulid)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "USER_NOT_FOUND", "message": "Utilisateur introuvable."},
        )

    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "SELF_ROLE_CHANGE", "message": "Vous ne pouvez pas modifier votre propre rôle."},
        )

    old_role = user.role
    updated = await update_user_role(db, user, body.role.value)

    await log_audit(
        db,
        action="role_changed",
        actor_id=current_user.id,
        target_user_id=user.id,
        payload={"old_role": old_role, "new_role": body.role.value},
        ip_address=get_client_ip(request),
    )

    return UserRead.model_validate(updated)


@router.patch("/{ulid}/status", response_model=UserRead)
async def change_status(
    ulid: str,
    body: StatusUpdate,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    user = await get_user_by_ulid(db, ulid)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "USER_NOT_FOUND", "message": "Utilisateur introuvable."},
        )

    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "SELF_STATUS_CHANGE", "message": "Vous ne pouvez pas modifier votre propre statut."},
        )

    old_status = user.status
    updated = await update_user_status(db, user, body.status)

    if body.status == "suspended":
        await revoke_all_user_tokens(db, user.id)

    await log_audit(
        db,
        action="status_changed",
        actor_id=current_user.id,
        target_user_id=user.id,
        payload={"old_status": old_status, "new_status": body.status},
        ip_address=get_client_ip(request),
    )

    return UserRead.model_validate(updated)


@router.delete("/{ulid}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(
    ulid: str,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    user = await get_user_by_ulid(db, ulid)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "USER_NOT_FOUND", "message": "Utilisateur introuvable."},
        )

    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "SELF_DELETE", "message": "Vous ne pouvez pas supprimer votre propre compte."},
        )

    await revoke_all_user_tokens(db, user.id)
    await soft_delete_user(db, user)

    await log_audit(
        db,
        action="user_deleted",
        actor_id=current_user.id,
        target_user_id=user.id,
        payload={"email": user.email},
        ip_address=get_client_ip(request),
    )
