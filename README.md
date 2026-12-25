# Bertie Battles

![The menu: the blue Shark hitched to Bertie on red dirt](docs/menu.jpg)

**Roos don't indicate.**

A 3D Android driving game about towing a retro pop-top called Bertie from Perth to Kalbarri behind a blue BYD Shark. That's 585 km of road trains, roos and unsolicited advice.

## The trip

### 1. Pack the van

Fit twelve lots of gear into Bertie and keep the weight balanced. Gear snaps into the nearest gap. Pack badly and the van starts to sway at a lower speed.

![Packing gear into Bertie, seen from above](docs/pack.jpg)

### 2. Hitch up and get out of the court

Back the Shark onto the coupling, then tow out without hitting anything, driving on a garden or holding up the neighbours for too long. Tanya shouts directions, most of them wrong. Kerry thinks you're doing beautifully. The van steers like a real one in reverse: turn left and its tail goes right.

![Towing out of the driveway while Tanya and Kerry call out](docs/hitch.jpg)

### 3. Drive to Kalbarri

Overtake road trains, brake for roos, emus and cows, and wave at oncoming drivers. The Shark is a plug-in hybrid, so watch the battery as well as the tank and pull into a servo when you need to. Emily and Hannah are in the back seat, and they have opinions.

| | |
|---|---|
| ![A road train coming the other way](docs/drive-road-train.jpg) | ![Roos crossing in front of the Shark](docs/drive-roos.jpg) |
| ![Passing the pink lake at Hutt Lagoon](docs/drive-pink-lake.jpg) | ![Filling up at Shaz's Pies and Fuel](docs/servo.jpg) |

Get it wrong and it hurts. Panels crumple, glass flies, the van can swing round, tip over and break off the towbar, and a head-on ends the leg.

![A head-on crash, with the Shark's nose crushed and Bertie starting to swing](docs/drive-crash.jpg)

### 4. Park on Site 15

Reverse into the bay while the blokes watch from their chairs and comment. Every shunt costs dignity.

| | |
|---|---|
| ![Lining up for the bay as the blokes look on](docs/park.jpg) | ![Set up at camp](docs/camp.jpg) |

### The Shed

Every stage pays cash. Spend it on ten upgrades, from a bull bar and light bar to flamingos.

![Choosing a bull bar in The Shed](docs/shed.jpg)

## Build

```
npm install
node build.mjs          # dist/index.html, the whole game in one file
bash android/build.sh   # dist/BertieBattles.apk
```

`android/build.sh` needs a JDK, `aapt`, `zipalign`, `apksigner` and the `android-framework-res` package, plus `ANDROID_JAR` (an Android 15 class jar) and `R8_JAR`.

The signing key is not in this repository. Put `bertie.keystore` in `android/` before building, or the build makes a new key and the APK won't install over an earlier one.

## Test

`node test/play.mjs test/flow.mjs` plays the built game in headless Chrome. Other scripts: `pack`, `packsloppy`, `hitch`, `hitchbad`, `tanya`, `talk`, `steer`, `servo`, `horn`, `hitchkerry`, `drive`, `park`, `shed`, `drivemods`, and `crash` (pick one with `W=truck`, `car`, `side`, `vanside`, `rear`, `reartruck`, `roo`, `emu`, `cow`, `bush` or `sway`). Screenshots go to `/tmp`.

## Where things are

- `src/models/`: the Shark, Bertie, upgrades and roadside props, all built in code
- `src/pack.js`, `src/hitch.js`, `src/drive.js`, `src/park.js`: the four stages
- `src/street.js`, `src/models/street.js`: the street in the hitching stage
- `src/talk.js`: speech bubble placement, and Emily and Hannah in the back seat
- `src/crash.js`: dents, debris, smoke, skid marks and tumbling
- `src/power.js`: hybrid battery and petrol, the gauges, and filling up at a servo
- `src/world.js`: road, sky and scenery from Perth to Kalbarri
- `android/`: the app wrapper
- `docs/`: the screenshots above, all taken from the game
