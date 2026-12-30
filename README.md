# Lumivo

> **Ton cinéma, allumé.**

Lumivo est une application de bureau pour regarder films, séries, animés et vidéos YouTube dans une seule
interface cinématique : découverte de contenus, bibliothèque, historique de lecture, téléchargements,
sous-titres personnalisables et présence Discord.

## Ce qu'elle fait
- **Découvrir** : catalogues films et séries (TMDB), tri par popularité, date ou note, filtres par genre.
- **Regarder** : lecteur intégré, reprise là où tu t'es arrêté, sous-titres, épisodes suivants.
- **Mon YouTube** : le vrai YouTube dans l'app, connecté à ton compte Google (accueil, abonnements, historique), avec un bloqueur de pubs intégré et des masquages au choix (Shorts, commentaires, suggestions).
- **Recherche YouTube** : recherche via l'API YouTube et lecture avec mini-lecteur flottant.
- **Bibliothèque** : favoris, historique, progression, téléchargements.
- **Discord Rich Presence** : titre, affiche, épisode et progression, appliqués immédiatement.
- **Personnalisation** : thème, couleur d'accent, arrondis, flou, lueur, police, barre latérale épinglée ou repliée, bandeau d'accueil, apparence des sous-titres, page de démarrage.
- **Mises à jour automatiques** via les Releases GitHub (voir `PUBLIER-UNE-MISE-A-JOUR.md`).

## Démarrer
```
npm install
npm run start        # lance l'app en développement
npm run dist:win     # crée l'installateur Windows
```
Au premier lancement, colle ton jeton TMDB (guide : `tmdb-tutorial.md`).

## Personnaliser le nom et le dépôt
Tout est dans `aurales.config.json` : `appName`, `tagline`, `githubRepo`.
(Le nom du fichier est conservé volontairement pour que les mises à jour déjà installées continuent de fonctionner.)

## Crédits et licence
Lumivo est dérivé du projet open source **Aurales** (Febsho/Aurales) et de **Streambert**, distribués sous
licence GPL-3.0. Cette licence s'applique donc aussi à Lumivo : voir `LICENSE` et `AURALES-LICENSE`.
Les films, séries et vidéos affichés appartiennent à leurs ayants droit ; l'app ne fournit aucun contenu.
