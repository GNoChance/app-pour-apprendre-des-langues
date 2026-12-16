# Brief : écrire le contenu d'une nouvelle langue (20 scénarios)

À donner à un agent rédacteur, puis à un agent relecteur (modèle le plus capable). Paramètres : `<xx>` = code de la langue (ex. `de`), `<Langue>` = son nom français, `<rom>` = transcription requise ou non (voir `src/langs.json`).

## Ce qu'il faut écrire
20 fichiers JSON dans `src/content/` (UTF-8, JSON valide, vrais accents/caractères, pas d'échappements \u), un par scénario, nommés `<xx>-<slug>.json`. Aucune autre commande que Read/Write/Edit, aucun autre fichier modifié.

Les situations et leur ordre sont ceux des fichiers ANGLAIS déjà écrits et relus (`src/content/<slug>.json`). Lis chacun comme MODÈLE DE SCÈNE (répliques alternées interlocuteur / apprenant, même progression), puis écris la scène NATIVEMENT dans la langue cible : pas de traduction mot à mot, tournures idiomatiques, adaptées à la culture (politesse, vouvoiement/tutoiement, formules usuelles). Les champs `fr` peuvent s'inspirer du français des fichiers anglais mais doivent traduire TA phrase.

| slug | titre (fr) | icône | cefr | order | phrases |
|---|---|---|---|---|---|
| airport | À l'aéroport | ✈️ | A1 | 1 | 10 |
| restaurant | Au restaurant | 🍽️ | A1 | 2 | 10 |
| hotel | À l'hôtel | 🏨 | A1 | 3 | 10 |
| transport | Dans les transports | 🚆 | A1 | 4 | 10 |
| urgence | En cas de problème | 🆘 | A1 | 5 | 10 |
| market | Au marché | 🛒 | A2 | 10 | 12 |
| directions | Demander son chemin | 🧭 | A2 | 11 | 12 |
| aboutme | Parler de soi | 🙋 | A2 | 12 | 12 |
| doctor | Chez le médecin | 🩺 | B1 | 20 | 12 |
| rental | Louer un logement | 🏠 | B1 | 21 | 12 |
| complaint | Retard et réclamation | 🧾 | B1 | 22 | 12 |
| interview | Entretien d'embauche | 💼 | B2 | 30 | 12 |
| meeting | Réunion : donner son avis | 📊 | B2 | 31 | 12 |
| debate | Débat d'actualité | 🗣️ | B2 | 32 | 12 |
| negotiate | Négocier | 🤝 | C1 | 40 | 12 |
| talk | Exposé professionnel | 🎤 | C1 | 41 | 12 |
| humour | Humour et sous-entendus | 🎭 | C1 | 42 | 12 |
| nuance | Argumenter avec nuance | ⚖️ | C2 | 50 | 12 |
| book | Parler d'un livre ou d'un film | 📚 | C2 | 51 | 12 |
| register | Registres et expressions | 🎩 | C2 | 52 | 12 |

## Format d'un fichier
```json
{"id":"<xx>-<slug>","title":"<titre fr>","lang":"<xx>","icon":"<icône>","order":<n>,"cefr":"<niveau>","phrases":[
 {"id":"<xx>-<slug>-01","en":"<phrase dans la langue cible>","fr":"<traduction française naturelle>","audio":"<xx>-<slug>-01.mp3","hint":"<début de la phrase (environ 40 % des mots, ou des caractères si la langue n'a pas d'espaces) + …>","vocab":["<1 à 3 mots-clés, tels qu'ils apparaissent dans la phrase>"],"rom":"<transcription latine, SEULEMENT si la langue la demande>"}
]}
```
Le champ `en` contient la phrase dans la langue apprise (nom historique, ne pas le renommer). Ids de phrases `-01` à `-10` (A1) ou `-12`. Aucune phrase répétée entre scénarios.

## Niveau CECR strict (longueur en mots ; pour japonais et chinois, en caractères hors espaces)
- A1 : 3-7 mots (ja/zh : 5-14 car.), vocabulaire de survie, présent.
- A2 : 5-9 mots (ja/zh : 8-16), quotidien concret, passé/futur simples.
- B1 : 8-14 mots (ja/zh : 14-26), plusieurs temps, connecteurs, opinion et problème.
- B2 : 12-20 mots (ja/zh : 20-36), subordonnées, hypothèses, vocabulaire professionnel/abstrait.
- C1 : 15-25 mots (ja/zh : 28-48), structures complexes, euphémismes, sous-entendus, registre soutenu ou ironique.
- C2 : 20-35 mots (ja/zh : 36-64), très idiomatique, expressions figées, registres variés, concessions.
Les phrases doivent sonner comme un locuteur natif, jamais comme un manuel. La longueur moyenne doit croître d'un niveau à l'autre.

## Transcription (`rom`), uniquement si `rom: true` dans langs.json
Obligatoire sur CHAQUE phrase, en lettres latines lisibles par un francophone : japonais = romaji Hepburn (macrons autorisés) ; coréen = romanisation révisée ; chinois = pinyin avec marques de ton ; russe = translittération usuelle (ex. « Dobryï den' ») ; grec = translittération simple ; arabe = translittération simplifiée sans diacritiques savants ; hindi = translittération simplifiée. Arabe : texte non voyellé comme dans l'usage courant, arabe standard moderne.

## Rapport final
Une ligne : « 20 fichiers écrits ».
