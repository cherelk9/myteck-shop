# Myteck Shop

Boutique e-commerce indépendante. Ce dépôt ne partage aucune configuration applicative avec MyTeck Docs, MyTeck Play, NovaShop ou WhatsApp Assistant.

## Stack

- Next.js + TypeScript
- Cloudflare Workers via OpenNext
- Cloudflare D1 (base dédiée `myteck-shop-db`, juridiction UE)
- Cloudflare Workers KV (namespace dédié `myteck-shop-assets`) pour les petits fichiers et médias
- GitHub Actions pour les contrôles et le déploiement

## Données et stockage

Le schéma initial se trouve dans `migrations/0001_initial.sql`. Il prépare les tables pour les comptes, sessions, adresses, catégories, produits, variantes, images, paniers, commandes, mouvements de stock, coupons, paramètres et journal d'audit.

La base D1 de production a été créée et le schéma initial a été appliqué. Le namespace KV dédié aux médias a été créé et relié au Worker sous le binding `ASSETS_KV`. Il utilise le quota Workers Free : 1 Go stocké, 100 000 lectures/jour et 1 000 écritures/jour. Le plafond par valeur est de 25 Mio. Ce stockage n'est pas un équivalent complet de R2 : il convient au démarrage et aux petits médias, avec des limites strictes. Aucun service R2 n'est requis.

Les fonctionnalités applicatives qui utilisent ces ressources doivent encore être implémentées et testées.

## Qualité et déploiement

Les pull requests et les pushes sur `main` exécutent lint, vérification TypeScript et build Cloudflare. Le workflow applique les migrations D1 distantes avant le déploiement lorsque les secrets GitHub `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` sont configurés. Si ces secrets sont absents, le déploiement est volontairement ignoré.

## Variables et sécurité

Copier `.env.example` dans un fichier local ignoré par Git. Les clés serveur ne doivent jamais être préfixées par `NEXT_PUBLIC_`. Aucun secret ne doit être commité.

## État

D1 et son schéma initial sont créés. Le namespace Workers KV dédié est créé et son binding est configuré dans `wrangler.jsonc`. Le déploiement du Worker, les contrôles CI et les fonctionnalités e-commerce restent à finaliser et vérifier avant mise en production.