import { projectLinks } from "./share.js";
import { dress } from "./hangar.js";
import { relayScreen } from "./relay.js";
import { trails } from "./trails.js";
import { arrival } from "./transit.js";
import { createCanopy } from "./canopy.js";
import * as T from "three";
import {
  makeRide,
  animateRide,
  makeBars,
  animateBars,
  makeWalker,
  animateWalker,
  disposeRide,
} from "./rides.js";
import { createRoam } from "./roam.js";
import { controller, ease } from "../lib/handling.js";
import { rig } from "./rig.js";
import { fieldGuide } from "./fieldGuide.js";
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
  ArrowUp,
  ArrowDown,
  MapPin,
  Footprints,
  Copy,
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
  let portrait = -1,
    workshopIntro = opts.crew;
  let chaseResult = false;
  const broadcast = !!first?.live;
  const surface = !!planet,
    city = !surface && first.sector === "metro",
    scene = surface || city ? new T.Scene() : system.scene,
    camera = system.camera;
  const harbor = city
    ? opts.cityModule.buildSurface(scene, 7235, { arena: true })
    : null;
  const harborCamera = city
    ? { blocked: harbor.collide, ground: harbor.height }
    : null;
  if (city) studioLight(scene, 0.55);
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
    peers = [],
    bars,
    wake;
  let tracking = false,
    pitch = 0,
    yaw = 0,
    bank = 0,
    inside = false,
    boost = false,
    fire = false,
    hurt = 0,
    hit = 0,
    age = 0,
    guide = false,
    lock = null,
    throttle = surface ? 0 : 0.57,
    holding = null,
    keys = {},
    deaths = 0;
  let messageUntil = 0,
    text = "",
    lastState = "",
    stepTime = 0,
    touch =
      matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
  const control = controller(),
    view = rig(camera, planet),
    walkers = new Map();
  const roam = surface
    ? createRoam(opts.night ? "night" : planet, options)
    : null;
  const craft = {
    dust: "Hoverbike",
    tide: "Submersible",
    metro: "Interceptor",
  }[planet];
  let board;
  const ships = new Map(),
    fx = specialFX(scene);
  const temp = new V();
  const call = (id, fn) => {
    if ($(id)) $(id).onclick = fn;
  };
  entry.classList.remove("pov");
  entry.innerHTML = `
 <div id="vignette"></div>
 <div id="flightTools">${button("flightMenu", Pause, "Flight menu (Esc)")}${button("recordClip", Video, "Record highlights (T)")}<div class="flightName">${title}<small id="liveCode">${surface ? craft : broadcast ? "Live arena" : practice ? "Practice" : first.private ? "Private · " + first.room : "Open battle"}</small></div></div>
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
 <div id="radarWrap"><button id="radarToggle" aria-label="Pilot map (R)"><canvas id="pings"></canvas></button><button id="pilots" aria-label="${surface ? "Pilots and invites" : "Scores"}">${ic(surface ? UsersRound : Trophy)} <span id="contactCount"></span></button></div>
 <div id="touchNav" ${touch ? "" : "hidden"}><button id="stick" aria-label="Steer ship"><i></i></button><div class="triggers">${surface ? '<div class="liftControls">' + button("ascend", ArrowUp, "Ascend") + button("sink", ArrowDown, "Descend") + "</div>" : ""}${button("burn", ChevronsUp, "Boost")}${button("attack", surface ? Flag : Crosshair, surface ? "Land or take off" : "Fire")}</div></div>
 <div id="trackAction"></div>
 `;
  let ping = null,
    pingTime = 0;
  const seen = new Map();
  function transmit(value) {
    ping = value;
    pingTime = age + 10;
    announce(value + " · Sent");
  }
  const radio = surface
    ? relayScreen({
        modal,
        close,
        contacts: () => players,
        run: () => race?.world,
      })
    : null;
  const panel = surface
    ? fieldGuide({
        night: opts.night,
        planet,
        title,
        modal,
        close,
        transmit,
        run: () => race?.world,
        reset,
        contacts: () => players,
        online: () => roam.status(),
        track: (id) => (lock = id),
        announce: (...args) => announce(...args),
        trial,
        escapeRace,
        inspect,
      })
    : null;
  let lastRole = first?.live?.role,
    following = null;
  const watching = () => broadcast && sim?.watching();
  if (broadcast) {
    entry.insertAdjacentHTML(
      "beforeend",
      `<section id="broadcast" hidden>
      <div id="queueLabel" role="status"></div>
      <div class="feedPick">${button("prevFeed", ArrowLeft, "Previous pilot")}<span><small>WATCHING</small><strong id="feedName"></strong></span>${button("nextFeed", ArrowRight, "Next pilot")}</div>
      <button id="leaveLine">Leave queue</button>
    </section>`,
    );
    call("prevFeed", () => sim.cycle(-1));
    call("nextFeed", () => sim.cycle(1));
    call("leaveLine", () =>
      lastRole === "viewer" ? opts.joinEvent() : lobby(),
    );
  }
  function showLive(snap) {
    const live = snap.live,
      readOnly = live.role !== "pilot";
    if (live.role !== lastRole) {
      blur();
      view.reset();
      bank = 0;
      lock = null;
      hurt = hit = 0;
      if ($("modal").open) close();
      if (document.body.classList.contains("cinema")) cinema();
      if (!readOnly) {
        setThrottle(0.57);
        announce("You’re flying · Your controls are live", 3.1);
        sound("ring");
      } else announce("Round complete · Back in the queue", 2.5);
      lastRole = live.role;
    }
    entry.classList.toggle("watching", readOnly);
    $("touchNav").hidden = !touch || readOnly;
    $("broadcast").hidden = !readOnly;
    put("contactCount", live.active + "/4 · " + live.waiting + " waiting");
    put("liveCode", readOnly ? "Spectating" : "Live arena");
    if (readOnly) {
      put("frags", "LIVE · " + live.active + " / 4 PILOTS");
      put(
        "queueLabel",
        live.position
          ? "Queue · " + live.position + " of " + live.waiting
          : live.waiting + " waiting · Watch only",
      );
      put("feedName", p.name);
      put(
        "leaveLine",
        live.role === "viewer"
          ? live.active === 4
            ? "Join queue"
            : "Join arena"
          : "Leave queue",
      );
    }
  }
  const warp = arrival(entry, surface ? 1.52 : 1.04);
  cue(surface ? planet : "arena");
  const hud = instruments($("fx"), $("pings"));
  const announce = (msg, s = 2.2) => {
    text = msg;
    messageUntil = age + s;
  };
  const clips = opts.reel.flight({
    src: renderer.domElement,
    title,
    planet,
    first,
    practice,
    announce,
  });
  function event(e, s) {
    const me = s.self,
      from = new V(e.x, e.y, e.z),
      self = !!me && e.target === me;
    const player = (id) => s.players.find((q) => q.id === id);
    if (e.type === "pulse") {
      const source = !!me && e.source === me;
      if (source && p) from.set(p.x, p.y, p.z);
      fx.pulse(from, new V(e.ex, e.ey, e.ez), source, e.target);
      if (self) {
        hurt = 0.45;
        sound("warn");
      }
      if (source && e.target) {
        hit = 0.24;
      }
    } else if (e.type === "boom") {
      if (me && (e.source === me || self)) clips.mark(self ? 1 : 4);
      fx.boom(from);
      if (self || !p || from.distanceTo(temp.set(p.x, p.y, p.z)) < 90)
        sound(self ? "hurt" : "burst");
      if (me && e.source === me && !self)
        announce(
          "Eliminated " +
            (player(e.target)?.name || "ship") +
            (!practice && !broadcast
              ? player(e.target)?.bot
                ? "   +10 XP"
                : "   +20 XP"
              : ""),
        );
      if (self) {
        hurt = 0.9;
        deaths++;
        announce(
          e.reason === "ram"
            ? "Midair collision"
            : e.reason === "tower"
              ? "Tower impact"
              : e.reason === "water"
                ? "Water impact"
                : e.reason === "fortress"
                  ? "Citadel impact"
                  : "Hit by " + (player(e.source)?.name || "rival"),
          2.1,
        );
      }
    } else if (e.type === "spawn" && self) {
      bank = 0;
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
        (clips.has()
          ? '<button id="pastRound" class="option">Flight highlights ↗</button>'
          : "") +
        (broadcast
          ? "<p>Unranked · " +
            match.snap.live.waiting +
            " waiting. The longest-serving pilots rotate out first.</p>"
          : "") +
        "<p>First to 10 kills or the leader at 3 minutes wins. Fewer deaths break ties.</p>" +
        projectLinks,
    );
    call("pastRound", () => clips.library(true));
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
    if ($("leaders")) $("leaders").innerHTML = results();
    if (data.accepted === false) announce("Lap saved locally");
  }
  function showFinish(result, best, assisted) {
    clips.lap(fmt(result), assisted);
    if (document.body.classList.contains("cinema")) return;
    modal(
      "Touchdown",
      `<div class="passport"><strong>${fmt(result)}</strong><small>${assisted ? "Guided lap · Unranked" : result === best ? "New personal best" : "Best · " + fmt(best)}</small>
    <div id="leaders">${results()}</div><button id="postLap" class="option">Share lap ${ic(Video)}</button><button id="lift" class="primary">${ic(Rocket)} Take off</button>
    <button id="retryLap" class="option">Race again ${ic(RotateCcw)}</button><button class="option" id="worldJump">Next world ${ic(Orbit)}</button>
    <button class="option" id="shareLap">Copy course link ${ic(UsersRound)}</button></div>`,
    );
    call("postLap", () => clips.library(true));
    call("lift", () => {
      close();
      race.launch();
    });
    call("retryLap", () => {
      close();
      trial();
    });
    call("worldJump", worldMenu);
    call("shareLap", async () => {
      const url = new URL(location.pathname, location.href);
      url.searchParams.set("world", planet);
      if (opts.night) url.searchParams.set("night", "1");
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
          crash: (pos, free) => {
            clips.mark(1);
            fx.boom(pos);
            if (free) {
              hurt = 0.45;
              return;
            }
            sound("hurt");
            hurt = 0.7;
            announce("Impact · +3 s", 1.56);
          },
          pursuit: opts.pursuit,
          night: opts.night,
          pursuitEnd: ({ win, why, stage, result, best, assist }) => {
            chaseResult = true;
            if (document.body.classList.contains("cinema")) cinema();
            modal(
              win ? "Signal secured" : "Courier escaped",
              `<div class="passport"><strong>${win ? fmt(result) : why}</strong><small>${win ? 3 : stage} of 3 signals · ${assist ? "Guided flight" : best ? "Best " + fmt(best) : "Night chase"}</small>
               <p>${win ? "You have the complete transmission." : "Stay behind the courier. Match its altitude for nine seconds in each district. Try Assist for a guided pass."}</p>
               <button class="primary" id="retryChase">Fly again ${ic(RotateCcw)}</button>
               <button class="option" id="roamAfter">Explore Meridian ${ic(Navigation)}</button>
               <button class="option" id="copyChase">Copy challenge link ${ic(Copy)}</button>
               <button class="option" id="endChase">Hangar ${ic(ArrowRight)}</button></div>`,
            );
            call("retryChase", () => {
              chaseResult = false;
              close();
              reset();
              race.startChase();
            });
            call("roamAfter", close);
            call("endChase", lobby);
            call("copyChase", async () => {
              const link = new URL(
                location.pathname + "?chase=1",
                location.href,
              ).href;
              try {
                await navigator.clipboard.writeText(link);
                put("copyChase", "Link copied");
              } catch {
                put("copyChase", link);
              }
            });
          },
          finished: showFinish,
          signal: (kind, ms) =>
            signal({ ...presence(), play: true, race: kind, ms }),
        });
        wake = trails(scene, planet, race.ground);
        setThrottle(0);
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
  function reset() {
    race?.world.stopAssist();
    view.reset();
    control.reset();
    tracking = false;
    lock = null;
    setThrottle(surface ? 0 : 0.57);
    guide = false;
  }
  function trial() {
    reset();
    race.trial();
    setThrottle(0.35);
  }
  function escapeRace() {
    if (circuit?.racing) {
      $("attack").setAttribute("aria-label", "Land or take off");
      race.freeFlight();
      reset();
    }
  }
  function interact() {
    if (!race) return;
    if (circuit?.pursuit) {
      help();
      return;
    }
    if (!circuit?.racing) setThrottle(0);
    race.launch();
  }
  function returnRide() {
    if (portrait < 0) return;
    portrait = -1;
    if (p) p.crewView = -1;
    entry.classList.remove("atShop");
    $("pitCrew")?.remove();
    reset();
  }
  function inspect() {
    if (!race || planet !== "dust") return;
    if (circuit?.racing || !race.world.crew((portrait + 1) % 4)) {
      announce("Meet the crew at the start · Stop near the flags", 3);
      return;
    }
    if (inside) cameraMode();
    reset();
    portrait = (portrait + 1) % 4;
    entry.classList.add("atShop");
    $("pitCrew")?.remove();
    const [name, role] = [
      ["Ash", "Caldera pilot"],
      ["Switch", "Pit mechanic"],
      ["Brass", "Recovery crawler"],
      ["Mote", "Flight companion"],
    ][portrait];
    if (portrait > 0) sound(name.toLowerCase());
    entry.insertAdjacentHTML(
      "beforeend",
      `<section id="pitCrew"><div><small>${role}</small><strong>${name}</strong></div><button id="nextDroid">Next ${ic(ArrowRight)}</button><button id="backBike">Ride ${ic(Play)}</button></section>`,
    );
    call("nextDroid", inspect);
    call("backBike", returnRide);
  }
  function followCamera() {
    if (!surface) return;
    if (inside) cameraMode();
    tracking = !tracking;
    view.center();
    if (tracking) announce("Flyby camera · K to return");
  }
  function cameraMode() {
    tracking = false;
    inside = !inside;
    view.center();
    if (inside && planet !== "dust") cockpit ??= createCanopy();
    entry.classList.toggle("pov", inside);
    if (inside)
      announce(
        touch ? "Drag to look around" : "Drag to look around · L to recenter",
        2.5,
      );
  }
  function help() {
    if (race && circuit && !circuit.racing) {
      if (circuit.state === "free") {
        view.center();
        tracking = false;
        setThrottle(0);
        announce(
          race.world.assist()
            ? "Pilot assist · Steer to take control"
            : "Manual control",
        );
      }
      return;
    }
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
      `<div class="passport"><p>${surface ? (circuit?.pursuit ? "Track the courier for nine seconds in each of three districts. Match its altitude and keep it in sight. Space toggles assist." : circuit?.racing ? "Fly through 14 gates. Use assist for an unranked flight." : "Explore together, accept contracts or race the clock. Land to get out and walk.") : "First to 10 kills wins. Avoid collisions. The round continues while you’re in the menu."}</p>
      <div class="key">Drive / turn <kbd>${touch ? "Stick" : "W S / A D"}</kbd></div>
      <div class="key">Up / down <kbd>${touch ? (surface ? "↑ ↓" : "Stick") : "↑ ↓ or E Q"}</kbd></div>
      <div class="key">Look / center <kbd>${touch ? "Drag / double tap" : "Drag / L"}</kbd></div>
      <div class="key">${circuit?.pursuit ? "Assist / boost" : surface ? "Land / exit" : "Fire / boost"}<kbd>${touch ? (circuit?.pursuit ? "Flag / ↑" : surface ? "Land / Exit" : "Crosshair / ↑") : surface && !circuit?.pursuit ? "Space / F" : "Space / Shift"}</kbd></div>
      <button id="unpause" class="primary">${ic(Play)} Resume</button>
      ${surface ? '<button id="tasks" class="option">Explore ' + ic(Compass) + '</button><button class="option" id="flyby">' + (tracking ? "Chase camera" : "Flyby camera") + ic(Video) + '</button><button class="option" id="resetRace">' + (circuit?.pursuit ? "Restart chase" : circuit?.racing ? "Restart trial" : "Recover vehicle") + ic(RotateCcw) + "</button>" : ""}
      ${clips.available ? '<button class="option" id="recordMenu">' + (clips.recording() ? "Stop and review clips" : "Record highlights") + " " + ic(Video) + "</button><small>12-second clips stay in this tab. The camera button or T stops recording.</small>" : ""}
      ${clips.has() ? '<button class="option" id="recentClips">Flight highlights ' + ic(ArrowRight) + "</button>" : ""}
      <button class="option" id="openPrefs">Settings ${ic(Settings)}</button>
      <button class="option" id="goHome">Leave for hangar ${ic(ArrowRight)}</button></div>${projectLinks}`,
    );
    call("flyby", () => {
      followCamera();
      close();
    });
    call("tasks", () => panel.board());
    call("goHome", lobby);
    call("unpause", close);
    call("recordMenu", () => {
      close();
      clips.toggle();
    });
    call("recentClips", () => clips.library(true));
    call("openPrefs", settings);
    call("resetRace", () => {
      close();
      reset();
      if (circuit?.pursuit) race.startChase();
      else if (circuit?.racing) trial();
      else race.world.recover();
    });
  }
  call("film", cinema);
  call("changeCam", cameraMode);
  call("invites", () => inviteFriend(broadcast ? "@LIVE" : first.room));
  call("flightMenu", menu);
  call("flightWorld", worldMenu);
  call("pilots", surface ? panel.pilots : scoreboard);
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
    if (throttle > 0) race?.world.stopAssist();
    $("gasLevel").value = throttle;
  }
  $("gasLevel").oninput = (e) => setThrottle(Number(e.target.value));
  function key(e) {
    const code = e.code,
      down = e.type === "keydown";
    keys[code] = down;
    if (!down || e.repeat) return;
    if (watching() && ["ArrowLeft", "ArrowRight"].includes(code))
      sim.cycle(code === "ArrowLeft" ? -1 : 1);
    if (code === "KeyN" && planet === "dust") {
      inspect();
      return;
    }
    if (portrait >= 0 && code !== "KeyH" && code !== "KeyT") {
      returnRide();
      if (code === "Escape") return;
    }
    if (code === "KeyT") clips.toggle();
    if (code === "KeyR") toggleMap();
    if (code === "Escape" || code === "KeyP") {
      if (mapOpen) toggleMap();
      else menu();
    }
    if (code === "KeyM") worldMenu();
    if (code === "KeyC") cameraMode();
    if (code === "KeyG") help();
    if (code === "KeyF" && surface && !circuit?.racing) {
      if (circuit?.terminal) radio.open(circuit);
      else race?.world.dismount();
    }
    if (code === "KeyY") {
      tracking = false;
      announce(view.freeze() ? "Free camera · L to recenter" : "Chase camera");
    }
    if (code === "KeyJ" && surface) panel.board();
    if (code === "KeyK") followCamera();
    if (code === "KeyX" && race) escapeRace();
    if (code === "Space") {
      if (surface) {
        if (!p?.walker) interact();
      } else sim.tap();
    }
    if (code === "KeyB") surface ? panel.pilots() : scoreboard();
    if (code === "KeyL") {
      view.center();
      tracking = false;
    }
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
    control.reset();
    view.release();
    if ($("stick")) $("stick").firstElementChild.style.transform = "";
  }
  function pointer(e) {
    if (e.type === "wheel") {
      setThrottle(throttle - e.deltaY * 0.0011);
      return;
    }
    tracking = false;
    const tapped = view.point(e, inside);
    if (tapped && !surface && e.pointerType === "mouse") sim.tap();
  }
  for (const id of ["stick", "attack", "burn", "ascend", "sink"]) {
    const elem = $(id);
    if (!elem) continue;
    elem.onpointerdown = (e) => {
      elem.setPointerCapture(e.pointerId);
      if (id === "attack") {
        if (!surface) tapFire(true);
        else if (circuit?.racing) help();
        else if (p?.walker) keys.Space = true;
        else interact();
      } else if (id === "burn") boost = true;
      else if (id === "stick")
        holding = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else keys[id] = true;
    };
    elem.onpointermove = (e) => {
      if (id !== "stick" || holding?.id !== e.pointerId) return;
      const x = e.clientX - holding.x,
        y = holding.y - e.clientY;
      const r = Math.max(42, Math.hypot(x, y));
      yaw = Math.abs(x) < 4 ? 0 : x / r;
      pitch = Math.abs(y) < 4 ? 0 : y / r;
      elem.firstElementChild.style.transform =
        "translate(" + yaw * 32 + "px," + -pitch * 32 + "px)";
    };
    elem.onpointerup = elem.onpointercancel = () => {
      if (id === "attack") {
        tapFire(false);
        keys.Space = false;
      }
      if (id === "burn") boost = false;
      if (id === "stick") {
        holding = null;
        pitch = yaw = 0;
        elem.firstElementChild.style.transform = "";
      }
      keys[id] = false;
    };
  }
  function controls(dt) {
    if (watching())
      return { yaw: 0, pitch: 0, throttle: 0, boost: false, fire: false };
    const has = (...codes) => Number(codes.some((c) => keys[c]));
    if (p?.walker)
      view.turn((has("ArrowRight") - has("ArrowLeft")) * dt * 1.72);
    const x =
      has("KeyD") - has("KeyA") ||
      (!p?.walker && has("ArrowRight") - has("ArrowLeft")) ||
      yaw;
    const y =
      has("KeyE", "ArrowUp", "ascend") - has("KeyQ", "ArrowDown", "sink") ||
      (!surface ? pitch : 0);
    const drive = has("KeyW") - has("KeyS") || (surface ? pitch : 0);
    const rate = has("Equal", "NumpadAdd") - has("Minus", "NumpadSubtract");
    if (rate) setThrottle(throttle + rate * dt * 0.8);
    if (surface && drive && throttle && !circuit?.racing) setThrottle(0);
    const axes = control.step(x, y, dt);
    return {
      ...axes,
      drive,
      throttle: surface ? throttle : drive > 0 ? 1 : drive < 0 ? 0 : throttle,
      cameraYaw: view.yaw(),
      jump: !!keys.Space,
      boost: boost || !!has("ShiftLeft", "ShiftRight"),
      fire: !surface && (fire || !!keys.Space),
    };
  }
  function updateModels(dt, time, input) {
    for (const map of [ships, walkers])
      for (const [id, body] of map)
        if (!players.some((q) => q.id === id && (map === ships || q.walker))) {
          body.removeFromParent();
          disposeRide(body);
          map.delete(id);
        }
    for (const q of players) {
      const me = q === p;
      let body = ships.get(q.id);
      const skin = q.skin ?? (me && surface ? options.skin : undefined);
      const kind = q.ship + q.color + "/" + (skin ?? 0);
      if (body?.userData.model !== kind) {
        if (body) {
          disposeRide(body);
          body.removeFromParent();
        }
        body = makeRide(planet, q.ship, q.color);
        if (skin && !body.userData.ride) dress(body, skin, q.color);
        body.userData.model = kind;
        body.position.set(q.x, q.y, q.z);
        fleet.add(body);
        ships.set(q.id, body);
      }
      const rider = body.getObjectByName("Rider");
      if (rider) rider.visible = !q.walker;
      if (q.walker) {
        const w = q.walker;
        let avatar = walkers.get(q.id);
        if (!avatar) {
          avatar = makeWalker(q.color);
          walkers.set(q.id, avatar);
          fleet.add(avatar);
        }
        avatar.visible = !(me && inside);
        avatar.position.set(w.x, w.y, w.z);
        avatar.rotation.y = -w.yaw;
        const glide = planet === "metro" && w.y < 0.39;
        if (glide && !avatar.userData.skiff) {
          if (!board) {
            board = new T.Group();
            for (const [color, y, r, h] of [
              [0x152430, -0.13, 0.97, 0.18],
              [0x57eaff, -0.055, 0.946, 0.04],
              [0x3c586f, -0.024, 0.82, 0.056],
            ]) {
              const mesh = new T.Mesh(
                new T.CylinderGeometry(r, r * 0.85, h, 12),
                new T.MeshStandardMaterial({
                  color,
                  roughness: 0.48,
                  metalness: 0.31,
                  emissive: y === -0.055 ? 0x16aacd : 0,
                }),
              );
              mesh.scale.x = 0.52;
              mesh.position.y = y;
              board.add(mesh);
            }
          }
          avatar.userData.skiff = board.clone();
          avatar.add(avatar.userData.skiff);
        }
        if (avatar.userData.skiff) avatar.userData.skiff.visible = glide;
        animateWalker(avatar, time, glide ? 0 : Math.min(1, w.speed / 4));
      }
      body.visible = !q.respawn && !(me && inside && !q.walker);
      if (!body.visible) continue;
      temp.set(q.x, q.y, q.z);
      const blend =
        me || surface || body.position.distanceTo(temp) > 48
          ? 1
          : 1 - Math.exp(-dt * 15);
      body.position.lerp(temp, blend);
      if (me && !surface) bank = ease(bank, -input.yaw * 0.58, dt, 0.22);
      const diff = wrap(-q.yaw - body.rotation.y);
      body.rotation.set(
        T.MathUtils.lerp(body.rotation.x, q.pitch, blend),
        body.rotation.y + diff * blend,
        surface ? q.bank || 0 : me ? bank : clamp(diff * 1.67, -0.5, 0.5),
        "YXZ",
      );
      animateRide(
        body,
        time,
        q.landed
          ? 0
          : q.boosting
            ? 1
            : 0.1 + Math.min(0.62, Math.abs(q.speed) * 0.014),
        body.rotation.z,
      );
    }
  }
  function updateTrack() {
    const { state, racing, job, stage, tip, near } = circuit;
    put(
      "frags",
      circuit.pursuit
        ? circuit.integrity < 100
          ? circuit.tip + " · " + circuit.integrity + "%"
          : circuit.tip + " · " + circuit.credit + " / 9 s"
        : racing
          ? circuit.n + " / " + circuit.total + " GATES"
          : job
            ? stage + " / 5 · " + tip
            : p.walker
              ? "ON FOOT"
              : p.landed
                ? "PARKED"
                : "FREE ROAM",
    );
    put(
      "remaining",
      circuit.pursuit
        ? circuit.stage + 1 + " / 3  " + circuit.title
        : racing
          ? fmt(Math.round(circuit.elapsed * 1000))
          : job
            ? circuit.title
            : craft,
    );
    const status = roam.status();
    put(
      "contactCount",
      status === "connected"
        ? players.length + " online"
        : status === "offline"
          ? "Offline"
          : "Linking…",
    );
    put(
      "liveCode",
      circuit?.pursuit
        ? "Night chase"
        : circuit?.racing
          ? "Time trial"
          : p.walker
            ? "On foot"
            : opts.night
              ? "City at night"
              : "Open world",
    );
    const next =
      state +
      !!circuit.pursuit +
      !!near +
      !!job +
      guide +
      !!circuit.assisted +
      !!circuit.terminal;
    if (next === lastState) return;
    lastState = next;
    const el = $("trackAction");
    el.innerHTML = "";
    function add(id, icon, label, fn) {
      el.insertAdjacentHTML(
        "beforeend",
        '<button id="' + id + '">' + ic(icon) + label + "</button>",
      );
      call(id, fn);
    }
    if (racing) {
      if (state === "ready") add("startLap", Play, "Start", interact);
      if (state === "race" || state === "ready")
        add("trackAssist", Compass, guide ? "Manual" : "Assist", help);
      if (state === "landed") add("takeOff", Rocket, "Take off", interact);
      else add("roam", Navigation, "Explore", escapeRace);
      $("attack").innerHTML = ic(Flag);
      $("attack").setAttribute("aria-label", "Toggle flight assist");
    } else {
      const primary =
        state === "free"
          ? near
            ? "Dock"
            : "Land"
          : state === "parked"
            ? "Take off"
            : "";
      if (primary)
        add("land", state === "parked" ? Rocket : MapPin, primary, interact);
      if (circuit.terminal)
        add("linkSignal", Radio, "Connect", () => radio.open(circuit));
      if (state === "free" && (job || !near))
        add("guide", Navigation, circuit.assisted ? "Manual" : "Guide", help);
      if (p.landed)
        add("exitRide", Footprints, p.walker ? "Board" : "Exit", () =>
          race.world.dismount(),
        );
      if (!circuit.terminal && !["landing", "depart", "wreck"].includes(state))
        add("contracts", Compass, job ? "Route" : "Explore", panel.board);
      $("attack").innerHTML = ic(
        p.walker ? ArrowUp : p.landed ? Rocket : MapPin,
      );
    }
  }
  function updateUI() {
    put("velocity", Math.round(p.walker?.speed ?? p.speed));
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
      if (!watching()) put("frags", p.kills + " / 10 KILLS");
      if (!broadcast)
        put(
          "contactCount",
          snap.players.filter((v) => !v.bot).length + " live",
        );
      if (practice) put("contactCount", "Scores");
      if (broadcast) showLive(snap);
      const over = $("report");
      if (snap.restart) {
        if (over.hidden || over.dataset.round !== String(snap.round)) {
          over.dataset.round = String(snap.round);
          if (!watching()) clips.round(snap);
          else clips.stop();
          const champion = players.find((q) => q.id === snap.winner);
          over.innerHTML =
            "<strong>" +
            (champion
              ? champion.id === snap.self
                ? "Victory"
                : escape(champion.name) + " wins"
              : "Draw") +
            "</strong>" +
            table(snap) +
            '<span id="nextRound"></span><div class="resultActions">' +
            (!watching()
              ? '<button id="postRound">Share result ↗</button>'
              : "") +
            (!practice
              ? '<button id="inviteAgain">Invite friends</button>'
              : "") +
            "</div>" +
            projectLinks;
          call("postRound", () => clips.library(true));
          call("inviteAgain", () =>
            inviteFriend(broadcast ? "@LIVE" : first.room),
          );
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
          (msg || (watching() ? "Respawning" : "Ship lost")) +
          "   /   " +
          Math.max(1, Math.ceil((p.respawn - now) / 1000));
      if (!online) msg = "Reconnecting…";
    } else {
      panel.refresh();
      updateTrack();
      if (circuit.state === "landing") msg = "Landing";
    }
    put("gameNote", msg);
    let hint = "";
    if (age < 9 && !inside && !p.respawn && !mapOpen) {
      hint = surface
        ? touch
          ? "Stick to drive · Drag to look"
          : "W S drive · A D turn · ↑ ↓ altitude · Drag to look"
        : touch
          ? "Stick to steer · Hold ◎ to fire"
          : "A D turn · ↑ ↓ pitch · W S speed · Space fire";
    }
    if (circuit?.pursuit && age < 12)
      hint = touch
        ? "Follow the courier · ↑ ↓ altitude · Flag for assist"
        : "Track for 9 s · A D steer · ↑ ↓ altitude · G assist";
    if (circuit?.terminal)
      hint = touch
        ? "Tap Connect to tune channels"
        : "F connect · Tune the signal";
    else if (surface && p.walker)
      hint = touch
        ? "Stick to walk · Drag to look"
        : "WASD walk · Shift sprint · Space jump · F board";
    else if (surface && p.landed)
      hint = touch ? "Exit to explore on foot" : "F exit · Space take off";
    if (
      planet === "dust" &&
      age >= 4 &&
      age < 11 &&
      !circuit?.racing &&
      p.speed < 1 &&
      !inside
    )
      hint = touch ? "Explore · Meet the pit crew" : "N · Meet the pit crew";
    if ((!surface && inside) || watching()) hint = "";
    put("tutorial", hint);
  }
  function frame(dt, time) {
    if (surface && !race) return;
    if (!$("modal").open && chaseResult) {
      chaseResult = false;
      escapeRace();
    }
    if ($("modal").open) {
      blur();
      if (surface && circuit) {
        peers = roam.update(
          {
            ...p,
            speed: 0,
            boosting: false,
            walker: p.walker ? { ...p.walker, speed: 0 } : null,
          },
          dt,
        );
        players = [p, ...peers];
        panel.refresh();
        radio.refresh();
        return;
      }
    }
    age += dt;
    hurt = Math.max(0, hurt - dt);
    hit = Math.max(0, hit - dt);
    const input =
      portrait < 0
        ? controls(dt)
        : { yaw: 0, pitch: 0, drive: 0, boost: false, throttle: 0 };
    if (surface) {
      circuit = race.step(dt, time, input, guide, peers);
      p = circuit.p;
      if (workshopIntro) {
        workshopIntro = false;
        inspect();
      }
      p.ping = age < pingTime ? ping : null;
      p.racing = circuit.racing;
      peers = roam.update(p, dt);
      players = [p, ...peers];
      for (const id of seen.keys())
        if (!peers.some((q) => q.id === id)) seen.delete(id);
      for (const q of peers) {
        if (q.ping && seen.get(q.id) !== q.ping) {
          announce(q.name + " · " + q.ping, 3);
          lock = q.id;
        }
        seen.set(q.id, q.ping);
      }
      if (lock && !peers.some((q) => q.id === lock)) lock = null;
    } else {
      match = sim.step(input, dt);
      p = match.p;
      if (broadcast && following !== p.id) {
        following = p.id;
        view.reset();
        bank = 0;
        lock = null;
        hurt = hit = 0;
      }
      players = match.players;
      if (lock && !players.some((q) => q.id === lock)) lock = null;
    }
    updateModels(dt, time, input);
    wake?.update(p, dt, time);
    const look = view.update(dt, p, inside, race ?? harborCamera, tracking);
    if (inside && planet === "dust" && !p.walker) {
      if (!bars) {
        bars = makeBars(p.color);
        scene.add(camera);
        camera.add(bars);
      }
      bars.visible = true;
      bars.scale.x = camera.aspect < 1 ? 0.64 : 1;
      bars.rotation.y = -look.x;
      bars.rotation.x = -look.y;
      animateBars(bars, time, Math.abs(p.speed), p.energy, p.bank);
    } else if (bars) bars.visible = false;
    if (portrait === 0) {
      const theta = 0.81 + Math.sin(0.36 * time) * 0.48 - p.yaw;
      const arm = camera.aspect < 1 ? 5.08 : 4.19;
      camera.position.set(
        p.x + arm * Math.sin(theta),
        p.y + 1.39 + 0.34 * Math.cos(0.42 * time),
        p.z - arm * Math.cos(theta),
      );
      camera.fov = camera.aspect < 1 ? 53 : 42;
      camera.updateProjectionMatrix();
      camera.lookAt(p.x, p.y + 0.61, p.z);
    } else if (portrait > 0) race.world.portrait(camera, portrait - 1, time);
    if (city) harbor.update(p, time);
    else if (!surface) system.update(time, false, first.sector);
    fx.update(dt);
    renderer.clear();
    renderer.render(scene, camera);
    if (inside && planet !== "dust" && !p.walker && !p.respawn && cockpit)
      cockpit.render(renderer, look.x, look.y, {
        planet,
        ...p,
        time,
        altitude: p.altitude ?? null,
      });
    updateUI();
    clips.frame();
    warp(age);
    if (portrait >= 0) {
      $("fx").getContext("2d").clearRect(0, 0, $("fx").width, $("fx").height);
      return;
    }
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
    drive: () =>
      p?.boosting
        ? 0.15
        : Math.abs(p?.speed) * (p?.pursuit ? 0.0027 : 0.001) || 0,
    leave: () => {
      sim?.leave();
      roam?.leave();
    },
    stop() {
      returnRide();
      destroyed = true;
      clips.close();
      entry.classList.remove("watching");
      sim?.leave();
      roam?.leave();
      if (bars) {
        bars.removeFromParent();
        camera.removeFromParent();
        disposeRide(bars);
      }
      board?.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      wake?.dispose();
      race?.dispose();
      harbor?.dispose();
      fx.dispose();
      for (const q of [...ships.values(), ...walkers.values()]) disposeRide(q);
      fleet.removeFromParent();
      scene.environmentIntensity = 0.72;
      camera.clearViewOffset();
    },
  };
}
