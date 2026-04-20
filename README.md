# SmartCanteen (monorepo)

Projet unifié :

- **Backend IA** (FastAPI) — prédictions de fréquentation / production
- **Backend Dashboard** (FastAPI) — authentification / utilisateurs
- **Frontend Dashboard** (Next.js) — interface

## Structure

```
smartcantine-app/
  backend/            # FastAPI IA (prédictions)
  frontend/           # Next.js dashboard
  frontend/backend/   # FastAPI auth/users
  docker-compose.yml  # Stack complète
```

## Démarrage (Docker)

Depuis la racine `smartcantine-app/` :

```bash
docker compose up --build
```

Services exposés :

- Frontend : http://localhost:3000
- Backend Dashboard (auth/users) : http://localhost:8000
- Backend IA (predictions) : http://localhost:8001

### Changer les ports

Si un port est déjà occupé, surcharger via variables d'environnement :

```bash
DASHBOARD_API_PORT=8002 AI_API_PORT=8003 FRONTEND_PORT=3001 docker compose up --build
```

Sous PowerShell :

```powershell
$env:DASHBOARD_API_PORT=8002
$env:AI_API_PORT=8003
$env:FRONTEND_PORT=3001
docker compose up --build
```

## Connexion Front ↔ Back

- Le frontend appelle en navigateur : `/api/ai/predictions`
- Next.js proxy ensuite vers le backend IA via `AI_API_URL` (server-side)

Le proxy est dans : `frontend/src/app/api/ai/predictions/route.ts`.
