# APOGEE

A browser spaceflight game in English, built with Three.js, WebGL 2 and Web Audio. [Play on GitHub Pages](https://0xnikter.github.io/apogee/) or [open the Vercel build](https://apogee-sim.vercel.app/).

Choose Falcon 9, SLS Block 1 or Soyuz-2.1a and a launch site. Follow the ascent, fly in orbit and select **Approach ISS → Engage jump**. Align with the cyan ring or switch on **Autopilot**. Choose **Enter ISS** after docking. You can float through the modules, take shortcuts to a hatch and look down at Earth through Cupola.

Open **Navigation** for Mars, the other planets, the Moon, a Starlink train and the red Roadster. Connect to the fictional Sentinel satellite to unlock pulse effects and a drone encounter at Helix Citadel.

## Helix Run

[Play the daily mission](https://0xnikter.github.io/apogee/?run=helix) or press **G**. Take the courier through six of ten cyan gates and survive 60 seconds. Drag, steer with WASD or tap the cyan diamond. Tap a drone to intercept it or steer near it and fire with Space. Red marks predict where a pulse will land. Clear the marked area to dodge.

Every UTC day has a seeded course. Gates give 100 points and drones give 150. A successful dodge earns 25. An unbroken chain adds up to 100 per event. Extraction adds three points for every remaining shield unit. Your best score stays on this browser. Challenge links contain the day and the score to beat. These are informal challenges, with no verified ranking.

## Controls

| Input | Action |
| --- | --- |
| Space | Launch or primary action |
| Drag | Look around the cockpit or station, orbit the exterior camera |
| Wheel or pinch | Zoom outside |
| Double-click or double-tap | Center the camera |
| W / S | Orbital speed, forward and reverse near an object, vertical alignment while docking |
| A / D | Turn in orbit or strafe near objects |
| Q / E | Descend and ascend |
| C / M / H | Camera, navigation, hide instruments |
| J / R | Plot a Deep Space jump or open pilot radar in free flight |
| G | Open the Helix Run briefing |
| P / T | Pause or change simulation speed |
| Tap or click | Fire a pulse after linking to Sentinel |

The game includes touch controls. Use the settings panel to reduce graphics quality or adjust audio. A current WebGL 2 browser is required.

## World builder and multiplayer

Choose **Navigation → World builder** to make a planet, preview its surface, atmosphere, size and rings, and save it locally. Select **Share with other pilots** to publish a planet. To remove it from the shared universe, edit it in the same browser and clear the checkbox. Export and import move private copies of planet definitions as JSON. Imports receive new IDs and never take over someone else's shared planet.

The two production origins use one Neon Postgres backend. Shared planet definitions and nearby pilots refresh about every three seconds during flight. Navigation lists up to 200 recent shared worlds. Radar lists up to 48 pilots. The outer ring shows other destinations. The inner area shows nearby contacts in a relative formation view. Up to six other ships appear in free flight.

Select **Deep Space → Engage jump** to skip the countdown. Open **Radar** in free flight to change between Dragon, Orion and Soyuz MS. Select a contact and choose **Rendezvous** to plot a route to that sector or **Approach** to fly in formation. A second pilot can accept a **Challenge** within 30 seconds. Only paired pilots play in a duel. Tap the rival or aim at center with WASD and press Space. Five hits take down a shield. Duels last up to two minutes. The server validates hits, limits movement and fire rate, and awards 5 XP per hit plus 50 XP for depleting the opponent’s shields. Each 100 XP advances a level. The client polls the match about every 360 ms plus network delays. This is a casual game with approximate position interpolation. Local bot fights and Helix Run are separate from duel XP.

A random browser ID determines world ownership. The database retains its SHA-256 digest, the last flight time, destination, ship, coarse coordinates, XP and challenge state. Other pilots can see a short callsign derived from the digest, the sector, selected ship, relative position and XP. Active pilots expire after 30 seconds without a flight update. Total played counts browser profiles that launched, including test flights. Clearing storage or using another device creates another pilot and loses edit access to existing shared worlds.

## Development

Use Node.js 22 or newer and Python 3 for the static preview.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:8412/ for local play. This preview keeps network features off. Run `npx playwright install webkit` and install Google Chrome before `npm test`. Browser tests run on the local site and do not write to the live database.

* `src/main.js` contains the flight states, destinations, editor and input handling.
* `src/world.js` renders the sky, planets, terrain, transition between stages and orbital scenes.
* `src/run.js` and `src/shipyard.js` implement the daily challenge, courier and convoy. `src/horizon.js` draws a curved Earth using georeferenced textures. `src/radar.js` and `lib/arena.js` handle radar and server-side duel rules.
* `src/models.js` and `src/interiors.js` build the spacecraft and traversable modules.
* `src/network.js` handles presence and synchronization. `api/sync.js` is the Vercel endpoint. Keep database credentials on the server.
* `docs/` contains the deployable static build. Rebuild and commit it after changing the JavaScript. GitHub Pages serves the main branch from this directory.
* `db/001.sql` initializes the schema once on an empty installation. Apply db/002.sql next for duel support. Give the runtime role schema usage, select/insert/update on pilots and select/insert/update/delete on worlds. Set DATABASE_URL as a sensitive production variable on Vercel. Forks must configure their own allowed origin and API address.

The preflight artwork is static. Launch, orbital objects, cabins and station movement use live 3D geometry. The simulation compresses distance, time and orbital dynamics. Ground views are representative and station interiors cover a reconstructed route through five modules. The launcher and cockpit models are artistic approximations. The program is intended for play.

See [asset credits](docs/credits.txt) and [launch illustration prompts](ART.md).
