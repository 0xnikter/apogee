# APOGEE

A browser spaceflight game in English, built with Three.js, WebGL 2 and Web Audio. [Play on GitHub Pages](https://0xnikter.github.io/apogee/) or [open the Vercel build](https://apogee-sim.vercel.app/). [Follow @0xnick__ on X](https://x.com/0xnick__).

## Unreal Engine edition

[Build the Apple Silicon game](Unreal/README.md) with Unreal Engine 5.9. The native edition includes a four-seat listen server, spectator queue, station interior, planetary exploration, launch vehicles and a local Pixel Streaming experiment. It has a separate multiplayer session from the browser game.

## Play now

Select the ship name or use the arrows in the hangar. Try the [X-wing](https://apogee-sim.vercel.app/?craft=xwing), [Falcon](https://apogee-sim.vercel.app/?craft=falcon), [TIE](https://apogee-sim.vercel.app/?craft=tie) or [N-1](https://apogee-sim.vercel.app/?craft=n1). Kestrel, Vesper and Atlas offer custom paint. Choose a speed, shield or agility upgrade. **Play online** joins an open battle. The default arena is Meridian. Choose the arena name to switch to Earth orbit, Mars frontier or Lunar eclipse. If someone is already playing, the arena picker lists public rooms with the number of human pilots. **Friends → Create room** opens a private match and a link for friends. Guests can start instantly. **Sign in → Create a pilot** saves online XP and equipment across browsers. There is no email recovery.

Up to eight pilots fly in each room. Labeled bots fill the field until five ships are flying and give way to new arrivals. Steer into range, hold fire and keep moving. The first to 10 eliminations or the leader after three minutes wins. Human kills earn 20 XP, bots 10 and winning 50. Every 100 XP advances a level. Bot practice works offline after the assets have loaded and awards no account XP. Ships, towers and water are solid in Meridian. Towers block shots. Collisions with the station in orbit or another ship also destroy your hull. A respawn gives two seconds of protection.

## Caldera pit crew

[Inspect the pilot and the droids](https://apogee-sim.vercel.app/?world=dust&crew=1) or choose **Caldera → Explore → Meet the pit crew** near the starting flags. Select **Next** or press **N** to cycle between Ash, Switch, Brass and Mote. **Ride** returns to the hoverbike. **C** switches to the rider’s viewpoint. Mote follows your bike while Switch and Brass stay at the workshop. The mechanics are local scenery. Other players ride in the shared world.

## Night chase

[Start the browser pursuit](https://apogee-sim.vercel.app/?chase=1) from **Night chase**. Trace the courier through Skyline, Transit Row and Floodgate. Follow the altitude cues using **↑ ↓** or **E Q**. Keep the courier ahead and in view for nine seconds in each district. The stabilizer holds cruise speed. Use **W** to close the gap, **S** to drop back and **A D** to steer around traffic. The closer you fly, the faster the courier goes. A crash costs time and resets the current leg. Losing signal altogether ends the chase.

**G** or **Assist** flies a guided pass. The game saves a personal best on this device for manual runs. Use **H** for a clean screen and **C** for cockpit view. Tap **Explore** or press **X** to leave the pursuit. [Night free roam](https://apogee-sim.vercel.app/?world=metro&night=1) has a separate pilot list from sunset Meridian. Pilot positions are shared. Each player runs their own courier challenge.

## Invite and record

Choose **Friends → Create room** for a private match. Use **Invite on X** to prepare a draft with the room link and an optional friend’s handle. Anyone with the link can join. Share the public live arena if you want to keep a room private.

In a supported browser, press **T** or tap the video button to record. Tap it again to preview your highlight. Keep a local copy with **Save** before reloading. The game retains up to three short cuts in the current tab. Recordings include game effects when supported and exclude microphone audio. After a match, open **Share result** or **Highlights** for a recap. X opens a text draft. Add your saved file in the composer.

These independent fan models use [film design references](Unreal/CREDITS.md#visual-references), estimated proportions and shared flight classes. Their exterior geometry loads on demand. Cockpit instruments and collision distances follow Apogee rules. Caldera and Pelagos retain their local vehicles.

## Live arena

[Join or watch the public event](https://apogee-sim.vercel.app/?live=1) or choose **Arena → Live arena**. This optional, unranked Meridian room gives four humans the controls. Any open slots are filled with bots. **Watch only** lets you follow a pilot without joining the line. Use the arrow buttons or left and right keys to switch pilots. Watchers can join the queue at any time.

When all four seats are taken, **Join queue** shows your position and the number waiting. Keep the tab visible. Pilot controls become available automatically when a seat opens. The server promotes the next pilot on exit or after 14 seconds without a heartbeat. At each new round, pilots with the longest continuous turns move to the back as needed. One account or guest ID has a single position. A new play tab takes over that position. Queue entries and game state use one private, transient event row. Regular matches, ranked XP and free roam are separate.

The browser draws the selected ship from server state. Watchers receive a read-only snapshot and can look around. The game does not provision GPU streams. The queue is capped at 252 waiting entries as a storage guard. This cap is not a measured traffic capacity.

## Open worlds

Start with **Free roam** or **Worlds**. Pick a [Caldera hoverbike](https://apogee-sim.vercel.app/?world=dust), [Meridian interceptor](https://apogee-sim.vercel.app/?world=metro) or [Pelagos submersible](https://apogee-sim.vercel.app/?world=tide). Each of the three ship slots and the selected paint in the hangar also change your surface vehicle. Terrain streams as you move.

* **Play together.** Select the pilot count below the radar. Invite a friend to the same public world. Use **Meet** to approach a pilot before taking a contract or **Track** to follow them. Send a short radio message to nearby pilots. Select the same story and work at a terminal together. One pilot can tune the first dial and another can finish the others. Both press **Transmit**. Each pilot keeps an independent checkpoint. Free roam uses local vehicle collisions and has no competitive damage awards. For combat enter the arena.
* **Try a mission.** In Caldera select **Explore → The lost convoy**. Drive to Kite Market along the route on the radar, or press **Guide**. Steering cancels guidance. Dock, exit, walk to the lit terminal, select **Connect** and rotate the needles onto the orange markers. Transmit, board again, and take off. The remaining stages involve scanning at low speed, field work and transport. Each world has its own story and a five-stop supply run. Local credits unlock faster charging at 150 CR. Contracts, credits and charging upgrades stay in this browser on this domain. Account XP comes from combat.
* **Explore freely.** Track a landing site or travel to its approach from **Explore**. Land on clear ground, walk, jump, board and depart. Use **Escape → Recover vehicle** if stranded. Fast travel pauses during contracts. **M** switches worlds. Return to the hangar to change gear.
* **Race.** Select **Explore → Time trial**. Reach 14 gates and land automatically. A crash or missed gate costs three seconds. Guided flights are unranked. Ranked times come from clients with a server elapsed-time check. Leaderboards are meant for friendly competition.

| Input | Arena and Worlds |
| --- | --- |
| W / S | Accelerate or brake, reverse in free roam |
| A / D or left / right | Steer |
| Up / down or E / Q | Rise or descend in free roam, pitch in races and battles |
| Drag / L / Y | Look independently, recenter, lock or release the view |
| Space | Land, depart, jump on foot, or fire in battle |
| F in Worlds | Exit, board, or use a nearby terminal |
| Shift or wheel | Boost or adjust cruise throttle |
| C / H | Toggle first person or hide instruments |
| R / B | Expand the radar or see pilots and scores |
| Esc / M / J | Flight menu, travel, contracts in Worlds |
| G / X / K in Worlds | Toggle guidance, leave a trial, flyby view |

On a touchscreen use the stick for movement. Swipe the view to look around and use the right-hand controls for boost and altitude. Double-tap to return from cinema mode.

## Launch and exploration

Choose **Launch** to pick Falcon 9, SLS Block 1 or Soyuz-2.1a and a launch site. Follow the ascent, fly in orbit and select **Approach ISS → Engage jump**. Align with the cyan ring or switch on **Autopilot**. Choose **Enter ISS** after docking. You can float through the modules, take shortcuts to a hatch and look down at Earth through Cupola.

Open **Navigation** for Mars, the other planets, the Moon, a Starlink train and the red Roadster. Connect to the fictional Sentinel satellite to unlock pulse effects and a drone encounter at Helix Citadel.

## Helix Run

[Play the daily mission](https://0xnikter.github.io/apogee/?run=helix) or press **G**. Take the courier through six of ten cyan gates and survive 60 seconds. Drag, steer with WASD or tap the cyan diamond. Tap a drone to intercept it or steer near it and fire with Space. Red marks predict where a pulse will land. Clear the marked area to dodge.

Every UTC day has a seeded course. Gates give 100 points and drones give 150. A successful dodge earns 25. An unbroken chain adds up to 100 per event. Extraction adds three points for every remaining shield unit. Your best score stays on this browser. Challenge links contain the day and the score to beat. These are informal challenges, with no verified ranking.

## Launch and exploration controls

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

The two production origins use one Neon Postgres backend. Open worlds use a separate presence channel. When other pilots are present, clients publish about every 300 ms, interpolate nearby movement and expire missing contacts after 4.5 seconds. An isolated pilot polls more slowly. Each update returns up to 32 nearby pilots. This is a soft limit on visible contacts. The hosting cost depends on traffic, function calls and database activity. No GPU instance is required. Position, vehicle, walking state, contract type, active radio channel and preset short messages are shared in the open world. No arbitrary chat text is sent.

In Solar System flight, shared planet definitions and nearby pilots refresh about every three seconds. Navigation lists up to 200 recent shared worlds. Radar lists up to 48 pilots. The outer ring shows other destinations. The inner area shows nearby contacts in a relative formation view. Up to six other ships appear in free flight.

Select **Deep Space → Engage jump** to skip the countdown. Open **Radar** in free flight to change between Dragon, Orion and Soyuz MS. Select a contact and choose **Rendezvous** to plot a route to that sector or **Approach** to fly in formation. A second pilot can accept a **Challenge** within 30 seconds. Only paired pilots play in a duel. Tap the rival or aim at center with WASD and press Space. Five hits take down a shield. Duels last up to two minutes. The server validates hits, limits movement and fire rate, and awards 5 XP per hit plus 50 XP for depleting the opponent’s shields. Each 100 XP advances a level. The client polls the match about every 360 ms plus network delays. This is a casual game with approximate position interpolation. Local bot fights and Helix Run are separate from duel XP.

Guest play uses a random browser ID. A registered pilot uses a callsign, a salted scrypt passphrase hash and a 30-day session. Callsigns and race results may be visible to others. Sessions and guest IDs are stored in the browser. The server stores hashed session tokens. Registering transfers guest progress and published worlds to the new account. The database retains its SHA-256 digest, the last flight time, destination, ship, coarse coordinates, XP and challenge state. Other pilots can see a short callsign derived from the digest, the sector, selected ship, relative position and XP. Active pilots expire after 30 seconds without a flight update. Total played counts browser profiles that launched, including test flights. Clearing browser storage loses a guest’s edit access. Registered pilots can sign back in.

## Development

Use Node.js 22 or newer and Python 3 for the static preview.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:8412/ for local play. This preview keeps network features off. Run `npx playwright install webkit` and install Google Chrome before `npm test`. Browser tests run on the local site and do not write to the live database.

* `src/bridge.js` manages the hangar, login, room selection and travel. `src/pilot.js`, `src/instruments.js`, `src/canopy.js` and `src/stellar.js` handle controls, cameras and rendering.
* `src/battle.js` predicts the local ship. The server simulates 25 ms steps in `lib/matchPhysics.js` and exchanges snapshots over HTTP, normally about five requests per second per active pilot. It uses a row lock per room. Network delay affects precision. This is a small-room deployment. Load-test and budget for database writes and function calls before a large event.
* `lib/handling.js` provides progressive input and angular velocity. `src/rig.js` keeps the horizon level and supports independent look. `src/explore.js`, `src/wayfinding.js`, `src/expedition.js` and `src/relay.js` cover vehicles, routes, missions and shared signals. `src/ports.js`, `src/rides.js` and `src/trails.js` render the hubs, vehicles, pilot and wakes. `src/roam.js` talks to `api/roam.js` using short-lived, reserved rows in the existing matches table.
* `src/course.js` loads individual worlds on demand. A surface module exports `buildSurface(scene, seed)` returning `points`, `height(x,z)`, `collide(position,radius)`, `update(position,seconds)`, optional `ceiling` and `dispose()`. Use Y up and start at (0,24,0) facing negative Z. Add a loader and menu entry, then allow the new course ID on the server and in SQL if you want shared scores.
* `src/main.js` contains the flight states, destinations, editor and input handling.
* `src/world.js` renders the sky, planets, terrain, transition between stages and orbital scenes.
* `src/run.js` and `src/shipyard.js` implement the daily challenge, courier and convoy. `src/horizon.js` draws a curved Earth using georeferenced textures. `src/radar.js` and `lib/arena.js` handle radar and server-side duel rules.
* `src/models.js` and `src/interiors.js` build the spacecraft and traversable modules.
* `src/network.js` handles presence and synchronization. `api/sync.js` is the Vercel endpoint. Keep database credentials on the server.
* `docs/` contains the deployable static build. Rebuild and commit it after changing the JavaScript. GitHub Pages serves the main branch from this directory.
* `db/001.sql` initializes the schema once on an empty installation. Apply 002 through 006 in order. Give the runtime role schema usage, select/insert/update on pilots, accounts and race_scores, and select/insert/update/delete on worlds, sessions, login_limits and matches. Set DATABASE_URL as a sensitive production variable on Vercel. Forks must configure their own allowed origin and API address.

Run `node --test --test-concurrency=1 tests/*.mjs` for physics and match logic. Its integration test requires a disposable local PostgreSQL database called apogee_match_test and the APOGEE_TEST_DATABASE environment variable. Use the migrations above first.

The hangar, flight models, launch pad, orbital objects, cabins, surfaces and station movement use live 3D geometry. The simulation compresses distance, time and orbital dynamics. Ground views are representative and station interiors cover a reconstructed route through five modules. The launcher and cockpit models are artistic approximations. The program is intended for play.

Music by Scott Buckley. [Starfire](https://www.scottbuckley.com.au/library/starfire/) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game uses a transcoded version and seeks to different cues. Include this credit when posting videos with music.

See [asset credits](docs/credits.txt) and [launch illustration prompts](ART.md).
