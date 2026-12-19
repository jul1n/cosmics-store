# Cosmics Open Store Federation Protocol (`cosmics-store/1.0`)

## 1. Objectif

Permettre à **n'importe quel utilisateur, collectif, école ou entreprise** de publier son propre App Store de webapps open-source sur **GitHub Pages, un espace mutualisé ou un VPS**, sans serveur central, tout en permettant :
1. **La découverte fédérée** entre stores (modèle *F-Droid / RSS / Blogroll*) ;
2. **La transparence technique** (compatibilité PC & Mobile, hébergement, harnais mesuré) ;
3. **L'interopérabilité native avec les LLM** (`llms.txt` + **MCP**).

---

## 2. Les 4 briques du protocole

| Brique | Fichier standard | Rôle |
|---|---|---|
| **Catalogue** | `data/store.json` | Liste des apps, captures PC/Mobile, hébergements, harnais et pairs fédérés. |
| **Découverte auto** | `/.well-known/cosmics-store.json` | Point d'entrée optionnel permettant de découvrir un store depuis un simple nom de domaine (`https://exemple.fr`). |
| **Harnais partagé** | `data/harness.json` | Contrat de qualité (poids, vitesse, dépendances, sécurité, mobile sans débordement). |
| **Accès LLM** | `llms.txt` + MCP `server.mjs` | Index texte + outils structurés pour que tout assistant IA puisse interroger le réseau de stores. |

---

## 3. Résolution & Fusion fédérée

Un client Cosmics Store (navigateur ou serveur MCP) applique les règles suivantes lorsqu'il charge un store distant (`catalogUrl`) :

1. **Validation de schéma** : vérifie `protocolVersion === "cosmics-store/1.0"`, la présence de `store.id`, `store.name` et du tableau `apps[]`.
2. **Résolution des URLs relatives** : toutes les ressources relatives (`screenshots.pc`, `screenshots.mobile`, `harnessUrl`, `llmsTxtUrl`) sont résolues avec `new URL(relPath, catalogUrl)` afin qu'un store hébergé ailleurs affiche correctement ses propres captures.
3. **Attribution explicite** : chaque application fusionnée conserve les métadonnées de son store d'origine (`_sourceStore: { id, name, owner, catalogUrl, trust }`) affichées sous forme de badge sur la carte et dans la fiche.
4. **Déduplication douce** : deux stores peuvent référencer la même URL ou deux forks distincts d'un même dépôt. La clé unique fédérée est `${store.id}::${app.id}`, tandis que les forks partageant le même `repoUrl` amont peuvent être regroupés ou comparés.
5. **Profondeur bornée (`maxHops = 1`)** : un client ne charge que les pairs explicitement activés par l'utilisateur (jamais de crawl récursif automatique) pour préserver la sobriété réseau et la sécurité.

---

## 4. Modèle de confiance & Sécurité

- **Zéro exécution de code distant** : un store fédéré ne transmet que du JSON et des images (JPEG/WebP/SVG). Aucun script JS du store pair n'est jamais exécuté.
- **Niveaux de confiance déclaratifs** :
  - `verified` : store maintenu ou audité par le propriétaire du store principal ;
  - `community` : store pair recommandé par la communauté ;
  - `sandbox` : store ajouté manuellement par l'utilisateur via URL.
- **Mesures objectives vérifiables** : le champ `harness.measured` (poids transféré, requêtes, hôtes tiers, débordement mobile en pixels, date de capture) peut être généré en CI via `scripts/capture_store.py` afin de distinguer le *déclaratif* du *mesuré*.

---

## 5. Exemple de `/.well-known/cosmics-store.json`

```json
{
  "protocolVersion": "cosmics-store/1.0",
  "catalogUrl": "https://jul1n.github.io/cosmics-store/data/store.json",
  "harnessUrl": "https://jul1n.github.io/cosmics-store/data/harness.json",
  "llmsTxtUrl": "https://jul1n.github.io/cosmics-store/llms.txt"
}
```

---

## 6. Scénario concret : « Forker une app + Ouvrir son store »

1. Marie visite `cosmics.fr`, ouvre la fiche **SlideSlim**, clique sur **Forker & personnaliser** et adapte le profil de compression pour son lycée.
2. Elle forke le template **Cosmics Store**, édite `data/store.json` avec son fork et active **GitHub Pages**.
3. Elle peut référencer `cosmics.fr` dans `federation.peers` (et inversement).
4. N'importe quel utilisateur (ou un LLM via MCP) peut alors activer le store de Marie en 1 clic et découvrir à la fois les projets d'origine et les variantes personnalisées de la communauté.
