# Cosmics Store

> **Des webapps gratuites, libres et personnalisables sur PC & Mobile** — et un modèle open-source pour créer votre propre App Store sur GitHub Pages en 3 minutes.

🌐 **Démo en ligne :** [https://jul1n.github.io/cosmics-store/](https://jul1n.github.io/cosmics-store/) · 📄 **Protocole fédéré :** [`cosmics-store/1.0`](docs/FEDERATION-PROTOCOL.md) · 🤖 **Index LLM :** [`llms.txt`](llms.txt)

![Architecture Cosmics Store](docs/architecture.svg)

---

## Pourquoi Cosmics Store ?

1. **Essayer sans friction (PC & Mobile)** : des webapps légères, sans compte ni publicité, illustrées par de vraies captures Bureau (`1280×800`) et Smartphone (`390×844`).
2. **Personnaliser (« Moi aussi je peux le faire »)** : chaque fiche propose des idées d’adaptation, un prompt IA prêt à copier et un lien direct pour dupliquer le projet.
3. **Créer son propre App Store en 3 minutes** : utilisez le créateur visuel intégré (`?builder=1`), téléchargez votre `store.json`, et publiez gratuitement sur GitHub Pages.
4. **Aller plus loin (`⚙ Mode Tech & IA`)** : matrice d’hébergement (GitHub Pages, espace mutualisé PHP, VPS, local/hors-ligne), harnais de sobriété mesuré (`data/harness.json`), fédération décentralisée et serveur MCP sans dépendance.

---

## Créer votre propre Store sur GitHub Pages (3 étapes)

1. Ouvrez [https://jul1n.github.io/cosmics-store/?builder=1](https://jul1n.github.io/cosmics-store/?builder=1), composez votre sélection et cliquez sur **Télécharger mon `store.json`**.
2. Cliquez sur **[Use this template](https://github.com/jul1n/cosmics-store/generate)** pour créer votre dépôt GitHub gratuit.
3. Remplacez `data/store.json` par le vôtre et activez **Settings → Pages → Branch: `main`**.

### Liens directs utiles
- Ouvrir directement une fiche : `?app=geodam` (ex. [`?app=slideslim`](https://jul1n.github.io/cosmics-store/?app=slideslim))
- Ouvrir le créateur de store : `?builder=1`
- Charger un catalogue distant (`cosmics-store/1.0`) : `?catalog=https://utilisateur.github.io/mon-store/data/store.json`

---

## Développement local & validation

Zéro build, zéro dépendance runtime (HTML/CSS/JS vanilla + PWA).

```bash
# 1. Lancer en local
python -m http.server 8080
# puis ouvrir http://localhost:8080

# 2. Valider le catalogue, les assets et le serveur MCP (exécuté en CI)
node scripts/test_store.mjs
```

---

## Connecter un LLM via MCP (`mcp/server.mjs`)

Cosmics Store expose un serveur **Model Context Protocol** (JSON-RPC 2.0 sur `stdio`, Node.js pur sans dépendance) avec 5 outils : `list_apps` *(local + stores pairs HTTPS)*, `get_app_details`, `list_federated_stores`, `get_harness` et `scaffold_app_entry`.

```json
{
  "mcpServers": {
    "cosmics-store": {
      "command": "node",
      "args": ["/chemin/vers/cosmics-store/mcp/server.mjs"]
    }
  }
}
```

---

## Licence

MIT — réutilisable, modifiable et fédérable librement.
