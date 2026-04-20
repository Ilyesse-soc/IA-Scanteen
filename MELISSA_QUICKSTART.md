# 🚀 Melissa IA - Guide de Démarrage Rapide

## En 5 minutes

### 1️⃣ Obtenir votre Clé Claude API
1. Allez sur **[console.anthropic.com](https://console.anthropic.com)**
2. Créez un compte gratuit
3. Allez dans **API Keys** → **Create Key**
4. Copiez votre clé

### 2️⃣ Configurer le Backend
```bash
# 1. Aller dans le dossier backend
cd backend

# 2. Créer un fichier .env
# Copier le contenu de .env.example
# Remplacer CLAUDE_API_KEY par votre clé

# 3. Installer les dépendances
pip install -r requirements.txt

# 4. Démarrer le backend
python main.py
```

### 3️⃣ Configurer le Frontend
```bash
# 1. Aller dans le dossier frontend
cd frontend

# 2. Installer les dépendances
npm install

# 3. Démarrer le frontend
npm run dev
```

### 4️⃣ Tester Melissa
1. Ouvrez **http://localhost:3000** dans votre navigateur
2. Cliquez sur le bouton **Melissa** (en bas à droite)
3. Posez une question naturelle!

---

## ❓ Questions Fréquentes

### Q: Melissa est hors ligne
**A:** Assurez-vous que:
- ✅ `CLAUDE_API_KEY` est définie dans `.env`
- ✅ Le backend tourne sur `http://localhost:8000`
- ✅ Votre clé Claude est valide

### Q: Quel modèle utilise Melissa?
**A:** Claude 3.5 Sonnet - le plus rapide et puissant

### Q: Est-ce gratuit?
**A:** Claude propose $5 de crédits gratuits par mois. Parfait pour tester!

### Q: Melissa peut-elle apprendre?
**A:** Elle se souvient dans la conversation actuelle. Pour persister, implémentez une base de données.

### Q: Y a-t-il des limitations?
**A:** 
- 1000 tokens par réponse max (peut être augmenté)
- Dépend de la limite d'API Claude
- Pas de persistance entre sessions actuellement

---

## 📊 Exemple de Conversation

```
👤 User: Resume les stocks critiques

🤖 Melissa:
Vu ton contexte, tu as 3 produits sous le seuil critique:
- Farine (200g restant, besoin: 500g)
- Sucre (150kg, critère: 200kg)
- Beurre (5kg, stock minimum: 10kg)

Urgence: 🔴 Critique
Prochaines étapes:
1. Commander immédiatement ces 3 produits
2. Vérifier les délais de livraison
3. Ajuster les menus si nécessaire
```

---

## 🎯 Prochaines Étapes

- [ ] Lire [MELISSA_SETUP.md](./MELISSA_SETUP.md) pour la configuration avancée
- [ ] Tester différents types de questions
- [ ] Mettre en place la persistence des conversations
- [ ] Configurer des alertes automatiques

---

**Bienvenue avec Melissa! 🎉**

*Pour plus d'aide, consultez la documentation complète dans `MELISSA_SETUP.md`*
