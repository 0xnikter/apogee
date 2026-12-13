import * as T from "three";
import { makeRide, animateRide, disposeRide } from "./rides.js";
import { ease } from "../lib/handling.js";
import { sound, impact } from "./audio.js";

const { clamp, smoothstep } = T.MathUtils;
// One continuous run. Stations describe the courier's distance down the canal,
// not the player's path. Each pair of bridges has a different vertical approach.
const profile = [
  [0, 114],
  [94, 109],
  [246, 47],
  [385, 18],
  [563, 38],
  [712, 23],
  [928, 67],
  [1064, 55],
  [1208, 17],
  [1338, 35],
  [1432, 23],
  [1574, 12],
  [1675, 29],
  [1768, 26],
];
export function courierPoint(m, channel, out = new T.Vector3()) {
  const index = profile.findIndex(([x]) => x >= m);
  const [lo, a] =
    profile[Math.max(0, index < 0 ? profile.length - 1 : index - 1)];
  const [hi, b] = profile[index < 0 ? profile.length - 1 : index];
  const t = hi === lo ? 0 : smoothstep(m, lo, hi);
  return out.set(
    channel(-m) + 5.6 * Math.sin(m * 0.025) + 2.5 * Math.sin(m * 0.056),
    a + (b - a) * t,
    -m,
  );
}
export function pursuit(scene, terrain, channel, hooks, options, spec) {
  const courier = makeRide("metro", 1, "#ff7b13");
  courier.name = "Night express";
  courier.scale.multiplyScalar(1.43);
  scene.add(courier);
  // The luminous wake retains the courier's last few metres of motion.
  const geometry = new T.BufferGeometry();
  const segments = 24;
  const verts = new T.BufferAttribute(
    new Float32Array(2 * (segments + 1) * 3),
    3,
  );
  const fades = new T.BufferAttribute(new Float32Array(2 * (segments + 1)), 1);
  const tris = [];
  for (let i = 0; i <= segments; i++) {
    fades.setX(i * 2, (1 - i / segments) ** 2);
    fades.setX(i * 2 + 1, (1 - i / segments) ** 2);
    const k = 2 * i;
    if (i < segments) tris.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  geometry.setIndex(tris);
  geometry.setAttribute("position", verts);
  geometry.setAttribute("fade", fades);
  const glow = new T.ShaderMaterial({
    vertexShader:
      "attribute float fade; varying float opacity; void main(){opacity=fade;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying float opacity; void main(){gl_FragColor=vec4(.22,.80,1.,opacity*.89);}",
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const plume = new T.Mesh(geometry, glow);
  plume.frustumCulled = false;
  scene.add(plume);
  const plumePoint = new T.Vector3();
  function tail() {
    for (let i = 0; i <= segments; i++) {
      sample(s - 2.6 - i * 0.69, plumePoint);
      const { x, y, z } = plumePoint;
      const w = 0.43 * (1 - (0.82 * i) / segments);
      verts.setXYZ(i * 2, x - w, y, z);
      verts.setXYZ(i * 2 + 1, x + w, y, z);
    }
    verts.needsUpdate = true;
  }
  const pos = new T.Vector3(),
    ahead = new T.Vector3(),
    view = new T.Vector3();
  const mark = courier.position;
  mark.name = "Courier";
  const p = {
    ...options,
    id: "local",
    shield: 100,
    maxShield: 100,
    racing: true,
    pursuit: true,
  };
  let s,
    elapsed,
    stage,
    credit,
    integrity,
    state,
    age,
    assist,
    lag,
    best,
    vx,
    vy,
    done;
  const sections = ["Skyline", "Transit Row", "Floodgate"];
  const goals = [581, 1148, 1768];
  const check = [0, 581, 1148];
  const sample = (m, out) => courierPoint(m, channel, out);
  const range = () => pos.distanceTo(mark);
  function reset() {
    s = check[stage] + 33;
    sample(check[stage], pos);
    sample(s, mark);
    state = "race";
    integrity = 100;
    age = lag = credit = vx = vy = 0;
    Object.assign(p, {
      speed: 28,
      yaw: 0,
      pitch: 0,
      bank: 0,
      energy: 100,
      respawn: 0,
      boosting: false,
    });
  }
  function start() {
    courier.visible = plume.visible = true;
    stage = elapsed = 0;
    done = assist = false;
    best = hooks.read("best.night", 0);
    reset();
  }
  function finish(win, why) {
    if (done) return;
    done = true;
    state = win ? "complete" : "lost";
    p.speed = 0;
    p.boosting = false;
    const result = Math.round(elapsed * 1000);
    if (win && !assist && (!best || result < best)) {
      best = result;
      hooks.save("best.night", best);
    }
    sound(win ? "ring" : "warn");
    hooks.pursuitEnd({ win, why, stage, result, best, assist });
  }
  function step(dt, time, u, help) {
    terrain.update(pos, time);
    age += dt;
    if (!done) elapsed += dt;
    if (state === "wreck") {
      if (age > 1.45) reset();
    } else if (!done) {
      if (help) assist = true;
      let remaining = dt;
      while (remaining > 0 && state === "race") {
        const ds = Math.min(remaining, 0.012);
        remaining -= ds;
        // Closing in makes the courier accelerate and cuts the finish time.
        const surge = clamp((32 - s - pos.z) * 0.46, 0, 6);
        const speed = 28.8 + 3.1 * Math.sin(0.014 * s) + stage * 1.25 + surge;
        s = Math.min(goals[stage], s + speed * ds);
        sample(s, mark);
        sample(s + 3, ahead);
        courier.rotation.set(
          Math.atan2(ahead.y - mark.y, 3),
          -Math.atan2(ahead.x - mark.x, 3),
          0.25 * Math.sin(s * 0.024),
          "YXZ",
        );
        // The stabilizer maintains forward heading. The player flies the
        // lateral and vertical axes with acceleration, drag and finite thrust.
        const gap = s + pos.z;
        const lever = u.drive || (u.throttle ? u.throttle - 0.5 : 0);
        p.boosting = !!u.boost && p.energy > (p.boosting ? 0 : 18);
        p.energy = clamp(p.energy + ds * (p.boosting ? -31 : 16), 0, 100);
        const goal = clamp(
          speed + (gap - 33) * 0.96 + lever * 18 + (p.boosting ? 19 : 0),
          6,
          spec.speed * 1.87,
        );
        p.speed = ease(p.speed, goal, ds, 0.39);
        sample(-pos.z + 7, view);
        const drift = help ? 4.7 : 1.55 * (1 - Math.abs(u.yaw)),
          turn = clamp(spec.turn / 2, 0.84, 1.22);
        // Trim gently follows the canal, never the courier's evasive motion.
        const x = help ? view.x : channel(pos.z - 10);
        const y = help ? view.y : pos.y;
        vx = ease(
          vx,
          clamp((x - pos.x) * drift + u.yaw * 30 * turn, -26, 26),
          ds,
          0.17,
        );
        vy = ease(
          vy,
          clamp((y - pos.y) * drift + u.pitch * 26, -24, 24),
          ds,
          0.18,
        );
        pos.x += vx * ds;
        pos.y += vy * ds;
        pos.z -= p.speed * ds;
        p.yaw = ease(
          p.yaw,
          Math.atan2(vx, Math.max(14, p.speed)) * 0.6,
          ds,
          0.19,
        );
        p.pitch = ease(
          p.pitch,
          Math.atan2(vy, Math.max(14, p.speed)) * 0.68,
          ds,
          0.16,
        );
        p.bank = ease(p.bank, -0.023 * vx, ds, 0.22);
        if (
          terrain.collide(pos, 2.52) ||
          terrain.trafficContact(pos, 2.42) ||
          pos.y < 1.92 ||
          range() < 6.7
        ) {
          impact("metro", p.speed, true, Math.sin(p.yaw));
          hooks.crash(pos.clone(), true);
          hooks.notify("Impact · Retrying this sector");
          state = "wreck";
          age = 0;
          p.respawn = Date.now() + 1450;
          break;
        }
        const dist = range();
        const visible =
          gap > 7 &&
          gap < 63 &&
          Math.abs(pos.y - mark.y) < 24 &&
          Math.abs(pos.x - mark.x) < 29;
        let clear = visible;
        if (clear) {
          for (let j = 1; j <= 12; j++)
            if (terrain.collide(view.lerpVectors(pos, mark, j / 13), 0.24)) {
              clear = false;
              break;
            }
        }
        if (clear) {
          credit += ds;
          lag = 0;
          integrity = Math.min(100, integrity + ds * 12);
        } else {
          lag += ds;
          integrity = Math.max(0, integrity - ds * (dist > 84 ? 45 : 23));
          if (integrity <= 0) finish(false, "Lost the courier");
        }
        if (s === goals[stage] && !done) {
          if (credit < 9) finish(false, "Incomplete signal");
          else if (stage === 2) finish(true, "Transmission recovered");
          else {
            stage++;
            credit = 0;
            hooks.notify("Signal " + stage + " / 3 recovered");
            sound("ring");
          }
        }
      }
    }
    tail();
    p.sightline = clamp(
      Math.atan2(mark.y - pos.y, Math.max(14, s + pos.z)),
      -0.52,
      0.47,
    );
    animateRide(courier, time, 0.88, courier.rotation.z);
    Object.assign(p, {
      x: pos.x,
      y: pos.y,
      z: pos.z,
      altitude: Math.max(0, pos.y),
    });
    const delta = mark.y - pos.y;
    let tip =
      delta > 10
        ? "Climb ↑"
        : delta < -10
          ? "Dive ↓"
          : lag > 0.15
            ? s + pos.z < 8
              ? "Brake"
              : "Close in"
            : "Tracking";
    return {
      p,
      racing: true,
      pursuit: true,
      age,
      state,
      elapsed,
      assisted: assist,
      n: 0,
      total: 3,
      stage,
      points: [mark],
      target: mark,
      title: sections[stage],
      tip,
      integrity: Math.ceil(integrity),
      credit: Math.min(9, Math.floor(credit)),
    };
  }
  return {
    p,
    start,
    step,
    hide() {
      courier.visible = plume.visible = false;
    },
    dispose() {
      geometry.dispose();
      glow.dispose();
      plume.removeFromParent();
      courier.removeFromParent();
      disposeRide(courier);
    },
  };
}
