from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from joblib import load
from matplotlib import pyplot as plt

from src.config import PATHS, DATE_COL, TARGET_PARTICIPATION, TARGET_GASPILLAGE
from src.feature_engineering import FeatureSpec, build_feature_frame, split_time_based
from src.preprocess import split_features_target
from src.metrics import compute_metrics
from src.utils import cast_nullable_int_to_float


def _plot_real_vs_pred(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    target_name: str,
    out_path: Path,
) -> None:
    plt.figure(figsize=(10, 4))
    plt.plot(y_true, label="Réel", linewidth=2)
    plt.plot(y_pred, label="Prédit", linewidth=2)
    plt.title(f"Réel vs Prédit — {target_name} (test)")
    plt.xlabel("Index temporel (test)")
    plt.ylabel(target_name)
    plt.legend()
    plt.tight_layout()
    plt.savefig(out_path, dpi=160)
    plt.close()


def _plot_feature_importance(
    sub_artifact: dict[str, Any],
    target_name: str,
    out_path: Path,
    top_n: int = 15,
) -> None:
    model = sub_artifact["model"]
    preprocessor = sub_artifact["preprocessor"]

    if not hasattr(model, "feature_importances_"):
        return

    importances = np.asarray(model.feature_importances_)
    try:
        feature_names = preprocessor.get_feature_names_out()
    except Exception:
        return

    if len(importances) != len(feature_names):
        return

    idx = np.argsort(importances)[::-1][:top_n]
    plt.figure(figsize=(10, 5))
    plt.barh(range(len(idx)), importances[idx][::-1])
    plt.yticks(range(len(idx)), [feature_names[i] for i in idx][::-1])
    plt.title(f"Top {top_n} features — {target_name}")
    plt.tight_layout()
    plt.savefig(out_path, dpi=160)
    plt.close()


def _evaluate_submodel(
    sub_artifact: dict[str, Any],
    test_df: pd.DataFrame,
    target: str,
    drop_cols: list[str],
) -> np.ndarray:
    test_ml = test_df.drop(columns=drop_cols, errors="ignore")
    X_test, y_test = split_features_target(test_ml, target)

    if "secteur" in X_test.columns:
        X_test = X_test.copy()
        X_test["secteur"] = X_test["secteur"].astype(str)

    X_test_f = cast_nullable_int_to_float(X_test)
    preprocessor = sub_artifact["preprocessor"]
    model = sub_artifact["model"]
    X_pp = preprocessor.transform(X_test_f)
    return np.clip(model.predict(X_pp), 0.0, 1.0), y_test.values


def evaluate_and_report(df_raw: pd.DataFrame, artifacts_dir: Path | None = None) -> pd.DataFrame:
    if artifacts_dir is None:
        artifacts_dir = PATHS.models_dir
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    if not PATHS.model_path.exists():
        from src.train import train_and_select_best
        train_and_select_best(df_raw)

    artifact = load(PATHS.model_path)
    spec: FeatureSpec = artifact["feature_spec"]
    drop_base: list[str] = artifact.get("drop_base", [])

    df_feat = build_feature_frame(df_raw, spec)
    df_feat = df_feat.dropna(subset=[DATE_COL, TARGET_PARTICIPATION])
    _, test_df = split_time_based(df_feat, date_col=DATE_COL, test_size=0.2)

    # Evaluate participation model
    drop_part = drop_base + [TARGET_GASPILLAGE, "lag_1_gaspillage", "roll7_gaspillage"]
    y_pred_part, y_true_part = _evaluate_submodel(
        artifact["participation"], test_df, TARGET_PARTICIPATION, drop_part
    )
    metrics_part = compute_metrics(y_true_part, y_pred_part)

    # Evaluate gaspillage model
    drop_gas = drop_base + [TARGET_PARTICIPATION, "lag_1_participation", "lag_7_participation", "roll7_participation"]
    y_pred_gas, y_true_gas = _evaluate_submodel(
        artifact["gaspillage"], test_df, TARGET_GASPILLAGE, drop_gas
    )
    metrics_gas = compute_metrics(y_true_gas, y_pred_gas)

    _plot_real_vs_pred(y_true_part, y_pred_part, "taux_participation", artifacts_dir / "real_vs_pred_participation.png")
    _plot_real_vs_pred(y_true_gas, y_pred_gas, "taux_gaspillage", artifacts_dir / "real_vs_pred_gaspillage.png")
    _plot_feature_importance(artifact["participation"], "taux_participation", artifacts_dir / "feature_importance_participation.png")
    _plot_feature_importance(artifact["gaspillage"], "taux_gaspillage", artifacts_dir / "feature_importance_gaspillage.png")

    report = pd.DataFrame([
        {"target": TARGET_PARTICIPATION, **metrics_part},
        {"target": TARGET_GASPILLAGE, **metrics_gas},
    ])

    print("\n=== Rapport évaluation ===")
    print(report.to_string(index=False))
    return report
