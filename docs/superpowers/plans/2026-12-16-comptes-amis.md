# Comptes, synchro, amis et classement — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter des comptes (pseudo + mot de passe), la synchro de la progression entre appareils, des amis avec fiches et classement, un quota IA par compte et un écran admin, sans casser l'usage hors ligne et sans compte.

**Architecture:** Le Worker `holo-voyage` (déjà déployé pour les fichiers statiques) reçoit `main: worker/src/index.ts` : `/api/*` → API sur base D1, le reste → fichiers statiques. Le proxy IA est fusionné sous `/api/ai` (session au lieu du jeton partagé). Côté client, Dexie reste la source de vérité ; un moteur de synchro détecte les changements locaux par comparaison à un instantané, envoie/reçoit, et fusionne sans jamais écraser.

**Tech Stack:** Cloudflare Worker + D1 (SQLite), WebCrypto (PBKDF2), TypeScript 6, Vitest 5, Svelte 5 (runes), Dexie 4. Aucune nouvelle dépendance.

**Spec:** `docs/superpowers/specs/2026-12-16-comptes-amis-design.md` (lire aussi la section « Précisions »).

## Global Constraints

- Branche `feat/comptes` ; **pousser après chaque tâche** (`git push -u origin feat/comptes`) ; trailer de commit `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- TDD strict (RED vu, puis GREEN) ; la suite complète reste verte (130 tests au départ) ; `npm run check` : 0 erreur ; `npm run build` OK.
- Aucune nouvelle dépendance npm ; pas de types `@cloudflare/workers-types` : le Worker n'utilise que les interfaces `Db`/`Env` définies en Tâche 1.
- Textes de l'interface en français ; nouveaux écrans : texte ≥ 16 px, DA HoloHQ (voir `src/theme.css`, `Panel.svelte`).
- Pseudo : 3–20 caractères `[a-z0-9_-]` (normalisé en minuscules pour l'unicité, trim ; refus de tout autre caractère). Mot de passe : ≥ 8 et ≤ 200 caractères.
- PBKDF2-SHA256, sel 16 octets, **100 000 itérations** (plafond Workers), paramètres stockés avec le hash. Session : jeton 32 octets aléatoires, seul son SHA-256 (hex) est stocké, 90 jours glissants, envoyé en `Authorization: Bearer`.
- Blocage de connexion : 5 échecs en 15 min par (pseudo normalisé, IP) ; même réponse « Pseudo ou mot de passe incorrect » pour pseudo inconnu et mauvais mot de passe.
- Quota IA : 10 messages/jour/compte par défaut (`users.ai_quota`, 0 = coupée), jour et semaine en **Europe/Paris** (semaine lundi→dimanche).
- Jamais de hash, sel, jeton, quota d'un autre ni conversation IA dans une réponse destinée à un autre utilisateur.
- Créer la base D1, poser des secrets, déployer : **uniquement à la Tâche 13, avec l'accord explicite de Kevin**. Ne pas lancer `wrangler pages project create`.

## Review Focus

1. Deux appareils hors ligne gagnent chacun de l'XP puis synchronisent dans n'importe quel ordre : le total est la somme ; rejouer le même envoi ne double rien (Tâche 4 + 9).
2. Envoi interrompu à mi-chemin puis rejoué : même état final (Tâche 4).
3. Pseudos pièges : `Kevin ` , `KEVIN`, `kevın` (i sans point), `ké`, `a b`, 2 et 21 caractères, doublon de casse (Tâche 3).
4. Fuite : ni `pw_hash`, `pw_salt`, `token_hash`, ni jeton dans aucune réponse JSON ; un compte désactivé ne peut plus rien faire avec une session existante (Tâche 3).
5. Visibilité : un ami masqué (`visible=0`) disparaît des fiches et classements des autres mais voit les siens ; un non-ami et un pseudo inconnu donnent la même réponse 404 ; retirer un ami coupe l'accès immédiatement (Tâche 5).

---

## Contrat d'API (partagé par les tâches 3 à 12)

Toutes les réponses sont du JSON ; les erreurs ont la forme `{ "error": "message en français" }`. Sauf `register`/`login`, toute route exige `Authorization: Bearer <jeton>` (sinon 401).

| Route | Corps → Réponse |
|---|---|
| `POST /api/register` | `{pseudo,password,invite}` → 201 `{token,user}` ; 403 code invalide ; 409 pseudo pris ; 400 invalide |
| `POST /api/login` | `{pseudo,password,device?}` → 200 `{token,user}` ; 401 ; 429 `{error,retryAfter}` ; 403 compte désactivé |
| `POST /api/logout` | → 204 (révoque la session courante) |
| `GET /api/me` | → `{user}` ; `user = {pseudo,avatar,visible,aiQuota,isAdmin}` |
| `PATCH /api/me` | `{avatar?,visible?}` → `{user}` (`avatar` ∈ 12 identifiants `a01`…`a12`) |
| `POST /api/password` | `{current,next}` → 204 ; révoque les sessions des autres appareils |
| `DELETE /api/me` | `{password}` → 204 ; efface toutes les données du compte |
| `POST /api/sync` | voir Tâche 4 |
| `GET /api/stats` | → `Profile` (forme ci-dessous) du compte courant |
| `GET /api/friends` | → `{friends:[{pseudo,avatar}], incoming:[{pseudo,avatar}], outgoing:[{pseudo}]}` |
| `POST /api/friends/request` | `{pseudo}` → 204 toujours (réponse neutre si inconnu/déjà ami/soi-même) |
| `POST /api/friends/accept` / `decline` | `{pseudo}` → 204 |
| `DELETE /api/friends/:pseudo` | → 204 |
| `GET /api/friends/:pseudo` | → `Profile` ; 404 si inconnu, non-ami ou masqué (même message) |
| `GET /api/leaderboard?scope=week\|total` | → `{rows:[{pseudo,avatar,xp,me}]}` triés par XP décroissant (toi + amis acceptés visibles) |
| `POST /api/ai` | corps de l'ancien proxy (+`lang`) → `{reply,corrections,missed,suggestions}` ; 429 `{error,remaining:0}` |
| `GET /api/admin/users` | → `{users:[{pseudo,aiQuota,disabled,createdAt,xpTotal}]}` (admin seulement, sinon 403) |
| `POST /api/admin/users/:pseudo/reset-password` | → `{temporary}` (mot de passe provisoire affiché une fois) |
| `PATCH /api/admin/users/:pseudo` | `{aiQuota?,disabled?}` → 204 |

`Profile = { pseudo, avatar, xpTotal, xpWeek, activeDaysWeek, langs: [{lang, level, stamps, acquired}] }` (langues avec de la progression seulement). `level` vient du `kv` `level` / `level:<lang>` (défaut `A0`) ; `stamps` = nombre d'ids du `kv` `stamps` appartenant à la langue (id sans préfixe de langue = `en`, sinon préfixe `<lang>-`, boss `boss`/`boss-<lang>`) ; `acquired` = cartes de la langue avec `stability ≥ 7`, `reps ≥ 2`, `state = 2` (langue d'une carte : même règle de préfixe ; `ai-<lang>-…` → `<lang>`).

---

## Structure des fichiers

Worker (`worker/src/`) : `db.ts` (interfaces `Db`/`Env`), `migrations.ts` + `../migrations/0001_init.sql`, `crypto.ts`, `time.ts`, `http.ts` (json, erreurs, lecture de corps bornée), `auth.ts` (routes compte + `authenticate`), `sync.ts`, `friends.ts` (amis, fiche, classement, stats), `ai.ts` (ex-`handler.ts`), `admin.ts`, `router.ts`, `index.ts`, `test-db.ts` (simulation D1 sur `node:sqlite`, **uniquement pour les tests**). Un fichier de test `*.test.ts` à côté de chacun.
Client (`src/lib/`) : `account.ts`, `api.ts`, `sync.ts` ; (`src/screens/`) : `Auth.svelte`, `Profile.svelte`, `Stats.svelte`, `Friends.svelte`, `Leaderboard.svelte`, `Admin.svelte` ; modifiés : `db.ts`, `progress.ts`, `ai.ts`, `App.svelte`, `Home.svelte`, `Settings.svelte`, `Chat.svelte`.
Supprimés : `worker/src/handler.ts`, `handler.test.ts`, `worker/wrangler.toml` (après portage, Tâche 6).

---

### Task 1: Socle du Worker (D1, migrations, routeur)

**Files:**
- Create: `worker/src/db.ts`, `worker/src/migrations.ts`, `worker/migrations/0001_init.sql`, `worker/src/test-db.ts`, `worker/src/http.ts`, `worker/src/router.ts`, `worker/src/router.test.ts`, `worker/src/test-db.test.ts`
- Modify: `worker/src/index.ts`

**Interfaces:**
- Produces:
  - `interface Db { prepare(sql: string): Stmt; batch(stmts: Stmt[]): Promise<unknown[]> }`, `interface Stmt { bind(...v: unknown[]): Stmt; run(): Promise<{ meta: { changes: number } }>; first<T = Record<string, unknown>>(): Promise<T | null>; all<T = Record<string, unknown>>(): Promise<{ results: T[] }> }` (sous-ensemble de D1).
  - `interface Env { DB: Db; ASSETS: { fetch(req: Request): Promise<Response> }; INVITE_CODE: string; ADMIN_PSEUDO: string; ANTHROPIC_API_KEY: string }`.
  - `test-db.ts` : `createTestDb(): Db` (SQLite en mémoire, migrations appliquées) ; `migrations.ts` : `MIGRATIONS: string[]` (contenu SQL, ordre).
  - `http.ts` : `json(status, data)`, `fail(status, error, extra?)`, `readJson(req, maxBytes=64_000): Promise<unknown>` (lève une erreur 400/413).
  - `router.ts` : `type Handler = (req: Request, env: Env, ctx: { url: URL; params: Record<string,string>; now: number }) => Promise<Response>` ; `route(req, env, now?)` : `/api/*` inconnu → 404 JSON, méthode non permise → 405, hors `/api/` → `env.ASSETS.fetch(req)`.
- Schéma `0001_init.sql` : exactement les tables du design (`users, sessions, login_attempts, friendships, cards, kv, xp_events, ai_usage`) avec clés primaires, `UNIQUE(pseudo_lc)`, `friendships(user_a < user_b)` via `CHECK`, index sur `sessions(user_id)`, `cards(user_id, server_at)`, `kv(user_id, server_at)`, `xp_events(user_id, at)` ; `cards` et `kv` ont une colonne `server_at INTEGER NOT NULL` (curseur de synchro).

- [ ] **Step 1: Write the failing tests** — `test-db.test.ts` : « applique les migrations et crée les 8 tables » (`sqlite_master`), « rejette un pseudo en double (casse ignorée) » (insert `Kevin` puis `kevin` → erreur), « refuse une amitié user_a >= user_b ». `router.test.ts` : « /api/inconnu → 404 JSON », « GET /api/register → 405 », « /index.html passe à ASSETS » (faux ASSETS qui renvoie `'asset'`), « un corps de 70 000 octets est refusé (413) ».
- [ ] **Step 2: Run** `npx vitest run worker/src` — Expected: FAIL (modules absents).
- [ ] **Step 3: Implement** les fichiers ci-dessus. `test-db.ts` enveloppe `DatabaseSync(':memory:')` de `node:sqlite` pour exposer l'interface `Db`. Si Vitest refuse l'import `node:sqlite`, utiliser `process.getBuiltinModule('node:sqlite')`. Routeur : table de routes `[méthode, motif, handler]` ; les tâches suivantes y ajoutent leurs routes via un tableau exporté par module (`authRoutes`, `syncRoutes`, …), assemblé dans `router.ts`. `index.ts` : `export default { fetch: (req, env) => route(req, env) }`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS, suite complète verte.
- [ ] **Step 5: Commit & push**

```bash
git checkout -b feat/comptes
git add worker && git commit -m "feat(worker): socle D1, migrations, routeur" && git push -u origin feat/comptes
```

---

### Task 2: Primitives de sécurité (mots de passe, jetons, temps)

**Files:**
- Create: `worker/src/crypto.ts`, `worker/src/crypto.test.ts`, `worker/src/time.ts`, `worker/src/time.test.ts`

**Interfaces:**
- Produces (`crypto.ts`) : `hashPassword(pw: string): Promise<{ hash: string; salt: string; iters: number }>` (hex), `verifyPassword(pw: string, rec: { hash: string; salt: string; iters: number }): Promise<boolean>`, `newToken(): string` (64 hex), `sha256Hex(s: string): Promise<string>`, `timingSafeEqual(a: string, b: string): boolean`, `tempPassword(): string` (12 caractères sans ambiguïté `0O1lI`).
- Produces (`time.ts`) : `parisDay(ms: number): string` (`YYYY-MM-DD` en Europe/Paris), `parisWeekStart(ms: number): number` (ms UTC du lundi 00:00 Paris de la semaine contenant `ms`).

- [ ] **Step 1: Write the failing tests** — `crypto.test.ts` : « un mot de passe vérifie puis un autre échoue », « deux hachages du même mot de passe diffèrent (sel) », « iters vaut 100000 », « newToken : 64 hex, deux appels différents », « timingSafeEqual égalité/longueurs différentes », « tempPassword : 12 caractères, jamais 0 O 1 l I (200 tirages) ». `time.test.ts` : `parisDay` pour `2026-10-24T22:30:00Z` = `2026-10-25` (été, UTC+2) et pour `2026-10-25T23:30:00Z` = `2026-10-26` (hiver, UTC+1) ; `parisWeekStart(2026-10-28T12:00Z)` = lundi `2026-10-26` 00:00 Paris (= `2026-10-25T23:00:00Z`) ; dimanche `2026-10-25T20:00Z` appartient à la semaine du lundi `2026-10-19`.
- [ ] **Step 2: Run** `npx vitest run worker/src/crypto worker/src/time` — Expected: FAIL.
- [ ] **Step 3: Implement** avec `crypto.subtle` (PBKDF2, SHA-256) ; `time.ts` avec `Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' })` (pas de bibliothèque).
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): hachage PBKDF2, jetons, semaine Europe/Paris"`.

---

### Task 3: Comptes (inscription, connexion, sessions, profil, suppression)

**Files:**
- Create: `worker/src/auth.ts`, `worker/src/auth.test.ts`
- Modify: `worker/src/router.ts` (ajoute `authRoutes`)

**Interfaces:**
- Consumes: `Db`, `Env`, `Handler`, `json/fail/readJson`, `hashPassword/verifyPassword/newToken/sha256Hex/timingSafeEqual`.
- Produces: `normalizePseudo(raw: unknown): string | null` ; `authenticate(req: Request, env: Env, now: number): Promise<AuthUser | null>` avec `AuthUser = { id: number; pseudo: string; avatar: string; visible: boolean; aiQuota: number; isAdmin: boolean; tokenHash: string }` (prolonge `expires_at` à 90 jours ; renvoie `null` si compte désactivé ou session expirée) ; `requireAuth(handler)` : décorateur qui répond 401 et passe `user` au handler ; `authRoutes` (routes `register, login, logout, me (GET/PATCH/DELETE), password` du contrat).

- [ ] **Step 1: Write the failing tests** (`createTestDb`, `Env` factice avec `INVITE_CODE='abc'`, `ADMIN_PSEUDO='kevin'`) :
  - inscription : « crée le compte et renvoie un jeton + user sans hash », « mauvais code d'invitation → 403 », « pseudo en double (`Kevin` après `kevin`) → 409 », « pseudos refusés → 400 : `Kevin ` n'est PAS refusé (trim+minuscule → `kevin`), mais `kevın`, `ké`, `a b`, `ab`, 21 caractères le sont », « mot de passe < 8 → 400 ».
  - connexion : « bon mot de passe → jeton », « pseudo inconnu et mauvais mot de passe donnent le même corps et le même statut 401 », « 5 échecs → 429 avec `retryAfter` puis le bon mot de passe est aussi refusé pendant la fenêtre ; après 15 min (now+16min) ça repasse », « compte désactivé → 403 ».
  - sessions : « sans jeton → 401 », « jeton valide → `GET /api/me` ; `isAdmin` vrai seulement pour `ADMIN_PSEUDO` », « jeton expiré (now + 91 j) → 401 », « utiliser une session la prolonge », « logout révoque seulement la session courante », « une session existante d'un compte désactivé → 401 ».
  - sécurité : « aucune réponse (register, login, me) ne contient `pw_hash`, `pw_salt`, `token_hash` ni le hachage du jeton » (JSON.stringify), « la base ne contient jamais le jeton en clair (seulement son sha256) ».
  - mot de passe : « bon `current` → 204 et les AUTRES sessions sont révoquées, la courante reste », « mauvais `current` → 403 ».
  - suppression : « `DELETE /api/me` avec le bon mot de passe efface users, sessions, cards, kv, xp_events, ai_usage et amitiés du compte (comptage 0) ; mauvais mot de passe → 403 et rien n'est effacé ».
  - `PATCH /api/me` : « avatar hors `a01…a12` → 400 », « `visible:false` enregistré ».
- [ ] **Step 2: Run** `npx vitest run worker/src/auth` — Expected: FAIL.
- [ ] **Step 3: Implement** `auth.ts`. Clé de blocage = `pseudo_lc + '|' + IP` (en-tête `cf-connecting-ip`, défaut `local`) ; purger les lignes de plus de 15 min à chaque tentative ; un succès n'efface pas les échecs d'autres IP. Les erreurs de lecture de corps remontent en 400/413. Ajouter `authRoutes` dans le routeur.
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): comptes, sessions, blocage anti force brute"`.

---

### Task 4: API de synchro

**Files:**
- Create: `worker/src/sync.ts`, `worker/src/sync.test.ts`
- Modify: `worker/src/router.ts`

**Interfaces:**
- Consumes: `requireAuth`, `Db`.
- Produces: route `POST /api/sync`. Requête : `{ cursor: number, cards: {id:string, data:unknown, updatedAt:number}[], kv: {key:string, value:unknown, updatedAt:number}[], xp: {id:string, at:number, amount:number, lang:string, weekly?:boolean}[] }` (`cursor` 0 au premier appel). Réponse : `{ cursor:number, cards:[{id,data,updatedAt}], kv:[{key,value,updatedAt}], xpTotal:number, xpWeek:number }` où `cards`/`kv` = lignes dont `server_at > cursor` **modifiées par un autre envoi** (le client ignore de toute façon ce qu'il connaît déjà), `cursor` = plus grand `server_at` renvoyé (ou l'ancien).
- Règles : carte/kv : l'envoi ne remplace la ligne que si `updatedAt` est strictement plus récent (sinon ignoré) ; `kv` clé `stamps` : **union** des tableaux (le résultat remplace la valeur) ; `xp_events` : `INSERT OR IGNORE` sur `id` ; `weekly:false` = compte dans `xpTotal` mais pas dans `xpWeek` ; `xpWeek` = somme des événements `weekly≠false` dont `at ≥ parisWeekStart(now)`. Limites : ≤ 500 cartes, ≤ 200 kv, ≤ 500 événements par appel, `amount` entier entre -1 000 et 100 000 (sinon 400) ; clés `kv` limitées à `^(level|history|placed)(:[a-z]{2,8})?$|^(lang|rate|stamps|langs|theme)$` (les autres sont ignorées), `data`/`value` ≤ 20 000 caractères JSON.

- [ ] **Step 1: Write the failing tests** : « un envoi puis un second appareil (cursor 0) récupère les cartes et kv », « carte plus ancienne n'écrase pas une plus récente », « mêmes `updatedAt` : le premier reste (stable) », « tampons : union de `['airport']` et `['it-airport']` → les deux », « **deux appareils** envoient chacun 100 XP (ids différents) → `xpTotal` 200 », « **rejouer** le même envoi → toujours 200 (Review Focus 1 et 2) », « envoi interrompu simulé : `xp` de 3 événements dont l'un déjà connu → 3 au total, pas 4 », « événement `weekly:false` compte au total, pas à la semaine », « événement de la semaine précédente (at = lundi - 1 h) compte au total pas à la semaine », « clé kv inconnue ignorée », « 501 cartes → 400 », « montant 1e9 → 400 », « cursor : un second appel avec le cursor reçu ne renvoie rien de nouveau », « sans session → 401 », « l'utilisateur A ne voit jamais les données de B ».
- [ ] **Step 2: Run** `npx vitest run worker/src/sync` — Expected: FAIL.
- [ ] **Step 3: Implement** `sync.ts` : traiter l'envoi dans un `db.batch` ; `server_at` = `Date.now()` du serveur, avec ordre garanti par `max(server_at)+1` si égal. Tout est idempotent.
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): synchro cartes/réglages/XP idempotente"`.

---

### Task 5: Amis, fiches, classement et stats

**Files:**
- Create: `worker/src/friends.ts`, `worker/src/friends.test.ts`
- Modify: `worker/src/router.ts`

**Interfaces:**
- Consumes: `requireAuth`, `normalizePseudo`, `parisWeekStart`, `parisDay`.
- Produces: routes `friends*`, `leaderboard`, `stats` du contrat ; fonction interne `buildProfile(db, userId, now): Promise<Profile>` (aussi utilisée pour `GET /api/stats`).

- [ ] **Step 1: Write the failing tests** (helper de test qui crée des comptes et pousse des données via `/api/sync`) : « demande → l'autre voit `incoming`, accepte → les deux se voient dans `friends` », « demande inverse croisée (B demande à A pendant qu'A a demandé à B) → devient ami », « refuser supprime la demande », « demander à soi-même / pseudo inconnu / déjà ami → 204 sans effet visible (aucune différence de réponse) », « fiche d'un ami : `xpTotal`, `xpWeek`, `activeDaysWeek` (2 jours Paris distincts → 2), `langs` avec `level`, `stamps`, `acquired` (carte `stability 8, reps 3, state 2` compte, `stability 3` non) », « une carte `it-airport-01` compte pour `it`, `airport-01` pour `en`, `ai-es-1a2b` pour `es` », « fiche d'un non-ami, d'un inconnu et d'un masqué : même 404 et même corps (Review Focus 5) », « `visible=false` : disparaît du classement et des fiches de ses amis, mais ses propres `/api/stats` et `/api/leaderboard` fonctionnent et le montrent », « retirer un ami → fiche 404 immédiatement, classement sans lui », « classement `week` : tri décroissant, `me:true` sur la ligne de l'appelant, exclut les amis en attente et les non-amis », « classement `total` inclut l'événement `import` », « `scope` invalide → 400 », « suppression d'un compte → il disparaît des listes d'amis des autres ».
- [ ] **Step 2: Run** `npx vitest run worker/src/friends` — Expected: FAIL.
- [ ] **Step 3: Implement** : paire stockée avec `user_a < user_b` (ids) et `requester`. Requêtes SQL agrégées, pas de boucle N+1 sur les amis (le classement se calcule en une requête sur les amis acceptés visibles + soi).
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): amis, fiches, classement, stats"`.

---

### Task 6: IA par compte (fusion du proxy) et nettoyage de l'ancien Worker

**Files:**
- Create: `worker/src/ai.ts`, `worker/src/ai.test.ts`
- Modify: `worker/src/router.ts`
- Delete: `worker/src/handler.ts`, `worker/src/handler.test.ts`, `worker/wrangler.toml` (après avoir porté la logique)

**Interfaces:**
- Consumes: `requireAuth`, `parisDay`, `Env.ANTHROPIC_API_KEY`.
- Produces: route `POST /api/ai` ; `aiRoute(doFetch?: typeof fetch)` : l'appel amont est injectable pour les tests. Modèle `claude-haiku-5-5`, `max_tokens: 800`, même prompt système, même format de réponse JSON `{reply, corrections, missed, suggestions}` et même validation des entrées que l'ancien `handler.ts` (le lire avant de le supprimer : prompt par langue anglais/italien/espagnol, historique borné).

- [ ] **Step 1: Write the failing tests** (portage des tests de `handler.test.ts` adaptés + nouveaux) : « sans session → 401 », « répond avec la sortie du faux LLM », « le prompt système contient `italien` pour `lang:'it'` et retombe sur `anglais` pour `lang:'xx'` », « quota : 10 appels passent, le 11e → 429 `{remaining:0}` », « le quota est **par compte** (B n'est pas bloqué par A) », « `ai_quota = 0` → 429 dès le premier », « le décompte est fait AVANT l'appel amont (une panne amont consomme quand même) », « le jour suivant (now + 1 jour Paris) le compteur repart », « sortie amont non JSON → 502 sans casser », « la clé `ANTHROPIC_API_KEY` n'apparaît dans aucune réponse ».
- [ ] **Step 2: Run** `npx vitest run worker/src/ai` — Expected: FAIL.
- [ ] **Step 3: Implement** ; compteur dans `ai_usage(user_id, day)` par `INSERT … ON CONFLICT DO UPDATE count = count + 1 … RETURNING`/équivalent, refus si le compteur dépasse `users.ai_quota`. Puis supprimer les trois fichiers listés et retirer toute référence (`grep -rn "handler\|APP_TOKEN\|QUOTA" worker src docs/ia-setup.md CLAUDE.md` ; mise à jour de `docs/ia-setup.md` en Tâche 13).
- [ ] **Step 4: Run** suite complète — Expected: PASS (le nombre de tests change : ancien fichier supprimé).
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): IA par compte, quota D1, retrait du proxy à jeton"`.

---

### Task 7: Administration

**Files:**
- Create: `worker/src/admin.ts`, `worker/src/admin.test.ts`
- Modify: `worker/src/router.ts`

**Interfaces:**
- Consumes: `requireAuth` (`isAdmin`), `hashPassword`, `tempPassword`.
- Produces: routes `admin/*` du contrat ; `requireAdmin(handler)`.

- [ ] **Step 1: Write the failing tests** : « un non-admin → 403 sur chaque route admin », « liste des comptes (sans hash) avec `xpTotal` », « reset : renvoie `temporary` (12 caractères), l'ancien mot de passe ne marche plus, le provisoire marche, **toutes** les sessions du compte sont révoquées », « `aiQuota` modifié (0..1000, sinon 400) et pris en compte par `/api/ai` », « `disabled:true` → connexion 403 et sessions existantes 401 ; `disabled:false` rétablit (réversible) », « pseudo inconnu → 404 », « l'admin ne peut pas se désactiver lui-même (400) ».
- [ ] **Step 2: Run** `npx vitest run worker/src/admin` — Expected: FAIL.
- [ ] **Step 3: Implement** `admin.ts`.
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat(worker): administration (quota, reset, désactivation)"`.

---

### Task 8: Client — client d'API, compte local, journal d'XP

**Files:**
- Create: `src/lib/api.ts`, `src/lib/api.test.ts`, `src/lib/account.ts`, `src/lib/account.test.ts`
- Modify: `src/lib/db.ts` (version 3), `src/lib/progress.ts` (`addXp`), `src/lib/progress` tests dans `src/lib/lang.test.ts` ou nouveau `xp.test.ts`

**Interfaces:**
- Produces (`db.ts`) : version 3 ajoute `xpLog: 'id'` (`XpEventRow = { id: string; at: number; amount: number; lang: string; weekly: boolean; sent: boolean }`) et `syncSnap: 'key'` (`{ key: string; hash: string; at: number }`) ; `meta` accueille les clés `account` (`{ token, pseudo }`) et `syncCursor`.
- Produces (`progress.ts`) : `addXp(n: number, lang?: Lang): Promise<number>` conserve son comportement et **ajoute** un événement `xpLog` (`id` = `crypto.randomUUID()`, `weekly:true`, `sent:false`).
- Produces (`api.ts`) : `ApiError extends Error { status: number; retryAfter?: number }`, `api<T>(path: string, init?: { method?: string; body?: unknown }, doFetch?: typeof fetch): Promise<T>` : ajoute le jeton, base `''` (même origine), traduit les erreurs réseau en `ApiError(0, 'Pas de connexion.')`, sur 401 efface le jeton local **sans toucher aux données** et lève `ApiError(401)`.
- Produces (`account.ts`) : `getAccount(): Promise<{ token: string; pseudo: string } | null>`, `register(pseudo, password, invite)`, `login(pseudo, password)`, `logout()` (appelle l'API puis efface le jeton, même hors ligne), `isLoggedIn()` ; tous prennent `doFetch` optionnel en dernier argument.

- [ ] **Step 1: Write the failing tests** : `api.test.ts` : « envoie `Authorization: Bearer` », « 401 efface le jeton et garde les cartes/meta », « erreur réseau → ApiError(0) », « 429 expose `retryAfter` ». `account.test.ts` : « register/login stockent le jeton, `logout` l'efface même si l'API échoue ». `xp.test.ts` : « `addXp(40)` incrémente le total ET crée un événement `weekly:true, sent:false` de 40 », « deux appels → deux ids différents », « les tests existants de progression restent verts ».
- [ ] **Step 2: Run** `npx vitest run src/lib/api src/lib/account src/lib/xp` — Expected: FAIL.
- [ ] **Step 3: Implement.** Le schéma Dexie v3 garde v1/v2 intacts.
- [ ] **Step 4: Run** suite complète — Expected: PASS (130+).
- [ ] **Step 5: Commit & push** — `git commit -m "feat: client d'API, compte local, journal d'XP"`.

---

### Task 9: Client — moteur de synchro

**Files:**
- Create: `src/lib/sync.ts`, `src/lib/sync.test.ts`

**Interfaces:**
- Consumes: `api`, `db`, `account`, `createTestDb` + `route` du Worker (le test branche un faux `fetch` qui appelle `route(new Request(...), env)` : intégration réelle client ↔ serveur ; `INVITE_CODE`, `ADMIN_PSEUDO` factices).
- Produces: `syncNow(doFetch?: typeof fetch): Promise<{ ok: boolean; reason?: 'offline' | 'unauthorized' | 'error' }>` ; `startAutoSync(): () => void` (synchro au lancement, à l'événement `online`, et après appel explicite — renvoie la fonction d'arrêt) ; `SYNC_KEY = /^(level|history|placed)(:[a-z]{2,8})?$|^(lang|rate|stamps|langs|theme)$/`.
- Algorithme : (1) `kv` : pour chaque ligne `meta` dont la clé vérifie `SYNC_KEY`, calculer `hash(JSON)` et comparer à `syncSnap` ; changée → `updatedAt = Date.now()` stocké dans l'instantané et envoyée. (2) `cards` : même détection ; `updatedAt` = `last_review` de la carte (ms) sinon `Date.now()`. Les dates de `ts-fsrs` (`due`, `last_review`) passent en ISO dans le JSON et sont **ressuscitées** à la réception (voir la réhydratation dans `src/lib/export.ts`). (3) XP : envoyer les `xpLog` non envoyés ; si `meta.xp` > somme de tous les `xpLog` locaux (cas d'une progression antérieure aux comptes), créer **un** événement `import` (`weekly:false`) pour la différence avant l'envoi. (4) Appliquer la réponse sans créer de « changement local » (mettre à jour `syncSnap` avec le hash reçu) ; `stamps` : union locale ; `kv`/cartes : n'appliquer que si plus récent que l'instantané local ; marquer `sent:true` les événements envoyés ; (5) `meta.xp` ← `xpTotal` renvoyé (le serveur est la vérité) ; enregistrer `syncCursor`. 401 → `{ok:false, reason:'unauthorized'}` sans rien perdre ; erreur réseau → `offline`.

- [ ] **Step 1: Write the failing tests** : « première synchro d'un appareil avec 500 XP locaux et aucune ligne `xpLog` crée un événement `import` de 500 qui compte au total (`xpTotal` 500) mais pas à la semaine (`xpWeek` 0) », « une fois synchronisé, un nouveau `addXp(40)` envoie 40 seulement (pas de double compte au second appel) », « **deux appareils** (le second simulé par appels directs à `/api/sync` avec un autre jeton du même compte) : A gagne 40, B gagne 60, les deux synchronisent dans l'ordre B,A,B → `meta.xp` local = 100 (Review Focus 1) », « changement de `level:it` sur B récupéré sur A », « carte revue plus récemment sur B gagne ; la date `due` revient en objet `Date` (instanceof Date) », « tampons des deux appareils réunis », « un appel `syncNow` sans changement n'envoie rien (corps vide) », « hors ligne (fetch qui jette) → `{ok:false,reason:'offline'}` et aucune donnée locale modifiée », « 401 → `unauthorized`, jeton effacé, données intactes », « synchroniser deux fois de suite donne le même état (idempotence) », « une clé `ai` ou `xp` n'est jamais envoyée comme `kv` ».
- [ ] **Step 2: Run** `npx vitest run src/lib/sync` — Expected: FAIL.
- [ ] **Step 3: Implement** `sync.ts` ; `startAutoSync` n'est pas testé en unitaire (écouteurs navigateur) mais testé via une fonction pure `shouldSync(state)` si besoin.
- [ ] **Step 4: Run** suite complète — Expected: PASS.
- [ ] **Step 5: Commit & push** — `git commit -m "feat: moteur de synchro hors ligne d'abord"`.

---

### Task 10: Client — IA par compte

**Files:**
- Modify: `src/lib/ai.ts`, `src/lib/ai.test.ts`, `src/screens/Chat.svelte`, `src/screens/Settings.svelte` (retrait du bloc URL/jeton IA), `src/lib/export.ts` (la clé `ai` n'est plus exportée ni préservée : la supprimer proprement) et `export.test.ts`

**Interfaces:**
- Produces: `askAi(input: AiInput, doFetch?: typeof fetch): Promise<AiReply>` (plus de `AiConfig`, `getAiConfig`, `setAiConfig`) ; appelle `api('/api/ai', { method:'POST', body })`. Erreurs : `ApiError(401)` → « Connecte-toi pour parler à l'IA. » ; 429 → « Quota du jour atteint, reviens demain. » ; réseau → message existant.

- [ ] **Step 1: Write the failing tests** : « envoie la requête sur `/api/ai` avec le jeton », « 429 → message de quota », « 401 → message de connexion », « sans compte local → message de connexion sans appel réseau », « l'export ne contient plus de clé `ai` et un import d'un ancien fichier contenant `ai` l'ignore sans erreur ».
- [ ] **Step 2: Run** `npx vitest run src/lib/ai src/lib/export` — Expected: FAIL.
- [ ] **Step 3: Implement** ; mettre à jour `Chat.svelte` pour l'appel simplifié.
- [ ] **Step 4: Run** suite complète + `npm run check` — Expected: PASS, 0 erreur.
- [ ] **Step 5: Commit & push** — `git commit -m "feat: l'IA passe par le compte (quota par personne)"`.

---

### Task 11: Interface — connexion, profil, branchement dans l'appli

**Files:**
- Create: `src/screens/Auth.svelte`, `src/screens/Profile.svelte`, `src/lib/avatars.ts` (12 icônes `a01…a12` : emoji + libellé, `avatarOf(id)`), `src/lib/avatars.test.ts`
- Modify: `src/App.svelte`, `src/screens/Home.svelte` (pastille profil/connexion), `src/screens/Settings.svelte`

**Interfaces:**
- Consumes: `account`, `api`, `sync` (`startAutoSync`, `syncNow`).
- Produces: écrans `auth` et `profile` dans `App.svelte` ; `Auth` : onglets Connexion / Créer un compte (pseudo, mot de passe, code d'invitation), erreurs affichées en français, bouton « Continuer sans compte » (rien n'est obligatoire) ; `Profile` : pseudo, avatar (grille des 12), commutateur « Visible par mes amis », langues activées (clé locale `langs`, tableau de codes ; le sélecteur de langue de l'accueil n'affiche que celles-ci, au moins une), thème (liste vide pour l'instant : champ « Thème : à venir »), changer le mot de passe, se déconnecter, supprimer le compte (saisie du mot de passe), boutons vers Stats, Amis, Classement, et Admin si `isAdmin`. Synchro lancée après connexion et à chaque lancement connecté ; indicateur discret « synchronisé / hors ligne ».

- [ ] **Step 1: Write the failing test** : `avatars.test.ts` : « 12 avatars, ids uniques `a01…a12`, `avatarOf('zz')` retourne l'avatar par défaut ».
- [ ] **Step 2: Run** `npx vitest run src/lib/avatars` — Expected: FAIL.
- [ ] **Step 3: Implement** les écrans (suivre `Settings.svelte` pour le style `Panel`, boutons `.btn`, 16 px minimum). Aucun test d'interface automatisé : voir Step 4.
- [ ] **Step 4: Verify** : `npm test`, `npm run check`, `npm run build` ; puis navigateur (Chrome DevTools MCP, 390×780) avec `wrangler dev` **local** (D1 locale, aucun déploiement) : créer le compte admin, se déconnecter, se reconnecter, créer un 2e compte avec le code, changer l'avatar, vérifier qu'on peut toujours jouer sans compte (profil fermé) et hors ligne.
- [ ] **Step 5: Commit & push** — `git commit -m "feat: écrans de connexion et de profil"`.

---

### Task 12: Interface — stats, amis, classement, administration

**Files:**
- Create: `src/screens/Stats.svelte`, `src/screens/Friends.svelte`, `src/screens/Leaderboard.svelte`, `src/screens/Admin.svelte`, `src/lib/social.ts`, `src/lib/social.test.ts`
- Modify: `src/App.svelte`, `src/screens/Profile.svelte`

**Interfaces:**
- Produces (`social.ts`, fonctions fines au-dessus de `api`, toutes avec `doFetch` optionnel) : `getStats()`, `getFriends()`, `requestFriend(pseudo)`, `answerFriend(pseudo, accept: boolean)`, `removeFriend(pseudo)`, `getFriendProfile(pseudo)`, `getLeaderboard(scope: 'week' | 'total')`, `adminUsers()`, `adminReset(pseudo)`, `adminPatch(pseudo, patch)`.
- Écrans : **Stats** (XP total et semaine, jours actifs de la semaine, par langue : niveau, tampons, phrases acquises — ton encourageant, aucune mention d'échec) ; **Amis** (demandes reçues avec Accepter/Refuser, liste, champ « Ajouter par pseudo », message neutre « Demande envoyée si ce pseudo existe », fiche d'un ami au toucher) ; **Classement** (deux onglets Semaine/Total, ta ligne mise en valeur, note « repart à zéro chaque lundi » ; ne jamais afficher « dernier » en négatif) ; **Admin** (liste, quota modifiable, bouton réinitialiser qui affiche le mot de passe provisoire une fois, activer/désactiver). Hors ligne : message « Connexion requise » plutôt qu'une erreur brute.

- [ ] **Step 1: Write the failing tests** : `social.test.ts` : « chaque fonction appelle la bonne route/méthode/corps (faux fetch) », « `requestFriend` ne distingue pas un pseudo inconnu d'un pseudo connu », « hors ligne → ApiError(0) ».
- [ ] **Step 2: Run** `npx vitest run src/lib/social` — Expected: FAIL.
- [ ] **Step 3: Implement** `social.ts` puis les 4 écrans ; liens depuis `Profile`.
- [ ] **Step 4: Verify** : suite, check, build ; navigateur avec `wrangler dev` local : deux comptes, demande → acceptation, fiche, masquer/afficher, classement semaine/total, compte admin : quota et reset ; contrôle console sans erreur.
- [ ] **Step 5: Commit & push** — `git commit -m "feat: stats, amis, classement, administration"`.

---

### Task 13: Configuration, documentation et mise en ligne (accord de Kevin requis)

**Files:**
- Modify: `wrangler.jsonc`, `CLAUDE.md`, `docs/ia-setup.md` → remplacer par `docs/comptes-setup.md` (via `git mv`), `docs/iphone-checklist.md`, `package.json` (scripts `dev:api`, `db:migrate:local`, `db:migrate:remote`), `.gitignore` (`.wrangler`, `.dev.vars`)
- Create: `.dev.vars.example`

**Interfaces:**
- `wrangler.jsonc` : `main: "worker/src/index.ts"`, `assets: { directory: "./dist", not_found_handling: "single-page-application", binding: "ASSETS", run_worker_first: ["/api/*"] }`, `d1_databases: [{ binding: "DB", database_name: "holo-voyage-db", database_id: "<à remplir>", migrations_dir: "worker/migrations" }]`. Secrets : `INVITE_CODE`, `ADMIN_PSEUDO`, `ANTHROPIC_API_KEY`.

- [ ] **Step 1: Write the config and docs** : `docs/comptes-setup.md` (création D1, migrations, trois secrets, ordre d'amorçage : déployer → Kevin crée son compte admin avec le pseudo `ADMIN_PSEUDO` **avant** de partager le code → ensuite les proches), `CLAUDE.md` (stack, commandes, arborescence, conventions : ids, API), checklist iPhone (connexion, synchro entre deux appareils, mode avion, amis).
- [ ] **Step 2: Verify local** : `npx wrangler d1 migrations apply holo-voyage-db --local` puis `npx wrangler dev` et un parcours complet (créer compte, synchroniser, ajouter un ami fictif, IA désactivée sans clé : message propre).
- [ ] **Step 3: Revue finale** de la branche (relecteur indépendant sur le modèle le plus capable, avec l'accent sur la sécurité de `auth.ts`/`sync.ts`/`friends.ts` et les 5 lignes de Review Focus).
- [ ] **Step 4: STOP — demander l'accord de Kevin** avant toute action sur son compte Cloudflare : `wrangler d1 create holo-voyage-db`, `wrangler d1 migrations apply --remote`, `wrangler secret put` ×3 (Kevin fournit lui-même le code d'invitation, son pseudo admin et sa clé Anthropic ; ne jamais les écrire dans un fichier ou une issue), puis `npm run build && npx wrangler@4 deploy`.
- [ ] **Step 5: Après accord** : exécuter, vérifier `curl` sur `/`, `/api/me` (401 attendu), puis le parcours sur l'URL en ligne ; commit & push, fusion dans `main`, commentaire de session sur l'issue journal.
