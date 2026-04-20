from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


PROJECT_NAME = "smartcanteen-ai"
RANDOM_SEED = 42
DEFAULT_SAFETY_MARGIN = 0.05

# Column names as they appear after cleaning the raw CSV
RAW_DATE_COL = "Date"
RAW_SECTOR_COL = "Secteur"
RAW_COMMENT_WEEK_COL = "Commentaire semaine"
RAW_COMMENT_DAY_COL = "Commentaire jour"
RAW_TARGET_PARTICIPATION = "Taux participation"
RAW_TARGET_GASPILLAGE = "Taux gaspillage"
RAW_TEMP_COL = "Température"
RAW_HUMIDITY_COL = "Humidité"
RAW_WIND_COL = "Vitesse du vent moyen 10 mn"
RAW_ATTENTE_COL = "Attente moyenne"
RAW_ALLERGIES_COL = "Allergies"
RAW_CODE_PLAT_COL = "Code_plat"
RAW_PLAT_COL = "Plat"
RAW_CODE_ENTREE_COL = "Code_entrée"
RAW_ENTREE_COL = "Entrée"
RAW_CODE_DESSERT_COL = "Code_dessert"
RAW_DESSERT_COL = "Dessert"
RAW_CODE_LEGUMES_COL = "Code_légumes"
RAW_CODE_LAITAGE_COL = "Code_laitage"
RAW_CODE_GOUTER_COL = "Code_gouter"

# Cleaned column names used throughout the pipeline
DATE_COL = "date"
SECTOR_COL = "secteur"
TARGET_PARTICIPATION = "taux_participation"
TARGET_GASPILLAGE = "taux_gaspillage"
TEMP_COL = "temperature"
HUMIDITY_COL = "humidite"
WIND_COL = "vent"


@dataclass(frozen=True)
class ProjectPaths:
    root_dir: Path
    data_dir: Path
    raw_data_path: Path
    processed_dir: Path
    models_dir: Path
    model_path: Path


def _resolve_root_dir() -> Path:
    return Path(__file__).resolve().parents[1]


ROOT_DIR = _resolve_root_dir()
PATHS = ProjectPaths(
    root_dir=ROOT_DIR,
    data_dir=ROOT_DIR / "data",
    raw_data_path=ROOT_DIR / "data" / "raw" / "data-meteo.csv",
    processed_dir=ROOT_DIR / "data" / "processed",
    models_dir=ROOT_DIR / "models",
    model_path=ROOT_DIR / "models" / "trained_model.joblib",
)
