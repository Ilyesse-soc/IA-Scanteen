"""
app/schemas/auth.py — Pydantic v2 schemas for authentication
"""

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=255)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserRead"


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenPayload(BaseModel):
    sub: str
    role: str
    jti: str
    exp: int


from app.schemas.user import UserRead  # noqa: E402

TokenResponse.model_rebuild()
