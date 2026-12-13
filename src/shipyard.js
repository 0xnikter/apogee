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
  bitmap,
  sign,
} from "./models.js";

// Longitudinal stations describe a watertight, bevelled hull.
// Each frame is [z, half beam, half height, vertical offset, lateral offset].
function loft(p, m, frames, n = 10) {
  const pos = [],
    uv = [],
    tri = [];
  frames.forEach(([z, w, h, y = 0, x = 0], i) => {
    for (let j = 0; j <= n; j++) {
      const a = (TAU * (j + 0.5)) / n;
      pos.push(x + w * Math.cos(a), y + h * Math.sin(a), z);
      uv.push(j / n, i / (frames.length - 1));
      const b = i * (n + 1) + j,
        d = b + n + 1;
      if (j < n && i < frames.length - 1)
        tri.push(b, b + 1, d, b + 1, d + 1, d);
    }
  });
  for (let i = 1; i < n - 1; i++) {
    const k = (frames.length - 1) * (n + 1);
    tri.push(0, i + 1, i, k, k + i, k + i + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  p.add(new T.Mesh(geo, m));
}
const silver = mat(0xb9c6cf, 0.51, 0.31),
  iron = mat(0x282f3e, 0.58, 0.36),
  oxide = mat(0xcc4614, 0.42, 0.3),
  amber = glow(0xff9f43);
let plate;
function armor() {
  if (!plate) {
    const map = bitmap(1024, 1024, (c, w, h) => {
      c.fillStyle = "#293645";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 8; i++) {
          const x = i * 128,
            y = j * 64;
          c.fillStyle = "hsl(213 13% " + (44 + 26 * Math.random()) + "%)";
          c.fillRect(x + 1, y + 1, 126, 62);
          c.fillStyle = "#1d233155";
          c.fillRect(x + 9, y + 10, 18 + 72 * Math.random(), 3);
          c.fillStyle = "#a5adbf";
          c.fillRect(x + 3, y + 3, 122, 1);
          if ((i + j) % 5 === 0)
            for (let k = 0; k < 8; k++) {
              c.fillStyle = "#222a35";
              c.fillRect(x + k * 7 + 58, y + 32, 4, 19);
            }
          for (let k = 0; k < 8; k++) {
            c.fillStyle = k % 2 ? "#05090e2d" : "#eef5ff33";
            c.fillRect(x + Math.random() * 124, y + Math.random() * 62, 1, 29);
          }
        }
      for (let i = 0; i < 52000; i++) {
        c.fillStyle = Math.random() > 0.5 ? "#11172129" : "#f3fcff1e";
        c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    });
    plate = new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.036,
      metalness: 0.4,
      roughness: 0.43,
      flatShading: true,
    });
  }
  return plate;
}
function drive(parent, haze, x, y, z, r, fire = false) {
  const e = group(parent, x, y, z);
  e.scale.setScalar(r);
  for (const [d, b, t, m] of [
    [-0.95, 1.26, 0.79, iron],
    [-0.48, 1.02, 0.16, silver],
    [-0.33, 1.13, 0.14, oxide],
    [-0.16, 1.04, 0.22, iron],
    [0, 1.07, 0.08, silver],
    [0.05, 0.84, 0.05, fire ? amber : led],
  ]) {
    cyl(e, m, 0, 0, d, b, t, b, 24).rotation.x = PI / 2;
  }
  for (let i = 0; i < 16; i++) {
    let a = group(e);
    a.rotation.z = (TAU * i) / 16;
    box(a, i % 2 ? dark : iron, 0, 1.057, -0.24, 0.215, 0.1, 0.38);
    box(a, i % 3 ? alloy : oxide, 0, 1.242, -0.97, 0.086, 0.084, 0.7);
  }
  for (let r of [0.44, 0.73, 0.92]) ring(e, white, 0, 0, 0.08, r, 0.027, 32);
  haze(parent, fire ? 0xff4920 : 0x268bff, x, y, z + r * 0.5, 7.6 * r);
  haze(parent, fire ? 0xffaf68 : 0xc2ffff, x, y, z + r * 0.3, 3.8 * r);
}
function packed(g) {
  const lights = [];
  g.traverse((n) => {
    if (n.isSprite) lights.push(n);
  });
  lights.forEach((n) => g.attach(n));
  batch(g);
  g.add(...lights);
  return g;
}
export function interceptor(sprite, foe = false) {
  const g = group(),
    paint = foe ? iron : armor(),
    trim = foe ? oxide : silver;
  loft(
    g,
    paint,
    [
      [-3.9, 0.075, 0.075],
      [-3.32, 0.32, 0.222],
      [-1.42, 0.66, 0.391],
      [-0.71, 0.78, 0.53],
      [0.5, 0.922, 0.55],
      [1.94, 0.76, 0.448],
      [2.46, 0.56, 0.331],
    ],
    12,
  );
  loft(
    g,
    iron,
    [
      [-2.65, 0.18, 0.11, 0.21],
      [-1.1, 0.55, 0.42, 0.45],
      [0.11, 0.6, 0.35, 0.48],
      [1.6, 0.33, 0.15, 0.45],
    ],
    12,
  );
  loft(
    g,
    mat(foe ? 0x8e2010 : 0x183a54, 0.63, 0.1),
    [
      [-2.2, 0.165, 0.096, 0.391],
      [-1.12, 0.51, 0.433, 0.487],
      [-0.26, 0.55, 0.4, 0.52],
      [0.26, 0.4, 0.26, 0.575],
    ],
    16,
  );
  for (const z of [-1.22, -0.31]) {
    ring(g, iron, 0, 0.51, z, 0.511, 0.03).scale.y = 0.82;
  }
  for (let i of [-1, 1]) {
    const boom = group(g);
    boom.scale.x = i;
    loft(
      boom,
      paint,
      [
        [-1.43, 0.24, 0.14, 0.012, 0.67],
        [-0.62, 0.65, 0.182, 0.02, 0.932],
        [1.85, 1.86, 0.122, -0.16, 2.14],
        [2.4, 0.74, 0.071, -0.214, 2.86],
        [2.64, 0.081, 0.047, -0.2, 3.59],
      ],
      8,
    );
    loft(
      boom,
      trim,
      [
        [0.28, 0.13, 0.06, 0.172, 1.7],
        [1.86, 0.49, 0.108, -0.052, 3.39],
        [2.77, 0.066, 0.09, -0.18, 3.96],
      ],
      6,
    );
    loft(
      boom,
      iron,
      [
        [-1.15, 0.188, 0.18, 0.1, 1.416],
        [-0.52, 0.397, 0.407, 0.07, 1.492],
        [1.39, 0.443, 0.392, 0.11, 1.94],
        [2.05, 0.378, 0.329, 0.19, 2.04],
      ],
      10,
    );
    loft(
      boom,
      paint,
      [
        [-0.87, 0.08, 0.19, 0.211, 1.45],
        [0.01, 0.324, 0.263, 0.27, 1.634],
        [1.34, 0.309, 0.228, 0.3, 1.96],
      ],
      8,
    );
    loft(
      boom,
      trim,
      [
        [0.28, 0.071, 0.044, 0.32, 1.71],
        [1.39, 0.096, 0.56, 0.619, 2.083],
        [2.53, 0.031, 0.2, 1.2, 2.43],
      ],
      6,
    );
    rod(boom, foe ? red : led, [1.72, 0.397, 0.34], [2.416, 1.35, 2.5], 0.025);
    rod(boom, oxide, [0.52, 0.329, -1.69], [0.85, 0.44, 0.31], 0.069);
    rod(boom, trim, [0.63, 0.346, -1.26], [1, 0.145, 1.43], 0.04);
    for (let j = 0; j < 11; j++) {
      box(
        boom,
        iron,
        0.46,
        0.535 - j * 0.008,
        0.43 + j * 0.101,
        0.22,
        0.076,
        0.061,
      ).rotation.z = -0.34;
      box(
        boom,
        j % 3 ? alloy : amber,
        0.93,
        0.061,
        0.41 + j * 0.122,
        0.164,
        0.1,
        0.056,
      );
    }
    drive(g, sprite, i * 2.035, 0.162, 2.18, 0.347, foe);
    drive(g, sprite, i * 0.389, 0.014, 2.49, 0.304, foe);
    ball(g, i < 0 ? red : led, i * 3.91, -0.129, 2.57, 0.052);
    sprite(g, i < 0 ? 0xff3040 : 0x38f8ff, i * 3.91, -0.129, 2.57, 0.56);
  }
  if (foe) {
    ball(g, red, 0, 0, -3.93, 0.19);
    sprite(g, 0xff3d16, 0, 0, -4, 2.3);
  }
  return packed(g);
}
export function leviathan(sprite) {
  const g = group(),
    plate = armor();
  loft(
    g,
    iron,
    [
      [-14, 0.92, 0.44],
      [-11, 1.48, 0.93],
      [-7, 1.94, 1.68],
      [3, 2.41, 2.11],
      [7.6, 2.06, 2.21],
      [11, 1.9, 1.4],
    ],
    12,
  );
  for (let i = 0; i < 12; i++) {
    const z = -10 + i * 1.63,
      r = 1.6 + Math.min(i * 0.21, 1.08);
    loft(
      g,
      i % 4 === 0 ? iron : plate,
      [
        [z, r * 0.93, r * 0.66],
        [z + 0.22, r, r * 0.79],
        [z + 1.21, r * 1.013, r * 0.79],
        [z + 1.49, r * 0.93, r * 0.68],
      ],
      10,
    );
    for (let j = 0; j < 8; j++) {
      const a = group(g, 0, 0, z);
      a.rotation.z = (TAU * j) / 8;
      box(a, iron, 0, r * 0.78, 0.83, 0.47, 0.21, 1.55);
      for (let k = 0; k < 4; k++)
        box(
          a,
          k === 0 ? amber : led,
          0,
          r * 0.78 + 0.12,
          0.26 + k * 0.32,
          0.24,
          0.037,
          0.089,
        );
    }
  }
  for (const i of [-1, 1]) {
    const b = group(g);
    b.scale.x = i;
    loft(
      b,
      plate,
      [
        [-11.89, 0.115, 0.22, 0.18, 1.25],
        [-7.51, 0.64, 0.59, 0.63, 1.88],
        [-3, 0.68, 0.5, 0.75, 2.48],
        [6, 1.02, 0.86, 0.473, 3.4],
        [10.23, 0.74, 0.66, 0.214, 3.66],
      ],
      10,
    );
    for (let j = 0; j < 9; j++) {
      let z = -7.55 + j * 1.49;
      rod(b, alloy, [1.81, -0.6, z], [3.17, 0.77, z + 0.87], 0.079);
      rod(b, hullMat(), [2.05, 1.09, z], [3.038, -0.5, z + 0.75], 0.096);
      if (j % 2 === 0) box(b, oxide, 2.86, 0.83, z, 0.48, 0.52, 1.1);
    }
    for (let j = 0; j < 4; j++) {
      const tube = group(b, 2.61, -1.02, -4.8 + j * 3.42);
      cyl(tube, j === 1 ? oxide : silver, 0, 0, 0, 0.654, 2.79).rotation.x =
        PI / 2;
      for (let n of [-1, 1]) {
        ball(tube, iron, 0, 0, 1.38 * n, 0.64, 0.64, 0.422);
        ring(tube, black, 0, 0, 0.98 * n, 0.655, 0.063, 24);
      }
    }
    drive(g, sprite, i * 3.62, 0.21, 10.72, 0.84);
    drive(g, sprite, i * 1.54, -1.31, 11.42, 0.891);
    drive(g, sprite, i * 1.49, 1.29, 11.32, 0.92);
  }
  drive(g, sprite, 0, 0, 11.93, 1.06);
  loft(
    g,
    plate,
    [
      [1.31, 0.68, 0.19, 1.88],
      [3.55, 0.98, 1.17, 2.74],
      [4.612, 0.78, 0.88, 2.642],
    ],
    8,
  );
  box(g, iron, 0, 3.62, 3.79, 3.11, 0.6, 1.414);
  box(g, led, 0, 3.75, 3.78, 3.18, 0.093, 1.49);
  for (let i = -1; i <= 1; i++)
    cyl(g, silver, i * 0.57, 4.173, 3.72, 0.071, 1.55 - i * 0.3, 0.031, 7);
  return packed(g);
}
function hullMat() {
  return mat(0x515e66, 0.55, 0.39);
}
