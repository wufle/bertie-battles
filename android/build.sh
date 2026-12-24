#!/bin/bash
# Builds BertieBattles.apk without the full Android SDK.
# Needs: aapt, zipalign, apksigner, a JDK, plus ANDROID_JAR and R8_JAR paths.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:=/home/user/dl/aa.jar}" "${R8_JAR:=/home/user/dl/r8.jar}"
KEY="${KEY:-bertie.keystore}"; PASS="${PASS:-bertiebattles}"
rm -rf out; mkdir -p out/classes out/dex assets
cp ../dist/index.html assets/index.html
javac -nowarn --release 8 -cp "$ANDROID_JAR" -d out/classes $(find src -name "*.java")
java -cp "$R8_JAR" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --lib "$(dirname "$(dirname "$(readlink -f "$(which javac)")")")" --output out/dex $(find out/classes -name '*.class')
aapt package -f -M AndroidManifest.xml -S res -A assets -I "${ANDROID_RES:-/usr/share/android-framework-res/framework-res.apk}" -F out/raw.apk
(cd out/dex && aapt add ../raw.apk classes.dex)
zipalign -f -p 4 out/raw.apk out/aligned.apk
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -keypass "$PASS" -alias bertie \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Bertie Battles"
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --out ../dist/BertieBattles.apk out/aligned.apk
apksigner verify --verbose ../dist/BertieBattles.apk | head -4
