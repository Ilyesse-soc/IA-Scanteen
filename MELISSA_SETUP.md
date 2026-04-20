# 🤖 Melissa IA - Guide d'Installation et Configuration

## Qu'est-ce qui a changé?

Melissa a été **complètement transformée** d'un simple chatbot basé sur regex en une **assistante IA intelligente** utilisant Claude, le modèle de langage naturel d'Anthropic.

### Avant ❌
- Logique basée sur des regex simples
- Réponses prédéfinies et statiques
- Ne comprenait que les mots-clés spécifiques
- Aucune conversation fluide

### Après ✅
- **Compréhension du langage naturel** avec Claude 3.5 Sonnet
- **Réponses conversationnelles** et adaptatives
- Gère **toutes formes de questions** complexes
- **Historique de conversation** complèt
- **Classification d'urgence** automatique
- **Suggestions d'actions** intelligentes

---

## 📋 Configuration Requise

### 1. Clé API Claude (Obligatoire)
Melissa utilise Claude pour générer les réponses. Vous devez avoir une clé API Claude.

**Obtenir votre clé:**
1. Allez sur [console.anthropic.com](https://console.anthropic.com)
2. Créez un compte ou connectez-vous
3. Allez dans "API Keys" → "Create Key"
4. Copiez votre clé

### 2. Installation des dépendances

**Backend (Python):**
```bash
cd backend
pip install -r requirements.txt
```

La dépendance `anthropic>=0.25.0` a été ajoutée automatiquement.

**Frontend (Node.js):**
```bash
cd frontend
npm install
# Ou
yarn install
```

---

## 🔧 Configuration

### Variables d'Environnement Backend

Créez un fichier `.env` dans le dossier `backend/`:

```env
# Database
DATABASE_URL=sqlite:///./smartcanteen_ai.db
# Ou PostgreSQL:
# DATABASE_URL=postgresql://user:password@localhost/smartcanteen

# CORS
CORS_ORIGINS=http://localhost:3000

# Claude API (REQUIS POUR MELISSA)
CLAUDE_API_KEY=sk-ant-your-key-here
```

### Lancement

**Backend:**
```bash
cd backend
python main.py
# Ou avec uvicorn:
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend:**
```bash
cd frontend
npm run dev
```

Accédez à `http://localhost:3000`

---

## 🧠 Comment ça Marche?

```
┌─────────────────┐
│   Utilisateur   │
│  (Pose question)│
└────────┬────────┘
         │
         ▼
  ┌──────────────┐
  │   Melissa    │ ← Frontend React
  │  Component   │
  └──────┬───────┘
         │ POST /api/v1/melissa/chat
         ▼
  ┌──────────────────────┐
  │   Backend FastAPI    │ ← Python
  │  /melissa/chat route │
  └──────┬───────────────┘
         │ askMelissaApi()
         ▼
  ┌──────────────────────┐
  │  MelissaService      │ ← Service IA
  │  (avec Claude API)   │
  └──────┬───────────────┘
         │ API Call
         ▼
  ┌──────────────────────┐
  │   Claude API         │ ← Anthropic
  │  (GPT-like model)    │
  └──────┬───────────────┘
         │ Response
         ▼
  ┌──────────────────────┐
  │  Réponse Intelligente│
  │  + Urgence           │
  │  + Actions Proposées │
  └──────────────────────┘
```

---

## 🚀 Fonctionnalités

### 1. **Conversation Naturelle**
Melissa comprend le contexte et les nuances. Posez des questions de manière naturelle:

- "Resume-moi les stocks critiques"
- "Quels secteurs sont prets cette semaine?"
- "Combien de produits manquent pour les menus de demain?"

### 2. **Classification d'Urgence**
Melissa classe automatiquement l'urgence des questions:
- 🔵 **Basse** - Information générale
- 🟡 **Moyenne** - Attention requise
- 🟠 **Haute** - Action recommandée
- 🔴 **Critique** - Intervention nécessaire

### 3. **Actions Recommandées**
Pour les questions urgentes, Melissa propose les 3 prochaines actions prioritaires.

### 4. **Historique Complet**
La conversation est maintenue pendant toute la session. Melissa se souvient du contexte.

### 5. **Gestion du Contexte**
Melissa a accès à:
- État des stocks (critiques, alertes)
- Menus planifiés et incomplets
- Recettes en base
- Données météo
- Prédictions de participation

---

## 🐛 Dépannage

### Melissa est hors ligne
**❌ Message:** "Hors ligne ✗"

**✅ Solutions:**
1. Vérifiez que `CLAUDE_API_KEY` est définie dans `.env`
2. Vérifiez que le backend est démarré: `http://localhost:8000/health`
3. Vérifiez que l'API Claude est accessible
4. Vérifiez la limite d'utilisation de votre compte Claude

### Erreur: "Erreur lors de la communication avec Melissa"
**✅ Solutions:**
1. Vérifiez les logs du backend
2. Vérifiez la validité de `CLAUDE_API_KEY`
3. Vérifiez la connexion internet
4. Vérifiez que les CORS sont correctement configurés

### Questions sans réponse
Melissa devrait répondre à presque toutes les questions. Si elle dit "Je ne comprends pas":
1. Reformulez votre question de manière plus simple
2. Ajoutez plus de contexte
3. Vérifiez que les données du projet sont chargées

---

## 📊 Logs et Monitoring

### Vérifier la Santé de Melissa
```bash
curl http://localhost:8000/api/v1/melissa/health
```

Réponse attendue:
```json
{
  "status": "healthy",
  "melissa": "online",
  "test_response": "..."
}
```

### Logs Backend
Le backend affiche les requêtes Claude dans les logs. Vous pouvez voir:
- Modèle utilisé: `claude-3-5-sonnet-20241022`
- Tokens utilisés
- Temps de réponse

---

## 💡 Améliorations Futures

- [ ] Sauvegarder l'historique des conversations
- [ ] Ajouter la capacité à générer des rapports
- [ ] Intégrer des alertes proactives
- [ ] Traduire automatiquement en d'autres langues
- [ ] Ajouter des attachements (images, fichiers)
- [ ] Mode hors-ligne avec modèle local

---

## 📞 Support

Pour toute question ou problème:
1. Consultez les logs du backend
2. Vérifiez que `CLAUDE_API_KEY` est valide
3. Testez l'endpoint `/api/v1/melissa/health`

---

**Bon chat avec Melissa! 🚀**
