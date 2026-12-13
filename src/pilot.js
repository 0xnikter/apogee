import { arrival } from "./transit.js";
import { createCanopy } from "./canopy.js";
import * as T from "three";
import { makeFighter, animateFighter } from "./hangar.js";
import { direction, ranking } from "../lib/matchPhysics.js";
import { sound, cue } from "./audio.js";
import { course, worldModule } from "./course.js";
import { battle } from "./battle.js";
import { studioLight } from "./stellar.js";
import { instruments } from "./instruments.js";
import { specialFX } from "./afterburn.js";
import {
  createElement,
  ArrowLeft,
  ArrowRight,
  UsersRound,
  Orbit,
  CircleHelp,
  ScanLine,
  Camera,
  Rocket,
  Swords,
  Pause,
  Trophy,
  Check,
  Plus,
  Play,
  RotateCcw,
  Gauge,
  Radio,
  Settings,
  Crosshair,
  ChevronsUp,
  Eye,
  Navigation,
  Compass,
  Video,
  Flag,
  Maximize,
  Zap,
} from "lucide";
const $ = (id) => document.getElementById(id);
const ic = (i) => createElement(i).outerHTML;
const V = T.Vector3,
  clamp = T.MathUtils.clamp;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const fmt = (ms) => (ms / 1000).toFixed(2) + " s";
const put = (id, t) => {
  const el = $(id);
  if (el && el.textContent !== String(t)) el.textContent = t;
};
const escape = (s) =>
  s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const button = (id, icon, label, cls = "orb") =>
  `<button id="${id}" title="${label}" class="${cls}" aria-label="${label}">${ic(icon)}</button>`;
let cockpit;
export function flight(opts) {
  const {
    entry,
    system,
    renderer,
    first,
    practice,
    options,
    planet,
    planets,
    sectors,
    toast,
    modal,
    close,
    lobby,
    inviteFriend,
    cinema,
    worldMenu,
    settings,
    mute,
    again,
    fail,
    save,
    read,
    signal,
  } = opts;
  const surface = !!planet,
    scene = surface ? new T.Scene() : system.scene,
    camera = system.camera;
  const fleet = new T.Group();
  scene.add(fleet);
  const title = surface ? planets[planet][0] : sectors[first.sector];
  let sim,
    race,
    players = [],
    p,
    circuit,
    match,
    destroyed = false,
    mapOpen = false,
    top = [],
    links = [],
    ghostTime = 0;
  let tracking = false,
    orbitTime = 0,
    pitch = 0,
    yaw = 0,
    bank = 0,
    inside = false,
    boost = false,
    fire = false,
    hurt = 0,
    hit = 0,
    shudder = 0,
    age = 0,
    free = 0,
    guide = false,
    lock = null,
    throttle = 0.57,
    holding = null,
    head = null,
    lookX = 0,
    lookY = 0,
    zoom = 1,
    keys = {},
    deaths = 0;
  let messageUntil = 0,
    text = "",
    lastState = "",
    stepTime = 0,
    touch =
      matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
  const ships = new Map(),
    fx = specialFX(scene);
  const temp = new V(),
    camTarget = new V(),
    camPos = new V(),
    vitals = {};
  const call = (id, fn) => {
    if ($(id)) $(id).onclick = fn;
  };
  entry.classList.remove("pov");
  entry.innerHTML = `
 <div id="vignette"></div>
 <div id="flightTools">${button("flightMenu", Pause, "Flight menu (Esc)")}<div class="flightName">${title}<small id="liveCode">${surface ? "Surface" : practice ? "Practice" : first.private ? "Private · " + first.room : "Open battle"}</small></div></div>
 <div id="missionTime"><strong id="remaining"></strong><small id="frags"></small></div>
 <div id="deckTools">${!surface && !practice ? '<button id="invites">' + ic(UsersRound) + " Invite</button>" : ""}${button("flightWorld", Orbit, "Navigate (M)")}${button("changeCam", Camera, "Change camera (C)")}${button("film", ScanLine, "Cinema (H)")}</div>
 <div id="gameNote"></div>
 <div id="report" hidden></div>
 <div id="gauges"><div class="velocity"><strong id="velocity">0</strong><small>m/s</small></div>
 <label><span id="vitalName">${surface ? "Altitude" : "Shield"}</span><b id="vital"></b></label><div class="meter"><div id="shieldBar"></div></div>
 <label><span>Boost</span><b id="charge"></b></label><div class="meter"><div id="juice"></div></div>
 <label id="gas">Throttle <input type="range" min="0" max="1" step=".01" value=".57" id="gasLevel" aria-label="Throttle"></label>
 </div>
 <div id="tutorial"></div>
 <div id="radarWrap"><button id="radarToggle" aria-label="Pilot map (R)"><canvas id="pings"></canvas></button><button id="pilots" aria-label="Scores">${ic(Trophy)} <span id="contactCount"></span></button></div>
 <div id="touchNav" ${touch ? "" : "hidden"}><button id="stick" aria-label="Steer ship"><i></i></button><div class="triggers">${button("burn", ChevronsUp, "Boost")}${button("attack", surface ? Flag : Crosshair, surface ? "Flight assist" : "Fire")}</div></div>
 <div id="trackAction"></div>
 `;
  const warp = arrival(entry, surface ? 1.52 : 1.04);
  cue(surface ? planet : "arena");
  const hud = instruments($("fx"), $("pings"));
  const announce = (msg, s = 2.2) => {
    text = msg;
    messageUntil = age + s;
  };
  function event(e, s) {
    const me = s.self,
      from = new V(e.x, e.y, e.z),
      self = e.target === me;
    const player = (id) => s.players.find((q) => q.id === id);
    if (e.type === "pulse") {
      const source = e.source === me;
      if (source && p) from.set(p.x, p.y, p.z);
      fx.pulse(from, new V(e.ex, e.ey, e.ez), source, e.target);
      if (self) {
        hurt = 0.45;
        shudder = 0.52;
        sound("warn");
      }
      if (source && e.target) {
        hit = 0.24;
        shudder = 0.12;
      }
    } else if (e.type === "boom") {
      fx.boom(from);
      if (self || !p || from.distanceTo(temp.set(p.x, p.y, p.z)) < 90)
        sound(self ? "hurt" : "burst");
      if (e.source === me && !self)
        announce(
          "Eliminated " +
            (player(e.target)?.name || "ship") +
            (!practice
              ? player(e.target)?.bot
                ? "   +10 XP"
                : "   +20 XP"
              : ""),
        );
      if (self) {
        shudder = 1;
        hurt = 0.9;
        deaths++;
        announce(
          e.reason === "ram"
            ? "Midair collision"
            : e.reason === "fortress"
              ? "Citadel impact"
              : "Hit by " + (player(e.source)?.name || "rival"),
          2.1,
        );
      }
    } else if (e.type === "spawn" && self) {
      bank = 0;
      shudder = 0;
      hurt = 0;
      lock = null;
    }
  }
  function presence() {
    return surface
      ? {
          target: planet,
          ship: options.ship,
          x: Math.round(p?.x || 0),
          y: Math.round(p?.y || 24),
          z: Math.round(p?.z || 0),
          available: false,
        }
      : null;
  }
  function scoreboard() {
    if (surface) {
      modal(
        title + " · Best times",
        `<div id="leaders">${results()}</div><p>Only manually flown laps count. Times include a three-second penalty per crash.</p>`,
      );
      return;
    }
    if (!match) return;
    modal(
      "Scoreboard",
      table(match.snap) +
        "<p>First to 10 kills or the leader at 3 minutes wins. Fewer deaths break ties.</p>",
    );
  }
  function table(snap) {
    return (
      '<div class="scorelist"><div><span>Pilot</span><b>Kills</b><b>Lost</b></div>' +
      snap.players
        .slice()
        .sort(ranking)
        .map(
          (q) =>
            `<div class="${q.id === snap.self ? "mine" : ""}"><span>${escape(q.name)} ${q.bot ? "<small>BOT</small>" : q.id === snap.self ? " · You" : ""}</span><b>${q.kills}</b><b>${q.deaths}</b></div>`,
        )
        .join("") +
      "</div>"
    );
  }
  function results() {
    return top.length
      ? '<div class="scorelist results">' +
          top
            .map(
              (q, i) =>
                `<div><span>${i + 1} &nbsp; ${escape(q.name)}</span><b>${fmt(q.ms)}</b></div>`,
            )
            .join("") +
          "</div>"
      : "<p>No times received for this world yet.</p>";
  }
  function sync(data) {
    if (!surface || !data.best) return;
    top = data.best;
    if (data.peers) {
      links = data.peers;
      ghostTime = age;
    }
    if ($("leaders")) $("leaders").innerHTML = results();
    if (data.accepted === false) announce("Lap saved locally");
  }
  function showFinish(result, best, assisted) {
    if (document.body.classList.contains("cinema")) return;
    modal(
      "Touchdown",
      `<div class="passport"><strong>${fmt(result)}</strong><small>${assisted ? "Guided lap · Unranked" : result === best ? "New personal best" : "Best · " + fmt(best)}</small>
    <div id="leaders">${results()}</div><button id="lift" class="primary">${ic(Rocket)} Take off</button>
    <button id="retryLap" class="option">Race again ${ic(RotateCcw)}</button><button class="option" id="worldJump">Next world ${ic(Orbit)}</button>
    <button class="option" id="shareLap">Copy course link ${ic(UsersRound)}</button></div>`,
    );
    call("lift", () => {
      close();
      race.launch();
    });
    call("retryLap", again);
    call("worldJump", worldMenu);
    call("shareLap", async () => {
      const url = new URL(location.pathname, location.href);
      url.searchParams.set("world", planet);
      try {
        await navigator.clipboard.writeText(url.href);
        put("shareLap", "Course link copied");
      } catch {
        put("shareLap", url.href);
      }
    });
  }
  if (surface) {
    entry.insertAdjacentHTML(
      "beforeend",
      '<div id="loadingFlight"><i></i>Approaching ' + title + "</div>",
    );
    studioLight(scene, 0.43);
    worldModule(planet)
      .then((module) => {
        if (destroyed) return;
        race = course(scene, module, options, {
          save,
          read,
          planet,
          notify: announce,
          crash: (pos) => {
            fx.boom(pos);
            sound("hurt");
            hurt = 0.7;
            shudder = 1;
            announce("Impact · +3 s", 1.56);
          },
          finished: showFinish,
          signal: (kind, ms) =>
            signal({ ...presence(), play: true, race: kind, ms }),
        });
        $("loadingFlight")?.remove();
      })
      .catch((e) => {
        console.error(e);
        if (!destroyed)
          fail("Could not load this world. Reconnect and try again.");
      });
  } else sim = battle(opts, event);
  function toggleMap() {
    mapOpen = !mapOpen;
    $("radarWrap").classList.toggle("big", mapOpen);
    hud.expand(mapOpen);
    if (mapOpen && !surface) announce("Select a pilot to track");
  }
  function followCamera() {
    if (!surface) return;
    tracking = !tracking;
    inside = false;
    lookX = lookY = 0;
    entry.classList.remove("pov");
    orbitTime = 0;
    if (tracking) announce("Flyby camera · K to return");
  }
  function cameraMode() {
    tracking = false;
    inside = !inside;
    head = null;
    lookX = lookY = 0;
    if (inside) cockpit ??= createCanopy();
    entry.classList.toggle("pov", inside);
    if (inside)
      announce(
        touch ? "Drag to look around" : "Drag to look around · L to recenter",
        2.5,
      );
  }
  function help() {
    if (!surface || !race || !["race", "ready"].includes(circuit?.state))
      return;
    guide = !guide;
    announce(guide ? "Flight assist on · Unranked" : "Manual control");
    if ($("assistLap"))
      put("assistLap", guide ? "Fly manually" : "Guided flight");
    if ($("trackAssist")) put("trackAssist", guide ? "Manual" : "Assist");
    if (circuit?.state === "ready" && guide) race.launch();
  }
  function menu() {
    blur();
    modal(
      surface ? title : practice ? "Bot practice" : "Orbital arena",
      `<div class="passport"><p>${surface ? "Fly through all 14 gates. The ship lands automatically after the last gate." : "First to 10 kills wins. Steer into range, hold fire and avoid collisions. The battle continues while the menu is open."}</p>
   <div class="key">Steer <kbd>${touch ? "Joystick" : "Drag or WASD"}</kbd></div><div class="key">${surface ? "Start / assist" : "Fire / boost"}<kbd>${touch ? (surface ? "Start / Flag" : "Crosshair / ↑") : surface ? "Space / G" : "Space / Shift"}</kbd></div>
   <button id="unpause" class="primary">${ic(Play)} Resume</button>
   ${surface ? '<button id="assistLap" class="option">' + (guide ? "Fly manually" : "Guided flight") + '</button><button id="resetRace" class="option">Restart course ' + ic(RotateCcw) + "</button>" : ""}
   <button class="option" id="openPrefs">Settings ${ic(Settings)}</button>
   <button class="option" id="goHome">Leave for hangar ${ic(ArrowRight)}</button></div>`,
    );
    if (surface && ["race", "ready"].includes(circuit?.state)) {
      $("resetRace").insertAdjacentHTML(
        "beforebegin",
        '<button class="option" id="flyby">' +
          (tracking ? "Chase camera" : "Flyby camera") +
          ic(Video) +
          "</button>",
      );
      call("flyby", () => {
        followCamera();
        close();
      });
      $("resetRace").insertAdjacentHTML(
        "beforebegin",
        '<button class="option" id="roam">Free flight ' +
          ic(Navigation) +
          "</button>",
      );
      call("roam", () => {
        race.freeFlight();
        guide = false;
        close();
        announce("Free flight · M to change worlds");
      });
    }
    call("goHome", lobby);
    call("unpause", close);
    call("openPrefs", settings);
    call("resetRace", again);
    call("assistLap", () => {
      help();
      close();
    });
  }
  call("film", cinema);
  call("changeCam", cameraMode);
  call("invites", () => inviteFriend(first.room));
  call("flightMenu", menu);
  call("flightWorld", worldMenu);
  call("pilots", scoreboard);
  call("radarToggle", (e) => {
    const id = hud.select(e);
    if (id) {
      lock = id;
      announce("Tracking " + players.find((p) => p.id === id)?.name);
    }
    toggleMap();
  });
  function setThrottle(value) {
    throttle = clamp(value, 0, 1);
    $("gasLevel").value = throttle;
  }
  $("gasLevel").oninput = (e) => setThrottle(Number(e.target.value));
  function key(e) {
    const code = e.code,
      down = e.type === "keydown";
    keys[code] = down;
    if (!down || e.repeat) return;
    if (code === "KeyR") toggleMap();
    if (code === "Escape" || code === "KeyP") {
      if (mapOpen) toggleMap();
      else menu();
    }
    if (code === "KeyM") worldMenu();
    if (code === "KeyC") cameraMode();
    if (code === "KeyG") help();
    if (code === "KeyK") followCamera();
    if (code === "KeyX" && race) {
      race.freeFlight();
      guide = false;
    }
    if (code === "Space") {
      if (surface) race?.launch();
      else sim.tap();
    }
    if (code === "KeyB") scoreboard();
    if (code === "KeyL" && inside) lookX = lookY = 0;
  }
  function tapFire(on) {
    fire = on;
    if (on) sim?.tap();
  }
  function blur() {
    holding = null;
    keys = {};
    fire = boost = false;
    pitch = yaw = 0;
    head = null;
    if ($("stick")) $("stick").firstElementChild.style.transform = "";
  }
  function pointer(e) {
    if (e.type === "wheel") {
      setThrottle(throttle - e.deltaY * 0.0011);
      return;
    }
    if (e.type === "dblclick") {
      lookX = lookY = 0;
      return;
    }
    if (e.type === "pointerdown") {
      if (e.button === 2 && surface) {
        followCamera();
        return;
      }
      if (inside && e.target !== $("stick")) {
        head = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          yaw: lookX,
          pitch: lookY,
        };
        return;
      }
      holding = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (!surface && e.target !== $("stick") && e.pointerType === "mouse")
        tapFire(true);
      return;
    }
    if (head && e.pointerId === head.id) {
      if (e.type === "pointermove") {
        lookX = clamp(head.yaw + (e.clientX - head.x) * 0.006, -1.7, 1.7);
        lookY = clamp(head.pitch + (e.clientY - head.y) * 0.006, -0.91, 1.18);
      } else head = null;
      return;
    }
    if (e.pointerId !== holding?.id) return;
    if (e.type === "pointermove") {
      const sens =
        touch || e.target === $("stick")
          ? 47
          : Math.max(68, Math.min(innerWidth, innerHeight) * 0.16);
      yaw = clamp((e.clientX - holding.x) / sens, -1, 1);
      pitch = clamp((holding.y - e.clientY) / sens, -1, 1);
      $("stick").firstElementChild.style.transform =
        "translate(" + yaw * 32 + "px," + -pitch * 32 + "px)";
    } else {
      holding = null;
      pitch = yaw = 0;
      if (e.target !== $("stick")) tapFire(false);
      $("stick").firstElementChild.style.transform = "";
    }
  }
  for (const id of ["stick", "attack", "burn"]) {
    const elem = $(id);
    elem.onpointerdown = (e) => {
      elem.setPointerCapture(e.pointerId);
      if (id === "attack") {
        if (surface) help();
        else tapFire(true);
      }
      if (id === "burn") boost = true;
      if (id === "stick") pointer(e);
    };
    elem.onpointermove = (e) => {
      if (id === "stick") pointer(e);
    };
    elem.onpointerup = elem.onpointercancel = (e) => {
      if (id === "attack") tapFire(false);
      if (id === "burn") boost = false;
      if (id === "stick") pointer(e);
    };
  }
  function controls(dt) {
    const has = (...codes) => Number(codes.some((c) => keys[c]));
    let x = has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft") || yaw,
      y = has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown") || pitch;
    const rate =
      has("Equal", "NumpadAdd", "KeyE") -
      has("Minus", "NumpadSubtract", "KeyQ");
    if (rate) setThrottle(throttle + rate * dt * 0.8);
    return {
      yaw: x,
      pitch: y,
      throttle,
      boost: boost || !!has("ShiftLeft", "ShiftRight"),
      fire: !surface && (fire || !!keys.Space),
    };
  }
  function updateModels(dt, time, input) {
    const self = p.id;
    for (const [id, body] of ships)
      if (!players.some((q) => q.id === id)) {
        body.removeFromParent();
        body.getObjectByName("Exhaust")?.material.dispose();
        ships.delete(id);
      }
    for (const q of players) {
      const me = q.id === self;
      let body = ships.get(q.id);
      const kind = q.ship + q.color;
      if (body?.userData.model !== kind) {
        body?.getObjectByName("Exhaust")?.material.dispose();
        body?.removeFromParent();
        body = makeFighter(q.ship, q.color);
        body.userData.model = kind;
        body.position.set(q.x, q.y, q.z);
        fleet.add(body);
        ships.set(q.id, body);
      }
      body.visible = !q.respawn && !(me && inside && !circuit?.cinematic);
      if (!body.visible) continue;
      temp.set(q.x, q.y, q.z);
      const blend =
        me || body.position.distanceTo(temp) > 48
          ? 1
          : 1 - Math.exp(-dt * (surface ? 1.5 : 15));
      body.position.lerp(temp, blend);
      if (me) bank += (-input.yaw * 0.82 - bank) * (1 - Math.exp(-dt * 5.7));
      const diff = wrap(-q.yaw - body.rotation.y);
      body.rotation.set(
        T.MathUtils.lerp(body.rotation.x, q.pitch, blend),
        body.rotation.y + diff * blend,
        me ? bank : clamp(diff * 1.67, -0.5, 0.5),
        "YXZ",
      );
      animateFighter(
        body,
        time,
        q.boosting ? 1 : 0.1 + Math.min(0.62, q.speed * 0.014),
      );
    }
  }
  function updateCamera(dt, time, input) {
    let cinematic = circuit?.cinematic;
    const pov = inside && !cinematic,
      aspect = innerWidth / innerHeight;
    const normal = pov ? (aspect < 1 ? 83 : 76) : aspect < 1 ? 75 : 63;
    const zoom = normal + (p.boosting ? 13 : 0);
    camera.fov +=
      (zoom - camera.fov) * (age < 0.1 ? 1 : 1 - Math.exp(-dt * 6.8));
    camera.aspect = aspect;
    camera.near = 0.08;
    camera.far = 6000;
    camera.updateProjectionMatrix();
    camera.clearViewOffset();
    const pos = temp.set(p.x, p.y, p.z);
    if (tracking && !cinematic) {
      orbitTime += dt;
      const a = p.yaw * -1 + orbitTime * 0.53;
      const radius =
        (aspect < 1 ? 17 : 10.45) + 1.55 * Math.cos(orbitTime * 0.84);
      camPos.set(
        radius * Math.sin(a),
        3.12 + Math.cos(orbitTime * 0.74) * 2.1,
        radius * Math.cos(a),
      );
      camera.position.copy(pos).add(camPos);
      camera.position.y = Math.max(2, camera.position.y);
      camera.up.set(0, 1, 0);
      camera.lookAt(pos);
    } else if (cinematic) {
      free += dt * 0.32;
      camPos.set(
        Math.cos(free) * 11,
        4.2 + Math.cos(free) * 1.25,
        Math.sin(free) * 11,
      );
      if (aspect < 1) camPos.multiplyScalar(1.37);
      camera.position.copy(pos).add(camPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(pos);
    } else {
      const shake = shudder * 0.36;
      const dist = (aspect < 1 ? 16.8 : 12.4) + (p.respawn ? 2.3 : 0);
      camera.rotation.set(p.pitch, -p.yaw, bank * 0.19, "YXZ");
      if (pov) {
        camera.position.copy(pos);
        camera.rotateY(lookX);
        camera.rotateX(lookY);
      } else {
        camPos
          .set(0, (surface ? 3.7 : 3.18) * (aspect < 1 ? 1.36 : 1), dist)
          .applyQuaternion(camera.quaternion);
        camera.position.copy(pos).add(camPos);
        if (surface) camera.position.y = Math.max(2, camera.position.y);
        camera.rotateX(surface ? -0.115 : -0.044);
      }
      camera.position.x += Math.cos(time * 91) * shake;
      camera.position.y += Math.sin(time * 132) * shake;
    }
  }
  function updateTrack() {
    const state = circuit.state;
    put(
      "frags",
      state === "free"
        ? "FREE FLIGHT"
        : circuit.n + " / " + circuit.total + " GATES",
    );
    put(
      "remaining",
      state === "free" ? title : fmt(Math.round(circuit.elapsed * 1000)),
    );
    if (state !== lastState) {
      const el = $("trackAction");
      el.innerHTML = "";
      if (["ready", "free", "landed", "race"].includes(state)) {
        const message = {
          ready: "Start race",
          free: "Return to start",
          landed: "Take off",
        };
        if (message[state])
          el.innerHTML =
            '<button id="startLap">' + ic(Play) + message[state] + "</button>";
        if (state === "race" || state === "ready")
          el.insertAdjacentHTML(
            "beforeend",
            '<button id="trackAssist">' +
              ic(Compass) +
              (guide ? "Manual" : "Assist") +
              "</button>",
          );
        call("startLap", () => {
          if (state === "free") guide = false;
          race.launch();
        });
        call("trackAssist", help);
      }
      lastState = state;
    }
  }
  function updateUI() {
    put("velocity", Math.floor(p.speed));
    put("charge", Math.ceil(p.energy) + "%");
    put("vital", surface ? Math.round(p.altitude) + " m" : Math.ceil(p.shield));
    $("shieldBar").style.width =
      Math.min(
        100,
        surface ? p.altitude / 1.5 : (p.shield / p.maxShield) * 100,
      ) + "%";
    $("juice").style.width = p.energy + "%";
    let msg = age < messageUntil ? text : "";
    if (match) {
      const { snap, now, online } = match;
      const sec = Math.max(0, Math.ceil((snap.ends - now) / 1000));
      put(
        "remaining",
        Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"),
      );
      put("frags", p.kills + " / 10 KILLS");
      put("contactCount", snap.players.filter((v) => !v.bot).length + " live");
      if (practice) put("contactCount", "Scores");
      const over = $("report");
      if (snap.restart) {
        if (over.hidden) {
          const champion = players.find((q) => q.id === snap.winner);
          over.innerHTML =
            "<strong>" +
            (champion
              ? champion === p
                ? "Victory"
                : escape(champion.name) + " wins"
              : "Draw") +
            "</strong>" +
            table(snap) +
            '<span id="nextRound"></span>';
          over.hidden = false;
        }
        put(
          "nextRound",
          "Next round in " +
            Math.max(1, Math.ceil((snap.restart - now) / 1000)),
        );
      } else over.hidden = true;
      if (p.respawn)
        msg =
          (msg || "Ship lost") +
          "   /   " +
          Math.max(1, Math.ceil((p.respawn - now) / 1000));
      if (!online) msg = "Reconnecting…";
    } else {
      put("contactCount", "Best times");
      updateTrack();
      if (circuit.state === "landing") msg = "Landing";
    }
    put("gameNote", msg);
    put(
      "tutorial",
      age < 7 &&
        !inside &&
        !p.respawn &&
        !mapOpen &&
        (!surface || circuit.state === "ready")
        ? surface
          ? touch
            ? "Steer with the stick · Flag for assist"
            : "WASD to steer · Shift to boost"
          : touch
            ? "Left stick to steer · Hold ◎ to fire"
            : "WASD to steer · Hold Space to fire · Shift to boost"
        : "",
    );
  }
  function frame(dt, time) {
    if (surface && !race) return;
    if ($("modal").open) {
      blur();
      if (surface) return;
    }
    age += dt;
    hurt = Math.max(0, hurt - dt);
    shudder = Math.max(0, shudder - dt * 1.46);
    hit = Math.max(0, hit - dt);
    const input = controls(dt);
    if (surface) {
      circuit = race.step(dt, time, input, guide);
      p = circuit.p;
      players = [
        p,
        ...links
          .filter(
            (q) =>
              age - ghostTime < 8 &&
              Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > 9,
          )
          .map((q) => ({
            ...q,
            id: q.tag,
            name: "Pilot-" + q.tag.slice(0, 4),
            color: "#00aaff",
            yaw: 0,
            pitch: 0,
            speed: 30,
          })),
      ];
    } else {
      match = sim.step(input, dt);
      p = match.p;
      players = match.players;
      if (lock && !players.some((q) => q.id === lock)) lock = null;
    }
    updateModels(dt, time, input);
    updateCamera(dt, time, input);
    if (!surface) system.update(time, false, first.sector);
    fx.update(dt);
    renderer.clear();
    renderer.render(scene, camera);
    if (inside && !circuit?.cinematic && !p.respawn && cockpit)
      cockpit.render(renderer, lookX, lookY, {
        ...p,
        time,
        altitude: p.altitude ?? null,
      });
    updateUI();
    warp(age);
    hud.draw({
      p,
      players,
      course: circuit,
      camera,
      lock,
      age,
      inside,
      hurt,
      hit,
      boost: p.boosting,
      respawn: p.respawn,
    });
  }
  return {
    pointer,
    key,
    frame,
    blur,
    presence,
    sync,
    drive: () => (p?.boosting ? 0.15 : p?.speed * 0.001 || 0),
    leave: () => sim?.leave(),
    stop() {
      destroyed = true;
      sim?.leave();
      race?.dispose();
      fx.dispose();
      for (const q of ships.values())
        q.getObjectByName("Exhaust")?.material.dispose();
      fleet.removeFromParent();
      scene.environmentIntensity = 0.72;
      camera.clearViewOffset();
    },
  };
}
