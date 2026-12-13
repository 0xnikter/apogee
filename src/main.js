import { controller as stick, ease } from "../lib/handling.js";
import { createBridge } from "./bridge.js";
import { createRenderer } from "./world.js";
let bridge, renderer;
import { sortie, daily, pulse, move, drawRun } from "./run.js";
import { sound, cue } from "./audio.js";
import { createRadar } from "./radar.js";
import {
  createElement,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Pause,
  Play,
  Orbit,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Rocket,
  Scan,
  Video,
  X,
  Satellite,
  SatelliteDish,
  Car,
  Shield,
  Focus,
  Globe,
  RotateCcw,
  Move,
  Radio,
  Crosshair,
  FastForward,
  LocateFixed,
  Navigation,
} from "lucide";
const icons = {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Pause,
  Play,
  Orbit,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  Rocket,
  Scan,
  Video,
  X,
  Satellite,
  SatelliteDish,
  Car,
  Shield,
  Focus,
  Globe,
  RotateCcw,
  Move,
  Radio,
  Crosshair,
  FastForward,
  LocateFixed,
  Navigation,
};
const $ = (id) => document.getElementById(id),
  all = (q) => [...document.querySelectorAll(q)],
  ic = (n) => createElement(icons[n]).outerHTML;
all("[data-i]").forEach((e) => (e.outerHTML = ic(e.dataset.i)));
const rockets = [
  ["Falcon 9", "USA", "SpaceX", 70, "549", 2, 0, "Dragon"],
  ["SLS Block 1", "USA", "NASA", "98.3", "2,604", 2, 1, "Orion"],
  ["Soyuz-2.1a", "Russia", "Roscosmos", 46, "310", 3, 2, "Soyuz MS"],
];
const sites = [
  ["Cape Canaveral", "Florida, USA", "28.6° N · 80.6° W", -80.5772, 28.5619, 0],
  [
    "Kennedy Space Center",
    "Florida, USA",
    "28.6° N · 80.7° W",
    -80.6208,
    28.6272,
    1,
  ],
  ["Baikonur", "Kazakhstan", "45.9° N · 63.3° E", 63.342, 45.996, 2],
  [
    "Vandenberg",
    "California, USA",
    "34.7° N · 120.6° W",
    -120.6107,
    34.6321,
    0,
  ],
  [
    "Vostochny",
    "Amur Oblast, Russia",
    "51.9° N · 128.3° E",
    128.334,
    51.884,
    2,
  ],
];
let rocket = 0,
  base = 0,
  phase = "pad",
  cam = false,
  toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").className = ""), 2800);
}
function change(i, s) {
  rocket = (i + 3) % 3;
  let [name, country, maker, h, m, st, b] = rockets[rocket];
  base = s ?? b;
  document.querySelector("h1").textContent = name;
  document.querySelector("h1").style.fontSize =
    rocket === 1
      ? "calc(var(--width)*.127)"
      : rocket === 2
        ? "calc(var(--width)*.155)"
        : "";
  $("num").textContent = "0" + (rocket + 1);
  document.querySelector(".flag").classList.toggle("ru", rocket === 2);
  [country, maker, h, m, st, sites[base][0]].forEach(
    (v, j) =>
      ($(
        ["nation", "agency", "height", "mass", "stages", "location"][j],
      ).textContent = v),
  );
  all("#sky img").forEach((im, k) =>
    im.classList.toggle("active", k === rocket),
  );
  $("vessel").animate(
    [
      { opacity: 0, translate: "-8px" },
      { opacity: 1, translate: "0px" },
    ],
    { duration: 280 },
  );
  $("site").querySelector(".globe").style.backgroundPosition =
    "center," +
    (50 + sites[base][3] * 0.35) +
    "% 38%," +
    (50 + sites[base][3] * 0.35) +
    "% 38%";
}
$("prev").onclick = () => change(rocket - 1);
$("next").onclick = () => change(rocket + 1);
import { network } from "./network.js";
import { engine, asset } from "./world.js";
import { PI, TAU, V, clamp, mix } from "./models.js";
import { validPosition } from "./interiors.js";
import { init, audio, beep } from "./audio.js";
const planets = [
  ["earth", "Earth", "earth_daymap", 7.66, 408],
  ["moon", "Moon", "moon", 1.62, 110],
  ["mars", "Mars", "mars", 3.43, 325],
  ["mercury", "Mercury", "mercury", 2.93, 160],
  ["venus", "Venus", "venus_atmosphere", 7.21, 380],
  ["jupiter", "Jupiter", "jupiter", 41.3, 2100],
  ["saturn", "Saturn", "saturn", 24.5, 1600],
  ["uranus", "Uranus", "uranus", 14.7, 880],
  ["neptune", "Neptune", "neptune", 16.4, 990],
];
const points = [
  ["deep", "Deep Space", "Outer fleet", "FastForward"],
  ["iss", "ISS", "Dock & explore", "Satellite"],
  ["starlink", "Starlink", "Satellite train", "SatelliteDish"],
  ["roadster", "Tesla Roadster", "Solar flyby", "Car"],
  ["relay", "Sentinel", "Military satellite", "Radio"],
  ["citadel", "Helix Citadel", "Fleet battle", "Shield"],
];
const safeRead = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("apogee." + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, obj) => {
  try {
    localStorage.setItem("apogee." + key, JSON.stringify(obj));
  } catch {
    toast("Storage unavailable. Export to keep your changes.");
  }
};
let worlds = safeRead("worlds", []),
  progress = safeRead("progress", {}),
  prefs = {
    on: true,
    volume: 0.52,
    music: true,
    quality: "Auto",
    ...safeRead("prefs", {}),
  };
const s = {
  phase: "pad",
  t: 0,
  age: 0,
  base: 0,
  id: 0,
  cam: false,
  yaw: 0,
  pitch: 0,
  zoom: 1,
  body: "earth_daymap",
  world: null,
  target: "earth",
  lon: 0,
  lat: 0,
  lift: 0,
  nose: 0,
  bank: 0,
  alt: 0,
  speed: "0.00",
  dx: 0,
  dy: 0,
  dist: 16,
  pos: new V(),
  offset: new V(),
  velocity: new V(),
  foes: [],
  name: "Dragon",
};
let sim,
  rate = 1,
  paused = false,
  elapsed = 0,
  keys = {},
  action,
  secondary,
  mode = "",
  nextTarget = "earth",
  autopilot = false,
  weapon = false,
  charge = 0,
  health = 100,
  score = 0,
  lock = 0,
  stage = -1,
  previous = performance.now(),
  speedFactor = 1,
  direction = 0,
  shots = [],
  shock = 0,
  room = "",
  drag = null;
const dialog = $("modal"),
  fx = $("fx"),
  ctx = fx.getContext("2d");
let adaptive = 1,
  windowSeconds = 0,
  frames = 0,
  cooldown = 2;
function regulate(dt) {
  if (prefs.quality !== "Auto" || dialog.open) return;
  cooldown -= dt;
  if (cooldown > 0) return;
  windowSeconds += dt;
  frames++;
  if (windowSeconds < 2.1) return;
  const fps = frames / windowSeconds;
  const next =
    fps < 38
      ? Math.max(0.86, adaptive - 0.07)
      : fps > 56
        ? Math.min(1, adaptive + 0.05)
        : adaptive;
  frames = windowSeconds = 0;
  if (Math.abs(next - adaptive) > 0.01) {
    cooldown = next < adaptive ? 1.5 : 6;
    adaptive = next;
    fit();
  }
}
function renderScale(quality) {
  const dpr = window.devicePixelRatio || 1;
  const [ratio, cap] = {
    Auto: [
      Math.max(1.12, Math.min(dpr, innerWidth < 800 ? 1.65 : 1.85)),
      4100000,
    ],
    High: [Math.max(1.25, Math.min(2, dpr)), 5600000],
    Ultra: [Math.max(1.6, dpr), 8400000],
    Low: [0.8, 1300000],
  }[quality];
  return (
    Math.min(ratio, Math.sqrt(cap / (innerWidth * innerHeight))) *
    (quality === "Auto" ? adaptive : 1)
  );
}
function resolution() {
  const q = renderScale(prefs.quality);
  return (
    prefs.quality +
    " · " +
    Math.floor(q * innerWidth) +
    " × " +
    Math.floor(q * innerHeight)
  );
}
function fit() {
  const q = renderScale(prefs.quality);
  if ($("quality")) $("quality").querySelector("b").textContent = resolution();
  if (renderer) {
    renderer.setPixelRatio(q);
    renderer.setSize(innerWidth, innerHeight, false);
  }
  sim?.resize(q);
  const d = Math.min(devicePixelRatio, 1.5);
  fx.width = innerWidth * d;
  fx.height = innerHeight * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
window.addEventListener("resize", fit);
fit();
function ensure() {
  if (!sim)
    try {
      sim = engine($("flight"), renderer);
      fit();
    } catch (e) {
      console.error(e);
      modal(
        "Graphics unavailable",
        "<p>Enable WebGL 2 and hardware acceleration in your browser, then reload the simulator.</p>",
      );
      return false;
    }
  return true;
}
function volume() {
  const run = !(
    paused ||
    document.hidden ||
    (dialog.open && mode !== "studio")
  );
  audio(
    prefs.on && run,
    prefs.volume,
    phase === "ascent"
      ? cam
        ? 0.36
        : 0.92
      : phase === "count"
        ? 0.21
        : phase === "warp"
          ? 0.33
          : phase === "station"
            ? 0.04
            : 0.012,
    prefs.music,
  );
  $("audio").innerHTML = ic(prefs.on ? "Volume2" : "VolumeX");
  $("audio").title = (prefs.on ? "Mute" : "Enable sound") + " (V)";
}
document.addEventListener(
  "pointerdown",
  () => {
    init();
    volume();
  },
  { once: true },
);
document.addEventListener("click", (e) => {
  if (e.target.closest("button") && prefs.on) beep(384, 0.047, 0.024, 184);
});
$("audio").onclick = () => {
  prefs.on = !prefs.on;
  save("prefs", prefs);
  volume();
};
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Use your browser’s full-screen control");
  }
};
document.addEventListener("fullscreenchange", () => {
  $("full").innerHTML = ic(
    document.fullscreenElement ? "Minimize" : "Maximize",
  );
  fit();
});
function resetView() {
  s.yaw = s.pitch = 0;
  s.zoom = 1;
}
function setCam(active) {
  if (["duel", "run"].includes(phase)) return;
  if (active && !ensure()) return;
  cam = active;
  resetView();
  document.body.classList.toggle("cabin", cam);
  $("outside").setAttribute("aria-pressed", !cam);
  $("inside").setAttribute("aria-pressed", cam);
  $("sky").style.opacity = !cam && ["pad", "count"].includes(phase) ? "1" : "0";
  if (phase === "pad" && !cam && !bridge?.mode()) sim?.clear();
  if (active && phase === "pad")
    toast("Drag to look around · Double-tap to recenter");
  volume();
}
$("outside").onclick = () => setCam(false);
$("inside").onclick = () => setCam(true);
let quiet = false;
function toggleHUD() {
  if (["pad", "count", "duel", "run"].includes(phase)) return;
  radar.hide();
  quiet = !quiet;
  document.body.classList.toggle("quiet", quiet);
  $("hideHud").title = quiet ? "Show instruments (H)" : "Hide instruments (H)";
}
$("hideHud").onclick = toggleHUD;
const updateText = (id, text) => {
  if ($(id).textContent !== String(text)) $(id).textContent = text;
};
function phaseTo(v) {
  if (quiet) toggleHUD();
  radar.hide();
  phase = v;
  s.phase = v;
  s.peers = [];
  if (
    [
      "count",
      "space",
      "pad",
      "station",
      "battle",
      "dock",
      "warp",
      "run",
      "crash",
      "docked",
    ].includes(v)
  )
    queueMicrotask(() => sync());
  document.body.dataset.phase = v;
  if (v !== "space") s.collision = false;
  $("preflight").hidden = v !== "pad";
  $("hud").hidden = ["pad", "count"].includes(v);
  $("count").hidden = v !== "count";
  $("sky").style.opacity = !cam && ["pad", "count"].includes(v) ? "1" : "0";
  $("run").hidden = !(v === "pad" || v === "space");
  $("map").disabled = ["count", "warp", "duel", "run"].includes(v);
  $("deep").hidden =
    ["count", "warp", "battle", "duel", "run"].includes(v) ||
    (v === "space" && s.target === "deep");

  document.querySelector(".cameras").hidden = [
    "station",
    "crash",
    "duel",
    "run",
  ].includes(v);
  $("cross").hidden = !["dock", "battle", "duel"].includes(v);
  $("timebar").hidden = ["pad", "count", "duel", "run"].includes(v);
  $("warp").disabled = ["dock", "battle", "station", "warp"].includes(v);
  if ($("warp").disabled) scaleTime(1);
  $("padkeys").hidden = ![
    "space",
    "dock",
    "ascent",
    "station",
    "battle",
    "duel",
    "run",
  ].includes(v);
  $("assist").textContent = "";
  controls("");
  keys = {};
  drag = null;
  autopilot = false;
  s.t = 0;
  volume();
}
function ui(tag, title, status = "", m1 = "Altitude", m2 = "Velocity") {
  updateText("tag", tag);
  updateText("mission", title);
  updateText("status", status);
  updateText("metric1", m1);
  updateText("metric2", m2);
}
function controls(prompt, label, func, icon = "Navigation", label2, fn2) {
  updateText("prompt", prompt);
  action = func;
  secondary = fn2;
  $("action").hidden = !label;
  $("alt").hidden = !label2;
  if (label) $("action").innerHTML = ic(icon) + label;
  if (label2) $("alt").textContent = label2;
}
$("action").onclick = () => action?.();
$("alt").onclick = () => secondary?.();
function scaleTime(v) {
  rate = v;
  $("warp").textContent = v + "×";
  if (phase === "ascent")
    $("action").innerHTML =
      ic("FastForward") + (v === 1 ? "Fast forward" : "Normal speed");
}
$("warp").onclick = () => scaleTime(rate === 1 ? 2 : rate === 2 ? 5 : 1);
function pause(value) {
  paused = value;
  $("pause").innerHTML = ic(paused ? "Play" : "Pause");
  $("pause").title = paused ? "Resume (P)" : "Pause (P)";
  volume();
}
$("pause").onclick = () => pause(!paused);
function record(key) {
  progress[key] = true;
  save("progress", progress);
}
function home() {
  close();
  s.follow = null;
  s.followTarget = null;
  phaseTo("pad");
  change(rocket);
  nextTarget = "earth";
  setCam(false);
  pause(false);
  scaleTime(1);
  elapsed = 0;
  shots = [];
  weapon = false;
  sim?.clear();
  bridge?.lobby();
  ctx.clearRect(0, 0, innerWidth, innerHeight);
}
function flash(color) {
  $("flash").style.background = color || "";
  $("flash").animate(
    [{ opacity: 0 }, { opacity: 0.96, offset: 0.21 }, { opacity: 0 }],
    { duration: 940 },
  );
}
function start(dest = "earth") {
  if (bridge?.mode()) bridge.legacy();
  if (phase !== "pad" || !ensure()) return;
  init();
  sim.loadISS();
  if (dest === "earth") cue("launch");
  nextTarget = dest;
  elapsed = 0;
  stage = -1;
  weapon = !!progress.linked;
  s.id = rocket;
  s.name = rockets[rocket][7];
  s.base = base;
  s.lon = (sites[base][3] * PI) / 180;
  s.lat = (sites[base][4] * PI) / 180;
  s.body = "earth_daymap";
  s.world = null;
  s.target = "earth";
  s.lift = 0;
  s.bank = 0;
  s.nose = 0;
  s.offset.set(0, 0, 0);
  s.height = 0;
  s.alt = 0;
  s.speed = "0.00";
  speedFactor = 1;
  direction = 0;
  pause(false);
  scaleTime(1);
  phaseTo("count");
  $("count").textContent = "3";
  beep(552, 0.32);
  if (!cam) resetView();
}
$("start").onclick = () => start();
function ascend() {
  phaseTo("ascent");
  controls(
    "",
    "Fast forward",
    () => scaleTime(rate === 1 ? 5 : 1),
    "FastForward",
  );
  $("assist").textContent = "Drag to look around · WASD to steer";
  ui(sites[base][0], rockets[rocket][0], "Lift-off");
  beep(108, 0.88, 0.42, 29);
}
const customById = (id) =>
  worlds.find((x) => x.id === id) || shared.find((x) => x.id === id);
const dataById = (id) =>
  planets.find((x) => x[0] === id) || points.find((x) => x[0] === id);
const nameOf = (id) =>
  id === "interior"
    ? "ISS interior"
    : customById(id)?.name || dataById(id)?.[1] || "Earth";
function orbit(id, reset = true) {
  const world = customById(id),
    def = planets.find((x) => x[0] === id);
  s.target = id;
  s.collision = false;
  s.relative = new V();
  if (s.followTarget !== id) s.follow = null;
  s.body =
    world?.map ||
    def?.[2] ||
    (id === "roadster"
      ? "mars"
      : ["citadel", "deep"].includes(id)
        ? "saturn"
        : "earth_daymap");
  s.world = world || null;
  phaseTo("space");
  scaleTime(1);
  s.offset.set(0, 0, 0);
  s.range = 88;
  s.velocity.set(0, 0, 0);
  const planet = !!(world || def);
  s.dx = s.dy = 0;
  s.dist = 16;
  s.lift = 0;
  s.bank = 0;
  s.nose = 0;
  direction = 0;
  speedFactor = 1;
  if (reset) resetView();
  record(id);
  const travel = (x) => () => showMap(x);
  const help = "W/S  Speed   ·   A/D  Turn\n↑/↓  Altitude   ·   Drag  Look";
  $("assist").textContent = help;
  if (!planet)
    $("assist").textContent =
      "W/S  Forward & back   ·   A/D  Strafe\nQ/E  Down & up   ·   Drag  Look";
  if (id === "deep") {
    ui("Outer system", "Deep Space", "Saturn rendezvous", "Sector", "Convoy");
    controls(
      "",
      "Helix Citadel",
      () => showMap("citadel"),
      "Shield",
      "Find Sentinel",
      () => showMap("relay"),
    );
  } else if (planet) {
    ui("Free flight", nameOf(id), "In orbit  /  " + s.name);
    const dest = id === "earth" ? "iss" : "earth";
    controls(
      weapon ? "Click a planet to fire a pulse" : "",
      id === "earth" ? "Approach ISS" : "Return to Earth",
      travel(dest),
      "Orbit",
      id === "mars"
        ? "Caldera landing"
        : id === "earth"
          ? "Visit worlds"
          : weapon
            ? "Fire pulse"
            : "Visit worlds",
      id === "mars"
        ? () => bridge.visit("dust")
        : id === "earth" || !weapon
          ? bridge.worldMenu
          : () => fire(innerWidth / 2, innerHeight * 0.63),
    );
  } else if (id === "iss" || id === "relay") {
    const relay = id === "relay";
    ui(
      relay ? "Military satellite" : "Orbital rendezvous",
      nameOf(id),
      relay ? "Fictional relay · S-07" : "International Space Station",
    );
    controls(
      "",
      relay ? "Link satellite" : "Start docking",
      dock,
      "LocateFixed",
      "Earth orbit",
      travel("earth"),
    );
  } else if (id === "citadel") {
    ui("Outer system", "Helix Citadel", "A ring fortress beyond Saturn");
    controls(
      weapon ? "Weapons online" : "Link Sentinel to unlock combat",
      weapon ? "Start battle" : "Find Sentinel",
      weapon ? battle : travel("relay"),
      "Shield",
      "Navigation",
      showMap,
    );
  } else {
    ui(
      "Close encounter",
      nameOf(id),
      id === "roadster"
        ? "Solar orbit · Launched in 2018"
        : "Communications satellites",
    );
    controls(
      "",
      id === "roadster" ? "Fly to Mars" : "Find the Roadster",
      travel(id === "roadster" ? "mars" : "roadster"),
      "Navigation",
      "Navigation",
      showMap,
    );
  }
}
function jump(id) {
  const origin = fromHere();
  close();
  pause(false);
  if (phase === "pad") {
    start(id);
    if (!sim || id === "earth") return;
  }
  if (id === "iss" || id === "interior") sim.loadISS();
  if (phase === "station" || phase === "crash") setCam(false);
  phaseTo("warp");
  nextTarget = id;
  s.travelTime = duration(id);
  s.destination = id;
  resetView();
  ui("Hyperspace", nameOf(id), "");
  updateText("routeName", origin + "  →  " + nameOf(id));
  updateText("leg", "Spooling up");
  $("progress").style.width = "0%";
  controls(
    "",
    "Skip jump",
    () => {
      s.t = s.travelTime;
    },
    "FastForward",
  );
  sound("jump");
}
function dock() {
  phaseTo("dock");
  resetView();
  s.nose = s.bank = 0;
  s.dx = 2.65;
  s.dy = -1.52;
  s.dist = 16;
  const relay = s.target === "relay";
  ui(
    relay ? "Signal alignment" : "Manual docking",
    relay ? "Sentinel" : "Harmony",
    "Center the blue ring with WASD",
    "Range",
    "Offset",
  );
  controls(
    "Move toward the blue ring",
    "Autopilot",
    () => {
      autopilot = !autopilot;
      $("action").innerHTML =
        ic("LocateFixed") + (autopilot ? "Manual control" : "Autopilot");
    },
    "LocateFixed",
    "Abort",
    () => orbit(s.target),
  );
  $("assist").textContent =
    "W/S  Up & down   ·   A/D  Strafe\nApproach starts when aligned.";
}
function completeDock() {
  const relay = s.target === "relay";
  s.dx = s.dy = 0;
  s.dist = 1.51;
  phaseTo("docked");
  beep(648, 0.24);
  setTimeout(() => beep(972, 0.37), 145);
  if (relay) {
    weapon = true;
    record("linked");
    ui("Link established", "Sentinel", "Pulse system online");
    controls(
      "",
      "Helix Citadel",
      () => showMap("citadel"),
      "Shield",
      "Select planet",
      showMap,
    );
  } else {
    record("dock");
    ui("Docking complete", "Harmony", "Hatch unlocked · ISS");
    controls("", "Enter ISS", enterISS, "Scan", "Undock", () => orbit("iss"));
  }
}
const modules = [
  ["Harmony", 0, 0, -1.34, 0, 0],
  ["Destiny", 0, 0, -7.75, 0, 0],
  ["Unity", 0, 0, -17, PI / 2, 0],
  ["Tranquility", -3.2, 0, -17, PI / 2, -0.15],
  ["Cupola", -6.7, -1.91, -17, PI / 2, -1.52],
];
function enterISS() {
  phaseTo("station");
  resetView();
  s.target = "iss";
  s.body = "earth_daymap";
  s.world = null;
  s.lift = 0;
  room = "";
  visit(0);
}
function visit(i) {
  const [name, x, y, z, yaw, pitch] = modules[i];
  s.pos.set(x, y, z);
  s.yaw = yaw;
  s.pitch = pitch;
  stationUI(i);
}
function stationUI(i) {
  if (modules[i][0] === room) return;
  room = modules[i][0];
  ui(
    "ISS  /  Interior",
    room,
    i === 4 ? "Nadir observation window" : "Microgravity · Drag to look",
    "Pressure",
    "Oxygen",
  );
  $("assist").textContent =
    "WASD  Float   ·   Q/E  Down / up\nDrag to turn your head";
  controls(
    "",
    i === 4 ? "Return to Harmony" : "Go to " + modules[i + 1][0],
    () => visit((i + 1) % 5),
    "Move",
    "Back to " + s.name,
    () => {
      completeDock();
      resetView();
    },
  );
  if (i === 4) record("cupola");
}
function battle() {
  phaseTo("battle");
  resetView();
  score = 0;
  health = 100;
  charge = 0;
  lock = 0;
  s.foes = Array.from({ length: 8 }, (_, i) => ({
    x: 0,
    y: 0,
    z: -13,
    active: true,
    seed: (TAU * i) / 8,
  }));
  ui("Intercept", "Helix Citadel", "Tap drones to fire", "Shields", "Drones");
  controls(
    "",
    "Fire pulse",
    () => fire(),
    "Crosshair",
    "Retreat",
    () => orbit("citadel"),
  );
  $("assist").textContent =
    "Move with WASD · Tap a target\nSpace fires at the nearest drone.";
}
function fire(x, y) {
  if (phase === "run") {
    if (charge > 0 || paused || dialog.open) return;
    const g = s.run.gates.find((g) => !g.done && g.when - s.t < 4.2);
    if (g && x != null) {
      const [u, v] = sim.project(
        g.x * Math.min(1, innerWidth / innerHeight) * 3.52,
        g.y * 2.36,
        0,
      );
      if (Math.hypot(u - x, v - y) < 32) {
        s.run.pointer = [g.x, g.y];
        return;
      }
    }
    const hit = pulse(s, sim, x, y);
    shots.push({
      x: hit?.[0] ?? x ?? innerWidth / 2,
      y: hit?.[1] ?? y ?? innerHeight / 2,
      time: 0,
    });
    sound("pulse");
    charge = 0.29;
    return;
  }
  if (phase === "duel") {
    duelShot(x, y);
    return;
  }
  if (!weapon || paused || dialog.open || charge > 0) return;
  let battle = phase === "battle",
    mx = x ?? innerWidth / 2,
    my = y ?? innerHeight / 2;
  if (!battle && (phase !== "space" || points.some((p) => p[0] === s.target)))
    return;
  let best = Infinity,
    enemy;
  if (battle) {
    for (const f of s.foes)
      if (f.active) {
        const [u, v, hidden] = sim.project(f.x, f.y, f.z);
        if (hidden) continue;
        const gap = Math.hypot(u - mx, v - my);
        if (gap < best) {
          best = gap;
          enemy = f;
        }
      }
    if (enemy && (x == null || best < Math.max(32, innerHeight * 0.069))) {
      enemy.active = false;
      score++;
      [mx, my] = sim.project(enemy.x, enemy.y, enemy.z);
      sound("burst", enemy.x / 7);
      shock = 0.08;
      if (score === 8) {
        finishBattle(true);
      }
    }
  }
  shots.push({ x: mx, y: my, time: 0 });
  charge = 0.16;
  sound("pulse");
}
function finishBattle(win) {
  phaseTo("victory");
  if (win) record("victory");
  ui(
    "Helix Citadel",
    win ? "Sector clear" : "Signal lost",
    win ? "Fleet neutralized" : "Shields depleted",
    "Shields",
    "Drones",
  );
  controls(
    "",
    win ? "Explore space" : "Retry battle",
    win ? showMap : battle,
    "Shield",
    "Return to Earth",
    () => jump("earth"),
  );
}
function close() {
  if (mode === "studio") endStudio();
  dialog.close();
  $("content").onclick = null;
  $("content").oninput = null;
  mode = "";
  volume();
  $("content").replaceChildren();
}
function modal(title, html, wide = false, kind = "menu") {
  if (dialog.open) close();
  mode = kind;
  updateText("modalTitle", title);
  dialog.className = kind === "studio" ? "studio" : wide ? "wide" : "";
  $("content").innerHTML = html;
  dialog.showModal();
  dialog.scrollTop = 0;
  volume();
  keys = {};
}
$("close").onclick = close;
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      close();
  }
});
$("site").onclick = () => {
  modal(
    "Launch site",
    "<p>Choose your starting position on Earth. Each site loads its assigned vehicle.</p>" +
      sites
        .map(
          ([name, place, coords, lon, lat, id], i) =>
            '<button data-site="' +
            i +
            '" class="place ' +
            (base === i ? "current" : "") +
            '"><span class="globe" style="background-position:center,' +
            (50 + lon * 0.35) +
            "% 38%," +
            (50 + lon * 0.35) +
            '% 38%"></span><span>' +
            name +
            "<small>" +
            place +
            " · " +
            rockets[id][0] +
            "</small><small>" +
            coords +
            "</small></span>" +
            (i === base ? ic("Check") : "") +
            "</button>",
        )
        .join(""),
  );
  all("[data-site]").forEach(
    (el, i) =>
      (el.onclick = () => {
        change(sites[i][5], i);
        close();
      }),
  );
};
function settings() {
  if (phase === "duel") return;
  radar.hide();
  const row = (text, v) =>
    '<div class="key">' + text + "<kbd>" + v + "</kbd></div>";
  modal(
    "Flight settings",
    '<div class="row"><label for="vol">Sound level</label><input id="vol" type="range" min="0" max="1" step=".01" value="' +
      prefs.volume +
      '"></div>' +
      '<button class="option" id="music">Orchestral score <b>' +
      (prefs.music ? "On" : "Off") +
      '</b></button><button class="option" id="quality">Graphics <b>' +
      resolution() +
      "</b></button>" +
      '<div class="row"><label for="power">Launch thrust <b id="thrustLevel">' +
      Math.round((prefs.power || 1) * 100) +
      '%</b></label><input id="power" type="range" min="0.75" max="1.25" step=".05" value="' +
      (prefs.power || 1) +
      '"></div>' +
      (phase !== "pad"
        ? '<button class="option" id="restart">End flight & return to arena ' +
          ic("RotateCcw") +
          "</button>"
        : "") +
      '<span class="sub">Controls</span>' +
      row("Turn / speed", "A D / W S") +
      row("Lift or pitch", "↑ ↓ or E Q") +
      row("Look / recenter", "Drag / L") +
      row("Lock view", "Y") +
      row("Land / exit vehicle", "Space / F") +
      row("Contracts / pilots", "J / B") +
      row("Fire / boost", "Space / Shift") +
      row("Change speed", "Scroll or + / −") +
      row("Cockpit / cinema", "C / H") +
      row("Guide / exit trial", "G / X") +
      row("Flyby camera on worlds", "K") +
      row("Flight menu", "Esc") +
      '<span class="sub">Exploration</span>' +
      row("Look around / recenter", "Drag / double-tap") +
      row("Exterior zoom", "Wheel / pinch") +
      row("Launch / primary action", "Space") +
      row("Camera / navigation", "C / M") +
      row("Plot Deep Space jump", "J") +
      row("Steer / move in ISS", "W A S D") +
      row("Altitude / float down & up", "↑ ↓ / Q E") +
      row("Daily mission", "G") +
      row("Pilot radar / ship", "R") +
      row("Time scale / pause", "T / P") +
      row("Hide instruments", "H") +
      row("Fire after relay link", "Click / tap") +
      '<details><summary>About & credits</summary>Apogee is an independent simulation. Vehicles, ground views, station interiors and orbits are approximations. The locations of encounters, spacecraft capabilities and elapsed time are fictionalized for play. Sentinel and Helix are fictional.<br><br>Music <a href="https://www.scottbuckley.com.au/library/starfire/" target="_blank" rel="noopener">Starfire by Scott Buckley</a> · www.scottbuckley.com.au · CC BY 4.0, transcoded. Reflections from Poly Haven, Hangar Interior (CC0).<br><br>ISS exterior adapted from <a target="_blank" rel="noopener" href="https://science.nasa.gov/resource/international-space-station-3d-model/">NASA / VTAD</a>. World maps and star field from <a target="_blank" rel="noopener" href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>, resized and recolored under <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Launch art created with Imagegen. Terrain from USGS, NASA GIBS and Copernicus. Contains modified Copernicus Sentinel data (2025). <a target="_blank" rel="noopener" href="credits.txt">Software credits</a>.</details>',
  );
  $("music").onclick = () => {
    prefs.music = !prefs.music;
    save("prefs", prefs);
    $("music").querySelector("b").textContent = prefs.music ? "On" : "Off";
    volume();
  };
  $("vol").oninput = (e) => {
    prefs.volume = +e.target.value;
    prefs.on = !!prefs.volume;
    save("prefs", prefs);
    volume();
  };
  $("quality").onclick = () => {
    let a = ["Auto", "High", "Ultra", "Low"];
    prefs.quality = a[(a.indexOf(prefs.quality) + 1) % a.length];
    save("prefs", prefs);
    fit();
  };
  if ($("restart")) $("restart").onclick = home;
  if ($("power"))
    $("power").oninput = (e) => {
      prefs.power = Number(e.target.value);
      save("prefs", prefs);
      updateText("thrustLevel", Math.round(prefs.power * 100) + "%");
    };
}
$("options").onclick = settings;
const esc = (str) =>
  str.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const duration = (id) =>
  ["iss", "starlink", "relay", "interior"].includes(id)
    ? 4.2
    : id === "deep" || id === "citadel"
      ? 7
      : 5.8;
const fromHere = () =>
  phase === "pad"
    ? sites[base][0]
    : phase === "station"
      ? "ISS interior"
      : nameOf(s.target);
function showMap(selected) {
  if (["count", "warp", "duel", "run"].includes(phase)) return;
  radar.hide();
  const item = (id, title, sub, icon) =>
    '<button data-to="' +
    id +
    '" class="target ' +
    (phase !== "pad" && s.target === id ? "current" : "") +
    '">' +
    icon +
    "<span>" +
    esc(title) +
    "<small>" +
    sub +
    "</small></span>" +
    (progress[id] ? '<span class="check">' + ic("Check") + "</span>" : "") +
    "</button>";
  const planetIcon = (map, rings = false) =>
    '<span class="globe ' +
    (rings ? "saturn" : "") +
    '" style="background-image:radial-gradient(circle at 30% 26%,#adcaff16 13%,#28558e24 43%,#060f29cf 66%,#000 85%),url(' +
    asset(map + ".webp") +
    ');background-size:cover,220% 100%"></span>';
  const direct = typeof selected === "string";
  const route = direct
    ? selected
    : phase === "pad"
      ? "earth"
      : s.target === "earth"
        ? "iss"
        : s.target === "deep"
          ? "citadel"
          : "deep";
  const tip =
    $("assist").textContent ||
    (phase === "pad"
      ? "Use Launch rocket for the full ascent. Choose Hyperspace to start in space."
      : "Drag to look around.");
  modal(
    "Navigation",
    '<div class="bridge"><section id="course"></section><div class="catalog"><button class="option" id="toWorlds">Worlds & arena ' +
      ic("Globe") +
      '</button><span class="sub">Destinations</span><div class="destinations">' +
      points
        .map(([id, n, d, icon]) =>
          item(id, n, d, '<span class="badge">' + ic(icon) + "</span>"),
        )
        .join("") +
      (progress.dock
        ? item(
            "interior",
            "ISS interior",
            "Board station",
            '<span class="badge">' + ic("Scan") + "</span>",
          )
        : "") +
      "</div>" +
      '<span class="sub">Solar system</span><div class="destinations">' +
      planets
        .map(([id, n, m]) =>
          item(
            id,
            n,
            id === "earth" ? "Free flight" : "Enter orbit",
            planetIcon(m, id === "saturn"),
          ),
        )
        .join("") +
      "</div>" +
      '<span class="sub" id="sharedcap">Shared universe <span class="dot" id="netstate"></span></span><div class="destinations" id="worldlist"></div>' +
      '<span class="sub">My universe</span><div class="destinations">' +
      worlds
        .map((w) =>
          item(w.id, w.name, "Visit world", planetIcon(w.map, w.rings)),
        )
        .join("") +
      "</div>" +
      '<div class="tools"><button class="option" id="create">' +
      ic("Globe") +
      ' World builder</button><button class="option" id="import">Import</button><button class="option" id="export" ' +
      (!worlds.length ? "disabled" : "") +
      ">Export</button></div>" +
      (phase !== "pad"
        ? '<button class="option" id="hangar">Return to launch site ' +
          ic("RotateCcw") +
          "</button>"
        : "") +
      '</div></div><input id="file" type="file" accept=".json,application/json" hidden>',
    true,
  );
  dialog.classList.add("nav");
  renderShared();
  function plot(id) {
    const same =
      phase !== "pad" &&
      (phase === "station" ? id === "interior" : s.target === id);
    const launch = phase === "pad" && id === "earth";
    const title = esc(nameOf(id)),
      desc =
        points.find((p) => p[0] === id)?.[2] ||
        (id === "interior" ? "Board station" : "Orbital flight");
    const time = launch ? [24, 27, 25][rocket] + 3 : duration(id);
    const image = customById(id)?.map || planets.find((p) => p[0] === id)?.[2];
    const scene = image
      ? '<div class="navBody" style="background-image:url(' +
        asset(image + ".webp") +
        ')"></div>'
      : '<div class="navScene" style="background-image:url(' +
        asset("nav-" + (id === "interior" ? "iss" : id) + ".webp") +
        ')"></div>';
    $("course").innerHTML =
      '<div class="courseArt">' +
      scene +
      "<small>" +
      desc +
      "</small><h3>" +
      title +
      "</h3></div>" +
      '<div class="trip"><div><small>From</small><strong>' +
      esc(fromHere()) +
      '</strong></div><div class="path">' +
      ic("Navigation") +
      "</div><div><small>To</small><strong>" +
      title +
      "</strong></div></div>" +
      '<div class="jumpLine"><span>' +
      (same ? "Current location" : launch ? "Launch sequence" : "Hyperspace") +
      "</span><b>" +
      (same ? "" : time + " SEC") +
      "</b></div>" +
      '<button class="primary" id="engage">' +
      ic(launch ? "Rocket" : "FastForward") +
      (same ? "Resume flight" : launch ? "Launch rocket" : "Engage jump") +
      "</button>" +
      '<div class="navHint">' +
      esc(tip) +
      "</div>";
    all(".target[data-to]").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.to === id),
    );
    $("engage").onclick = () => (same ? close() : jump(id));
  }
  $("content").onclick = (e) => {
    const el = e.target.closest("[data-to]");
    if (el) plot(el.dataset.to);
  };
  plot(route);
  $("toWorlds").onclick = () => bridge.worldMenu();
  if ($("hangar")) $("hangar").onclick = home;
  $("create").onclick = () => studio();
  $("import").onclick = () => $("file").click();
  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw Error();
      const data = JSON.parse(await file.text());
      if (
        !Array.isArray(data.worlds) ||
        data.worlds.length > 48 ||
        !data.worlds.length ||
        data.version !== 1
      )
        throw Error();
      const list = data.worlds.map(validateWorld);
      if (worlds.length + list.length > 48) throw Error();
      for (let w of list)
        if (
          !worlds.some(
            (v) =>
              v.name === w.name &&
              v.tint === w.tint &&
              v.map === w.map &&
              v.rings === w.rings &&
              v.air === w.air &&
              v.radius === w.radius,
          )
        )
          worlds.push(w);
      save("worlds", worlds);
      showMap();
      $("modal").scrollTop = $("modal").scrollHeight;
    } catch {
      e.target.value = "";
      $("content").querySelector("p").textContent =
        "Use an Apogee universe JSON file with up to 48 worlds.";
    }
  };
  $("export").onclick = () => {
    const link = document.createElement("a"),
      url = URL.createObjectURL(
        new Blob([JSON.stringify({ version: 1, worlds }, null, 2)], {
          type: "application/json",
        }),
      );
    link.download = "apogee-universe.json";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
}
$("map").onclick = showMap;
$("deep").onclick = () => showMap("deep");
const uid = () =>
  "world" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function validateWorld(w) {
  if (
    !w ||
    typeof w.name !== "string" ||
    !w.name.trim() ||
    !planets.some((p) => p[2] === w.map) ||
    ![w.air, w.tint].every(
      (c) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c),
    ) ||
    typeof w.radius !== "number" ||
    typeof w.rings !== "boolean"
  )
    throw Error();
  return {
    id: uid(),
    name: w.name.trim().slice(0, 22),
    map: w.map,
    air: w.air,
    tint: w.tint,
    rings: w.rings,
    radius: clamp(w.radius, 0.36, 2),
  };
}
let preview;
function endStudio() {
  preview = null;
  document.body.classList.remove("editing");
  if (phase === "pad" && !cam && !bridge?.mode()) sim?.clear();
}
function studio(index = -1) {
  if (!ensure()) return;
  const w = worlds[index] || {
    name: "Kepler " + (worlds.length + 1),
    map: "moon",
    tint: "#a7efff",
    air: "#158afa",
    radius: 1,
    rings: true,
  };
  modal(
    "World builder",
    '<label class="row">Edit<select id="choose"><option value="-1">New planet</option>' +
      worlds
        .map(
          (w, i) =>
            '<option value="' +
            i +
            '" ' +
            (index === i ? "selected" : "") +
            ">" +
            esc(w.name) +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      '<label class="row">Name <input id="wname" maxlength="22" value="' +
      esc(w.name) +
      '"></label>' +
      '<label class="row">Surface <select id="surface">' +
      planets
        .map(
          ([id, n, m]) =>
            '<option value="' +
            m +
            '" ' +
            (w.map === m ? "selected" : "") +
            ">" +
            n +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      '<label class="row">Terrain tint <input type="color" id="tint" value="' +
      w.tint +
      '"></label><label class="row">Atmosphere <input type="color" id="air" value="' +
      w.air +
      '"></label>' +
      '<label class="row">Radius <input id="radius" type="range" min=".36" max="2" step=".02" value="' +
      w.radius +
      '"></label><label class="row">Rings <input type="checkbox" id="rings" ' +
      (w.rings ? "checked" : "") +
      "></label>" +
      '<label class="row">Share with other pilots <input type="checkbox" id="share" ' +
      (w.shared ? "checked" : "") +
      '></label><p id="publishinfo">Shared planets are public. Only this browser can edit them.</p>' +
      '<button id="build" class="primary">' +
      ic("Globe") +
      'Save & fly</button><button id="save" class="option">Save to my universe ' +
      ic("Check") +
      "</button>" +
      (index >= 0
        ? '<button id="deletePlanet" class="option">Remove planet</button>'
        : ""),
    false,
    "studio",
  );
  document.body.classList.add("editing");
  preview = {
    ...s,
    phase: "editor",
    cam: false,
    yaw: 0,
    pitch: 0,
    zoom: 1,
    lon: 0,
    lat: 0.1,
    lift: 0,
    bank: 0,
    nose: 0,
    target: "editor",
    world: null,
  };
  function read() {
    preview.world = {
      id: w.id || uid(),
      map: $("surface").value,
      name: $("wname").value.trim(),
      rings: $("rings").checked,
      air: $("air").value,
      tint: $("tint").value,
      radius: +$("radius").value,
    };
    preview.body = preview.world.map;
  }
  read();
  $("content").oninput = () => {
    if (mode === "studio") read();
  };
  $("choose").onchange = (e) => studio(+e.target.value);
  async function commit(fly) {
    read();
    const n = preview.world;
    if (!n.name) {
      $("wname").focus();
      return;
    }
    if (index < 0 && worlds.length >= 48) {
      updateText(
        "publishinfo",
        "This universe holds 48 planets. Select a planet to edit.",
      );
      return;
    }
    n.shared = $("share").checked;
    if (n.shared || w.shared) {
      $("build").disabled = $("save").disabled = true;
      updateText("publishinfo", "Syncing with mission control…");
      const ok = await sync(n.shared ? { publish: n } : { remove: n.id });
      if (mode !== "studio") return;
      if (!ok) {
        $("build").disabled = $("save").disabled = false;
        updateText(
          "publishinfo",
          "Unable to sync. Check your connection or save a private copy.",
        );
        return;
      }
    }
    if (index < 0) worlds.push(n);
    else worlds[index] = n;
    save("worlds", worlds);
    if (s.target === n.id) {
      s.world = n;
      s.body = n.map;
      updateText("mission", n.name);
    }
    close();
    if (fly) jump(n.id);
    else showMap();
  }
  $("build").onclick = () => commit(true);
  $("save").onclick = () => commit(false);
  if ($("deletePlanet"))
    $("deletePlanet").onclick = async (e) => {
      if (!e.target.dataset.confirm) {
        e.target.dataset.confirm = "1";
        e.target.textContent = "Confirm removal of " + w.name;
        return;
      }
      if (w.shared && !(await sync({ remove: w.id }))) {
        updateText("publishinfo", "Reconnect to remove a shared planet.");
        return;
      }
      worlds.splice(index, 1);
      save("worlds", worlds);
      close();
      if (phase === "space" && s.target === w.id) orbit("earth");
      showMap();
    };
}
function keyAction(code) {
  if (code === "KeyG" && !$("run").hidden) {
    brief();
    return;
  }
  if (phase === "run") {
    if (code === "Space") fire();
    if (code === "KeyP" || code === "Escape") {
      pause(!paused);
      $("runPause").innerHTML = ic(paused ? "Play" : "Pause");
    }
    if (code === "KeyV") $("audio").click();
    return;
  }
  if (code === "KeyR" || (code === "Escape" && !$("contacts").hidden)) {
    radar.toggle();
    return;
  }
  if (phase === "duel") {
    if (code === "Space") duelShot();
    return;
  }
  if (code === "Space") {
    if (phase === "pad") start();
    else if (
      phase === "space" &&
      weapon &&
      !points.some((p) => p[0] === s.target)
    )
      fire(innerWidth / 2, innerHeight * 0.63);
    else if (!paused) action?.();
  }
  if (code === "KeyC" && !["station", "crash"].includes(phase)) setCam(!cam);
  if (code === "KeyH") toggleHUD();
  if (code === "KeyF") $("full").click();
  if (code === "KeyM") showMap();
  if (code === "KeyJ") showMap("deep");
  if (code === "KeyP" && !$("hud").hidden) pause(!paused);
  if (code === "KeyV") $("audio").click();
  if (code === "KeyT" && !$("hud").hidden) $("warp").click();
  if (code === "Escape") settings();
  if (phase === "pad" && ["ArrowLeft", "ArrowRight"].includes(code))
    change(rocket + (code === "ArrowLeft" ? -1 : 1));
}
window.onkeydown = (e) => {
  if (dialog.open) {
    if (e.code === "KeyM" && mode === "menu" && e.target.tagName !== "INPUT")
      close();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.key === "Tab") return;
  if (e.code === "Escape" || e.code === "Space" || e.code.startsWith("Arrow"))
    e.preventDefault();
  if (!e.repeat) {
    init();
    keys[e.code] = 1;
    keyAction(e.code);
  }
};
window.onkeyup = (e) => delete keys[e.code];
window.onblur = () => {
  keys = {};
  drag = null;
};
document.addEventListener("visibilitychange", () => {
  keys = {};
  volume();
  previous = performance.now();
});
for (const el of all("#padkeys button")) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    keys[el.dataset.key] = 1;
    el.classList.add("active");
  };
  el.onlostpointercapture =
    el.onpointercancel =
    el.onpointerup =
      () => {
        delete keys[el.dataset.key];
        el.classList.remove("active");
      };
}
const canvas = $("flight"),
  fingers = new Map();
function spacing() {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
canvas.onpointerdown = (e) => {
  if (paused) return;
  radar.hide();
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  drag = {
    x: e.clientX,
    y: e.clientY,
    startX: s.run?.x,
    startY: s.run?.y,
    yaw: s.yaw,
    pitch: s.pitch,
    zoom: s.zoom,
    gap: fingers.size === 2 ? spacing() : 0,
    moved: false,
  };
};
canvas.onpointermove = (e) => {
  if (!drag || !fingers.has(e.pointerId) || phase === "duel") return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (phase === "run") {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.moved) {
      const scale = Math.min(innerHeight, innerWidth);
      s.run.pointer = [
        clamp(drag.startX + dx / (scale * 0.33), -1, 1),
        clamp(drag.startY - dy / (scale * 0.25), -1, 1),
      ];
    }
    return;
  }
  if (fingers.size === 2) {
    if (!cam && phase !== "station")
      s.zoom = clamp((drag.zoom * drag.gap) / spacing(), 0.48, 2.7);
    drag.moved = true;
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 6) drag.moved = true;
  const inside = cam || phase === "station";
  if (phase === "pad" && !cam) return;
  s.yaw = drag.yaw + dx * 0.006 * (inside ? 1 : -1);
  s.pitch = clamp(
    drag.pitch + dy * 0.005,
    inside ? -1.56 : -1.25,
    inside ? 1.56 : 1.25,
  );
};
canvas.onpointerup = (e) => {
  if (drag && !drag.moved) {
    const beacon =
      phase === "space" && !weapon ? sim.pick(e.clientX, e.clientY) : null;
    if (beacon) showMap(beacon);
    else fire(e.clientX, e.clientY);
  }
  if (drag && phase === "pad" && !cam && Math.abs(e.clientX - drag.x) > 60)
    change(rocket + (e.clientX < drag.x ? 1 : -1));
  fingers.delete(e.pointerId);
  drag = null;
};
canvas.onpointercancel = () => {
  drag = null;
  fingers.clear();
};
canvas.ondblclick = resetView;
canvas.onwheel = (e) => {
  if (phase !== "station" && !cam)
    s.zoom = clamp(s.zoom * Math.exp(e.deltaY * 0.0011), 0.48, 2.7);
};
const pressed = (...codes) => Number(codes.some((c) => keys[c]));
const axes = stick();
let previousMode,
  vertical = 0;
function simulate(dt) {
  if (previousMode !== phase) {
    axes.reset();
    vertical = 0;
    previousMode = phase;
  }
  const separate = ["station", "space", "battle"].includes(phase);
  const arrows = pressed("ArrowUp") - pressed("ArrowDown");
  const { yaw: hr, pitch: vr } = axes.step(
    pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft"),
    pressed("KeyW") - pressed("KeyS") || (separate ? 0 : arrows),
    dt,
  );
  const up = (vertical = ease(
    vertical,
    pressed("KeyE") - pressed("KeyQ") || (separate ? arrows : 0),
    dt,
    0.12,
  ));
  s.t += dt;
  s.age += dt;
  charge -= dt;
  shock -= dt;
  if (phase === "pad") return;
  if (phase !== "count") elapsed += dt;
  const t = s.t;
  if (phase === "run") {
    const r = s.run,
      old = r.hit;
    const ending = move(s, dt, hr, vr);
    if (r.hit !== old) shock = 0.25;
    updateText("mission", r.score.toLocaleString("en-US") + " pts");
    updateText("val1", r.hp + "%");
    updateText("val2", r.passes + " / 10");
    updateText(
      "task",
      [
        "Fly through the gates",
        "Tap drones • Dodge red marks",
        "Extract • Reach 6 gates",
      ][r.stage],
    );
    updateText("countdown", Math.ceil(60 - t) + "s  /  " + r.kills + " drones");
    $("clockline").style.width = 100 * clamp(1 - t / 60) + "%";
    if (ending) debrief(ending);
  } else if (phase === "duel") {
    s.ax = clamp(s.ax + hr * 1.12 * dt, -1, 1);
    s.ay = clamp(s.ay + vr * 1.12 * dt, -1, 1);
    const match = s.duel;
    s.bx = mix(s.bx, match.ox || 0, clamp(dt * 8));
    s.by = mix(s.by, match.oy || 0, clamp(dt * 8));
    const countdown = Math.ceil((s.beginAt - Date.now()) / 1000);
    updateText(
      "status",
      countdown > 0 ? "Get ready · " + countdown : "Tap the rival ship to fire",
    );
    updateText("val1", match.shield + "%");
    updateText("val2", match.remote + "%");
  } else if (phase === "count") {
    const n = 3 - Math.floor(t);
    if (n <= 0) {
      flash();
      ascend();
      return;
    }
    if ($("count").textContent !== String(n)) {
      beep(n === 1 ? 830 : 552, 0.28);
      updateText("count", n);
    }
  } else if (phase === "ascent") {
    const maximum = [24, 27, 25][rocket],
      f = clamp(t / maximum);
    s.height = 408 * f ** 3.25 + 0.009 * t * t * (1 - f);
    s.alt = s.height.toFixed(f < 0.3 ? 2 : 0);
    s.speed = (7.66 * f ** 1.48).toFixed(2);
    s.lon += f * f * (0.008 + hr * 0.009) * dt;
    s.lat += 0.008 * f * f * vr * dt;
    s.bank = clamp(s.bank + hr * dt * 0.86, -1, 1);
    s.nose = clamp(s.nose + vr * dt * 0.65, -1, 1);
    const i = t < 4 ? 0 : t < 8 ? 1 : t < 11 ? 2 : t < 15 ? 3 : t < 19 ? 4 : 5;
    if (i !== stage) {
      stage = i;
      updateText(
        "status",
        [
          "Lift-off",
          "Pitch program",
          rocket ? "Booster separation" : "Maximum dynamic pressure",
          "Stage separation",
          "Orbital insertion",
          "Spacecraft separation",
        ][i],
      );
      if (i === 3 || i === 5) beep(92, 0.42, 0.3, 34);
    }
    if (f >= 1) {
      const next = nextTarget;
      orbit("earth", false);
      toast("Orbit achieved · " + s.name);
      if (next !== "earth") jump(next);
    }
  } else if (phase === "warp") {
    const f = clamp(t / s.travelTime);
    $("progress").style.width = f * 100 + "%";
    updateText(
      "leg",
      f >= 1
        ? "Final approach"
        : (f < 0.23 ? "Departure" : f < 0.78 ? "Hyperspace" : "Arrival") +
            "  ·  " +
            (s.travelTime - t).toFixed(1) +
            " s",
    );
    if (t >= s.travelTime) {
      if (["iss", "interior"].includes(nextTarget) && !sim.ready()) {
        s.t = s.travelTime;
        updateText(
          "leg",
          sim.failed() ? "Station unavailable" : "Loading station geometry…",
        );
        if (sim.failed())
          controls(
            "",
            "Retry",
            () => {
              sim.retry();
              controls("");
            },
            "RotateCcw",
            "Return to Earth",
            () => orbit("earth"),
          );
        return;
      }
      if (nextTarget === "interior") enterISS();
      else orbit(nextTarget);
    }
  } else {
    const planet = planets.find((p) => p[0] === s.target);
    if (phase === "space" && (planet || s.world)) {
      const v = s.relative;
      v.x = clamp(v.x + hr * dt * 4, -18, 18);
      v.y = clamp(v.y + up * dt * 3, -9, 9);
      v.z = clamp(v.z - vr * dt * 4, -24, 24);
    }
    if (phase === "space" || phase === "battle") {
      s.bank = mix(s.bank, hr, clamp(dt * 4.1));
      s.nose = mix(s.nose, vr * 0.6, clamp(dt * 3.1));
      if (!planet && !s.world && phase === "space") {
        const v = s.velocity;
        v.addScaledVector(new V(hr, up, -vr), dt * 6.8)
          .multiplyScalar(Math.exp(-dt * 1.5))
          .clampLength(0, 5.4);
        s.offset.addScaledVector(v, dt);
        s.offset.x = clamp(s.offset.x, -13, 13);
        s.offset.y = clamp(s.offset.y, -6, 6);
        s.offset.z = clamp(
          s.offset.z,
          -(
            {
              iss: 90,
              deep: 40,
              roadster: 120,
              starlink: 120,
              relay: 120,
              citadel: 120,
            }[s.target] || 6
          ),
          13,
        );
      }
      if (phase === "space" && s.collision) {
        const speed = s.velocity.length() / 0.255;
        s.collision = false;
        if (speed > 0.42) {
          if (cam) setCam(false);
          phaseTo("crash");
          scaleTime(1);
          s.impact = speed.toFixed(1);
          ui("Hull breach", "Collision", "Vehicle destroyed", "Impact", "Hull");
          controls(
            "",
            "Retry approach",
            () => orbit(s.target),
            "RotateCcw",
            "Navigation",
            showMap,
          );
          shock = 0.5;
          flash("#ff9d59");
          sound("hurt");
        } else {
          s.offset.z += 0.1;
          s.velocity.set(0, 0, 0);
        }
      }
      direction += s.bank * dt * 1.1;
      speedFactor = clamp(
        speedFactor + (pressed("KeyW") - pressed("KeyS")) * dt * 0.39,
        0.18,
        2.6,
      );
      s.lift = clamp(s.lift + up * dt * 0.52, -0.96, 2);
    }
    s.lon += Math.cos(direction) * dt * 0.006 * speedFactor;
    s.lat += Math.sin(direction) * dt * 0.006 * speedFactor;
    s.alt = Math.round((planet?.[4] || 408) * (1 + s.lift * 0.46));
    s.speed = ((planet?.[3] || 7.66) * speedFactor).toFixed(2);
    if (phase === "station") {
      const v = new V();
      v.set(
        hr,
        up + vr * Math.sin(s.pitch),
        -vr * Math.cos(s.pitch),
      ).applyAxisAngle(new V(0, 1, 0), s.yaw);
      if (v.length() > 1) v.normalize();
      v.multiplyScalar(dt * 2.7);
      for (let axis of ["x", "z", "y"]) {
        const b = s.pos.clone();
        b[axis] += v[axis];
        if (validPosition(b.x, b.y, b.z)) s.pos.copy(b);
      }
      stationUI(
        s.pos.x < -5.75
          ? 4
          : s.pos.x < -1.62
            ? 3
            : s.pos.z < -14
              ? 2
              : s.pos.z < -6
                ? 1
                : 0,
      );
    }
    if (phase === "dock") {
      const v = clamp(s.dist * 0.26, 0.58, 3.8) * dt;
      if (autopilot) {
        s.dx *= Math.exp(-dt * 2);
        s.dy *= Math.exp(-dt * 2);
      } else {
        s.dx = clamp(s.dx - hr * v, -s.dist * 0.5, s.dist * 0.5);
        s.dy = clamp(s.dy - vr * v, -s.dist * 0.4, s.dist * 0.4);
      }
      const ready = Math.hypot(s.dx, s.dy) < 0.37;
      if (ready) {
        s.dist = Math.max(1.51, s.dist - dt * 3.2);
        s.dx *= Math.exp(-dt * 1.9);
        s.dy *= Math.exp(-dt * 1.9);
      }
      updateText(
        "status",
        ready
          ? "Aligned · Closing range"
          : autopilot
            ? "Autopilot active"
            : "Align the blue ring with the reticle",
      );
      if (s.dist <= 1.51) completeDock();
    }
    if (phase === "battle") {
      for (let [i, e] of s.foes.entries()) {
        let a = e.seed + t * 0.27,
          f = Math.min(innerWidth / innerHeight, 1.4);
        e.x = Math.sin(a) * f * (4 + (i % 3)) * 0.95 - s.bank * 1.62;
        e.y = Math.cos(a) * (3 + (i % 2)) - s.nose * 2;
        const attack = (t + i * 3.1) % 24.8;
        e.z = -12 + Math.sin(t * 0.8 + i) * 3.2;
        if (e.active && attack > 22) {
          const f = clamp((attack - 22) / 2.8);
          e.x = mix(
            e.x,
            -1.19 / Math.max(1, (0.95 * innerHeight) / innerWidth) -
              s.bank * 2.7,
            f,
          );
          e.y = mix(e.y, -1.16 - s.nose * 3.9, f);
          e.z = mix(e.z, 1.3, f);
          if (
            Math.hypot(
              e.x +
                1.22 / Math.max(1, (0.95 * innerHeight) / innerWidth) -
                s.bank * 0.36,
              e.y + 1.16 - s.nose * 0.57,
              e.z + 0.32 + s.nose * 0.46,
            ) < 1.32
          ) {
            e.active = false;
            health = 0;
            s.impact = "34";
            shock = 0.74;
            phaseTo("crash");
            scaleTime(1);
            if (cam) setCam(false);
            ui("Helix Citadel", "Collision", "Drone impact", "Impact", "Hull");
            controls(
              "",
              "Retry intercept",
              battle,
              "RotateCcw",
              "Navigation",
              showMap,
            );
            flash("#ff843b");
            sound("hurt");
            return;
          }
        }
      }
      lock += dt;
      if (lock > 2.9) {
        lock = 0;
        if (!hr && !vr) {
          health -= 10;
          shock = 0.26;
          beep(102, 0.26, 0.23, 35);
        }
        if (health <= 0) finishBattle(false);
      }
    }
  }
  if (phase === "run") {
    return;
  }
  if (
    phase === "space" &&
    ["roadster", "relay", "starlink", "citadel"].includes(s.target)
  ) {
    updateText("metric1", "Range");
    updateText("metric2", "Relative");
    updateText("val1", Math.round(s.objectRange || 0) + " m");
    updateText("val2", (s.velocity.length() * 3.5).toFixed(1) + " m/s");
  } else if (phase === "space" && s.target === "iss") {
    updateText("metric1", "Range");
    updateText("metric2", "Relative");
    updateText("val1", s.range.toFixed(1) + " m");
    updateText("val2", (s.velocity.length() / 0.255).toFixed(1) + " m/s");
    updateText(
      "prompt",
      s.range < 25 && s.velocity.z < -0.4 ? "Impact risk · Brake with S" : "",
    );
  } else if (phase === "crash") {
    updateText("val1", s.impact + " m/s");
    updateText("val2", "0%");
  } else if (phase === "duel") {
    /* Match telemetry is server-authoritative. */
  } else if (phase === "space" && s.target === "deep") {
    updateText("val1", "HELIX");
    updateText("val2", "06");
  } else if (phase === "dock") {
    updateText("val1", Math.round((s.dist - 1.5) * 5) + " m");
    updateText("val2", (Math.hypot(s.dx, s.dy) * 5).toFixed(1) + " m");
  } else if (phase === "battle" || phase === "victory") {
    updateText("val1", health + "%");
    updateText("val2", score + " / 8");
  } else if (phase === "station") {
    updateText("val1", "101 kPa");
    updateText("val2", "21%");
  } else {
    updateText("val1", s.alt + " km");
    updateText("val2", s.speed + " km/s");
  }
  updateText(
    "timer",
    "T+" +
      [
        Math.floor(elapsed / 3600),
        Math.floor(elapsed / 60) % 60,
        Math.floor(elapsed) % 60,
      ]
        .map((n) => String(n).padStart(2, "0"))
        .join(":"),
  );
}
function effects(dt) {
  const w = innerWidth,
    h = innerHeight,
    x = w / 2,
    y = h / 2;
  ctx.clearRect(0, 0, w, h);
  if (phase === "run") drawRun(ctx, s, sim);
  if (phase === "duel") {
    const [u, v] = sim.project(...s.rival.toArray());
    const r = Math.max(22, Math.min(w, h) * 0.053);
    ctx.strokeStyle = charge > 0 ? "#ffcd76" : "#f56548";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(u, v, r, (i * PI) / 2 + 0.24, (i * PI) / 2 + 1.32);
      ctx.stroke();
    }
    $("cross").style.left = "50%";
    $("cross").style.top = "50%";
    if (Date.now() - lastIncoming < 165) {
      ctx.beginPath();
      ctx.moveTo(u, v);
      ctx.lineTo(w * 0.44, h * 0.86);
      ctx.stroke();
    }
  } else if (phase === "dock") {
    const [u, v] = sim.project(0, 0, -s.dist);
    $("cross").style.left = u + "px";
    $("cross").style.top = v + "px";
  } else if (phase === "battle") {
    $("cross").style.left = "50%";
    $("cross").style.top = "50%";
  }
  if (phase === "battle") {
    ctx.strokeStyle = "#ff884e";
    ctx.lineWidth = 1.5;
    for (let f of s.foes)
      if (f.active) {
        const [u, v, b] = sim.project(f.x, f.y, f.z);
        if (!b) {
          ctx.beginPath();
          ctx.arc(u, v, h * 0.044, 0, TAU);
          ctx.stroke();
        }
      }
  }
  if (shock > 0) {
    ctx.strokeStyle = "rgba(255,42,10,.5)";
    ctx.lineWidth = 34;
    ctx.strokeRect(0, 0, w, h);
  }
  for (let f of shots) {
    f.time += dt;
    const v = f.time;
    if (v < 0.13) {
      ctx.strokeStyle = "#bcffff";
      ctx.lineWidth = 3;
      ctx.shadowBlur = 14;
      ctx.shadowColor = "#07eaff";
      for (let m of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + 0.28 * w * m, h);
        ctx.lineTo(f.x, f.y);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    const r = 6 + v * 93,
      grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    grad.addColorStop(0, "white");
    grad.addColorStop(0.33, "#ffb73e");
    grad.addColorStop(1, "#ff441100");
    ctx.globalAlpha = clamp(1 - v * 1.8);
    ctx.fillStyle = grad;
    ctx.fillRect(f.x - r, f.y - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  }
  shots = shots.filter((f) => f.time < 0.6);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - previous) / 1000, 0, 0.088);
  previous = now;
  if (document.hidden) return;
  if (bridge?.mode() && !preview) {
    if (bridge.mode() !== "lobby") regulate(dt);
    bridge.frame(dt);
    return;
  }
  if (!sim) return;
  if (preview) {
    preview.lon += dt * 0.14;
    sim.frame(preview);
    return;
  }
  if (paused || dialog.open) return;
  if (phase === "pad")
    Object.assign(s, {
      id: rocket,
      base,
      lon: (sites[base][3] * PI) / 180,
      lat: (sites[base][4] * PI) / 180,
      world: null,
      body: "earth_daymap",
      target: "earth",
      lift: 0,
      nose: 0,
      bank: 0,
    });
  simulate(dt * rate * (phase === "ascent" ? prefs.power || 1 : 1));
  Object.assign(s, {
    gear: bridge?.gear(),
    id: rocket,
    base,
    cam,
    name: rockets[rocket][7],
  });
  if (phase === "warp" && s.t > s.travelTime * 0.5) {
    const target = nextTarget === "interior" ? "iss" : nextTarget;
    const world = customById(target);
    const planet = planets.find((p) => p[0] === target);
    const body =
      world?.map ||
      planet?.[2] ||
      (target === "roadster"
        ? "mars"
        : ["citadel", "deep"].includes(target)
          ? "saturn"
          : "earth_daymap");
    sim.frame({
      ...s,
      target,
      world,
      body,
      lift: 0,
      nose: 0,
      bank: 0,
      dx: 0,
      dy: 0,
      offset: new V(),
    });
  } else sim.frame(s);
  effects(dt);
}
requestAnimationFrame(frame);
volume();

let shared = [],
  connected = false;
function renderShared() {
  const host = $("worldlist");
  if (!host) return;
  updateText("netstate", connected ? "LIVE" : "OFFLINE");
  host.innerHTML = shared
    .filter((x) => !worlds.some((w) => w.id === x.id))
    .map(
      (w) =>
        '<button class="target" data-to="' +
        w.id +
        '"><span class="globe" style="background-image:radial-gradient(circle at 30% 26%,transparent,#040917ae),url(' +
        asset(w.map + ".webp") +
        ');background-size:cover,220% 100%"></span><span>' +
        esc(w.name) +
        "<small>Visit world</small></span></button>",
    )
    .join("");
  if (!host.children.length)
    host.innerHTML =
      '<small style="grid-column:1/-1">' +
      (connected
        ? "Share a planet from World builder to let other pilots visit."
        : "Shared planets appear when connected.") +
      "</small>";
}
let ack = null,
  lastIncoming = 0,
  sendPending = false;
const radar = createRadar({
  s,
  send: (m) => sync(m),
  changeShip: (id) => {
    rocket = id;
    s.id = id;
    s.name = rockets[id][7];
    sync();
    toast(s.name + " ready");
  },
  begin: beginDuel,
  esc,
  nameOf,
  toast,
  flight: (peer) => {
    if (!dataById(peer.target) && !customById(peer.target)) {
      toast("This world is private");
      return;
    }
    s.follow = peer.tag;
    s.followTarget = peer.target;
    if (peer.target !== s.target) showMap(peer.target);
    else {
      s.offset.set(0, 0, 0);
      s.velocity.set(0, 0, 0);
      resetView();
      toast("Flying in formation · AX-" + peer.tag.slice(0, 5).toUpperCase());
    }
  },
});
function beginDuel(arena, clock) {
  if (phase !== "space" || arena.id === ack) return;
  if (dialog.open) close();
  setCam(false);
  pause(false);
  scaleTime(1);
  s.duel = arena;
  s.ax = arena.x;
  s.ay = arena.y;
  s.bx = arena.ox || 0;
  s.by = arena.oy || 0;
  s.beginAt = Date.now() + arena.started - clock;
  s.rival = new V();
  charge = 0;
  shots = [];
  s.follow = null;
  phaseTo("duel");
  ui(
    "Duel",
    "AX-" + arena.enemy.slice(0, 5).toUpperCase(),
    "Get ready",
    "Shields",
    "Rival",
  );
  controls(
    "",
    "Fire center",
    () => duelShot(),
    "Crosshair",
    "Forfeit",
    () => {
      quit = true;
      pump();
    },
  );
}
function result(arena) {
  if (!arena || arena.id !== s.duel?.id || phase !== "duel") return;
  if (arena.incoming > s.duel.incoming || (arena.incoming && !s.duel.incoming))
    lastIncoming = Date.now();
  if (arena.shield < s.duel.shield) {
    shock = 0.23;
    beep(132, 0.23, 0.22, 31);
  }
  if (arena.remote < s.duel.remote) beep(800, 0.14, 0.12, 1370);
  s.duel = arena;
  if (arena.result !== "live") {
    ack = arena.id;
    orbit(s.target);
    toast(
      { win: "Victory", loss: "Defeat", draw: "Draw" }[arena.result] +
        " · +" +
        arena.gain +
        " XP",
    );
  }
}
async function duelUpdate(cmd, aim = {}) {
  if (phase !== "duel" || sendPending) return;
  const m = s.duel;
  sendPending = true;
  const ok = await sync({
    cmd,
    match: m.id,
    with: m.enemy,
    x: s.ax,
    y: s.ay,
    ...aim,
  });
  sendPending = false;
  if (!ok && cmd === "yield") {
    orbit(s.target);
    toast("Disconnected");
  }
}
function duelShot(x = innerWidth * 0.5, y = innerHeight * 0.5) {
  if (phase !== "duel" || charge > 0 || Date.now() < s.beginAt) return;
  const [cx, cy] = sim.project(...s.rival.toArray());
  const [px, py] = sim.project(
    s.rival.x + s.duelScale,
    s.rival.y + s.duelScale,
    s.rival.z,
  );
  const aim = {
    u: s.bx + (x - cx) / (px - cx),
    v: s.by + (y - cy) / (py - cy),
  };
  shots.push({ x, y, time: 0 });
  charge = 1.15;
  sound("pulse");
  queuedShot = aim;
  pump();
}
let queuedShot = null,
  quit = false;
function pump() {
  if (phase !== "duel") {
    queuedShot = null;
    quit = false;
    return;
  }
  if (sendPending || document.hidden) return;
  const cmd = quit ? "yield" : queuedShot ? "shoot" : "move";
  duelUpdate(cmd, queuedShot || {});
  queuedShot = null;
}
setInterval(pump, 360);
const sync = network(
  () => {
    if (bridge?.mode() === "battle") return { arena: true };
    if (bridge?.mode() === "surface") return bridge.presence();
    if (phase === "pad") return null;
    const v =
      phase === "space" && (s.world || planets.some((p) => p[0] === s.target))
        ? s.relative
        : s.offset;
    return {
      ship: rocket,
      available: phase === "space",
      inDuel: phase === "duel",
      ack,
      target: phase === "space" ? s.target : phase,
      x: Math.round((v.x + s.bank) * 10),
      y: Math.round((v.y + s.lift) * 10),
      z: Math.round((v.z + s.nose) * 10),
    };
  },
  (data, target, writing) => {
    if (bridge?.mode() === "surface" && target === bridge.presence()?.target)
      bridge.receive(data);
    if (data.tick) {
      if (!data.arena && phase === "duel") {
        orbit(s.target);
        toast("Duel expired");
      } else result(data.arena);
      return;
    }
    if (data.arena && phase === "duel") result(data.arena);
    if (data.arena && data.arena.result !== "live") ack = data.arena.id;
    connected = true;
    radar.update(data);
    s.pilotTag = data.tag;
    $("population").classList.remove("lost");
    updateText("online", data.online.toLocaleString("en-US"));
    updateText("played", data.played.toLocaleString("en-US"));
    shared = data.worlds.filter(
      (w) =>
        /^world[a-z0-9]{6,34}$/.test(w.id) &&
        planets.some((p) => p[2] === w.map),
    );
    if (!writing && phase === "space" && target === s.target) {
      s.peers = data.peers;
      if (s.world) {
        const fresh = customById(target);
        if (fresh) {
          s.world = fresh;
          s.body = fresh.map;
          updateText("mission", fresh.name);
        }
      }
    }
    renderShared();
  },
  () => {
    connected = false;
    radar.offline();
    $("population").classList.add("lost");
    updateText("online", "–");
    updateText("played", "–");
    s.peers = [];
    renderShared();
  },
);
sync();

const params = new URLSearchParams(location.search);
const challenge = clamp(parseInt(params.get("beat"), 10) || 0, 0, 6000);
const requestedSeed = Number(params.get("day"));
const missionSeed =
  Number.isInteger(requestedSeed) && Math.abs(requestedSeed - daily()) < 367
    ? requestedSeed
    : daily();
const bestKey = "run" + missionSeed;
const missionArt =
  '<div class="missionArt"><small>Saturn orbit &nbsp; / &nbsp; 60 seconds</small><h3>Helix Run</h3></div>';
$("runPause").onclick = () => {
  pause(!paused);
  $("runPause").innerHTML = ic(paused ? "Play" : "Pause");
};
function brief() {
  if (!["pad", "space"].includes(phase)) return;
  radar.hide();
  const best = safeRead(bestKey, 0);
  modal(
    "Daily mission",
    missionArt +
      "<p>Guide a courier through the convoy. Cross at least <b>6 of 10 gates</b> and survive until extraction.</p>" +
      '<div class="key">Reach the cyan diamond <kbd>Tap / Drag / WASD</kbd></div><div class="key">Intercept drones <kbd>Tap / Space</kbd></div><div class="key">Dodge incoming pulses <kbd>Move</kbd></div>' +
      '<div class="missionBest">' +
      (challenge ? "Beat " + challenge + " pts · " : "") +
      "Personal best &nbsp; " +
      best +
      " pts</div>" +
      '<button id="beginRun" class="primary">' +
      ic("Navigation") +
      "Start run</button>",
  );
  $("beginRun").onclick = startRun;
}
$("run").onclick = brief;
function startRun() {
  if (bridge?.mode()) bridge.legacy();
  close();
  if (!ensure()) return;
  init();
  pause(false);
  scaleTime(1);
  if (phase === "pad") {
    elapsed = 0;
    weapon = !!progress.linked;
    s.base = base;
    s.id = rocket;
    s.lat = (sites[base][4] * PI) / 180;
    s.lon = (sites[base][3] * PI) / 180;
  }
  setCam(false);
  s.run = sortie(missionSeed);
  s.target = "run";
  s.body = "saturn";
  s.world = null;
  s.lift = 0;
  s.offset.set(0, 0, 0);
  s.nose = s.bank = 0;
  charge = 0;
  shots = [];
  $("runPause").innerHTML = ic("Pause");
  phaseTo("run");
  ui("Helix Run", "0 pts", "", "Shield", "Gates");
  controls(
    "",
    "Fire pulse",
    () => fire(),
    "Crosshair",
    "Exit run",
    () => {
      pause(false);
      orbit("deep");
    },
  );
  sound("pass");
}
function debrief(ending) {
  const r = s.run,
    prev = safeRead(bestKey, 0),
    won = ending === "Extraction complete";
  const best = Math.max(prev, r.score);
  save(bestKey, best);
  phaseTo("victory");
  ui("Helix Run", ending, r.score + " points", "Shield", "Drones");
  score = r.kills;
  health = r.hp;
  controls("", "Fly again", startRun, "RotateCcw", "Deep Space", () =>
    orbit("deep"),
  );
  const url =
    location.origin +
    location.pathname +
    "?run=helix&day=" +
    missionSeed +
    "&beat=" +
    r.score;
  const msg =
    "I scored " +
    r.score +
    " in Helix Run. " +
    r.passes +
    "/10 gates, " +
    r.kills +
    " drones. Same course, 60 seconds. Can you beat me?";
  modal(
    ending,
    missionArt +
      '<div class="total">' +
      r.score +
      " <small>points</small></div>" +
      '<div class="missionBest">' +
      (challenge
        ? r.score > challenge
          ? "Challenge beaten · "
          : "Target " + challenge + " · "
        : "") +
      (r.score > prev ? "New best" : "Best " + best) +
      " · " +
      r.passes +
      " gates · " +
      r.kills +
      " drones</div>" +
      '<div class="shareStrip"><button id="copyRun" class="glass">Copy challenge</button><a target="_blank" rel="noopener noreferrer" href="https://twitter.com/intent/tweet?text=' +
      encodeURIComponent(msg) +
      "&url=" +
      encodeURIComponent(url) +
      '">Share on X</a></div>' +
      '<button class="primary" id="replay">' +
      ic("RotateCcw") +
      'Try again</button><button class="option" id="goDeep">Fly to Deep Space ' +
      ic("FastForward") +
      "</button>",
  );
  $("copyRun").onclick = async () => {
    try {
      await navigator.clipboard.writeText(msg + " " + url);
      updateText("copyRun", "Copied!");
    } catch {
      const input = document.createElement("input");
      input.value = url;
      $("copyRun").replaceWith(input);
      input.select();
    }
  };
  $("replay").onclick = startRun;
  $("goDeep").onclick = () => {
    close();
    orbit("deep");
  };
  if (won) sound("ring");
}
try {
  renderer = createRenderer($("flight"));
  fit();
  bridge = createBridge({
    renderer,
    modal,
    close,
    toast,
    prefs,
    save,
    read: safeRead,
    settings,
    map: showMap,
    brief,
    legacyHome: home,
    refresh: volume,
    go: jump,
    signal: sync,
    ensure,
  });
  $("toDeck").onclick = home;
  $("toDeck").onkeydown = (e) => {
    if (e.key === "Enter") home();
  };
} catch (error) {
  console.error(error);
  document.body.classList.remove("deck");
  toast("Enable WebGL 2 for 3D flight");
}
if (params.get("run") === "helix") brief();
const join = new URLSearchParams(location.search).get("join");
if (join && dataById(join)) showMap(join);
