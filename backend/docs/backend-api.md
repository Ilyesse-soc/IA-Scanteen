# API Backend FastAPI

## Base API

- Préfixe : `/api/v1`
- Healthcheck : `GET /health`
- Endpoint prédiction : `POST /api/v1/predictions`

## Contrat d'entrée

Le payload est validé via Pydantic (`backend/schemas/prediction.py`). Champs inconnus refusés (`extra="forbid"`).

| Champ | Type | Requis | Défaut | Contrainte |
|---|---|---|---|---|
| `date` | string (YYYY-MM-DD) | non | aujourd'hui | format ISO |
| `secteur` | int | **oui** | — | 1, 2 ou 3 |
| `temperature` | float | non | 12.0 | — |
| `humidite` | float | non | 65.0 | 0..100 |
| `vent` | float | non | 3.0 | >= 0 |
| `code_plat` | string | non | "INCONNU" | ex: `VBF`, `VPF`, `PLC`, `AB` |
| `code_entree` | string \| null | non | null | — |
| `code_dessert` | string \| null | non | null | — |
| `plat` | string \| null | non | null | intitulé libre (améliore la détection poisson/viande) |
| `is_ferie` | bool | non | false | — |
| `is_vacances` | bool | non | false | — |

## Contrat de sortie

Réponse JSON :

| Champ | Type | Description |
|---|---|---|
| `taux_participation_predit` | float | taux de participation entre 0 et 1 |
| `taux_gaspillage_predit` | float | taux de gaspillage entre 0 et 1 |
| `alertes` | list[str] | alertes métier (participation faible, gaspillage élevé, férié, vacances) |
| `message` | str | résumé lisible de la prévision |

## Fonctionnement de la prédiction

1. Le service charge l'artefact ML (mis en cache en mémoire au premier appel).
2. La requête est normalisée en dictionnaire pour le pipeline ML.
3. `src.predict.predict_from_dict` construit les features (calendrier, menu, météo, lags NaN) puis appelle les deux sous-modèles (participation + gaspillage).
4. `src.business.build_business_result` applique les règles métier et génère les alertes.
5. Le résultat est persisté dans la table `predictions` (Postgres) puis renvoyé au client.

## Schéma DB (table `predictions`)

| Colonne | Type |
|---|---|
| `id` | PK auto |
| `created_at` | timestamp |
| `date_service` | date |
| `secteur` | int |
| `temperature`, `humidite`, `vent` | float |
| `code_plat`, `code_entree`, `code_dessert` | str nullable |
| `is_ferie`, `is_vacances` | bool |
| `taux_participation_predit`, `taux_gaspillage_predit` | float |

Le schéma est créé via `Base.metadata.create_all` au démarrage (`lifespan` dans `backend/main.py`). Pas de migrations Alembic en place.

## Gestion des erreurs

- Erreur de validation : HTTP 422 (Pydantic).
- Modèle indisponible : HTTP 503.
- Erreurs internes non gérées : HTTP 500.

## Exemple de requête

```bash
curl -X POST localhost:8001/api/v1/predictions \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2026-05-12",
    "secteur": 1,
    "temperature": 14.5,
    "humidite": 60,
    "vent": 3.2,
    "code_plat": "VBF",
    "plat": "Bœuf bourguignon",
    "is_ferie": false,
    "is_vacances": false
  }'
```

Réponse :

```json
{
  "taux_participation_predit": 0.83,
  "taux_gaspillage_predit": 0.21,
  "alertes": [],
  "message": "Participation prévue : 83%. Gaspillage estimé : 21%."
}
```

## Proxy depuis le frontend

Le frontend Next.js ne tape pas ce backend directement : il passe par son proxy `/api/ai/predictions` qui relaie vers `AI_API_URL` (configuré en variable d'environnement dans `docker-compose.yml`, par défaut `http://ai-api:8000/api/v1`).
