# Cosmics Store (Premier jet v1)

Un prototype d'App Store / Play Store open-source pour webapps légères, pensé **PC & Mobile** (au lieu de iPhone & iPad), relié à **GitHub / GitHub Pages**, incluant :

- **Catalogue piloté par données** (`data/store.json`) : facile à forker pour permettre à chacun de créer son propre App Store sur GitHub Pages.
- **Mise en avant PC & Mobile** : aperçus dédiés Bureau + Smartphone (côte à côte ou isolés, avec chargement d'aperçu en direct à la demande).
- **Matrice de compatibilité d'hébergement** : GitHub Pages, Espace mutualisé (PHP/statique), VPS et Local/Hors-ligne.
- **Harnais de développement partagé** (`data/harness.json`) : empreinte, vitesse, sobriété des dépendances et sécurité.
- **Accès LLM & MCP** : `llms.txt` statique + serveur MCP Node.js sans dépendance (`mcp/server.mjs`).

## Prévisualiser localement

```powershell
# Depuis le dossier cosmics-store-v1
python -m http.server 8080
# ou
npx serve .
```

Puis ouvrez `http://localhost:8080`.

## Tester un autre store (fédération)

Ajoutez `?catalog=URL_VERS_UN_STORE_JSON` à l'URL, ou utilisez le bouton **Créer mon store** dans l'en-tête.

## Utiliser le serveur MCP

Ajoutez dans la configuration de votre client MCP (Antigravity, Claude Desktop, Cursor…) :

```json
{
  "mcpServers": {
    "cosmics-store": {
      "command": "node",
      "args": ["h:/Mon Drive/42.Projets & technique/406.Cosmics/cosmics-store-v1/mcp/server.mjs"]
    }
  }
}
```
