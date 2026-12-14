import { createReel, inviteActions, wireInvite } from "./reel.js";
import { projectLinks, gameLink } from "./share.js";
import * as T from "three";
import {
  createElement,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Plane,
  UserRound,
  Globe2,
  Rocket,
  Swords,
  ScanLine,
  UsersRound,
  Timer,
  Radio,
  Settings,
  VolumeX,
  Volume2,
  Maximize,
  Orbit,
  Copy,
  Map,
  House,
  Eye,
  X,
  Waypoints,
  SlidersHorizontal,
  Target,
  Play,
  RotateCcw,
  Gauge,
  Mountain,
  Crosshair,
  Camera,
} from "lucide";
import {
  classes,
  stats,
  configOf,
  createPractice,
} from "../lib/matchPhysics.js";
import { starSystem, showroom } from "./stellar.js";
import { apiURL, useRemote, credentials, setSession } from "./network.js";
import { init, sound, audio } from "./audio.js";
import { flight } from "./pilot.js";

const $ = (id) => document.getElementById(id),
  ic = (icon) => createElement(icon).outerHTML;
const sectors = {
  metro: "Meridian",
  orbit: "Earth orbit",
  mars: "Mars frontier",
  eclipse: "Lunar eclipse",
};
const shipNames = [
  "Kestrel",
  "Vesper",
  "Atlas",
  "X-wing T-65",
  "Millennium Falcon",
  "TIE fighter",
  "Naboo N-1",
];
const fleet = [3, 1, 2, 0, 6, 4, 5];
const links = ["kestrel", "vesper", "atlas", "xwing", "falcon", "tie", "n1"];
const sizes = ["", "", "", "13.4 m", "34.75 m", "8.99 m", "11 m"];
const family = [
  "Interceptor",
  "Racing fighter",
  "Heavy cruiser",
  "Rebel fighter",
  "Light freighter",
  "Imperial fighter",
  "Royal fighter",
];
const colors = [
  "#ff6428",
  "#f1b930",
  "#21c2c7",
  "#336bff",
  "#c591ff",
  "#da2345",
  "#f5f8ff",
];
const planets = {
  metro: ["Meridian", "Skyline · Interceptor"],
  dust: ["Caldera", "Canyons · Hoverbike"],
  tide: ["Pelagos", "Ocean · Submersible"],
};
export async function post(api, body, timeout = 8900) {
  if (!useRemote()) throw Error("Connect to the live game to play online.");
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(apiURL(api), {
      method: "POST",
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
      body: JSON.stringify({ ...credentials(), ...body }),
    });
    const data = await res.json();
    if (!res.ok)
      throw Object.assign(Error(data.error || "Unable to connect."), {
        status: res.status,
      });
    return data;
  } finally {
    clearTimeout(timer);
  }
}
const errorText = (e) =>
  e.status ? e.message : "Connection unavailable. Try again or fly offline.";
const entry = document.getElementById("bridge");
const btn = (id, label, icon, cls = "orb") =>
  `<button id="${id}" title="${label}" aria-label="${label}" class="${cls}">${ic(icon)}</button>`;
const escape = (s) =>
  s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const params = new URLSearchParams(location.search);
const code = /^[A-Z0-9]{6}$/.test(params.get("room"))
  ? params.get("room")
  : null;
export function createBridge({
  renderer,
  modal,
  close,
  toast,
  prefs,
  save,
  read,
  settings,
  map,
  brief,
  legacyHome,
  refresh,
  go,
  signal,
  ensure,
}) {
  const reel = createReel({ modal, close, toast });
  const system = starSystem(),
    show = showroom(system);
  const dialog = $("modal"),
    canvas = $("flight");
  let lastTap = 0;
  let mode = "",
    run,
    profile = {},
    time = 0,
    pending = false,
    stamp = 0,
    gear = configOf(read("gear", { ship: 0, skin: 3 })),
    sector = Object.hasOwn(sectors, params.get("sector"))
      ? params.get("sector")
      : "metro",
    invite = code,
    dirty = false,
    saveTimer;
  const requested = links.indexOf(params.get("craft"));
  if (requested >= 0) equip(requested);
  function equip(n) {
    gear.ship = classes[n];
    if (n >= 3) gear.skin = n;
    else delete gear.skin;
  }
  function fleetSelect(id) {
    return (
      '<select aria-label="Choose ship" id="' +
      id +
      '">' +
      [3, 5, 4, 6, 0, 1, 2]
        .map(
          (n) =>
            '<option value="' +
            n +
            '" ' +
            (n === (gear.skin ?? gear.ship) ? "selected" : "") +
            ">" +
            shipNames[n] +
            "</option>",
        )
        .join("") +
      "</select>"
    );
  }
  function pick(e) {
    equip(Number(e.target.value));
    persist();
    display();
  }
  const guest = "Pilot-" + credentials().pilot.slice(-4).toUpperCase();
  function callsign() {
    return profile.name || guest;
  }
  const on = (id, fn) => ($(id).onclick = fn);
  const label = (id, v) => {
    if ($(id) && $(id).textContent !== String(v)) $(id).textContent = v;
  };
  function state(next) {
    mode = next;
    document.body.classList.toggle("deck", !!mode);
    document.body.dataset.view = next;
    document.body.classList.remove("cinema");
    $("fx").getContext("2d").clearRect(0, 0, innerWidth, innerHeight);
  }
  function prepare(next) {
    close();
    ++stamp;
    pending = false;
    if (run) {
      run.stop();
      run = null;
    }
    show.hide();
    entry.replaceChildren();
    state(next);
  }
  function legacy() {
    if (!ensure()) return;
    prepare("");
    renderer.clear();
    refresh();
  }
  function accountPanel(create = false) {
    if (profile.name) {
      modal(
        "Pilot profile",
        `<div class="passport"><strong>${escape(profile.name)}</strong><small>Level ${1 + Math.floor((profile.xp || 0) / 100)} &nbsp; · &nbsp; ${profile.xp || 0} XP</small><p>Ship, paint, tuning and arena XP are saved to this account.</p><button class="option" id="logout">Sign out ${ic(ArrowRight)}</button></div>`,
      );
      on("logout", async () => {
        try {
          await post("profile", { op: "logout" });
        } catch {}
        setSession(null);
        profile = {};
        close();
        display();
        loadProfile();
      });
      return;
    }
    modal(
      create ? "Create pilot" : "Sign in",
      `<form id="loginForm" class="passport"><label>Callsign<input name="name" autocomplete="username" minlength="3" maxlength="16" required placeholder="3–16 letters or numbers"></label><label>Passphrase<input type="password" name="password" autocomplete="${create ? "new-password" : "current-password"}" minlength="12" maxlength="128" placeholder="12 characters or more" required></label><p>${create ? "Keep your passphrase safe. There is no email reset. Your guest XP moves to this pilot." : "Bring your ship and online XP to another device."}</p><p role="alert" id="authErr"></p><button class="primary">${create ? "Create pilot" : "Sign in"}</button><button type="button" class="option" id="switchLogin">${create ? "Sign in instead" : "Create a pilot"} ${ic(ArrowRight)}</button></form>`,
    );
    on("switchLogin", () => accountPanel(!create));
    const form = $("loginForm");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const submit = form.querySelector(".primary");
      submit.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      try {
        const result = await post("profile", {
          ...body,
          gear,
          op: create ? "create" : "login",
        });
        setSession(result.session);
        profile = result;
        if (result.gear) {
          gear = result.gear;
          save("gear", gear);
        } else persist();
        if (form.isConnected) close();
        display();
        toast("Welcome, " + result.name);
      } catch (e) {
        label("authErr", errorText(e));
      } finally {
        submit.disabled = false;
      }
    };
  }
  async function loadProfile() {
    if (!useRemote()) return;
    const key = credentials().session;
    try {
      const data = await post("profile", { op: "profile" });
      if (key !== credentials().session) return;
      profile = data;
      if (data.gear && !dirty && requested < 0) {
        gear = data.gear;
        save("gear", gear);
      }
      if (dirty && profile.name) persist();
      display();
    } catch (e) {
      if (e.status === 401) {
        setSession(null);
        profile = {};
        display();
      }
    }
  }
  function persist() {
    dirty = true;
    save("gear", gear);
    clearTimeout(saveTimer);
    if (profile.name) {
      const session = credentials().session;
      saveTimer = setTimeout(() => {
        if (session === credentials().session)
          post("profile", { op: "save", gear }).catch(() =>
            toast("Ship saved on this device only"),
          );
      }, 170);
    }
  }
  function display() {
    if (mode !== "lobby" || !$("shipswitch")) return;
    const { speed, turn, shield } = stats(gear.ship, gear.tune);
    label("callName", profile.name || "Sign in");
    label("xpValue", (profile.xp || 0) + " XP");
    const index = gear.skin ?? gear.ship;
    label("shipTitle", shipNames[index]);
    $("shipTitle").dataset.fit =
      index === 4 ? "long" : index >= 3 ? "mid" : "stock";
    label("shipClass", family[index]);
    label("shipCode", "0" + (fleet.indexOf(index) + 1) + " / 07");
    $("paints").hidden = !!gear.skin;
    $("fleetRow").hidden = !gear.skin;
    $("chooseHull").value = index;
    if ($("eventHull")) $("eventHull").value = index;
    label("sizeRef", sizes[index]);
    $("rating").innerHTML = [
      ["Speed", speed, 47],
      ["Agility", Math.round(turn * 36), 100],
      ["Shield", shield, 155],
    ]
      .map(
        ([n, v, m]) =>
          `<div><span>${n}</span><div><i style="width:${(v / m) * 100}%"></i></div><b>${v}</b></div>`,
      )
      .join("");
    for (const button of entry.querySelectorAll("[data-tune]"))
      button.setAttribute("aria-pressed", gear.tune === button.dataset.tune);
    for (const button of entry.querySelectorAll("[data-paint]"))
      button.setAttribute("aria-pressed", gear.color === button.dataset.paint);
    label(
      "sectorName",
      sector === "metro" ? "Meridian · City battle" : sectors[sector],
    );
    label("joinLabel", invite ? "Join " + invite : "Play online");
    $("sectorBtn").disabled = !!invite;
    $("inviteCancel").hidden = !invite;
  }
  function switchShip(n) {
    equip(
      fleet[
        (fleet.indexOf(gear.skin ?? gear.ship) + fleet.length + n) %
          fleet.length
      ],
    );
    persist();
    display();
  }
  function lobby() {
    prepare("lobby");
    entry.innerHTML = `
    <div id="dusk"></div>
    <div class="topdeck"><div class="insignia"><img src="icon.svg" alt="">APOGEE</div>
    <nav id="modes">
    <button id="arenaMode" class="active">${ic(Swords)} Arena</button>
    <button id="worldMode">${ic(Globe2)} Worlds</button>
    <button id="launchMode">${ic(Rocket)} Launch</button>
    <button id="spaceMode">${ic(Orbit)} Explore</button>
    </nav>
    <div class="consolebar">
    <button id="account">${ic(UserRound)}<span><b id="callName"></b><small id="xpValue"></small></span></button>
    ${btn("silence", "Sound (V)", prefs.on ? Volume2 : VolumeX)}${btn("options2", "Settings", Settings)}${btn("screen", "Fullscreen (F)", Maximize)}
    </div></div>
    <div id="selection">
    <div id="shipswitch"><span id="shipClass"></span><div>${btn("shipPrev", "Previous ship", ChevronLeft, "")}<small id="shipCode"></small>${btn("shipNext", "Next ship", ChevronRight, "")}</div></div>
    <div id="fleetName"><h2 id="shipTitle"></h2>${ic(ChevronDown)}${fleetSelect("chooseHull")}</div>
    <div id="rating"></div>
    <div id="fleetRow" hidden><span>Signature livery</span><span id="sizeRef"></span></div>
    <div id="paints">${colors.map((c, i) => `<button aria-label="${["Solar", "Gold", "Teal", "Cobalt", "Iris", "Crimson", "Ice"][i]} paint" style="--swatch:${c}" data-paint="${c}"></button>`).join("")}</div>
    <div id="tuning">${["balanced", "speed", "turn", "shield"].map((t, i) => `<button data-tune="${t}">${["Balanced", "Speed", "Agility", "Shield"][i]}</button>`).join("")}</div>
    </div>
    <div id="boarding">
      <div id="destination"><button id="sectorBtn">${ic(Map)}<span id="sectorName"></span>${ic(ChevronDown)}</button><button id="inviteCancel">Cancel invite</button><small>3 min · 10 kills</small></div>
      <div class="combatCta"><button id="quick"><span id="joinLabel"></span> ${ic(ArrowRight)}</button><button id="party" aria-label="Play with friends">${ic(UsersRound)} Friends</button></div>
      <div class="underCta"><button id="training">${ic(Target)} Bot practice</button><button id="nightChase">${ic(Radio)} Night chase</button><button id="recaps" hidden>Highlights</button></div>
    </div>
    <nav id="worldRail" aria-label="Explore worlds">
    <strong>Free roam</strong>
    ${Object.entries(planets)
      .map(
        ([v, [n]]) =>
          `<button data-visit="${v}" style="--still:url(assets/${v === "dust" ? "caldera-crew" : v + "-fly"}.jpg)"><span>${n}</span><small>${{ metro: "Skyline", dust: "Hoverbikes", tide: "Underwater" }[v]}</small></button>`,
      )
      .join("")}
    </nav>
    <div class="hangarLinks">
    <button id="cinema" aria-label="Cinematic mode (H)" title="Cinematic mode (H)">${ic(ScanLine)}<span>Cinema</span></button>
    ${projectLinks}
    </div>
    `;
    reel.notify();
    on("recaps", () => reel.library(true));
    on("arenaMode", chooseArena);
    on("silence", mute);
    on("screen", () => $("full").click());
    on("options2", settings);
    $("chooseHull").onchange = pick;
    on("shipPrev", () => switchShip(-1));
    on("shipNext", () => switchShip(1));
    on("launchMode", legacy);
    on("spaceMode", () => map("deep"));
    on("worldMode", worldMenu);
    on("account", () => accountPanel());
    on("quick", () => start(invite || ""));
    on("training", () => start("SOLO"));
    on("nightChase", () => start("CHASE", "metro"));
    on("party", friends);
    on("sectorBtn", chooseArena);
    on("cinema", cinema);
    for (const button of entry.querySelectorAll("[data-visit]"))
      button.onclick = () => start("SURFACE", button.dataset.visit);
    on("inviteCancel", clearInvite);
    for (const b of entry.querySelectorAll("[data-paint]"))
      b.onclick = () => {
        gear.color = b.dataset.paint;
        persist();
        display();
      };
    for (const b of entry.querySelectorAll("[data-tune]"))
      b.onclick = () => {
        gear.tune = b.dataset.tune;
        persist();
        display();
      };
    display();
    refresh();
  }
  function clearInvite() {
    invite = null;
    history.replaceState(null, "", location.pathname);
    display();
  }
  function eventLobby() {
    modal(
      "Live arena",
      `<div class="passport"><div class="liveBanner"><small>MERIDIAN HARBOR</small><strong id="slots">Connecting…</strong><span id="lineSize"></span></div>
      <p>Four pilots fly at a time. When it’s full, watch a pilot while you wait. Seats rotate after each round. Bots fill empty seats. Unranked.</p>
      <label id="eventChoice">Ship ${fleetSelect("eventHull")}</label>
      <button class="primary" id="livePlay">${ic(UsersRound)}<span id="startLive">Join arena</span></button>
      <button class="option" id="watchOnly" disabled>Watch only ${ic(ChevronRight)}</button><button class="option" id="inviteEvent">Invite friends ${ic(UsersRound)}</button></div>`,
    );
    $("eventHull").onchange = pick;
    on("inviteEvent", () => inviteFriend("@LIVE"));
    on("livePlay", () => start("LIVE"));
    on("watchOnly", () => start("WATCH"));
    const el = $("slots");
    async function refreshLive() {
      if (!el.isConnected || !dialog.open) return;
      try {
        const result = await post("match", { op: "live_status" });
        if (!el.isConnected) return;
        const { active, capacity, waiting, role } = result;
        label("slots", active + " / " + capacity + " pilots");
        label("lineSize", waiting + " waiting");
        label(
          "startLive",
          role === "pilot"
            ? "Rejoin flight"
            : role === "queued"
              ? "Return to queue"
              : active === capacity
                ? "Join queue"
                : "Join arena",
        );
        $("watchOnly").disabled = !active;
      } catch {
        if (el.isConnected) el.textContent = "Live status unavailable";
      }
      if (el.isConnected) setTimeout(refreshLive, 3000);
    }
    refreshLive();
  }
  function friends() {
    modal(
      "Fly together",
      `<div class="passport"><p>Start a private battle over ${sectors[sector]}. Copy the invite link in flight. Friends can join mid-round.</p><button class="primary" id="host">${ic(UsersRound)} Create room</button><label>Room code<input id="code" maxlength=6 placeholder="6 characters" autocomplete="off" autocapitalize="characters"></label><button class="option" id="enter">Join room ${ic(ArrowRight)}</button><p id="badCode"></p></div>`,
    );
    if (useRemote()) {
      $("host").insertAdjacentHTML(
        "afterend",
        '<button class="option" id="eventLobby">Live arena · 4 seats ' +
          ic(ChevronRight) +
          "</button>",
      );
      on("eventLobby", eventLobby);
    }
    on("host", () => start("new"));
    on("enter", () => {
      const v = $("code").value.toUpperCase().trim();
      if (/^[A-Z0-9]{6}$/.test(v)) start(v);
      else label("badCode", "Enter a six-character code.");
    });
    $("code").onkeydown = (e) => {
      if (e.key === "Enter") $("enter").click();
    };
  }
  function chooseArena() {
    modal(
      "Choose arena",
      `<div class="cards">${Object.entries(sectors)
        .map(
          ([v, n]) =>
            `<button data-area="${v}" class="${v === sector ? "selected" : ""}" style="--bg:url(assets/${v === "metro" ? "harbor.jpg" : v === "orbit" ? "earth_daymap.webp" : v === "mars" ? "mars.webp" : "moon.webp"})"><span><small id="live-${v}">Free for all</small><strong>${n}</strong></span>${ic(ChevronRight)}</button>`,
        )
        .join(
          "",
        )}</div><div id="openRooms"></div><p>Up to 8 pilots. Bots fill open slots. First to 10 kills wins, or lead after 3 minutes.</p>`,
    );
    const box = $("openRooms");
    if (useRemote()) {
      box.insertAdjacentHTML(
        "beforebegin",
        '<button class="option" id="liveArena">Live arena · Play or watch ' +
          ic(ChevronRight) +
          "</button>",
      );
      on("liveArena", eventLobby);
    }
    if (useRemote())
      post("match", { op: "list" })
        .then(({ rooms }) => {
          if (!box.isConnected) return;
          for (const area of Object.keys(sectors)) {
            const active = rooms.filter((q) => q.sector === area);
            const live = active.reduce((a, b) => a + b.pilots, 0);
            putNumber(area, live);
          }
          function putNumber(area, live) {
            label("live-" + area, live ? live + " flying" : "Start a match");
          }
          if (!rooms.length) return;
          const heading = document.createElement("span");
          heading.className = "sub";
          heading.textContent = "Live public rooms";
          box.appendChild(heading);
          for (const room of rooms) {
            const b = document.createElement("button");
            b.className = "option";
            b.textContent =
              sectors[room.sector] +
              " · " +
              room.code +
              " · " +
              room.pilots +
              "/8";
            b.disabled = room.pilots >= 8;
            b.onclick = () => {
              clearInvite();
              start(room.code);
            };
            box.appendChild(b);
          }
        })
        .catch(() => {});
    for (const b of dialog.querySelectorAll("[data-area]"))
      b.onclick = () => {
        sector = b.dataset.area;
        close();
        clearInvite();
      };
  }
  function worldMenu() {
    modal(
      "Worlds",
      `<div class="cards worlds">${Object.entries(planets)
        .map(
          ([id, [name, tag]]) =>
            `<button data-world="${id}" style="--bg:url(assets/${id === "dust" ? "caldera-crew" : id + "-fly"}.jpg)"><span><small>${tag}</small><strong>${name}</strong></span>${ic(ChevronRight)}</button>`,
        )
        .join(
          "",
        )}</div><p>Meet pilots, land and explore on foot. Choose a contract or start a time trial.</p><button class="option" id="worldChase">${ic(Radio)} Night chase · Meridian ${ic(ChevronRight)}</button><button class="option" id="daily">${ic(Timer)} Helix Run ${ic(ChevronRight)}</button><button class="option" id="goArena">${ic(Swords)} Battle arenas ${ic(ChevronRight)}</button><button class="option" id="goNav">${ic(Orbit)} Solar system ${ic(ChevronRight)}</button>`,
    );
    for (const b of dialog.querySelectorAll("[data-world]"))
      b.onclick = () => {
        if (!mode) legacyHome();
        start("SURFACE", b.dataset.world);
      };
    on("worldChase", () => {
      if (!mode) legacyHome();
      start("CHASE", "metro");
    });
    on("daily", () => {
      close();
      if (mode && mode !== "lobby") lobby();
      brief();
    });
    on("goArena", () => {
      if (!mode) legacyHome();
      else lobby();
      chooseArena();
    });
    on("goNav", () => {
      if (mode && mode !== "lobby") lobby();
      map("deep");
    });
  }
  function cinema() {
    const enabled = document.body.classList.toggle("cinema");
    if (enabled) toast("H or double-tap to restore instruments");
  }
  function mute() {
    $("audio").click();
    if ($("silence")) $("silence").innerHTML = ic(prefs.on ? Volume2 : VolumeX);
  }
  function inviteFriend(code, copy = false) {
    const broadcast = code === "@LIVE";
    const link = gameLink({ room: code, sector });
    const text = broadcast
      ? "Join my live APOGEE arena. Four seats, or watch from the queue."
      : "Meet me in " +
        sectors[sector] +
        " for a round of APOGEE. First to 10 wins.";
    async function write() {
      try {
        await navigator.clipboard.writeText(link);
        toast("Invite copied · " + code);
      } catch {
        if ($("inviteLink")) {
          $("inviteLink").focus();
          $("inviteLink").select();
        } else inviteFriend(code);
      }
    }
    if (copy) return write();
    modal(
      broadcast ? "Live arena" : "Room " + code,
      `<div class="passport"><p>${broadcast ? "Share the public event. Friends can fly, queue or watch." : "Share this link. Up to eight pilots can join the same battle."}</p><input id="inviteLink" value="${escape(link)}" readonly><button class="primary" id="copyInvite">${ic(Copy)} Copy invite</button>${inviteActions({ text, link, privateRoom: !broadcast })}</div>`,
    );
    wireInvite(text, link);
    on("copyInvite", write);
  }
  async function start(room, planet) {
    if (pending) return;
    if (!planet || navigator.userActivation?.isActive) init();
    close();
    pending = true;
    const serial = ++stamp,
      solo = room === "SOLO" || (!useRemote() && !room),
      surface = !!planet;
    const options = { ...gear, name: callsign(), sector };
    const live = room === "LIVE" || room === "WATCH";
    const visit = live
      ? Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) =>
          v.toString(16).padStart(2, "0"),
        ).join("")
      : null;
    const loading = document.createElement("div");
    loading.id = "loadingFlight";
    loading.innerHTML =
      "<i></i>" +
      (surface
        ? "Approaching " + planets[planet][0]
        : solo
          ? "Preparing practice"
          : "Joining squadron");
    entry.appendChild(loading);
    try {
      const practice = solo ? createPractice(options) : null;
      const first = surface
        ? null
        : practice
          ? practice()
          : await post("match", {
              op: live
                ? room === "LIVE"
                  ? "live_join"
                  : "live_watch"
                : "join",
              visit,
              room: live ? undefined : room || undefined,
              ...options,
            });
      if (serial !== stamp) return;
      if (first) sector = first.sector;
      const cityModule =
        first?.sector === "metro" ? await import("./surfaces/metro.js") : null;
      if (serial !== stamp) return;
      if (invite) clearInvite();
      prepare(surface ? "surface" : "battle");
      sound("jump");
      run = flight({
        crew: room === "CREW",
        pursuit: room === "CHASE",
        night: room === "CHASE" || room === "NIGHT",
        cityModule,
        reel,
        system,
        entry,
        renderer,
        first,
        visit,
        joinEvent: () => start("LIVE"),
        practice,
        options,
        planet,
        planets,
        sectors,
        toast,
        post,
        modal,
        close,
        worldMenu,
        lobby,
        inviteFriend,
        cinema,
        settings,
        mute,
        read,
        save,
        signal,
        score: (x) => {
          if (!practice) profile.xp = x;
        },
        again: () => {
          lobby();
          start(room, planet);
        },
        fail: (msg) => {
          lobby();
          toast(msg);
        },
      });
      if (room === "new") inviteFriend(first.room);
    } catch (e) {
      console.error("Entry", e.message);
      if (mode !== "lobby") lobby();
      loading.remove();
      pending = false;
      modal(
        "Flight unavailable",
        `<p>${escape(errorText(e))}</p>${(e.status === 404 || e.status === 409) && !live ? '<button id="publicRoom" class="primary">Find an open match</button>' : ""}<button id="soloNow" class="primary">Fly with bots</button><button class="option" id="again">Try again</button>`,
      );
      if ($("publicRoom"))
        on("publicRoom", () => {
          clearInvite();
          start("");
        });
      on("soloNow", () => start("SOLO"));
      on("again", () => start(room, planet));
    }
  }
  canvas.oncontextmenu = (e) => {
    if (mode) e.preventDefault();
  };
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "pointercancel",
    "dblclick",
    "wheel",
  ]) {
    canvas.addEventListener(
      type,
      (e) => {
        if (!mode) return;
        e.stopImmediatePropagation();
        if (type === "dblclick" && document.body.classList.contains("cinema")) {
          cinema();
          return;
        }
        if (type === "pointerdown" && e.pointerType === "touch") {
          if (
            lastTap &&
            e.timeStamp - lastTap < 310 &&
            document.body.classList.contains("cinema")
          ) {
            cinema();
            lastTap = 0;
            return;
          }
          lastTap = e.timeStamp;
        }
        if (type === "pointerdown") canvas.setPointerCapture(e.pointerId);
        if (mode === "lobby") {
          if (type === "dblclick") show.reset();
          else show.drag(e);
        } else run?.pointer(e);
      },
      true,
    );
  }
  function keyboard(e) {
    if (
      !mode ||
      dialog.open ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.key === "Tab"
    )
      return;
    if (e.target.closest?.("button") && e.code === "Enter") return;
    e.stopImmediatePropagation();
    if (e.code === "Escape" || e.code === "Space" || e.code.startsWith("Arrow"))
      e.preventDefault();
    if (e.type === "keyup" || e.repeat) {
      run?.key(e);
      return;
    }
    init();
    if (e.code === "KeyH") cinema();
    else if (e.code === "KeyF" && mode !== "surface") $("full").click();
    else if (e.code === "KeyV") mute();
    else if (mode === "lobby") {
      if (e.code === "ArrowRight" || e.code === "ArrowLeft")
        switchShip(e.code === "ArrowRight" ? 1 : -1);
      if (e.code === "Enter" || e.code === "Space") $("quick").click();
      if (e.code === "KeyM" || e.code === "KeyJ") map("deep");
      if (e.code === "KeyG") brief();
      if (e.code === "Escape") settings();
    } else run?.key(e);
  }
  addEventListener("keydown", keyboard, true);
  addEventListener("keyup", keyboard, true);
  addEventListener("blur", () => run?.blur());
  addEventListener("pagehide", () => run?.leave());
  function frame(dt) {
    time += dt;
    if (mode === "lobby") {
      const hangar = show.frame(gear, time, sector);
      renderer.clear();
      renderer.render(hangar, system.camera);
    } else if (run) run.frame(dt, time);
    audio(
      prefs.on && !document.hidden,
      prefs.volume,
      run?.drive() || 0,
      prefs.music,
    );
  }
  lobby();
  loadProfile();
  if (params.get("live") === "1") eventLobby();
  else if (params.get("chase") === "1") start("CHASE", "metro");
  else if (Object.hasOwn(planets, params.get("world")))
    start(
      params.get("world") === "dust" && params.get("crew") === "1"
        ? "CREW"
        : params.get("world") === "metro" && params.get("night") === "1"
          ? "NIGHT"
          : "SURFACE",
      params.get("world"),
    );
  return {
    frame,
    lobby,
    legacy,
    worldMenu,
    visit: (v) => {
      if (!mode) legacyHome();
      start("SURFACE", v);
    },
    receive: (data) => run?.sync(data),
    mode: () => mode,
    gear: () => gear,
    presence: () => run?.presence(),
  };
}
