# Faire tourner Clipia sur AWS (depuis un téléphone)

Ce guide met Clipia et tous ses agents sur **un seul petit serveur AWS** (EC2 `t4g.small`, Linux), avec :

- une adresse HTTPS à ouvrir depuis n'importe où ;
- un **code d'accès secret** de 16 chiffres ;
- un **tableau de bord des agents en direct** : `https://<votre-adresse>/agents`.

Durée : environ 20 minutes. Tout se fait dans le navigateur du téléphone, sur <https://console.aws.amazon.com>.

> Astuce téléphone : dans Chrome, menu ⋮ → cochez **« Version pour ordinateur »**. La console AWS est beaucoup plus lisible ainsi.

---

## Ce que ça coûte (estimation)

| Élément | Prix approximatif |
|---|---|
| Serveur `t4g.small` (2 processeurs, 2 Go) allumé 24 h/24 | ~14 $ / mois |
| Disque 20 Go | ~2 $ / mois |
| Adresse IP publique | ~4 $ / mois |
| **Total** | **~20 $ / mois** |

Vos 200 $ de crédits couvrent donc largement la période d'essai. Attention : le « plan gratuit » d'AWS dure **6 mois** (ou jusqu'à épuisement des crédits) ; ensuite AWS vous demande de passer au plan payant. C'est pour cela qu'on pose **l'alerte de budget d'abord**.

Les clés d'IA (Groq, etc.) ne sont **pas** facturées par AWS : elles le sont par chaque fournisseur, selon votre usage.

---

## Étape 1 — L'alerte de budget (à faire en premier)

1. En haut de la console, dans la barre de recherche, tapez **Budgets** et ouvrez **AWS Budgets**.
2. Touchez **Créer un budget**.
3. Choisissez **Utiliser un modèle (simplifié)** puis **Budget de coûts mensuels**.
4. Nom : `Clipia`. Montant : **20** (dollars).
5. Adresse e-mail : la vôtre.
6. Touchez **Créer un budget**.

AWS vous écrira quand vous atteindrez 85 % puis 100 % du montant, et si la prévision du mois dépasse 100 %.

Facultatif mais utile : menu de votre nom (en haut à droite) → **Facturation et gestion des coûts** → **Préférences de facturation** → activez **Recevoir des alertes d'utilisation de l'offre gratuite**.

---

## Étape 2 — Choisir la région

En haut à droite de la console, choisissez **Europe (Paris) eu-west-3**. Gardez toujours la même région : votre serveur n'apparaîtra que dans celle-ci.

---

## Étape 3 — Créer le serveur

1. Recherchez **EC2**, ouvrez-le, puis touchez **Lancer une instance**.
2. **Nom** : `clipia`.
3. **Images d'application et de système d'exploitation** : choisissez **Ubuntu**, puis **Ubuntu Server 24.04 LTS**. Juste en dessous, **Architecture** : **64 bits (Arm)**.
4. **Type d'instance** : **t4g.small**.
5. **Paire de clés** : choisissez **Continuer sans paire de clés**. (Vous n'en avez pas besoin : tout passe par le navigateur.)
6. **Paramètres réseau** :
   - **décochez** « Autoriser le trafic SSH » ;
   - **cochez** « Autoriser le trafic HTTPS depuis Internet » ;
   - **cochez** « Autoriser le trafic HTTP depuis Internet » (nécessaire pour obtenir le certificat HTTPS).
7. **Configurer le stockage** : mettez **20** Gio, type **gp3**.
8. Dépliez **Détails avancés**, descendez tout en bas jusqu'à **Données utilisateur** et collez exactement ces deux lignes :

   ```bash
   #!/bin/bash
   curl -fsSL https://raw.githubusercontent.com/designexpert08-svg/Clipia/main/source/deploiement/aws/installer.sh | bash
   ```

9. Touchez **Lancer l'instance**.

Le serveur s'installe tout seul : Docker, Clipia, HTTPS. Comptez **5 à 10 minutes**.

---

## Étape 4 — Récupérer votre adresse et votre code d'accès

1. EC2 → **Instances** → cochez `clipia`.
2. **Actions** → **Surveiller et dépanner** → **Obtenir le journal système**.
3. Descendez tout en bas. Vous devez voir :

   ```
   [clipia] Clipia est en ligne : https://13-37-42-1.sslip.io
   [clipia] Agents en direct   : https://13-37-42-1.sslip.io/agents
   [clipia] Code d'accès       : 1234567890123456
   ```

   Si ces lignes n'y sont pas encore, attendez deux minutes et touchez **Actualiser**.

4. Notez le code dans votre gestionnaire de mots de passe. **Ne le partagez pas** : il donne accès à Clipia.

---

## Étape 5 — Ouvrir Clipia et le tableau de bord des agents

1. Ouvrez l'adresse `https://…sslip.io` sur votre téléphone.
2. Tapez le code d'accès → **Entrer**. Le téléphone s'en souvient pendant un an.
3. Ouvrez ensuite `https://…sslip.io/agents` : c'est le **tableau de bord en direct**.
4. Menu ⋮ de Chrome → **Ajouter à l'écran d'accueil** pour l'avoir comme une appli.

Sur le tableau de bord :

- chaque carte est un agent (Travailleurs, File de tâches, Cerveau autonome, Pilote du studio, Agent développeur, Conseil des 7 rôles, Planificateur, Veille système) ;
- le point **vert qui pulse** = l'agent travaille ; **rouge** = sa dernière action a échoué ;
- en dessous, le **fil d'activité** montre chaque étape, outil utilisé, résultat et erreur, en temps réel ;
- touchez une carte pour ne voir que l'activité de cet agent.

---

## Étape 6 — Ajouter vos clés d'IA (jamais dans le code)

Dans Clipia, ouvrez l'écran des moteurs / clés et collez votre clé Groq (ou une autre). Elle est chiffrée sur le serveur, dans le coffre de Clipia.

> **Important :** la clé Groq qui a été affichée publiquement auparavant doit être **supprimée** sur <https://console.groq.com/keys> et remplacée par une nouvelle.

Ne mettez **jamais** une clé dans GitHub, dans un message, ou dans les « Données utilisateur » d'AWS.

---

## Au quotidien

- **Arrêter pour économiser** : EC2 → Instances → `clipia` → **État de l'instance** → **Arrêter**. Le serveur ne coûte presque plus rien (le disque reste payé, ~2 $/mois).
- **Redémarrer** : **État de l'instance** → **Démarrer**. L'adresse IP change à chaque démarrage : refaites l'**étape 4** pour lire la nouvelle adresse (le code, lui, ne change pas). Clipia se met aussi à jour depuis GitHub à chaque démarrage.
- **Tout supprimer** : **État de l'instance** → **Résilier (supprimer)**. Plus aucun coût.

---

## En cas de problème

| Ce que vous voyez | Ce qu'il faut faire |
|---|---|
| Le journal système ne montre pas les lignes `[clipia]` après 15 min | Vérifiez que les **Données utilisateur** contenaient bien les deux lignes. Sinon, résiliez l'instance et recommencez l'étape 3. |
| Le navigateur dit « connexion non sécurisée » | Le certificat HTTPS arrive dans la minute après le démarrage. Attendez puis rechargez. Vérifiez que HTTP **et** HTTPS sont autorisés (étape 3.6). |
| La page demande le code en boucle | Vérifiez le code dans le journal système (16 chiffres, sans espace). |
| Le tableau de bord affiche « reconnexion… » | Normal pendant un redémarrage. Il se reconnecte tout seul. |
| E-mail d'alerte de budget | Ouvrez **Facturation** → **Factures** pour voir ce qui coûte, et arrêtez l'instance si besoin. |

---

## Pour les curieux : ce qui tourne sur le serveur

- `installer.sh` installe Docker, télécharge le dossier `source/` de ce dépôt, crée le code d'accès et une clé maîtresse dans `/opt/clipia-config/.env` (fichier secret, jamais sur GitHub), puis lance `docker-compose.aws.yml`.
- Deux conteneurs : **clipia** (le serveur Node.js, non exposé directement) et **caddy** (HTTPS automatique avec Let's Encrypt, adresse gratuite `sslip.io`).
- Les données de Clipia (conversations, médias, coffre) sont dans `/opt/clipia-donnees` et survivent aux redémarrages.
- Ollama (IA locale) n'est **pas** installé : 2 Go de mémoire ne suffisent pas. Clipia utilise les moteurs en ligne dont vous donnez la clé.

---

## Les agents : un écran et une machine chacun

- `https://…sslip.io/agents` : touchez un agent pour ouvrir **son écran** (`/agents/<agent>`). Trois onglets : **Travail en direct** (chaque étape), **Discussion** (vos messages deviennent des instructions lues à sa prochaine étape ; au repos, il vous répond), **Fichiers** (trombone : tout type, 200 Mo au plus).
- **WhatsApp** : enregistrez votre numéro en haut de `/agents`. Un agent peut alors vous écrire (outil `contacter_personne`), et vous lui répondez en commençant par `@agent`, par exemple `@developpeur ajoute un bouton`. Il faut que le connecteur WhatsApp de Clipia soit configuré (jeton, identifiant de numéro, secret d'application).
- **Une machine par agent** : `bac-developpeur`, `bac-autonome`, `bac-travaux` et `bac-agents` sont des conteneurs séparés, sans accès à internet, sans clé, en utilisateur non root, chacun avec son propre disque (`/opt/clipia-donnees/projets` pour le développeur, `/opt/clipia-machines/<agent>` pour les autres). Avec 2 Go, le serveur `t4g.small` est juste : passez en `t4g.medium` (4 Go) si les agents travaillent souvent en même temps.

## Machines Linux des agents (écran en direct)

Chaque agent de l'équipe (Léo, Filou, Hulotte, Mimi, Bricole, Pixel, Turbo, Plume, Caramel, Pompon, Zen) et Clipia
a sa propre machine Linux : un bureau virtuel avec un navigateur qu'il pilote, LibreOffice, Inkscape, GIMP, Blender,
FreeCAD, LibreCAD, Sweet Home 3D, Kdenlive, Shotcut et ffmpeg. Il peut installer d'autres logiciels libres
(paquets Debian) quand tu le lui demandes, ou te le proposer.

Ce que tu vois : dans l'appli, liste des agents → bouton 🖥 → l'écran de sa machine en direct et la liste de ce qu'il fait.

### Mise en route (une seule fois)
1. Les machines demandent de la mémoire : compte environ 2 Go par machine allumée. Pour 4 à 6 machines en même temps,
   il faut un serveur d'au moins 16 Go (ex. t3.xlarge). Les machines éteintes ne coûtent rien de plus.
2. Sur le serveur, ajoute la ligne `CLIPIA_POSTES=1` dans `/opt/clipia-config/.env`, puis relance l'installateur :
   `sudo bash /usr/local/bin/clipia-installer.sh`. La première construction prend 15 à 30 minutes.
3. L'adresse et les jetons à coller dans l'appli sont écrits dans `/opt/clipia-postes/jetons.txt` (lisible seulement
   par l'administrateur du serveur) : `sudo cat /opt/clipia-postes/jetons.txt`. Ne les envoie jamais par chat.
4. Dans l'appli : Agents → 🖥 → réglages, colle l'adresse `https://<ton-domaine>/postes/{agent}` et les jetons.

### Sécurité
- Chaque machine est un conteneur à part, sur un réseau qui a accès à internet mais pas aux données de Clipia.
- L'agent y travaille en utilisateur normal. Son seul droit administrateur : installer des paquets Debian par leur nom.
- L'écran en direct et les actions demandent le jeton propre à chaque machine, et passent par HTTPS.
- Les agents utilisent des comptes et des offres gratuites normales. Ils ne créent pas de comptes à répétition pour
  contourner un paiement.

---

## Mettre à jour un serveur déjà installé (sans terminal)

Pour un serveur créé avant le changement de dépôt GitHub : il suit encore l'ancien dépôt. Une seule fois :

1. EC2 → **Instances** → cochez `clipia` → **État de l'instance** → **Arrêter**. Attendez « Arrêté ».
2. **Actions** → **Paramètres de l'instance** → **Modifier les données utilisateur**. Effacez tout et collez :

   ```
   Content-Type: multipart/mixed; boundary="//"
   MIME-Version: 1.0

   --//
   Content-Type: text/cloud-config; charset="us-ascii"

   cloud_final_modules:
   - [scripts-user, always]

   --//
   Content-Type: text/x-shellscript; charset="us-ascii"

   #!/bin/bash
   while pgrep -f clipia-installer.sh >/dev/null; do sleep 5; done
   curl -fsSL https://raw.githubusercontent.com/designexpert08-svg/Clipia/main/source/deploiement/aws/installer.sh -o /usr/local/bin/clipia-installer.sh
   bash /usr/local/bin/clipia-installer.sh
   --//--
   ```

3. **Enregistrer**, puis **État de l'instance** → **Démarrer**.
4. Après 5 à 10 minutes, **Actions** → **Surveiller et dépanner** → **Obtenir le journal système** : les lignes `[clipia]` donnent
   la nouvelle adresse (l'IP change après un arrêt). Le code d'accès, les clés et les données ne changent pas.

Ensuite, le serveur se met à jour tout seul depuis ce dépôt à chaque démarrage.
