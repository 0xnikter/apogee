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
  ["Cape Canaveral", "Florida, USA", "28.5° N · 80.6° W", -80.6, 28.5, 0],
  ["Kennedy Space Center", "Florida, USA", "28.6° N · 80.7° W", -80.7, 28.6, 1],
  ["Baikonur", "Kazakhstan", "45.9° N · 63.3° E", 63.3, 45.9, 2],
  ["Vandenberg", "California, USA", "34.7° N · 120.6° W", -120.6, 34.7, 0],
  ["Vostochny", "Amur Oblast, Russia", "51.9° N · 128.3° E", 128.3, 51.9, 2],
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
function route(n) {
  $("route").innerHTML = ["Launch", "Orbit", "ISS", "Deep space"]
    .map(
      (s, i) =>
        (i ? "<i></i>" : "") +
        '<span class="' +
        (n === i ? "on" : n > i ? "done" : "") +
        '"><b></b>' +
        s +
        "</span>",
    )
    .join("");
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
route(0);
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
function fit() {
  let q = { High: 2, Auto: innerWidth < 800 ? 1.18 : 1.55, Low: 0.8 }[
    prefs.quality
  ];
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
      sim = engine($("flight"));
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
    prefs.music && phase !== "pad",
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
  if (e.target.closest("button") && prefs.on) beep(680, 0.067, 0.041, 900);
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
  if (active && !ensure()) return;
  cam = active;
  resetView();
  document.body.classList.toggle("cabin", cam);
  $("outside").setAttribute("aria-pressed", !cam);
  $("inside").setAttribute("aria-pressed", cam);
  $("sky").style.opacity = !cam && ["pad", "count"].includes(phase) ? "1" : "0";
  if (phase === "pad" && !cam) sim?.clear();
  if (active && phase === "pad")
    toast("Drag to look around · Double-tap to recenter");
  volume();
}
$("outside").onclick = () => setCam(false);
$("inside").onclick = () => setCam(true);
let quiet = false;
function toggleHUD() {
  if (phase === "pad" || phase === "count") return;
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
  phase = v;
  s.phase = v;
  s.peers = [];
  if (["count", "space", "pad", "station", "battle", "dock"].includes(v))
    queueMicrotask(() => sync());
  document.body.dataset.phase = v;
  $("preflight").hidden = v !== "pad";
  $("hud").hidden = ["pad", "count"].includes(v);
  $("count").hidden = v !== "count";
  $("sky").style.opacity = !cam && ["pad", "count"].includes(v) ? "1" : "0";
  $("map").disabled = ["count", "warp"].includes(v);
  document.querySelector(".cameras").hidden = v === "station";
  $("cross").hidden = !["dock", "battle"].includes(v);
  $("timebar").hidden = v === "pad" || v === "count";
  $("warp").disabled = ["dock", "battle", "station", "warp"].includes(v);
  if ($("warp").disabled) scaleTime(1);
  $("padkeys").hidden = ![
    "space",
    "dock",
    "ascent",
    "station",
    "battle",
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
  phaseTo("pad");
  nextTarget = "earth";
  setCam(false);
  route(0);
  pause(false);
  scaleTime(1);
  elapsed = 0;
  shots = [];
  weapon = false;
  sim?.clear();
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
  if (phase !== "pad" || !ensure()) return;
  init();
  sim.loadISS();
  nextTarget = dest;
  elapsed = 0;
  stage = -1;
  weapon = !!progress.linked;
  s.id = rocket;
  s.name = rockets[rocket][7];
  s.base = base;
  s.lon = ((-90 - sites[base][3]) * PI) / 180;
  s.lat = (sites[base][4] * PI) / 180;
  s.body = "earth_daymap";
  s.world = null;
  s.target = "earth";
  s.lift = 0;
  s.bank = 0;
  s.nose = 0;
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
const nameOf = (id) => customById(id)?.name || dataById(id)?.[1] || "Earth";
function orbit(id, reset = true) {
  const world = customById(id),
    def = planets.find((x) => x[0] === id);
  s.target = id;
  s.body =
    world?.map ||
    def?.[2] ||
    (id === "roadster" ? "mars" : id === "citadel" ? "saturn" : "earth_daymap");
  s.world = world || null;
  phaseTo("space");
  scaleTime(1);
  s.offset.set(0, 0, 0);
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
  route(id === "earth" ? 1 : id === "iss" ? 2 : 3);
  record(id);
  const travel = (x) => () => jump(x);
  const help = "W/S  Speed   ·   A/D  Turn\n↑/↓  Altitude   ·   Drag  Look";
  $("assist").innerText = help;
  if (!planet)
    $("assist").innerText =
      "W/S  Forward & back   ·   A/D  Strafe\nQ/E  Down & up   ·   Drag  Look";
  if (planet) {
    ui("Free flight", nameOf(id), "In orbit  /  " + s.name);
    const dest = id === "earth" ? "iss" : "earth";
    controls(
      weapon ? "Click a planet to fire a pulse" : "",
      id === "earth" ? "Approach ISS" : "Return to Earth",
      travel(dest),
      "Orbit",
      weapon ? "Fire pulse" : "Explore space",
      weapon ? () => fire(innerWidth / 2, innerHeight * 0.63) : showMap,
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
      "Free flight",
      travel("earth"),
    );
  } else if (id === "citadel") {
    ui("Outer system", "Helix Citadel", "A ring fortress beyond Saturn");
    controls(
      weapon ? "Weapons online" : "Link Sentinel to unlock combat",
      weapon ? "Start battle" : "Find Sentinel",
      weapon ? battle : travel("relay"),
      "Shield",
      "Explore space",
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
      "Drag to orbit the scene",
      id === "roadster" ? "Fly to Mars" : "Find the Roadster",
      travel(id === "roadster" ? "mars" : "roadster"),
      "Navigation",
      "Explore space",
      showMap,
    );
  }
}
function jump(id) {
  close();
  pause(false);
  if (phase === "pad") {
    start(id);
    return;
  }
  if (id === "iss") sim.loadISS();
  phaseTo("warp");
  nextTarget = id;
  resetView();
  ui("Transfer", nameOf(id), "Engaging time compression");
  beep(75, 1.45, 0.19, 620);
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
  $("assist").innerText =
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
      () => jump("citadel"),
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
  route(2);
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
  $("assist").innerText =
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
  $("assist").innerText =
    "Move with WASD · Tap a target\nSpace fires at the nearest drone.";
}
function fire(x, y) {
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
      shock = 0.08;
      if (score === 8) {
        finishBattle(true);
      }
    }
  }
  shots.push({ x: mx, y: my, time: 0 });
  charge = 0.16;
  beep(960, 0.21, 0.23, 71);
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
  const row = (text, v) =>
    '<div class="key">' + text + "<kbd>" + v + "</kbd></div>";
  modal(
    "Flight settings",
    '<div class="row"><label for="vol">Sound level</label><input id="vol" type="range" min="0" max="1" step=".01" value="' +
      prefs.volume +
      '"></div>' +
      '<button class="option" id="music">Ambient score <b>' +
      (prefs.music ? "On" : "Off") +
      '</b></button><button class="option" id="quality">Graphics <b>' +
      prefs.quality +
      "</b></button>" +
      (phase !== "pad"
        ? '<button class="option" id="restart">End flight & return to launch ' +
          ic("RotateCcw") +
          "</button>"
        : "") +
      '<span class="sub">Controls</span>' +
      row("Look around / recenter", "Drag / double-tap") +
      row("Exterior zoom", "Wheel / pinch") +
      row("Launch / primary action", "Space") +
      row("Change camera / map", "C / M") +
      row("Steer / move in ISS", "W A S D") +
      row("Altitude / float down & up", "↑ ↓ / Q E") +
      row("Time scale / pause", "T / P") +
      row("Hide instruments", "H") +
      row("Fire after relay link", "Click / tap") +
      '<details><summary>About & credits</summary>Apogee is an independent simulation. Vehicles, ground views, station interiors and orbits are approximations. The locations of encounters, spacecraft capabilities and elapsed time are fictionalized for play. Sentinel and Helix are fictional.<br><br>ISS exterior adapted from <a target="_blank" rel="noopener" href="https://science.nasa.gov/resource/international-space-station-3d-model/">NASA / VTAD</a>. World maps and star field from <a target="_blank" rel="noopener" href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>, resized and recolored under <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Launch art created with Imagegen. <a target="_blank" rel="noopener" href="credits.txt">Software credits</a>.</details>',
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
    let a = ["Auto", "High", "Low"];
    prefs.quality = a[(a.indexOf(prefs.quality) + 1) % 3];
    save("prefs", prefs);
    fit();
    $("quality").querySelector("b").textContent = prefs.quality;
  };
  if ($("restart")) $("restart").onclick = home;
}
$("options").onclick = settings;
const esc = (str) =>
  str.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
function showMap() {
  if (["count", "warp"].includes(phase)) return;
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
  modal(
    "Mission map",
    "<p>" +
      (phase === "pad"
        ? "Choose a destination to launch a flight."
        : "Select a destination for an accelerated transfer.") +
      "</p>" +
      '<div class="destinations">' +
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
      '<input id="file" type="file" accept=".json,application/json" hidden>',
    true,
  );
  $("content").onclick = (e) => {
    const el = e.target.closest("[data-to]");
    if (el) jump(el.dataset.to);
  };
  renderShared();
  sync();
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
$("route").onclick = showMap;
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
  if (phase === "pad" && !cam) sim?.clear();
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
  if (code === "KeyC" && phase !== "station") setCam(!cam);
  if (code === "KeyH") toggleHUD();
  if (code === "KeyF") $("full").click();
  if (code === "KeyM") showMap();
  if (code === "KeyP" && !$("hud").hidden) pause(!paused);
  if (code === "KeyV") $("audio").click();
  if (code === "KeyT" && !$("hud").hidden) $("warp").click();
  if (code === "Escape") settings();
  if (phase === "pad" && ["ArrowLeft", "ArrowRight"].includes(code))
    change(rocket + (code === "ArrowLeft" ? -1 : 1));
}
window.onkeydown = (e) => {
  if (dialog.open) {
    if (e.code === "KeyM" && mode === "menu") close();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.key === "Tab") return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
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
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  drag = {
    x: e.clientX,
    y: e.clientY,
    yaw: s.yaw,
    pitch: s.pitch,
    zoom: s.zoom,
    gap: fingers.size === 2 ? spacing() : 0,
    moved: false,
  };
};
canvas.onpointermove = (e) => {
  if (!drag || !fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
  if (drag && !drag.moved) fire(e.clientX, e.clientY);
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
function simulate(dt) {
  const hr = pressed("KeyD", "ArrowRight") - pressed("KeyA", "ArrowLeft");
  const vr = pressed("KeyW", "ArrowUp") - pressed("KeyS", "ArrowDown");
  const up = pressed("KeyE") - pressed("KeyQ");
  s.t += dt;
  s.age += dt;
  charge -= dt;
  shock -= dt;
  if (phase === "pad") return;
  if (phase !== "count") elapsed += dt;
  const t = s.t;
  if (phase === "count") {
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
    s.alt = (408 * f ** 2.35).toFixed(f < 0.25 ? 2 : 0);
    s.speed = (7.66 * f ** 1.48).toFixed(2);
    s.lon += 0.017 * dt + hr * 0.084 * dt;
    s.lat += 0.07 * vr * dt;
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
    if (t > 1.92) {
      if (nextTarget === "iss" && !sim.ready()) {
        s.t = 1.92;
        updateText(
          "status",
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
            { iss: 17, roadster: 3.4, starlink: 4.7, relay: 12, citadel: 22 }[
              s.target
            ] || 6
          ),
          13,
        );
      }
      direction += s.bank * dt * 1.1;
      speedFactor = clamp(
        speedFactor + (pressed("KeyW") - pressed("KeyS")) * dt * 0.39,
        0.18,
        2.6,
      );
      s.lift = clamp(
        s.lift + (up + pressed("ArrowUp") - pressed("ArrowDown")) * dt * 0.52,
        -0.96,
        2,
      );
    }
    s.lon += Math.cos(direction) * dt * 0.035 * speedFactor;
    s.lat += Math.sin(direction) * dt * 0.034 * speedFactor;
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
        e.z = -12 + Math.sin(t * 0.8 + i) * 3.2;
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
  if (phase === "dock") {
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
  if (phase === "ascent" && s.t > 7.1 && s.t < 9.7) {
    const alpha = Math.pow(1 - Math.abs(8.4 - s.t) / 1.31, 1.55);
    ctx.fillStyle = "rgba(200,218,237," + alpha + ")";
    ctx.fillRect(0, 0, w, h);
  }
  if (phase === "dock") {
    const [u, v] = sim.project(0, 0, -s.dist);
    $("cross").style.left = u + "px";
    $("cross").style.top = v + "px";
  } else if (phase === "battle") {
    $("cross").style.left = "50%";
    $("cross").style.top = "50%";
  }
  if (phase === "warp") {
    const a = clamp(Math.sin((PI * s.t) / 1.94));
    ctx.fillStyle = "rgba(6,23,53," + a * 0.75 + ")";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 320; i++) {
      let c = Math.sin(i * 81.6),
        b = Math.cos(i * 81.6),
        v = ((s.t * 1.48 + i * 0.137) % 1) ** 2 * h;
      ctx.strokeStyle = "rgba(155,215,255," + a * 0.87 + ")";
      ctx.beginPath();
      ctx.moveTo(x + c * v, y + b * v);
      ctx.lineTo(x + c * v * (1 + a), y + b * v * (1 + a));
      ctx.stroke();
    }
    const m = ctx.createRadialGradient(x, y, 0, x, y, w * 0.55);
    m.addColorStop(0, "rgba(255,255,255," + a ** 4 + ")");
    m.addColorStop(1, "#4596ff00");
    ctx.fillStyle = m;
    ctx.fillRect(0, 0, w, h);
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
  if (document.hidden || !sim) return;
  if (preview) {
    preview.lon += dt * 0.14;
    sim.frame(preview);
    return;
  }
  if (paused || dialog.open) return;
  if (phase === "pad" && !cam) return;
  simulate(dt * rate);
  Object.assign(s, { id: rocket, base, cam, name: rockets[rocket][7] });
  if (phase !== "count" || cam) sim.frame(s);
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
const sync = network(
  () => {
    if (phase === "pad" || document.hidden) return null;
    const v = s.offset;
    return {
      ship: rocket,
      target: phase === "space" ? s.target : phase,
      x: Math.round((v.x + s.bank) * 10),
      y: Math.round((v.y + s.lift) * 10),
      z: Math.round((v.z + s.nose) * 10),
    };
  },
  (data, target, writing) => {
    connected = true;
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
    $("population").classList.add("lost");
    updateText("online", "–");
    updateText("played", "–");
    s.peers = [];
    renderShared();
  },
);
sync();
