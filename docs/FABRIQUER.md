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

1. Modifie `donnees/meta_pvp.json` (classement des persos) ou `donnees/equipes_meta.json` (teams).
2. Lance `python3 donnees/appliquer.py 26/12/2026`.
3. Refabrique l'APK.

## Sortir une version

1. Dans `appli/AndroidManifest.xml`, augmente `versionCode` et `versionName`.
2. Dans `appli/interface.html`, change le texte de `quoiDeNeuf()`.
3. Refabrique, teste sur un téléphone, puis complète `CHANGELOG.md`.
