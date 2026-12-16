# app-pour-apprendre-des-langues

Projet démarré le 2026-12-15 — à compléter par /demarrage

## Pitch
PWA perso (iPhone) pour apprendre l'anglais, l'italien et l'espagnol en débutant, par situations de voyage, audio d'abord, comme un jeu (carte-orbite, XP, tampons de passeport, boss). Sans pub, sans vies ni série punitive. Le niveau (A0-A2) s'adapte à la compréhension. Design complet : `docs/superpowers/specs/2026-12-15-app-langues-design.md`.

## Stack
Vite + Svelte 5 + TypeScript, vite-plugin-pwa, Dexie (IndexedDB), `ts-fsrs` (répétition espacée), MP3 pré-générés (iOS). Hébergement : un Worker Cloudflare unique (`wrangler.jsonc`) = fichiers statiques + API `/api/*` + base D1 (comptes, synchro, amis, classement, quota IA). Compte facultatif : sans compte, tout reste local (Dexie) + export JSON. Détails : `docs/comptes-setup.md`, design `docs/superpowers/specs/2026-12-16-comptes-amis-design.md`.

## Commandes
`npm install` · `npm run dev` · `npm run build` · `npm test` (Vitest) · `npm run check` (svelte-check) · `npm run audio` (génère les MP3 manquants, besoin de `pip install edge-tts`). Aperçu du build : `npx vite preview`. Déploiement : `npm run build && npx wrangler@4 deploy` (config `wrangler.jsonc`, fichiers statiques de `dist/`) → https://holo-voyage.brainrots-duels.workers.dev. Ne pas lancer `wrangler pages project create` : il réécrit `vite.config.ts` et `package.json`.

## Arborescence
`src/screens/` (Home, Session, Chat, Review, Placement, Settings), `src/components/` (Panel, Orbit), `src/content/` (scénarios JSON : airport, restaurant, hotel, transport, urgence), `src/lib/` (srs, level, journey, audio, speech, ai, export, api, account, sync, social…), `public/audio/` (MP3), `worker/src/` (API : auth, sync, friends, ai, admin ; `migrations/` SQL D1 ; tests sur une D1 simulée `node:sqlite`), `scripts/` (audio, icônes), `docs/` (spec, plans, `iphone-checklist.md`, `comptes-setup.md`).

État : étapes 1-3 codées + comptes/synchro/amis/classement/admin (branche `feat/comptes`). Thèmes codés (6 x 3, `src/lib/themes.ts`, choix dans Réglages > Apparence, clé `theme` synchronisée). Reste : secrets Cloudflare (`docs/comptes-setup.md`), tests sur iPhone réel ; chantier suivant : plus de langues (générateur de contenu).
Langues : 18 (en, it, es + de, pt-PT, nl, pl, sv, da, tr, ro, ru, el, ar, hi, ja, ko, zh), registre `src/langs.json` (nom, drapeau, voix edge-tts, `rom` = transcription obligatoire pour ru/el/ar/hi/ja/ko/zh, `rtl` = arabe, `chars` = ja/zh sans espaces). 20 scénarios par langue (5 A1 + 3 par niveau A2→C2). Brief d'écriture : `docs/brief-contenu-langue.md`, brief de relecture : `docs/brief-relecture-langue.md`. `npm run audio` génère en parallèle et refait les MP3 vides ; contenu des 15 nouvelles langues relu par IA seulement, pas par un natif.
Séance = « mission » en bulles (`src/lib/mission.ts`) : répliques alternées personnage (`other`, on choisit le sens) / joueur (`me`) ; `scenario.first` dit qui commence (défaut `other`). Design : `docs/superpowers/specs/2026-12-16-mission-recompenses-design.md` (lot 1 fait, lot 2 = récompenses à faire). Si le texte d'une phrase change, supprimer son MP3 avant `npm run audio` et renommer le cache audio dans `vite.config.ts`.
Niveaux : `Level` A0/A1/A2 = AIDE (Guidé/Indices/Libre, clé `level:<lang>`), `Cefr` A1→C2 = langue (clé `cefr:<lang>`) ; scénarios taggés `cefr` (nouveau format `phrases`), boss par niveau (`boss-it-b1`), placement adaptatif `src/lib/placement.ts`. Design : `docs/superpowers/specs/2026-12-16-niveaux-cecr-design.md`.

## Conventions
- API : erreurs `{error}` en français ; session = `Authorization: Bearer` (jeton 32 octets, seul son SHA-256 est stocké) ; la synchro ne perd jamais de données (dernier écrit gagne par élément, tampons en union, XP en journal d'événements).
- Jamais de secret, jeton, mot de passe ni code d'invitation dans le dépôt, un export ou une issue (`.dev.vars` est ignoré par git).
- Étapes : 1 cœur local hors-ligne, 2 conversation IA texte, 3 voix. Ne pas sauter d'étape.
- Contenu séparé du code (JSON) : 5 scénarios x 3 langues (ids `it-…`, `es-…` hors anglais). Le champ `en` d'une phrase = texte dans la langue apprise (nom historique). Niveau, placement, historique : une clé par langue (`level:it`…) ; XP et tampons communs. Ajouter une langue : `LANG_INFO` (types.ts), 5 JSON, `npm run audio`.
- Thèmes : tout passe par des variables CSS posées sur `<html>` (`applyTheme`) ; jamais de couleur en dur dans un composant ; contraste ≥ 4,5 vérifié par test. Thème par défaut = DA HoloHQ : fond `#020509`, cyan `#4fd8ff`, ambre `#ffb547`, vert `#4ade80` ; Rajdhani + JetBrains Mono ; panneaux biseautés ; respecter `prefers-reduced-motion`.
- Anti-objectifs : pas de pub, pas de vies, pas de série qui retombe à zéro, pas de notification culpabilisante.
- Agents de brainstorming dans `.claude/agents/` : ceo, avocat-du-diable, dev-front, dev-back, ux-ui, porte-parole.

## Règles de travail (économie de tokens)
- Poser une question courte plutôt qu'explorer le repo à l'aveugle. Lire des extraits ciblés, ne pas réécrire un fichier entier.
- Ne jamais lire les fichiers générés/énormes (`package-lock.json`, `dist/`, fichiers générés). Ne pas relire un fichier qu'on vient d'éditer. Paralléliser les appels indépendants. Filtrer les sorties de commandes (`| tail`, `--oneline`). Après 2 échecs, s'arrêter et demander.
- Briefs aux agents : courts et précis (fichiers et lignes déjà connus), pour qu'ils n'aient rien à redécouvrir.
- Choisir le modèle selon la tâche : petit et rapide pour le mécanique, plus puissant pour l'architecture ou les bugs complexes. Une tâche de 1-2 appels d'outils ou une simple question : la faire directement, sans déléguer.
- Réponses courtes et directes.
