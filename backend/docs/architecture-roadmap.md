# Architecture et roadmap

## Architecture actuelle

- `src/` : logique data science et ML (features, train, predict, business).
- `backend/` : API FastAPI (routes, services, schémas Pydantic, modèles SQLAlchemy).
- `data/raw/` : dataset d'entraînement (`data-meteo.csv`).
- `models/` : artefact entraîné (`trained_model.joblib`) + figures d'évaluation.

La stack globale (frontend Next.js + backend auth + 2 bases) est orchestrée par `smartcantine-app/docker-compose.yml`. Le backend IA y est exposé sous le service `ai-api`.

## Principes de conception

- Séparation stricte entraînement / inférence (un seul artefact sérialisé).
- Validation stricte des entrées API via Pydantic (`extra="forbid"`).
- Prédiction dual-target (participation + gaspillage) dans un même appel.
- Règles métier et alertes isolées dans `src/business.py` (indépendantes du ML).
- Persistance des prédictions en Postgres pour traçabilité.

## Roadmap recommandée

1. **Améliorer la cible gaspillage** (R² actuel proche de 0) : features opérationnelles (rotation menu, taille portions réelle, historique de gaspillage du site).
2. **Charger l'artefact au démarrage** (lifespan) plutôt qu'au premier appel, pour un readiness fiable.
3. **Ajouter des migrations Alembic** — aujourd'hui le schéma Postgres repose sur `create_all`, ce qui oblige à drop le volume à chaque évolution du modèle SQLAlchemy.
4. **Standardiser les erreurs** (code / message / details cohérents côté client).
5. **Observabilité** : latence p95, taux d'erreur, débit, version du modèle chargé.
6. **Tests d'intégration** sur `/api/v1/predictions` (contrat, persistance, alertes).
7. **Versionning du modèle** : stocker la date d'entraînement / hash dans l'artefact et le renvoyer dans la réponse.

## Risques à piloter

- Drift entre le schéma API et l'artefact courant (features manquantes ajoutées manuellement dans `_normalize_api_input`).
- Qualité médiocre du modèle de gaspillage : à signaler dans l'UI tant que l'amélioration n'est pas faite.
- Absence de migrations DB : tout changement de schéma casse l'API au démarrage si le volume n'est pas reset.
- Absence de rechargement à chaud du modèle : un nouveau `trained_model.joblib` nécessite un redémarrage du container `ai-api`.
