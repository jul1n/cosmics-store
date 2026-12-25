# Crédits de la page « découvrir »

- **Captures** (`captures/*.webp`) : copies réduites (960×600 et 360×766, WebP) des captures de `assets/screenshots/`, faites pour le catalogue Cosmics Store. Elles montrent les applications elles-mêmes.
  - `compil` et `rebond-veille` sont recadrées ; `energenie6p`, `geodam` et `monphy` (téléphone) sont complétées par un fond uni.
  - `bibi-epub` et `concours-photo-cfbr` ne sont pas reprises : elles contiennent des couvertures de livres et une photographie de tiers. La page montre l'icône et le nom de l'application.
  - Marques, fonds de carte et photographies visibles dans une capture restent la propriété de leurs auteurs.
- **Textes des œuvres et chiffres** : lus au moment de la visite dans `data/store.json`.
- **Three.js** (`vendor/`) : licence MIT, voir `vendor/three-LICENSE.txt`.

Pour ajouter une capture : déposer `<id>-pc.webp` et `<id>-mobile.webp` dans `captures/`, puis ajouter l'identifiant à la liste `COPIES` de `modele.js`. Sans cela, l'œuvre montre son icône.
