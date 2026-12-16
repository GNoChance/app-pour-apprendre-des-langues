# Mission en bulles (lot 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** La séance devient une scène en bulles : on écoute le personnage et on choisit le sens, puis on dit sa réplique.

**Architecture:** Chaque phrase reçoit un rôle (`other`/`me`) calculé par la validation à partir de `scenario.first` et de l'alternance. Une logique pure (`src/lib/mission.ts`) construit les étapes ; `Session.svelte` les affiche. Le contenu des 4 scènes A1 en monologue est réécrit en dialogues.

**Tech Stack:** Svelte 5, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-mission-recompenses-design.md`

## Global Constraints
- Couleurs par variables de thème uniquement ; 390 px sans débordement ; `prefers-reduced-motion` ; arabe `dir="rtl"` ; `rom` affiché quand présent.
- Une erreur ne retire rien. Pas de vies, pas de série.
- Aucune carte de révision ne change de sens : un id garde son texte.
- Tampon : 80 % de réussites sans aide sur l'ensemble de la scène.

## Review Focus
- Toucher deux fois vite un choix ou un bouton : une seule étape avancée, XP comptés une fois.
- Quitter en pleine scène puis en rouvrir une : pas de son ni d'état de la précédente.
- Audio refusé par iOS : la scène reste jouable (bouton Écouter).
- Cartes de révision de phrases retirées : écran Réviser sans erreur.
- Scène où le joueur parle en premier : la première étape est la sienne.

---

### Task 1: Rôles dans le modèle
**Files:** Modify `src/content/types.ts`, `src/content/validate.ts` ; Test `src/content/validate.test.ts`
**Interfaces:** Produces `type Role = 'other' | 'me'`, `Phrase.role?: Role` (toujours posé par la validation). Le JSON de scénario accepte `"first": "other" | "me"` (défaut `other`).
- [ ] Tests : sans `first`, rôles = other, me, other… ; `first:'me'` inverse ; `first:'x'` lève `/first/` ; les trois variantes de l'ancien format ont les mêmes règles.
- [ ] `npx vitest run src/content/validate.test.ts` → FAIL ; implémenter ; → PASS ; commit.

### Task 2: Contenu (4 dialogues + rôles vérifiés)
**Files:** `src/content/{,xx-}{restaurant,hotel,transport,urgence}.json` (18 langues), `first` dans les scénarios qui commencent par le joueur, `docs/brief-mission-contenu.md` ; Test `src/content/lang.test.ts`
**Interfaces:** Consumes Task 1. Format `phrases`, `cefr:"A1"`, `first:"other"`.
Script commun (O = personnage, ids neufs `<id>-11`…`-16` ; M = phrase actuelle, numéro = id gardé) :
- restaurant : O11 accueil, M01, O12 « suivez-moi », M02, O13 « voici la carte », M03, O14 « le poulet est très bon », M05, O15 « non, pas de noix », M08, O16 « voici l'addition », M09.
- hotel : O11 bienvenue, M01, O12 « votre nom ? », M02, O13 « voici la clé », M03, O14 « petit-déjeuner de 7 à 10 h », M04, O15 « le mot de passe est sur la carte », M06, O16 « désolé, j'envoie quelqu'un », M08.
- transport : O11 « je peux vous aider ? », M01, O12 « là-bas à gauche », M02, O13 « voici votre billet », M03, O14 « cinq euros » (monnaie locale), M04, O15 « quai deux », M05, O16 « non, prenez le bus dix », M07.
- urgence : O11 « qu'est-ce qui se passe ? », M01, O12 « qu'est-il arrivé ? », M03, O13 « allez à l'ambassade ; ça va ? », M06, O14 « voulez-vous des médicaments ? », M05, O15 « à côté de la banque ; voulez-vous un médecin ? », M02, O16 « l'ambulance arrive dans cinq minutes » (dit vite), M10.
- [ ] Test : chaque langue, ces 4 scénarios ont 12 phrases, suffixes dans l'ordre ci-dessus, rôles other/me alternés ; les textes `fr` des répliques `other` d'un même scénario sont distincts, tous scénarios. Remplacer « 10 phrases en A1 » là où un test le suppose.
- [ ] → FAIL.
- [ ] Brief `docs/brief-mission-contenu.md`, puis 6 agents rédacteurs (3 langues chacun) : réécrire les 4 scènes ; lire les 16 autres scénarios, poser `first:"me"` quand le joueur commence, réparer une alternance rompue (sans changer les ids). Puis 6 agents relecteurs (modèle le plus capable).
- [ ] Supprimer les MP3 des phrases modifiées (`git diff`) et des ids retirés ; `npm run audio` ; `npx vitest run` → PASS ; commit.

### Task 3: Logique de mission
**Files:** Create `src/lib/mission.ts`, `src/lib/mission.test.ts` ; Modify `src/lib/journey.ts` (retirer `buildBoss`), `src/lib/session.ts` (retirer `STEPS_PER_SESSION`) et leurs tests
**Interfaces:** Consumes `scoreStep`, `StepState`, `shuffle`, `Rng`. Produces :
- `type MissionStep = StepState & { role: Role; options: string[]; answerIndex: number }` (`options` vide pour `me`, `answerIndex` -1)
- `startMission(sc: Scenario, level: Level, rng?: Rng): MissionStep[]`
- `bossMission(scenarios: Scenario[], rng?: Rng): MissionStep[]` (mode `free`, variante A2, 5 paires adjacentes other→me)
- [ ] Tests : toutes les répliques, dans l'ordre (12) ; `me` : mode selon le niveau ; `other` : 3 options distinctes du même scénario dont la bonne à `answerIndex` ; boss : 10 étapes, rôles alternés `other,me`, chaque paire adjacente et de la même scène, sans doublon ; moins de 5 paires disponibles → toutes.
- [ ] FAIL → implémenter → PASS ; commit.

### Task 4: Audio sur un seul élément
**Files:** Modify `src/lib/audio.ts` ; Test `src/lib/audio.test.ts`
**Interfaces:** `unlockAudio()`, `playPhrase()` inchangées ; un seul `HTMLAudioElement` réutilisé (débloqué une fois par un geste, iOS accepte ensuite la lecture automatique). Produces `stopAudio(): void`.
- [ ] Tests (faux `Audio`) : deux `playPhrase` après `unlockAudio` → un seul élément construit ; `stopAudio` le met en pause.
- [ ] FAIL → implémenter → PASS ; commit.

### Task 5: Écran de scène
**Files:** Modify `src/screens/Session.svelte` ; Create `src/components/Bubble.svelte`
**Interfaces:** Consumes Tasks 3-4. Props de Session inchangées (`run`, `onDone`).
- [ ] Bouton « Entrer dans la scène » (`unlockAudio`) ; barre de trajet `i/n` ; bulles passées au-dessus (réécoutables), personnage à gauche avec l'icône du scénario, joueur à droite ; défilement vers la dernière.
- [ ] `other` : son automatique, texte caché, 3 choix ; note par `scoreStep` (`unknown: !ok`) ; bonne réponse montrée, puis « Suite ».
- [ ] `me` : sens en français, aide selon `mode`, gros bouton micro, « Je l'ai dit », Écouter / Indice / Je ne sais pas / Facile ; réponse montrée dans la bulle.
- [ ] Fin, tampon, niveau, XP : comme aujourd'hui. `stopAudio` en quittant ; garde `guard` contre le double toucher.
- [ ] `npm run check`, `npm test`, `npm run build` ; essai navigateur à 390 px (aéroport, restaurant, boss, arabe) ; commit.

### Task 6: Relecture finale et mise en ligne
- [ ] Relecteur neuf sur `git diff main...HEAD` (hors audio et JSON), corrections en une passe.
- [ ] Fusion dans `main`, push, `npx wrangler@4 deploy`, vérification en ligne ; `CLAUDE.md` à jour.
