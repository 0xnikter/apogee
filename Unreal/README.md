# APOGEE · Unreal Engine 5.9

A native C++ spaceflight game for Apple Silicon. Fly a rocket from the Florida coast, dock in low Earth orbit, explore station modules, land on four worlds and race or fight other pilots. The launch and flight paths are designed for short game sessions. All scenes are rendered in real time.

![Orbit with the station and Helix Citadel](Frames/Orbit.jpg)

## First flight

1. Open the Mac application. Select **Start at Cape Canaveral**, then **Space** to start the countdown. Use **B** before ignition to change rockets.
2. **C** switches between the chase camera and the cockpit. Move the mouse to look around. **L** centers the view. **K** skips the ascent.
3. In orbit, press **G** for an assisted approach to the station. When you are close, press **X** to enter. **F** collects mission data without leaving orbit.
4. Use **Tab** to change sectors. In Caldera, press **F** at low speed near the ground to park. Walk back to the bike and press **F** to board again.
5. Open **M** and select a waypoint. Fly five survey legs, slow down at the marked stop and press **F**. Completing a circuit earns 600 XP. XP and hangar settings are saved on the local Mac.

## Controls

| Input | Effect |
| --- | --- |
| W / S | Accelerate or reverse |
| A / D | Steer |
| E / Q or up / down | Climb or dive |
| Shift / Space | Boost or brake. Space jumps on foot |
| Mouse / L | Look around or reset view |
| C / H | Switch camera or hide all HUD elements |
| Tab / M | Navigation or tactical map |
| G | Fly towards the selected marker. Any steering input cancels assistance |
| B / J | Hangar or controls |
| F / X | Scan, park, board or interact / enter a nearby orbital gateway |
| Left click | Fire in a skirmish |
| P | Switch graphics between Eco, Balanced and Cinema |
| R / V | Recover during free flight or mute audio |
| Left / right as a spectator | Follow a different pilot |

Flight assist uses the direct route. It does not plan detours around obstacles. Take over near buildings or when approaching from outside the main corridor. The ISS interior uses manual movement.

## Graphics and browser play

Press **P** once from the default Balanced preset to enter **Eco**. The same setting appears under **Tab → Graphics**. Eco targets 30 fps with fewer effects and lighter shadows. Balanced and Cinema target 60 fps, with Cinema rendering at full window resolution. Menus are limited to 30 fps. A solo game in the background drops to 15 fps. These are frame rate caps, not guaranteed performance.

An amber **Brake** warning appears if your current path leads into a solid obstacle or steep descent within the next second. Hold **Space** and steer clear. Flight assist, walking and observation do not trigger this warning.

For a local browser session, quit any running game first. Open **Streaming/Stream.command** with Node.js 20 or newer installed, then select **Fly now** in the browser. The same Mac still renders the game. Use **Leave** when done. See [the streaming guide](Streaming/README.md) for advanced options.

## Playing together

Select **Multiplayer** on the home screen or press **Tab → Multiplayer** in flight. The four rows show your seat, other players, bots and open seats. The game reports watching and waiting players separately. **Local game** means a solo session. **LAN match** means you are connected over a local network. In **Stream room**, the overlay at the top of the browser shows how many browser seats are actually in use. These numbers belong to different sessions from the public website.

Choose **Multiplayer → Host a LAN match**. Other players on the same network open **Multiplayer → Join by IP** and enter the host's local IPv4 address. Use matching copies of the game. The listen server uses UDP 7777 by default. The host chooses the shared sector, remains in the session and can switch between exploration and skirmishes.

Four player seats share the same world. In a skirmish, bots take unused seats. The first pilot to score ten eliminations wins, or the leader wins when three minutes expire. A queued player spectates while waiting. The next pilot takes a freed seat or rotates in at a round break. Spectators can press F to opt out or rejoin the queue.

The native game uses its own sessions and a local profile. The public WebGL game has separate players and persistence. A Mac app cannot be served as a playable game by a static page. The optional Streaming folder provides a separate local browser experiment. Do not expose a test bridge or a development build directly to the internet.

## In-game views

| Flight menu | Current match |
| --- | --- |
| ![Main menu](Frames/Home.jpg) | ![Multiplayer and human flight seats](Frames/Multiplayer.jpg) |


| Meridian | Caldera | ISS |
| --- | --- | --- |
| ![City flight](Frames/Meridian.jpg) | ![Rider cockpit](Frames/Bike.jpg) | ![Station interior](Frames/Station.jpg) |

## Build from source

The Apple Silicon project targets Unreal Engine 5.9. The build host used macOS 26.6.2, Xcode 26.2 and Apple's Metal toolchain. Install the engine and sign in via Epic Games Launcher. Launch Xcode to complete its installation if necessary.

Run `./Play.command` in this directory. The script builds the editor module, converts the soundtrack using afconvert, imports media, creates the editable material graphs and opens the game. First shader compilation takes time. To use a nonstandard engine location, set the UE_ROOT environment variable to the folder containing Engine.

| Command | Result |
| --- | --- |
| `./Play.command build` | Compile the editor module |
| `./Play.command import` | Rebuild imported assets and material graphs |
| `./Play.command editor` | Open the project in Unreal Editor after bootstrapping |
| `./Play.command host` | Start a listen server in orbital skirmish |
| `./Play.command join 192.168.1.23` | Join a host by LAN address |
| `./Play.command package` | Package an Apple Silicon Shipping build into Release/Mac |
| `./Play.command -ApogeeTour` | Record a screenshot pass in Saved/Review |
| `./Play.command -ApogeeFilm -benchmark -fps=30 -ResX=1600 -ResY=900` | Render the 836-frame camera rehearsal to Saved/Reel |

The Entry map is intentionally empty in edit mode. **Play** creates the active sector, vehicles, lights, atmosphere and cockpit. The cameras, events and all 3D geometry are controlled at runtime.

## Extending the game

* `Source/Apogee/Flight.h` contains the fixed-step simulation, handling, contact response, guidance, scoring, bot behavior and pilot queue. Physics uses metres and seconds. Rendering converts to Unreal centimetres.
* `ApogeeGame` handles admission, the authoritative simulation, server actions and network snapshots. `ApogeePilot` manages local input, camera, audio and interpolation. `ApogeeHUD` draws the English interface.
* `ApogeeWorld` builds nearby terrain, landmarks, ports, water and moving traffic. `ApogeeOrbit` owns the launch complex, orbital landmarks and station interior.
* `ApogeeCraft` reads the included binary geometry library. To regenerate it, run `node Tools/ExportCraft.mjs /path/to/apogee` against the web repository with its npm dependencies installed. No JavaScript runs in the native game.
* `Tools/Import.py` builds material graphs with Unreal's editor API. Edit those definitions before reimporting, since reimport replaces the generated graphs. `Tools/Score.py` recreates original sound effects with NumPy and SciPy.
* `Tests/Flight.cpp` and `Tests/Assist.cpp` can be compiled with clang++ -std=c++20. `Tests/Network.py` launches a Development listen server and four clients on loopback. `-ApogeeProbe -benchmark -fps=30` runs an engine-level test through orbit, docking, walking, assisted travel and a match.

See [media credits](CREDITS.md). Created for [@0xnick__](https://x.com/0xnick__).
