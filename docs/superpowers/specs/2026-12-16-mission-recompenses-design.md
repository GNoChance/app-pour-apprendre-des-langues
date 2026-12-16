# Holo Voyage : mission en bulles et récompenses

Date : 2026-12-16. Statut : en attente de validation.

## Intention
Le fondateur veut une appli « plus gamifiée et plus agréable à utiliser », pour soi et ses proches. Aujourd'hui une séance répète le même écran (une phrase, jusqu'à 7 boutons), et la réussite produit à peine un texte.

## Buts
- La séance est une scène qu'on joue, pas une liste de phrases.
- Chaque réussite se voit et s'entend ; la fin d'une scène est un moment.
- On a une raison douce de revenir (défi du jour, passeport qui se remplit, titres).

## Hors périmètre
Décors et personnages dessinés, dialogues à embranchements, mascotte, deuxième voix par langue, nouveaux scénarios.

## Anti-buts (inchangés)
Pas de vies, pas de série qui retombe à zéro, pas de notification, pas de pub, rien d'utile à l'apprentissage verrouillé. Les 18 apparences restent toutes libres.

## Contraintes
PWA iPhone, hors ligne, sans compte possible ; synchro qui ne perd rien ; couleurs par variables de thème (contraste ≥ 4,5) ; `prefers-reduced-motion` ; 390 px de large sans débordement ; texte arabe de droite à gauche, transcription pour les langues non latines ; pas de vibration (Safari iOS ne la permet pas).

## Approches envisagées (mission)
1. **Scène en bulles** sur le contenu actuel. Choisie : transforme ce qu'on fait à chaque réplique, sans réécrire l'ensemble des 360 scénarios.
2. **Scène illustrée** : plus immersive, mais une vingtaine de dessins cohérents à produire. Écartée.
3. **Histoire à choix** : la plus « jeu », mais réécriture des dialogues en 18 langues. Écartée.

## Lot 1 : la mission

### Quatre scènes à réécrire
`restaurant`, `hotel`, `transport` et `urgence` (A1) ne contiennent aujourd'hui que tes phrases. Elles deviennent des dialogues de 12 répliques : 6 des phrases actuelles et 6 répliques du personnage (serveur, réception, guichet, secours), en niveau A1, dans les 18 langues, soit 72 scénarios, relus par une IA comme le reste, avec leurs audios. Les 4 phrases retirées par scène disparaissent. Les 6 phrases gardées conservent leur identifiant et leur audio, les nouvelles reçoivent un identifiant neuf : aucune carte de révision ne change de sens, et les cartes des phrases retirées sont ignorées. Les 6 mêmes phrases sont gardées dans toutes les langues. Les tampons acquis restent acquis.

### Rôles
Chaque réplique est soit au **personnage**, soit à **toi**. Les dialogues alternent ; chaque scénario déclare qui parle en premier. Cette information est vérifiée scénario par scénario (les traductions n'ont pas toutes le même script), et corrigée si l'alternance est rompue.

### Déroulé
La scène joue **toutes** les répliques du scénario (10 ou 12), dans l'ordre. La coupure actuelle à 10 étapes disparaît. Les bulles précédentes restent au-dessus ; une barre de trajet montre l'avancée.

- **Réplique du personnage** : la voix part seule, texte caché. On touche le bon sens parmi 3 (les 2 leurres viennent du même scénario). Réécouter est gratuit. Puis le texte s'affiche dans la bulle. Cette règle ne dépend pas de l'aide Guidé/Indices/Libre.
- **Ta réplique** : la consigne est le sens en français. Aide comme aujourd'hui (Guidé : phrase affichée ; Indices : son début ; Libre : rien). Gros bouton micro, et « Je l'ai dit » reste disponible. « Écouter », « Indice », « Je ne sais pas » en second plan. Le bouton « Facile » est conservé.
- **Erreur** : la bonne réponse s'affiche, la scène continue, rien n'est retiré.

iPhone n'autorise le son qu'après un toucher : la scène commence par un bouton « Entrer dans la scène ».

### Notation
Réplique du personnage juste du premier coup = « réussie sans aide » (note FSRS bonne, 20 XP) ; fausse = « pas su » (à revoir, 0 XP). Tes répliques : notation actuelle. Tampon : 80 % de réussites sans aide sur l'ensemble. Niveau d'aide automatique : même règle qu'aujourd'hui.

### Boss et révisions
Boss : même présentation, 5 échanges (réplique du personnage puis ta réponse, adjacentes dans leur scène) tirés de plusieurs scènes, soit 10 étapes. Écran de révision : inchangé ; toutes les phrases y entrent.

## Lot 2 : les récompenses

### Pendant la scène
Son et éclat à chaque réussite ; jauge de combo dont le son monte ; son doux et discret sur une erreur. Sons synthétisés par l'appli (aucun fichier), activés par défaut, coupables dans les Réglages. Ils ne couvrent jamais la voix.

### Fin de scène
Les XP défilent, la barre de niveau monte, puis le tampon claque avec le nom du lieu et la date. Un niveau gagné ou un titre nouveau a son annonce.

### Passeport
Une page par langue : tous les tampons obtenus avec leur date, des cases vides pour les autres. Les tampons déjà acquis, sans date, s'affichent sans date.

### Défi du jour
Un seul par jour, court, tiré d'une petite liste (ex. « 3 répliques sans indice », « une scène complète », « 5 révisions »), avec un bonus d'XP. Ni série, ni pénalité, ni rappel.

### Jours voyagés
Nombre de jours distincts avec au moins une activité. Ne redescend jamais.

### Titres et cosmétiques (niveau de joueur = 1000 XP par niveau, inchangé)
| Niveau | Titre | Débloque |
|---|---|---|
| 1 | Touriste | encre verte pour les tampons |
| 3 | Voyageur | encre ambre |
| 5 | Baroudeur | éclats en confettis |
| 8 | Explorateur | tampons dorés |
| 12 | Globe-trotteur | second jeu de sons |
| 20 | Citoyen du monde | tampon holographique animé |

Le titre apparaît sur l'accueil et sur le profil vu par les amis. Trois catégories indépendantes : encre du tampon (verte, ambre, dorée, holographique), éclats (simples, confettis) et sons (deux jeux). Le joueur choisit un élément actif par catégorie parmi les débloqués ; le dernier débloqué d'une catégorie est actif par défaut.

## Données
Nouvelles informations à garder et synchroniser sans perte entre appareils : dates des tampons (la plus ancienne gagne), jours voyagés (union), cosmétiques choisis et son activé (dernier écrit gagne). Le titre se déduit des XP. L'export/import JSON les inclut.

## Livraison
Lot 1 puis lot 2, chacun testé, déployé et essayable seul.

## Laissé au réalisateur
Forme des animations et des sons, mise en page exacte des bulles, liste précise des défis, format de stockage.

## Choix faits par Claude (à vérifier)
Scène complète au lieu de 10 étapes ; boss en 5 échanges ; un cosmétique actif par catégorie ; 6 phrases gardées sur 10 ; notation des écoutes ; bouton d'entrée pour le son ; tampons anciens sans date ; table des titres ; choix libre du cosmétique.
