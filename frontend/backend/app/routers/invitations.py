"""
app/routers/invitations.py — Invitation management endpoints

Changements : POST /invitations suit SMTP_ENABLED — si false, création immédiate du user +
retour des identifiants en clair (une fois) ; si true, flux historique (email + invitation).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.dependencies.auth import require_role
from app.middleware.audit import get_client_ip, log_audit
from app.models.user import User
from app.schemas.invitation import (
    AcceptInvitation,
    InvitationCreate,
    InvitationListResponse,
    InvitationRead,
    PlainCredentials,
    UserCreatedNoSmtpResponse,
)
from app.schemas.user import UserRead
from app.services.auth_service import hash_password
from app.services.email_service import send_invitation_email, send_welcome_email
from app.services.invitation_service import (
    accept_invitation,
    create_invitation,
    get_invitation_by_ulid,
    list_invitations,
    revoke_invitation,
)
from app.services.user_service import create_user, get_user_by_email
from app.utils.name_from_email import derive_name_from_email
from app.utils.password import generate_secure_password

router = APIRouter(prefix="/invitations", tags=["Invitations"])


@router.post(
    "",
    response_model=InvitationRead | UserCreatedNoSmtpResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_invitation_endpoint(
    body: InvitationCreate,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    settings = get_settings()
    existing_user = await get_user_by_email(db, body.email)
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "EMAIL_ALREADY_EXISTS", "message": "Un utilisateur avec cet email existe déjà."},
        )

    if not settings.smtp_enabled:
        plain = generate_secure_password()
        hashed = hash_password(plain)
        user = await create_user(
            db,
            email=str(body.email),
            full_name=derive_name_from_email(str(body.email)),
            role=body.role.value,
            status="active",
            hashed_password=hashed,
            must_change_password=True,
        )

        await log_audit(
            db,
            action="user_created_no_smtp",
            actor_id=current_user.id,
            payload={"email": str(body.email), "role": body.role.value},
            ip_address=get_client_ip(request),
        )

        return UserCreatedNoSmtpResponse(
            user=UserRead.model_validate(user),
            credentials=PlainCredentials(
                email=str(body.email),
                password=plain,
                temporary=True,
            ),
        )

    invitation, raw_token = await create_invitation(
        db,
        email=str(body.email),
        role=body.role.value,
        invited_by=current_user,
    )

    await send_invitation_email(
        to_email=str(body.email),
        inviter_name=current_user.full_name,
        role=body.role.value,
        raw_token=raw_token,
    )

    await log_audit(
        db,
        action="user_invited",
        actor_id=current_user.id,
        payload={"email": str(body.email), "role": body.role.value},
        ip_address=get_client_ip(request),
    )

    return InvitationRead(
        ulid=invitation.ulid,
        email=invitation.email,
        role=invitation.role,
        invited_by_name=current_user.full_name,
        accepted_at=invitation.accepted_at,
        expires_at=invitation.expires_at,
        created_at=invitation.created_at,
        status="pending",
    )


@router.get("", response_model=InvitationListResponse)
async def get_invitations(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
    status_filter: str | None = Query(None, alias="status", pattern="^(pending|accepted|expired)$"),
):
    items, total = await list_invitations(db, status_filter=status_filter)

    return InvitationListResponse(
        items=[InvitationRead(**item) for item in items],
        total=total,
    )


@router.delete("/{ulid}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_invitation(
    ulid: str,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role("admin"))],
):
    invitation = await get_invitation_by_ulid(db, ulid)
    if invitation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "INVITATION_NOT_FOUND", "message": "Invitation introuvable."},
        )

    if invitation.accepted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVITATION_ALREADY_ACCEPTED", "message": "Impossible de révoquer une invitation déjà acceptée."},
        )

    await revoke_invitation(db, invitation)

    await log_audit(
        db,
        action="invitation_revoked",
        actor_id=current_user.id,
        payload={"email": invitation.email, "invitation_ulid": invitation.ulid},
        ip_address=get_client_ip(request),
    )


@router.post("/accept", response_model=UserRead)
async def accept_invitation_endpoint(
    body: AcceptInvitation,
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    try:
        user = await accept_invitation(
            db,
            raw_token=body.token,
            full_name=body.full_name,
            password=body.password,
        )
    except ValueError as exc:
        error_code = str(exc)
        messages = {
            "INVITATION_NOT_FOUND": "Lien d'invitation invalide.",
            "INVITATION_ALREADY_ACCEPTED": "Cette invitation a déjà été acceptée.",
            "INVITATION_EXPIRED": "Cette invitation a expiré.",
            "EMAIL_ALREADY_EXISTS": "Un compte avec cet email existe déjà.",
        }
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": error_code, "message": messages.get(error_code, error_code)},
        )

    await send_welcome_email(to_email=user.email, full_name=user.full_name)

    await log_audit(
        db,
        action="invitation_accepted",
        target_user_id=user.id,
        payload={"email": user.email, "role": user.role},
        ip_address=get_client_ip(request),
    )

    return UserRead.model_validate(user)
