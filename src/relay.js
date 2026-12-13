import { sound } from "./audio.js";

// Every station has its own frequency. Individual tuned channels can be
// relayed by nearby pilots. A missed packet never undoes a completed channel.
export function receiver(planet, stage) {
  const count = stage === 1 ? 3 : 5;
  const code = { dust: 2, tide: 4, metro: 1 }[planet] + stage;
  const target = Array.from(
    { length: count },
    (_, i) => (code * 3 + i * 5 + Math.floor(i * i * 0.8)) % 8,
  );
  const angles = target.map((x, i) => (x + ((3 * code + i * 7) % 7) + 1) % 8);
  let bits = 0;
  const full = (1 << count) - 1;
  function turn(i) {
    if (bits & (1 << i)) return;
    angles[i] = (angles[i] + 1) % 8;
    if (angles[i] === target[i]) bits |= 1 << i;
  }
  function receive(other) {
    bits |= full & other;
  }
  function status() {
    return { bits, complete: bits === full, count, angles, target };
  }
  return { turn, receive, status };
}

export function relayScreen({ modal, close, contacts, run }) {
  let device,
    channel,
    team = false;
  const $ = (id) => document.getElementById(id);
  function refresh() {
    if (!$("tuner") || !$("modal").open || !device) return;
    for (const q of contacts().slice(1)) {
      const a = contacts()[0].walker,
        b = q.walker;
      if (
        !a ||
        !b ||
        q.channel !== channel ||
        !q.signal ||
        Math.hypot(a.x - b.x, a.z - b.z) > 15
      )
        continue;
      const before = device.status().bits;
      device.receive(q.signal);
      if (before !== device.status().bits) team = true;
    }
    const { count, angles, target, bits, complete } = device.status();
    contacts()[0].signal = bits;
    contacts()[0].channel = channel;
    $("tuner")
      .querySelectorAll("button")
      .forEach((el, i) => {
        const set = !!(bits & (1 << i)),
          pointer = set ? target[i] : angles[i];
        el.classList.toggle("tuned", set);
        el.style.setProperty("--angle", pointer * 45 + "deg");
        el.style.setProperty("--target", target[i] * 45 + "deg");
        el.setAttribute(
          "aria-label",
          "Channel " +
            (i + 1) +
            (set
              ? " connected"
              : ", " + ((target[i] + 8 - pointer) % 8) + " steps clockwise"),
        );
        el.disabled = set;
      });
    const done = bits.toString(2).split("1").length - 1;
    const msg =
      (team ? "Team link · " : "") +
      done +
      " of " +
      count +
      " channels connected";
    if ($("tunerStatus").textContent !== msg)
      $("tunerStatus").textContent = msg;
    $("transmit").disabled = !complete;
  }
  function open(circuit) {
    const routes = run().routes;
    if (!circuit.terminal || !routes.receiver()) return;
    channel = circuit.stage;
    device = routes.receiver();
    team = false;
    const { count } = device.status();
    modal(
      "Field terminal",
      `<div class="passport"><div class="fieldTitle">${circuit.title}</div>
    <p>Tap each dial until its needle meets the orange mark. Pilots at this terminal can tune different channels together.</p>
    <div id="tuner">${Array.from({ length: count }, (_, i) => "<button><i></i><b></b><span>0" + (i + 1) + "</span></button>").join("")}</div>
    <p id="tunerStatus"></p><button class="primary" id="transmit" disabled>Transmit</button></div>`,
    );
    $("tuner")
      .querySelectorAll("button")
      .forEach(
        (el, i) =>
          (el.onclick = () => {
            device.turn(i);
            sound(device.status().bits & (1 << i) ? "ring" : "walk");
            refresh();
          }),
      );
    $("transmit").onclick = () => {
      if (device.status().complete) {
        routes.complete();
        close();
      }
    };
    refresh();
  }
  return { open, refresh };
}
