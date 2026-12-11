# Cloudflare Worker (R2 + D1) pour Code Pénal d'Elyndra

Ce Worker sert d'intermédiaire gratuit entre l'application web et :
- **Cloudflare R2 (`ELYNDRA_BUCKET`)** : stockage de fichiers PDF / images (10 Go gratuits + bande passante illimitée gratuite) ;
- **Cloudflare D1 (`ELYNDRA_DB`)** : base SQLite gratuite pour les **Post-it** (5 Go gratuits, 5 millions de lectures/jour, jamais mise en pause).

Les anciens documents sur Supabase Storage et les anciens post-it sur Supabase continuent de fonctionner automatiquement en fallback tant que les bindings ne sont pas activés.

## Mise en place (3 minutes)

1. **Créer le bucket R2** dans le dashboard Cloudflare → *R2 Object Storage* → *Create bucket* → nom : `elyndra`.
2. **Créer la base D1 pour les Post-it** :
   ```bash
   cd cloudflare-r2-worker
   npx wrangler login
   npx wrangler d1 create elyndra-notes
   ```
   Copie le `database_id` affiché, décommente le bloc `[[d1_databases]]` dans `wrangler.toml`, puis applique le schéma :
   ```bash
   npx wrangler d1 execute elyndra-notes --remote --file=schema.sql
   ```
3. **Déployer le Worker** :
   ```bash
   npx wrangler deploy
   ```
   *(Ou colle `worker.js` dans le Dashboard Cloudflare et ajoute les bindings `ELYNDRA_BUCKET` (R2) et `ELYNDRA_DB` (D1) dans Settings → Bindings.)*
4. **(Optionnel, recommandé)** Ajoute un secret `UPLOAD_TOKEN` sur le Worker pour protéger les écritures/suppressions.
5. **Configurer le frontend** (`.env` ou variables d'environnement de ton hébergeur) :
   ```env
   VITE_R2_WORKER_URL=https://elyndra-r2-storage.<ton-sous-domaine>.workers.dev
   VITE_R2_TOKEN=<ton-token-si-defini>
   ```
