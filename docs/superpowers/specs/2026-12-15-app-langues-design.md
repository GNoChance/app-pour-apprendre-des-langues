# App PWA d'apprentissage des langues — design

Date : 2026-12-15 · Statut : validé le 2026-12-15

## Intention et pourquoi
Outil **personnel** (le fondateur est le seul utilisateur au départ) pour apprendre l'anglais, niveau débutant, afin de se débrouiller en voyage. Duolingo déçoit : pubs, pas assez immersif. Succès = le fondateur tient ~20 sessions en 4 semaines et sait commander, demander son chemin, réserver en anglais.

## Objectifs
- Apprentissage par situations de voyage (aéroport, resto, hôtel, transports, urgences), audio d'abord.
- Sessions de ~5 min, utilisables une main, dans le métro.
- Jamais bloqué face au vide : échafaudage dégressif (l'app donne la phrase, puis des indices, puis rien).
- Répétition espacée invisible : les phrases ratées reviennent seules.
- Installable (PWA), zéro pub.

## Non-objectifs (v1)
Paiement, abonnement, compte, synchronisation, social, ligues/vies/séries, grammaire détaillée, écriture libre, app store natif, plusieurs langues (mais le contenu est séparé du code pour les ajouter plus tard).

## Anti-objectifs (= échec même si ça marche techniquement)
Notifications culpabilisantes, mécaniques d'addiction aux séries, conversation libre qui laisse le débutant muet, dépendance forte à un service payant.

## Contraintes
- Usage personnel ; téléphone du fondateur : **iPhone/Android non précisé** (hypothèse : à tester dès l'étape 3 sur l'appareil réel).
- Interface en français, langue apprise : anglais.
- Données stockées sur l'appareil uniquement. Une PWA non installée peut voir son stockage purgé : proposer l'installation et prévoir un export/import manuel de la progression (JSON).
- Budget IA : quelques euros/mois max, plafond quotidien.

## Approches considérées
- **A. Tout local, dialogues scriptés** : 0 €, hors-ligne, simple ; interlocuteur répétitif, immersion moyenne.
- **B. Conversation IA dès le début** : très immersif ; plus complexe, coût à l'usage, réseau requis, voix fragile sur iOS.
- **C. Progressif (choisie par le fondateur)** : A d'abord, puis conversation IA en texte avec réponses suggérées, puis voix une fois testée sur le téléphone.

## Design retenu (approche C) — choix du builder, sauf mention
Stack (proposition) : Vite + Svelte 5 + TypeScript, vite-plugin-pwa, Dexie (IndexedDB), `ts-fsrs` pour la répétition espacée, hébergement Cloudflare Pages ; proxy IA en Cloudflare Worker (clé API côté serveur, quota quotidien) à l'étape 2.

**Étape 1 — Cœur local hors-ligne.** Scénarios en JSON statique (phrases EN + traduction FR + audio). Voix : synthèse du navigateur (`speechSynthesis`), éventuellement MP3 pré-générés plus tard. Session = écoute → répétition → mini-dialogue scripté avec aides (Répéter / Indice / « Je ne sais pas »). Phrases ratées → cartes FSRS locales ; écran « mots à revoir » (1 min). Accueil : une seule action « Reprendre : <scénario> (5 min) » + bilan calme « N phrases que tu sais dire seul ». 5 scénarios au départ.

**Étape 2 — Conversation IA en texte.** L'IA (petit modèle rapide) joue le rôle, sortie structurée {réponse, corrections[], mots_ratés[]}, avec réponses suggérées cliquables. Les mots ratés alimentent FSRS. En ligne uniquement ; hors-ligne l'app retombe sur l'étape 1.

**Étape 3 — Voix.** Micro + reconnaissance vocale, test préalable sur l'appareil réel (micro, audio en veille, stockage). Si la voix est trop fragile, on garde l'étape 2 et la synthèse vocale seule.

Écrans : Accueil, Session/Conversation (gros bouton micro bas d'écran, texte masqué par défaut puis sous-titres EN / EN+FR optionnels), Révision, Progression. Accessibilité : texte ≥ 18 px, contraste AA, cibles ≥ 48 px, vitesse de la voix réglable.

## Décisions complémentaires (calls du builder, à relire)
- **Phrase ratée (étape 1)** : auto-évaluation + usage des aides. « Je ne sais pas » ou Indice utilisé = *Again* ; Répéter = *Hard* ; réussi sans aide = *Good* ; bouton « facile » = *Easy*.
- **Phrase « acquise »** : stabilité FSRS ≥ 7 jours. Le bilan « N phrases que tu sais dire seul » compte ces phrases. Le critère « commander / demander son chemin / réserver » est auto-évalué via le « test voyage » de fin de scénario.
- **Audio étape 1** : le fondateur est sur **iPhone** (confirmé). `speechSynthesis` est peu fiable sur iOS, donc **MP3 pré-générés dès l'étape 1** (script de génération lancé sur le PC, fichiers mis en cache hors-ligne par le service worker), `speechSynthesis` seulement en secours. L'app doit être installée sur l'écran d'accueil (iOS 16.4+) ; l'audio est déverrouillé par un premier tap.
- **Rappels** : hors v1 (pas de notification). Retiré des risques.
- **Plafond IA (étape 2)** : 30 messages/jour, appliqué dans le Worker ; l'app envoie un jeton secret unique (usage perso) et le Worker n'accepte que l'origine de l'app.
- **Export/import** : bouton d'export JSON de la progression dès l'étape 1.

## Adaptation automatique au niveau (ajout demandé par le fondateur)
Calls du builder, à relire :
- **Mesure de la compréhension** : (1) mini test de placement au premier lancement (8-10 phrases à écouter, choisir le sens, puis dire « j'ai compris / pas compris ») ; (2) en continu, chaque session produit des signaux : réponses aux questions de compréhension (écoute → choisir le sens), usage des aides (Indice, « Je ne sais pas », sous-titres), réécoutes, et résultats FSRS.
- **Niveau** : un score par compétence (compréhension à l'écoute, production) sur une échelle A0 → A2, mis à jour par moyenne glissante sur les ~5 dernières sessions.
- **Ce que le niveau règle** : degré d'échafaudage (l'app donne la phrase / indices / rien), vitesse de la voix, sous-titres par défaut (EN+FR → EN → aucun), longueur et complexité des phrases, choix du prochain scénario et de ses variantes.
- **Règles de départ** : > 80 % de phrases sans aide sur 3 sessions → niveau supérieur ; < 50 % sur 2 sessions → on allège (voix plus lente, sous-titres, plus d'aide). Le fondateur peut toujours forcer le niveau à la main.
- **Étape 2 (IA)** : le niveau courant est transmis au modèle (vocabulaire et longueur de phrase adaptés au niveau), ce qui évite les réponses trop dures.
- **Contenu** : chaque scénario existe en 2-3 variantes de difficulté (JSON), ce qui augmente un peu le contenu à écrire pour l'étape 1.

## Couche jeu (ajout demandé par le fondateur : « plus comme un jeu »)
Propositions du builder, à valider :
- **Carte-chemin** : chaque scénario est une étape ; le dernier de chaque zone est un **boss** (« test voyage » sans aide).
- **Passeport** : un tampon collectionnable par scénario réussi.
- **XP et niveau de joueur** : phrases sans aide = plus d'XP, combo pendant la session ; un indice coûte un peu d'XP.
- **Mascotte** qui réagit, sons et vibrations (haptique limitée sur iOS PWA).
- **Coffre du jour** facultatif.
- **Garde-fous (anti-objectifs maintenus)** : pas de vies, pas de série qui retombe à zéro, pas de notification culpabilisante. Le compteur « jours voyagés » ne baisse jamais. Le niveau de langue (A0-A2) reste séparé du niveau de joueur (XP).
- Maquette jetable : http://127.0.0.1:5173/ pendant la session (fichier hors du dépôt).

## Direction artistique (demandée : même DA que le dépôt HoloHQ du fondateur)
HUD holographique : fond quasi noir `#020509` avec halo `#0c3247` et trame de points ; cyan `#4fd8ff` (principal) et ambre `#ffb547` (accent, étape en cours) ; vert `#4ade80` pour le réussi ; texte `#cfefff`. Polices Rajdhani (UI) et JetBrains Mono (étiquettes, boutons en majuscules espacées). Panneaux à coins biseautés (clip-path 14 px), bordure cyan fine, lueur intérieure ; titres en majuscules avec lueur et léger scintillement ; balayage lumineux lent ; étiquettes « ◢ TITRE ». Respecter `prefers-reduced-motion`. Carte des scénarios en « orbites » autour d'un noyau « VOYAGE » ; étape courante en ambre pulsé ; boss en losange rouge. Source des tokens : `HoloHQ/web/src/styles.css`. Maquette jetable : `/holo.html` (hors dépôt).

## Risques connus
Voix iOS (micro, audio coupé en arrière-plan, stockage purgé) ; reconnaissance vocale fragile avec un accent de débutant ; coût/latence IA ; rétention sans gamification (compensée par la progression visible).

## Laissé au builder
Détail des algorithmes, structure de dossiers, choix de la voix/modèle IA précis, contenu exact des 5 scénarios, nom de l'app, identité visuelle (à confier à /designer).
