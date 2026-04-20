"""
app/schemas/invitation.py — Pydantic v2 schemas for invitations
"""

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, EmailStr, Field

from app.schemas.user import RoleEnum, UserRead


class InvitationStatus(str, Enum):
    pending = "pending"
    accepted = "accepted"
    expired = "expired"


class InvitationCreate(BaseModel):
    email: EmailStr
    role: RoleEnum = RoleEnum.reader


class InvitationRead(BaseModel):
    ulid: str
    email: str
    role: RoleEnum
    invited_by_name: str | None = None
    accepted_at: datetime | None = None
    expires_at: datetime
    created_at: datetime
    status: InvitationStatus

    model_config = {"from_attributes": True}


class AcceptInvitation(BaseModel):
    token: str
    full_name: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=8, max_length=255)


class InvitationListResponse(BaseModel):
    items: list[InvitationRead]
    total: int


class PlainCredentials(BaseModel):
    email: str
    password: str
    temporary: bool = True


class UserCreatedNoSmtpResponse(BaseModel):
    """Réponse POST /invitations lorsque SMTP_ENABLED=false (mot de passe affiché une seule fois)."""

    user: UserRead
    credentials: PlainCredentials
