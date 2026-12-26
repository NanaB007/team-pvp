#!/bin/bash
# Fabrique l'APK sans Android Studio.
# Ubuntu/Debian : sudo apt install default-jdk aapt zipalign apksigner dalvik-exchange libandroid-23-java
# Cle de signature : cle.jks et son mot de passe dans cle.txt. Ces 2 fichiers restent sur TON ordinateur (jamais sur GitHub).
set -e
cd "$(dirname "$0")"; J=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
python3 assembler.py
rm -rf sortie; mkdir -p sortie/classes sortie/gen
aapt package -f -m -J sortie/gen -M AndroidManifest.xml -S res -I "$J"
javac -nowarn --release 8 -cp "$J" -d sortie/classes $(find src sortie/gen -name '*.java') 2>&1 | grep -v -E "Picked up|warning|^$|^Note" || true
dalvik-exchange --dex --min-sdk-version=24 --output=sortie/classes.dex sortie/classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$J" -0 arsc -0 webp -F sortie/a.apk
(cd sortie && aapt add a.apk classes.dex >/dev/null)
zipalign -p -f 4 sortie/a.apk sortie/b.apk
if [ ! -f cle.jks ]; then
  echo "Pas de cle : j'en cree une nouvelle. L'APK ne pourra PAS remplacer une version signee avec l'ancienne cle."
  head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > cle.txt
  keytool -genkeypair -keystore cle.jks -storepass:file cle.txt -keypass:file cle.txt -alias teampvp -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Team PvP"
fi
apksigner sign --ks cle.jks --ks-pass file:cle.txt --ks-key-alias teampvp --out sortie/TeamPvP.apk sortie/b.apk
apksigner verify --verbose --min-sdk-version 24 sortie/TeamPvP.apk | grep -E "Verif|v[123] "
echo "Pret : appli/sortie/TeamPvP.apk"
