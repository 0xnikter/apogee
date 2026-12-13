import { pursuit } from "./pursuit.js";
import { explore } from "./explore.js";
import { rotate, ease } from "../lib/handling.js";
import * as T from "three";
import { sound } from "./audio.js";
import { stats } from "../lib/matchPhysics.js";
const V = T.Vector3,
  clamp = T.MathUtils.clamp;
const loaders = {
  metro: () => import("./surfaces/metro.js"),
  dust: () => import("./surfaces/dust.js"),
  tide: () => import("./surfaces/tide.js"),
};
export const worldModule = (id) => loaders[id]();
const startPos = new V(0, 24, 0);
function markers(scene, points, height) {
  const group = new T.Group();
  scene.add(group);
  const guide = new T.MeshBasicMaterial({
      color: 0x56f7fd,
      transparent: true,
      opacity: 0.93,
      depthWrite: false,
      fog: false,
    }),
    distant = new T.MeshBasicMaterial({
      color: 0xe9fcff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
    halo = new T.MeshBasicMaterial({
      color: 0x1ceafe,
      transparent: true,
      opacity: 0.22,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    gold = new T.MeshBasicMaterial({ color: 0xff9a32 }),
    armor = new T.MeshStandardMaterial({
      color: 0x243450,
      metalness: 0.65,
      roughness: 0.36,
    }),
    ring = new T.TorusGeometry(12, 0.225, 7, 84),
    fog = new T.TorusGeometry(12, 0.67, 7, 84),
    frame = new T.TorusGeometry(12.55, 0.29, 8, 24, Math.PI * 0.395);
  const portals = points.map((pos, i) => {
    const gate = new T.Group();
    group.add(gate);
    gate.position.copy(pos);
    gate.lookAt(points[i - 1] || startPos);
    gate.add(new T.Mesh(ring, guide), new T.Mesh(fog, halo));
    for (let j = 0; j < 4; j++) {
      const brace = new T.Mesh(frame, armor);
      brace.rotation.z = Math.PI * 0.5 * (j + 0.105);
      gate.add(brace);
    }
    return gate;
  });
  const last = points.at(-1),
    pad = new T.Group();
  group.add(pad);
  pad.position.set(last.x, height(last.x, last.z) + 0.68, last.z);
  pad.add(new T.Mesh(new T.CylinderGeometry(11, 12, 1.35, 12), armor));
  for (let r of [6, 10.6]) {
    const hoop = new T.Mesh(
      new T.TorusGeometry(r, 0.19, 7, 48),
      r === 6 ? guide : gold,
    );
    hoop.position.y = 0.69;
    hoop.rotation.x = Math.PI / 2;
    pad.add(hoop);
  }
  for (let i = 0; i < 8; i++) {
    const beacon = new T.Mesh(new T.CylinderGeometry(0.15, 0.16, 2, 6), gold);
    beacon.position.set(
      11 * Math.cos(i * 0.7854),
      1.25,
      11 * Math.sin(i * 0.7854),
    );
    pad.add(beacon);
  }
  function update(n, time) {
    portals.forEach((g, i) => {
      g.visible = i >= n && i < n + 4;
      g.children[0].material = i === n ? guide : distant;
      g.children[1].visible = i === n;
      g.rotateZ(0.002);
    });
    halo.opacity = 0.26 + 0.12 * Math.sin(time * 5);
    pad.visible = n > points.length - 5;
  }
  return {
    update,
    visible(on) {
      group.visible = on;
    },
    pad: pad.position,
    dispose() {
      group.removeFromParent();
      const geo = new Set();
      group.traverse((o) => {
        if (o.geometry) geo.add(o.geometry);
      });
      for (const g of geo) g.dispose();
      for (const m of [guide, distant, halo, gold, armor]) m.dispose();
    },
  };
}
export function course(scene, module, options, hooks) {
  const { save, read, planet, notify, crash, finished, signal } = hooks;
  const terrain = module.buildSurface(scene, 7235, {
    night: !!(hooks.night || hooks.pursuit),
  });
  const gates = terrain.points.map((v) => new V(...v)),
    g = markers(scene, gates, terrain.height);
  const world = explore(scene, terrain, options, hooks);
  let racing = false;
  g.visible(false);
  let chase;
  function startChase() {
    chase ??= pursuit(scene, terrain, module.channel, hooks, options, spec);
    chasing = racing = true;
    world.visible(false);
    g.visible(false);
    chase.start();
  }
  let chasing = false;
  function endChase() {
    chasing = false;
    chase?.hide();
  }
  function trial() {
    endChase();
    racing = true;
    world.visible(false);
    g.visible(true);
    n = 0;
    elapsed = penalty = 0;
    assisted = false;
    state = "ready";
    age = 0;
    pos.copy(startPos);
    p.pitch =
      p.yaw =
      p.pitchRate =
      p.yawRate =
      p.speed =
      p.bank =
      p.respawn =
        0;
  }
  const pos = startPos.clone(),
    p = {
      ...options,
      id: "local",
      speed: 0,
      energy: 100,
      yaw: 0,
      pitch: 0,
      shield: 100,
      maxShield: 100,
      boosting: false,
      respawn: 0,
    };
  const spec = stats(options.ship, options.tune);
  let n = 0,
    state = "ready",
    age = 0,
    penalty = 0,
    elapsed = 0,
    clock = 0,
    countdown = 0,
    assisted = false,
    approach,
    best = read("best." + planet, 0);
  const setState = (v) => {
    state = v;
    age = 0;
  };
  function recover() {
    pos.copy(gates[n - 1] || startPos);
    p.yaw = Math.atan2(gates[n].x - pos.x, pos.z - gates[n].z);
    p.pitch = Math.atan2(
      gates[n].y - pos.y,
      Math.hypot(gates[n].z - pos.z, gates[n].x - pos.x),
    );
    p.pitchRate = p.yawRate = p.speed = 0;
    p.energy = 100;
    p.respawn = 0;
    setState("race");
  }
  function freeFlight() {
    if (!racing) return;
    if (chasing) world.resumeAt(chase.p);
    endChase();
    racing = false;
    g.visible(false);
    world.visible(true);
  }
  function launch() {
    if (chasing) return;
    if (!racing) return world.descend();
    if (state === "ready") {
      recover();
      clock = performance.now();
      signal("start");
    } else if (state === "landed") freeFlight();
  }
  function step(dt, time, control, help, others) {
    if (chasing) return chase.step(dt, time, control, help);
    if (!racing) return world.step(dt, time, control, help, others);
    terrain.update(pos, time);
    g.update(n, time);
    age += dt;
    p.boosting = false;
    const now = performance.now();
    if (state === "race" || state === "wreck")
      elapsed = (now - clock) / 1000 + penalty;
    if (state === "wreck") {
      if (age >= 1.55) recover();
    } else if (state === "ready") {
      pos.y = 24 + Math.sin(time) * 0.29;
      if (control.drive > 0 || control.boost) launch();
    } else if (state === "landing") {
      const a = clamp(age / 2.5, 0, 1),
        v = a * a * (3 - 2 * a);
      pos.lerpVectors(approach, g.pad, v);
      pos.y += v * 2.15;
      p.pitch *= Math.exp(-dt * 5);
      p.speed = 0;
      if (a === 1) {
        setState("landed");
        sound("ring");
        const result = Math.round(elapsed * 1000);
        if (!assisted) {
          if (!best || result < best) {
            best = result;
            save("best." + planet, best);
          }
          signal("finish", result);
        }
        finished(result, best, assisted);
      }
    } else if (state === "race") {
      const gate = gates[n],
        d = gate?.clone().sub(pos);
      const auto = help && !!d;
      if (gate && d.z > 24) {
        penalty += 3;
        recover();
        notify("Missed gate · +3 s");
        sound("warn");
      }
      if (auto) assisted = true;
      const turn = spec.turn * 0.79;
      let yaw = control.yaw,
        pitch = control.pitch;
      if (auto) {
        const offset = Math.atan2(d.x, -d.z) - p.yaw;
        yaw = clamp(
          (Math.atan2(Math.sin(offset), Math.cos(offset)) * 4) / turn,
          -1,
          1,
        );
        pitch = clamp(
          ((Math.atan2(d.y, Math.hypot(d.x, d.z)) - p.pitch) * 5) / turn,
          -1,
          1,
        );
      }
      p.boosting = control.boost && p.energy >= (p.coast ? 20 : 1);
      p.coast = p.energy < 1 || (p.coast && p.energy < 20);
      p.energy = clamp(p.energy + (p.boosting ? -31 : 16) * dt, 0, 100);
      const speed =
        spec.speed *
        (p.boosting
          ? 2.31
          : 0.56 +
            (control.drive > 0
              ? 1
              : control.drive < 0
                ? 0
                : control.throttle || 0.36) *
              1.14);
      p.speed += (speed - p.speed) * (1 - Math.exp(-dt * 3.4));
      if (auto) {
        p.yaw += yaw * turn * dt;
        p.pitch = clamp(p.pitch + pitch * turn * dt, -1.27, 1.27);
        p.pitchRate = p.yawRate = 0;
      } else {
        rotate(p, dt, yaw * turn * 0.83, pitch * turn * 0.64);
        if (!pitch) p.pitch *= Math.exp(-dt * 1.7);
      }
      p.bank = ease(p.bank, -yaw * 0.54, dt, 0.23);
      const ceiling = terrain.ceiling || 240;
      if (pos.y > ceiling - 15 && p.pitch > 0) p.pitch *= Math.exp(-dt * 7);
      let remaining = dt;
      while (remaining > 0) {
        const ds = Math.min(remaining, 0.012);
        remaining -= ds;
        const r = p.speed * ds;
        pos.x += Math.sin(p.yaw) * Math.cos(p.pitch) * r;
        pos.z -= Math.cos(p.yaw) * Math.cos(p.pitch) * r;
        pos.y = Math.min(ceiling, pos.y + Math.sin(p.pitch) * r);
        if (
          terrain.collide(pos, 2.38) ||
          pos.y - terrain.height(pos.x, pos.z) < 1.76
        ) {
          setState("wreck");
          penalty += 3;
          p.respawn = Date.now() + 1550;
          crash(pos.clone());
          break;
        }
        if (gate && pos.distanceTo(gate) < 12.4) {
          n++;
          sound("ring");
          p.energy = 100;
          if (n === gates.length) {
            approach = pos.clone();
            setState("landing");
          }
          break;
        }
      }
    }
    Object.assign(p, {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      altitude: Math.max(0, pos.y - terrain.height(pos.x, pos.z)),
    });
    return {
      p,
      racing: true,
      target: gates[n],
      n,
      total: gates.length,
      state,
      elapsed,
      assisted,
      best,
      penalty,
      points: gates,
      cinematic:
        state === "landed" || state === "landing" || state === "depart",
      age,
    };
  }
  if (hooks.pursuit) startChase();
  return {
    step,
    startChase,
    trial,
    world,
    ground: (x, z) => (racing ? terrain.height(x, z) : world.ground(x, z)),
    blocked: (v, r) => (racing ? terrain.collide(v, r) : world.collision(v, r)),
    launch,
    freeFlight,
    dispose() {
      chase?.dispose();
      world.dispose();
      g.dispose();
      terrain.dispose?.();
    },
  };
}
