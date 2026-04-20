"""
app/schemas/user.py — Pydantic v2 schemas for users
"""

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class RoleEnum(str, Enum):
    admin = "admin"
    predictor = "predictor"
    reader = "reader"


class StatusEnum(str, Enum):
    active = "active"
    pending = "pending"
    suspended = "suspended"


class UserRead(BaseModel):
    ulid: str
    email: str
    full_name: str
    role: RoleEnum
    status: StatusEnum
    avatar_color: str | None = None
    created_at: datetime
    updated_at: datetime
    last_login_at: datetime | None = None
    must_change_password: bool = False

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=8, max_length=255)
    role: RoleEnum = RoleEnum.reader


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=255)
    avatar_color: str | None = Field(default=None, max_length=7)


class RoleUpdate(BaseModel):
    role: RoleEnum


class StatusUpdate(BaseModel):
    status: Literal["active", "suspended"]


class UserListResponse(BaseModel):
    items: list[UserRead]
    total: int
    page: int
    limit: int


class ChangeOwnPasswordRequest(BaseModel):
    new_password: str = Field(min_length=8, max_length=255)
    confirm_password: str = Field(min_length=8, max_length=255)
