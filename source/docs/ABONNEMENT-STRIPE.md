# Vendre Clipia par abonnement (Stripe)

Deux formules, payées par carte bancaire sur la page sécurisée de Stripe :

| Formule | Prix | Carte demandée |
|---|---|---|
| **Essai gratuit** | 0 € pendant 7 jours, puis 9,90 € par mois | oui, dès le début (rien n'est débité avant le 8ᵉ jour) |
| **Abonnement direct** | 5,90 € par mois dès aujourd'hui | oui |

Les deux sont sans engagement : l'abonné change de carte, télécharge ses factures ou résilie dans
**Réglages → Mon abonnement** (portail client Stripe).

Les formules sont la dernière page de la présentation d'accueil. Sans abonnement actif, l'appli
affiche l'écran des formules et ne va pas plus loin. Ton propre téléphone, relié à ton serveur
(Réglages → Mon PC), n'est jamais bloqué.

## 1. Essayer tout de suite, sans compte Stripe

Dans `/opt/clipia-config/.env` sur le serveur AWS :

```
VENTE_SIMULATION=1
```

Redémarre Clipia. Les paiements sont simulés (aucun débit), tout le reste fonctionne.

## 2. Mode test Stripe (fausses cartes)

1. Crée un compte sur https://dashboard.stripe.com/register (gratuit).
2. Laisse le bouton **Mode test** activé. Dans **Développeurs → Clés API**, copie la **clé secrète** `sk_test_…`.
3. Dans **Développeurs → Webhooks**, ajoute un point de terminaison :
   - adresse : `https://TON-DOMAINE/api/webhooks/stripe`
   - événements : `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
   - copie le **secret de signature** `whsec_…`
4. Dans **Paramètres → Facturation → Portail client**, active le portail (résiliation et changement de carte).
5. Dans `.env` :

```
STRIPE_SECRET_KEY=sk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…
VENTE_SIMULATION=
```

Carte de test : `4242 4242 4242 4242`, date future quelconque, n'importe quel code.

Les prix (9,90 € et 5,90 €) sont créés automatiquement à chaque paiement. Pour les gérer dans
Stripe, crée deux tarifs mensuels et mets leurs identifiants dans `STRIPE_PRICE_ESSAI` et
`STRIPE_PRICE_DIRECT`.

## 3. Ouvrir les abonnements dans l'appli

Dans `app/js/abonnement.js`, renseigne l'adresse de ton serveur :

```js
const SERVEUR_VENTE='https://TON-DOMAINE';
```

Tant que cette ligne est vide, l'appli reste libre pour tout le monde. Pour essayer sans rien
publier, ouvre l'appli avec `?vente=https://TON-DOMAINE` à la fin de l'adresse.

## 4. Passer aux vrais paiements

Active ton compte Stripe (identité, IBAN pour recevoir l'argent), puis remplace `sk_test_…` par
`sk_live_…` et refais le webhook en mode réel (nouveau `whsec_…`).

## Ce que garde le serveur

`data/vente/abonnes.json` : e-mail, formule, état, dates, identifiants Stripe et l'empreinte des
jetons des téléphones (jamais le jeton lui-même, jamais la carte). Liste des abonnés pour le
propriétaire : `GET /api/telephone/vente/abonnes` (jeton d'appairage).

Un abonné qui change de téléphone touche **J'ai déjà un abonnement** : un code à 6 chiffres part
par la boîte Gmail du serveur (Réglages d'envoi).
