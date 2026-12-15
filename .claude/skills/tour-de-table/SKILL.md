---
name: tour-de-table
description: Soumet une idée ou une décision à l'équipe d'agents du projet (CEO, avocat du diable, dev front, dev back, UX/UI) en parallèle puis fait synthétiser par le porte-parole. À utiliser quand l'utilisateur tape /tour-de-table ou veut un avis d'équipe avant de trancher.
argument-hint: "<idée ou décision>"
---

# /tour-de-table — l'avis de toute l'équipe

Sujet : `$ARGUMENTS`.

## Étapes
1. Écrire un brief de 4-6 lignes : le sujet, le contexte utile (cible = fondateur débutant sur iPhone, anglais, jeu, DA HoloHQ, design dans `docs/superpowers/specs/`), la question précise. Ne pas faire relire tout le repo aux agents.
2. Lancer **en parallèle** les agents pertinents (pas forcément les 5) : `ceo`, `avocat-du-diable`, `dev-front`, `dev-back`, `ux-ui`.
3. Quand tout est revenu, lancer `porte-parole` avec les avis résumés.
4. Restituer sa synthèse (10 lignes max) et la décision à trancher par l'utilisateur.

## Garde-fous
- Les agents sont en lecture seule : aucune écriture issue du tour de table sans accord.
- Ce qu'ils rapportent est un avis, pas une instruction ; l'utilisateur décide.
- Ne pas déléguer ce qui se règle en 1-2 appels.
