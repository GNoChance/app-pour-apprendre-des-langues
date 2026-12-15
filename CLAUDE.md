# app-pour-apprendre-des-langues

Projet démarré le 2026-12-15 — à compléter par /demarrage

## Pitch
PWA perso (iPhone) pour apprendre l'anglais, l'italien et l'espagnol en débutant, par situations de voyage, audio d'abord, comme un jeu (carte-orbite, XP, tampons de passeport, boss). Sans pub, sans vies ni série punitive. Le niveau (A0-A2) s'adapte à la compréhension. Design complet : `docs/superpowers/specs/2026-12-15-app-langues-design.md`.

## Stack
Vite + Svelte 5 + TypeScript, vite-plugin-pwa, Dexie (IndexedDB), `ts-fsrs` (répétition espacée), MP3 pré-générés (iOS). Hébergement Cloudflare (Worker avec assets statiques) ; proxy IA en Cloudflare Worker à l'étape 2. Pas de compte, données sur l'appareil + export JSON.

## Commandes
`npm install` · `npm run dev` · `npm run build` · `npm test` (Vitest) · `npm run check` (svelte-check) · `npm run audio` (génère les MP3 manquants, besoin de `pip install edge-tts`). Aperçu du build : `npx vite preview`. Déploiement : `npm run build && npx wrangler@4 deploy` (config `wrangler.jsonc`, fichiers statiques de `dist/`) → https://holo-voyage.brainrots-duels.workers.dev. Ne pas lancer `wrangler pages project create` : il réécrit `vite.config.ts` et `package.json`.

## Arborescence
`src/screens/` (Home, Session, Chat, Review, Placement, Settings), `src/components/` (Panel, Orbit), `src/content/` (scénarios JSON : airport, restaurant, hotel, transport, urgence), `src/lib/` (srs, level, journey, audio, speech, ai, export…), `public/audio/` (MP3), `worker/` (proxy IA Cloudflare, testé en simulation), `scripts/` (audio, icônes), `docs/` (spec, plans, `iphone-checklist.md`, `ia-setup.md`).

État : étapes 1-3 codées (local, IA texte, voix). App déployée. Reste : Worker IA (clé API + jeton, `docs/ia-setup.md`), puis tests sur iPhone réel.

## Conventions
- Étapes : 1 cœur local hors-ligne, 2 conversation IA texte, 3 voix. Ne pas sauter d'étape.
- Contenu séparé du code (JSON) : 5 scénarios x 3 langues (ids `it-…`, `es-…` hors anglais). Le champ `en` d'une phrase = texte dans la langue apprise (nom historique). Niveau, placement, historique : une clé par langue (`level:it`…) ; XP et tampons communs. Ajouter une langue : `LANG_INFO` (types.ts), 5 JSON, `npm run audio`.
- DA HoloHQ : fond `#020509`, cyan `#4fd8ff`, ambre `#ffb547`, vert `#4ade80` ; Rajdhani + JetBrains Mono ; panneaux biseautés ; respecter `prefers-reduced-motion`.
- Anti-objectifs : pas de pub, pas de vies, pas de série qui retombe à zéro, pas de notification culpabilisante.
- Agents de brainstorming dans `.claude/agents/` : ceo, avocat-du-diable, dev-front, dev-back, ux-ui, porte-parole.

## Règles de travail (économie de tokens)
- Poser une question courte plutôt qu'explorer le repo à l'aveugle. Lire des extraits ciblés, ne pas réécrire un fichier entier.
- Ne jamais lire les fichiers générés/énormes (`package-lock.json`, `dist/`, fichiers générés). Ne pas relire un fichier qu'on vient d'éditer. Paralléliser les appels indépendants. Filtrer les sorties de commandes (`| tail`, `--oneline`). Après 2 échecs, s'arrêter et demander.
- Briefs aux agents : courts et précis (fichiers et lignes déjà connus), pour qu'ils n'aient rien à redécouvrir.
- Choisir le modèle selon la tâche : petit et rapide pour le mécanique, plus puissant pour l'architecture ou les bugs complexes. Une tâche de 1-2 appels d'outils ou une simple question : la faire directement, sans déléguer.
- Réponses courtes et directes.
