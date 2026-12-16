# Comptes, synchro, amis et classement — design

Date : 2026-12-16. Statut : en attente de validation. Chantier 1 sur 3 (voir « Découpage »).

## Intention
Holo Voyage a été conçu comme un outil perso, sans compte, avec les données dans l'IndexedDB de l'iPhone. Kevin veut maintenant l'ouvrir à ses proches (invités) : chacun a son profil, retrouve sa progression sur n'importe quel appareil, voit ses stats, et peut suivre ses amis et se comparer à eux.
Pourquoi : (1) ne plus perdre sa progression quand iOS vide le stockage ou qu'on change d'appareil ; (2) rendre l'appli sociale et motivante entre proches ; (3) partager la clé IA sans qu'un inconnu la consomme.

## Décisions de Kevin
- Connexion par **pseudo + mot de passe**, sans e-mail.
- Plusieurs appareils par compte. Usage : Kevin et ses proches (quelques personnes).
- **Amis** : on s'ajoute par pseudo ; entre amis on voit stats et avancée de l'autre. Les connexions/mots de passe restent privés.
- **Classement** : oui.
- Hébergement **Worker Cloudflare + base D1** (approche A).
- Personnalisation : thèmes (chantier 2), choix des langues travaillées et beaucoup plus de langues, niveaux jusqu'à « bilingue » (chantier 3).

## Objectifs
- Créer un compte, se connecter, se déconnecter, changer de mot de passe, supprimer son compte.
- Progression synchronisée entre appareils, **l'appli reste utilisable hors ligne** et sans compte.
- Amis par demande/acceptation ; fiche d'un ami ; classement entre amis.
- Quota IA **par compte**, réglable par Kevin.
- Profil : pseudo, avatar (parmi des icônes prédéfinies), langues activées, page de stats personnelle.

## Non-objectifs / anti-objectifs
- Pas d'e-mail, pas de connexion sociale, pas de classement public avec tous les comptes.
- Pas de série qui retombe à zéro, pas de notification culpabilisante, pas de « tu es dernier » mis en avant (classement hebdo, qui repart de zéro chaque semaine).
- Pas de compte obligatoire : sans compte, l'appli fonctionne comme aujourd'hui.
- Pas de chat entre amis, pas de photos.
- Ne jamais montrer aux amis : mot de passe, quota IA, conversations IA, détail des erreurs.

## Approches considérées
- **A. Worker + D1 (choisie)** : comptes, amis, stats et classement dans une base SQL qu'on peut interroger ; tout chez Kevin ; coût nul à cette échelle ; il faut écrire et tester soi-même l'authentification.
- B. Worker + KV seul : impossible d'interroger amis/classement proprement. Écartée.
- C. Service tout fait (Supabase, Clerk) : moins de code mais le pseudo sans e-mail est mal géré, dépendance externe, données ailleurs. Écartée.

## Design

### Architecture
Un seul Worker `holo-voyage` sert les fichiers statiques (déjà le cas) **et** l'API sous `/api/*` (même origine, plus de CORS ni d'Origin check). Le proxy IA (`worker/`) est fusionné dans ce Worker sous `/api/ai`, protégé par la session au lieu du jeton partagé `APP_TOKEN`. *Mon choix.* Conséquence : l'IA exige un compte ; l'ancienne config « URL + jeton » des Réglages disparaît.
Base D1 `holo-voyage-db`, migrations SQL versionnées dans `worker/migrations/`.

### Compte et sécurité (mes choix, à valider à la lecture)
- Pseudo : 3–20 caractères `a-z 0-9 _ -`, unique sans tenir compte de la casse. Mot de passe : 8 caractères minimum (pas d'autre règle).
- Hachage **PBKDF2-SHA256** via WebCrypto, sel aléatoire 16 octets, 100 000 itérations (plafond du runtime Workers), paramètres stockés avec le hash pour pouvoir les relever plus tard.
- Session : jeton aléatoire 32 octets renvoyé une fois, **seul son SHA-256 est stocké** ; durée 90 jours glissants ; un jeton par appareil ; stocké côté client dans IndexedDB et envoyé en `Authorization: Bearer` (les cookies sont peu fiables entre Safari et la PWA installée sur iOS). Déconnexion et changement de mot de passe révoquent les sessions.
- Inscription **sur invitation** : un code d'invitation (secret Worker `INVITE_CODE`, que Kevin change quand il veut) est exigé à la création. Sans cela, n'importe qui pourrait créer des comptes et consommer le quota IA.
- Anti force brute : 5 échecs en 15 min par (pseudo, IP) → blocage temporaire, table `login_attempts`. Réponse identique pour « pseudo inconnu » et « mauvais mot de passe ». Comparaisons à temps constant.
- Kevin est **admin** (secret `ADMIN_PSEUDO`). Écran admin minimal : liste des comptes, réinitialiser un mot de passe (génère un mot de passe provisoire à transmettre de vive voix ; révoque les sessions), régler le quota IA, désactiver un compte.
- Suppression de compte en libre-service : efface toutes les lignes de l'utilisateur et ses amitiés.
- Limite de taille des requêtes, validation stricte de chaque entrée, jamais de secret ni de hash dans une réponse.

### Données (D1)
`users(id, pseudo, pseudo_lc UNIQUE, pw_hash, pw_salt, pw_iters, avatar, visible, ai_quota, disabled, created_at)` ·
`sessions(token_hash PK, user_id, device, created_at, last_seen, expires_at)` ·
`login_attempts(key, at)` ·
`friendships(user_a, user_b, requester, status ‘pending’|‘accepted’, created_at)` (une ligne par paire, `user_a < user_b`) ·
`cards(user_id, id, data JSON, updated_at, PK(user_id,id))` ·
`kv(user_id, key, value JSON, updated_at, PK(user_id,key))` ·
`xp_events(id PK uuid, user_id, at, amount, lang)` ·
`ai_usage(user_id, day, count)`.
La langue est un **texte** (code court), jamais un type fermé en/it/es : le chantier 3 en ajoutera.

### Synchro (local d'abord)
Dexie reste la source de vérité sur l'appareil. Chaque écriture locale marque l'élément « à envoyer ». `POST /api/sync` envoie les changements locaux et reçoit tout ce qui a changé sur le serveur depuis un curseur ; l'appli synchronise au lancement, après une session, et au retour du réseau.
Règles de fusion, **jamais destructives** :
- cartes FSRS et réglages (`kv`) : le plus récent gagne, élément par élément (`updated_at`) ;
- tampons : union ;
- **XP** : journal d'événements (`xp_events`, id unique), total = somme, donc rejouer un envoi ne compte pas deux fois et deux appareils hors ligne s'additionnent ; les phrases d'« extra » IA suivent la règle des cartes ;
- historique de niveau : le plus récent par langue.
À la première connexion d'un appareil qui a déjà une progression locale (cas de Kevin), elle est **fusionnée** avec le compte, pas écrasée. L'export/import JSON reste disponible.

### Amis et classement
- `POST /api/friends/request {pseudo}` → demande ; l'autre accepte ou refuse ; chacun peut retirer l'ami. Pas de recherche publique de pseudos (on tape le pseudo exact ; réponse neutre si inconnu).
- Fiche d'un ami (lecture seule) : pseudo, avatar, XP total, XP de la semaine, par langue : niveau, tampons, phrases acquises, jours actifs cette semaine.
- Classement : toi + tes amis acceptés, **XP de la semaine** (lundi–dimanche, fuseau Europe/Paris) et XP total, deux onglets. Réglage « visible par mes amis » (désactivé = je n'apparais ni dans leurs fiches ni dans leur classement ; mes propres vues restent).
- Le serveur calcule ces vues à partir de D1 ; rien n'est stocké en double.

### Écrans (français)
Connexion/inscription (avec code d'invitation) → Accueil inchangé + pastille profil → **Profil** (pseudo, avatar, langues activées, thème [stocké dès maintenant, appliqué au chantier 2], changer le mot de passe, déconnexion, supprimer le compte) → **Stats** (XP, phrases acquises par langue, jours actifs de la semaine, tampons) → **Amis** (demandes reçues, liste, ajouter par pseudo, fiche) → **Classement** → **Admin** (visible seulement pour Kevin). Direction artistique HoloHQ inchangée ; textes ≥ 16 px sur les nouveaux écrans.

## Contraintes
- Offline-first conservé ; aucune action de base ne doit exiger le réseau.
- Pas de bibliothèque d'auth externe ; WebCrypto uniquement.
- Les 130 tests actuels restent verts ; tests d'abord (RED→GREEN) pour la logique serveur et la fusion.
- Créer la base D1, poser les secrets (`INVITE_CODE`, `ADMIN_PSEUDO`, `ANTHROPIC_API_KEY`) et déployer sont des actions sur le compte Cloudflare de Kevin : à faire avec son accord explicite, étape par étape. Ne pas utiliser `wrangler pages project create` (il réécrit `vite.config.ts`).

## Découpage (hors de ce document)
2. **Thèmes** : japon, italie, holographique, jeu vidéo + 2 au choix de Claude, 3 maquettes chacun (18), sélecteur dans le Profil.
3. **Niveaux et langues** : niveaux CEFR A1→C2 (renommer les actuels A0/A1/A2 « Guidé / Indices / Libre », car ce sont des niveaux d'aide, pas de langue), test de placement adaptatif multi-niveaux, choix des langues par utilisateur, générateur de contenu assisté par IA avec relecture avant publication, vérification des voix par langue.
Le présent design ne dépend de ces chantiers que par : la langue est un texte libre, et `kv` accepte la clé `theme`.

## Précisions (choix de Claude après relecture, à contrôler)
- **Quota IA** : unité = un message envoyé à l'IA ; 10 par jour par compte par défaut, réglable par Kevin (0 = IA coupée) ; jour calculé en Europe/Paris. Au plafond : réponse 429 et message « Quota du jour atteint, reviens demain ». L'ancien proxy à jeton partagé disparaît (il n'a jamais été déployé).
- **Première synchro d'un appareil qui a déjà de l'XP** : le total local devient un seul événement `import` (drapeau `weekly=false`) : il compte dans l'XP total mais pas dans le classement de la semaine. Il faut donc un journal d'événements XP local en plus du total, et un drapeau « à envoyer » sur les cartes et réglages.
- **Langues activées** : réglage de profil (clé `kv`) qui filtre ce que l'appli affiche ; il ne supprime aucune progression. La fiche d'un ami montre toutes les langues où il a de la progression.
- **Suppression de compte** : immédiate mais demande le mot de passe ; « désactiver » (admin) est réversible (simple drapeau).
- **Session expirée ou hors ligne** : l'appli continue en local ; elle redemande la connexion au lancement suivant, sans rien perdre. Un changement de mot de passe révoque les sessions des autres appareils, pas celle de l'appareil courant.
- **Amorçage de l'admin** : Kevin crée son compte en premier (pseudo = `ADMIN_PSEUDO`) avant de partager le code d'invitation ; le pseudo étant unique, personne ne peut ensuite le prendre.

## Laissé au builder
Choix du harnais de test D1 (Miniflare/`@cloudflare/vitest-pool-workers` ou simulation SQLite) ; détail des routes et formats JSON ; apparence précise des écrans ; découpe en tâches ; choix du jeu d'avatars ; mécanique exacte du curseur de synchro.
