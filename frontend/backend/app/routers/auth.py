"""
app/routers/auth.py — Authentication endpoints: login, refresh, logout, me
"""

from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.middleware.audit import get_client_ip, log_audit
from app.models.user import User
from app.schemas.auth import LoginRequest, RefreshRequest, TokenResponse
from app.schemas.user import UserRead
from app.services.auth_service import (
    create_access_token,
    generate_refresh_token,
    revoke_all_user_tokens,
    store_refresh_token,
    validate_refresh_token,
    verify_password,
)
from app.services.user_service import get_user_by_email, get_user_by_id

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenResponse)
async def login(
    body: LoginRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    user = await get_user_by_email(db, body.email)

    if user is None or user.hashed_password is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Email ou mot de passe incorrect."},
        )

    if not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_CREDENTIALS", "message": "Email ou mot de passe incorrect."},
        )

    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ACCOUNT_SUSPENDED", "message": "Ce compte est suspendu ou en attente d'activation."},
        )

    access_token = create_access_token(user)
    raw_refresh = generate_refresh_token()

    await store_refresh_token(
        db,
        user,
        raw_refresh,
        user_agent=request.headers.get("user-agent"),
        ip_address=get_client_ip(request),
    )

    user.last_login_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(user)

    await log_audit(
        db,
        action="user_login",
        actor_id=user.id,
        ip_address=get_client_ip(request),
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        user=UserRead.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    body: RefreshRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    token_record = await validate_refresh_token(db, body.refresh_token)

    if token_record is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TOKEN_EXPIRED", "message": "Le refresh token est invalide ou expiré."},
        )

    user = await get_user_by_id(db, token_record.user_id)
    if user is None or user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "USER_NOT_FOUND", "message": "Utilisateur introuvable ou suspendu."},
        )

    token_record.revoked = 1
    await db.flush()

    access_token = create_access_token(user)
    new_raw_refresh = generate_refresh_token()

    await store_refresh_token(
        db,
        user,
        new_raw_refresh,
        user_agent=request.headers.get("user-agent"),
        ip_address=get_client_ip(request),
    )

    await db.refresh(user)

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_raw_refresh,
        user=UserRead.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    _body: RefreshRequest,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    """Révoque tous les refresh tokens du compte (déconnexion effective partout)."""
    await revoke_all_user_tokens(db, current_user.id)

    await log_audit(
        db,
        action="user_logout",
        actor_id=current_user.id,
        ip_address=get_client_ip(request),
    )


@router.get("/me", response_model=UserRead)
async def me(
    current_user: Annotated[User, Depends(get_current_user)],
):
    return UserRead.model_validate(current_user)
