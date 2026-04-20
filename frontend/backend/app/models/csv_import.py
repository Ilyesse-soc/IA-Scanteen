"""app/models/csv_import.py — Stockage des imports CSV (historique cantine)

Table volontairement simple : on stocke le CSV brut + un payload IA dérivé
pour pouvoir relancer des prédictions côté frontend.
"""

from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class CsvImport(Base):
    __tablename__ = "csv_imports"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)

    imported_by_ulid: Mapped[str] = mapped_column(String(26), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    imported_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )

    row_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    selected_date: Mapped[str | None] = mapped_column(String(10), nullable=True)
    cantine_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    ai_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
