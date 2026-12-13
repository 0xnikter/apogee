import * as T from "three";
import {
  group,
  bitmap,
  cyl,
  box,
  rod,
  batch,
  white,
  alloy,
  led,
  red,
  mat,
  black,
  PI,
  TAU,
  clamp,
} from "./models.js";

// Lower tessellation on details smaller than a wheel lug. Keep long, curved
// panels smooth, and reserve the finest circles for the wheels and visor.
function ball(p, m, x, y, z, w, h = w, d = w) {
  const r = Math.max(w, h, d);
  const n = r < 0.03 ? 8 : r < 0.099 ? 12 : r < 0.231 ? 18 : 24;
  const mesh = new T.Mesh(new T.SphereGeometry(1, n, n / 2), mat(m));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  p.add(mesh);
  return mesh;
}
function ring(p, m, x, y, z, r, w, n = 32) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(r, w, w < 0.016 ? 4 : 7, Math.min(n, 48)),
    mat(m),
  );
  mesh.position.set(x, y, z);
  p.add(mesh);
  return mesh;
}
function disc(p, m, x, y, z, r, n = 6) {
  const mesh = new T.Mesh(new T.CircleGeometry(r, n), mat(m));
  mesh.position.set(x, y, z);
  mesh.rotation.y = z < 0 ? PI : 0;
  p.add(mesh);
  return mesh;
}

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
    color: 0xd90715,
    metalness: 0.612,
    roughness: 0.193,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    side: T.DoubleSide,
    envMap,
    envMapIntensity: 1.18,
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
  const lamps = mat(0x748ea9, 0.56, 0.13);
  const marker = new T.MeshBasicMaterial({ color: 0xff9a34 });
  const redGlass = new T.MeshStandardMaterial({
    color: 0xab0716,
    emissive: 0x9d080e,
    metalness: 0.37,
    roughness: 0.18,
  });
  const kevlar = mat(0x282e37, 0.2, 0.624),
    stitch = mat(0x8f2f25, 0.21, 0.69);
  const treadMap = bitmap(512, 96, (ctx, w, h) => {
    ctx.fillStyle = "#262830";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#0c1015";
    ctx.lineWidth = 2.3;
    for (let i = 0; i < 48; i++) {
      const x = (w * i) / 48;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 6, 21);
      ctx.lineTo(x + 7, 37);
      ctx.lineTo(x + 4, 55);
      ctx.lineTo(x - 3, 72);
      ctx.lineTo(x, 96);
      ctx.stroke();
    }
    for (let y of [15, 34, 62, 81]) ctx.fillRect(0, y, w, 1.8);
    ctx.fillStyle = "#08090c";
    for (let y of [16, 35, 63, 82]) ctx.fillRect(0, y, w, 2.1);
  });
  const compound = new T.MeshStandardMaterial({
    map: treadMap,
    bumpMap: treadMap,
    bumpScale: 0.013,
    roughness: 0.81,
  });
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
      cyl(
        tire,
        carbon,
        0,
        0,
        -0.139 * sign,
        0.357,
        0.079,
        0.357,
        40,
      ).rotation.x = PI / 2;
      cyl(tire, compound, 0, 0, 0, 0.325, 0.203, 0.325, 52).rotation.x = PI / 2;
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
          disc(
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
      for (let j = 0; j < 5; j++) {
        const a = (j * TAU) / 5;
        disc(
          tire,
          chrome,
          0.03 * Math.cos(a),
          0.03 * Math.sin(a),
          z * 1.445,
          0.0054,
        );
      }
      disc(tire, chrome, 0, 0, z * 1.47, 0.014, 12);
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
    side(
      [
        [1.509, -0.153, 0.732],
        [1.767, -0.15, 0.713],
        [1.945, -0.119, 0.53],
        [1.996, -0.094, 0.12],
      ],
      0.016,
      carbon,
    );
    side(
      [
        [1.529, 0.176, 0.784],
        [1.702, 0.113, 0.746],
        [1.83, 0.087, 0.692],
      ],
      0.011,
      marker,
    );
    side(
      [
        [-1.935, 0.293, 0.647],
        [-1.844, 0.302, 0.77],
        [-1.736, 0.29, 0.813],
      ],
      0.013,
      redGlass,
    );
    side(
      [
        [-1.899, 0.411, 0.505],
        [-1.704, 0.42, 0.562],
        [-1.191, 0.446, 0.559],
        [-0.918, 0.44, 0.535],
      ],
      0.006,
      carbon,
    );
    side(
      [
        [-0.7, 0.34, 0.793],
        [-0.512, 0.34, 0.751],
        [0.305, 0.31, 0.716],
        [0.654, 0.341, 0.714],
      ],
      0.009,
      chrome,
    );
    side(
      [
        [-0.727, -0.188, 0.828],
        [0.137, -0.199, 0.825],
        [0.721, -0.183, 0.827],
      ],
      0.015,
      carbon,
    );
    side(
      [
        [-1.942, -0.044, 0.62],
        [-1.756, -0.119, 0.762],
        [-1.61, -0.135, 0.798],
      ],
      0.015,
      carbon,
    );
    const head = group(shell, 1.666, 0.227, 0.585 * sign);
    head.rotation.set(0.18 * sign, 0.33 * sign, -0.46);
    ball(head, carbon, 0, 0, 0, 0.238, 0.049, 0.112);
    ball(head, lamps, 0, 0.015, 0, 0.221, 0.044, 0.092);
    for (const x of [-0.09, 0.048]) {
      ball(head, carbon, x, 0.052, 0, 0.066, 0.021, 0.063);
      ring(head, chrome, x, 0.069, 0, 0.048, 0.005, 20).rotation.x = PI / 2;
      ball(head, led, x, 0.066, 0, 0.039, 0.016, 0.037);
    }
    ball(head, marker, 0.158, 0.046, 0.021 * sign, 0.034, 0.012, 0.02);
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
      ball(shell, redGlass, -1.963 + 0.05 * j, 0.226, z, 0.041, 0.067, 0.068);
      ring(
        shell,
        red,
        -2.004 + 0.05 * j,
        0.226,
        z,
        0.048,
        0.008,
        20,
      ).rotation.y = PI / 2;
      ring(shell, chrome, -2.0 + 0.05 * j, 0.226, z, 0.066, 0.005).rotation.y =
        PI / 2;
    }
    const seat = group(shell, -0.559, 0.335, 0.347 * sign);
    ball(seat, black, 0, 0, 0, 0.139, 0.361, 0.251).rotation.z = 0.22;
    ball(seat, black, -0.089, 0.247, 0, 0.096, 0.177, 0.167);
    for (let b of [-1, 1]) {
      const z = sign * 0.347 + b * 0.157;
      curve(
        shell,
        kevlar,
        [
          [-0.734, 0.68, z],
          [-0.496, 0.48, z],
          [-0.417, 0.329, z],
          [-0.018, 0.269, z],
        ],
        0.022,
      );
      curve(
        shell,
        stitch,
        [
          [-0.732, 0.704, z],
          [-0.48, 0.481, z],
          [-0.376, 0.337, z],
        ],
        0.006,
      );
    }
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
  // Rear fascia and diffuser, plus a small custom registration plate.
  rod(shell, carbon, [-0.76, 0.716, -0.043], [-0.76, 0.716, 0.043], 0.043);
  curve(
    shell,
    paint,
    [
      [-1.896, 0.424, -0.554],
      [-1.934, 0.408, 0],
      [-1.896, 0.424, 0.554],
    ],
    0.026,
  );
  curve(
    shell,
    redGlass,
    [
      [-1.96, 0.367, -0.17],
      [-1.973, 0.367, 0],
      [-1.96, 0.367, 0.17],
    ],
    0.012,
  );
  ball(shell, paint, -1.839, -0.033, 0, 0.141, 0.129, 0.711);
  ball(shell, carbon, -1.802, -0.12, 0, 0.178, 0.068, 0.66);
  for (let i = -3; i <= 3; i++)
    box(
      shell,
      carbon,
      -1.733,
      -0.171,
      0.167 * i,
      0.481,
      0.071,
      0.013,
    ).rotation.z = -0.106;
  box(shell, carbon, -1.974, 0.131, 0, 0.031, 0.196, 0.396);
  const plateMap = bitmap(512, 256, (c, w, h) => {
    c.fillStyle = "#c6ced5";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#142d54";
    c.textAlign = "center";
    c.font = "bold 32px Arial";
    c.fillText("LOW EARTH ORBIT", w / 2, 44);
    c.font = "bold 95px Arial";
    c.fillText("APOGEE", w / 2, 163);
    c.fillRect(53, 195, 406, 4);
  });
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.368, 0.178),
    new T.MeshStandardMaterial({ map: plateMap }),
  );
  plate.rotation.y = -PI / 2;
  plate.position.set(-1.992, 0.131, 0);
  shell.add(plate);
  for (let i = -5; i <= 5; i++) {
    box(shell, carbon, -1.057, 0.412, i * 0.057, 0.193, 0.011, 0.028);
  }
  box(shell, carbon, -0.101, 0.259, 0, 0.839, 0.084, 0.162);
  box(shell, kevlar, -0.019, 0.31, 0.009, 0.246, 0.019, 0.143);
  for (let i = 0; i < 4; i++)
    box(
      shell,
      i === 2 ? led : chrome,
      -0.104 + 0.059 * i,
      0.322,
      0,
      0.029,
      0.01,
      0.038,
    );
  box(shell, black, 0.216, 0.396, 0.033, 0.063, 0.133, 0.216).rotation.z =
    -0.31;
  box(shell, tinted, 0.181, 0.401, 0.033, 0.012, 0.104, 0.179).rotation.z =
    -0.31;
  for (let z of [0.206, 0.355, 0.504]) {
    cyl(shell, carbon, 0.211, 0.429, z, 0.081, 0.084, 0.081, 22).rotation.z =
      PI / 2;
    ring(shell, chrome, 0.164, 0.429, z, 0.057, 0.006, 20).rotation.y = PI / 2;
    rod(shell, led, [0.151, 0.427, z], [0.151, 0.46, z + 0.027], 0.004, 5);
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
  curve(
    shell,
    chrome,
    [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const [x, y, z] = screen(t, 1);
      return [x + 0.009, y + 0.009, z];
    }),
    0.008,
  );
  const pilot = group(shell, -0.298, 0.435, 0.352);
  ball(pilot, white, 0, 0, 0, 0.172, 0.252, 0.18);
  ball(pilot, white, -0.016, 0.251, 0, 0.16, 0.174, 0.159);
  ring(pilot, black, -0.024, 0.157, 0, 0.137, 0.014).rotation.x = PI / 2;
  ball(pilot, tinted, 0.069, 0.26, 0, 0.116, 0.122, 0.148);
  for (let side of [-1, 1]) {
    curve(
      pilot,
      kevlar,
      [
        [0.084, 0.15, 0.123 * side],
        [0.159, 0.064, 0.071 * side],
        [0.172, -0.031, 0.057 * side],
      ],
      0.015,
    );
    ball(pilot, alloy, -0.004, 0.243, 0.153 * side, 0.052, 0.059, 0.014);
    ball(pilot, black, -0.001, 0.243, 0.162 * side, 0.04, 0.045, 0.009);
  }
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
