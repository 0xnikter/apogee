# APOGEE · Unreal Engine 5.9

A native C++ spaceflight game for Apple Silicon. Fly a rocket from the Florida coast, dock in low Earth orbit, explore station modules, land on four worlds and race or fight other pilots. The launch and flight paths are designed for short game sessions. All scenes are rendered in real time.

![Meridian waterfront](Frames/Meridian.jpg)

## Meridian

Choose **Play city battle** for a three-minute skirmish against three bots over the canals. **Multiplayer** opens the LAN lobby. Choose **Free roam → Choose a world** to explore and land.

## Night chase

Press **Night chase** on the home screen. Follow the courier through three districts and collect nine seconds of signal in each. Cruise is automatic. **A D** steer, **E Q** change altitude, **W S** adjust speed and **G** toggles flight assist. On LAN, the host selects **Multiplayer → Night chase**. Any pilot in range can maintain the shared signal. The host can press **F** to end the chase. Use the same build for every player.

![Night chase in Meridian](Frames/NightPursuit.jpg)

## Caldera

Choose **Free roam → Choose a world → Caldera**. Look for Switch and Brass by the landing pad. Mote accompanies the rider. **N** toggles a close view of your pilot. Move the mouse to orbit the hoverbike. Press **W** to ride, **C** for the cockpit and **H** for a clean screen.

## Fly the new fleet

![Fleet selection](Frames/FleetHangar.jpg)

Open **Choose ship** from the main menu or press **B** in orbit. Select a hull, choose a handling profile and press **Fly this craft**. For a close pass, press **Tab**, choose **Helix Citadel** from local waypoints and press **G** to engage guidance if needed. Move the mouse to look around. Press **H** for an unobstructed view.

| Ship | Handling class | Reference length | Blender scene |
| --- | --- | --- | --- |
| X-wing T-65 | Interceptor | 13.4 m | T65.blend |
| Millennium Falcon | Heavy | 34.75 m | Freighter.blend |
| TIE fighter | Agile | 8.99 m | Twin.blend |
| Naboo N-1 | Agile | 11 m | N1.blend |

The reference lengths come from the Star Wars Databank. These are independently modelled fan interpretations with estimated proportions. Flight models are scaled to the camera, city lanes and shared collision rules. They use the existing flight instruments with individual eye positions. The four signature liveries are fixed. Kestrel, Vesper and Atlas retain the paint controls.

Fleet ships fly in Earth orbit, Meridian and on Mars. Launch vehicles, Caldera bikes and Pelagos submersibles use their own three choices. Helix is a custom station with a working approach waypoint, a recessed dish and an equatorial channel.

### Share a flight

Use **Tab → Invite on X** in native play or **T** at the end of a skirmish to prepare a draft. The link opens the public web arena. LAN addresses stay local. For a video, use **Record** in the local streaming client, stop within 60 seconds and download the clip. Add the saved file in the X composer before posting. The bridge records game audio when available. It does not access a microphone.

## Meridian in one take

Select **Free roam → Choose a world → Meridian**. In the hangar (**B**), choose **Kestrel**. Press **H** for a clean view and **L** to centre the camera. From the starting pad, hold **W** with no climb input to skim between the buoys and under the train. Press **Space** to brake. For a higher route, press **G** from the pad and the flight computer will climb above the lower bridge and stop near Prism Pier.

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

| Caldera turbine field | Vesper over Meridian |
| --- | --- |
| ![Sunmill](Frames/SunmillRace.jpg) | ![Vesper](Frames/VesperBow.jpg) |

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
| `./Play.command -Fly -Sector=1 -HarborProbe -nullrhi` | Check the bridge, tower and all four assisted approaches in the engine log |
| `./Play.command -Fly -Sector=1 -HarborFlight -benchmark -fps=30 -ResX=1600 -ResY=900` | Record a single pass under the train to Saved/Meridian |
| `./Play.command -ApogeeTour` | Record a screenshot pass in Saved/Review |
| `./Play.command -ApogeeFilm -benchmark -fps=30 -ResX=1600 -ResY=900` | Render the 836-frame camera rehearsal to Saved/Reel |

The Entry map is intentionally empty in edit mode. **Play** creates the active sector, vehicles, lights, atmosphere and cockpit. The cameras, events and all 3D geometry are controlled at runtime.

## Editing Kestrel

![Kestrel courier in Blender](Frames/Kestrel.jpg)

The installed game loads the baked geometry. The editable exterior in [Kestrel.blend](SourceMedia/Kestrel.blend) uses metres and points towards +X. Materials marked with the custom property `livery` receive the hangar colour in Unreal. The four engine sockets live in the scene property `drive_centres` as x, y, z, radius groups.

To edit the exterior, open the blend in Blender 4.5, save your changes and run `python3 -I Tools/BakeKestrel.py` from this folder in a Python 3.11 environment with `bpy==4.5.17`. The exporter evaluates the modifiers and replaces only the first craft in `Content/Craft/Apogee.apcraft`. Relaunch a development game or rebuild the package. The exporter expects mesh objects with Principled BSDF materials.

`Tools/Kestrel.py` regenerates the source scene from scratch and overwrites the blend and the baked hull. Keep a copy of hand edits before running it.

## Editing the fleet

The Blender scenes in `SourceMedia` are editable. They use metres, +X forward and +Z up. The scene property `drive_centres` holds each glow origin and radius. Make a backup before regenerating a source file. To re-export your edits, use a Python environment with Blender `bpy==4.5.17`. The geometry generators also use `zstandard`. The included archive is sufficient to play.

```sh
python3 -I Tools/BakeVesper.py
python3 -I Tools/BakeFleet.py
```

With a full web checkout, pass `--web ../docs/assets` to BakeFleet.py to update the four compressed browser hulls at the same time. To rebuild the source geometry from the procedural scripts, run Cinema.py with AIRFRAME set to 40 or 43, Freighter.py for 41 and Twin.py for 42, then run BakeFleet.py. The generation scripts overwrite the associated Blender scenes.

The development arguments `-Fly -Sector=3 -Airframe=3` start in the X-wing. Use 4, 5 or 6 for the Falcon, TIE or N-1. Add `-FleetReview` for screenshots or `-FleetPass -benchmark -fps=30` for a 480-frame camera run. Both exit automatically and are excluded from Shipping.

## Extending the game

* `Source/Apogee/Flight.h` contains the fixed-step simulation, handling, contact response, guidance, scoring, bot behavior and pilot queue. Physics uses metres and seconds. Rendering converts to Unreal centimetres.
* `ApogeeGame` handles admission, the authoritative simulation, server actions and network snapshots. `ApogeePilot` manages local input, camera, audio and interpolation. `ApogeeHUD` draws the English interface.
* `ApogeeWorld` builds nearby terrain, landmarks, ports, water and moving traffic. `ApogeeOrbit` owns the launch complex, orbital landmarks and station interior.
* `ApogeeCraft` reads the included binary geometry library. To regenerate it, run `node Tools/ExportCraft.mjs /path/to/apogee` against the web repository with its npm dependencies installed. Then run `python3 -I Tools/BakeKestrel.py` to restore Kestrel. Finish with BakeVesper.py and BakeFleet.py as above. No JavaScript runs in the native game.
* `Tools/Import.py` builds material graphs with Unreal's editor API. Edit those definitions before reimporting, since reimport replaces the generated graphs. `Tools/Score.py` recreates original sound effects with NumPy and SciPy.
* `Tests/Flight.cpp` and `Tests/Assist.cpp` can be compiled with clang++ -std=c++20. `Tests/Network.py` launches a Development listen server and four clients on loopback. `-ApogeeProbe -benchmark -fps=30` runs an engine-level test through orbit, docking, walking, assisted travel and a match.

See [media credits](CREDITS.md). Created for [@0xnick__](https://x.com/0xnick__).
