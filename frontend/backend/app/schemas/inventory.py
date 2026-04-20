"""app/schemas/inventory.py - Products, recipes, and menu stock planning."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, model_validator


class ProductBase(BaseModel):
    name: str = Field(..., max_length=255)
    unit: str = Field(..., max_length=32)
    current_stock: float = Field(..., ge=0)
    warning_threshold: float = Field(..., ge=0)
    critical_threshold: float = Field(..., ge=0)


class ProductCreate(ProductBase):
    @model_validator(mode="after")
    def validate_thresholds(self) -> "ProductCreate":
        if self.critical_threshold > self.warning_threshold:
            raise ValueError("Le seuil critique doit etre inferieur ou egal au seuil d'alerte.")
        return self


class ProductUpdate(BaseModel):
    name: str | None = Field(None, max_length=255)
    unit: str | None = Field(None, max_length=32)
    current_stock: float | None = Field(None, ge=0)
    warning_threshold: float | None = Field(None, ge=0)
    critical_threshold: float | None = Field(None, ge=0)
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_thresholds(self) -> "ProductUpdate":
        if (
            self.warning_threshold is not None
            and self.critical_threshold is not None
            and self.critical_threshold > self.warning_threshold
        ):
            raise ValueError("Le seuil critique doit etre inferieur ou egal au seuil d'alerte.")
        return self


class ProductRead(ProductBase):
    ulid: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class RecipeItemInput(BaseModel):
    product_ulid: str
    quantity_per_serving: float = Field(..., gt=0)


class RecipeItemRead(BaseModel):
    product_ulid: str
    product_name: str
    unit: str
    quantity_per_serving: float


class RecipeBase(BaseModel):
    name: str = Field(..., max_length=255)
    code_plat: str | None = Field(None, max_length=20)


class RecipeCreate(RecipeBase):
    items: list[RecipeItemInput] = Field(default_factory=list)


class RecipeUpdate(BaseModel):
    name: str | None = Field(None, max_length=255)
    code_plat: str | None = Field(None, max_length=20)


class RecipeItemsReplace(BaseModel):
    items: list[RecipeItemInput] = Field(default_factory=list)


class RecipeRead(RecipeBase):
    ulid: str
    items: list[RecipeItemRead]
    created_at: datetime
    updated_at: datetime


class MenuStockPlanRead(BaseModel):
    menu_ulid: str
    date: str
    secteur: int
    code_plat: str
    nom_plat: str
    entree: str | None
    dessert: str | None
    planned_servings: int | None
    recipe_ulid: str | None
    recipe_name: str | None
    recipe_items_count: int
    is_ready: bool
    issues: list[str]


class MenuStockPlanUpdate(BaseModel):
    planned_servings: int | None = Field(None, ge=0, le=10000)
    recipe_ulid: str | None = Field(None, max_length=26)


class ProductListResponse(BaseModel):
    items: list[ProductRead]


class RecipeListResponse(BaseModel):
    items: list[RecipeRead]


class MenuStockPlanListResponse(BaseModel):
    items: list[MenuStockPlanRead]
