import { leviathan } from "./shipyard.js";
import * as T from "three";
import { group, cyl, box, batch, white, mat, PI, V, clamp } from "./models.js";

const amber = glowColor(0xff9d48),
  port = glowColor(0x99ecff),
  hull = mat(0x566373, 0.55, 0.37),
  iron = mat(0x283544, 0.48, 0.41);
function glowColor(color) {
  return new T.MeshBasicMaterial({ color });
}
// A convoy seen across the orbit occupies only tens of pixels. Preserve the
// cargo spine, bridge, nacelles and navigation colors in a lightweight hull.
function distantFreighter(sprite) {
  const g = group();
  function longitudinal(p, c, x, y, z, r, h, tip = r, sides = 8) {
    const part = cyl(p, c, x, y, z, r, h, tip, sides);
    part.rotation.x = -PI / 2;
  }
  longitudinal(g, iron, 0, 0, -1.45, 2.52, 25, 0.76, 10);
  for (let i = 0; i < 10; i++) {
    const r = 1.69 + Math.min(i * 0.278, 1.14);
    longitudinal(
      g,
      i % 3 ? hull : iron,
      0,
      0,
      -9.41 + 1.814 * i,
      r,
      1.681,
      r * 0.94,
      10,
    );
  }
  for (let sign of [-1, 1]) {
    longitudinal(g, hull, sign * 2.554, -0.673, 2.81, 0.783, 16, 0.545);
    box(g, iron, sign * 2.891, 0.673, 3.291, 0.887, 1.163, 12.137);
    for (let i = 0; i < 8; i++) {
      box(
        g,
        i % 2 ? amber : port,
        sign * 3.351,
        0.634,
        -2.116 + i * 1.558,
        0.081,
        0.101,
        0.812,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = sign * (i === 0 ? 3.61 : 1.55),
        y = i === 0 ? 0.21 : i === 1 ? -1.31 : 1.29;
      longitudinal(g, iron, x, y, 10.43, 0.884, 3.27, 0.667);
      longitudinal(g, port, x, y, 12.142, 0.645, 0.128);
    }
  }
  box(g, hull, 0, 2.79, 3.511, 2.87, 2.316, 2.291);
  box(g, port, 0, 3.57, 3.517, 2.944, 0.233, 2.39);
  longitudinal(g, port, 0, 0, 12.487, 0.934, 0.84);
  batch(g);
  if (sprite) sprite(g, 0x68bbff, 0, 0, 12.873, 9.21, 6.1);
  return g;
}
export function fleet(scene, gate, sat, sprite) {
  const train = group(scene),
    small = group(scene),
    cargo = leviathan(sprite),
    distant = distantFreighter(sprite);
  const escort = Array.from({ length: 6 }, (_, i) => {
    const root = group(small),
      near = cargo.clone(),
      far = distant.clone();
    root.add(near, far);
    return { root, near, far };
  });
  const dots = [];
  for (let i = -9; i <= 9; i++) {
    const item = sat.clone();
    train.add(item);
    item.scale.setScalar(0.54);
    item.rotation.set(0.16, 0.29, -0.18);
    item.position.set(6 * i, 1.34 * i, -i * i * 0.32);
    dots.push(sprite(train, 0xabddff, 6 * i, 1.34 * i, 1 - i * i * 0.32, 1.9));
  }
  function update(s, narrow) {
    const deep = s.target === "deep",
      earth = s.target === "earth";
    const advanced = deep || s.target === "citadel";
    small.visible = s.phase === "space";
    train.visible = small.visible && (earth || s.target === "iss");
    if (!small.visible) return;
    const age = s.age;
    const local = deep ? s.offset : new V();
    if (earth || deep) {
      gate.visible = true;
      gate.scale.setScalar(deep ? 2.96 : 1.04);
      gate.position
        .set((deep ? -20 : -2) / narrow, deep ? 3 : -7, -77 - (narrow - 1) * 23)
        .sub(local);
      gate.rotation.set(0.39, age * 0.034, deep ? -0.31 : 0.26);
    }
    train.position.set(-29 / narrow + Math.sin(age * 0.124) * 16, -15.5, -59);
    train.rotation.set(0.12, 0.06, -0.07);
    if (!earth) train.position.set(26 + Math.sin(0.15 * age) * 21, 6, -83);
    dots.forEach(
      (v, i) =>
        (v.material.opacity = 0.55 + 0.43 * Math.cos(age * 2.9 - i * 0.93)),
    );
    for (let i = 0; i < 6; i++) {
      const { root: o, near, far } = escort[i],
        sign = i % 2 ? -1 : 1;
      const d = (age * (i === 0 ? 0.025 : 0.014) + i * 0.215 + 0.18) % 1;
      const size = i === 0 && advanced ? 0.52 : i < 3 ? 0.235 : 0.153;
      o.scale.setScalar(size);
      const x = sign * (0.5 - d) * (advanced ? 97 : 125);
      o.position
        .set(
          x / narrow,
          (i - 2) * 3.1 + Math.sin(age * 0.31 + i) * 1.96,
          (advanced ? -32 : -54) - i * 8 + 9 * Math.sin(d * PI),
        )
        .sub(local);
      if (earth) o.position.add(new V(-23, -9, 0));
      if (!advanced && !earth) o.position.y += i % 2 ? 9 : -6;
      o.rotation.set(0.12, sign * (1.12 + d * 0.64), 0.25 * sign, "YXZ");
      const threshold = (near.visible ? 119 : 108) * size;
      near.visible = o.position.lengthSq() < threshold * threshold;
      far.visible = !near.visible;
    }
  }
  update.train = train;
  update.cargo = cargo;
  return update;
}
export function wreckage(scene, sprite) {
  const bits = group(scene);
  const spark = sprite(bits, 0xff8226, 0, 0, 0, 12);
  const debris = Array.from({ length: 94 }, (_, i) => {
    const w = 0.06 + 0.52 * Math.random() ** 3;
    const o = box(
      bits,
      i % 5 === 0 ? amber : i % 3 === 0 ? white : i % 2 ? hull : iron,
      0,
      0,
      0,
      w,
      w * 0.52,
      w * 0.16,
    );
    const v = new V().randomDirection().multiplyScalar(1 + Math.random() * 5);
    v.z += 1.46;
    return { o, v };
  });
  return (s, ship, camera) => {
    bits.visible = s.phase === "crash";
    if (!bits.visible) return;
    ship.visible = false;
    const t = s.t;
    bits.position.copy(ship.position);
    spark.scale.setScalar(4 + 16 * Math.min(t, 1));
    spark.material.opacity = clamp(1.05 - t * 0.91);
    for (const { o, v } of debris) {
      o.position.copy(v).multiplyScalar(Math.log(1 + t * 2) * 0.94);
      o.rotation.set(v.z * t, v.x * t, v.y * t);
    }
    camera.position.z += Math.min(5, t * 1.75);
    camera.rotateZ(Math.sin(47 * t) * 0.046 * Math.exp(-t * 3));
  };
}
