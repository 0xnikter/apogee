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
  mix,
  clamp,
} from "./models.js";

// Curves in metres. +X is the nose, Y is up, the wheel centres sit at Y=0.
function skin(parent, material, nu, nv, point) {
  const xyz = [],
    index = [],
    uv = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      xyz.push(...point(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      const p = i * (nv + 1) + j,
        q = p + nv + 1;
      if (i < nu && j < nv) index.push(p, p + 1, q, q, p + 1, q + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new T.Mesh(g, material);
  parent.add(m);
  return m;
}
function curve(p, m, points, r) {
  const path = new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x)));
  p.add(new T.Mesh(new T.TubeGeometry(path, 24, r, 7, false), m));
}
export function roadster(sky) {
  const car = group(),
    shell = group(car),
    envMap = sky.clone();
  envMap.mapping = T.EquirectangularReflectionMapping;
  sky.onUpdate = () => {
    envMap.needsUpdate = true;
  };
  const paint = new T.MeshPhysicalMaterial({
    color: 0xc30919,
    metalness: 0.48,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    side: T.DoubleSide,
    envMap,
    envMapIntensity: 1.04,
  });
  const chrome = mat(0xbbcad9, 0.68, 0.22);
  const rubber = mat(0x101116, 0.04, 0.82),
    carbon = mat(0x191b21, 0.24, 0.41);
  const glass = new T.MeshPhysicalMaterial({
    color: 0x5d8295,
    roughness: 0.1,
    metalness: 0.34,
    transparent: true,
    opacity: 0.43,
    envMap,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const tinted = new T.MeshStandardMaterial({
    color: 0x112136,
    metalness: 0.77,
    roughness: 0.13,
    envMap,
    envMapIntensity: 1.4,
  });
  const lamps = mat(0x91b3c9, 0.61, 0.18);
  const profile = [
    // x, half width, hood, crest, shoulder, lower lip
    [-1.97, 0.59, 0.36, 0.35, 0.28, 0.05],
    [-1.88, 0.773, 0.415, 0.44, 0.363, -0.11],
    [-1.63, 0.88, 0.396, 0.464, 0.32, -0.157],
    [-1.24, 0.916, 0.407, 0.515, 0.28, -0.189],
    [-0.85, 0.89, 0.41, 0.485, 0.286, -0.2],
    [-0.65, 0.868, 0.386, 0.421, 0.261, -0.2],
    [-0.22, 0.834, 0.351, 0.364, 0.24, -0.2],
    [0.44, 0.823, 0.326, 0.35, 0.234, -0.2],
    [0.78, 0.861, 0.311, 0.416, 0.236, -0.199],
    [1.18, 0.88, 0.25, 0.432, 0.206, -0.18],
    [1.46, 0.851, 0.235, 0.367, 0.138, -0.17],
    [1.72, 0.786, 0.179, 0.241, 0.084, -0.15],
    [1.927, 0.619, 0.133, 0.125, 0.061, -0.12],
    [1.987, 0.42, 0.094, 0.084, 0.063, -0.096],
  ];
  const splines = [1, 2, 3, 4, 5].map(
    (k) => new T.SplineCurve(profile.map((p) => new T.Vector2(p[0], p[k]))),
  );
  function shape(t) {
    const [[x, w], [, hood], [, top], [, mid], [, lip]] = splines.map((s) =>
      s.getPoint(t).toArray(),
    );
    const d = Math.min(Math.abs(x - 1.17), Math.abs(x + 1.18)),
      arch = Math.sqrt(Math.max(0, 0.363 ** 2 - d * d));
    const sill = Math.max(
      lip,
      d < 0.363 ? arch : lip + 0.16 * (1 - clamp((d - 0.363) * 26)),
    );
    return {
      x,
      w,
      hood,
      top: Math.max(top, sill + 0.034),
      mid: Math.max(mid, sill + 0.016),
      sill,
    };
  }
  const coords = Array.from({ length: 241 }, (_, i) => shape(i / 240));
  for (let sign of [-1, 1]) {
    const flank = (t, u) => {
      const { x, w, top, mid, sill } = coords[Math.round(t * 240)];
      const angle = (u * PI) / 2;
      const h =
        top + (mid - top) * Math.sin(angle) ** 2 + (sill - mid) * u ** 5;
      return [
        x,
        h,
        sign *
          w *
          (0.806 +
            0.195 * Math.sin((Math.min(1, u * 1.52) * PI) / 2) -
            0.048 * u ** 4),
      ];
    };
    skin(shell, paint, 240, 15, flank);
    skin(shell, paint, 240, 18, (t, v) => {
      const { x, w, hood, top } = coords[Math.round(t * 240)];
      const inside = clamp(Math.min((x + 0.85) * 16, (0.59 - x) * 18));
      const z = 0.806 * w * (inside * 0.9 + v * (1 - inside * 0.9));
      const f = z / (0.806 * w);
      return [
        x,
        hood + (top - hood) * (0.5 - 0.5 * Math.cos(PI * f ** 1.8)),
        sign * z,
      ];
    });
    for (const x of [-1.18, 1.17]) {
      const tire = group(shell, x, 0, 0.779 * sign);
      const z = sign * 0.12;
      cyl(tire, rubber, 0, 0, 0, 0.325, 0.203, 0.325, 64).rotation.x = PI / 2;
      ring(tire, rubber, 0, 0, sign * 0.08, 0.281, 0.046, 64);
      for (const r of [0.266, 0.3, 0.307])
        ring(tire, carbon, 0, 0, z, r, 0.003, 64);
      ring(tire, chrome, 0, 0, z, 0.238, 0.011, 64);
      cyl(tire, carbon, 0, 0, z * 0.94, 0.23, 0.012, 0.23, 48).rotation.x =
        PI / 2;
      cyl(tire, 0x646773, 0, 0, z * 1.02, 0.185, 0.008, 0.185, 48).rotation.x =
        PI / 2;
      box(tire, paint, -0.124, 0, z * 1.09, 0.064, 0.175, 0.012);
      for (let i = 0; i < 7; i++) {
        const hub = group(tire);
        hub.rotation.z = (i * TAU) / 7;
        for (const m of [-1, 1])
          rod(
            hub,
            chrome,
            [0, 0.034, z * 1.19],
            [m * 0.054, 0.229, z * 1.09],
            0.012,
            6,
          );
        for (let l = 0; l < 3; l++)
          ball(
            hub,
            black,
            Math.sin(0.28 * l) * 0.16,
            Math.cos(0.28 * l) * 0.16,
            z * 1.07,
            0.006,
          );
      }
      cyl(tire, chrome, 0, 0, z * 1.16, 0.058, 0.035).rotation.x = PI / 2;
      ball(tire, carbon, 0, 0, z * 1.37, 0.039, 0.039, 0.008);
    }
    const side = (points, r = 0.006, m = black) =>
      curve(
        shell,
        m,
        points.map(([x, y, z]) => [x, y, z * sign]),
        r,
      );
    side([
      [-0.72, 0.387, 0.804],
      [-0.636, 0.19, 0.85],
      [-0.574, -0.12, 0.813],
      [0.5, -0.116, 0.814],
      [0.708, 0.18, 0.855],
      [0.637, 0.35, 0.797],
    ]);
    side(
      [
        [-0.785, -0.147, 0.82],
        [-0.037, -0.17, 0.838],
        [0.78, -0.149, 0.82],
      ],
      0.038,
      paint,
    );
    side(
      [
        [-0.63, 0.248, 0.858],
        [-0.493, 0.253, 0.852],
      ],
      0.016,
      chrome,
    );
    side(
      [
        [-0.76, 0.18, 0.89],
        [-0.6, 0.096, 0.859],
        [-0.68, -0.08, 0.87],
      ],
      0.031,
      black,
    );
    side(
      [
        [0.51, 0.34, 0.756],
        [0.44, 0.414, 0.912],
      ],
      0.024,
      carbon,
    );
    ball(shell, paint, 0.45, 0.422, 0.942 * sign, 0.097, 0.06, 0.122);
    ball(shell, tinted, 0.389, 0.429, 0.946 * sign, 0.042, 0.044, 0.108);
    const head = group(shell, 1.666, 0.227, 0.585 * sign);
    head.rotation.set(0.18 * sign, 0.33 * sign, -0.46);
    ball(head, carbon, 0, 0, 0, 0.238, 0.049, 0.112);
    ball(head, lamps, 0, 0.015, 0, 0.221, 0.044, 0.092);
    for (const x of [-0.09, 0.048])
      ball(head, led, x, 0.05, 0, 0.049, 0.016, 0.047);
    ball(
      shell,
      black,
      1.899,
      -0.01,
      sign * 0.552,
      0.053,
      0.065,
      0.123,
    ).rotation.y = 0.5 * sign;
    for (let j = 0; j < 2; j++) {
      let z = sign * (0.469 + 0.153 * j);
      ball(shell, carbon, -1.946 + 0.05 * j, 0.226, z, 0.05, 0.083, 0.086);
      ball(shell, red, -1.963 + 0.05 * j, 0.226, z, 0.041, 0.067, 0.068);
      ring(shell, chrome, -2.0 + 0.05 * j, 0.226, z, 0.066, 0.005).rotation.y =
        PI / 2;
    }
    const seat = group(shell, -0.559, 0.335, 0.347 * sign);
    ball(seat, black, 0, 0, 0, 0.139, 0.361, 0.251).rotation.z = 0.22;
    ball(seat, black, -0.089, 0.247, 0, 0.096, 0.177, 0.167);
    side(
      [
        [-0.827, 0.384, 0.664],
        [-0.767, 0.671, 0.604],
        [-0.768, 0.723, 0.364],
        [-0.761, 0.718, 0.015],
      ],
      0.043,
      carbon,
    );
  }
  for (let i of [0, 240]) {
    const { x, w, hood, sill } = coords[i];
    skin(shell, paint, 22, 10, (t, v) => [
      x,
      (hood - sill) * v + sill,
      (t - 0.5) * w * 1.91,
    ]);
  }
  ball(shell, black, 1.977, -0.022, 0, 0.043, 0.083, 0.411);
  for (let i = 0; i < 3; i++)
    box(shell, carbon, 2.018, -0.054 + i * 0.032, 0, 0.008, 0.009, 0.708);
  box(shell, alloy, 1.939, 0.14, 0, 0.032, 0.006, 0.102);
  box(shell, alloy, 1.913, 0.149, 0, 0.048, 0.006, 0.018);
  box(shell, black, 0, -0.17, 0, 3.54, 0.057, 1.37);
  box(shell, black, -0.116, 0.233, 0, 1.384, 0.078, 1.317);
  ball(shell, carbon, 0.404, 0.34, 0, 0.204, 0.09, 0.665);
  for (let i = 0; i < 7; i++)
    box(
      shell,
      carbon,
      0.852 + 0.048 * i,
      0.32 - 0.0078 * i,
      0,
      0.022,
      0.009,
      0.73,
    );
  const screen = (t, v) => [
    0.728 - 0.63 * v - 0.155 * (t * 2 - 1) ** 2,
    0.302 + 0.473 * v - 0.028 * (t * 2 - 1) ** 2,
    (t - 0.5) * (1.488 - 0.16 * v),
  ];
  skin(shell, glass, 30, 12, screen);
  for (let i of [0, 1]) {
    curve(
      shell,
      carbon,
      [0, 0.25, 0.5, 0.75, 1].map((t) => screen(t, i)),
      0.021,
    );
    curve(
      shell,
      paint,
      [0, 0.5, 1].map((t) => screen(i, t)),
      0.036,
    );
  }
  const pilot = group(shell, -0.298, 0.435, 0.352);
  ball(pilot, white, 0, 0, 0, 0.172, 0.252, 0.18);
  ball(pilot, white, -0.016, 0.251, 0, 0.16, 0.174, 0.159);
  ring(pilot, black, -0.024, 0.157, 0, 0.137, 0.014).rotation.x = PI / 2;
  ball(pilot, tinted, 0.069, 0.26, 0, 0.116, 0.122, 0.148);
  ball(pilot, white, 0.08, 0.173, 0, 0.078, 0.045, 0.112);
  ring(pilot, carbon, 0.502, 0.006, 0, 0.15, 0.016).rotation.y = 1.28;
  for (let j of [-1, 1]) {
    const elbow = [0.134, -0.076, j * 0.225],
      hand = [0.482, 0.032, j * 0.146];
    rod(pilot, white, [0, 0.063, j * 0.127], elbow, 0.067, 16);
    rod(pilot, white, elbow, hand, 0.055, 16);
    ball(pilot, white, ...elbow, 0.068);
    ball(pilot, black, ...hand, 0.067);
    rod(
      pilot,
      black,
      [0.346, -0.009, j * 0.176],
      [0.397, 0.006, j * 0.164],
      0.057,
    );
  }
  batch(shell);
  car.scale.setScalar(1.59);
  return car;
}
