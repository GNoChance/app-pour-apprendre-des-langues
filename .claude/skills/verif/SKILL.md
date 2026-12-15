---
name: verif
description: Vérifie l'appli avant de dire que c'est fini (lint, typecheck, tests, build PWA) et rappelle la check-list iPhone. À utiliser quand l'utilisateur tape /verif, avant un commit ou une PR.
argument-hint: "[rapide | complet]  (défaut : complet)"
---

# /verif — vert ou rouge, avec preuves

Mode : `$ARGUMENTS` (`rapide` = sans build). Ne pousse jamais.

## Étapes
1. `git status --short` ; si `node_modules` manque, `npm install`.
2. Dans l'ordre, une commande à la fois, sortie filtrée (`| tail -20`) : `npm run lint`, `npm run check` (typecheck Svelte/TS), `npm test`, puis `npm run build` (mode complet).
3. Si le scénario JSON ou les audios ont changé : valider le schéma des scénarios.
4. Check-list iPhone (à signaler, non automatisable) : installation écran d'accueil, premier tap qui déverrouille l'audio, mode avion (cache hors-ligne), export JSON de la progression.

## Sortie (5 lignes)
```
VERT | ROUGE — <branche>
lint/typecheck : ok | échec (<n>)
tests : <n> verts | <n> rouges
build : ok | non lancé
iPhone : à vérifier à la main (liste)
```
En rouge : premier échec en 3 lignes + proposition ; ne corrige pas sans demande.

## Garde-fous
- Pas de vert si une étape n'a pas tourné : dire laquelle.
- Si une commande npm n'existe pas encore (projet pas scaffoldé), le dire au lieu d'inventer.
- Ne pas lire `node_modules`, `dist`, `package-lock.json`.
