# Mise en route de la conversation IA (à faire avec Cloudflare)

Le proxy est dans `worker/` (testé avec une API simulée ; jamais appelé en vrai).

1. `cd worker` puis `npx wrangler kv namespace create QUOTA` : coller l'id dans `wrangler.toml`.
2. `ALLOWED_ORIGIN` est déjà réglé sur l'adresse de l'app (`https://holo-voyage.brainrots-duels.workers.dev`, sans `/` final).
3. Secrets : `npx wrangler secret put APP_TOKEN` (un long jeton aléatoire) et `npx wrangler secret put ANTHROPIC_API_KEY`.
4. `npx wrangler deploy`, puis dans l'app : Réglages → Conversation IA → adresse du proxy (`.../chat`) et jeton.
5. Plafond : 30 messages par jour (`DAILY_LIMIT` dans `worker/src/handler.ts`). Le jeton n'est jamais inclus dans la sauvegarde JSON.
