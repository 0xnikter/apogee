import { apiURL, credentials, useRemote } from "./network.js";

const endpoint = apiURL("roam");
const stale = 4500;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, n) => Math.max(-n, Math.min(n, v));
const finite = (p) => [p?.x, p?.y, p?.z].every(Number.isFinite);
const point = (p) => ({
  x: p.x,
  y: p.y,
  z: p.z,
  yaw: p.yaw || 0,
  speed: p.speed || 0,
});

function pack(p, options) {
  const landed = !!p.landed;
  const state = {
    ...point(p),
    pitch: p.pitch || 0,
    bank: p.bank || 0,
    landed,
    boosting: !!p.boosting,
    ship: p.ship ?? options.ship,
    skin: options.skin,
    color: p.color || options.color,
    name: options.name,
    activeJob: p.activeJob || null,
    channel: p.channel || 0,
    signal: p.signal || 0,
    racing: !!p.racing,
    ping: p.ping || null,
  };
  if (landed && finite(p.walker)) state.walker = point(p.walker);
  return state;
}

// Preserve heading through ±pi. First advance the rendered pose by the
// current frame, then gently reconcile it against the latest predicted pose.
function smooth(previous, target, dt) {
  if (
    !previous ||
    Math.hypot(
      previous.x - target.x,
      previous.y - target.y,
      previous.z - target.z,
    ) > 90
  )
    return target;
  const blend = 1 - Math.exp(-dt * 13);
  const result = { ...target };
  for (const k of ["x", "y", "z"])
    result[k] = previous[k] + (target[k] - previous[k]) * blend;
  for (const k of ["yaw", "bank", "pitch"])
    if (k in target) {
      result[k] = wrap(previous[k] + wrap(target[k] - previous[k]) * blend);
    }
  return result;
}

function project(p, t, yawRate = 0, pitchRate = 0) {
  if (!p || p.landed || !t || !p.speed) return p;
  const arc = Math.min(t, 0.31);
  const yaw = p.yaw + yawRate * arc * 0.5,
    pitch = p.pitch + pitchRate * arc * 0.5;
  const path = p.speed * t;
  return {
    ...p,
    yaw: wrap(p.yaw + yawRate * arc),
    pitch: clamp(p.pitch + pitchRate * arc, Math.PI * 0.5),
    x: p.x + path * Math.sin(yaw) * Math.cos(pitch),
    y: p.y + path * Math.sin(pitch),
    z: p.z - path * Math.cos(yaw) * Math.cos(pitch),
  };
}

function render(track, now, dt) {
  const { sample, prior } = track;
  const age = Math.max(0, (now - track.at) * 0.001);
  const lead = Math.min(0.48, age);
  const elapsed = prior ? (sample.t - prior.t) * 0.001 : 0;
  const rate = elapsed > 0.09 && elapsed < 0.85 ? 1 / elapsed : 0;
  const yawRate = rate ? clamp(wrap(sample.yaw - prior.yaw) * rate, 2.1) : 0;
  const pitchRate = rate
    ? clamp(wrap(sample.pitch - prior.pitch) * rate, 1.9)
    : 0;
  const expected = project(sample, lead, yawRate, pitchRate);
  const old = track.pose;
  const pose =
    old && old.landed === sample.landed
      ? smooth(project(old, age < 0.48 ? dt : 0), expected, dt)
      : { ...expected };
  if (sample.walker) {
    // Pilots can strafe while walking. Derive their velocity from actual
    // motion instead of assuming they walk along the ship's heading.
    const target = { ...sample.walker };
    if (prior?.walker && rate && target.speed > 0) {
      for (const k of ["x", "y", "z"]) {
        const velocity = clamp(
          (target[k] - prior.walker[k]) * rate,
          target.speed,
        );
        target[k] += velocity * Math.min(0.23, age);
      }
    }
    pose.walker = smooth(old?.walker, target, dt);
  }
  track.pose = pose;
  const { t, ...player } = pose;
  return player;
}

export function createRoam(planet, options = {}) {
  const flight = Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  const header = { ...credentials(), planet, flight };
  const peers = new Map(),
    enabled = useRemote();
  let stopped = false,
    seq = 0,
    current = null,
    recent = 0,
    controller = null,
    timer,
    quiet = 0;
  let connection = enabled ? "connecting" : "offline";
  function accept(packet, received, delay) {
    if (!Array.isArray(packet?.peers) || !Number.isFinite(packet.clock))
      throw Error("Invalid world packet");
    const seen = new Set();
    for (const sample of packet.peers) {
      if (!sample.id || !finite(sample) || !Number.isFinite(sample.t)) continue;
      const lag =
        Math.max(0, packet.clock - sample.t) + Math.min(250, delay * 0.5);
      if (lag >= stale) continue;
      seen.add(sample.id);
      const old = peers.get(sample.id);
      if (old && old.sample.t >= sample.t) continue;
      peers.set(sample.id, {
        sample,
        prior: old?.sample,
        at: received - lag,
        pose: old?.pose,
      });
    }
    for (const id of peers.keys()) if (!seen.has(id)) peers.delete(id);
  }
  async function publish() {
    if (stopped || !current || !enabled) return;
    if (document.hidden) {
      timer = setTimeout(publish, 500);
      return;
    }
    const start = performance.now(),
      paused = start - recent > 640;
    controller = new AbortController();
    const timeout = setTimeout(() => controller?.abort(), 3800);
    try {
      const body = { ...header, ...current, seq: ++seq };
      // A visible menu can pause local physics. Continue advertising the
      // stationary ship so other pilots can find it while choosing a route.
      if (paused) {
        body.speed = 0;
        body.boosting = false;
        if (body.walker) body.walker = { ...body.walker, speed: 0 };
      }
      const response = await fetch(endpoint, {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) throw Error("World unavailable");
      const packet = await response.json();
      if (stopped) return;
      const now = performance.now();
      accept(packet, now, now - start);
      connection = "connected";
      quiet =
        peers.size || body.boosting || body.ping ? 0 : Math.min(15, quiet + 1);
    } catch {
      connection = "offline";
    } finally {
      clearTimeout(timeout);
      controller = null;
      if (!stopped) {
        const interval =
          connection === "connected"
            ? (quiet >= 5 ? 920 : 290) + Math.random() * 32
            : 1200;
        timer = setTimeout(
          publish,
          Math.max(25, interval - (performance.now() - start)),
        );
      }
    }
  }
  function update(p, dt) {
    if (stopped || !enabled) return [];
    const now = performance.now();
    if (finite(p)) {
      const first = !current;
      current = pack(p, options);
      recent = now;
      if (first) void publish();
    }
    const players = [];
    const frame = Number.isFinite(dt) ? Math.min(0.2, Math.max(0, dt)) : 1 / 60;
    for (const [id, track] of peers) {
      if (now - track.at >= stale) peers.delete(id);
      else players.push(render(track, now, frame));
    }
    return players;
  }
  function leave() {
    if (stopped) return;
    stopped = true;
    connection = "offline";
    clearTimeout(timer);
    controller?.abort();
    peers.clear();
    if (!seq) return;
    const body = JSON.stringify({ ...header, seq: ++seq, leave: true });
    try {
      if (navigator.sendBeacon?.(endpoint, body)) return;
    } catch {}
    fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      body,
    }).catch(() => {});
  }
  return { update, leave, status: () => connection };
}
