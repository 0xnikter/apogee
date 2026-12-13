import * as T from "three";

// The mechanics are real articulated meshes. Each rigid part shares the
// port's weathered plating atlas and is baked down to two material passes.
const dark = 0x20232b,
  trim = 0x414457,
  chrome = 0xb3babf,
  bronze = 0x9d6943,
  enamel = 0xece3cd,
  orange = 0xf3631f,
  aqua = 0x10928c,
  claret = 0xb92533,
  lens = 0x1aefaff,
  lamp = 0x1ffe595,
  red = 0x1ff4532,
  ink = 0x10131c;
const pi = Math.PI;
const front = [pi / 2, 0, 0],
  side = [0, 0, pi / 2];
function gimbal(parent, shape, x, y, z) {
  const g = shape.assemble();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function eye(b, x, y, z, r, color = lens) {
  b.drum(dark, x, y, z, r * 1.16, r * 0.75, r * 1.18, 20, front);
  b.drum(bronze, x, y, z + 0.38 * r, r * 1.19, r * 0.18, r * 1.19, 20, front);
  b.drum(ink, x, y, z + 0.52 * r, r, r * 0.18, r, 20, front);
  b.ring(color, x, y, z + 0.65 * r, r * 0.81, r * 0.075, 22, [0, 0, 0]);
  b.sphere(0x13444e, x, y, z + 0.64 * r, 0.67 * r, 0.67 * r, 0.29 * r);
  b.sphere(
    color,
    x - 0.14 * r,
    y + 0.13 * r,
    z + 0.9 * r,
    0.26 * r,
    0.26 * r,
    0.08 * r,
  );
  b.sphere(0x1ffffff, x + 0.28 * r, y + 0.31 * r, z + 0.86 * r, 0.117 * r);
}
function strut(b, p, q, r, coat) {
  b.rod(trim, ...p, ...q, r * 0.74);
  const a = p.map((n, i) => n * 0.84 + q[i] * 0.16);
  const c = p.map((n, i) => n * 0.29 + q[i] * 0.71);
  b.rod(coat, ...a, ...c, r);
  b.rod(
    chrome,
    a[0] - 0.67 * r,
    a[1],
    a[2] + r * 0.49,
    q[0] - 0.67 * r,
    q[1],
    q[2] + r * 0.49,
    r * 0.18,
  );
  b.sphere(dark, ...q, r * 1.06);
}
export function mechanic(fabric) {
  const g = new T.Group(),
    b = fabric.make();
  g.name = "Switch • service mechanic";
  for (const s of [-1, 1]) {
    const x = s * 0.205;
    b.drum(trim, x, 0.098, 0, 0.152, 0.153, 0.127, 8);
    b.box(dark, x, 0.063, 0.071, 0.27, 0.11, 0.44);
    b.sphere(aqua, x, 0.11, 0.127, 0.148, 0.104, 0.21);
    b.box(bronze, x, 0.145, 0.22, 0.236, 0.056, 0.092);
    strut(b, [x, 0.16, -0.043], [x * 1.15, 0.59, 0.071], 0.106, enamel);
    strut(b, [x * 1.15, 0.59, 0.071], [x * 0.69, 1.08, -0.028], 0.127, aqua);
    b.drum(bronze, x * 1.15, 0.59, 0.071, 0.082, 0.268, 0.082, 12, side);
    b.box(enamel, x * 1.15, 0.598, 0.17, 0.157, 0.17, 0.062, [0.21, 0, 0]);
    b.rod(bronze, s * 0.12, 1.13, 0, s * 0.218, 1.5, 0.03, 0.044);
    b.rod(chrome, s * 0.14, 1.18, 0.076, s * 0.086, 1.49, 0.14, 0.026);
    b.box(trim, s * 0.238, 1.107, -0.036, 0.166, 0.223, 0.275, [
      0,
      0.07 * s,
      0.24 * s,
    ]);
    b.box(orange, s * 0.248, 1.125, 0.107, 0.136, 0.17, 0.053);
    b.drum(bronze, s * 0.17, 1.51, -0.22, 0.109, 0.575, 0.105, 12);
    b.drum(dark, s * 0.17, 1.77, -0.22, 0.116, 0.061, 0.116, 12);
  }
  b.drum(dark, 0, 1.088, 0, 0.23, 0.22, 0.245, 8);
  for (let i = 0; i < 6; i++)
    b.drum(
      i % 2 ? chrome : dark,
      0,
      1.18 + i * 0.052,
      0,
      0.128,
      0.041,
      0.134,
      12,
    );
  b.drum(aqua, 0, 1.585, 0, 0.219, 0.299, 0.346, 8);
  b.drum(bronze, 0, 1.738, 0, 0.353, 0.051, 0.335, 8);
  b.box(dark, 0, 1.611, 0.259, 0.297, 0.191, 0.047);
  for (let i = 0; i < 5; i++)
    b.box(
      i === 2 ? lamp : chrome,
      0,
      1.549 + i * 0.031,
      0.289,
      0.218,
      0.012,
      0.017,
    );
  b.drum(trim, 0, 1.816, 0, 0.105, 0.23, 0.11, 12);
  b.drum(claret, 0, 1.791, 0, 0.221, 0.067, 0.256, 13);
  b.box(claret, 0.134, 1.481, 0.27, 0.068, 0.62, 0.03, [0.1, 0, 0.26]);
  g.add(b.assemble());
  const h = fabric.make();
  h.drum(aqua, 0, 0, 0, 0.175, 0.273, 0.284, 8);
  h.box(ink, 0, 0.04, 0.183, 0.471, 0.205, 0.152, [0.082, 0, 0]);
  h.drum(enamel, 0, 0.158, 0, 0.325, 0.075, 0.271, 10);
  h.drum(aqua, 0, 0.223, 0, 0.277, 0.075, 0.173, 10);
  h.box(aqua, 0, 0.152, 0.189, 0.626, 0.063, 0.343, [-0.11, 0, 0]);
  eye(h, -0.112, 0.045, 0.244, 0.092);
  eye(h, 0.115, 0.045, 0.243, 0.071, lamp);
  for (const s of [-1, 1]) {
    h.drum(orange, 0.287 * s, 0.046, -0.036, 0.114, 0.095, 0.089, 12, side);
    h.box(trim, 0.25 * s, -0.067, 0.079, 0.077, 0.179, 0.154, [
      0.46,
      0,
      0.22 * s,
    ]);
  }
  h.rod(dark, -0.315, 0.09, -0.02, -0.349, 0.579, -0.131, 0.013);
  h.rod(enamel, -0.322, 0.148, -0.033, -0.331, 0.282, -0.064, 0.028);
  h.sphere(red, -0.349, 0.579, -0.131, 0.032);
  const head = gimbal(g, h, 0, 2, 0);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = fabric.make();
    a.sphere(trim, 0, 0, 0, 0.173);
    a.drum(enamel, s * 0.038, 0.03, 0, 0.191, 0.21, 0.152, 10);
    a.drum(orange, s * 0.038, -0.049, 0, 0.199, 0.042, 0.199, 10);
    strut(a, [0, 0, 0], [s * 0.109, -0.373, -0.016], 0.088, aqua);
    a.drum(chrome, s * 0.11, -0.37, -0.017, 0.09, 0.241, 0.081, 10, side);
    const arm = gimbal(g, a, 0.405 * s, 1.683, 0);
    const f = fabric.make();
    strut(f, [0, 0, 0], [0, -0.303, 0.135], 0.116, enamel);
    f.box(trim, 0, -0.383, 0.185, 0.179, 0.149, 0.153, [0.26, 0, 0]);
    for (let i = -1; i < 2; i++) {
      f.rod(chrome, i * 0.063, -0.41, 0.2, i * 0.068, -0.516, 0.249, 0.029);
      f.rod(dark, i * 0.068, -0.516, 0.249, i * 0.051, -0.551, 0.292, 0.028);
    }
    f.rod(orange, -s * 0.079, -0.34, 0.235, -s * 0.131, -0.413, 0.31, 0.043);
    const hand = gimbal(arm, f, s * 0.11, -0.37, -0.017);
    arms.push({ arm, hand, s });
  }
  return {
    g,
    update(t, look) {
      head.rotation.y =
        T.MathUtils.clamp(look, -1.15, 1.15) + 0.116 * Math.sin(t * 1.92);
      head.rotation.z = 0.116 * Math.sin(t * 1.6);
      head.rotation.x = 0.13 + 0.14 * Math.sin(t * 2.7);
      for (const { arm, hand, s } of arms) {
        const wave = s < 0 ? Math.pow(0.5 + 0.5 * Math.sin(t * 1.24), 3) : 0;
        arm.rotation.z = s * (0.166 + wave * 1.14);
        arm.rotation.x = -0.181 + 0.15 * Math.sin(t * 2 + s);
        hand.rotation.x = -0.42 - 0.27 * Math.cos(t * 2.56 + s) - wave * 1.57;
        hand.rotation.z = s * wave * (0.51 + 0.26 * Math.cos(t * 9));
      }
    },
  };
}
export function crawler(fabric) {
  const b = fabric.make(),
    g = new T.Group();
  g.name = "Brass • recovery crawler";
  b.drum(trim, 0, 0.64, 0, 0.546, 0.269, 0.667, 10);
  b.drum(claret, 0, 0.864, 0, 0.694, 0.235, 0.498, 10);
  b.drum(enamel, 0, 0.993, 0, 0.496, 0.05, 0.472, 10);
  b.drum(dark, 0, 1.044, 0, 0.377, 0.092, 0.35, 12);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * pi) / 3,
      x = Math.sin(a),
      z = Math.cos(a);
    const ankle = [x * 1.073, 0.136, z * 1.073];
    strut(
      b,
      [x * 0.479, 0.587, z * 0.479],
      [x * 0.898, 0.898, z * 0.898],
      0.126,
      bronze,
    );
    strut(b, [x * 0.898, 0.898, z * 0.898], ankle, 0.137, claret);
    b.drum(dark, ankle[0], 0.075, ankle[2], 0.163, 0.118, 0.15, 8);
    b.box(orange, x * 0.57, 0.937, z * 0.57, 0.178, 0.073, 0.071, [0, a, 0]);
    b.sphere(lamp, x * 0.627, 0.786, z * 0.627, 0.04);
  }
  const h = fabric.make();
  h.drum(bronze, 0, 0, 0, 0.344, 0.189, 0.316, 10);
  h.box(ink, 0, 0.132, 0.095, 0.678, 0.29, 0.447);
  h.drum(claret, 0, 0.297, 0, 0.436, 0.152, 0.246, 8);
  eye(h, 0, 0.126, 0.31, 0.156, lamp);
  for (const s of [-1, 1]) {
    h.sphere(red, s * 0.231, 0.14, 0.306, 0.047);
    h.rod(chrome, s * 0.24, 0.25, 0, s * 0.396, 0.538, -0.129, 0.026);
    h.sphere(chrome, s * 0.396, 0.538, -0.129, 0.06);
  }
  g.add(b.assemble());
  const head = gimbal(g, h, 0, 1.164, 0);
  return {
    g,
    update(t, look) {
      head.rotation.y = 0.77 * Math.sin(t * 0.846) + 0.44 * look;
      head.position.y = 1.22 + 0.106 * Math.cos(t * 2.19);
    },
  };
}
export function scout(fabric) {
  const g = new T.Group(),
    b = fabric.make();
  g.name = "Mote • wing scout";
  b.sphere(ink, 0, 0, 0, 0.49, 0.313, 0.376, 24);
  b.drum(orange, 0, 0.159, 0, 0.495, 0.161, 0.381, 12);
  b.drum(enamel, 0, 0.265, 0, 0.401, 0.12, 0.231, 12);
  b.drum(trim, 0, 0.331, 0, 0.219, 0.039, 0.127, 12);
  b.sphere(aqua, 0, 0.339, 0, 0.13, 0.066, 0.132);
  b.drum(orange, 0, -0.201, 0, 0.292, 0.176, 0.459, 12);
  b.drum(trim, 0, -0.331, 0, 0.203, 0.13, 0.267, 12);
  b.ring(lens, 0, -0.405, 0, 0.18, 0.036, 17);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) * pi) / 5;
    b.box(
      i % 2 ? chrome : dark,
      0.414 * Math.sin(a),
      0.218,
      0.414 * Math.cos(a),
      0.108,
      0.061,
      0.035,
      [0, a, 0],
    );
  }
  for (const s of [-1, 1]) {
    eye(
      b,
      s * 0.145,
      0.01,
      0.355,
      s === -1 ? 0.124 : 0.089,
      s < 0 ? lens : lamp,
    );
    b.rod(bronze, s * 0.376, 0.053, 0.015, s * 0.681, 0.11, -0.016, 0.087);
    b.drum(dark, s * 0.701, 0.102, -0.019, 0.303, 0.155, 0.31, 12);
    b.drum(enamel, s * 0.701, 0.147, -0.019, 0.324, 0.095, 0.288, 12);
    b.drum(trim, s * 0.701, 0.201, -0.019, 0.225, 0.043, 0.245, 12);
    b.ring(lens, s * 0.701, 0.021, -0.019, 0.249, 0.031, 20);
    b.drum(lens, s * 0.701, 0.216, -0.019, 0.096, 0.03, 0.089, 12);
    b.box(orange, s * 0.831, 0.247, -0.293, 0.135, 0.38, 0.286, [
      0.66,
      0.08 * s,
      s * -0.34,
    ]);
    b.sphere(s < 0 ? red : lamp, s * 0.907, 0.414, -0.23, 0.045);
    b.rod(trim, s * 0.245, -0.236, 0.091, s * 0.423, -0.476, 0.197, 0.036);
    b.sphere(bronze, s * 0.424, -0.48, 0.192, 0.066);
    for (const j of [-1, 1])
      b.rod(
        chrome,
        s * 0.426,
        -0.47,
        0.183,
        s * 0.416 + j * 0.058,
        -0.563,
        0.266,
        0.022,
      );
    b.sphere(lens, s * 0.17, 0, -0.344, 0.073, 0.04, 0.027);
  }
  g.add(b.assemble());
  return g;
}

function supplies(b, x, z, h, side) {
  // Fuel cart with manifolds, compression ribs, chromed lines and a tool tray.
  b.box(dark, x, h + 0.19, z, 1.76, 0.22, 1.18);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      b.drum(
        trim,
        x + s * 0.712,
        h + 0.193,
        z + t * 0.612,
        0.187,
        0.134,
        0.187,
        14,
        front,
      );
      b.drum(
        bronze,
        x + s * 0.712,
        h + 0.193,
        z + t * 0.684,
        0.081,
        0.039,
        0.081,
        10,
        front,
      );
    }
    const a = x + s * 0.44;
    b.drum(enamel, a, h + 0.926, z, 0.39, 1.22, 0.393, 16);
    b.sphere(enamel, a, h + 1.53, z, 0.387, 0.173, 0.387);
    for (const dy of [0.427, 0.524, 1.244, 1.46])
      b.drum(dy > 1 ? orange : trim, a, h + dy, z, 0.407, 0.071, 0.407, 16);
    b.drum(trim, a, h + 1.755, z, 0.134, 0.18, 0.144, 9);
    b.ring(claret, a, h + 1.878, z, 0.153, 0.022, 14);
    b.box(dark, a, h + 0.944, z + 0.397, 0.385, 0.31, 0.043);
    for (let i = 0; i < 4; i++)
      b.box(
        i === 2 ? lamp : bronze,
        a - 0.138 + i * 0.09,
        h + 0.978,
        z + 0.428,
        0.058,
        0.143,
        0.026,
      );
    b.rod(bronze, a, h + 1.724, z, x + side * 1.12, h + 1.724, z, 0.039);
    b.rod(
      trim,
      x + side * 1.12,
      h + 1.724,
      z,
      x + side * 1.12,
      h + 0.25,
      z,
      0.046,
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = x + side * (1.59 + (i % 2) * 1.12),
      u = h + 0.357 + (i >> 1) * 0.766;
    b.box([bronze, trim, aqua, orange][i], a, u, z, 0.98, 0.69, 1.07);
    for (const d of [-1, 1]) {
      b.box(dark, a + d * 0.36, u, z, 0.079, 0.733, 1.1);
      b.box(enamel, a, u + 0.234 * d, z + 0.545, 0.81, 0.039, 0.043);
    }
    b.box(dark, a, u, z + 0.546, 0.296, 0.127, 0.04);
  }
}
function servicePod(b, x, y, z, q) {
  // A turbine on a folding stand with exposed inner shaft and concentric vanes.
  b.drum(trim, x, y, z, 1.236, 3.54, 1.142, 24, front);
  b.drum(q, x, y, z, 1.344, 2.9, 1.27, 24, front);
  for (let i = 0; i < 4; i++)
    b.drum(
      i === 3 ? enamel : bronze,
      x,
      y,
      z + 1.6 - i * 0.94,
      1.377,
      0.146,
      1.37,
      24,
      front,
    );
  for (let k = 0; k < 16; k++) {
    const a = (k * pi) / 8,
      dx = Math.sin(a),
      dy = Math.cos(a);
    b.box(
      k % 4 ? chrome : bronze,
      x + dx * 0.683,
      y + dy * 0.683,
      z + 1.797,
      0.171,
      0.791,
      0.112,
      [0, 0.28, -a - 0.28],
    );
    b.rod(
      ink,
      x + dx * 1.306,
      y + dy * 1.306,
      z + 1.442,
      x + dx * 1.389,
      y + dy * 1.389,
      z - 1.42,
      0.041,
    );
    b.sphere(chrome, x + dx * 1.17, y + dy * 1.17, z + 1.85, 0.055);
  }
  b.drum(dark, x, y, z + 1.835, 0.327, 0.282, 0.312, 16, front);
  b.drum(bronze, x, y, z + 2, 0.316, 0.25, 0.135, 16, front);
  b.ring(enamel, x, y, z + 1.716, 1.183, 0.156, 24, [0, 0, 0]);
  b.ring(ink, x, y, z + 1.747, 1.013, 0.061, 22, [0, 0, 0]);
  for (const s of [-1, 1])
    for (const a of [-1, 1]) {
      b.rod(
        orange,
        x + s * 1.036,
        y - 0.46,
        z + a * 1.12,
        x + s * 1.492,
        y - 2.37,
        z + a * 1.12,
        0.126,
      );
      b.box(trim, x + s * 1.46, y - 2.27, z + a * 1.12, 0.53, 0.26, 0.54);
    }
}
function shadows() {
  const size = 64,
    data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const k = i * 4;
    const r = Math.hypot((i % size) - 31.5, (i >> 6) - 31.5) / 32;
    data[k] = data[k + 1] = data[k + 2] = 255;
    data[k + 3] = 255 * Math.max(0, 1 - r * r) ** 2;
  }
  const tex = new T.DataTexture(data, 64, 64);
  tex.needsUpdate = true;
  tex.magFilter = T.LinearFilter;
  const material = new T.MeshBasicMaterial({
    map: tex,
    color: 0x28120a,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const quad = new T.PlaneGeometry(1, 1).rotateX(-pi / 2);
  return (g, x, y, z, w, d) => {
    const m = new T.Mesh(quad, material);
    m.position.set(x, y + 0.045, z);
    m.scale.set(w, 1, d);
    g.add(m);
    return m;
  };
}
export function depot(parent, fabric, terrain, planet, places) {
  const dust = planet === "dust";
  const shadow = shadows();
  const cast = [],
    obstacles = [];
  const point = new T.Vector3(),
    goal = new T.Vector3(),
    perch = new T.Vector3();
  const m = mechanic(fabric),
    r = crawler(fabric);
  function put(actor, x, z, dir, scale = 1) {
    const y = terrain.height(x, z);
    actor.g.rotation.y = dir;
    actor.g.position.set(x, y, z);
    actor.g.scale.setScalar(scale);
    parent.add(actor.g);
    shadow(parent, x, y, z, scale * 2.7, scale * 1.87);
    cast.push({ actor, dir });
    obstacles.push({ x, y, z, top: y + scale * 1.65, r: 0.54 * scale });
  }
  // Deck mechanics at all fifteen stops. The two articulations are reused
  // as a pair on each concourse, clear of the main approach and stairs.
  const decks = [];
  for (const [i, p] of places.entries()) {
    const s = i % 2 ? 1 : -1;
    const g = new T.Group();
    g.position.set(p.x + s * 14.64, p.y + 0.019, p.z - 3.72);
    g.rotation.y = -s * 1.18;
    const worker = i % 2 ? m.g.clone() : r.g.clone();
    g.add(worker);
    shadow(g, 0, 0, 0, 2.12, 1.72);
    parent.add(g);
    decks.push(g);
  }

  let scoutRoot, shade;
  const bay = new T.Group();
  if (dust) {
    parent.add(bay);
    bay.name = "Caldera • preflight bay";
    put(m, -6.02, -4.08, 1.11, 1.13);
    put(r, 6.17, -5.22, -0.92, 1.07);
    const tools = fabric.make();
    for (const s of [-1, 1]) {
      const x = 8.09 * s,
        z = s < 0 ? -8.73 : -9.03,
        h = terrain.height(x, z);
      supplies(tools, x, z, h, s);
      obstacles.push({
        x: x + s * 1.1,
        y: h - 0.82,
        z,
        top: h + 1.88,
        r: 1.75,
      });
      shadow(bay, x + s * 0.91, h, z, 6, 2.53);
      for (let j = 0; j < 2; j++) {
        const c = s * (10.14 + j * 1.48),
          d = -14.4 - j * 7.72,
          k = terrain.height(c, d);
        servicePod(tools, c, k + 2.35, d, j ? aqua : orange);
        obstacles.push({ x: c, y: k - 0.45, z: d, top: k + 3.74, r: 2.08 });
        shadow(bay, c, k, d, 5.55, 7.53);
      }
      // Stand lights and an electrical umbilical hanging over the workshop.
      for (let i = 0; i < 3; i++) {
        const d = -4.15 - i * 11.59,
          u = 12 * s,
          h = terrain.height(u, d);
        tools.drum(trim, u, h + 2.091, d, 0.17, 5.51, 0.128, 10);
        tools.drum(orange, u, h + 0.35, d, 0.414, 0.79, 0.278, 10);
        tools.drum(bronze, u, h + 4.81, d, 0.31, 0.34, 0.31, 8);
        tools.drum(lamp, u, h + 5.25, d, 0.223, 0.62, 0.22, 10);
        tools.drum(dark, u, h + 5.62, d, 0.299, 0.13, 0.299, 8);
        obstacles.push({ x: u, y: h - 1, z: d, top: h + 5.81, r: 0.36 });
        if (i > 0) {
          const y2 = terrain.height(u, d + 11.59);
          const path = (t) => [
            u,
            h + (y2 - h) * t + 4.764 - 1.53 * Math.sin(pi * t),
            d + t * 11.59,
          ];
          for (let j = 0; j < 18; j++) {
            const start = path(j / 18);
            tools.rod(trim, ...start, ...path((j + 1) / 18), 0.028);
            if (j % 2 === 1) {
              tools.box(
                [orange, enamel, aqua, claret][((j + 1) >> 1) % 4],
                u,
                start[1] - 0.46,
                start[2],
                0.062,
                0.86,
                0.514,
                [0.16, 0, 0.24 * s],
              );
              tools.box(
                lamp,
                u,
                start[1] - 0.118,
                start[2],
                0.067,
                0.06,
                0.584,
              );
            }
          }
        }
      }
    }
    bay.add(tools.assemble());
    scoutRoot = scout(fabric);
    scoutRoot.scale.setScalar(0.79);
    parent.add(scoutRoot);
    shade = shadow(parent, 0, 0, 0, 2.17, 1.68);
  }
  let ready = false;
  function update(pos, t, ship, dt = 0.016) {
    for (const d of decks)
      d.visible = d.position.distanceToSquared(pos) < 95 * 95;
    if (!dust || !ship) return;
    const atBase = pos.x * pos.x + pos.y * pos.y + pos.z * pos.z < 180 * 180;
    bay.visible = atBase;
    const focus = ship.crewView ?? -1;
    for (const { actor, dir } of cast) {
      actor.g.visible = atBase;
      if (atBase) {
        point.copy(pos).sub(actor.g.position);
        actor.update(t, Math.atan2(point.x, point.z) - dir);
      }
    }
    const speed = Math.min(1, Math.abs(ship.speed) / 30);
    const yaw = ship.walker?.yaw ?? ship.yaw;
    const hold = ship.landed || ship.walker;
    const span = hold ? 1.86 : 3.37,
      lead = hold ? 1.14 : 1.2 + speed * 2.21;
    const h = hold ? 1.69 : 1.08 + speed * 0.17;
    goal.set(
      pos.x + span * Math.cos(yaw) + lead * Math.sin(yaw),
      pos.y + h,
      pos.z + span * Math.sin(yaw) - lead * Math.cos(yaw),
    );
    if (focus === 3) goal.set(pos.x + 1.72, pos.y + 0.53, pos.z - 3);
    goal.y = Math.max(terrain.height(goal.x, goal.z) + 1.16, goal.y);
    if (!ready || perch.distanceToSquared(goal) > 625 || focus === 3)
      perch.copy(goal);
    else perch.lerp(goal, 1 - Math.exp(-dt * 12.3));
    ready = true;
    scoutRoot.position.copy(perch);
    scoutRoot.position.y += 0.125 * Math.sin(t * 2.2);
    scoutRoot.rotation.set(
      0.057 * Math.cos(t * 2.4) - speed * 0.23,
      -yaw - 0.31 + 0.3 * Math.sin(t * 1.75),
      0.1 * Math.sin(t * 3.1) + (ship.bank || 0) * 0.62,
      "YXZ",
    );
    if (focus === 3) scoutRoot.rotation.y = 0.27 * Math.sin(t);
    scoutRoot.visible = !ship.respawn && (focus < 0 || focus === 3);
    shade.position.set(
      perch.x,
      terrain.height(perch.x, perch.z) + 0.053,
      perch.z,
    );
    shade.visible = scoutRoot.visible && perch.y - shade.position.y < 5;
  }
  function contact(pos, range) {
    for (const a of obstacles) {
      if (
        pos.y + range > a.y &&
        pos.y - range < a.top &&
        (pos.x - a.x) ** 2 + (pos.z - a.z) ** 2 < (a.r + range) ** 2
      )
        return true;
    }
    return false;
  }
  function portrait(cam, id, t) {
    if (!dust) return;
    const subject = [m.g, r.g, scoutRoot][id];
    const center = subject.position;
    const a = subject.rotation.y + 0.37 * Math.sin(t * 0.51);
    const d = [4.08, 3.8, 2.49][id] * (cam.aspect < 1 ? 1.64 : 1);
    const level = center.y + [1.412, 0.862, 0.025][id];
    cam.position.set(
      center.x + d * Math.sin(a),
      level + 0.31,
      center.z + d * Math.cos(a),
    );
    cam.fov = 42;
    cam.updateProjectionMatrix();
    cam.lookAt(center.x, level, center.z);
  }
  return { update, contact, portrait };
}
