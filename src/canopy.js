import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { batch, bitmap } from "./models.js";
import { studioLight } from "./stellar.js";
import { makeRide, disposeRide } from "./rides.js";

const { PI, cos, sin } = Math,
  TAU = 2 * PI;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi));
const V = T.Vector3;
const carbon = 0x1d2129,
  shadow = 0x080c10,
  slate = 0x393e47,
  iron = 0x686f76,
  aluminum = 0xb3b6b8;
const white = 0xf5f9ff,
  amber = 0xff952c,
  aqua = 0x65ddff,
  green = 0x83ffaf,
  red = 0xe33925;
const names = ["KESTREL", "VESPER", "ATLAS"];
// Keep the instrument datum aligned with WATERLINE in surfaces/tide.js.
const tideWaterline = 165;
const submerged = (v) => v.planet === "tide" || v.planet === "pelagos";

// A single atlas for all three active multifunction displays. Refreshing
// at instrument rate avoids a full canvas upload on each animation frame.
function instruments() {
  const map = bitmap(1024, 512, () => {});
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const g = map.image.getContext("2d");
  const paper = "#def7ff",
    cool = "#65dfff",
    sub = "#7ba0be",
    warm = "#ffb356",
    warn = "#ff5d47";
  function type(str, x, y, size, ink = paper, align = "left", weight = 700) {
    g.textAlign = align;
    g.fillStyle = ink;
    g.font = weight + " " + size + "px 'IBM Plex Mono',monospace";
    g.fillText(str, x, y);
  }
  function rect(x, y, w, h, ink) {
    g.fillStyle = ink;
    g.fillRect(x, y, w, h);
  }
  function line(x, y, b, c, width, ink) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(b, c);
    g.lineWidth = width;
    g.strokeStyle = ink;
    g.stroke();
  }
  function arc(x, y, r, start, end, w, c) {
    g.beginPath();
    g.arc(x, y, r, start, end);
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  }
  function outline(path, color, weight = 2) {
    g.beginPath();
    g.moveTo(...path[0]);
    for (let i = 1; i < path.length; i++) g.lineTo(...path[i]);
    g.lineWidth = weight;
    g.strokeStyle = color;
    g.stroke();
  }
  function segments(x, y, width, height, frac, n, c) {
    const gap = width / n;
    for (let i = 0; i < n; i++)
      rect(
        x + gap * i,
        y,
        gap * 0.78,
        height,
        i < Math.round(frac * n) ? c : "#23404c",
      );
  }
  let stamp = "";
  function draw(v, ship, color) {
    const shield = clamp((v.shield ?? 100) / Math.max(1, v.maxShield ?? 100));
    const charge = clamp((v.energy ?? 100) * 0.01);
    const speed = Math.max(0, Math.round(v.speed || 0));
    const altitude = v.altitude == null ? null : Math.round(v.altitude);
    const t = v.time || 0;
    const sea = submerged(v);
    const depth = Math.max(0, Math.round(tideWaterline - (v.y ?? 0)));
    const key = [Math.floor(t * 12), ship, color, altitude == null, sea].join(
      "|",
    );
    if (key === stamp) return;
    stamp = key;
    rect(0, 0, 1024, 512, "#06111a");
    for (let i = 0; i < 512; i += 32) line(0, i, 1024, i, 1, "#122533");
    for (let i = 0; i < 1024; i += 32) line(i, 0, i, 512, 1, "#102633");
    // Forward readout. The bright figures and arc are readable on phones.
    arc(512, 184, 158, PI, TAU, 8, "#1e404e");
    arc(512, 184, 158, PI, PI + PI * clamp(speed / 100), 8, cool);
    for (let i = 0; i <= 40; i++) {
      const a = PI + i * PI * 0.025,
        outer = i % 5 ? 144 : 151;
      line(
        512 + cos(a) * 136,
        184 + sin(a) * 136,
        512 + cos(a) * outer,
        184 + sin(a) * outer,
        3,
        i % 5 ? sub : paper,
      );
    }
    type(speed, 512, 184, 126, paper, "center");
    type("M/S", 512, 231, 31, cool, "center");
    for (const [x, mark, xval, ink] of [
      sea
        ? [37, "DEPTH", clamp(depth / tideWaterline), cool]
        : [37, "SHIELD", shield, shield < 0.28 ? warn : cool],
      [712, "ENERGY", charge, charge < 0.17 ? warm : "#8ff7c2"],
    ]) {
      type(mark, x, 64, 33, sub);
      type(
        mark === "DEPTH" ? depth + " M" : Math.round(xval * 100) + "%",
        x,
        155,
        79,
        ink,
      );
      segments(x, 185, 276, 24, xval, 18, ink);
    }
    // The left repeater shows the local altitude tape or mission time.
    const level = altitude ?? Math.floor(t);
    const time =
      String(Math.floor(t / 60) % 100).padStart(2, "0") +
      ":" +
      String(Math.floor(t % 60)).padStart(2, "0");
    type(
      altitude == null ? "CLOCK" : sea ? "SEABED CLEARANCE" : "ALTITUDE",
      44,
      312,
      30,
      sub,
    );
    type(altitude == null ? time : level + " M", 44, 399, 72, paper);
    for (let i = 0; i < 22; i++) {
      const k = level + i - 11;
      const x = 44 + i * 19;
      line(
        x,
        469,
        x,
        469 - (k % 5 === 0 ? 37 : 16),
        4,
        k % 5 === 0 ? paper : sub,
      );
    }
    outline(
      [
        [236, 422],
        [252, 437],
        [268, 422],
      ],
      warm,
      6,
    );
    rect(36, 486, 420, 2, "#537789");
    // Airframe schematic, colored to match the selected ship.
    const profile = sea
      ? [
          [0, -88],
          [25, -84],
          [43, -47],
          [64, -14],
          [76, 4],
          [126, 52],
          [112, 62],
          [73, 45],
          [70, 65],
          [44, 65],
          [31, 51],
          [53, 86],
          [23, 77],
          [0, 89],
        ]
      : [
          [
            [0, -96],
            [32, -14],
            [76, 15],
            [133, 58],
            [67, 52],
            [51, 83],
            [19, 58],
            [0, 59],
          ],
          [
            [0, -55],
            [25, -18],
            [43, -92],
            [66, -5],
            [125, 63],
            [62, 47],
            [41, 65],
            [0, 86],
          ],
          [
            [0, -97],
            [47, -72],
            [51, -42],
            [91, -60],
            [110, -19],
            [114, 39],
            [81, 72],
            [35, 54],
            [0, 92],
          ],
        ][ship];
    for (let sign of [-1, 1]) {
      const path = profile.map(([x, y]) => [699 + x * sign, 382 + y]);
      outline(path, paper, 4);
      outline(
        [
          [699, 339],
          [699 + 23 * sign, 368],
          [699 + 45 * sign, 425],
        ],
        color,
        7,
      );
      if (sea) {
        arc(699 + 57 * sign, 426, 12, 0, TAU, 4, cool);
        arc(699, 360, 26, 0, TAU, 3, sub);
      } else line(699 + 12 * sign, 385, 699 + 15 * sign, 424, 6, cool);
    }
    type(
      sea ? "DIVE 0" + (ship + 1) : names[ship],
      995,
      321,
      30,
      paper,
      "right",
    );
    type("SYS", 995, 371, 25, sub, "right");
    type(
      shield < 0.28 ? "ALERT" : "ONLINE",
      995,
      411,
      29,
      shield < 0.28 ? warn : "#80ffc1",
      "right",
    );
    segments(848, 444, 148, 12, charge, 11, cool);
    for (let y = 0; y < 512; y += 5) rect(0, y, 1024, 1, "#0011213d");
    map.needsUpdate = true;
  }
  return { map, draw };
}
function labels() {
  return bitmap(1024, 512, (g) => {
    const words = [
      "APOGEE",
      "EJECTION",
      "CANOPY",
      "PWR",
      "MASTER",
      "AVIONICS",
      "LIFT",
      "RCS",
      "NAV",
      "GEAR",
      "ELECTRIC",
      "CABIN",
      "01",
      "02",
      "03",
      "04",
    ];
    g.fillStyle = "#151b22";
    g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 256,
        y = Math.floor(i / 4) * 128;
      g.fillStyle = i === 1 || i === 4 ? "#ffbb5a" : "#cad6de";
      g.font = "bold " + (words[i].length > 5 ? "42" : "56") + "px monospace";
      g.textAlign = "center";
      g.fillText(words[i], x + 128, y + 83, 231);
      if (i === 1 || i === 4)
        for (let k = 0; k < 12; k++)
          g.fillRect(x + 16 + 19 * k, y + 103, 11, 8);
    }
  });
}
function cockpitSurface() {
  const tx = bitmap(256, 256, (g) => {
    g.fillStyle = "#e1e2e4";
    g.fillRect(0, 0, 256, 256);
    let seed = 5;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 15400; i++) {
      g.fillStyle = i % 2 ? "#29374436" : "#ffffff75";
      g.fillRect(rand() * 256, rand() * 256, 1, 1);
    }
    for (let i = 0; i < 94; i++) {
      g.fillStyle = "#15191d38";
      g.fillRect(rand() * 256, rand() * 256, rand() * 17, 0.55);
    }
  });
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  return tx;
}
function fittings(screen) {
  const map = cockpitSurface(),
    legends = labels();
  const shell = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.00126,
    vertexColors: true,
    metalness: 0.43,
    roughness: 0.48,
  });
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.74,
    roughness: 0.293,
  });
  const stripe = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.21,
    roughness: 0.384,
  });
  const led = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const glass = new T.MeshBasicMaterial({ map: screen, toneMapped: false });
  const label = new T.MeshBasicMaterial({
    map: legends,
    color: 0xbbc5d3,
    toneMapped: false,
  });
  const root = new T.Group();
  function mount(parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = new T.Group();
    g.rotation.set(rx, ry, rz, "YXZ");
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function add(parent, geo, mat, color, x = 0, y = 0, z = 0) {
    if (mat.vertexColors) {
      const c = new T.Color(color),
        n = geo.attributes.position.count,
        colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(colors, 3 * i);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    }
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(p, x, y, z, w, h, d, c, mat = shell, r = 0) {
    const geo = r
      ? new RoundedBoxGeometry(w, h, d, 1, r)
      : new T.BoxGeometry(w, h, d);
    return add(p, geo, mat, c, x, y, z);
  }
  function rod(p, start, end, r, c, mat = metal, sides = 8, r2 = r) {
    const d = new V(...end),
      s = new V(...start),
      axis = d.clone().sub(s),
      q = s.add(d).multiplyScalar(0.5);
    const mesh = add(
      p,
      new T.CylinderGeometry(r2, r, axis.length(), sides),
      mat,
      c,
      q.x,
      q.y,
      q.z,
    );
    mesh.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.normalize());
    return mesh;
  }
  function cable(p, points, r, c, mat = metal, steps = 9, n = 7) {
    const curve = new T.CatmullRomCurve3(points.map((q) => new V(...q)));
    return add(p, new T.TubeGeometry(curve, steps, r, n, false), mat, c);
  }
  function face(p, mat, x, y, z, w, h, u, v, du, dv) {
    const panel = new T.PlaneGeometry(w, h);
    const a = panel.attributes.uv;
    for (let i = 0; i < 4; i++)
      a.setXY(i, u + a.getX(i) * du, v + a.getY(i) * dv);
    return add(p, panel, mat, white, x, y, z);
  }
  function tag(p, id, x, y, z, w = 0.107, h = 0.043) {
    face(
      p,
      label,
      x,
      y,
      z,
      w,
      h,
      (id % 4) * 0.25 + 0.004,
      0.75 - Math.floor(id / 4) * 0.25 + 0.006,
      0.242,
      0.238,
    );
  }
  function screw(p, x, y, z, r = 0.0089) {
    rod(p, [x, y, z], [x, y, z + 0.004], r, iron, metal, 8);
    box(
      p,
      x,
      y,
      z + 0.0043,
      r * 1.25,
      r * 0.306,
      0.0019,
      shadow,
      metal,
    ).rotation.z = x * 29 + y * 17;
  }
  function knob(p, x, y, z, r = 0.027, rim = iron) {
    rod(p, [x, y, z], [x, y, z + 0.018], r * 1.27, shadow, shell, 12);
    rod(p, [x, y, z + 0.019], [x, y, z + 0.034], r * 1.05, rim, metal, 12);
    rod(p, [x, y, z + 0.034], [x, y, z + 0.047], r, slate, shell, 12, r * 0.84);
    const stripe = mount(p, x, y, z + 0.048, 0, 0, x * 2 + y * 5);
    box(stripe, 0, r * 0.42, 0, r * 0.184, r * 0.727, 0.002, white, led);
  }
  function key(p, x, y, z, w = 0.046, c = aqua) {
    box(p, x, y, z, w, 0.032, 0.022, slate, shell);
    box(
      p,
      x,
      y + 0.002,
      z + 0.0117,
      w * 0.53,
      0.004,
      0.0015,
      c,
      c === iron ? metal : led,
    );
  }
  // Screen brackets, rubber gaskets and integrated key caps.
  function monitor(p, w, h, u, v, du, dv) {
    box(p, 0, 0, -0.071, w + 0.146, h + 0.128, 0.13, carbon, shell, 0.036);
    box(p, 0, 0, -0.01, w + 0.064, h + 0.064, 0.03, iron, metal, 0.012);
    box(p, 0, 0, 0.001, w + 0.047, h + 0.046, 0.021, shadow, shell, 0.008);
    face(p, glass, 0, 0, 0.0122, w, h, u, v, du, dv);
    for (let sign of [-1, 1]) {
      for (let j of [-1, 1])
        screw(
          p,
          (w * 0.5 + 0.022) * sign,
          (h * 0.5 + 0.022) * j,
          0.009,
          0.0063,
        );
      for (let i = -1; i <= 1; i++)
        key(
          p,
          (w * 0.5 + 0.05) * sign,
          i * 0.062,
          0.001,
          0.025,
          i === 1 ? aqua : iron,
        );
    }
    const n = Math.floor(w / 0.078);
    for (let i = 0; i < n; i++)
      key(
        p,
        (i - (n - 1) * 0.5) * 0.069,
        -0.5 * h - 0.046,
        0.005,
        0.051,
        i % 3 === 0 ? green : iron,
      );
  }
  // A sprung coaming sits behind the forward screen, angled away from glare.
  const main = mount(root, 0, -0.591, -1.043, -0.283);
  box(main, 0, -0.112, -0.191, 1.116, 0.537, 0.325, shadow, shell, 0.069);
  box(main, 0, -0.087, -0.103, 1.062, 0.492, 0.168, slate, shell, 0.054);
  monitor(main, 0.811, 0.22, 0, 0.5, 1, 0.5);
  box(main, 0, 0.183, -0.052, 1.038, 0.052, 0.245, carbon, shell, 0.016);
  box(main, 0, 0.176, 0.075, 1.019, 0.011, 0.014, iron, metal);
  for (let i of [-1, 1]) {
    box(main, 0.394 * i, 0.192, 0.075, 0.178, 0.009, 0.009, white, stripe);
    box(main, 0.472 * i, 0.001, 0.025, 0.013, 0.105, 0.021, shadow, shell);
    for (let k = 0; k < 4; k++) {
      box(
        main,
        (0.323 + 0.032 * k) * i,
        0.209,
        -0.053,
        0.014,
        0.014,
        0.155,
        shadow,
        shell,
      );
    }
    knob(main, 0.407 * i, -0.229, 0.001, 0.031);
    tag(main, i > 0 ? 5 : 3, 0.287 * i, -0.228, -0.017, 0.125, 0.041);
  }
  tag(main, 0, 0, 0.182, 0.087, 0.113, 0.044);
  box(main, 0, -0.245, -0.027, 0.399, 0.093, 0.037, carbon, shell, 0.011);
  for (let i = -2; i < 3; i++)
    key(main, i * 0.064, -0.238, -0.003, 0.049, i === 0 ? amber : iron);
  // Hinge housings, carbon fiber brow, centered combiner base.
  box(root, 0, -0.409, -1.288, 0.613, 0.064, 0.148, slate, shell, 0.017);
  for (let i of [-1, 1]) {
    const brake = mount(root, 0.209 * i, -0.382, -1.245, 0.23, -0.227 * i, 0);
    box(brake, 0, 0, -0.02, 0.21, 0.028, 0.113, shadow, shell, 0.008);
    for (let n = 0; n < 6; n++)
      box(
        brake,
        -0.078 + n * 0.031,
        0.016,
        -0.026,
        0.018,
        0.009,
        0.101,
        iron,
        metal,
      );
    box(brake, 0, -0.003, 0.039, 0.142, 0.004, 0.005, aqua, led);
  }
  box(root, 0, -0.387, -1.221, 0.175, 0.057, 0.091, shadow, shell, 0.012);
  for (let j = 0; j < 4; j++)
    box(
      root,
      -0.042 + 0.028 * j,
      -0.379,
      -1.174,
      0.016,
      0.005,
      0.004,
      j === 3 ? green : iron,
      j === 3 ? led : metal,
    );
  for (let side of [-1, 1]) {
    const wing = mount(
      root,
      0.791 * side,
      -0.564,
      -0.919,
      -0.312,
      -0.581 * side,
      0.064 * side,
    );
    box(wing, 0, -0.16, -0.202, 0.657, 0.663, 0.413, carbon, shell, 0.044);
    box(wing, 0, -0.132, -0.099, 0.619, 0.571, 0.214, slate, shell, 0.023);
    box(wing, 0, 0.194, -0.068, 0.625, 0.053, 0.204, carbon, shell, 0.015);
    box(wing, 0, 0.197, 0.038, 0.562, 0.012, 0.013, iron, metal);
    monitor(wing, 0.395, 0.216, side < 0 ? 0 : 0.5, 0, 0.5, 0.5);
    knob(wing, side * 0.267, 0.126, 0.019, 0.027);
    knob(wing, side * 0.264, -0.131, 0.019, 0.027);
    tag(wing, side > 0 ? 3 : 8, side * 0.265, 0.024, 0.015, 0.082, 0.038);
    for (let k = 0; k < 4; k++) {
      const x = -0.19 + k * 0.125;
      box(wing, x, -0.251, 0.006, 0.118, 0.123, 0.039, carbon, shell, 0.008);
      tag(wing, k + 6, x, -0.217, 0.028, 0.093, 0.043);
      knob(wing, x, -0.274, 0.027, 0.02);
    }
    for (let j = 0; j < 2; j++) {
      const c = j ? amber : aqua;
      box(
        wing,
        side * (0.183 + j * 0.052),
        0.168,
        0.021,
        0.036,
        0.009,
        0.021,
        c,
        led,
      );
    }
    // The lower rails hold the switchgear and two separate side consoles.
    const console = mount(
      root,
      0.716 * side,
      -0.689,
      -0.027,
      -1.173,
      -PI * 0.5 * side,
      0,
    );
    box(console, 0.061, 0, -0.144, 1.116, 0.424, 0.248, slate, shell, 0.032);
    box(console, 0.062, 0, -0.031, 1.018, 0.397, 0.036, carbon, shell, 0.013);
    for (let i = 0; i < 4; i++) {
      const x = -0.317 + i * 0.241;
      box(console, x, 0, -0.007, 0.218, 0.348, 0.022, shadow, shell, 0.008);
      box(console, x, 0, 0.002, 0.209, 0.338, 0.013, slate, shell, 0.009);
      tag(console, 8 + i, x, 0.133, 0.01, 0.163, 0.047);
      for (let k of [-1, 1]) {
        knob(
          console,
          x + k * 0.047,
          0.049,
          0.011,
          0.027,
          k > 0 ? aluminum : iron,
        );
        box(
          console,
          x + k * 0.045,
          -0.065,
          0.017,
          0.043,
          0.088,
          0.017,
          shadow,
          shell,
        );
        rod(
          console,
          [x + k * 0.045, -0.065, 0.022],
          [x + k * 0.045, -0.065 + k * 0.024, 0.061],
          0.0079,
          aluminum,
          metal,
          6,
        );
        key(
          console,
          x + k * 0.045,
          -0.135,
          0.018,
          0.05,
          (k + i) % 2 ? aqua : amber,
        );
      }
    }
    // Reinforced sill, emergency grab handle and canopy locking pin.
    const sidebar = mount(
      root,
      1.018 * side,
      -0.359,
      -0.041,
      0,
      -side * PI * 0.5,
      0,
    );
    box(sidebar, 0, -0.023, -0.081, 1.947, 0.218, 0.223, slate, shell, 0.049);
    box(sidebar, 0, 0.083, -0.061, 1.861, 0.037, 0.13, shadow, shell, 0.012);
    box(sidebar, 0, 0.1, 0.015, 1.892, 0.015, 0.013, iron, metal);
    box(sidebar, 0, 0.047, 0.034, 1.79, 0.019, 0.015, white, stripe);
    for (let i = -3; i <= 3; i++) {
      screw(sidebar, i * 0.254, -0.01, 0.036, 0.014);
      box(
        sidebar,
        i * 0.254,
        -0.078,
        0.038,
        0.125,
        0.017,
        0.014,
        carbon,
        shell,
      );
    }
    for (let i of [-1, 1]) {
      const x = i * 0.49;
      box(sidebar, x, 0.102, -0.017, 0.173, 0.137, 0.114, carbon, shell, 0.014);
      rod(
        sidebar,
        [x, 0.098, 0.033],
        [x, 0.098, 0.071],
        0.046,
        iron,
        metal,
        10,
      );
      rod(
        sidebar,
        [x, 0.098, 0.07],
        [x, 0.098, 0.087],
        0.032,
        carbon,
        shell,
        8,
      );
      screw(sidebar, x, 0.098, 0.087);
    }
    cable(
      sidebar,
      [
        [-0.286, 0.051, 0.041],
        [-0.256, 0.187, 0.055],
        [-0.205, 0.204, 0.059],
        [0.187, 0.204, 0.059],
        [0.237, 0.185, 0.054],
        [0.28, 0.059, 0.046],
      ],
      0.021,
      iron,
      metal,
      18,
    );
    rod(
      sidebar,
      [-0.154, 0.219, 0.061],
      [0.154, 0.219, 0.061],
      0.024,
      white,
      stripe,
      10,
    );
    tag(sidebar, 2, 0, -0.013, 0.044, 0.163, 0.065);
    // Perforated cabin air outlet set into the inner wall above the console.
    box(sidebar, 0, -0.186, 0.042, 1.127, 0.121, 0.043, carbon, shell, 0.018);
    for (let j of [-1, 1]) {
      box(
        sidebar,
        0.32 * j,
        -0.179,
        0.068,
        0.388,
        0.092,
        0.032,
        shadow,
        shell,
        0.013,
      );
      for (let i = 0; i < 4; i++)
        box(
          sidebar,
          0.32 * j,
          -0.21 + 0.019 * i,
          0.091,
          0.349,
          0.008,
          0.021,
          i % 2 ? iron : slate,
          metal,
        );
      screw(sidebar, 0.526 * j, -0.18, 0.065);
      box(sidebar, 0.123 * j, -0.182, 0.074, 0.006, 0.062, 0.007, amber, led);
    }
    tag(sidebar, 11, 0, -0.18, 0.069, 0.154, 0.059);
    // Service lines are routed behind the instrument panels, inside the hull.
    for (let i = 0; i < 3; i++) {
      const x = 0.76 + i * 0.039;
      cable(
        root,
        [
          [side * x, -0.658, -0.814],
          [side * (x - 0.112), -0.861, -0.587],
          [side * (x - 0.124), -0.899, 0.055],
          [side * x, -0.817, 0.617],
        ],
        0.017,
        i === 1 ? iron : carbon,
        shell,
        16,
      );
    }
    box(
      root,
      1.096 * side,
      -0.943,
      0.045,
      0.254,
      1.123,
      1.78,
      shadow,
      shell,
      0.066,
    );
  }
  // Front hoop. Separate inner seal, structural band and anodized keeper
  // follow exactly the same spline, including at the bends.
  const bow = [
    [-1.023, -0.482, -0.793],
    [-1.097, -0.203, -0.896],
    [-1.086, 0.164, -0.977],
    [-0.949, 0.466, -1.051],
    [-0.735, 0.671, -1.086],
    [-0.414, 0.811, -1.059],
    [0, 0.867, -1.045],
    [0.414, 0.811, -1.059],
    [0.735, 0.671, -1.086],
    [0.949, 0.466, -1.051],
    [1.086, 0.164, -0.977],
    [1.097, -0.203, -0.896],
    [1.023, -0.482, -0.793],
  ];
  // Transparent laminated windscreen. A soft fringe and a pair of ghost
  // reflections remain attached to the curved frame while the pilot looks around.
  const pane = bitmap(768, 512, (g) => {
    const wash = g.createRadialGradient(364, 274, 106, 364, 274, 437);
    wash.addColorStop(0, "#00000000");
    wash.addColorStop(0.52, "#29435811");
    wash.addColorStop(0.84, "#4274ac68");
    wash.addColorStop(1, "#b7ddff89");
    g.fillStyle = wash;
    g.fillRect(0, 0, 768, 512);
    for (let i = 0; i < 2; i++) {
      const j = 23 * i;
      g.beginPath();
      g.moveTo(98 + j, 94);
      g.lineTo(133 + j, 67);
      g.lineTo(17 + j, 368);
      g.lineTo(9 + j, 333);
      g.closePath();
      g.fillStyle = i ? "#77b6ed0b" : "#77b6ed1b";
      g.fill();
    }
    g.save();
    g.translate(626, 387);
    g.rotate(-0.247);
    const c = g.createLinearGradient(-121, 0, 77, 0);
    c.addColorStop(0, "#88e0ff00");
    c.addColorStop(0.45, "#88e0ff45");
    c.addColorStop(1, "#88e0ff00");
    g.fillStyle = c;
    g.fillRect(-116, 0, 189, 1.85);
    g.restore();
  });
  const paneMaterial = new T.MeshBasicMaterial({
    map: pane,
    transparent: true,
    opacity: 0.359,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
  });
  const glassGeo = new T.BufferGeometry();
  const paneVertices = [0, 0.17, -1.323],
    paneUv = [0.5, 0.52],
    elements = [];
  const curve = new T.CatmullRomCurve3(bow.map((p) => new V(...p)));
  for (let i = 0; i <= 48; i++) {
    const p = curve.getPointAt(i / 48);
    paneVertices.push(p.x, p.y, p.z - 0.026);
    paneUv.push(0.5 + 0.43 * p.x, 0.359 + 0.728 * p.y);
    if (i) elements.push(0, i, i + 1);
  }
  glassGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(paneVertices, 3),
  );
  glassGeo.setAttribute("uv", new T.Float32BufferAttribute(paneUv, 2));
  glassGeo.setIndex(elements);
  add(root, glassGeo, paneMaterial, white);
  const hoop = (scale, offset) =>
    bow.map(([x, y, z]) => [x * scale, y * scale, z + offset]);
  cable(root, hoop(1, 0), 0.049, slate, shell, 48, 10);
  cable(root, hoop(0.951, -0.012), 0.013, shadow, shell, 42, 8);
  cable(root, hoop(0.971, 0.034), 0.011, iron, metal, 42);
  cable(root, hoop(1.048, 0.013), 0.013, blackSteel, shell, 42);
  cable(root, hoop(1.037, 0.044), 0.0064, white, stripe, 48);
  for (let s of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      bow.slice(6).map(([x, y, z]) => new V(s * x, y, z)),
    );
    for (let i = 1; i < 13; i++) {
      const t = i / 14,
        point = curve.getPointAt(t),
        axis = curve.getTangentAt(t);
      const base = mount(
        root,
        point.x,
        point.y,
        point.z + 0.047,
        0,
        0,
        Math.atan2(-axis.x, axis.y),
      );
      if (i === 6 || i === 10) {
        box(base, 0, 0, -0.013, 0.119, 0.078, 0.049, carbon, shell, 0.012);
        box(base, 0, 0, 0.009, 0.103, 0.057, 0.018, iron, metal, 0.006);
        screw(base, 0, 0, 0.018, 0.012);
        for (let k of [-1, 1])
          box(base, k * 0.041, 0, 0.022, 0.005, 0.033, 0.004, shadow, shell);
      } else {
        screw(base, 0, 0, 0, 0.008);
      }
    }
    const corner = mount(
      root,
      s * 1.065,
      -0.301,
      -0.814,
      -0.15,
      -s * 0.3,
      -s * 0.32,
    );
    box(corner, 0, 0, 0, 0.173, 0.431, 0.167, slate, shell, 0.032);
    box(corner, 0, 0.041, 0.086, 0.14, 0.275, 0.032, carbon, shell, 0.018);
    tag(corner, 4, 0, 0.12, 0.104, 0.116, 0.045);
    rod(corner, [0, 0.02, 0.094], [0, 0.02, 0.119], 0.047, iron, metal, 12);
    rod(corner, [0, 0.02, 0.119], [0, 0.02, 0.143], 0.036, red, shell, 10);
    box(corner, 0, -0.065, 0.103, 0.087, 0.012, 0.005, amber, led);
    for (let i of [-1, 1]) screw(corner, i * 0.048, -0.14, 0.083, 0.01);
    const rail = [
      [s * 0.397, 0.811, -1.036],
      [s * 0.373, 0.898, -0.773],
      [s * 0.32, 0.981, -0.306],
      [s * 0.27, 0.973, 0.13],
      [s * 0.245, 0.882, 0.617],
    ];
    cable(root, rail, 0.041, carbon, shell, 20, 10);
    cable(
      root,
      rail.map(([x, y, z]) => [x - s * 0.037, y - 0.018, z]),
      0.009,
      iron,
      metal,
      20,
    );
    for (let i = 0; i < 4; i++) {
      const z = -0.758 + 0.287 * i;
      box(
        root,
        s * (0.36 - i * 0.024),
        0.862 + sin(i * 1.1) * 0.063,
        z,
        0.047,
        0.036,
        0.095,
        iron,
        metal,
        0.009,
      );
    }
  }
  cable(
    root,
    bow.map(([x, y]) => [x * 0.99, y * 1.13, 0.636]),
    0.066,
    slate,
    shell,
    44,
    10,
  );
  cable(
    root,
    bow.map(([x, y]) => [x * 0.987, y * 1.074, 0.607]),
    0.019,
    iron,
    metal,
    40,
  );
  // Looking down and aft reveals the stick, seat and pressure bulkhead.
  box(root, 0, -1.202, -0.113, 1.942, 0.191, 2.284, shadow, shell, 0.066);
  box(root, 0, -0.341, 0.883, 2.22, 2.58, 0.317, carbon, shell, 0.089);
  box(root, 0, -0.374, 0.649, 0.89, 1.23, 0.244, slate, shell, 0.098);
  box(root, 0, 0.119, 0.56, 0.597, 0.47, 0.242, shadow, shell, 0.088);
  box(root, 0, -0.947, 0.128, 0.868, 0.253, 0.842, carbon, shell, 0.077);
  for (let s of [-1, 1]) {
    box(
      root,
      s * 0.229,
      -0.4,
      0.51,
      0.096,
      0.771,
      0.055,
      iron,
      shell,
      0.016,
    ).rotation.z = s * 0.158;
    box(
      root,
      s * 0.149,
      -0.687,
      0.38,
      0.115,
      0.137,
      0.047,
      aluminum,
      metal,
      0.021,
    );
    box(root, s * 0.576, 0.162, 0.713, 0.205, 0.871, 0.143, iron, metal, 0.049);
    cable(
      root,
      [
        [s * 0.522, 0.527, 0.637],
        [s * 0.778, 0.371, 0.582],
        [s * 0.877, -0.272, 0.529],
        [s * 0.966, -0.558, 0.493],
      ],
      0.037,
      shadow,
      shell,
      16,
      8,
    );
  }
  // Twin foot rests with articulated hinges and non-slip ribs.
  for (let side of [-1, 1]) {
    const pedal = mount(root, 0.183 * side, -0.984, -0.774, -0.487);
    box(pedal, 0, -0.021, -0.078, 0.239, 0.284, 0.138, carbon, shell, 0.031);
    box(pedal, 0, 0, 0.011, 0.197, 0.228, 0.039, iron, metal, 0.018);
    box(pedal, 0, 0, 0.034, 0.163, 0.2, 0.012, shadow, shell, 0.004);
    for (let i = -3; i <= 3; i++)
      box(pedal, 0, i * 0.029, 0.047, 0.142, 0.008, 0.013, slate, metal);
    for (let i of [-1, 1])
      rod(
        pedal,
        [0.084 * i, -0.058, -0.076],
        [0.084 * i, 0.278, -0.216],
        0.024,
        iron,
      );
    rod(
      pedal,
      [-0.132, -0.08, -0.028],
      [0.132, -0.08, -0.028],
      0.021,
      aluminum,
    );
    box(
      root,
      0.439 * side,
      -0.931,
      -0.792,
      0.074,
      0.192,
      0.485,
      slate,
      shell,
      0.019,
    );
    for (let i = 0; i < 4; i++)
      box(
        root,
        0.439 * side,
        -0.834,
        -0.721 - i * 0.053,
        0.052,
        0.007,
        0.039,
        shadow,
        shell,
      );
  }
  const breakers = mount(root, 0, -0.867, -1.088, -0.22);
  box(breakers, 0, 0, -0.031, 0.699, 0.179, 0.216, carbon, shell, 0.024);
  for (let i = -4; i <= 4; i++) {
    box(breakers, 0.068 * i, 0, 0.084, 0.053, 0.133, 0.018, slate, shell);
    key(breakers, 0.068 * i, -0.026, 0.093, 0.027, i % 3 ? iron : amber);
    box(breakers, 0.068 * i, 0.024, 0.094, 0.021, 0.027, 0.009, shadow, shell);
  }
  const stick = mount(root, 0.317, -0.23, -0.063);
  stick.scale.setScalar(0.79);
  box(stick, 0, -0.951, -0.52, 0.343, 0.383, 0.339, slate, shell, 0.036);
  rod(
    stick,
    [0, -0.806, -0.52],
    [0, -0.575, -0.48],
    0.059,
    carbon,
    shell,
    12,
    0.047,
  );
  rod(
    stick,
    [0, -0.588, -0.49],
    [0, -0.405, -0.461],
    0.066,
    slate,
    shell,
    10,
    0.052,
  );
  box(stick, 0, -0.398, -0.479, 0.153, 0.143, 0.151, carbon, shell, 0.023);
  knob(stick, -0.034, -0.381, -0.398, 0.024, iron);
  rod(
    stick,
    [0.035, -0.368, -0.418],
    [0.035, -0.367, -0.38],
    0.019,
    red,
    shell,
    10,
  );
  tag(stick, 1, 0, -0.86, -0.349, 0.192, 0.061);
  for (let i = 0; i < 5; i++) {
    const y = -0.748 + 0.025 * i,
      z = -0.51 + 0.005 * i;
    rod(
      stick,
      [0, y, z],
      [0, y + 0.016, z + 0.003],
      0.083 - 0.004 * i,
      carbon,
      shell,
      12,
    );
  }
  for (let i = 0; i < 3; i++)
    box(
      stick,
      0,
      -0.532 + 0.032 * i,
      -0.41,
      0.071,
      0.011,
      0.021,
      shadow,
      shell,
    );
  batch(root);
  // A second seal and its pressure clamps fit just inside the front hoop.
  const seal = new T.Group();
  cable(seal, hoop(0.905, -0.046).slice(1, -1), 0.021, iron, metal, 48, 8);
  cable(seal, hoop(0.887, -0.031).slice(1, -1), 0.008, 0x68eceb, led, 48);
  for (let i of [5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41, 43]) {
    const p = curve.getPointAt(i / 48),
      axis = curve.getTangentAt(i / 48);
    const point = mount(
      seal,
      p.x * 0.941,
      p.y * 0.941,
      p.z - 0.003,
      0,
      0,
      Math.atan2(-axis.x, axis.y),
    );
    box(point, 0, 0, -0.013, 0.129, 0.054, 0.084, carbon, shell, 0.013);
    box(point, 0, 0, 0.033, 0.103, 0.03, 0.016, iron, metal, 0.006);
    if (i === 5 || i === 43)
      box(point, 0, 0, -0.013, 0.185, 0.092, 0.139, carbon, shell, 0.017);
    rod(
      point,
      [0, 0, 0.04],
      [0, 0, 0.068],
      0.011,
      i % 2 ? amber : iron,
      i % 2 ? led : metal,
      6,
    );
  }
  batch(seal);
  seal.visible = false;
  root.add(seal);
  return { root, stripe, map, legends, pane, seal };
}
const blackSteel = 0x141821;
// Retain the selected airframe outside the sill. Hide its transport canopy
// and remove only the small center section occupied by the pilot.
function outside(type, color, sea) {
  const vehicle = makeRide(sea ? "tide" : "metro", type, color);
  const [eyeY, eyeZ, scale] = sea
    ? [
        [0.897, -1.369, 1.176],
        [0.843, -1.193, 1.226],
        [1.029, -1.289, 1.082],
      ][type]
    : [
        [0.828, -1.022, 1.953],
        [0.773, -0.762, 1.682],
        [1.113, -1, 1.462],
      ][type];
  const model = new T.Group();
  for (let child of vehicle.children) {
    if (
      child.name === "Canopy" ||
      child.name === "Visor" ||
      child.name === "Exhaust"
    )
      continue;
    const src = child.geometry,
      verts = src.attributes.position,
      old = src.index.array,
      idx = [];
    for (let i = 0; i < old.length; i += 3) {
      const a = old[i],
        b = old[i + 1],
        c = old[i + 2];
      const minZ =
        (Math.min(verts.getZ(a), verts.getZ(b), verts.getZ(c)) - eyeZ) * scale;
      const maxZ =
        (Math.max(verts.getZ(a), verts.getZ(b), verts.getZ(c)) - eyeZ) * scale;
      if (minZ > 2.65) continue;
      const edge =
        Math.min(
          Math.abs(verts.getX(a)),
          Math.abs(verts.getX(b)),
          Math.abs(verts.getX(c)),
        ) * scale;
      if (sea ? edge < 1.392 && maxZ > -1.908 : edge < 1.253 && maxZ > -2.06)
        continue;
      idx.push(a, b, c);
    }
    const geo = src.clone();
    geo.setIndex(idx);
    model.add(new T.Mesh(geo, child.material));
  }
  model.addEventListener("removed", () => disposeRide(vehicle));
  model.scale.setScalar(scale);
  model.position.set(0, -eyeY * scale, -eyeZ * scale);
  return model;
}
export function createCanopy() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(76, 1, 0.025, 40);
  const displays = instruments(),
    fit = fittings(displays.map),
    pod = fit.root;
  scene.add(pod);
  studioLight(scene, 0.53);
  const sky = new T.HemisphereLight(0xb8dbff, 0x3468aa, 1.19);
  const key = new T.DirectionalLight(0xffdb9c, 2.1);
  const rim = new T.DirectionalLight(0x82c5ff, 1.61);
  key.position.set(-6, 4, -3);
  rim.position.set(4, 3, 3);
  const cabin = new T.PointLight(0x82c7ff, 0.224, 1.91, 2);
  cabin.position.set(0, -0.205, -0.406);
  scene.add(sky, key, rim, cabin);
  let frame, skin, aspectCache;
  const size = new T.Vector2();
  function removeFrame() {
    if (!frame) return;
    scene.remove(frame);
    for (const child of frame.children) child.geometry.dispose();
    frame = null;
  }
  function render(renderer, yawRad = 0, pitchRad = 0, vitals = {}) {
    const type = [0, 1, 2].includes(vitals.ship) ? vitals.ship : 0;
    const tint = /^#[0-9a-f]{6}$/i.test(vitals.color)
      ? vitals.color
      : "#ff682f";
    const sea = submerged(vitals);
    const keyName = type + tint + (sea ? "sea" : "sky");
    if (skin !== keyName) {
      removeFrame();
      frame = outside(type, tint, sea);
      skin = keyName;
      fit.seal.visible = sea;
      key.color.set(sea ? 0x85eaff : 0xffdb9c);
      rim.color.set(sea ? 0x5ba9fd : 0x82c5ff);
      sky.color.set(sea ? 0x77f4ed : 0xb8dbff);
      scene.environmentIntensity = sea ? 0.336 : 0.53;
      scene.add(frame);
      fit.stripe.color.set(tint);
    }
    const time = vitals.time || 0;
    key.intensity = sea
      ? 1.714 + 0.181 * sin(time * 1.577) + 0.123 * sin(time * 0.8)
      : 2.1;
    displays.draw(vitals, type, tint);
    const warning =
      (vitals.shield ?? 100) / Math.max(1, vitals.maxShield ?? 100) < 0.28;
    cabin.color.set(warning ? 0xff6341 : sea ? 0x37edff : 0x82c7ff);
    cabin.intensity = warning
      ? 0.417 + 0.19 * sin((vitals.time || 0) * 7)
      : 0.224;
    renderer.getDrawingBufferSize(size);
    const aspect = size.x / Math.max(1, size.y);
    if (aspectCache !== aspect) {
      aspectCache = aspect;
      camera.aspect = aspect;
      const portrait = clamp((1.37 - aspect) / 0.86);
      camera.fov = 76 + 7 * portrait;
      camera.position.z = 0.081 * portrait;
      pod.scale.x = clamp(aspect / 1.49, 0.86, 1.147);
      camera.updateProjectionMatrix();
    }
    camera.rotation.set(pitchRad, yawRad, 0, "YXZ");
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = clear;
  }
  function dispose() {
    removeFrame();
    const mounted = new Set();
    pod.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        mounted.add(o.material);
      }
    });
    for (const material of mounted) material.dispose();
    displays.map.dispose();
    fit.map.dispose();
    fit.legends.dispose();
    fit.pane.dispose();
    scene.clear();
  }
  return { render, dispose };
}
