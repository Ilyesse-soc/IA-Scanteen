from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Float, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from backend.core.database import Base


class Prediction(Base):
    # Avoid collision with a legacy "predictions" table from an older schema.
    __tablename__ = "ai_predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    # Input fields
    date_service: Mapped[date | None] = mapped_column(Date, nullable=True)
    secteur: Mapped[int] = mapped_column(Integer, nullable=False)
    temperature: Mapped[float] = mapped_column(Float, nullable=False)
    humidite: Mapped[float] = mapped_column(Float, nullable=False)
    vent: Mapped[float] = mapped_column(Float, nullable=False)
    code_plat: Mapped[str] = mapped_column(String(64), nullable=False)
    code_entree: Mapped[str | None] = mapped_column(String(64), nullable=True)
    code_dessert: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_ferie: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_vacances: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    # Output fields
    taux_participation_predit: Mapped[float] = mapped_column(Float, nullable=False)
    taux_gaspillage_predit: Mapped[float] = mapped_column(Float, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=False),
        server_default=func.now(),
        nullable=False,
    )
