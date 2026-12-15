# Sprint 1 — cœur local jouable — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un scénario « Aéroport » jouable de bout en bout sur iPhone, hors-ligne, avec audio MP3, répétition espacée, XP et thème HoloHQ (issues #2 à #7).

**Architecture:** SPA Svelte 5 sans backend. Contenu en JSON statique, état et cartes FSRS dans IndexedDB (Dexie), logique pure (XP, notation, FSRS) dans `src/lib/` testée par Vitest, écrans dans `src/screens/`. Service worker Workbox pour le hors-ligne.

**Tech Stack:** Vite, Svelte 5, TypeScript, vite-plugin-pwa, Dexie, ts-fsrs, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-app-langues-design.md`

## Global Constraints
- Fond `#020509`, halo `#0c3247`, cyan `#4fd8ff`, ambre `#ffb547`, vert `#4ade80`, texte `#cfefff` ; polices Rajdhani (UI) et JetBrains Mono ; panneaux biseautés 14 px ; respecter `prefers-reduced-motion`.
- Interface en français, langue apprise : anglais ; contenu séparé du code (JSON), langue paramétrable.
- Texte ≥ 18 px, cibles ≥ 48 px, contraste AA.
- Pas de pub, pas de vies, pas de série qui retombe à zéro, pas de notification.
- Notation (spec) : « Je ne sais pas » ou Indice utilisé = *Again* ; Répéter = *Hard* ; réussi sans aide = *Good* ; « facile » = *Easy*. Phrase acquise = stabilité FSRS ≥ 7 jours.
- iOS : MP3 pré-générés, `speechSynthesis` en secours, audio déverrouillé par un premier tap, `navigator.storage.persist()`, export/import JSON de la progression.
- Données uniquement sur l'appareil, aucun compte.

## Review Focus
- Premier lancement hors-ligne sans cache : l'app doit afficher un message clair, pas un écran blanc.
- Stockage purgé / IndexedDB vide : l'app repart à zéro sans planter et propose l'import JSON.
- Fichier d'import JSON invalide ou d'une autre version : refusé avec message, progression existante intacte.
- Audio manquant ou refusé par iOS avant le premier tap : bascule sur `speechSynthesis`, puis silence sans erreur.
- Scénario JSON malformé (variante manquante) : rejeté au chargement par le validateur, pas à mi-session.

---

### Task 1: Scaffolding PWA + thème HoloHQ (#2, #3)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/App.svelte`, `src/theme.css`, `public/icons/` (192, 512, maskable), `src/theme.test.ts`
- Modify: `.gitignore` (node_modules, dist)

**Interfaces:**
- Produces: composant `<Panel title?: string>` (`src/components/Panel.svelte`, slot par défaut) ; classes CSS `.btn`, `.btn-primary`, `.label`, `.hud-title` ; variables CSS `--c`, `--c2`, `--ok`, `--bg`, `--text`.

- [ ] **Step 1:** Initialiser Vite + Svelte 5 + TS (`npm create vite@latest . -- --template svelte-ts`), ajouter `vite-plugin-pwa`, `dexie`, `ts-fsrs`, `vitest`, `jsdom`. Scripts : `dev`, `build`, `check` (`svelte-check`), `lint`, `test` (`vitest run`).
- [ ] **Step 2: Failing test** `src/theme.test.ts` : lit `src/theme.css` et vérifie qu'il contient `--bg: #020509`, `--c: #4fd8ff`, `--c2: #ffb547`, `prefers-reduced-motion`. Run `npm test` → FAIL.
- [ ] **Step 3:** Écrire `src/theme.css` (tokens, grille de points, `.btn`, `.label::before { content: '◢ ' }`, balayage animé désactivé sous reduced-motion) et `Panel.svelte` (clip-path biseauté 14 px). Polices via `@fontsource/rajdhani` et `@fontsource/jetbrains-mono` (pas de CDN : hors-ligne).
- [ ] **Step 4:** Configurer `vite-plugin-pwa` : manifest (nom, `display: standalone`, `theme_color: #020509`, icônes), `registerType: 'autoUpdate'`, precache du shell. `App.svelte` affiche un `Panel` « HOLO · VOYAGE ». `npm test` → PASS ; `npm run build` produit `dist/sw.js` et `manifest.webmanifest`.
- [ ] **Step 5: Commit** `feat: scaffolding Svelte PWA + thème HoloHQ`.

### Task 2: Format des scénarios + validateur + « Aéroport » (#4)

**Files:**
- Create: `src/content/types.ts`, `src/content/validate.ts`, `src/content/airport.json`, `src/content/index.ts`, `src/content/validate.test.ts`

**Interfaces:**
- Produces: `type Level = 'A0'|'A1'|'A2'` ; `type Phrase = { id: string; en: string; fr: string; audio: string; hint: string; vocab: string[] }` ; `type Scenario = { id: string; title: string; lang: 'en'; variants: Record<Level, Phrase[]> }` ; `validateScenario(data: unknown): Scenario` (lève `Error` avec message précis) ; `listScenarios(): Scenario[]`.

- [ ] **Step 1: Failing tests** (`validate.test.ts`) : `validateScenario(airport)` retourne un scénario avec 3 variantes non vides ; variante A1 manquante → `throws /variants.A1/` ; phrase sans `audio` → `throws /audio/` ; ids de phrases uniques dans un scénario.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implémenter `validateScenario` en TS pur (pas de dépendance) ; `index.ts` charge et valide tous les JSON au démarrage (import glob).
- [ ] **Step 4:** Écrire `airport.json` : 10 phrases par variante, dont « Good morning! Passport, please. », « Window or aisle? », « I'd like a window seat. » avec traductions FR et noms d'audio `airport-001.mp3`….
- [ ] **Step 5:** Tests PASS. **Commit** `feat: format des scénarios + scénario Aéroport`.

### Task 3: Audio MP3 hors-ligne (#5)

**Files:**
- Create: `scripts/gen-audio.mjs`, `src/lib/audio.ts`, `src/lib/audio.test.ts`, `public/audio/` (MP3 générés)
- Modify: `vite.config.ts` (runtimeCaching `/audio/*` en `CacheFirst`, 200 entrées)

**Interfaces:**
- Produces: `playPhrase(phrase: Phrase, opts?: { rate?: number }): Promise<'mp3'|'tts'|'none'>` ; `unlockAudio(): void` (à appeler au premier tap).
- Consumes: `Phrase` (Task 2).

- [ ] **Step 1: Failing tests** (`audio.test.ts`, `Audio` et `speechSynthesis` mockés) : MP3 lisible → `'mp3'` ; échec de lecture → bascule `'tts'` avec `lang = 'en-US'` ; ni l'un ni l'autre → `'none'` sans exception ; `rate` appliqué (`playbackRate` / `utterance.rate`).
- [ ] **Step 2:** Run → FAIL ; **Step 3:** implémenter `audio.ts`.
- [ ] **Step 4:** `gen-audio.mjs` : lit les scénarios, génère les MP3 manquants dans `public/audio/` via un service TTS **choisi par l'utilisateur** (demander avant tout appel payant ; option par défaut : voix locale gratuite si disponible), ignore ceux déjà présents.
- [ ] **Step 5:** Tests PASS, `npm run build` OK. **Commit** `feat: lecture audio MP3 avec secours TTS`.

### Task 4: Répétition espacée FSRS + base locale (#7)

**Files:**
- Create: `src/lib/db.ts`, `src/lib/srs.ts`, `src/lib/rating.ts`, `src/lib/export.ts`, `src/lib/srs.test.ts`, `src/lib/rating.test.ts`, `src/lib/export.test.ts`

**Interfaces:**
- Produces: `type Rating = 'again'|'hard'|'good'|'easy'` ; `ratePhrase(o: { usedHint: boolean; unknown: boolean; repeated: boolean; easy: boolean }): Rating` ; `reviewCard(phraseId: string, rating: Rating, now?: Date): Promise<void>` ; `dueCards(now?: Date): Promise<string[]>` ; `isAcquired(phraseId: string): Promise<boolean>` (stabilité ≥ 7 j) ; `exportProgress(): Promise<string>` ; `importProgress(json: string): Promise<void>` (lève `Error` si version ≠ 1 ou JSON invalide).
- Consumes: `Phrase.id` (Task 2).

- [ ] **Step 1: Failing tests** (fake-indexeddb) : `ratePhrase` selon les règles du spec (unknown ou hint → again ; repeated → hard ; easy → easy ; sinon good) ; une carte *again* est due le jour même, *good* répétée repousse l'échéance ; `isAcquired` faux après 1 révision, vrai quand la stabilité ≥ 7 ; export puis import dans une base vide restitue les mêmes cartes ; import d'un JSON invalide ou `version: 2` → throws et la base existante reste intacte.
- [ ] **Step 2:** Run → FAIL ; **Step 3:** implémenter (`ts-fsrs` côté client, tables Dexie `cards`, `xp`, `settings`) ; appeler `navigator.storage.persist()` au démarrage.
- [ ] **Step 4:** Tests PASS. **Commit** `feat: FSRS, base locale, export/import`.

### Task 5: Session guidée + XP + écrans (#6)

**Files:**
- Create: `src/lib/session.ts`, `src/lib/session.test.ts`, `src/screens/Home.svelte`, `src/screens/Session.svelte`, `src/screens/Review.svelte`, `src/screens/Settings.svelte`
- Modify: `src/App.svelte` (navigation simple par état)

**Interfaces:**
- Produces: `type StepState = { phrase: Phrase; mode: 'give'|'hint'|'free'; used: { hint: boolean; unknown: boolean; repeated: boolean } }` ; `scoreStep(used, easy: boolean): { rating: Rating; xp: number }` (sans aide : 20 XP ; indice : 10 ; « je ne sais pas » : 0) ; `comboAfter(prev: number, rating: Rating): number` (+1 sur good/easy, remis à 0 sinon) ; `startSession(scenario: Scenario, level: Level): StepState[]`.
- Consumes: `playPhrase`, `ratePhrase`, `reviewCard`, `listScenarios`.

- [ ] **Step 1: Failing tests** (`session.test.ts`) : `scoreStep` renvoie les XP ci-dessus ; `comboAfter` monte et retombe selon la règle ; `startSession(airport,'A0')` donne le mode `give` pour chaque phrase, `'A2'` le mode `free` ; une session = 10 étapes.
- [ ] **Step 2:** Run → FAIL ; **Step 3:** implémenter `session.ts` (pur).
- [ ] **Step 4:** Écrans : Home (une action « Reprendre : Aéroport · 5 min », bilan « N phrases que tu sais dire seul », lien « N mots à revoir ») ; Session (écoute → répétition → aides Répéter / Indice / Je ne sais pas, sous-titres EN+FR, combo, XP) ; Review (cartes dues) ; Settings (export/import JSON, vitesse de voix, niveau manuel). Écran de premier lancement : message clair si hors-ligne sans cache.
- [ ] **Step 5:** `npm run check`, `npm test`, `npm run build` verts ; vérifier la maquette `holo.html` pour l'aspect. **Commit** `feat: session guidée, XP, révision, réglages`.

### Task 6: Déploiement et vérification iPhone

**Files:**
- Create: `.github/workflows/deploy.yml` (ou config Cloudflare Pages), `docs/iphone-checklist.md`

- [ ] **Step 1:** Déployer `dist/` sur Cloudflare Pages (HTTPS requis pour la PWA et le service worker) — demander l'accord de l'utilisateur avant de créer le projet Cloudflare.
- [ ] **Step 2:** Check-list sur l'iPhone réel : ajouter à l'écran d'accueil, premier tap déverrouille l'audio, mode avion (scénario rejouable), `storage.persist`, export JSON.
- [ ] **Step 3: Commit** `docs: check-list iPhone` ; mettre à jour les issues #2 à #7 (fermer seulement avec accord).
