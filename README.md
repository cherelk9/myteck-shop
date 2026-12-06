# Myteck Shop

Boutique e-commerce indépendante. Ce dépôt ne partage aucune configuration applicative avec MyTeck Docs, MyTeck Play, NovaShop ou WhatsApp Assistant.

## Stack initiale

- Next.js + TypeScript
- Cloudflare Workers via OpenNext
- GitHub Actions pour les contrôles et le déploiement
- Supabase isolé prévu pour Auth/Postgres/Storage (à provisionner dans un espace gratuit distinct)

## Qualité et déploiement

Les pull requests et les pushes sur `main` exécutent lint, vérification TypeScript et build Cloudflare. Le déploiement de production est conditionné à la présence des secrets GitHub `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.

## Variables

Copier `.env.example` dans un fichier local ignoré par Git. Les clés serveur ne doivent jamais être préfixées par `NEXT_PUBLIC_`. Aucun secret ne doit être commité.

## État

Socle initial uniquement : la boutique, les comptes, le catalogue, les commandes et l'administration restent à construire et tester avant mise en production.
