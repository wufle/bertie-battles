# Bertie Battles

A 3D Android driving game: a blue BYD Shark, a retro pop-top called Bertie, and 585 km of road to Kalbarri.

Pack the van, hitch up and tow out of the court without upsetting the neighbours, dodge road trains and roos on the way up, then back onto Site 15 while the blokes watch. Each stage pays cash for upgrades in The Shed.

## Build

```
npm install
node build.mjs          # dist/index.html, the whole game in one file
bash android/build.sh   # dist/BertieBattles.apk
```

`android/build.sh` needs a JDK, `aapt`, `zipalign`, `apksigner` and the `android-framework-res` package, plus `ANDROID_JAR` (an Android 15 class jar) and `R8_JAR`.

The signing key is not in this repository. Put `bertie.keystore` in `android/` before building, or the build makes a new key and the APK won't install over an earlier one.

## Test

`node test/play.mjs test/flow.mjs` plays the built game in headless Chrome. other scripts: `pack`, `packsloppy`, `hitch`, `hitchbad`, `tanya`, `talk`, `steer`, `servo`, `horn`, `hitchkerry`, `drive`, `park`, `shed`, `drivemods`. Screenshots go to `/tmp`.

## Layout

- `src/models/`: the Shark, Bertie, upgrades and roadside props, all built in code
- `src/pack.js`, `src/hitch.js`, `src/drive.js`, `src/park.js`: the four stages
- `src/street.js`, `src/models/street.js`: the street in the hitching stage
- `src/talk.js`: speech bubble placement, and Emily and Hannah in the back seat
- `src/power.js`: hybrid battery and petrol, the gauges, and filling up at a servo
- `src/world.js`: road, sky and scenery from Perth to Kalbarri
- `android/`: the app wrapper
