# Bertie Battles

A 3D Android driving game: a blue BYD Shark, a retro pop-top called Bertie, and 585 km of road to Kalbarri.

Pack the van, dodge road trains and roos on the way up, then back onto Site 15 while the blokes watch. Each stage pays cash for upgrades in The Shed.

## Build

```
npm install
node build.mjs          # dist/index.html, the whole game in one file
bash android/build.sh   # dist/BertieBattles.apk
```

`android/build.sh` needs a JDK, `aapt`, `zipalign`, `apksigner` and the `android-framework-res` package, plus `ANDROID_JAR` (an Android 15 class jar) and `R8_JAR`.

The signing key is not in this repository. Put `bertie.keystore` in `android/` before building, or the build makes a new key and the APK won't install over an earlier one.

## Test

`node test/play.mjs test/flow.mjs` plays the built game in headless Chrome. Other scripts: `pack`, `drive`, `park`, `shed`. Screenshots go to `/tmp`.

## Layout

- `src/models/`: the Shark, Bertie, upgrades and roadside props, all built in code
- `src/pack.js`, `src/drive.js`, `src/park.js`: the three stages
- `src/world.js`: road, sky and scenery from Perth to Kalbarri
- `android/`: the app wrapper
