"""
app/services/invitation_service.py — Invitation CRUD + acceptance logic
"""

import secrets
from datetime import datetime, timedelta, timezone

import ulid as ulid_lib
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invitation import Invitation
from app.models.user import User
from app.schemas.invitation import InvitationStatus
from app.services.auth_service import hash_token
from app.services.user_service import create_user, get_user_by_email

INVITATION_EXPIRE_DAYS = 7


def generate_invitation_token() -> str:
    return secrets.token_urlsafe(48)


async def create_invitation(
    db: AsyncSession,
    email: str,
    role: str,
    invited_by: User,
) -> tuple[Invitation, str]:
    raw_token = generate_invitation_token()
    invitation = Invitation(
        ulid=str(ulid_lib.new()),
        email=email.lower().strip(),
        role=role,
        token_hash=hash_token(raw_token),
        invited_by=invited_by.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=INVITATION_EXPIRE_DAYS),
    )
    db.add(invitation)
    await db.flush()
    return invitation, raw_token


def compute_invitation_status(inv: Invitation) -> InvitationStatus:
    if inv.accepted_at is not None:
        return InvitationStatus.accepted
    if inv.expires_at < datetime.now(timezone.utc):
        return InvitationStatus.expired
    return InvitationStatus.pending


async def list_invitations(
    db: AsyncSession,
    status_filter: str | None = None,
) -> tuple[list[dict], int]:
    stmt = select(Invitation, User.full_name).join(
        User, Invitation.invited_by == User.id
    ).order_by(Invitation.created_at.desc())

    result = await db.execute(stmt)
    rows = result.all()

    items = []
    for inv, inviter_name in rows:
        computed_status = compute_invitation_status(inv)
        if status_filter and computed_status.value != status_filter:
            continue
        items.append({
            "ulid": inv.ulid,
            "email": inv.email,
            "role": inv.role,
            "invited_by_name": inviter_name,
            "accepted_at": inv.accepted_at,
            "expires_at": inv.expires_at,
            "created_at": inv.created_at,
            "status": computed_status,
        })

    return items, len(items)


async def get_invitation_by_ulid(db: AsyncSession, inv_ulid: str) -> Invitation | None:
    stmt = select(Invitation).where(Invitation.ulid == inv_ulid)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def get_invitation_by_token(db: AsyncSession, raw_token: str) -> Invitation | None:
    hashed = hash_token(raw_token)
    stmt = select(Invitation).where(Invitation.token_hash == hashed)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def accept_invitation(
    db: AsyncSession,
    raw_token: str,
    full_name: str,
    password: str,
) -> User:
    invitation = await get_invitation_by_token(db, raw_token)

    if invitation is None:
        raise ValueError("INVITATION_NOT_FOUND")

    if invitation.accepted_at is not None:
        raise ValueError("INVITATION_ALREADY_ACCEPTED")

    if invitation.expires_at < datetime.now(timezone.utc):
        raise ValueError("INVITATION_EXPIRED")

    existing = await get_user_by_email(db, invitation.email)
    if existing:
        raise ValueError("EMAIL_ALREADY_EXISTS")

    user = await create_user(
        db,
        email=invitation.email,
        full_name=full_name,
        password=password,
        role=invitation.role,
        status="active",
    )

    invitation.accepted_at = datetime.now(timezone.utc)
    await db.flush()

    return user


async def revoke_invitation(db: AsyncSession, invitation: Invitation) -> None:
    await db.delete(invitation)
    await db.flush()
