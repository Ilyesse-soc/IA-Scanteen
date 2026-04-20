# Pipeline ML

## Vue d'ensemble

Le pipeline ML est piloté par `main.py` et s'appuie sur le dataset réel `data/raw/data-meteo.csv` (cantines + météo, 2016-2019). Deux cibles sont prédites simultanément :

- `taux_participation` : part des inscrits qui viennent effectivement manger (0..1).
- `taux_gaspillage` : part de la production jetée (0..1).

## Flux principal

1. **Chargement et nettoyage** du CSV brut (`load_and_clean_raw`).
2. **Feature engineering** : calendrier, menu, météo, lags temporels.
3. **Split temporel** 80/20 (train sur le passé, test sur le futur).
4. **Entraînement** de deux sous-modèles (participation + gaspillage), chacun comparant RandomForest et XGBoost via MAE.
5. **Évaluation** et génération des figures dans `models/`.
6. **Sauvegarde** de l'artefact unique `models/trained_model.joblib`.

## Modules

- `src/config.py` : chemins, noms de colonnes cible et brutes.
- `src/feature_engineering.py` : `load_and_clean_raw`, `build_feature_frame`, `FeatureSpec`, `split_time_based`.
- `src/train.py` : `train_and_select_best` (entraîne les deux sous-modèles et choisit le meilleur par MAE).
- `src/evaluate.py` : métriques (MAE, R²) et visualisations par cible.
- `src/predict.py` : inférence à partir de l'artefact (`predict_from_dict`).
- `src/business.py` : règles métier et génération des alertes (`build_business_result`).

## Features générées

| Famille | Features |
|---|---|
| Calendrier | `jour_semaine`, `mois`, `semaine_annee`, `trimestre`, `is_ferie`, `is_vacances` |
| Menu | `code_plat`, `has_poisson`, `has_viande`, `has_poulet`, `has_bio` (détection dans l'intitulé `Plat`) |
| Météo | `temp_cat` (froid/frais/doux/chaud), `is_humid` (>75%), `is_vent_fort` (>6) |
| Lags (par secteur, triés par date) | `lag_1_participation`, `lag_7_participation`, `roll7_participation`, `lag_1_gaspillage`, `roll7_gaspillage` |

À l'inférence, les lags sont absents (pas d'historique dans un single payload) : ils valent `NaN` et sont imputés par le préprocesseur du pipeline.

## Artefact de modèle

Sauvegardé dans `models/trained_model.joblib` avec la structure :

```python
{
  "feature_spec": FeatureSpec(...),
  "participation": {"preprocessor": ..., "model": ..., "metrics": {...}},
  "gaspillage":    {"preprocessor": ..., "model": ..., "metrics": {...}},
  "drop_base": [...],  # colonnes brutes à ignorer avant transform
}
```

L'artefact est consommé uniquement par le backend FastAPI (plus de Streamlit).

## Commandes

```bash
# Entraînement complet + évaluation + sauvegarde
python main.py --all

# Entraînement seul
python main.py --train

# Évaluation seule (génère les figures dans models/)
python main.py --evaluate
```

## Exemple d'inférence Python

```python
from src.predict import load_artifact, predict_from_dict

artifact = load_artifact()

result = predict_from_dict(
    artifact,
    {
        "date": "2026-05-12",
        "secteur": 1,
        "temperature": 14.5,
        "humidite": 60.0,
        "vent": 3.2,
        "code_plat": "VBF",
        "plat": "Bœuf bourguignon",
        "is_ferie": False,
        "is_vacances": False,
    },
)

print(result)
# {
#   "taux_participation_predit": 0.83,
#   "taux_gaspillage_predit": 0.21,
#   "alertes": [...],
#   "message": "...",
# }
```

## Performance actuelle (dataset réel)

| Cible | MAE | R² |
|---|---|---|
| `taux_participation` | ~2.7% | ~0.80 |
| `taux_gaspillage` | ~9.8% | proche de 0 |

Le gaspillage est beaucoup plus bruité que la participation : la signature des features actuelles y explique peu de variance. Voir `architecture-roadmap.md` pour les pistes d'amélioration.

## Limites connues

- Dataset couvrant uniquement les secteurs 1/2/3 d'une collectivité : généralisation à d'autres sites non garantie.
- Lags absents à l'inférence : le modèle repose sur les features calendaires/menu/météo lorsqu'on prédit une date isolée.
- Le gaspillage dépend fortement de variables opérationnelles non capturées (rotation du menu, événements, etc.).
