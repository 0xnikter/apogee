# APOGEE · Local browser flight

This optional Mac prototype runs the packaged Unreal game on your own Mac. A local Node.js bridge connects a browser to Unreal through [Epic Pixel Streaming 2](https://dev.epicgames.com/documentation/en-us/unreal-engine/getting-started-with-pixel-streaming-in-unreal-engine). The browser displays the live game and returns pilot input over WebRTC. The Mac still renders the game and encodes the video.

## Start a flight

1. Unzip the Mac release. Keep the `Streaming` folder next to `Apogee.app`.
2. Install Node.js 20 or later with npm. Double-click `Streaming/Stream.command`. The first run downloads the locked npm dependencies. No Unreal Editor, accounts or credentials are required.
3. The launcher opens the [local lobby](http://127.0.0.1:8787/) in your default browser. If needed, use this link in Chrome on the same Mac. Select **Fly now** within two minutes. This starts one standalone game offscreen at 1280 × 720 with H.264 video targeting 30 fps. The quick launcher leaves the multiplayer game server off.
4. Use **WASD** to fly, **C** to change camera, **M** for the map and **Tab** for navigation. Move the pointer to the top centre to reveal recording, audio, fullscreen and leave controls.
5. Select **Leave** or close the pilot tab when you finish. The launcher keeps the flight for 60 seconds after the last pilot or queued pilot leaves. Select **Fly now** again to resume. After the countdown it stops the local bridge and its own Unreal process. Press **Control+C** in the launcher terminal for an immediate stop.

The lobby alone uses no Unreal process. If nobody selects **Fly now**, the launcher closes after two minutes. Viewer tabs do not start a game or extend these timers. An open pilot tab keeps the game running even with no input, including in the background. Close unused pilot and queue tabs to release the Mac. A crashed tab may take another two heartbeat checks (up to 24 seconds) to detect. Reopen `Stream.command` if the lobby has closed.

If Finder cannot launch the script, open Terminal in the extracted `Streaming` folder and run `bash Stream.command`.

## Save a flight highlight

1. As a pilot, select **Record** to capture the next 60 seconds or less. Recording uses the incoming game video and game audio, even when playback is muted. The browser never requests a microphone, camera or screen capture. If Unreal provides no audio track, the clip is labelled **Video only**.
2. Select **Stop** to preview your clip or **Leave** to finish recording and release your seat. The preview stays available in this tab after the launcher shuts down. When the time or size limit is reached, recording stops without interrupting flight. Select **View clip** to review it.
3. Use **Download** to save an MP4 or WebM, depending on browser support. On compatible devices **Share** opens your system's file sharing menu. **Post on X** opens a draft. Attach the downloaded video manually. The draft links to the separate [web game](https://apogee-sim.vercel.app/?live=1). It contains no local room address.

The browser holds one clip at a time in memory. Save it before closing or reloading the tab. To make another, select **Discard** in the preview. No clip is uploaded or published automatically. Recording adds encoding work while active and stops near 32 MiB to limit memory use. The Record button appears on browsers with a supported encoder.

## Reading the counters

The lobby and the top bar count browser seats, active viewers and pilots waiting in this local bridge. **Tab → Multiplayer** inside Unreal shows the separate game roster with four possible ships. The quick launcher uses one browser seat. A match with multiple clients can include vacant browser seats that still occupy in-game ships. These counts do not include visitors to the WebGL site.

## Local multiplayer

Run the following command in `Streaming` to open two clients in a shared Meridian battle. Open the [local lobby](http://127.0.0.1:8787/) in a separate window for each pilot.

```sh
bash Stream.command --clients 2 --battle
```

Any launcher option selects manual operation. Running `node bridge.mjs` directly also selects manual operation. These modes leave the browser launch to you, start configured clients immediately and keep them running after tabs close. Press **Control+C** in the terminal when you finish.

Each client is a full Unreal process. The launcher passes the game's local hosting and join arguments to support Shipping builds that ignore Unreal's startup map URL. The first hosts a listen server on loopback. Further clients join that server. A new browser pilot takes over the next available running client, including its ship, current position and game progress. Occupied seats pass to waiting pilots in arrival order when a tab leaves. This queue is separate from the in-game roster. A vacant browser seat still has a connected game client.

**Watch** mirrors a pilot's video through the pilot tab, without sound or input. Up to four viewers can watch concurrently across all seats. More viewers wait. A viewer gets no Unreal signalling socket or WebRTC input channel. When the pilot leaves, that feed closes. Use **Fly now** to request a pilot seat separately.

Start with one client. Additional processes and spectator encodes increase memory and GPU load. Video may drop resolution or frames under load. Four simultaneous Unreal instances have not been performance-tested.

| Option | Effect |
| --- | --- |
| `--clients 1` | Select one through four local UE processes. |
| `--height 720` | Choose 540, 720, 900 or 1080 lines at 16∶9. Defaults to 720 for one client and 540 for multiple clients. |
| `--battle` | Start the local host in Meridian battle mode. |
| `--join --game 7777` | Join an existing game on the same Mac. All launched clients join instead of hosting. |
| `--windowed` | Show native windows for diagnosis. Default rendering is offscreen. |
| `--codec VP8` | Request VP8 as an alternative to the default H.264. |
| `--port 8787` | Set the local browser port. |
| `--first 8898` | First local WebSocket port for UE. Each extra client uses the next port. |
| `--game 7798` | UDP port of the local UE game server. |
| `--manual` | Start only the bridge for an already configured local streamer. |

To use a different local app, run the launcher with an explicit path.

```sh
APOGEE_APP="/path/to/Apogee.app" bash Stream.command
```

The launcher also finds `Apogee.app` and `Apogee-Mac-Shipping.app` in the parent folder, in `Streaming` itself and under `../Mac`, `../Release/Mac` and `../Builds/Mac`. It accepts either binary name inside the bundle. `APOGEE_BIN` overrides all app discovery with an executable path.

## Scope and troubleshooting

- The HTTP page, browser and streamer signalling sockets, and game host bind to IPv4 loopback. No external ICE server or public hosting service is configured. Browser media uses WebRTC's local candidate discovery. This prototype assumes trusted local users. Do not expose it through a public proxy.
- Use the Shipping app for distribution. A Development binary can independently open an Unreal Insights trace listener on other interfaces, even when the game itself listens on loopback.
- The bridge serves a fixed set of browser assets. Its local process logs are in `.runtime/client-1.log` and subsequent numbered files. Shipping builds may suppress Unreal log output. An older sandboxed package lacking network client and server entitlements will stay disconnected. Check [local status](http://127.0.0.1:8787/status) for registered clients, pilots, viewers and queued pilots.
- If the page waits indefinitely, check the selected app includes Pixel Streaming 2, the bridge terminal is open and the ports are available. For GPU timeouts, stop the launcher, close other games and try the default single flight with no spectators.
- The bridge uses Epic's published [UE 5.8 signalling and frontend libraries](https://github.com/EpicGames/PixelStreamingInfrastructure) with the UE 5.9 client. The packages are pinned in `package-lock.json`. This is a local compatibility prototype. Static site hosting alone cannot run these Unreal or Node processes.

## Verification

From this folder, run `npm ci --ignore-scripts` and `npm test` to check app discovery, launch settings, the automatic shutdown timers, reconnection, loopback and origin checks, one-use connections, viewer isolation, capacity and FIFO handoff with a simulated streamer. No game instance or browser is launched by these tests.

Run `node test/highlights.mjs` to check recording in headless Chrome without Unreal. The test uses a synthetic video and audio source, real media encoding, playback and download, and a simulated system share dialog. It checks the narrow-screen preview and playback after local shutdown without opening external links.

For the real browser checks, first run `bash Stream.command --clients 1 --height 540` and wait for the client to register. Leave the lobby empty. Use Google Chrome installed on the Mac and run these commands from a second terminal in this folder.

```sh
npm run smoke
node test/group.mjs
```

The smoke check sends pilot input and saves frames for visual comparison in `.runtime`. The group check opens one pilot tab per registered Unreal instance, a viewer and a waiting pilot. It checks advancing video counters, the viewer's separate connection and automatic seat handoff. Both checks close their own browser after the run. Set `PORT` to test a different local browser port.
