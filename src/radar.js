const $ = (id) => document.getElementById(id);
const call = (tag) => (tag ? "AX-" + tag.slice(0, 5).toUpperCase() : "Offline");
const names = ["Dragon", "Orion", "Soyuz MS"];
const level = (n) => 1 + Math.floor(n / 100);
export function createRadar({
  s,
  send,
  flight,
  changeShip,
  begin,
  esc,
  nameOf,
  toast,
}) {
  let roster = [],
    self = "",
    xp = 0,
    selected = "",
    sent = "",
    last = "",
    connected = false;
  const panel = $("contacts");
  function sector(p) {
    if (p.available) return nameOf(p.target);
    return (
      {
        ascent: "Launching",
        count: "Countdown",
        station: "ISS interior",
        dock: "Docking",
        warp: "In transit",
        docked: "Docked",
        battle: "Fleet battle",
      }[p.target] || "Busy"
    );
  }
  function paint() {
    const list = roster.filter((p) => p.available);
    let alert = roster.find(
      (p) => p.challenge && p.available && p.target === s.target,
    );
    $("radar").classList.toggle("hot", !!alert);
    $("nContacts").textContent = alert
      ? "Invite"
      : connected
        ? String(list.length)
        : "–";
    if (alert && last !== alert.tag && s.phase === "space") {
      toast(call(alert.tag) + " wants to duel · Open Radar");
      selected = alert.tag;
    }
    last = alert?.tag || "";
    if (panel.hidden) return;
    if (!roster.some((r) => r.tag === selected))
      selected = alert?.tag || list[0]?.tag || roster[0]?.tag;
    const peer = roster.find((r) => r.tag === selected);
    $("pilot").textContent = call(self);
    $("rank").textContent = "LV " + level(xp) + "  •  " + xp + " XP";
    $("rankbar").style.width = (xp % 100) + "%";
    $("radarStatus").textContent = connected
      ? list.length + " available"
      : "Offline";
    $("ships")
      .querySelectorAll("button")
      .forEach((el, i) => el.setAttribute("aria-pressed", i === s.id));
    $("dots").innerHTML = roster
      .map((p) => {
        const sectors = [
          "earth",
          "iss",
          "starlink",
          "relay",
          "moon",
          "roadster",
          "mars",
          "deep",
          "citadel",
          "saturn",
          "jupiter",
          "uranus",
          "neptune",
          "venus",
          "mercury",
        ];
        const index = sectors.indexOf(p.target);
        const angle =
          ((index < 0 ? 15 : index) * Math.PI) / 8 +
          parseInt(p.tag.slice(0, 2), 16) * 0.001;
        const r = p.target === s.target ? 20 : 38;
        const here =
          s.world ||
          sectors.indexOf(s.target) >= 9 ||
          ["earth", "moon", "mars"].includes(s.target)
            ? s.relative
            : s.offset;
        const x =
          p.target === s.target
            ? 50 +
              Math.sign(p.tag.localeCompare(self)) * 13 +
              Math.tanh((p.x * 0.1 - here.x) * 0.09) * 15
            : 50 + Math.cos(angle) * r;
        const y =
          p.target === s.target
            ? 43 + Math.tanh((p.z * 0.1 - here.z) * 0.06) * 27
            : 50 + Math.sin(angle) * r;
        return (
          '<button data-peer="' +
          p.tag +
          '" class="' +
          (p.available ? "" : "busy ") +
          (p.tag === selected ? "locked" : "") +
          '" title="' +
          call(p.tag) +
          '" style="left:' +
          x +
          "%;top:" +
          y +
          '%"></button>'
        );
      })
      .join("");
    const scroll = $("contactList").scrollTop;
    $("contactList").innerHTML =
      roster
        .map(
          (p) =>
            '<button data-peer="' +
            p.tag +
            '" aria-pressed="' +
            (p.tag === selected) +
            '"><strong>' +
            call(p.tag) +
            (p.challenge ? " • Invite" : "") +
            "</strong><span>" +
            esc(sector(p)) +
            "</span></button>",
        )
        .join("") ||
      "<p>" +
        (connected
          ? "No other pilots yet. Share this flight with a friend."
          : "Connect to flight services to find pilots.") +
        "</p>";
    $("contactList").scrollTop = scroll;
    const actions = $("contactActions");
    $("targetInfo").textContent = peer
      ? call(peer.tag) + " · " + names[peer.ship] + " · LV " + level(peer.xp)
      : "";
    const button = (name, action) =>
      '<button data-command="' + action + '">' + name + "</button>";
    actions.innerHTML = !peer
      ? button("Copy flight link", "share")
      : !peer.available
        ? "<small>Waiting for free flight</small>"
        : peer.target !== s.target
          ? button("Rendezvous", "join")
          : peer.challenge
            ? button("Accept duel", "accept") + button("Decline", "decline")
            : button("Approach", "approach") +
              (sent
                ? "<small>Invite sent</small>"
                : button("Challenge", "invite"));
  }
  function hide() {
    panel.hidden = true;
    $("radar").setAttribute("aria-expanded", false);
  }
  function toggle() {
    if (!panel.hidden) {
      hide();
      return;
    }
    if (s.phase !== "space") return;
    panel.hidden = false;
    $("radar").setAttribute("aria-expanded", true);
    paint();
    send();
  }
  $("radar").onclick = toggle;
  $("dismiss").onclick = hide;
  $("ships").innerHTML = names
    .map((name, i) => '<button data-ship="' + i + '">' + name + "</button>")
    .join("");
  panel.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.peer) {
      selected = b.dataset.peer;
      paint();
      return;
    }
    if (b.dataset.ship != null) {
      changeShip(+b.dataset.ship);
      paint();
      return;
    }
    const cmd = b.dataset.command;
    if (cmd === "share") {
      try {
        await navigator.clipboard.writeText(
          location.origin + location.pathname + "?join=" + s.target,
        );
        toast("Flight link copied");
      } catch {
        toast("Copy the site address to invite a friend");
      }
      return;
    }
    const peer = roster.find((p) => p.tag === selected);
    if (!peer || !cmd) return;
    if (cmd === "join" || cmd === "approach") {
      flight(peer);
      hide();
      return;
    }
    b.disabled = true;
    const ok = await send({ cmd, with: peer.tag });
    if (!ok) toast("Unable to reach pilot");
    paint();
  };
  return {
    toggle,
    hide,
    offline() {
      connected = false;
      roster = [];
      paint();
    },
    update(data) {
      connected = true;
      roster = data.radar || [];
      xp = data.xp || 0;
      self = data.tag;
      sent = data.sent;
      if (data.arena?.result === "live") {
        if (s.phase === "space") begin(data.arena, data.clock);
      }
      paint();
    },
  };
}
