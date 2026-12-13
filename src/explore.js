import { wayfinding } from "./wayfinding.js";
import * as T from "three";
import { stats } from "../lib/matchPhysics.js";
import { rotate, ease, clamp, approachAngle } from "../lib/handling.js";
import { sound, impact } from "./audio.js";
import { buildPorts } from "./ports.js";
import { expedition } from "./expedition.js";

const V = T.Vector3;
const reach = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y);
const mix = T.MathUtils.lerp;
export function explore(scene, terrain, options, hooks) {
  const { planet, notify, crash } = hooks;
  const root = new T.Group();
  scene.add(root);
  const ports = buildPorts(root, planet, terrain),
    places = ports.places;
  const gps = wayfinding(terrain, places, planet);
  let assisted = false;
  const routes = expedition(root, planet, places, hooks);
  const bike = planet === "dust",
    sub = planet === "tide",
    clearance = bike ? 1.08 : sub ? 1.77 : 1.85;
  const spec = stats(options.ship, options.tune);
  const radius = bike ? 1.1 : sub ? 2.08 : 2.48,
    cap = terrain.ceiling || 238;
  const forwardSpeed =
    (bike ? 34 : sub ? 21 : 40) * (1 + (spec.speed - 35) * 0.012);
  const water = planet === "metro";
  const pid = [...(options.seed || options.name || "guest")].reduce(
    (a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );
  const spawn = new V(
    bike ? ((pid % 3) - 1) * 1.76 : (pid % 15) - 7,
    bike ? 3.5 : sub ? 13 : 18,
    bike ? ((pid >>> 5) % 2) * 3.2 : (pid >>> 5) % 14,
  );
  const pos = spawn.clone(),
    next = new V(),
    checkpoint = spawn.clone();
  const p = {
    ...options,
    id: "local",
    walker: null,
    speed: 0,
    velocity: 0,
    energy: 100,
    yaw: 0,
    pitch: 0,
    bank: 0,
    shield: 100,
    maxShield: 100,
    boosting: false,
    landed: false,
    respawn: 0,
  };
  let state = "free",
    clock = 0,
    recent = 0,
    local = 0,
    from,
    to,
    approachTime = 0,
    rollOut = 0;
  let vx = 0,
    vz = 0,
    vy = 0,
    lift = 0,
    footfall = 0,
    checkpointYaw = 0,
    walkVy = 0,
    progress = {},
    near,
    peers = [];
  const ground = (x, z) =>
    Math.max(water ? 0.23 : terrain.height(x, z), ports.height(x, z));
  const collision = (v, r) => ports.collide(v, r) || terrain.collide(v, r);
  function hoverFloor(x, z) {
    // Anticipate a raised landing pad before reaching its edge.
    let h = terrain.height(x, z);
    for (const pad of places) {
      const d = Math.hypot(pad.x - x, pad.z - z);
      if (d < 34)
        h = Math.max(h, mix(h, pad.y, T.MathUtils.smoothstep(34 - d, 0, 22)));
    }
    return h;
  }
  function settle() {
    assisted = false;
    vx =
      vy =
      vz =
      lift =
      p.speed =
      p.pitch =
      p.pitchRate =
      p.yawRate =
      p.bank =
        0;
    p.boosting = false;
  }
  function recover() {
    settle();
    state = "free";
    p.landed = false;
    p.walker = null;
    p.yaw = checkpointYaw;
    p.respawn = 0;
    p.energy = p.shield = 100;
    pos.copy(checkpoint);
    clock = 0;
    recent = 0;
  }
  function descend() {
    if (p.walker) return;
    if (p.landed) {
      snapshot(new V(pos.x, pos.y + (bike ? 2.2 : 7.5), pos.z), 0.96, "depart");
      sound("takeoff");
      p.landed = false;
      return;
    }
    if (state !== "free") return;
    const pad = places.find((v) => reach(v, pos) < 19);
    const target = pad
      ? new V(pad.x, pad.y, pad.z)
      : new V(pos.x, ground(pos.x, pos.z), pos.z);
    if (pad) {
      // Park on available space so friends can dismount on the same platform.
      for (const [x, z] of [
        [0, 0],
        [-6, 5],
        [6, 5],
        [-6, -5],
        [6, -5],
      ]) {
        target.x = pad.x + x;
        target.z = pad.z + z;
        if (!peers.some((q) => q.landed && reach(q, target) < 5.5)) break;
      }
    }
    target.y += clearance;
    const gap = pos.distanceTo(target);
    for (let i = 1; i <= 16; i++) {
      next.lerpVectors(pos, target, i / 16);
      if (
        collision(next, radius) ||
        ground(next.x, next.z) > next.y - clearance + 0.12
      ) {
        notify("Obstructed · Move to clear ground");
        return;
      }
    }
    snapshot(target, clamp(0.87 + gap / 15, 1, 6), "landing");
  }
  function snapshot(v, duration, mode) {
    assisted = false;
    from = pos.clone();
    to = v;
    state = mode;
    clock = 0;
    approachTime = duration;
    rollOut = p.speed;
    vx = vz = vy = 0;
  }
  function dismount() {
    if (!p.landed) return;
    if (p.walker) {
      if (distance(p.walker, pos) > 9) {
        notify("Return to your vehicle · Within 9 m");
        return;
      }
      p.walker = null;
      state = "parked";
      sound("walk");
      return;
    }
    for (let i = 0; i < 8; i++) {
      const a = p.yaw + (i * Math.PI) / 4,
        d = bike ? 2.15 : 4.7;
      const x = pos.x + d * Math.cos(a),
        z = pos.z + d * Math.sin(a),
        y = ground(x, z);
      if (collision({ x, y: y + 0.95, z }, 0.55)) continue;
      p.walker = { x, y, z, yaw: p.yaw, speed: 0 };
      state = "walk";
      walkVy = 0;
      footfall = 0;
      sound("walk");
      return;
    }
    notify("No clear exit");
  }
  function jump(target, friend = false) {
    if (routes.state.kind) {
      notify("Finish or abandon the contract first");
      return false;
    }
    if (!target) return false;
    const ref = target.walker || target;
    const h = friend ? ref.yaw || 0 : 0;
    const origin = new V(ref.x, ref.y, ref.z);
    terrain.update(origin, local);
    for (const d of friend ? [12, 18, 24, 7] : [30, 25, 18]) {
      for (const a of [h, h + 0.7, h - 0.7, h + 1.6, h - 1.6, h + Math.PI]) {
        const x = ref.x - d * Math.sin(a),
          z = ref.z + d * Math.cos(a);
        const y = Math.min(
          cap,
          Math.max(hoverFloor(x, z) + 3, ref.y + (bike ? 3 : 6)),
        );
        next.set(x, y, z);
        if (collision(next, radius) || peers.some((q) => distance(q, next) < 5))
          continue;
        checkpoint.copy(next);
        checkpointYaw = a;
        recover();
        if (!friend) routes.track(target);
        sound("jump");
        return true;
      }
    }
    notify("No clear approach");
    return false;
  }
  function walk(dt, u) {
    const w = p.walker,
      angle = u.cameraYaw ?? p.yaw;
    const x = u.yaw,
      z = u.drive || 0;
    const length = Math.hypot(x, z);
    w.speed = ease(
      w.speed,
      Math.min(1, length) * (u.boost ? 7.2 : 3.85),
      dt,
      0.105,
    );
    if (length > 0.01)
      w.yaw = approachAngle(w.yaw, angle + Math.atan2(x, z), dt, 0.082, 10);
    next.set(
      w.x + Math.sin(w.yaw) * w.speed * dt,
      w.y + 0.96,
      w.z - Math.cos(w.yaw) * w.speed * dt,
    );
    const floor = ground(next.x, next.z);
    const blocked =
      collision(next, 0.5) ||
      reach(next, pos) < (bike ? 1.15 : 2.86) ||
      floor > w.y + 0.78;
    if (!blocked) {
      w.x = next.x;
      w.z = next.z;
    } else w.speed = 0;
    if (w.y <= ground(w.x, w.z) + 0.01 && (u.pitch > 0.2 || u.jump)) {
      walkVy = sub ? 3.9 : 5.8;
      sound("hop");
    }
    walkVy -= dt * (sub ? 4.8 : 12.3);
    w.y += dt * walkVy;
    const base = ground(w.x, w.z);
    if (w.y <= base) {
      walkVy = 0;
      w.y = base;
      footfall += w.speed * dt;
      if (footfall > 1.82) {
        sound("walk");
        footfall = 0;
      }
    }
  }
  function hit(speed) {
    assisted = false;
    if (recent > 0) return;
    const damage = clamp(
      speed * speed * 0.105 * (options.tune === "shield" ? 0.78 : 1),
      3,
      150,
    );
    p.shield = Math.max(0, p.shield - damage);
    const severe = p.shield <= 0;
    impact(planet, speed, severe, Math.sin(p.yaw) * 0.4);
    recent = 0.72;
    if (severe) {
      state = "wreck";
      p.respawn = Date.now() + 1550;
      clock = 0;
      crash(pos.clone(), true);
      settle();
      notify("Vehicle lost · Recovering");
    } else {
      p.speed = -Math.sign(p.speed) * clamp(speed * 0.42, 2, 9);
      vx *= -0.4;
      vz *= -0.4;
      vy = 3;
      notify("Impact · Hull " + Math.ceil(p.shield) + "%", 1.15);
    }
  }
  function move(dt, u) {
    p.boosting = u.boost && p.energy > (p.boosting ? 0.01 : 18);
    p.energy = clamp(
      p.energy +
        dt *
          (p.boosting ? -22 : 11) *
          (routes.state.upgrade && !p.boosting ? 1.55 : 1),
      0,
      100,
    );
    const gas = clamp(u.drive || u.throttle || 0);
    const goal =
      forwardSpeed * (p.boosting ? 1.75 : gas < 0 ? 0.36 * gas : gas);
    const speed = p.speed;
    p.speed = ease(
      speed,
      goal,
      dt,
      goal * speed < 0 ? 0.27 : Math.abs(goal) < 0.01 ? 0.4 : 0.68,
    );
    if (Math.abs(p.speed) < 0.01) p.speed = 0;
    const turn =
      (bike ? 1.53 : sub ? 1.07 : 1.34) *
      (1 + (spec.turn - 2) * 0.12) *
      (p.boosting ? 0.74 : 1);
    rotate(p, dt, u.yaw * turn, 0);
    p.bank = ease(
      p.bank,
      -p.yawRate *
        (bike ? 0.29 : 0.325) *
        clamp(Math.abs(p.speed) / 13, 0.15, 1),
      dt,
      0.21,
    );
    const inertia = bike ? 0.14 : 0.23;
    vx = ease(vx, Math.sin(p.yaw) * p.speed, dt, inertia);
    vz = ease(vz, -Math.cos(p.yaw) * p.speed, dt, inertia);
    next.set(pos.x + vx * dt, pos.y, pos.z + vz * dt);
    const floor = hoverFloor(next.x, next.z);
    if (bike) {
      lift = clamp(lift + dt * u.pitch * 10, 0, 13);
      if (Math.abs(u.pitch) < 0.05) lift = ease(lift, 0, dt, 1.58);
      const ahead = hoverFloor(next.x + vx * 0.18, next.z + vz * 0.18);
      const target =
        floor + clearance + 1.13 + lift + Math.max(0, ahead - floor) * 0.72;
      vy = ease(vy, clamp((target - pos.y) * 6.8, -14, 18), dt, 0.078);
    } else {
      vy = ease(vy, (sub ? 11 : 17) * u.pitch, dt, 0.24);
      vy = Math.max(vy, clamp((floor + clearance + 1.12 - pos.y) * 4, -16, 16));
    }
    next.y = clamp(pos.y + vy * dt, floor + clearance + 0.2, cap);
    p.pitch = ease(
      p.pitch,
      clamp(vy * 0.022 - (goal - speed) * 0.002, -0.27, 0.28),
      dt,
      0.24,
    );
    if (collision(next, radius)) {
      hit(Math.hypot(vx, vy, vz));
      if (
        state === "free" &&
        !collision({ x: pos.x, y: next.y, z: pos.z }, radius)
      )
        pos.y = next.y;
      return;
    }
    const flight = terrain.trafficContact?.(next, radius);
    if (flight) {
      hit(
        Math.hypot(
          vx - flight.dx * flight.speed,
          vy,
          vz - flight.dz * flight.speed,
        ),
      );
      return;
    }
    // Non-competitive worlds resolve contacts locally. A closing hull
    // gets a glancing rebound. Trials use ghost pilots and no blocking.
    for (const q of peers) {
      if (q.racing || q.respawn) continue;
      const hull = bike ? 3.15 : sub ? 5.7 : 6.25;
      const space = distance(next, q);
      if (space >= hull) continue;
      const nx = (next.x - q.x) / (space || 1),
        nz = (next.z - q.z) / (space || 1);
      if (distance(pos, q) > space && recent <= 0 && Math.hypot(vx, vz) > 2) {
        hit(Math.min(36, Math.hypot(vx, vy, vz) * 0.91));
        if (state === "wreck") return;
      }
      if (Math.abs(nx) + Math.abs(nz) < 0.05) continue;
      const repel = Math.min(hull - space, dt * 9);
      next.x += nx * repel;
      next.z += nz * repel;
      if (collision(next, radius)) return;
    }
    pos.copy(next);
  }
  function step(dt, time, u, help, others = []) {
    peers = others;
    local = time;
    clock += dt;
    recent -= dt;
    const eye = p.walker || pos;
    terrain.update(eye, time);
    ports.update(eye, time, p, dt);
    if (state === "wreck") {
      if (clock >= 1.55) recover();
    } else if (state === "depart" || state === "landing") {
      const f = clamp(clock / approachTime, 0, 1);
      pos.lerpVectors(from, to, f * f * (3 - 2 * f));
      p.speed = rollOut * (1 - f);
      p.bank *= Math.exp(-dt * 5);
      p.pitch *= Math.exp(-dt * 5);
      if (f >= 1) {
        p.landed = state === "landing";
        state = p.landed ? "parked" : "free";
        settle();
        if (p.landed) {
          checkpoint.copy(pos);
          checkpoint.y += bike ? 2 : 6;
          checkpointYaw = p.yaw;
          p.shield = 100;
          sound("land");
          const at = places.find((v) => reach(pos, v) < 12);
          if (at) notify(at.name + " · Docked", 1.4);
        }
      }
    } else {
      if (assisted && state === "free") {
        if (
          !progress.target ||
          u.drive ||
          Math.abs(u.yaw) > 0.08 ||
          Math.abs(u.pitch) > 0.08 ||
          u.boost
        )
          assisted = false;
        else if (reach(pos, progress.target) < 16) {
          assisted = false;
          descend();
        } else u = gps.drive(p, progress.target);
      }
      for (let rem = dt; rem > 0; rem -= 0.01) {
        const ds = Math.min(rem, 0.01);
        if (state === "free") move(ds, u);
        if (state === "walk") walk(ds, u);
      }
      if (recent < -4) p.shield = Math.min(100, p.shield + dt * 5);
    }
    Object.assign(p, {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      altitude: Math.max(0, pos.y - ground(pos.x, pos.z) - clearance),
    });
    near = places.find((v) => reach(v, pos) < 19);
    progress = routes.update(p, dt, time, others);
    if (!progress.job && p.walker)
      progress.target = { ...pos, name: bike ? "Bike" : sub ? "Sub" : "Ship" };
    if (
      p.walker &&
      progress.job &&
      !progress.terminal &&
      distance(p.walker, progress.target) > 32 &&
      distance(p.walker, pos) > 13
    )
      progress.target = { ...pos, name: "Vehicle" };
    return {
      p,
      state,
      assisted,
      path: p.walker ? [] : gps.route(p, progress.target),
      points: places,
      near,
      ...progress,
      n: 0,
      total: 0,
      age: clock,
      racing: false,
    };
  }
  return {
    step,
    portrait: ports.portrait,
    crew(index) {
      if (
        !bike ||
        state !== "free" ||
        pos.length() > 82 ||
        Math.abs(p.speed) > 2
      )
        return false;
      p.crewView = index;
      return true;
    },
    resumeAt(ship) {
      // A completed or abandoned chase flows directly into flight, even if
      // the player leaves high above the docks. Preserve a safe recovery pad.
      const here = new V(ship.x, ship.y, ship.z);
      if (
        ship.respawn ||
        !Number.isFinite(ship.x) ||
        collision(here, radius) ||
        here.y < ground(here.x, here.z) + clearance
      )
        return;
      recover();
      pos.copy(here);
      p.yaw = ship.yaw;
      p.pitch = ship.pitch;
      p.speed = Math.min(17, ship.speed);
      vx = Math.sin(p.yaw) * p.speed;
      vz = -Math.cos(p.yaw) * p.speed;
    },
    stopAssist() {
      assisted = false;
    },
    assist() {
      if (state === "free") assisted = !assisted;
      return assisted;
    },
    jump,
    descend,
    dismount,
    routes,
    places,
    recover,
    ground,
    collision,
    visible(v) {
      root.visible = v;
    },
    dispose() {
      routes.dispose();
      ports.dispose();
      root.removeFromParent();
    },
  };
}
