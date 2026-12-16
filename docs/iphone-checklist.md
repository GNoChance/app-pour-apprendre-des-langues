# Check-list iPhone (à faire à la main)

Prérequis : l'app servie en HTTPS (ex. Cloudflare Pages) ; iOS 16.4+ ; ouvrir dans Safari.

0. Ouvrir l'app **deux fois** avec du réseau avant le mode avion : les MP3 sont mis en cache au 2e lancement.
1. Partager → « Sur l'écran d'accueil », puis ouvrir l'app depuis l'icône (mode installé).
2. Premier tap sur « Jouer » : l'audio de la 1re phrase se lance (déverrouillage iOS).
3. Faire une session complète : le bilan XP s'affiche, des mots apparaissent dans « à revoir ».
4. Mode avion, fermer puis rouvrir l'app : l'accueil s'affiche, le XP est conservé, une session est rejouable avec l'audio.
5. Réglages → Exporter : le fichier JSON se télécharge ; Importer le même fichier : « Progression importée ».
6. Réglages → Importer un fichier quelconque (photo, texte) : message d'erreur, progression intacte.
7. Noter tout problème (audio muet, perte de données après quelques jours) dans une issue.
8. Session : bouton « Parler » (si présent) — accepter le micro ; dire la phrase : l'étape se valide si la reconnaissance la retrouve. Si le micro est refusé ou absent en mode installé, utiliser « Je l'ai dit » (normal).
9. Conversation IA (après `docs/comptes-setup.md`) : la réplique est lue à voix haute ; sinon, vérifier la synthèse vocale iOS et le réseau.
11. Changer de langue (🇬🇧 🇮🇹 🇪🇸) : un test de placement propre à chaque langue, voix et micro dans la bonne langue (la synthèse iOS doit avoir une voix italienne/espagnole installée).
10. Test de placement au tout premier lancement, tampon après 80 % sans aide, déblocage de l'étape suivante.
12. Compte : créer un compte (code d'invitation), jouer une étape, ouvrir l'appli sur un 2e appareil, se connecter : XP et tampons identiques. Mode avion : on joue quand même ; au retour du réseau la synchro rattrape.
13. Amis : ajouter un pseudo, accepter sur l'autre appareil, voir la fiche et le classement de la semaine.
