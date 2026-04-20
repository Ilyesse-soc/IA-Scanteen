"""app/models/recipe.py - Recipe linked to menus and inventory items."""

from datetime import datetime

from sqlalchemy import DateTime, String, UniqueConstraint, func
from sqlalchemy.dialects.mysql import BIGINT as MysqlBigInt
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Recipe(Base):
    __tablename__ = "recipes"
    __table_args__ = (
        UniqueConstraint("slug", name="uq_recipes_slug"),
    )

    id: Mapped[int] = mapped_column(MysqlBigInt(unsigned=True), primary_key=True, autoincrement=True)
    ulid: Mapped[str] = mapped_column(String(26), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code_plat: Mapped[str | None] = mapped_column(String(20), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    items: Mapped[list["RecipeItem"]] = relationship(
        "RecipeItem", back_populates="recipe", cascade="all, delete-orphan"
    )
    menus: Mapped[list["Menu"]] = relationship("Menu", back_populates="recipe")


from app.models.menu import Menu  # noqa: E402
from app.models.recipe_item import RecipeItem  # noqa: E402
