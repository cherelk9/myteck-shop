# Myteck Shop

Boutique e-commerce indépendante. Ce dépôt ne partage aucune configuration applicative avec MyTeck Docs, MyTeck Play, NovaShop ou WhatsApp Assistant.

## Stack

- Next.js + TypeScript
- Cloudflare Workers via OpenNext
- Cloudflare D1 (base dédiée `myteck-shop-db`, juridiction UE)
- Cloudflare R2 prévu pour les images et fichiers (activation du service encore requise dans le tableau de bord Cloudflare)
- GitHub Actions pour les contrôles et le déploiement

## Données

Le schéma initial se trouve dans `migrations/0001_initial.sql`. Il prépare les tables pour les comptes, sessions, adresses, catégories, produits, variantes, images, paniers, commandes, mouvements de stock, coupons, paramètres et journal d'audit.

La base D1 de production a été créée et le schéma initial a été appliqué. Les fonctionnalités applicatives qui utilisent ces tables doivent encore être implémentées et testées.

## Qualité et déploiement

Les pull requests et les pushes sur `main` exécutent lint, vérification TypeScript et build Cloudflare. Le workflow applique les migrations D1 distantes avant le déploiement lorsque les secrets GitHub `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` sont configurés. Si ces secrets sont absents, le déploiement est volontairement ignoré.

## Variables et sécurité

Copier `.env.example` dans un fichier local ignoré par Git. Les clés serveur ne doivent jamais être préfixées par `NEXT_PUBLIC_`. Aucun secret ne doit être commité.

## État

Infrastructure D1 créée et schéma initial installé. Le stockage R2, les secrets GitHub, le déploiement du Worker et les fonctionnalités de la boutique restent à finaliser et vérifier avant mise en production.
