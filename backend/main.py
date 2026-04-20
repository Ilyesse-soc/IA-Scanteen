from __future__ import annotations

import argparse

import pandas as pd

from src.config import PATHS
from src.evaluate import evaluate_and_report
from src.feature_engineering import load_and_clean_raw
from src.train import train_and_select_best


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SmartCanteen-AI: pipeline ML sur données réelles")

    parser.add_argument(
        "--train",
        action="store_true",
        help="Entraîne les modèles sur data/raw/data-meteo.csv et sauvegarde dans models/",
    )
    parser.add_argument(
        "--evaluate",
        action="store_true",
        help="Évalue les modèles et exporte des graphiques dans models/",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Exécute tout: train + evaluate",
    )
    return parser.parse_args()


def main() -> None:
    args = _parse_args()
    do_train = args.train or args.all
    do_eval = args.evaluate or args.all

    if not (do_train or do_eval):
        raise SystemExit("Aucune action. Utilisez --all, --train ou --evaluate (voir --help).")

    if not PATHS.raw_data_path.exists():
        raise SystemExit(f"Dataset introuvable: {PATHS.raw_data_path}")

    df = load_and_clean_raw(str(PATHS.raw_data_path))
    print(f"Dataset chargé: {len(df)} lignes, {df['date'].nunique()} dates uniques, {df['secteur'].nunique()} secteurs.")

    if do_train:
        result = train_and_select_best(df)
        print(f"\n✅ Meilleur modèle: {result.best_model_name}")
        print(f"   Participation — MAE={result.metrics_participation['MAE']:.4f}  R²={result.metrics_participation['R2']:.4f}")
        print(f"   Gaspillage    — MAE={result.metrics_gaspillage['MAE']:.4f}  R²={result.metrics_gaspillage['R2']:.4f}")
        print(f"✅ Modèle sauvegardé: {result.model_path}")

    if do_eval:
        evaluate_and_report(df, artifacts_dir=PATHS.models_dir)
        print(f"✅ Figures exportées dans: {PATHS.models_dir}")


if __name__ == "__main__":
    main()
