---
name: scenario
description: Crée ou étend un scénario de voyage (JSON, 2-3 variantes de difficulté, phrases EN + FR) pour l'appli d'anglais. À utiliser quand l'utilisateur tape /scenario ou veut un nouveau scénario (resto, hôtel, transports…).
argument-hint: "<situation>  ex. « au restaurant »"
---

# /scenario — un scénario de voyage prêt à jouer

Situation : `$ARGUMENTS`. Lire seulement le schéma existant dans `src/content/` (un scénario d'exemple suffit) ; s'il n'existe pas encore, partir du design `docs/superpowers/specs/2026-12-15-app-langues-design.md`.

## Étapes
1. Proposer en 5 lignes : objectif du scénario, 8-12 phrases clés, 2-3 imprévus (ex. « Window or aisle? »). Attendre le oui.
2. Écrire `src/content/<slug>.json` : 3 variantes (A0 = phrase donnée, A1 = indices, A2 = libre), chaque phrase avec `en`, `fr`, `audio` (nom de fichier), `aides` (indice), vocabulaire cible.
3. Lister les MP3 à générer (`scripts/`), sans appeler de service payant sans accord.
4. Vérifier que le JSON respecte le schéma (script ou test du projet).

## Sortie (5 lignes max)
Scénario créé, nombre de phrases par variante, audios à générer, prochaine étape.

## Garde-fous
- Anglais simple, courant, utile en voyage ; pas d'argot rare.
- Aucun appel API payant (TTS) sans accord explicite.
- Ne pas modifier les autres scénarios.
