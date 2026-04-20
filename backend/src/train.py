from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from joblib import dump
from sklearn.ensemble import RandomForestRegressor

try:
    from xgboost import XGBRegressor
except Exception as e:  # pragma: no cover
    XGBRegressor = None  # type: ignore
    _XGB_IMPORT_ERROR = e

from src.config import PATHS, RANDOM_SEED, DATE_COL, TARGET_PARTICIPATION, TARGET_GASPILLAGE
from src.metrics import compute_metrics
from src.feature_engineering import FeatureSpec, build_feature_frame, split_time_based
from src.preprocess import PreprocessSpec, build_preprocessor, split_features_target
from src.utils import cast_nullable_int_to_float


@dataclass(frozen=True)
class TrainingResult:
    best_model_name: str
    model_path: Path
    metrics_participation: dict[str, float]
    metrics_gaspillage: dict[str, float]
    artifacts: dict[str, Any]


def _build_model_candidates() -> list[tuple[str, Any]]:
    candidates: list[tuple[str, Any]] = [
        (
            "random_forest",
            RandomForestRegressor(
                n_estimators=300,
                random_state=RANDOM_SEED,
                n_jobs=-1,
                max_depth=10,
                min_samples_leaf=2,
            ),
        ),
    ]
    if XGBRegressor is not None:
        candidates.append((
            "xgboost",
            XGBRegressor(
                n_estimators=600,
                learning_rate=0.05,
                max_depth=6,
                subsample=0.9,
                colsample_bytree=0.9,
                reg_lambda=1.0,
                objective="reg:squarederror",
                random_state=RANDOM_SEED,
                n_jobs=-1,
            ),
        ))
    return candidates


def _select_feature_columns(X: pd.DataFrame) -> tuple[list[str], list[str]]:
    categorical_cols = [c for c in X.columns if not pd.api.types.is_numeric_dtype(X[c])]
    numeric_cols = [c for c in X.columns if c not in categorical_cols]
    return categorical_cols, numeric_cols


def _train_one_target(
    train_df: pd.DataFrame,
    test_df: pd.DataFrame,
    target: str,
    drop_cols: list[str],
) -> dict[str, Any]:
    """Train all model candidates for a single target, return best."""
    train_ml = train_df.drop(columns=drop_cols, errors="ignore")
    test_ml = test_df.drop(columns=drop_cols, errors="ignore")

    X_train, y_train = split_features_target(train_ml, target)
    X_test, y_test = split_features_target(test_ml, target)

    # Convert secteur to string for categorical encoding
    for col_df in [X_train, X_test]:
        if "secteur" in col_df.columns:
            col_df["secteur"] = col_df["secteur"].astype(str)

    categorical_cols, numeric_cols = _select_feature_columns(X_train)
    preprocess_spec = PreprocessSpec(categorical_cols=categorical_cols, numeric_cols=numeric_cols)
    preprocessor = build_preprocessor(preprocess_spec)

    X_train_f = cast_nullable_int_to_float(X_train)
    X_test_f = cast_nullable_int_to_float(X_test)

    X_train_pp = preprocessor.fit_transform(X_train_f)
    X_test_pp = preprocessor.transform(X_test_f)

    best_name, best_model, best_metrics = None, None, None
    all_metrics: dict[str, dict[str, float]] = {}

    for name, model in _build_model_candidates():
        model.fit(X_train_pp, y_train)
        y_pred = np.clip(model.predict(X_test_pp), 0.0, 1.0)
        metrics = compute_metrics(y_test.values, y_pred)
        all_metrics[name] = metrics
        if best_metrics is None or metrics["MAE"] < best_metrics["MAE"]:
            best_name, best_model, best_metrics = name, model, metrics

    return {
        "model_name": best_name,
        "model": best_model,
        "preprocessor": preprocessor,
        "preprocess_spec": preprocess_spec,
        "metrics": all_metrics,
        "best_metrics": best_metrics,
    }


def train_and_select_best(df_raw: pd.DataFrame) -> TrainingResult:
    spec = FeatureSpec()
    df_feat = build_feature_frame(df_raw, spec)
    df_feat = df_feat.dropna(subset=[DATE_COL, TARGET_PARTICIPATION])

    train_df, test_df = split_time_based(df_feat, date_col=DATE_COL, test_size=0.2)

    # Columns to always drop: date and columns that are outcomes (leakage)
    drop_base = [DATE_COL, "commentaire_semaine", "commentaire_jour",
                 "plat", "code_plat_raw", "code_entree_raw",
                 "attente_moyenne",  # measured after service
                 "allergies",
                 "Index" if "Index" in df_feat.columns else "__dummy__",
                 "Gouter", "Gouter_02", "Code_gouter_02", "Laitage",
                 "Légumes", "Dessert", "Entrée"]

    # Train model for participation rate (drop gaspillage to avoid leakage)
    drop_part = drop_base + [TARGET_GASPILLAGE, "lag_1_gaspillage", "roll7_gaspillage"]
    artifact_part = _train_one_target(train_df, test_df, TARGET_PARTICIPATION, drop_part)

    # Train model for gaspillage rate (drop participation to avoid leakage)
    drop_gas = drop_base + [TARGET_PARTICIPATION, "lag_1_participation", "lag_7_participation", "roll7_participation"]
    artifact_gas = _train_one_target(train_df, test_df, TARGET_GASPILLAGE, drop_gas)

    PATHS.models_dir.mkdir(parents=True, exist_ok=True)
    artifact = {
        "feature_spec": spec,
        "participation": artifact_part,
        "gaspillage": artifact_gas,
        "drop_base": drop_base,
    }
    dump(artifact, PATHS.model_path)

    return TrainingResult(
        best_model_name=f"participation={artifact_part['model_name']}, gaspillage={artifact_gas['model_name']}",
        model_path=PATHS.model_path,
        metrics_participation=artifact_part["best_metrics"],
        metrics_gaspillage=artifact_gas["best_metrics"],
        artifacts=artifact,
    )
