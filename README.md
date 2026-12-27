# Bertie Battles

![The menu: the blue Shark hitched to Bertie on red dirt](docs/menu.jpg)

**Roos don't indicate.**

A 3D Android driving game about towing a retro pop-top called Bertie from Perth to Kalbarri behind a blue BYD Shark. That's 585 km of road trains, roos and unsolicited advice.

**[Download the latest APK](https://github.com/wufle/bertie-battles/releases/latest)** and open it on your phone. Android will ask you to allow the install, because it isn't from the Play Store.

## The trip

### 1. Pack the van

Fit twelve lots of gear into Bertie and keep the weight balanced. Gear snaps into the nearest gap. Pack badly and the van starts to sway at a lower speed.

![Packing gear into Bertie, seen from above](docs/pack.jpg)

### 2. Hitch up and get out of the court

Back the Shark onto the coupling, then tow out without hitting anything, driving on a garden or holding up the neighbours for too long. Tanya shouts directions, most of them wrong. Kerry thinks you're doing beautifully. The van steers like a real one in reverse: turn left and its tail goes right.

![Towing out of the driveway while Tanya and Kerry call out](docs/hitch.jpg)

Everything out there breaks the way it should. Letterboxes scatter bricks, signs and carport posts fold, fences buckle, garage doors cave in and parked cars crumple with their alarms going. Houses, light poles and big trees don't give way. Every hit stops you and dents the Shark or Bertie, the dents come with you on the drive, and enough of them end the trip in the driveway.

![A buckled garage door, a crumpled parked car, a flattened letterbox and a folded street sign](docs/hitch-smash.jpg)

### 3. Drive to Kalbarri

Overtake road trains, brake for roos, emus and cows, and wave at oncoming drivers. The Shark is a plug-in hybrid, so watch the battery as well as the tank and pull into a servo when you need to. Emily and Hannah are in the back seat, and they have opinions.

| | |
|---|---|
| ![A road train coming the other way](docs/drive-road-train.jpg) | ![Roos crossing in front of the Shark](docs/drive-roos.jpg) |
| ![Passing the pink lake at Hutt Lagoon](docs/drive-pink-lake.jpg) | ![Filling up at Shaz's Pies and Fuel](docs/servo.jpg) |

There are 18 real landmarks on the way, at roughly their true distance from Perth and on the side of the road they're really on, from King Neptune at Two Rocks to Red Bluff at Kalbarri. Some are really off the main road, so they've been moved beside it. Brown signs point them out.

| | |
|---|---|
| ![King Neptune beside the road at Two Rocks](docs/landmark-neptune.jpg) | ![Our Lady in Ara Coeli church at Northampton](docs/landmark-northampton.jpg) |

Get it wrong and it hurts. Panels crumple, glass flies, the van can swing round, tip over and break off the towbar, and a head-on ends the leg.

![A head-on crash, with the Shark's nose crushed and Bertie starting to swing](docs/drive-crash.jpg)

### 4. Park on Site 15

Reverse into the bay while the blokes watch from their chairs and comment. Every shunt costs dignity.

| | |
|---|---|
| ![Lining up for the bay as the blokes look on](docs/park.jpg) | ![Set up at camp](docs/camp.jpg) |

### 5. Down to Dongara

From Kalbarri, head 220 km back down the coast with the ocean on your right, fuel up at Geraldton, and pull into the tourist park at Dongara. You're shown Site 30 before you start, and a marker over the site keeps it in view. The last lot are still packing up, so stop anywhere out the front of reception first: Tanya goes in to pay while Emily and Hannah bolt for the bouncy pillow. Then follow the main road to the loop and pull up beside Ewald for a yarn. Leave when it ends, or you'll be there for another twenty minutes. Then back onto your site. It's 8 km/h in there and the park is awake: Ewald is rolling the cassette to the dump point, Vicki is handing out fresh pretzels, and there are grey nomads in dressing gowns, kids on bikes, a dog on a long lead, and a happy hour that keeps creeping onto the road. Stop for people and the park likes you more. Pull up near Vicki and a hot pretzel comes to your window. Speed, lean on the horn or tip a cassette and you'll be asked to leave. "Just Dongara" on the menu goes straight there.

![Rolling in, with the first stop marked outside reception](docs/dongara-arrive.jpg)

![Tanya off to pay, with the girls running for the bouncy pillow](docs/dongara-reception.jpg)

![A yarn with Ewald on the loop](docs/dongara-loop.jpg)

![Vicki offering pretzels and Ewald rolling the cassette, with happy hour behind them](docs/dongara.jpg)

| | |
|---|---|
| ![Ewald and Vicki up close](docs/dongara-couple.jpg) | ![The park from above, with the cabins, the loop and the sea](docs/dongara-park.jpg) |

### The driver's seat

Turn this on from the menu to hitch, drive and park from behind the wheel. There's no view from above and no guide lines, just the windscreen, two working mirrors and a reversing camera for hitching up. Drag the view to turn your head, or tap Look back when you're reversing. Tap a mirror to make it bigger or put it away. The cabin is modelled on the real Shark 6, and Emily and Hannah are in the back. Tap them to settle them. Faster drivers come up behind you, so check before you pull out.

| | |
|---|---|
| ![Behind the wheel, with Bertie in both mirrors and a road train coming](docs/seat.jpg) | ![Looking back past Emily and Hannah at Bertie](docs/seat-back.jpg) |

Hitch up, drive to Kalbarri and park this way, in any order, and you're crowned Caravan Park King.

### The Shed

Every stage pays cash. Spend it on ten upgrades, from a bull bar and light bar to flamingos.

![Choosing a bull bar in The Shed](docs/shed.jpg)

## Playing with a controller

Plug in a PlayStation controller, or pair it over Bluetooth, and the game shows what every button does. Choose **Use the controller** and the on-screen buttons go away. Choose **Stick with touch** and nothing changes. You can switch at any time from the menu or the pause card, touching the screen brings the on-screen buttons back, and unplugging it pauses the game.

![What the buttons do, shown when a controller is connected](docs/controller.jpg)

## Updates

When the app opens it asks GitHub whether there's a newer release, and offers a link on the menu if there is. It sends nothing about you or your game, and if you're offline it says nothing.

## Build

```
npm install
node build.mjs          # dist/index.html, the whole game in one file
bash android/build.sh   # dist/BertieBattles.apk
```

`android/build.sh` needs a JDK, `aapt`, `zipalign`, `apksigner` and the `android-framework-res` package, plus `ANDROID_JAR` (an Android 15 class jar) and `R8_JAR`.

The signing key is not in this repository. Put `bertie.keystore` in `android/` before building, or the build makes a new key and the APK won't install over an earlier one.

## Test

`node test/play.mjs test/flow.mjs` plays the built game in headless Chrome. Other scripts: `pack`, `packsloppy`, `hitch`, `hitchbad`, `tanya`, `talk`, `steer`, `servo`, `horn`, `hitchkerry`, `drive`, `park`, `shed`, `drivemods`, and `crash` (pick one with `W=truck`, `car`, `side`, `vanside`, `rear`, `reartruck`, `roo`, `emu`, `cow`, `bush` or `sway`). `smash` rams one of everything in the street (`PART=0`, `1` or `2`, or `N=car` for one thing). `dongarajobs` does the reception stop and Ewald's yarn, with kids riding round the stopped rig (`LONG=1`, `SKIP=1`, or `SPOTS=1` for stopping all over the front of reception), `dongaracrew` (walkers must clear the road by themselves, `SEED=0` to `2`), `annoy` (pausing at the wrong moment, slow readers, double taps, `PART=ends`, `read`, `right` or `taps`), `monkey` (random mashing, `STAGE=` and `SEED=`), `settings` (the settings page and resetting progress), `smooth` (the picture adjusting itself to slower devices, and late frames not making Bertie lurch), `padlook` (the controller's right stick camera and gentle trigger, `STAGE=`), `roadflash` (roads not flashing in the distance), `wheel` (the sliding steering wheel and its tip), `bikes` (kids on bikes staying out of the way while you back in), `montage` (the camera's look round the park during a yarn). `sights` drives past every landmark (`PART=0`, `1` or `2` for a third of them). `south` drives the leg down to Dongara, `dongara` plays the park (`FAST=1`, `RUDE=1` or `RAM=1` for bad behaviour), `dongarasmash` runs into things there, `vicki` checks Ewald and Vicki, and `update` tests the check for a newer version. `pad` plays every stage with a pretend controller (`PART=menu`, `pack`, `hitch`, `drive`, `park`, `seat` or `maps` for one part). `seat` checks the driver's seat option and the crowning, and `SEAT=1` runs any other script from behind the wheel. Screenshots go to `/tmp`.

## Where things are

- `src/models/`: the Shark, Bertie, upgrades and roadside props, all built in code
- `src/pack.js`, `src/hitch.js`, `src/drive.js`, `src/park.js`, `src/dongara.js`: the stages
- `src/street.js`, `src/models/street.js`: the street in the hitching stage
- `src/models/garden.js`, `src/models/camp.js`: the park's greenery, gravel and the street over the hedge, and the tents and camper trailers
- `src/tourist.js`, `src/models/tourist.js`: the layout of the Dongara park, and everything and everyone in it
- `src/models/couple.js`: Ewald, Vicki and the pretzels
- `src/pad.js`: game controllers, including phones that mix up a PlayStation controller's buttons
- `src/update.js`: the check for a newer release
- `src/talk.js`: speech bubble placement, and Emily and Hannah in the back seat
- `src/cab.js`: the driver's seat, its mirrors and the reversing camera
- `src/cabin.js`: the Shark's interior, and Emily and Hannah
- `src/models/landmarks.js`: the landmarks, where they go and what the captions say
- `src/break.js`: what bends, cracks and smashes in the hitching stage
- `src/crash.js`: dents, debris, smoke, skid marks and tumbling
- `src/power.js`: hybrid battery and petrol, the gauges, and filling up at a servo
- `src/world.js`: road, sky and scenery from Perth to Kalbarri
- `android/`: the app wrapper
- `docs/`: the screenshots above, all taken from the game
