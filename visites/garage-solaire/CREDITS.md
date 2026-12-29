# Crédits et méthode

- **Scène 3D** : garage, voiture, terrain, héliodon et textures sont dessinés par le code de cette page. La voiture ne reprend aucun modèle existant. Aucune image ni police externe.
- **Three.js** : licence MIT, copie partagée avec `decouvrir/vendor/` (licence dans `three-LICENSE.txt`).
- **Météo** : relevés quotidiens 2016-2025 d'[Open-Meteo](https://open-meteo.com/), licence CC BY 4.0, traités par le modèle de Garage solaire.
- **Polices** : celles du système du visiteur.

## D'où viennent les chiffres

`donnees.js` contient les résultats du modèle de [Garage solaire](https://solaire.cosmics.fr/), calculés le 29 décembre 2026 pour huit distances, de 10 à 80 km par jour de semaine.

Pour les retrouver dans l'outil :

1. Lieu : Tours. Type de voiture : « Autre voiture », 60 kWh, 17 kWh aux 100 km. Borne de 7,4 kW.
2. Distance par jour de route : 50 km (ou celle choisie dans la page).
3. Planning : lundi à vendredi de 18 h à 8 h ; samedi et dimanche toute la journée, avec la moitié des kilomètres.
4. Inclinaison 35°, orientation sud, panneaux de 500 Wc, autres réglages laissés à leur valeur de départ.
5. Appliquer « Taille la moins chère » : 9 panneaux et 9 kWh de batterie pour 50 km.

Le raccordement vaut 1 904 € avec le réseau devant le terrain, sinon 3 894 € plus 76 € par mètre à prolonger : ce sont les valeurs de départ de l'outil. Les prix n'ont pas valeur de devis.
