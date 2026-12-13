import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const PI = Math.PI,
  TAU = PI * 2,
  V = T.Vector3,
  clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
  mix = (a, b, t) => a + (b - a) * t;
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  p?.add(g);
  g.position.set(x, y, z);
  return g;
}
const materials = new Map();
export function mat(color, metalness = 0.17, roughness = 0.49) {
  if (color?.isMaterial) return color;
  const key = [color, metalness, roughness].join();
  if (!materials.has(key))
    materials.set(
      key,
      new T.MeshStandardMaterial({ color, roughness, metalness }),
    );
  return materials.get(key);
}
export const glow = (color) => new T.MeshBasicMaterial({ color });
function mesh(p, geo, col, x = 0, y = 0, z = 0) {
  let m = new T.Mesh(geo, mat(col));
  m.position.set(x, y, z);
  p.add(m);
  return m;
}
export const box = (p, c, x, y, z, w, h, d) =>
  mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (p, c, x, y, z, r, h, rt = r, n = 32) =>
  mesh(p, new T.CylinderGeometry(rt, r, h, n), c, x, y, z);
export const ball = (p, c, x, y, z, r, w = r, d = r) => {
  let b = mesh(p, new T.SphereGeometry(1, 28, 16), c, x, y, z);
  b.scale.set(r, w, d);
  return b;
};
export const ring = (p, c, x, y, z, r, w, n = 48) =>
  mesh(p, new T.TorusGeometry(r, w, 8, n), c, x, y, z);
export function rod(p, c, a, b, r = 0.04, n = 8) {
  const d = new V(...b).sub(new V(...a)),
    m = d
      .clone()
      .multiplyScalar(0.5)
      .add(new V(...a)),
    o = cyl(p, c, ...m.toArray(), r, d.length(), r, n);
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize());
  return o;
}
export function batch(g) {
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert(),
    sets = new Map();
  g.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if (!sets.has(o.material)) sets.set(o.material, []);
    sets.get(o.material).push(geo);
  });
  g.clear();
  sets.forEach((v, m) => {
    mesh(g, mergeGeometries(v), m);
    v.forEach((x) => x.dispose());
  });
  return g;
}
export function bitmap(w, h, paint) {
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  paint(e.getContext("2d"), w, h);
  const t = new T.CanvasTexture(e);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const labels = {};
export function sign(
  p,
  text,
  x,
  y,
  z,
  w,
  h,
  bg = "#111827",
  fg = "#ffffff",
  rot = 0,
) {
  const key = text + bg + fg;
  const m = (labels[key] ??= new T.MeshBasicMaterial({
    map: bitmap(512, 96, (ctx, W, H) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = fg;
      ctx.font = "bold 54px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, W / 2, H / 2, 470);
    }),
  }));
  const b = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  b.rotation.z = rot;
  return b;
}
export const panel = new T.MeshStandardMaterial({
  map: bitmap(512, 512, (c) => {
    c.fillStyle = "#0c1128";
    c.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32)
      for (let y = 0; y < 512; y += 16) {
        c.fillStyle =
          "hsl(" +
          (224 + Math.random() * 12) +
          ",52%," +
          (23 + Math.random() * 15) +
          "%)";
        c.fillRect(x + 1, y + 1, 30, 15);
      }
    c.fillStyle = "#c1a17f";
    for (let i = 0; i < 512; i += 128) c.fillRect(i, 0, 2, 512);
  }),
  metalness: 0.25,
  roughness: 0.36,
});
export const white = 0xe6e6e3,
  alloy = 0x9ca5b0,
  dark = 0x131b29,
  gold = 0xc9974a,
  black = 0x090b0f,
  orange = 0xe66b24,
  led = glow(0xa6ecff),
  red = glow(0xff3529);
export function capsule(id) {
  const g = group();
  cyl(g, dark, 0, -0.55, 0, 0.68, 1.22);
  cyl(g, id === 2 ? 0x9caa93 : white, 0, -0.55, 0, 0.695, 1.05);
  for (let k = 0; k < 16; k++) {
    const a = group(g);
    a.rotation.y = (k * PI) / 8;
    if (k < 8 && id === 0) box(a, panel, 0, -0.53, 0.692, 0.255, 0.95, 0.016);
    else box(a, alloy, 0, -0.54, 0.695, 0.032, 1, 0.022);
    box(a, dark, 0, -1.12, 0.66, 0.2, 0.1, 0.06);
  }
  cyl(g, alloy, 0, -1.165, 0, 0.54, 0.08);
  cyl(g, black, 0, -1.22, 0, 0.33, 0.15, 0.25);
  cyl(g, alloy, 0, -1.31, 0, 0.34, 0.06);
  cyl(g, dark, 0, -1.36, 0, 0.288, 0.042);
  cyl(g, black, 0, -1.391, 0, 0.235, 0.03);
  for (let i = 0; i < 16; i++) {
    let b = group(g);
    b.rotation.y = (i * PI) / 8;
    box(b, i % 2 ? alloy : dark, 0, -1.197, 0.427, 0.094, 0.035, 0.126);
    cyl(b, dark, 0, -1.145, 0.584, 0.055, 0.084);
    cyl(b, alloy, 0, -1.197, 0.584, 0.038, 0.028);
    if (i % 4 === 0) box(b, led, 0, -1.15, 0.68, 0.087, 0.042, 0.043);
  }
  for (let r of [0.22, 0.32, 0.5, 0.66])
    ring(g, alloy, 0, -(r > 0.4 ? 1.17 : 1.368), 0, r, 0.012).rotation.x =
      PI / 2;

  if (id === 2) {
    ball(g, 0x737871, 0, 0.36, 0, 0.599, 0.62, 0.599);
    ball(g, 0xb1b5b5, 0, 1, 0, 0.48, 0.45, 0.48);
    cyl(g, alloy, 0, 1.45, 0, 0.21, 0.17);
  } else {
    cyl(g, white, 0, 0.1, 0, 0.735, 0.15);
    cyl(
      g,
      id === 1 ? alloy : white,
      0,
      0.58,
      0,
      0.738,
      0.86,
      id === 1 ? 0.26 : 0.423,
    );
    cyl(g, dark, 0, 1.035, 0, id === 1 ? 0.26 : 0.42, 0.072, 0.37);
    cyl(g, white, 0, 1.115, 0, 0.37, 0.09, 0.3);
    for (let i = 0; i < 4; i++) {
      let b = group(g);
      b.rotation.y = (i * PI) / 2;
      box(b, dark, 0, 0.675, 0.53, 0.27, 0.25, 0.06).rotation.x = -0.36;
      for (let j of [-1, 1]) {
        ball(b, dark, j * 0.28, 0.19, 0.644, 0.095, 0.16, 0.052);
        ball(b, alloy, j * 0.28, 0.205, 0.676, 0.056, 0.075, 0.039);
      }
    }
  }
  for (let i of [-1, 1]) {
    if (id === 0) {
      box(g, white, 0.7 * i, -0.75, 0, 0.14, 0.76, 0.045);
      continue;
    }
    for (let j of id === 1 ? [-1, 1] : [1]) {
      let p = group(g);
      p.rotation.y = id === 1 ? (j * PI) / 4 : 0;
      rod(p, alloy, [0, -0.54, 0], [3 * i, -0.54, 0], 0.06);
      for (let k = 0; k < 3; k++)
        box(p, panel, i * (1.4 + k * 0.85), -0.48, 0, 0.82, 0.055, 1.2);
    }
  }
  return batch(g);
}
export function launchModel(id) {
  const g = group(),
    lower = group(g),
    upper = group(g),
    boost = [],
    r = [0.425, 0.65, 0.59][id],
    burn = [];
  const wrap = (h, l, c, a = r, b = a, p = lower) =>
    cyl(p, c, 0, h + l / 2, 0, a, l, b, 48);
  wrap(-6.8, 8.7, id === 1 ? 0xda6521 : id === 2 ? 0x667474 : white);
  wrap(-7, 0.37, dark, r * 1.04);
  wrap(1.9, 1.16, id === 0 ? dark : id === 1 ? 0xd66623 : orange);
  wrap(3.06, 2.08, white, r, r, upper);
  wrap(5.14, 1.13, white, r, r * 0.53, upper);
  wrap(6.27, 0.13, dark, r * 0.53, r * 0.45, upper);
  wrap(6.4, 0.43, white, r * 0.45, 0.09, upper);
  if (id) wrap(6.83, 0.92, white, 0.055, 0.03, upper);
  for (let i = 0; i < 4; i++) {
    const p = group(upper);
    p.rotation.y = (PI / 2) * i;
    box(p, dark, 0, 5.74, r * 0.746, r * 0.37, 0.263, 0.061).rotation.x = -0.19;
    box(p, alloy, 0.12, 4.06, r * 0.96, 0.018, 1.76, 0.019);
  }
  for (let i of [3.1, 3.27, 4.82, 4.97, 5.13])
    wrap(i, 0.022, i === 4.97 ? black : alloy, r + 0.016, r + 0.016, upper);
  if (!id)
    for (let i = 0; i < 12; i++) {
      let p = group(upper);
      p.rotation.y = (PI / 6) * i;
      box(p, alloy, 0, 4.93, r + 0.02, 0.044, 0.083, 0.01);
    }
  for (let j = 0; j < 20; j++) {
    const y = -6.66 + j * 0.48;
    if (j % 4 === 0 || j > 16 || j < 3)
      wrap(y, 0.03, id === 1 ? 0x84472e : alloy, r + 0.009);
  }
  for (let i = 0; i < 4; i++) {
    const a = group(lower);
    a.rotation.y = (i * PI) / 2;
    box(a, id === 1 ? orange : alloy, 0, -2, r, 0.032, 8, 0.03);
    if (!id) {
      box(a, dark, 0, -5.78, r + 0.065, 0.12, 2.35, 0.095).rotation.x = -0.081;
      box(a, black, 0, 1.63, r + 0.05, 0.19, 0.55, 0.09);
    }
  }
  for (const i of [-1, 1]) {
    let s = group(lower);
    s.rotation.y = i < 0 ? PI : 0;
    if (id !== 1)
      sign(
        s,
        id ? "P O C K O C M O C" : "S P A C E X",
        0,
        -1,
        r + 0.018,
        2.32,
        0.29,
        id ? "#667474" : "#eeeef1",
        "#0d3159",
        -PI / 2,
      );
    if (!id) {
      for (let k = 0; k < 7; k++)
        box(
          s,
          k % 2 ? white : 0xb12e35,
          0,
          0.92 - 0.032 * k,
          r + 0.014,
          0.32,
          0.034,
          0.01,
        );
      box(s, 0x254690, -0.087, 0.872, r + 0.025, 0.154, 0.122, 0.01);
    }
  }
  if (id === 1) sign(upper, "NASA", 0, 4, r + 0.02, 0.8, 0.29, "#2751a6");
  for (let i = 0; i < (id === 2 ? 4 : id === 1 ? 2 : 0); i++) {
    const a = i * (id === 2 ? PI / 2 : PI) + (id === 2 ? 0.35 : 0),
      b = group(g);
    b.rotation.y = a;
    const side = group(b, r + 0.345, 0, 0);
    cyl(side, white, 0, -3.47, 0, 0.364, 6.93, id === 1 ? 0.364 : 0.274);
    cyl(side, white, 0, 0.64, 0, id === 1 ? 0.364 : 0.276, 1.29, 0.032);
    cyl(side, id === 1 ? dark : orange, 0, -6.67, 0, 0.38, 0.55);
    for (let j = 0; j < 7; j++)
      cyl(side, alloy, 0, -6 + j, 0, 0.368 - j * (id === 2 ? 0.012 : 0), 0.044);
    boost.push(batch(b));
  }
  for (let k = 0; k < 9; k++) {
    const a = (k * PI) / 4,
      d = k === 8 ? 0 : r * 0.68;
    cyl(
      lower,
      alloy,
      Math.cos(a) * d,
      -7.12,
      Math.sin(a) * d,
      r * 0.245,
      0.29,
      r * 0.155,
      12,
    );
  }
  cyl(upper, alloy, 0, 2.855, 0, r * 0.78, 0.54, r * 0.52);
  batch(upper);
  batch(lower);
  return { g, lower, upper, boost };
}
export function satellite(military = false) {
  const p = group();
  box(p, alloy, 0, 0, 0, 1.7, 0.34, 0.94);
  box(p, military ? dark : white, 0, 0.12, 0, 1.8, 0.24, 1.15);
  if (military) {
    cyl(p, gold, 0, -0.57, 0, 0.63, 0.94);
    ball(p, alloy, 0, -1, 0, 0.7, 0.19, 0.7);
    rod(p, white, [0, 0, 0], [0, 1.5, 0]);
    ball(p, red, 0, 1.53, 0, 0.1);
  }
  for (let i of [-1, 1]) {
    rod(p, alloy, [0, 0, 0], [i * 4, 0, 0]);
    for (let j = 0; j < 3; j++)
      box(p, panel, i * (1.56 + j * 1.12), 0, 0, 1.09, 0.07, 1.38).rotation.x =
        1.12;
  }
  return batch(p);
}
export function roadster() {
  const car = group(),
    paint = mat(0xce0921, 0.43, 0.21);
  ball(car, paint, 0, 0, 0, 2.47, 0.53, 1.05);
  box(car, paint, 0, -0.19, 0, 4.35, 0.46, 1.91);
  box(car, black, -0.17, 0.46, 0, 2, 0.08, 1.56);
  const glass = mat(0x1e435a, 0.38, 0.15);
  box(car, glass, 0.94, 0.748, 0, 0.06, 0.96, 1.65).rotation.z = 0.82;
  for (let i of [-1, 1]) {
    for (let j of [-1, 1]) {
      let x = i * 1.56,
        z = j * 0.97;
      ball(car, paint, x, 0.01, j * 0.83, 0.71, 0.51, 0.28);
      ring(car, black, x, -0.313, z, 0.39, 0.148);
      cyl(car, alloy, x, -0.313, j * 1.03, 0.31, 0.16).rotation.x = PI / 2;
      for (let k = 0; k < 5; k++)
        box(car, 0x454954, x, -0.313, j * 1.12, 0.031, 0.54, 0.03).rotation.z =
          k * 0.63;
      ball(
        car,
        i > 0 ? led : red,
        i * 2.186,
        0.15,
        j * 0.595,
        0.178,
        0.113,
        0.21,
      );
    }
    rod(car, paint, [1.36, 0.41, i * 0.846], [0.55, 1.105, i * 0.846], 0.052);
    box(car, black, -0.79, 0.65, 0.412 * i, 0.3, 0.78, 0.62).rotation.z = 0.21;
    ball(car, paint, 0.64, 0.59, 1.12 * i, 0.2, 0.094, 0.1);
  }
  box(car, black, 2.325, -0.099, 0, 0.126, 0.21, 0.95);
  ball(car, white, -0.36, 0.839, 0.39, 0.31, 0.44, 0.28);
  ball(car, white, -0.39, 1.336, 0.39, 0.328);
  ball(car, black, -0.202, 1.359, 0.39, 0.21, 0.237, 0.29);
  rod(car, white, [-0.3, 1, 0.65], [0.36, 0.784, 0.654], 0.115);
  return batch(car);
}
export function citadel() {
  const g = group(),
    acid = glow(0xff642a);
  for (let i = 0; i < 3; i++) {
    ring(g, alloy, 0, 0, -i * 0.78, 5 + i * 0.86, 0.34, 12);
    ring(g, acid, 0, 0, 0.336 - i * 0.78, 5 + i * 0.86, 0.047, 12);
  }
  for (let i = 0; i < 72; i++) {
    let b = group(g);
    b.rotation.z = (i * PI) / 36;
    box(b, i % 2 ? dark : alloy, 0, 5.75, -0.78, 0.454, 1.06, 2.23);
    if (i % 3 === 0) box(b, acid, 0, 5.78, 0.42, 0.09, 0.92, 0.19);
    if (i % 9 === 0) {
      box(b, dark, 0, 4, -0.54, 0.32, 5.5, 0.72);
      box(b, alloy, 0, 6.7, -0.65, 0.71, 2.8, 1.8);
    }
  }
  const core = mesh(g, new T.OctahedronGeometry(2), alloy);
  core.scale.y = 1.65;
  ring(g, acid, 0, 0, 0, 2.56, 0.14);
  ball(g, acid, 0, 0, 1.76, 0.66);
  return batch(g);
}
export function enemy() {
  let g = group();
  ball(g, alloy, 0, 0, 0, 0.51, 0.4, 0.82);
  ball(g, red, 0, 0, 0.65, 0.24, 0.14, 0.31);
  for (let s of [-1, 1]) {
    box(g, dark, s * 0.68, 0, 0, 1.39, 0.2, 0.51).rotation.y = s * 0.52;
    box(g, red, s * 1.17, 0, -0.4, 0.09, 0.46, 0.74);
  }
  return batch(g);
}
