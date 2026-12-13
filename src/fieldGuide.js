import { inviteActions, wireInvite } from "./reel.js";
import { gameLink } from "./share.js";
import {
  createElement,
  Radio,
  MapPin,
  UsersRound,
  Flag,
  ChevronRight,
  Copy,
} from "lucide";
const ic = (i) => createElement(i).outerHTML;
const $ = (id) => document.getElementById(id);
const span = (a, b) =>
  Math.round(Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y)) + " m";
const safe = (s) => s.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const row = (id, label, detail, icon = ChevronRight) =>
  `<button id="${id}" class="option field"><span>${label}<small>${detail}</small></span>${ic(icon)}</button>`;

export function fieldGuide({
  planet,
  night,
  title,
  modal,
  close,
  transmit,
  run,
  reset,
  contacts,
  online,
  track,
  announce,
  trial,
  escapeRace,
  inspect,
}) {
  const url = new URL(location.pathname, location.href);
  url.searchParams.set("world", planet);
  if (night) url.searchParams.set("night", "1");
  const shareUrl = gameLink({ world: planet, night }),
    text = "Meet me in " + title + " in APOGEE. Let’s fly together.";
  function pilots() {
    const me = contacts()[0];
    if (!me) return;
    modal(
      title + " · Pilots",
      `<div class="passport"><p id="onlineStatus"></p><div id="pilotList"></div>
     <div id="signals"><button>Meet here</button><button>Follow me</button><button>Need help</button><button>Ready</button></div>
     <button class="primary" id="inviteWorld">${ic(UsersRound)} Invite a friend</button>
     <input id="worldLink" aria-label="World link" readonly value="${safe(url.href)}">
     ${inviteActions({ text, link: shareUrl })}
     ${row("nearby", "Local map", "Hubs, missions and time trials", MapPin)}</div>`,
    );
    wireInvite(text, shareUrl);
    $("nearby").onclick = board;
    for (const b of $("signals").children)
      b.onclick = () => {
        close();
        transmit(b.textContent);
      };
    $("inviteWorld").onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        if ($("inviteWorld"))
          $("inviteWorld").innerHTML = ic(Copy) + " World link copied";
      } catch {
        $("worldLink")?.select();
      }
    };
    refresh();
  }
  function refresh() {
    const list = $("pilotList");
    if (!list || !$("modal").open) return;
    const [me, ...friends] = contacts();
    $("signals").hidden = friends.length === 0;
    const message =
      online() === "offline"
        ? "Offline · Trying to reconnect"
        : online() === "connecting"
          ? "Connecting…"
          : friends.length
            ? "Select a pilot to join them. Both of you can work on the same contract."
            : "You are the first pilot here. Send the link to meet in this world.";
    if ($("onlineStatus").textContent !== message)
      $("onlineStatus").textContent = message;
    for (const node of [...list.children])
      if (!friends.some((q) => q.id === node.dataset.pilot)) node.remove();
    for (const q of friends) {
      let node = [...list.children].find((n) => n.dataset.pilot === q.id);
      if (!node) {
        node = document.createElement("div");
        node.className = "crew";
        node.dataset.pilot = q.id;
        node.innerHTML =
          "<span><strong></strong><small></small></span><button>Track</button><button>Meet</button>";
        list.appendChild(node);
        const [watch, meet] = node.querySelectorAll("button");
        watch.onclick = () => {
          track(q.id);
          close();
          announce("Tracking " + q.name);
        };
        meet.onclick = () => {
          close();
          escapeRace();
          const friend = contacts().find((peer) => peer.id === q.id);
          if (friend && run().jump(friend, true)) {
            reset();
            track(q.id);
            announce("Joined " + friend.name);
          }
        };
      }
      node.querySelector("strong").textContent = q.name;
      node.querySelector("small").textContent =
        (q.ping ||
          (q.walker
            ? "On foot"
            : q.landed
              ? "Parked"
              : q.racing
                ? "Racing"
                : Math.abs(q.speed) < 0.5
                  ? "Idle"
                  : "Moving")) +
        " · " +
        span(me.walker || me, q.walker || q) +
        (q.activeJob
          ? " · " + (q.activeJob === "cargo" ? "Supply run" : "Story")
          : "");
    }
  }
  function board() {
    const world = run();
    if (!world || !contacts()[0]) return;
    const { routes, places } = world,
      { kind, step, credits, upgrade, cleared } = routes.state;
    const me = contacts()[0];
    const placeRows = places
      .map(
        (v, i) =>
          `<div class="crew"><span>${v.name}<small>${span(me.walker || me, v)}</small></span><button id="nav${i}">Track</button><button id="jump${i}">Travel</button></div>`,
      )
      .join("");
    modal(
      title + " · Explore",
      `<div class="passport">
    ${planet === "dust" ? row("workshop", "Meet the pit crew", "View the pilot and three droids near the start", UsersRound) : ""}
    <div class="fieldTitle">Contracts <strong>${credits} CR</strong></div>
    ${
      kind
        ? row(
            "activeTask",
            kind === "cargo" ? "Supply run" : routes.name,
            "Stage " + (step + 1) + " of 5 · Resume",
            Radio,
          ) +
          '<p>Finish each stop to save progress. Your next destination is on the radar. Guide follows the road to your stop. Work with other pilots at terminals to tune the signal together.</p><button class="option" id="dropTask">Abandon contract</button>'
        : row(
            "story",
            routes.name + (cleared ? " ✓" : ""),
            "5 stops · Explore on foot · 700 CR",
            Radio,
          ) +
          row(
            "delivery",
            "Supply run",
            "5 stops · Transport cargo · 550 CR",
            MapPin,
          )
    }
    ${row("tryRace", "Time trial", "14 gates · Solo or assisted", Flag)}
    ${row("people", "Meet pilots", "Track, join or invite", UsersRound)}
    <div class="fieldTitle">Landing sites</div>
    ${kind ? "<p>Fast travel is unavailable during contracts.</p>" : placeRows}
    <div class="fieldTitle">Garage</div>
    ${upgrade ? "<p>Fast charging installed</p>" : row("buy", "Fast charging", "Boost recharges 55% faster · 150 CR")}
    <p>Contracts and garage upgrades are saved in this browser.</p></div>`,
    );
    const on = (id, fn) => {
      if ($(id)) $(id).onclick = fn;
    };
    const choose = (id) => {
      close();
      escapeRace();
      world.stopAssist();
      track(null);
      routes.start(id);
    };
    on("delivery", () => choose("cargo"));
    on("story", () => choose("rescue"));
    on("dropTask", () => choose(null));
    on("activeTask", () => {
      escapeRace();
      close();
    });
    on("tryRace", () => {
      close();
      trial();
    });
    on("workshop", () => {
      close();
      inspect();
    });
    on("people", pilots);
    on("buy", () => {
      if (routes.upgrade()) board();
      else
        $("buy").querySelector("small").textContent =
          "Earn " + (150 - credits) + " more CR to unlock";
    });
    places.forEach((v, i) => {
      on("nav" + i, () => {
        close();
        escapeRace();
        world.stopAssist();
        routes.track(v);
        track(null);
        announce("Tracking " + v.name);
      });
      on("jump" + i, () => {
        close();
        escapeRace();
        if (world.jump(v)) {
          reset();
          track(null);
          announce(v.name + " approach");
        }
      });
    });
  }
  return { board, pilots, refresh };
}
