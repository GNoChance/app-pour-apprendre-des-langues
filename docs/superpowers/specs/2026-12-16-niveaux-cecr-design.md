# Niveaux CECR A1 → C2 (jusqu'au bilingue) : design

Validé à l'oral le 2026-12-16 (« écrit à l'avance par l'IA », « B, fonce »). Pas de relecture par un sous-agent « builder » : l'utilisateur a demandé d'aller vite ; les choix pris par Claude sont marqués **[choix]**.

## Pourquoi
Le placement actuel est trop facile (la cousine de l'utilisateur dépasse A2) et « A0/A1/A2 » ne sont pas des niveaux de langue : ce sont trois niveaux d'**aide** (phrase donnée / indices / libre) sur les mêmes phrases. Il faut du vrai contenu progressif jusqu'à C2, un placement qui s'adapte, et un parcours qui monte.

## Objectifs / non-objectifs / anti-objectifs
- Objectifs : 6 niveaux CECR par langue (A1, A2, B1, B2, C1, C2) ; contenu écrit à l'avance, audio inclus ; placement adaptatif qui couvre tous les niveaux ; progression automatique ; hors ligne après téléchargement d'un niveau.
- Non-objectifs : générer du contenu pendant l'usage (IA à la demande) ; nouvelles langues (chantier suivant) ; mesurer écriture/lecture longue.
- Anti-objectifs : pas de série qui retombe, pas de vies ; ne jamais perdre la progression existante (tampons, cartes, niveaux d'aide).

## Modèle
- **Deux notions séparées [choix]** : `Level` (A0/A1/A2) reste l'**aide** en interne et en base (clé `level:<lang>`, donc aucune migration), mais s'affiche « Guidé / Indices / Libre ». Nouveau `Cefr` = A1…C2, clé `cefr:<lang>` (par langue, synchronisée, défaut A1).
- Un scénario porte `cefr` (défaut A1 : les 5 scénarios actuels restent tels quels = niveau A1). Nouveaux fichiers : `phrases: [...]` (une seule liste, plus de trois variantes identiques) ; l'ancien format `variants` reste accepté.
- Ids : anglais `market`, `market-01` ; italien `it-market`, `it-market-01` ; espagnol `es-…` (les ids ne doivent pas commencer par `boss`, `ai-`, `extra:`).
- Boss par niveau : A1 garde `boss` / `boss-it` / `boss-es` (tampons existants intacts) ; B1 etc. : `boss-b1`, `boss-it-b1` (`langOfId` du Worker doit les attribuer à la bonne langue).

## Parcours
- La carte-orbite montre les scénarios du niveau affiché (par défaut le niveau CECR actuel). Sélecteur de niveau au-dessus : A1…C2, ceux au-dessus du niveau actuel sont verrouillés.
- Tous les scénarios du niveau + son boss tamponnés → le niveau CECR monte d'un cran (message). Pas de retour en arrière automatique du CECR (seul le test de placement peut le réajuster ; l'aide, elle, continue de monter/descendre comme avant).
- Contenu : A1 = les 5 voyages existants ; puis 3 scénarios par niveau, 12 phrases chacun, les mêmes thèmes dans les 3 langues :
  - A2 : au marché ; demander son chemin ; parler de soi.
  - B1 : chez le médecin ; louer un logement ; retard et réclamation.
  - B2 : entretien d'embauche ; réunion, donner son avis ; débat d'actualité.
  - C1 : négocier ; exposé professionnel ; humour et sous-entendus.
  - C2 : argumenter avec nuance ; parler d'un livre ou d'un film ; registres et expressions idiomatiques.
  → 15 scénarios × 12 phrases × 3 langues = 540 phrases nouvelles, avec traduction française, audio edge-tts, indice et vocabulaire. Phrases de plus en plus longues et riches (C2 : 20-30 mots).
- Contrôle qualité : un second passage de relecture par une autre IA (langue, naturel, niveau) avant l'audio ; l'utilisateur ne relit que les traductions françaises.

## Test de placement adaptatif
- Banque = toutes les phrases de tous les niveaux de la langue (niveau de la phrase = `cefr` de son scénario).
- Escalier : départ en B1 ; bonne réponse → question un niveau au-dessus (max C2), mauvaise ou « je n'ai pas compris » → un niveau en dessous (min A1). 10 questions, arrêt anticipé après 2 échecs consécutifs à A1. Résultat = niveau le plus haut réussi au moins 2 fois (A1 sinon) ; l'aide de départ en découle (A1-A2 → Guidé ; B1-B2 → Indices ; C → Libre).
- Format : écoute puis choix du sens (3 traductions ; les mauvais choix viennent du même niveau, donc plausibles) ; à partir de B2 le texte est affiché avec le bouton d'écoute.
- L'audio d'un niveau supérieur est chargé à la demande (réseau) ; sans réseau, le placement n'utilise que des phrases dont l'audio est en cache, et affiche le texte.

## Poids et hors ligne
Avant : ~150 MP3 (2,2 Mo) tous préchargés au démarrage. Après : ~700 MP3 (~10 Mo). Le préchargement au démarrage se limite aux scénarios du niveau actuel de chaque langue activée ; un bouton « Télécharger ce niveau pour le hors ligne » prépare les autres. Cache audio : 200 → 1 000 entrées.

## Amis et classement
La fiche d'un ami affiche son niveau CECR par langue (le Worker lit `cefr:<lang>`). Le classement (XP) ne change pas.

## Approches considérées
A. Chaque scénario existant décliné en 6 versions : simple, mais « aéroport C2 » artificiel. B. **Retenue** : paquets de situations adaptés à chaque palier. Contenu généré à la demande : écarté (réseau, clé et quota obligatoires).

## Laissé au builder
Mise en page du sélecteur de niveaux, textes des messages de montée de niveau, détail des indices (`hint`) aux niveaux élevés.
