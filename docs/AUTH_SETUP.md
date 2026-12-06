# Authentification Myteck Shop — configuration

Les flux Google et Apple sont intégrés au code, mais les fournisseurs doivent être enregistrés et leurs identifiants stockés comme secrets Cloudflare. Ne jamais mettre ces valeurs dans Git.

## Google Sign-In (gratuit)

1. Créer un client OAuth de type application Web dans Google Cloud Console.
2. Ajouter l’URL de redirection autorisée :
   `https://myteck-shop.cherel-ongouda.workers.dev/api/auth/google/callback`
3. Ajouter les secrets au Worker Cloudflare :
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`

Le flux vérifie la signature de l’ID token, l’audience, l’émetteur, l’expiration, le nonce et l’adresse e-mail vérifiée avant de créer ou relier le compte.

## Apple Sign-In

Le flux web est préparé. Il nécessite un compte Apple Developer actif, un App ID avec Sign in with Apple, un Service ID, un domaine et une URL de retour enregistrés. L’adhésion Apple Developer est payante ; cette option n’est donc pas compatible avec un déploiement strictement sans frais tant que le compte n’existe pas.

Secrets requis :
- `APPLE_CLIENT_ID` (Service ID)
- `APPLE_TEAM_ID`
- `APPLE_KEY_ID`
- `APPLE_PRIVATE_KEY` (contenu PEM de la clé .p8)

URL de retour à enregistrer :
`https://myteck-shop.cherel-ongouda.workers.dev/api/auth/apple/callback`

## Réinitialisation du mot de passe

Le flux utilise Resend pour envoyer un lien à usage unique valable 30 minutes. Le quota gratuit Resend suffit pour un petit lancement, sous réserve de ses conditions d’envoi et de vérification du domaine expéditeur.

Secrets requis :
- `RESEND_API_KEY`
- `EMAIL_FROM` (adresse expéditrice autorisée/vérifiée dans Resend)

La migration `0005_auth_providers_and_password_reset.sql` doit être appliquée à D1 avant activation. Les mots de passe sont recalculés avec PBKDF2 ; les sessions existantes sont révoquées après réinitialisation.

## Sécurité

- Les secrets restent dans les variables/secrets du Worker, jamais dans le dépôt.
- Les jetons de réinitialisation sont stockés sous forme de hash, expirent après 30 minutes et ne peuvent être utilisés qu’une fois.
- Les comptes Google/Apple sont liés à une adresse e-mail vérifiée.


## Activation
Les écrans de connexion affichent les fournisseurs ; les flux sont activés dès que leurs secrets sont présents dans l’environnement du Worker et que la migration D1 est appliquée. Les parcours de récupération affichent un message explicite si l’expéditeur e-mail n’est pas encore configuré.
