import { receiver } from "./relay.js";
import * as T from "three";
import { sound } from "./audio.js";

// Each route is a sequence of fully playable stops. Only local exploration
// credits are involved. A client cannot award itself competitive XP.
const stories = {
  dust: [
    "The lost convoy",
    "Read the convoy recorder",
    "Calibrate the ridge antenna",
    "Recover the water cells",
    "Relay the distress call",
    "Bring the crew to Sundial",
  ],
  metro: [
    "Blackout",
    "Get the grid key",
    "Restore the ferry uplink",
    "Start the district generator",
    "Boost the emergency signal",
    "Deliver power to the port",
  ],
  tide: [
    "Last transmission",
    "Collect the dive log",
    "Reboot the nursery relay",
    "Retrieve the pressure core",
    "Triangulate the signal",
    "Evacuate the diving team",
  ],
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function expedition(root, planet, places, { read, save, notify }) {
  const names = stories[planet],
    key = "route." + planet;
  const ledger = read(key, {}) || {};
  const state = {
    kind: null,
    step: 0,
    credits: 0,
    cleared: false,
    upgrade: false,
    ...ledger,
  };
  const device = new T.Group();
  const light = new T.MeshBasicMaterial({ color: 0x68fff4, toneMapped: false }),
    metal = new T.MeshStandardMaterial({
      color: 0x1e3549,
      metalness: 0.55,
      roughness: 0.43,
    }),
    gold = new T.MeshStandardMaterial({ color: 0xff9a32, roughness: 0.42 });
  function add(geo, mat, y) {
    const m = new T.Mesh(geo, mat);
    device.add(m);
    m.position.y = y;
    return m;
  }
  add(new T.CylinderGeometry(0.52, 0.63, 0.24, 10), metal, 0.12);
  add(new T.CylinderGeometry(0.23, 0.41, 1.1, 8), gold, 0.74);
  add(new T.CylinderGeometry(0.35, 0.34, 0.28, 10), metal, 1.22);
  add(new T.CylinderGeometry(0.27, 0.29, 0.12, 10), light, 1.38);
  const glyph = add(new T.OctahedronGeometry(0.23), light, 1.95);
  const ring = add(new T.TorusGeometry(0.96, 0.025, 5, 40), light, 0.05);
  ring.rotation.x = Math.PI / 2;
  root.add(device);
  device.visible = false;
  let progress = 0,
    nearest = places[0],
    radio,
    ready = false,
    echo = 0,
    previous = 0;
  function station() {
    radio =
      state.kind === "rescue" && [0, 2].includes(state.step)
        ? receiver(planet, state.step + 1)
        : null;
    ready = false;
  }
  station();

  const cargo = [0, 3, 2, 4, 1],
    story = [0, 1, 2, 3, 4];
  const active = () => state.kind && (state.kind === "cargo" ? cargo : story);
  const stop = () => places[active()?.[state.step]];
  const mode = () =>
    state.kind === "cargo"
      ? "land"
      : ["foot", "scan", "foot", "scan", "land"][state.step];
  const label = () => (state.kind === "cargo" ? "Supply run" : names[0]);
  const description = () =>
    state.kind === "cargo"
      ? [
          "Pick up supplies",
          "Deliver the filters",
          "Load medical kits",
          "Drop off the kits",
          "Return the transport",
        ][state.step]
      : names[state.step + 1];
  function start(kind) {
    state.kind = kind;
    state.step = 0;
    progress = 0;
    station();
    echo = 0;
    if (kind) nearest = stop();
    save(key, state);
    notify(kind ? label() : "Contract cancelled");
  }
  function advance() {
    progress = 0;
    if (radio) {
      echo = 6;
      previous = state.step + 1;
    }
    state.step++;
    if (state.step >= 5) {
      const reward = state.kind === "cargo" ? 350 : 500;
      if (state.kind === "rescue") state.cleared = true;
      state.credits += reward;
      notify(label() + " complete · +" + reward + " CR", 5);
      state.step = 0;
      state.kind = null;
    } else {
      state.credits += 50;
      notify("Checkpoint saved · +50 CR", 2.4);
    }
    station();
    sound("ring");
    save(key, state);
  }
  function update(p, dt, t, peers) {
    const origin = p.walker || p;
    const port = stop() || nearest,
      current = state.kind ? mode() : null;
    const close = dist(origin, port) < 15;
    device.visible = current === "foot";
    if (device.visible) {
      device.position.set(port.x + 7, port.y, port.z - 4);
      glyph.position.y = 1.86 + Math.cos(t * 2) * 0.08;
      glyph.rotation.y = t * 1.8;
    }
    const task = current === "foot" && p.walker;
    let target = task ? { ...device.position, name: "Field terminal" } : port;
    let tip = "",
      action = "",
      active = false;
    ready = false;
    const together = peers.some(
      (q) => q.activeJob === state.kind && dist(q.walker || q, port) < 28,
    );
    if (current === "foot") {
      ready = !!task && dist(origin, target) < 3.15;
      tip = ready
        ? "Connect the signal"
        : task
          ? "Walk to the terminal"
          : p.landed && close
            ? "Exit the vehicle"
            : "Land at " + port.name;
    } else if (current === "scan") {
      const distance = dist(origin, target);
      active = distance < 30 && Math.abs(origin.speed) < 6;
      tip = "Hold within 30 m · Below 6 m/s";
    } else if (current === "land") {
      active = close && p.landed;
      tip = "Land at " + port.name;
    }
    if (active) {
      progress +=
        (dt * (together ? 1.65 : 1)) /
        (current === "foot" ? 2.4 : current === "scan" ? 6 : 1.55);
      action =
        (together ? "Team link " : "Linking ") +
        Math.min(100, Math.floor(progress * 100)) +
        "%";
      if (progress >= 1) advance();
    } else progress = Math.max(0, progress - dt * 0.42);
    echo -= dt;
    p.channel = ready ? state.step + 1 : echo > 0 ? previous : 0;
    p.signal = ready
      ? radio.status().bits
      : echo > 0
        ? previous === 1
          ? 7
          : 31
        : 0;
    p.activeJob = state.kind;
    return {
      target,
      terminal: ready,
      tip: action || tip,
      title: state.kind ? description() : "",
      job: state.kind,
      stage: state.step + 1,
      credits: state.credits,
      cleared: state.cleared,
      upgrade: state.upgrade,
    };
  }
  return {
    update,
    start,
    receiver: () => radio,
    complete() {
      if (ready && radio?.status().complete) advance();
    },
    name: names[0],
    state,
    track(port) {
      nearest = port;
    },
    upgrade() {
      if (state.upgrade || state.credits < 150) return false;
      state.credits -= 150;
      state.upgrade = true;
      save(key, state);
      return true;
    },
    dispose() {
      device.traverse((o) => o.geometry?.dispose());
      for (const m of [metal, gold, light]) m.dispose();
      device.removeFromParent();
    },
  };
}
