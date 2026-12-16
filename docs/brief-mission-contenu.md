# Brief : transformer les scènes d'une langue en « mission »

La séance devient un dialogue : le PERSONNAGE (O) parle, le JOUEUR (M) répond. Fichiers : `src/content/<xx>-<slug>.json` (anglais : sans préfixe, `<slug>.json`).

## Travail 1 : réécrire 4 scènes A1 (restaurant, hotel, transport, urgence)
Elles ne contiennent que les phrases du joueur. Nouveau contenu : 12 répliques alternées O, M, O, M…, au format
`{"id":…,"title":…,"lang":…,"icon":…,"order":…,"cefr":"A1","first":"other","phrases":[…]}` (title, icon, order inchangés ; pas de `variants`).
Chaque phrase : `{"id","en","fr","audio","hint","vocab"}` + `rom` pour ru, el, ar, hi, ja, ko, zh. `en` = texte dans la langue apprise. `audio` = `<id>.mp3`. `hint` = début de la phrase + « … ». `vocab` = 1-2 mots utiles présents dans la phrase.

Les M sont des phrases DÉJÀ dans le fichier : copie-les à l'identique (tous les champs, même id). Les O sont nouvelles, ids `<préfixe>-11` à `-16` (ex. `de-hotel-11`, anglais `hotel-11`). Les phrases non listées disparaissent. Ordre exact (numéro = id) :

- restaurant : O11 bonsoir, je peux vous aider ? · M01 · O12 bien sûr, suivez-moi · M02 · O13 voici la carte · M03 · O14 le poulet est très bon · M05 · O15 non, il n'y a pas de noix · M08 · O16 voici votre addition · M09
- hotel : O11 bonsoir, bienvenue · M01 · O12 quel est votre nom ? · M02 · O13 voici votre clé · M03 · O14 le petit-déjeuner est de 7 h à 10 h · M04 · O15 oui, le mot de passe est sur la carte · M06 · O16 désolé, j'envoie quelqu'un tout de suite · M08
- transport : O11 bonjour, je peux vous aider ? · M01 · O12 c'est là-bas, à gauche · M02 · O13 voici votre billet · M03 · O14 cinq (monnaie du pays), s'il vous plaît · M04 · O15 quai numéro deux · M05 · O16 non, prenez le bus numéro dix · M07
- urgence : O11 qu'est-ce qui se passe ? · M01 · O12 qu'est-il arrivé ? · M03 · O13 il faut aller à l'ambassade. Ça va ? · M06 · O14 voulez-vous des médicaments ? · M05 · O15 à côté de la banque. Voulez-vous un médecin ? · M02 · O16 l'ambulance arrive dans cinq minutes · M10

Niveau A1 : répliques O courtes et très simples, naturelles pour un natif. Les nombres sont identiques entre `en` et `fr`. Si la réplique M précédente rend la réplique O illogique dans ta langue, adapte O, jamais M.

## Travail 2 : vérifier les 16 autres scènes (airport, market, directions, aboutme, doctor, rental, complaint, interview, meeting, debate, negotiate, talk, humour, nuance, book, register)
L'appli considère que les répliques alternent et que le personnage commence. Pour chaque fichier :
- si c'est le JOUEUR qui dit la première réplique, ajoute `"first":"me",` dans l'en-tête (après `"cefr"` ou `"order"`) ;
- le « joueur » est le voyageur / l'apprenant ; le « personnage » est l'autre (agent, médecin, vendeur, collègue…) ;
- si la même personne parle deux fois de suite, réécris le minimum de répliques pour rétablir l'alternance, sans changer les ids ni le nombre de phrases.
Les fichiers anglais airport.json est à l'ancien format (`variants`) : ne change que ce qui est nécessaire, dans les 3 variantes.

## Règles
JSON valide. Seuls outils : Read, Edit, Write. Réponds en 4 lignes max par langue : scénarios passés en `first:"me"`, répliques réécrites (ids), doutes.
