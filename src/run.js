import * as T from "three";
import {
  group,
  ball,
  cyl,
  box,
  rod,
  ring,
  batch,
  white,
  alloy,
  led,
  red,
  mat,
  black,
  dark,
  PI,
  TAU,
  V,
  glow,
  mix,
  clamp,
  bitmap,
} from "./models.js";
import { interceptor } from "./shipyard.js";
import { sound } from "./audio.js";

export const daily = () => Math.floor(Date.now() / 86400000);
function dice(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}
export function sortie(seed) {
  const rand = dice(seed);
  const gateTimes = [4, 8, 12, 16, 20, 43, 47, 51, 55, 59];
  const gates = gateTimes.map((when, i) => ({
    when,
    x: i === 0 ? 0 : (i % 2 ? -1 : 1) * (0.26 + rand() * 0.56),
    y: i === 0 ? 0 : rand() * 1.5 - 0.75,
  }));
  const foes = Array.from({ length: 10 }, (_, i) => ({
    when: i < 6 ? 24 + i * 2.92 : 44 + (i - 6) * 4,
    x: (i % 2 ? 1 : -1) * (0.11 + rand() * 0.61),
    y: rand() * 1.08 - 0.43,
    a: rand() * TAU,
  }));
  return {
    seed,
    gates,
    foes,
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    hp: 100,
    score: 0,
    chain: 0,
    passes: 0,
    kills: 0,
    stage: 0,
    blast: -2,
    hit: -2,
    pop: new V(),
    tip: "",
    volley: -2,
    fly: -1,
  };
}
function add(r, points) {
  r.chain = Math.min(5, r.chain + 1);
  r.score += points + (r.chain - 1) * 25;
}
function damage(s, d) {
  const r = s.run;
  r.hp = Math.max(0, r.hp - d);
  r.chain = 0;
  r.hit = s.t;
  sound("hurt");
}
const span = () => Math.min(innerWidth / innerHeight, 1);
export function pulse(s, sim, mx, my) {
  const r = s.run;
  let dst,
    best = Infinity;
  for (const f of r.foes) {
    if (!f.active) continue;
    const [u, v] = sim.project(...f.pos.toArray());
    const d = Math.hypot(
      u - (mx ?? innerWidth / 2),
      v - (my ?? innerHeight / 2),
    );
    if (d < best) {
      best = d;
      dst = f;
    }
  }
  if (!dst || (mx != null && best > Math.max(33, innerHeight * 0.066))) return;
  if (mx == null && Math.hypot(dst.x - r.x, dst.y - r.y) > 0.76) return;
  dst.active = false;
  dst.done = true;
  r.kills++;
  r.blast = s.t;
  r.pop.copy(dst.pos);
  add(r, 150);
  sound("burst", dst.x);
  return sim.project(...dst.pos.toArray());
}
export function move(s, dt, h, v) {
  const t = s.t,
    r = s.run;
  r.stage = t < 20.5 ? 0 : t < 39 ? 1 : 2;
  const prev = r.x,
    py = r.y;
  if (h || v) r.pointer = null;
  if (r.pointer) {
    r.x = mix(r.x, r.pointer[0], clamp(dt * 7.7));
    r.y = mix(r.y, r.pointer[1], clamp(dt * 7.7));
  } else {
    r.x = clamp(r.x + h * dt * 1.25, -1, 1);
    r.y = clamp(r.y + v * dt * 1.25, -1, 1);
  }
  r.dx = mix(r.dx, clamp((r.x - prev) / (dt || 1), -1, 1), clamp(dt * 5));
  r.dy = mix(r.dy, clamp((r.y - py) / (dt || 1), -1, 1), clamp(dt * 5));
  for (let g of r.gates) {
    if (g.done || g.when > t) continue;
    g.done = true;
    if (Math.hypot(r.x - g.x, r.y - g.y) < 0.49) {
      r.passes++;
      g.good = true;
      add(r, 100);
      sound("ring", r.x);
    } else damage(s, 9);
  }
  for (let f of r.foes) {
    const eta = f.when - t;
    f.active = !f.done && eta < 5.4 && eta > 0;
    if (f.active) {
      f.pos = new V(
        (f.x + 0.25 * Math.sin(t * 1.52 + f.a)) * span() * 4.1,
        f.y * 2.55 + 0.58 * Math.sin(f.a + t * 1.78),
        -eta * 5.38,
      );
      if (eta < 1.6 && !f.aim) {
        f.aim = [r.x, r.y];
        r.volley = t;
        sound("warn", f.x);
      }
    }
    if (!f.done && eta <= 0) {
      if (
        f.pos &&
        Math.hypot(f.pos.x - r.x * 3.52 * span(), f.pos.y - r.y * 2.36) < 1.25
      ) {
        r.pop.copy(f.pos);
        r.blast = t;
        damage(s, 54);
        sound("burst", r.x);
      } else if (f.aim && Math.hypot(r.x - f.aim[0], r.y - f.aim[1]) < 0.56)
        damage(s, 16);
      else add(r, 25);
      f.done = true;
    }
  }
  const pass = Math.floor((t + 1.4) / 6);
  if (r.fly !== pass) {
    r.fly = pass;
    sound("pass", pass % 2 ? -1 : 1);
  }
  if (t >= 60 || r.hp <= 0) {
    const win = r.hp > 0 && r.passes >= 6;
    if (win) r.score += r.hp * 3;
    return win
      ? "Extraction complete"
      : !r.hp
        ? "Signal lost"
        : "Extraction missed";
  }
}
export function drawRun(ctx, s, sim) {
  const t = s.t,
    r = s.run;
  const w = innerWidth,
    h = innerHeight;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "12px Mono";
  ctx.shadowColor = "#020916";
  ctx.shadowBlur = 6;
  const gate = r.gates.find((g) => !g.done && g.when - t < 4.2);
  if (gate) {
    const [u, v] = sim.project(gate.x * span() * 3.52, gate.y * 2.36, 0);
    const aligned = Math.hypot(r.x - gate.x, r.y - gate.y) < 0.49;
    ctx.strokeStyle = aligned ? "#82ffc7" : "#43ebff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(u, v - 14);
    ctx.lineTo(u + 14, v);
    ctx.lineTo(u, v + 14);
    ctx.lineTo(u - 14, v);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillText(
      aligned ? "LOCKED" : (gate.when - t).toFixed(1) + "s",
      u,
      v - 23,
    );
  }
  for (let f of r.foes)
    if (f.active) {
      const [u, v] = sim.project(...f.pos.toArray());
      ctx.strokeStyle = "#ff8562";
      ctx.lineWidth = 2;
      const radius = clamp((h * 1.91) / (7 - f.pos.z), 23, 57);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(u, v, radius, (i * PI) / 2 + 0.39, (i * PI) / 2 + 1.18);
        ctx.stroke();
      }
      if (f.aim) {
        const [a, b] = sim.project(
          f.aim[0] * span() * 3.52,
          f.aim[1] * 2.36,
          0,
        );
        ctx.fillStyle = "#ffb38a";
        ctx.fillText("EVADE", a, b - 45);
        ctx.beginPath();
        ctx.arc(a, b, 24 + (f.when - t) * 21, 0, TAU);
        ctx.stroke();
      }
    }
  ctx.restore();
}
export function runWorld(scene, cargo, sprite) {
  const level = group(scene),
    craft = interceptor(sprite),
    pirate = interceptor(sprite, true);
  level.add(craft);
  craft.scale.setScalar(0.29);
  const template = group(),
    blue = glow(0x54f8ff);
  ring(template, 0x263344, 0, 0, 0, 1.66, 0.111, 48);
  for (let i of [-1, 1]) ring(template, blue, 0, 0, i * 0.094, 1.625, 0.038);
  for (let i = 0; i < 12; i++) {
    const h = group(template);
    h.rotation.z = (i * TAU) / 12;
    box(h, alloy, 0, 1.64, 0, 0.26, 0.27, 0.39);
    box(h, blue, 0, 1.64, 0.204, 0.13, 0.177, 0.024);
  }
  batch(template);
  const gates = Array.from({ length: 10 }, () => {
    const c = template.clone();
    level.add(c);
    return c;
  });
  const enemies = Array.from({ length: 10 }, () => {
    const c = pirate.clone();
    level.add(c);
    return c;
  });
  const shots = Array.from({ length: 10 }, () => {
    const g = group(level);
    ball(g, red, 0, 0, 0, 0.06, 0.06, 0.53);
    sprite(g, 0xff4116, 0, 0, 0, 2.4);
    return g;
  });
  const convoy = Array.from({ length: 5 }, (_, i) => {
    const a = cargo.clone();
    level.add(a);
    a.scale.setScalar(i % 2 ? 1.42 : 2.17);
    return a;
  });
  const rand = dice(117);
  const dust = [];
  for (let i = 0; i < 1350; i++) {
    const a = rand() * TAU,
      d = 5 + rand() * 36,
      x = Math.cos(a) * d,
      y = Math.sin(a) * d,
      z = rand() * 150;
    dust.push(x, y, z, x, y, z + rand() * 0.61);
  }
  const grit = new T.BufferGeometry();
  grit.setAttribute("position", new T.Float32BufferAttribute(dust, 3));
  const line = new T.LineSegments(
    grit,
    new T.LineBasicMaterial({
      color: 0xb8dcff,
      transparent: true,
      opacity: 0.37,
    }),
  );
  level.add(line);
  const band = line.clone();
  level.add(band);
  const rocks = [];
  const stone = mat(0x9ba1ad, 0.11, 0.87);
  stone.map = bitmap(256, 256, (c, w, h) => {
    c.fillStyle = "#aaa39a";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = i % 2 ? "#1b12145a" : "#efece73e";
      const r = i < 500 ? 12 : i < 3000 ? 4 : 1.75;
      c.beginPath();
      c.arc(rand() * w, rand() * h, rand() * r, 0, TAU);
      c.fill();
    }
  });
  stone.bumpMap = stone.map;
  stone.bumpScale = 0.1;

  for (let i = 0; i < 4; i++) {
    let geo = new T.IcosahedronGeometry(1, 3),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j);
      const f =
        0.9 +
        0.15 * Math.sin(6 * x + i) * Math.cos(5 * y) +
        0.06 * Math.sin(z * 12 + i * 4);
      pos.setXYZ(j, x * f, y * f * 1.24, z * f * 0.84);
    }
    geo.computeVertexNormals();
    const cloud = new T.InstancedMesh(geo, stone, 57);
    cloud.frustumCulled = false;
    level.add(cloud);
    rocks.push({
      cloud,
      bodies: Array.from({ length: 57 }, () => {
        const a = rand() * TAU,
          d = 8 + rand() * 53;
        return {
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          z: rand() * 180,
          size: 0.23 + rand() ** 3 * d * 0.154,
        };
      }),
    });
  }
  const basis = new T.Object3D();
  const sparks = Array.from({ length: 33 }, (_, i) => {
    const o = box(
      level,
      i % 3 ? glow(0xff9d36) : white,
      0,
      0,
      0,
      0.068,
      0.07,
      0.29,
    );
    return { o, d: new V().randomDirection().multiplyScalar(rand() * 5 + 2) };
  });
  const burst = sprite(level, 0xff7621, 0, 0, 0, 11);
  const hit = new T.PointLight(0xff6a20, 0, 19);
  level.add(hit);
  return function (s, cam, planet, sun, gate) {
    level.visible = s.phase === "run";
    if (!level.visible) return;
    const t = s.t,
      r = s.run;
    const x = r.x * 3.52 * span(),
      y = r.y * 2.36;
    const roll = -0.125 * Math.sin(t * 0.21) - r.dx * 0.044;
    cam.position.set(x * 0.71, y * 0.66 + 1.64, 7.23);
    cam.rotation.set(-0.102, 0, roll, "YXZ");
    cam.fov = 61;
    craft.position.set(x, y, 0);
    craft.rotation.set(
      r.dy * 0.12,
      -r.dx * 0.19,
      -r.dx * 0.58 + roll * 0.62,
      "YXZ",
    );
    planet.globe.position.set(312 - 6 * t, -305, -976 - 0.75 * t);
    planet.globe.rotation.z = 0.28;
    gate.visible = true;
    gate.position.set(-24 + 0.52 * t, 4, -519 + t * 7.8);
    gate.rotation.set(0.33, 0.56, -0.52 + 0.011 * t);
    gate.scale.setScalar(5.3);
    sun.position.set(6, 4, -2);
    sun.intensity = 4.2;
    line.position.z = ((t * 27) % 150) - 150;
    band.position.z = line.position.z - 150;
    for (const { cloud, bodies } of rocks) {
      bodies.forEach(({ x, y, z, size }, i) => {
        basis.position.set(x, y, ((z + t * 18) % 180) - 168);
        basis.rotation.set(i + t * 0.12, z + t * 0.06, 0);
        basis.scale.setScalar(size);
        basis.updateMatrix();
        cloud.setMatrixAt(i, basis.matrix);
      });
      cloud.instanceMatrix.needsUpdate = true;
    }
    convoy.forEach((g, i) => {
      const sign = i % 2 ? 1 : -1;
      const z = ((t * 16 + i * 51 + 155) % 255) - 207;
      g.position.set(
        sign * (15.6 + (i % 3) * 6),
        i === 3 ? -12 : 5 * Math.sin(i + z * 0.02),
        z,
      );
      g.rotation.set(0.047, sign * 0.15, sign * 0.29 + t * 0.017);
    });
    gates.forEach((g, i) => {
      const data = r.gates[i],
        eta = data.when - t;
      g.visible = eta > -0.49 && eta < 6.9;
      if (!g.visible) return;
      g.position.set(data.x * span() * 3.52, data.y * 2.36, -eta * 13.8);
      g.rotation.z = t * 0.39;
      g.scale.setScalar(1 + Math.max(0, eta) * 0.25);
    });
    enemies.forEach((g, i) => {
      const f = r.foes[i];
      g.visible = f.active;
      shots[i].visible = false;
      if (!f.active) return;
      g.position.copy(f.pos);
      g.rotation.set(
        -0.19,
        PI + Math.sin(t + f.a) * 0.47,
        0.74 * Math.sin(t * 2 + f.a),
      );
      g.scale.setScalar(0.48);
      if (f.aim) {
        const shot = shots[i];
        shot.visible = true;
        const dest = new V(f.aim[0] * span() * 3.52, f.aim[1] * 2.36, 0);
        shot.position.copy(f.pos).lerp(dest, 1 - (f.when - t) / 1.6);
        shot.lookAt(dest);
      }
    });
    const age = t - r.blast;
    burst.visible = age < 0.67;
    burst.position.copy(r.pop);
    burst.material.opacity = clamp(1.33 - age * 2.2);
    burst.scale.setScalar(8 + 17 * age);
    hit.position.copy(r.pop);
    hit.intensity = clamp(1 - age * 3) * 97;
    for (const { o, d } of sparks) {
      o.visible = age < 0.9;
      o.position.copy(r.pop).addScaledVector(d, age);
      o.rotation.set(d.x * t, d.y * t, d.z * t);
    }
  };
}
