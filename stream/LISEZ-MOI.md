# Clipia Stream

Radios, TV en direct, replay, vidéos et podcasts légaux, au même endroit. L'appli est une PWA : elle s'installe sur Android, iPhone/iPad, Windows, macOS, Linux et Chromebook depuis le navigateur, et s'ouvre ensuite comme une appli normale.

- **En ligne** : https://designexpert08-svg.github.io/Clipia/stream/ (publiée par `.github/workflows/pages.yml`).
- **Aussi servie par le serveur Clipia** : `https://ton-serveur/stream/`.

## Installer l'appli
- **Android / Chrome / Edge (ordinateur)** : bouton « Installer l'appli » en haut, ou menu du navigateur → « Installer l'application ».
- **iPhone / iPad (Safari)** : bouton Partager → « Sur l'écran d'accueil ».

## Comptes
- **Inscription** : identifiant (3 à 30 caractères), e-mail, mot de passe (8 caractères minimum, lettres et chiffres).
- **Connexion** : identifiant **ou** e-mail + mot de passe, ou **« Continuer avec Google »**.
- Les comptes sont gardés par le serveur Clipia (`data/stream/comptes.json`) : mots de passe en empreinte scrypt, sessions en empreinte SHA-256. Les favoris suivent le compte sur tous les appareils.

## À configurer une fois
1. **Adresse du serveur** (pour la version GitHub Pages) : mets l'adresse HTTPS de ton serveur Clipia dans `stream/config.js` (`SERVEUR`). Sinon, chaque utilisateur peut la saisir dans « Serveur Clipia » sur l'écran de connexion.
2. **Connexion Google** :
   - Google Cloud Console → API et services → Identifiants → **Créer un ID client OAuth** → type « Application Web ».
   - **Origines JavaScript autorisées** : `https://designexpert08-svg.github.io` et l'adresse de ton serveur (ex. `https://clipia.example.com`).
   - Copie l'ID client (`….apps.googleusercontent.com`) dans la variable d'environnement du serveur **`STREAM_GOOGLE_CLIENT_ID`**, puis redémarre le serveur. Le bouton Google apparaît tout seul.
   - Aucun secret client n'est nécessaire : le serveur vérifie le jeton Google auprès de Google.

## Ajouter une chaîne ou une radio
Une ligne dans `stream/catalogue.js`. Uniquement des sources légales et gratuites.
