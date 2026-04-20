# Setup et exécution

## Prérequis

- Python 3.11+ (pour les exécutions locales du pipeline ML)
- Docker + Docker Compose (voie recommandée pour lancer la stack complète)

## Installation locale (ML seul)

Depuis `smartcantine-app/backend/` :

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run du pipeline ML

Le dataset d'entraînement est attendu dans `data/raw/data-meteo.csv`.

```bash
# Entraînement + évaluation + sauvegarde
python main.py --all

# Entraînement seul
python main.py --train

# Évaluation seule (figures dans models/)
python main.py --evaluate
```

Sorties :

- `models/trained_model.joblib` : artefact unique contenant les deux sous-modèles (participation + gaspillage) et leurs préprocesseurs.
- `models/real_vs_pred_participation.png`, `models/real_vs_pred_gaspillage.png`
- `models/feature_importance_participation.png`, `models/feature_importance_gaspillage.png`

## Lancer l'API FastAPI en local

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8001 --reload
```

Port 8001 recommandé pour éviter le conflit avec le backend dashboard (qui écoute en 8000).

Healthcheck :

```bash
curl localhost:8001/health
```

## Lancer la stack complète avec Docker Compose

Depuis `smartcantine-app/` (un niveau au-dessus) :

```bash
docker compose up --build
```

Services lancés :

| Service | Port hôte | Rôle |
|---|---|---|
| `frontend` | 3000 | dashboard Next.js |
| `dashboard-api` | 8000 | backend auth / users |
| `dashboard-db` | — | MariaDB (utilisateurs) |
| `ai-api` | 8001 | backend IA (ce dossier) |
| `ai-db` | — | Postgres (prédictions) |

## Reset de la base IA

Si le schéma Postgres diverge de `backend/models/prediction.py` (modification de colonnes), supprimer le volume pour que `Base.metadata.create_all` recrée la table :

```bash
docker compose down
docker volume rm smartcantine-app_ai_postgres_data
docker compose up -d
```
