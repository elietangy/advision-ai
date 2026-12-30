# AdVision AI — Studio SaaS Photo → Publicité Vidéo TikTok, Reels & Shorts

Application SaaS complète permettant aux commerçants, entrepreneurs et créateurs de **coller (`Ctrl+V`), photographier ou importer la photo d’un produit** afin d’obtenir :

- Une **analyse produit honnête** (séparation stricte entre *caractéristiques visibles* et *hypothèses à vérifier*).
- Un **script publicitaire professionnel (Mode A)** prêt à copier/éditer/télécharger (accroche 0–3s, découpage scène par scène, voix off, texte écran, caméra, légende TikTok, hashtags, prompts visuels IA).
- Une **vidéo MP4 verticale 1080×1920 (Mode B)** générée localement avec **FFmpeg** (`ffmpeg-static`) incluant animation Ken Burns, bandeaux de marque, titre produit, badge prix, filigrane sur l’offre Gratuit et musique synthétisée libre de droits commerciaux — avec **adaptateur interchangeable** prêt pour Runway / Kling AI.

---

## Démarrage local rapide

```bash
cd advision-ai
npm install
node node_modules/ffmpeg-static/install.js   # si le binaire ffmpeg n'est pas déjà présent
cp .env.example .env.local
npm run dev
```

Ouvrez ensuite [http://localhost:3000](http://localhost:3000).

> **Note Windows PowerShell** : utilisez `npm.cmd` si l’exécution de scripts `.ps1` est désactivée sur votre poste.

---

## Tests et compilation

```bash
# Tests unitaires / cœur métier (crédits idempotents, auth, validation image, script)
npx tsx tests/core.test.ts

# Vérification de compilation Next.js
npm run build
```

---

## Architecture technique

- **Frontend** : Next.js (App Router), TypeScript, Tailwind CSS (palette sombre, accents violet & bleu électrique, responsive mobile avec accès caméra direct et `Ctrl+V` presse-papiers).
- **Backend** : API routes Next.js structurées et typées avec validation `zod`.
- **Base de données** :
  - Local : `node:sqlite` (zéro configuration externe, fichier `./data/advision.sqlite`).
  - Production : schéma PostgreSQL prêt dans [`db/schema.postgres.sql`](./db/schema.postgres.sql) (compatible Neon / Supabase / RDS).
- **Authentification** : mots de passe hachés via `scrypt` + sel aléatoire + `timingSafeEqual`, sessions en base avec cookie `HttpOnly` / `SameSite=Lax`.
- **Séparation des données** : chaque route API et fichier média vérifie strictement le propriétaire (`user_id`).
- **Système de crédits** : grand livre (`credit_ledger`) avec clé d’idempotence unique (anti-double débit) et remboursement automatique en cas d’échec de génération.
- **Rendu vidéo** : moteur local `ffmpeg-static` (H.264 `yuv420p`, `9:16`, `1:1` ou `16:9`) + adaptateur vidéo IA externe (`src/lib/ai/video-adapter.ts`).
- **Paiements** : Stripe Checkout & Webhooks (`src/app/api/billing/`), en mode test avant mise en ligne réelle.

---

## Services externes à configurer avant la mise en production

L’application fonctionne dès maintenant en local avec un **Mode Démo** honnête pour l’analyse/script et un **vrai moteur MP4 local FFmpeg** pour la vidéo. Pour activer toutes les fonctions commerciales en production, configurez dans `.env.local` (ou dans votre hébergeur Vercel/Koyeb/Railway) :

1. **Base de données PostgreSQL** (`DATABASE_URL`) — ex. Neon ou Supabase, et exécutez `db/schema.postgres.sql`.
2. **IA Multimodale (Analyse photo & Scripts réels)** :
   - `GEMINI_API_KEY` (Google Gemini Vision) **ou** `OPENAI_API_KEY`.
3. **Génération vidéo IA photoréaliste (optionnel, en plus de FFmpeg)** :
   - `VIDEO_AI_PROVIDER=runway` + `RUNWAY_API_KEY`, **ou** `VIDEO_AI_PROVIDER=kling` + `KLING_API_KEY` + `KLING_API_SECRET`.
4. **Synthèse vocale (TTS - optionnel)** :
   - `TTS_PROVIDER=elevenlabs` + `ELEVENLABS_API_KEY` (et IDs de voix FR/EN).
5. **Stockage objet compatible S3** (Cloudflare R2, AWS S3, MinIO) :
   - `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
6. **Stripe (mode test puis mode live après validation)** :
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_BUSINESS_MONTHLY`.
7. **Textes juridiques** : personnaliser `/legal/cgu` et `/legal/confidentialite` avec votre raison sociale et informations RGPD.

> ⚠️ **Important** : l’application ne simule jamais un paiement Stripe réussi ni une génération vidéo IA payante lorsqu’une clé API est absente.
