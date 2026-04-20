from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from joblib import load

from src.config import (
    DATE_COL,
    SECTOR_COL,
    TARGET_GASPILLAGE,
    TARGET_PARTICIPATION,
    TEMP_COL,
    HUMIDITY_COL,
    WIND_COL,
    PATHS,
)
from src.feature_engineering import FeatureSpec, build_feature_frame
from src.business import build_business_result, BusinessResult
from src.utils import cast_nullable_int_to_float


@dataclass(frozen=True)
class PredictionOutput:
    taux_participation_predit: float
    taux_gaspillage_predit: float
    alertes: list[str]
    message: str


def load_artifact(model_path: Path | None = None) -> dict[str, Any]:
    if model_path is None:
        model_path = PATHS.model_path
    if not model_path.exists():
        raise FileNotFoundError(
            f"Modèle introuvable: {model_path}. Lancez `python main.py --train`."
        )
    return load(model_path)


def _normalize_api_input(user_input: dict[str, Any]) -> dict[str, Any]:
    x = dict(user_input)

    # Ensure date is present
    if DATE_COL not in x or not x[DATE_COL]:
        x[DATE_COL] = pd.Timestamp.today().normalize().isoformat()

    # Defaults for optional weather fields
    x.setdefault(TEMP_COL, 12.0)
    x.setdefault(HUMIDITY_COL, 65.0)
    x.setdefault(WIND_COL, 3.0)

    # Defaults for optional menu fields
    x.setdefault("code_plat_raw", x.get("code_plat", "INCONNU"))
    x.setdefault("code_entree_raw", x.get("code_entree", ""))
    x.setdefault("code_dessert", x.get("code_dessert", ""))
    x.setdefault("plat", x.get("plat", ""))
    # Extra CSV columns not sent by API — default to empty so the preprocessor finds them
    x.setdefault("code_legumes", "")
    x.setdefault("code_laitage", "")
    x.setdefault("code_gouter", "")

    # Holiday flags
    comment = ""
    if x.get("is_ferie"):
        comment = "FERIE"
    elif x.get("is_vacances"):
        comment = "VACANCES SCOLAIRES"
    x.setdefault("commentaire_semaine", comment)
    x.setdefault("commentaire_jour", "")

    # Sector must be present
    if SECTOR_COL not in x:
        x[SECTOR_COL] = 1

    return x


def _predict_with_submodel(
    sub_artifact: dict[str, Any],
    features_df: pd.DataFrame,
    target: str,
    drop_cols: list[str],
) -> float:
    df = features_df.copy()
    # Remove target and leakage columns
    cols_to_drop = [c for c in drop_cols if c in df.columns] + [target]
    df = df.drop(columns=cols_to_drop, errors="ignore")

    if "secteur" in df.columns:
        df["secteur"] = df["secteur"].astype(str)

    df = cast_nullable_int_to_float(df)

    preprocessor = sub_artifact["preprocessor"]
    model = sub_artifact["model"]
    X_pp = preprocessor.transform(df)
    y_pred = float(np.clip(model.predict(X_pp)[0], 0.0, 1.0))
    return y_pred


def predict_from_dict(
    artifact: dict[str, Any],
    user_input: dict[str, Any],
) -> dict[str, Any]:
    normalized = _normalize_api_input(user_input)
    input_df = pd.DataFrame([normalized])

    spec: FeatureSpec = artifact["feature_spec"]
    df_feat = build_feature_frame(input_df, spec)

    drop_base: list[str] = artifact.get("drop_base", [])

    # Predict participation rate
    sub_part = artifact["participation"]
    drop_part = drop_base + [TARGET_GASPILLAGE, "lag_1_gaspillage", "roll7_gaspillage"]
    taux_participation = _predict_with_submodel(sub_part, df_feat, TARGET_PARTICIPATION, drop_part)

    # Predict gaspillage rate
    sub_gas = artifact["gaspillage"]
    drop_gas = drop_base + [TARGET_PARTICIPATION, "lag_1_participation", "lag_7_participation", "roll7_participation"]
    taux_gaspillage = _predict_with_submodel(sub_gas, df_feat, TARGET_GASPILLAGE, drop_gas)

    result: BusinessResult = build_business_result(
        taux_participation=taux_participation,
        taux_gaspillage=taux_gaspillage,
        secteur=int(normalized.get(SECTOR_COL, 1)),
        is_ferie=bool(normalized.get("is_ferie", False)),
        is_vacances=bool(normalized.get("is_vacances", False)),
    )

    return {
        "taux_participation_predit": result.taux_participation,
        "taux_gaspillage_predit": result.taux_gaspillage,
        "alertes": result.alertes,
        "message": result.message,
    }
