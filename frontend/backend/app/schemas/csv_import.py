"""app/schemas/csv_import.py — Schémas API pour les imports CSV"""

from pydantic import BaseModel


class CsvImportSource(BaseModel):
    date: str | None
    cantineId: int | None


class CsvImportResponse(BaseModel):
    id: int
    importedAt: str
    sourceFileName: str
    rowCount: int
    source: CsvImportSource
    payload: dict | None


class CsvImportListItem(BaseModel):
    id: int
    importedAt: str
    sourceFileName: str
    rowCount: int


class CsvImportListResponse(BaseModel):
    items: list[CsvImportListItem]
