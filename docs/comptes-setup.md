# Comptes, synchro et IA : mise en route (Cloudflare)

Tout tourne dans **un seul Worker** (`holo-voyage`) : fichiers de l'appli + API `/api/*` + base D1. Config : `wrangler.jsonc`.

## En local (sans toucher à Cloudflare)
1. `.dev.vars` (ignoré par git) : `INVITE_CODE=…`, `ADMIN_PSEUDO=…`, `ANTHROPIC_API_KEY=…` (peut être factice).
2. `npm run build` puis `npm run db:migrate:local` puis `npm run dev:api` (http://127.0.0.1:8787, sert l'appli et l'API).
3. Pour développer l'interface avec rechargement : `npm run dev:api` dans un terminal et `npm run dev` dans un autre (Vite redirige `/api` vers le port 8787).

## En ligne (une seule fois)
1. `npx wrangler@4 d1 create holo-voyage-db` : coller le `database_id` dans `wrangler.jsonc`.
2. `npm run db:migrate:remote` (applique `worker/migrations/*.sql`).
3. Secrets (tu les tapes toi-même, ils ne vont dans aucun fichier) :
   - `npx wrangler@4 secret put INVITE_CODE` : le code d'invitation à donner à tes proches (change-le quand tu veux).
   - `npx wrangler@4 secret put ADMIN_PSEUDO` : TON pseudo (en minuscules). Il donne accès à l'écran Administration.
   - `npx wrangler@4 secret put ANTHROPIC_API_KEY` : sans elle, la conversation IA répond « pas encore activée ».
4. `npm run build && npx wrangler@4 deploy`.

## Ordre d'amorçage
1. Déploie. 2. **Crée ton compte en premier** avec le pseudo = `ADMIN_PSEUDO` (le pseudo est unique : personne ne peut ensuite le prendre). 3. Donne ensuite le code d'invitation à tes proches.

## Au quotidien
- Quota IA : 10 messages/jour/compte par défaut, réglable par personne dans Profil → Administration (0 = coupée).
- Mot de passe oublié : Administration → « Mot de passe » génère un mot de passe provisoire à transmettre de vive voix.
- Les mots de passe sont hachés (PBKDF2) ; les sessions durent 90 jours et se révoquent au changement de mot de passe.
- Ne jamais mettre secrets, jeton ou code d'invitation dans le dépôt, une issue ou un export.
