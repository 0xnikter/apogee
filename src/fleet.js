import { leviathan } from "./shipyard.js";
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
  clamp,
} from "./models.js";

const amber = glowColor(0xff9d48),
  port = glowColor(0x99ecff),
  hull = mat(0x566373, 0.55, 0.37),
  iron = mat(0x283544, 0.48, 0.41);
function glowColor(color) {
  return new T.MeshBasicMaterial({ color });
}
export function citadel(sprite) {
  const g = group(),
    spine = group(g);
  // Segmented, counter-rotating habitat belts around a vertical foundry.
  for (let i = 0; i < 18; i++) {
    const h = i - 8.5,
      r = 0.4 + 2.55 * Math.exp(-h * h * 0.041);
    cyl(
      spine,
      i % 2 ? hull : iron,
      0,
      h * 0.64,
      0,
      r,
      0.63,
      r * (1 - h * 0.033),
      12,
    );
    if (i % 3 === 0)
      cyl(spine, amber, 0, h * 0.64 + 0.23, 0, r + 0.12, 0.057, r + 0.12, 12);
    for (let j = 0; j < 12; j++) {
      let a = group(spine);
      a.rotation.y = (TAU * (j + 0.5)) / 12;
      box(a, (j + i) % 3 ? iron : hull, 0, h * 0.64, r, r * 0.34, 0.57, 0.42);
      if ((j + 2 * i) % 5 === 0)
        box(a, port, 0, h * 0.64 + 0.09, r + 0.22, 0.15, 0.034, 0.02);
    }
  }
  for (let sign of [-1, 1]) {
    const b = group(g, 0, sign * 1.72, 0);
    for (let r of [5.33, 6.85, 7.36])
      ring(
        b,
        r === 6.85 ? amber : hull,
        0,
        0,
        0,
        r,
        r === 6.85 ? 0.061 : 0.14,
        96,
      ).rotation.x = PI / 2;
    for (let i = 0; i < 80; i++) {
      const a = group(b);
      a.rotation.y = (i * TAU) / 80;
      const h = 0.55 + 0.19 * Math.sin(i * 3.1);
      box(a, iron, 0, 0, 6.4, 0.455, h, 1.9);
      box(a, i % 3 ? hull : alloy, 0, sign * h * 0.54, 6.35, 0.391, 0.16, 1.48);
      box(a, i % 4 ? amber : port, 0, 0.03, 7.374, 0.36, 0.065, 0.09);
      if (i % 10 === 0) {
        box(a, hull, 0, 0, 4, 0.78, 0.59, 6);
        box(a, black, 0, 0, 7.1, 1.3, 1.7, 1.42);
        for (let n = 0; n < 3; n++)
          box(a, amber, 0, 0.13 * n, 7.83, 0.92, 0.035, 0.075);
        cyl(a, alloy, 0, sign * 1.2, 7, 0.1, 1.58, 0.035, 6);
        ball(a, red, 0, sign * 2, 7, 0.082);
      } else {
        for (let n = 0; n < 3; n++) {
          const ht = 0.15 + Math.abs(Math.sin(i * 27 + n * 15)) * 1.12;
          box(
            a,
            n === 1 ? hull : iron,
            -0.135 + n * 0.135,
            sign * (h * 0.51 + ht * 0.5),
            5.99 + n * 0.27,
            0.114,
            ht,
            0.21,
          );
          box(
            a,
            port,
            -0.135 + n * 0.135,
            sign * (h * 0.51 + ht * 0.84),
            6.105 + n * 0.27,
            0.08,
            0.019,
            0.016,
          );
        }
      }
    }
    batch(b);
    b.userData.spin = 0.048 * sign;
  }
  for (let j = 0; j < 7; j++) {
    const pole = group(spine);
    pole.rotation.y = (j * TAU) / 7;
    cyl(pole, iron, 0, 0, 2.52, 0.56, 6, 0.45, 8);
    box(pole, amber, 0, 0, 3.075, 0.082, 3, 0.04);
  }
  batch(spine);
  sprite(g, 0xff6824, 0, 0, 3.34, 6);
  return g;
}
export function fleet(scene, gate, sat, sprite) {
  const train = group(scene),
    small = group(scene),
    cargo = leviathan(sprite);
  const escort = Array.from({ length: 6 }, (_, i) => {
    const a = cargo.clone();
    small.add(a);
    return a;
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
      const o = escort[i],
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
