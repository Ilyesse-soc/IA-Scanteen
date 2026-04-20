"""
app/services/auth_service.py — JWT, password hashing, refresh token logic
"""

import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.refresh_token import RefreshToken
from app.models.user import User

settings = get_settings()

ALGORITHM = "HS256"

PERMISSIONS: dict[str, set[str]] = {
    "admin": {"read_data", "upload_data", "run_prediction", "manage_users", "settings"},
    "predictor": {"read_data", "run_prediction"},
    "reader": {"read_data"},
}


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.ulid,
        "role": user.role,
        "jti": uuid.uuid4().hex,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(64)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def store_refresh_token(
    db: AsyncSession,
    user: User,
    raw_token: str,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> RefreshToken:
    token = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.refresh_token_expire_days),
        user_agent=user_agent,
        ip_address=ip_address,
    )
    db.add(token)
    await db.flush()
    return token


async def validate_refresh_token(
    db: AsyncSession, raw_token: str
) -> RefreshToken | None:
    hashed = hash_token(raw_token)
    stmt = select(RefreshToken).where(
        RefreshToken.token_hash == hashed,
        RefreshToken.revoked == 0,
        RefreshToken.expires_at > datetime.now(timezone.utc),
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def revoke_refresh_token(db: AsyncSession, raw_token: str) -> bool:
    token = await validate_refresh_token(db, raw_token)
    if token is None:
        return False
    token.revoked = 1
    await db.flush()
    return True


async def revoke_all_user_tokens(db: AsyncSession, user_id: int) -> int:
    stmt = select(RefreshToken).where(
        RefreshToken.user_id == user_id,
        RefreshToken.revoked == 0,
    )
    result = await db.execute(stmt)
    tokens = result.scalars().all()
    for t in tokens:
        t.revoked = 1
    await db.flush()
    return len(tokens)


def check_permission(user: User, permission: str) -> bool:
    role_perms = PERMISSIONS.get(user.role, set())
    return permission in role_perms
