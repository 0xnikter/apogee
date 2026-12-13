# APOGEE

A browser spaceflight game in English, built with Three.js, WebGL 2 and Web Audio. [Play on GitHub Pages](https://0xnikter.github.io/apogee/) or [open the Vercel build](https://apogee-sim.vercel.app/).

Choose Falcon 9, SLS Block 1 or Soyuz-2.1a and a launch site. Follow the ascent, fly in orbit and select **Approach ISS**. Align with the cyan ring or switch on **Autopilot**. Choose **Enter ISS** after docking. You can float through the modules, take shortcuts to a hatch and look down at Earth through Cupola.

Open **Mission map** for Mars, the other planets, the Moon, a Starlink train and the red Roadster. Connect to the fictional Sentinel satellite to unlock pulse effects and a drone encounter at Helix Citadel.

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
| C / M / H | Camera, mission map, hide instruments |
| P / T | Pause or change simulation speed |
| Tap or click | Fire a pulse after linking to Sentinel |

The game includes touch controls. Use the settings panel to reduce graphics quality or adjust audio. A current WebGL 2 browser is required.

## World builder and multiplayer

Choose **Mission map → World builder** to make a planet, preview its surface, atmosphere, size and rings, and save it locally. Select **Share with other pilots** to publish a planet. To remove it from the shared universe, edit it in the same browser and clear the checkbox. Export and import move private copies of planet definitions as JSON. Imports receive new IDs and never take over someone else's shared planet.

The two production origins use one Neon Postgres backend. Shared planet definitions and nearby pilot markers refresh roughly every 5–6 seconds during a flight and 15–16 seconds on the pad. The map shows up to 200 recent shared worlds. Up to six nearby ships appear in free flight. The game interpolates a formation view from sparse position updates. Docking, interiors, combat and mission progress run locally.

A random browser ID determines world ownership. The database retains its SHA-256 digest, the last flight time, destination, ship and coarse coordinates. Active pilots expire after 30 seconds without a flight update. Total played counts browser profiles that launched, including test flights. Clearing storage or using another device creates another pilot and loses edit access to existing shared worlds.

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
* `src/models.js` and `src/interiors.js` build the spacecraft and traversable modules.
* `src/network.js` handles presence and synchronization. `api/sync.js` is the Vercel endpoint. Keep database credentials on the server.
* `docs/` contains the deployable static build. Rebuild and commit it after changing the JavaScript. GitHub Pages serves the main branch from this directory.
* `db/001.sql` initializes the schema once on an empty installation. Give the runtime role schema usage, select/insert/update on pilots and select/insert/update/delete on worlds. Set DATABASE_URL as a sensitive production variable on Vercel. Forks must configure their own allowed origin and API address.

The preflight artwork is static. Launch, orbital objects, cabins and station movement use live 3D geometry. The simulation compresses distance, time and orbital dynamics. Ground views are representative and station interiors cover a reconstructed route through five modules. The launcher and cockpit models are artistic approximations. The program is intended for play.

See [asset credits](docs/credits.txt) and [launch illustration prompts](ART.md).
