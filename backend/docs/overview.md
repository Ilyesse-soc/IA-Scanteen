# SmartCanteen-AI : vue d'ensemble

Le projet prédit la **fréquentation** et le **gaspillage** d'une cantine collective à partir de données historiques réelles (secteurs 1/2/3, 2016-2019) enrichies avec la météo.

## Objectif métier

Pour un service donné (date + secteur + menu + météo), le backend renvoie :

1. le **taux de participation prédit** (0..1) — part des inscrits qui viendront manger,
2. le **taux de gaspillage prédit** (0..1) — part de la production jetée,
3. des **alertes métier** (participation faible, gaspillage élevé, jour férié, vacances),
4. un **message** résumé lisible par l'utilisateur.

Ces sorties alimentent le dashboard Next.js qui aide à calibrer la production et à anticiper les pics.

## Périmètre couvert

- Chargement et nettoyage du dataset CSV réel `data-meteo.csv`.
- Feature engineering (calendrier, menu, météo, lags par secteur).
- Entraînement **dual-target** (participation + gaspillage) avec comparaison RandomForest / XGBoost.
- Évaluation sur split temporel 80/20 et figures de diagnostic dans `models/`.
- Sauvegarde d'un artefact unique `models/trained_model.joblib`.
- Exposition via une API FastAPI (`POST /api/v1/predictions`) avec persistance Postgres.

## Arborescence principale

```text
smartcantine-app/backend/
  backend/       # Application FastAPI (routes, services, schemas, models SQLAlchemy)
  src/           # Modules data science / ML (train, predict, features, business)
  data/raw/      # Dataset d'entraînement (data-meteo.csv)
  models/        # Artefact ML + figures d'évaluation
  docs/          # Documentation
  main.py        # Entrée CLI pour entraîner / évaluer
  Dockerfile     # Image Docker du service ai-api
```

Le reste de la stack (frontend Next.js, backend auth/users, bases MariaDB + Postgres) vit un niveau au-dessus dans `smartcantine-app/` et est orchestré par `docker-compose.yml`.

## Liens utiles

- Setup et exécution : [setup-and-run.md](setup-and-run.md)
- Pipeline ML : [ml-pipeline.md](ml-pipeline.md)
- API backend : [backend-api.md](backend-api.md)
- Architecture et roadmap : [architecture-roadmap.md](architecture-roadmap.md)
