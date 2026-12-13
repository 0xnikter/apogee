import { ceiling, harborRay } from "./harbor.js";
import { rotate, ease } from "./handling.js";
// Fixed-step flight simulation shared by public rooms and local bot practice.
// Coordinates use Three.js Y-up. Positive yaw turns towards +X from -Z.
export const RADIUS = 220,
  CORE = 30,
  HULL = 3.5,
  RANGE = 125,
  GOAL = 10;
export const ROUND_MS = 180000,
  STEP_MS = 25,
  MAX_PILOTS = 8,
  ABSENT_MS = 14000;
const ROUND_BREAK = 6500,
  RESPAWN_MS = 2400,
  PROTECTION_MS = 2000,
  RAM_GRACE_MS = 400;
const TAU = Math.PI * 2;
const stocks = [
  { speed: 35, turn: 2.05, shield: 100 },
  { speed: 42, turn: 2.35, shield: 80 },
  { speed: 29, turn: 1.75, shield: 135 },
];
const tunes = {
  balanced: [0, 0, 0],
  speed: [5, 0, -10],
  turn: [-3, 0.35, 0],
  shield: [-4, 0, 20],
};
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const decimal = (x) => Math.round(x * 100) / 100;
const fixedAngle = (x) => Math.round(x * 10000) / 10000;

export function stats(ship = 0, tune = "balanced") {
  const base = stocks[ship] || stocks[0];
  const [speed, turn, shield] = Object.hasOwn(tunes, tune)
    ? tunes[tune]
    : tunes.balanced;
  return {
    speed: base.speed + speed,
    turn: decimal(base.turn + turn),
    shield: base.shield + shield,
  };
}

// A skin shares a flight class with a stock craft. Never let a client
// combine the visual profile of one ship with the stats of another.
export const classes = Object.freeze([0, 1, 2, 0, 2, 1, 1]);
export function fitted(body) {
  return [3, 4, 5, 6].includes(body.skin) && classes[body.skin] === body.ship
    ? { skin: body.skin }
    : {};
}
export function configOf(body = {}) {
  const safe =
    typeof body.name === "string" ? body.name.trim().replace(/ +/g, " ") : "";
  return {
    name: /^[\p{L}\p{N}_ -]{1,16}$/u.test(safe) ? safe : "",
    color:
      typeof body.color === "string" && /^#[a-fA-F0-9]{6}$/.test(body.color)
        ? body.color
        : "#ff682f",
    ship: [0, 1, 2].includes(body.ship) ? body.ship : 0,
    ...fitted(body),
    tune:
      typeof body.tune === "string" && Object.hasOwn(tunes, body.tune)
        ? body.tune
        : "balanced",
  };
}

const finite = (v, f = 0) => (Number.isFinite(v) ? v : f);
export function controlOf(input) {
  return {
    yaw: clamp(finite(input?.yaw), -1, 1),
    pitch: clamp(finite(input?.pitch), -1, 1),
    throttle: clamp(finite(input?.throttle, 0.57), 0, 1),
    boost: input?.boost === true,
    fire: input?.fire === true,
  };
}

export function direction(p) {
  const cos = Math.cos(p.pitch);
  return {
    x: Math.sin(p.yaw) * cos,
    y: Math.sin(p.pitch),
    z: -Math.cos(p.yaw) * cos,
  };
}

function fly(p, control, dt) {
  const spec = stats(p.ship, p.tune);
  const boosting =
    control.boost && (p.boosting ? p.energy > 0 : p.energy >= 22);
  p.boosting = boosting;
  p.energy = clamp(p.energy + dt * (boosting ? -32 : 14), 0, 100);
  let turn = spec.turn * (boosting ? 0.66 : 0.78);
  const port = p.sector === "metro";
  const r0 = Math.hypot(p.x, port ? 0 : p.y, p.z);
  const f0 = direction(p);
  const outward =
    (f0.x * p.x + (port ? 0 : f0.y * p.y) + f0.z * p.z) / Math.max(r0, 1);
  // A soft turn-back zone replaces a single-frame 180-degree bounce.
  const recovery =
    clamp((r0 - RADIUS + 42) / 31, 0, 1) * clamp((outward + 0.41) * 3, 0, 1);
  let inward = wrap(Math.atan2(-p.x, p.z) - p.yaw);
  // Commit to one side during the outward part of a turn. In the canal
  // a shallow bank at the rim should never flip a pilot's left/right input.
  if (port && Math.abs(inward) > 2.72)
    inward =
      Math.abs(inward) *
      Math.sign(
        Math.abs(control.yaw) > 0.2 ? control.yaw : p.yawRate || inward,
      );
  const pitchIn = Math.atan2(-p.y, Math.hypot(p.x, p.z)) - p.pitch;
  const yawCmd =
    control.yaw * (1 - recovery) + recovery * clamp(inward * 1.65, -1, 1);
  let pitchCmd =
    control.pitch * (1 - recovery) + recovery * clamp(pitchIn * 1.4, -1, 1);
  if (port) {
    // The boundary is cylindrical. Altitude does not pull the pilot into
    // the water during horizontal flight or a turn back from the perimeter.
    const overhead =
      clamp((p.y - ceiling + 35) / 23, 0, 1) * clamp(p.pitch * 4, 0, 1);
    const level =
      control.pitch === 0 && p.pitch < 0 && p.y < 35
        ? Math.min(-p.pitch * 0.7, 0.35)
        : control.pitch;
    pitchCmd = level * (1 - overhead) - overhead;
  }
  rotate(p, dt, yawCmd * turn, pitchCmd * turn * 0.83, 1.35);
  const desired =
    spec.speed *
    (boosting
      ? 1.57
      : 0.13 +
        0.87 * control.throttle * (port ? 0.72 + 0.28 * control.throttle : 1)) *
    (1 - 0.68 * recovery);
  p.speed = ease(p.speed, desired, dt, 0.35);
  const f = direction(p);
  const travel = p.speed * dt;
  const stride = port ? harborRay(p, f, travel + 1e-7, HULL) : travel;
  const step = Math.min(stride, travel);
  p.x += f.x * step;
  p.y += f.y * step;
  p.z += f.z * step;
  if (port) {
    if (stride <= travel) return p.y <= HULL + 1e-6 ? "water" : "tower";
    if (p.y > ceiling - HULL) p.y = ceiling - HULL;
  }
  const r = Math.hypot(p.x, port ? 0 : p.y, p.z);
  if (r > RADIUS - HULL) {
    const scale = (RADIUS - HULL) / r;
    p.x *= scale;
    if (!port) p.y *= scale;
    p.z *= scale;
  }
}

// dt is in seconds. Only the server resolves damage, scoring and respawns.
export function predict(p, control, dt) {
  if (!p || p.respawn) return p;
  let remaining = clamp(finite(dt), 0, 1);
  const input = controlOf(control);
  while (remaining > 0) {
    const step = Math.min(STEP_MS * 0.001, remaining);
    if (fly(p, input, step)) break;
    remaining -= step;
  }
  return p;
}

function emit(g, type, source, target, position, end, reason) {
  const event = {
    id: ++g.sequence,
    t: g.clock,
    type,
    source: source?.id || null,
    target: target?.id || null,
    x: decimal(position.x),
    y: decimal(position.y),
    z: decimal(position.z),
    ex: decimal(end.x),
    ey: decimal(end.y),
    ez: decimal(end.z),
    reason,
  };
  g.events.push(event);
}

// Meet another human on the opening pass. The small vertical separation
// leaves enough room to cross without a forced head-on collision. If their
// path is blocked by the fortress or crowded, use a clear spawn ring instead.
function approach(other, replacing) {
  const people = other.filter((q) => !q.bot);
  if (people.length % 2 !== 1) return null;
  const lead = people.at(-1);
  for (const delta of [0, 0.17, -0.17, 0.32, -0.32]) {
    const f = direction({ yaw: lead.yaw + delta, pitch: lead.pitch });
    const range = 154;
    const rise = lead.y > 0 ? -9 : 9;
    const pos = {
      x: lead.x + range * f.x,
      y: lead.y + range * f.y + rise,
      z: lead.z + range * f.z,
      yaw: wrap(lead.yaw + delta + Math.PI),
      pitch: -lead.pitch,
    };
    if (Math.hypot(pos.x, pos.y, pos.z) > RADIUS - 24) continue;
    if (centerCrossing(pos, direction(pos), 179, CORE + HULL + 7) < 179)
      continue;
    const nearby = other.filter(
      (q) => Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z) < 44,
    );
    if (nearby.length && !(replacing && nearby.length === 1 && nearby[0].bot))
      continue;
    return pos;
  }
  return null;
}

// Shared clear runways along the two intersecting shipping lanes. The
// opposing first pair passes with lateral clearance even at equal altitude.
const berths = [
  [-4, 29, 152, 0],
  [7, 32, 12, Math.PI],
  [-158, 46, 8, Math.PI / 2],
  [164, 60, -8, -Math.PI / 2],
  [17, 34, -164, Math.PI],
  [-18, 75, -82, Math.PI],
  [19, 86, 111, 0],
  [-86, 94, -8, Math.PI / 2],
  [-19, 27, -131, Math.PI],
  [19, 48, 149, 0],
  [169, 26, 9, -Math.PI / 2],
  [-159, 23, -8, Math.PI / 2],
  [-21, 48, 57, 0],
  [21, 75, -20, Math.PI],
  [87, 37, 8, -Math.PI / 2],
  [-89, 29, -5, Math.PI / 2],
];

function portSpawn(g, p, other, first) {
  const opening = first && g.clock - g.ends + ROUND_MS < 2100;
  const humans = other.filter((q) => !q.bot).length;
  const preferred = opening
    ? !humans && !p.bot
      ? 0
      : humans === 1 && (!p.bot || p.id === "bot0")
        ? 1
        : -1
    : -1;
  let choice,
    best = -Infinity;
  for (let i = 0; i < berths.length; i++) {
    const [x, y, z, yaw] = berths[i];
    let gap = 200;
    for (const q of other) {
      if (
        i === preferred &&
        !p.bot &&
        q.bot &&
        q.id === "bot0" &&
        !g.players.includes(p)
      )
        continue;
      gap = Math.min(gap, Math.hypot(q.x - x, q.y - y, q.z - z));
    }
    const score =
      Math.min(gap, 132) +
      Math.cos(i * 13.7 + g.sequence + g.seed * 5) * 4 -
      0.18 * y;
    if (i === preferred && gap > 36) return { x, y, z, yaw, pitch: 0 };
    if (score > best) {
      best = score;
      choice = { x, y, z, yaw, pitch: 0 };
    }
  }
  return choice;
}

function orbitalSpawn(g, p, other, first) {
  // Sample a ring of clear positions, keeping new pilots away from traffic.
  let best = -1,
    position;
  for (let i = 0; i < 16; i++) {
    const angle = (g.seed + g.sequence * 0.381966) * TAU + (i * TAU) / 16;
    const r = 93 + (i % 3) * 17;
    const x = Math.sin(angle) * r,
      z = Math.cos(angle) * r;
    const y = first
      ? 10 * Math.sin(angle * 2)
      : 31 * Math.sin(angle * 2 + g.clock * 0.001);
    const nearest = Math.min(
      148,
      ...other.map((q) => Math.hypot(x - q.x, y - q.y, z - q.z)),
    );
    if (nearest > best) {
      best = nearest;
      position = { x, y, z, angle };
    }
  }
  const { x, y, z, angle } = position;
  return {
    x,
    y,
    z,
    yaw: wrap(-angle + 0.575),
    pitch: -Math.atan2(y, 146),
    ...(first && !p.bot ? approach(other, !g.players.includes(p)) : null),
  };
}

function spawn(g, p, first = false) {
  const other = g.players.filter((q) => q !== p && !q.respawn);
  const spec = stats(p.ship, p.tune);
  const location =
    g.sector === "metro"
      ? {
          sector: "metro",
          ...portSpawn(g, p, other, first),
          nextCommand: 0,
          veerUntil: 0,
          passUntil: 0,
        }
      : orbitalSpawn(g, p, other, first);
  Object.assign(p, {
    ...location,
    yawRate: 0,
    pitchRate: 0,
    speed: spec.speed * 0.5,
    shield: spec.shield,
    maxShield: spec.shield,
    energy: 100,
    boosting: false,
    respawn: 0,
    invuln: g.clock + PROTECTION_MS,
    cooldown: 0,
    queued: false,
    damaged: 0,
    focus: null,
    rethink: 0,
  });
  emit(g, "spawn", p, p, p, p, first ? "join" : "respawn");
}

function add(g, id, loadout, bot = false) {
  const p = {
    ...loadout,
    id,
    bot,
    kills: 0,
    deaths: 0,
    seen: g.clock,
    control: controlOf(),
  };
  spawn(g, p, true);
  g.players.push(p);
  return p;
}

const aiNames = ["Echo", "Vector", "Wisp", "Rift", "Nova"];
const aiPaint = ["#ff4666", "#f5962b", "#d298ff", "#aff078", "#59e2f5"];
function refill(g) {
  const humanCount = g.players.filter((p) => !p.bot).length;
  const keep = Math.max(0, (g.fieldSize || 5) - humanCount);
  let remaining = keep;
  g.players = g.players.filter((p) => {
    if (!p.bot) return true;
    if (remaining <= 0) return false;
    remaining--;
    return true;
  });
  for (let i = 0; remaining > 0 && i < aiNames.length; i++) {
    const id = "bot" + i;
    if (g.players.some((p) => p.id === id)) continue;
    add(
      g,
      id,
      {
        name: aiNames[i],
        ship: i % 3,
        skin: [3, 5, 4, null, 6][i],
        color: aiPaint[i],
        tune: "balanced",
      },
      true,
    );
    remaining--;
  }
}

export function sectorOf(value) {
  return ["orbit", "mars", "eclipse", "metro"].includes(value)
    ? value
    : "orbit";
}

export function createMatch(
  room,
  isPrivate,
  now = Date.now(),
  // The planet lies on -Z. Start with it just below the first pilot's nose.
  seed = 0.065 + Math.random() * 0.05,
  sector = "orbit",
) {
  return {
    room,
    private: isPrivate,
    sector: sectorOf(sector),
    clock: now,
    ends: now + ROUND_MS,
    round: 1,
    restart: 0,
    winner: null,
    sequence: 0,
    seed,
    players: [],
    events: [],
  };
}

export function addPlayer(g, id, options, now = g.clock) {
  const prior = g.players.find((p) => p.id === id);
  if (prior) {
    prior.seen = now;
    return prior;
  }
  if (g.players.filter((p) => !p.bot).length >= MAX_PILOTS) return null;
  const config = configOf(options);
  if (!config.name) config.name = "AX-" + id.slice(0, 5).toUpperCase();
  const p = add(g, id, config);
  // Replace the bot closest to the new arrival, preserving the clearest gap.
  const dist = (q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  const nearest = g.players
    .filter((q) => q.bot)
    .sort((a, b) => dist(a) - dist(b))[0];
  if (nearest) g.players.splice(g.players.indexOf(nearest), 1);
  p.seen = now;
  refill(g);
  return p;
}

export function removePlayer(g, id) {
  g.players = g.players.filter((p) => p.id !== id);
  if (g.players.some((p) => !p.bot)) refill(g);
  else g.players = [];
}

export function setControl(p, input, now) {
  const control = controlOf(input);
  if (control.fire && !p.control.fire && !p.respawn) p.queued = true;
  p.control = control;
  p.seen = now;
}

function centerCrossing(p, d, max, radius) {
  // First intersection of a forward direction with a sphere at the origin.
  const mid = -(p.x * d.x + p.y * d.y + p.z * d.z);
  const discriminant =
    mid * mid - p.x * p.x - p.y * p.y - p.z * p.z + radius * radius;
  if (mid <= 0 || discriminant <= 0) return max;
  return Math.min(max, Math.max(0, mid - Math.sqrt(discriminant)));
}

// Evaluate a short curved route before committing to a turn. Use the same
// acceleration, bank rates and rim correction as actual flight. Braking
// matters more than steering when a bot leaves boost close to a facade.
function portSteer(g, p, wanted) {
  const ticks = 10;
  const clearance = (candidate) => {
    const ghost = { ...p };
    for (let i = 0; i < ticks; i++) {
      if (fly(ghost, candidate, 0.15)) return i;
    }
    return ticks;
  };
  if (clearance(wanted) === ticks) return wanted;
  const sign = Math.sign(p.yawRate || wanted.yaw || 1);
  let best = -1,
    choice = wanted;
  for (const [yaw, pitch] of [
    [sign, 0.22],
    [-sign, 0.22],
    [0, 1],
    [sign, 1],
    [-sign, 1],
    [0, 0],
  ]) {
    const candidate = { yaw, pitch, boost: false, throttle: 0.13, fire: false };
    const safe = clearance(candidate);
    if (safe > best) {
      best = safe;
      choice = candidate;
      if (best === ticks) break;
    }
  }
  p.veerUntil = g.clock + 425;
  return choice;
}

function botControl(g, p) {
  const port = g.sector === "metro";
  if (port) {
    if (g.clock < p.nextCommand || g.clock < p.veerUntil) return p.control;
    p.nextCommand = g.clock + 125;
    if (p.id === "bot0" && g.clock - g.ends + ROUND_MS < 2900)
      return controlOf({ throttle: 0.52, fire: true });
  }
  const distance = Math.max(0.001, Math.hypot(p.x, port ? 0 : p.y, p.z));
  const f = direction(p);
  const inward = -(p.x * f.x + (port ? 0 : p.y * f.y) + p.z * f.z) / distance;
  const avoid =
    !port &&
    ((distance < 64 && inward > 0.1) ||
      centerCrossing(p, f, 52, CORE + HULL + 12) < 52);
  const retreat = distance > 178 && inward < 0.38;
  let target = g.players.find((q) => q.id === p.focus && !q.respawn);
  if (!target || p.rethink <= g.clock) {
    let best = Infinity;
    // Leave the opening pass to the two matched pilots before bots pile in.
    const duel =
      g.clock - g.ends + ROUND_MS < 5100 &&
      g.players.filter((q) => !q.bot).length === 2;
    for (const q of g.players) {
      if (q === p || q.respawn) continue;
      const x = q.x - p.x,
        y = q.y - p.y,
        z = q.z - p.z,
        l = Math.hypot(x, y, z);
      const facing = (x * f.x + y * f.y + z * f.z) / (l || 1);
      const score =
        l -
        38 * facing +
        (q.id === p.focus ? -18 : 0) +
        (q.invuln > g.clock ? 23 : 0) +
        (duel && !q.bot ? 150 : 0) +
        (port && l > 0 && harborRay(p, { x: x / l, y: y / l, z: z / l }, l) < l
          ? 105
          : 0);
      if (score < best) {
        best = score;
        target = q;
      }
    }
    p.focus = target?.id;
    p.rethink = g.clock + 1130 + Number(p.id.slice(3)) * 127;
  }
  const index = Number(p.id.slice(3)),
    clock = g.clock * 0.001,
    phase = clock + index * 2.7;
  let x = (target?.x ?? 0) - p.x,
    y = (target?.y ?? 0) - p.y,
    z = (target?.z ?? 0) - p.z;
  const l = Math.hypot(x, y, z);
  // Hold a world heading through a close pass. Re-evaluating a sideways
  // heading relative to the nose every frame made pairs orbit in place.
  if (port && l < 29 && !retreat && g.clock >= p.passUntil) {
    p.passUntil = g.clock + 1610;
    p.passYaw = p.yaw + Math.sign(f.z * x - f.x * z || 1) * 0.84;
    p.passHeight = clamp(p.y + (index % 2 ? 8 : -8), 16, 122);
  }
  const dodge = port ? g.clock < p.passUntil : l < 28;
  if (port && dodge && !retreat) {
    x = 39 * Math.sin(p.passYaw);
    z = -39 * Math.cos(p.passYaw);
    y = p.passHeight - p.y;
  } else if (avoid || retreat || dodge) {
    const radial = avoid ? 0.87 : retreat ? -0.76 : 0.05;
    const bank = p.x * f.z - p.z * f.x >= 0 ? 1 : -1;
    x = radial * p.x - bank * p.z * 0.83;
    z = radial * p.z + bank * p.x * 0.83;
    y =
      (port ? 40 - p.y : avoid ? p.y * 0.79 : -p.y * 0.53) +
      13 * Math.sin(phase);
  } else {
    y += 6 * Math.cos(phase * 1.52);
    x += 4 * Math.sin(phase * 1.34);
    z += 5 * Math.cos(phase * 0.9);
  }
  const yaw = wrap(Math.atan2(x, -z) - p.yaw),
    pitch = Math.atan2(y, Math.hypot(x, z)) - p.pitch;
  const wanted = {
    yaw: clamp(yaw * 1.68, -0.81, 0.81),
    pitch: clamp(pitch * 1.58, -0.8, 0.8),
    throttle:
      port && dodge && !retreat
        ? 0.84
        : avoid || dodge
          ? 0.08
          : retreat
            ? 0.35
            : l > 110
              ? 0.79
              : 0.39,
    boost:
      !avoid &&
      !retreat &&
      l > 161 &&
      Math.abs(yaw) < 0.22 &&
      Math.sin(phase) > 0.6,
    fire:
      !avoid &&
      !retreat &&
      l < 116 &&
      Math.abs(yaw) < 0.33 &&
      Math.abs(pitch) < 0.29 &&
      Math.sin(phase * 1.83) > -0.45,
  };
  return port ? portSteer(g, p, wanted) : wanted;
}

function boom(g, victim, killer, reason, awards) {
  if (victim.respawn) return;
  victim.deaths++;
  victim.shield = 0;
  victim.respawn = g.clock + RESPAWN_MS;
  victim.speed = 0;
  victim.boosting = false;
  if (killer) {
    killer.kills++;
    if (!killer.bot) {
      const xp = victim.bot ? 10 : 20;
      awards[killer.id] = (awards[killer.id] || 0) + xp;
    }
  }
  emit(g, "boom", killer, victim, victim, victim, reason);
}

function shoot(g, p, awards) {
  p.queued = false;
  const f = direction(p);
  const port = g.sector === "metro";
  const distance = port
    ? harborRay(p, f, RANGE)
    : centerCrossing(p, f, RANGE, CORE);
  let nearest = Infinity,
    target;
  for (const q of g.players) {
    if (q === p || q.respawn || q.invuln > g.clock) continue;
    const x = q.x - p.x,
      y = q.y - p.y,
      z = q.z - p.z,
      l = Math.hypot(x, y, z);
    if (l > RANGE || l === 0) continue;
    const aim = (x * f.x + y * f.y + z * f.z) / l;
    const cone = (p.bot ? 0.11 : 0.235) + Math.atan2(HULL, l);
    if (aim < Math.cos(cone)) continue;
    const ray = { x: x / l, y: y / l, z: z / l };
    if ((port ? harborRay(p, ray, l) : centerCrossing(p, ray, l, CORE)) < l)
      continue;
    const fit = (1 - aim) * 3300 + l * 0.42;
    if (fit < nearest) {
      nearest = fit;
      target = q;
    }
  }
  p.cooldown = g.clock + (p.bot ? 810 : 400);
  const end = target || {
    x: p.x + distance * f.x,
    y: p.y + distance * f.y,
    z: p.z + distance * f.z,
  };
  emit(
    g,
    "pulse",
    p,
    target,
    p,
    end,
    target
      ? "hit"
      : distance >= RANGE
        ? "miss"
        : !port
          ? "fortress"
          : end.y <= 1e-6
            ? "water"
            : "tower",
  );
  if (target) {
    target.shield = Math.max(
      0,
      target.shield - (p.bot ? 9 : target.bot ? 15 : 12),
    );
    target.damaged = g.clock;
    if (!target.shield) boom(g, target, p, "pulse", awards);
  }
}

export function ranking(a, b) {
  return b.kills - a.kills || a.deaths - b.deaths || a.id.localeCompare(b.id);
}
function endRound(g, awards) {
  const first = [...g.players].sort(ranking)[0];
  g.winner = first?.id ?? null;
  g.restart = g.clock + ROUND_BREAK;
  g.ends = g.clock;
  if (first && !first.bot && first.kills > 0)
    awards[first.id] = (awards[first.id] || 0) + 50;
}

// A tap that arrives between steps gets its pulse in the same response
// without waiting for a second HTTP poll. Cooldowns use the server clock.
export function receiveControl(g, p, input, now, awards) {
  setControl(p, input, now);
  if (g.restart || p.respawn || p.cooldown > g.clock || !p.control.fire) return;
  shoot(g, p, awards);
  if (p.kills >= GOAL) endRound(g, awards);
}

function tick(g, awards) {
  g.clock += STEP_MS;
  if (g.restart) {
    if (g.clock < g.restart) return;
    g.restart = 0;
    g.winner = null;
    g.ends = g.clock + ROUND_MS;
    g.round++;
    for (const p of g.players) {
      p.respawn = g.clock;
      p.kills = p.deaths = 0;
    }
    for (const p of g.players) spawn(g, p, true);
    return;
  }
  const dt = STEP_MS * 0.001;
  const prior = [];
  for (const p of g.players) {
    if (p.respawn && p.respawn <= g.clock) spawn(g, p);
    if (p.respawn) {
      prior.push(null);
      continue;
    }
    if (p.bot) p.control = botControl(g, p);
    else if (g.clock - p.seen > 670) p.control = controlOf({ throttle: 0 });
    prior.push({ x: p.x, y: p.y, z: p.z });
    const impact = fly(p, p.control, dt);
    if (impact) boom(g, p, null, impact, awards);
    else if (g.sector !== "metro" && Math.hypot(p.x, p.y, p.z) < CORE + HULL)
      boom(g, p, null, "fortress", awards);
    else if (g.clock - p.damaged > 4600)
      p.shield = Math.min(p.maxShield, p.shield + dt * 6);
  }
  // Pulse shields only soften the initial spawn overlap. A deliberate ram
  // still counts, including boosted passes inside the pulse protection window.
  // Sweep the entire path between samples to avoid tunneling at high speed.
  const protectedUntil = g.clock + PROTECTION_MS - RAM_GRACE_MS;
  for (let i = 0; i < g.players.length; i++) {
    const a = g.players[i],
      start = prior[i];
    if (!start || a.respawn || a.invuln > protectedUntil) continue;
    for (let j = i + 1; j < g.players.length; j++) {
      const b = g.players[j],
        prev = prior[j];
      if (!prev || b.respawn || b.invuln > protectedUntil) continue;
      const x = start.x - prev.x,
        y = start.y - prev.y,
        z = start.z - prev.z;
      const vx = a.x - b.x - x,
        vy = a.y - b.y - y,
        vz = a.z - b.z - z;
      const t = clamp(
        -(x * vx + y * vy + z * vz) / (vx * vx + vy * vy + vz * vz || 1),
        0,
        1,
      );
      if (Math.hypot(x + vx * t, y + vy * t, z + vz * t) < HULL * 2) {
        boom(g, a, b, "ram", awards);
        boom(g, b, a, "ram", awards);
        break;
      }
    }
  }
  for (const p of g.players) {
    if (!p.respawn && p.cooldown <= g.clock && (p.control.fire || p.queued))
      shoot(g, p, awards);
  }
  if (g.clock >= g.ends || g.players.some((p) => p.kills >= GOAL))
    endRound(g, awards);
}

export function advance(g, now) {
  const awards = {};
  if (!Number.isFinite(now) || now < g.clock) return awards;
  const humans = g.players.filter((p) => !p.bot && now - p.seen < ABSENT_MS);
  if (!humans.length) {
    g.players = [];
    return awards;
  }
  if (humans.length !== g.players.filter((p) => !p.bot).length) {
    g.players = g.players.filter((p) => p.bot || humans.includes(p));
    refill(g);
  }
  while (g.clock + STEP_MS <= now) tick(g, awards);
  g.events = g.events.filter((e) => e.t > g.clock - 1800).slice(-48);
  return awards;
}

export function snapshot(g, self, xp) {
  const players = g.players.map((p) => ({
    id: p.id,
    ...(p.sector === "metro" ? { sector: "metro" } : {}),
    name: p.name,
    ship: p.ship,
    ...fitted(p),
    color: p.color,
    tune: p.tune,
    bot: p.bot,
    registered: !!p.registered,
    x: decimal(p.x),
    y: decimal(p.y),
    z: decimal(p.z),
    yaw: fixedAngle(p.yaw),
    pitch: fixedAngle(p.pitch),
    yawRate: fixedAngle(p.yawRate || 0),
    pitchRate: fixedAngle(p.pitchRate || 0),
    speed: decimal(p.speed),
    shield: decimal(p.shield),
    maxShield: p.maxShield,
    energy: decimal(p.energy),
    boosting: p.boosting,
    kills: p.kills,
    deaths: p.deaths,
    respawn: p.respawn,
    invuln: p.invuln > g.clock ? p.invuln : 0,
  }));
  return {
    room: g.room,
    private: g.private,
    sector: g.sector,
    self,
    xp,
    clock: g.clock,
    round: g.round,
    ends: g.ends,
    winner: g.winner,
    restart: g.restart,
    players,
    events: g.events.map((e) => ({ ...e })),
  };
}

export function createPractice(config = {}, now = Date.now()) {
  const g = createMatch("SOLO", true, now, undefined, config.sector);
  const self = "local";
  const p = addPlayer(g, self, config);
  return (control = {}, at = Date.now()) => {
    const time = Math.max(g.clock, at);
    // Pause on hidden tabs without looping over minutes of stale inputs.
    if (time - g.clock > 1000) {
      const lag = time - g.clock - STEP_MS;
      g.clock += lag;
      g.ends += lag;
      if (g.restart) g.restart += lag;
      for (const actor of g.players)
        for (const key of [
          "respawn",
          "invuln",
          "damaged",
          "cooldown",
          "rethink",
          "nextCommand",
          "veerUntil",
          "passUntil",
        ])
          if (actor[key]) actor[key] += lag;
    }
    setControl(p, control, time);
    advance(g, time);
    return snapshot(g, self, 0);
  };
}
