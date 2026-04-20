"""app/models/recipe_item.py - Ingredients and quantities per recipe."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.mysql import BIGINT as MysqlBigInt, DECIMAL as MysqlDecimal
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class RecipeItem(Base):
    __tablename__ = "recipe_items"
    __table_args__ = (
        UniqueConstraint("recipe_id", "product_id", name="uq_recipe_items_recipe_product"),
    )

    id: Mapped[int] = mapped_column(MysqlBigInt(unsigned=True), primary_key=True, autoincrement=True)
    recipe_id: Mapped[int] = mapped_column(
        MysqlBigInt(unsigned=True),
        ForeignKey("recipes.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    product_id: Mapped[int] = mapped_column(
        MysqlBigInt(unsigned=True),
        ForeignKey("products.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    quantity_per_serving: Mapped[float] = mapped_column(MysqlDecimal(10, 4), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    recipe: Mapped["Recipe"] = relationship("Recipe", back_populates="items")
    product: Mapped["Product"] = relationship("Product", back_populates="recipe_items")


from app.models.product import Product  # noqa: E402
from app.models.recipe import Recipe  # noqa: E402
