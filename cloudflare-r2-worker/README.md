# Cloudflare R2 Worker pour Code Pénal d'Elyndra

Ce Worker sert d'intermédiaire gratuit entre l'application web et ton bucket **Cloudflare R2** (10 Go gratuits + bande passante illimitée gratuite).

Les anciens documents déjà enregistrés sur Supabase Storage continuent de fonctionner automatiquement ; tous les nouveaux fichiers seront envoyés sur R2 dès que `VITE_R2_WORKER_URL` est défini.

## Mise en place (2 minutes)

1. **Créer le bucket R2** dans le dashboard Cloudflare → *R2 Object Storage* → *Create bucket* → nom : `elyndra`.
2. **Déployer le Worker** (au choix) :
   - **Via terminal** :
     ```bash
     cd cloudflare-r2-worker
     npx wrangler login
     npx wrangler deploy
     ```
   - **Ou via le Dashboard Cloudflare** : *Workers & Pages* → *Create Worker* → colle le contenu de `worker.js` → *Deploy*, puis dans *Settings → Bindings*, ajoute un binding **R2 Bucket** nommé `ELYNDRA_BUCKET` pointant vers `elyndra`.
3. **(Optionnel, recommandé)** Ajoute une variable/secret `UPLOAD_TOKEN` sur le Worker (une chaîne aléatoire de ton choix) pour protéger les uploads/suppressions.
4. **Configurer le frontend** : ajoute dans `.env` (et dans les variables d'environnement de ton hébergeur si déployé en ligne) :
   ```env
   VITE_R2_WORKER_URL=https://elyndra-r2-storage.<ton-sous-domaine>.workers.dev
   VITE_R2_TOKEN=<ton-token-si-defini>
   ```
   *(Optionnel : si tu actives un domaine public R2 `r2.dev`, tu peux aussi définir `VITE_R2_PUBLIC_URL=https://pub-xxx.r2.dev` pour servir les fichiers sans même consommer de requêtes Worker en lecture.)*
