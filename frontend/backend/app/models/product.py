"""app/models/product.py - Inventory product catalog."""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, String, UniqueConstraint, func
from sqlalchemy.dialects.mysql import BIGINT as MysqlBigInt, DECIMAL as MysqlDecimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("name", name="uq_products_name"),
    )

    id: Mapped[int] = mapped_column(MysqlBigInt(unsigned=True), primary_key=True, autoincrement=True)
    ulid: Mapped[str] = mapped_column(String(26), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    unit: Mapped[str] = mapped_column(String(32), nullable=False)
    current_stock: Mapped[float] = mapped_column(MysqlDecimal(10, 2), nullable=False, server_default="0")
    warning_threshold: Mapped[float] = mapped_column(MysqlDecimal(10, 2), nullable=False, server_default="0")
    critical_threshold: Mapped[float] = mapped_column(MysqlDecimal(10, 2), nullable=False, server_default="0")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="1", default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    recipe_items: Mapped[list["RecipeItem"]] = relationship(
        "RecipeItem", back_populates="product", cascade="all, delete-orphan"
    )


from app.models.recipe_item import RecipeItem  # noqa: E402
