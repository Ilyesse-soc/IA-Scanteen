"""
app/services/user_service.py — User CRUD operations
"""

import random

import ulid as ulid_lib
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.services.auth_service import hash_password

AVATAR_COLORS = [
    "#22C55E", "#15803D", "#3B82F6", "#F59E0B",
    "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4",
]


async def get_user_by_email(db: AsyncSession, email: str) -> User | None:
    stmt = select(User).where(User.email == email)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def get_user_by_ulid(db: AsyncSession, user_ulid: str) -> User | None:
    stmt = select(User).where(User.ulid == user_ulid)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def get_user_by_id(db: AsyncSession, user_id: int) -> User | None:
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def create_user(
    db: AsyncSession,
    email: str,
    full_name: str,
    password: str | None = None,
    role: str = "reader",
    status: str = "pending",
    *,
    hashed_password: str | None = None,
    must_change_password: bool = False,
) -> User:
    if hashed_password is not None:
        final_hash = hashed_password
    elif password is not None:
        final_hash = hash_password(password)
    else:
        final_hash = None

    user = User(
        ulid=str(ulid_lib.new()),
        email=email.lower().strip(),
        full_name=full_name.strip(),
        hashed_password=final_hash,
        role=role,
        status=status,
        avatar_color=random.choice(AVATAR_COLORS),
        must_change_password=must_change_password,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


async def list_users(
    db: AsyncSession,
    page: int = 1,
    limit: int = 20,
    search: str | None = None,
    role: str | None = None,
    status: str | None = None,
) -> tuple[list[User], int]:
    stmt = select(User)
    count_stmt = select(func.count(User.id))

    if search:
        pattern = f"%{search}%"
        filt = or_(User.full_name.ilike(pattern), User.email.ilike(pattern))
        stmt = stmt.where(filt)
        count_stmt = count_stmt.where(filt)

    if role:
        stmt = stmt.where(User.role == role)
        count_stmt = count_stmt.where(User.role == role)

    if status:
        stmt = stmt.where(User.status == status)
        count_stmt = count_stmt.where(User.status == status)

    total_result = await db.execute(count_stmt)
    total = total_result.scalar() or 0

    stmt = stmt.order_by(User.created_at.desc())
    stmt = stmt.offset((page - 1) * limit).limit(limit)

    result = await db.execute(stmt)
    users = list(result.scalars().all())

    return users, total


async def update_user_role(db: AsyncSession, user: User, new_role: str) -> User:
    user.role = new_role
    await db.flush()
    await db.refresh(user)
    return user


async def update_user_status(db: AsyncSession, user: User, new_status: str) -> User:
    user.status = new_status
    await db.flush()
    await db.refresh(user)
    return user


async def soft_delete_user(db: AsyncSession, user: User) -> User:
    user.status = "suspended"
    await db.flush()
    await db.refresh(user)
    return user


async def update_own_password(db: AsyncSession, user: User, new_password: str) -> User:
    user.hashed_password = hash_password(new_password)
    user.must_change_password = False
    await db.flush()
    await db.refresh(user)
    return user
