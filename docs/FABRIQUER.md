# Fabriquer l'appli

Testé sous Linux (Ubuntu ou Debian). Pas besoin d'Android Studio.

```bash
sudo apt install default-jdk aapt zipalign apksigner dalvik-exchange libandroid-23-java
bash appli/construire.sh
```

L'APK arrive dans `appli/sortie/TeamPvP.apk`.

## La clé de signature

Android accepte une mise à jour seulement si elle a **la même clé** que l'ancienne version.

- Il faut 2 fichiers dans `appli/` : `cle.jks` et `cle.txt` (le mot de passe).
- **Ne les mets jamais sur GitHub.** Le fichier `.gitignore` les bloque déjà.
- Sans eux, le script crée une nouvelle clé. Il faudra alors désinstaller l'ancienne appli.

## Changer la méta

1. Mets les nouveaux classements dans `donnees/force.py`, et les teams dans `donnees/equipes_meta.json`.
2. Lance `python3 donnees/force.py`, puis `python3 donnees/appliquer.py 31/12/2026`.
3. Refabrique l'APK.

## Envoyer une mise à jour à ceux qui ont l'appli

À partir de la 4.7, l'appli Android lit `telecharger/maj.json` à chaque lancement.

- Nouvelle méta seulement : `python3 donnees/publier.py`, puis envoie sur GitHub.
- Nouvelle version aussi : `python3 donnees/publier.py --apk 38 5.1 https://github.com/NanaB007/team-pvp/raw/main/telecharger/TeamPvP-5.1.apk "Une nouveauté"`.

Le script compare avec les données de la 4.7. Il les prend tout seul dans l'historique du projet.

## Sortir une version

1. Dans `appli/AndroidManifest.xml`, augmente `versionCode` et `versionName`.
2. Dans `appli/interface.html`, change le texte de `quoiDeNeuf()`.
3. Refabrique, teste sur un téléphone, puis complète `CHANGELOG.md`.
4. Relance `python3 iphone/fabriquer.py` pour l'iPhone, et `python3 donnees/publier.py` pour la mise à jour.
