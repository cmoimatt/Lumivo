# Mises à jour automatiques via GitHub

## 1. Une seule fois : relier l'app à ton dépôt
1. Crée un dépôt GitHub (ex. `cmoimatt/Lumivo`) et pousse-y ce dossier.
2. Ouvre `aurales.config.json` (c'est aussi là que tu changes le nom de l'app) et remplace `cmoimatt/Lumivo` par ton dépôt, avec la casse exacte :
   ```json
   { "githubRepo": "cmoimatt/Lumivo" }
   ```
   (Optionnel : mets la même adresse dans `repository.url` de `package.json`.)
3. Dans GitHub : *Settings › Actions › General › Workflow permissions* → « Read and write permissions ».

Ce fichier est lu à la fois par l'app (recherche de nouvelles versions) et par son processus principal
(qui n'accepte que les installateurs venant de CE dépôt).

## 2. À chaque nouvelle version
```
# 1. augmente "version" dans package.json (ex. 0.7.1), puis :
git add -A
git commit -m "Version 0.7.1"
git tag v0.7.1
git push && git push --tags
```
GitHub Actions compile alors l'installateur Windows et le publie dans *Releases* (onglet *Actions* pour suivre).

## 3. Côté utilisateur
Lumivo vérifie au démarrage (si « vérifier les mises à jour » est activé dans Paramètres › Mises à jour),
affiche une bannière, télécharge l'installateur puis le lance.

La toute première installation se fait à la main (le `.exe` de la première Release). Windows peut afficher
un avertissement SmartScreen tant que l'installateur n'est pas signé.
