# Lumivo — version 0.6.1

## Direction produit

Lumivo est l'unique identité visible de l'application. L'interface combine la navigation cinématique et les traitements visuels Lumivo avec les fonctions médias éprouvées du projet de lecture d'origine.

## Inclus dans cette version

- Branding Lumivo dans l'application, l'écran de configuration, les fenêtres, le paquet Windows et les icônes.
- Navigation française : Accueil, Découvrir, Films, Séries & animés, Collection, Bibliothèque, Téléchargements et Paramètres.
- Pages catalogue Lumivo distinctes, avec tri par popularité, date et note.
- Style commun appliqué aux fiches médias, à la bibliothèque, aux téléchargements et aux paramètres.
- Thème sombre cinématique avec accent vert par défaut, cartes et surfaces vitrées.
- Activation des six langues déjà présentes dans le projet, avec le français comme langue de repli.
- Migration automatique des anciennes préférences locales vers l'espace de stockage Lumivo afin de préserver bibliothèque, progression et réglages.
- Discord Rich Presence avec identité Lumivo. L'activité « regarde » n'est envoyée que lorsque le lecteur fournit une position et une durée réelles ; la progression est recalculée à partir de la position vidéo. Le RPC repasse en navigation lorsque le lecteur se ferme.
- Watch Together non inclus dans le périmètre de cette version.

## Moteur de lecture

Les adaptateurs de sources, l'extraction des flux, les contrôles du lecteur, les sous-titres, la gestion des épisodes et les fonctions de téléchargement associées restent conservés dans les modules internes de lecture. Ils ne constituent pas une identité visible de l'application.

## Validation

- Syntaxe des 63 fichiers JavaScript/JSX vérifiée via transpilation TypeScript sans diagnostic.
- Fichiers JSON de configuration et traductions validés.
- Imports locaux vérifiés.
- Compilation Vite/Electron non validée : l'installation des dépendances npm a dépassé le délai disponible et le cache hors ligne ne contient pas tous les paquets. Aucun installateur Windows n'est donc fourni dans cette archive source.
- Le RPC doit encore être testé sur une session Windows avec Discord ouvert et un vrai flux vidéo.
