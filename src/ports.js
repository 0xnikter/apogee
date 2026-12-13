import { depot } from "./depot.js";
import * as T from "three";

// Coordinates are inside the open parts of each channel. Only the side
// concourse carries structures, leaving the full landing disc unobstructed.
const sites = {
  dust: [
    ["Kite Market", -7, -87, -1],
    ["Copper Pass", 18, -407, 1],
    ["Glassworks", -28, -776, -1],
    ["Saffron Well", 13, -1260, -1],
    ["Sundial", 18, -1728, 1],
  ],
  metro: [
    ["Nova Quay", 6, -88, -1],
    ["Prism Pier", -58, -425, 1],
    ["Exchange", 42, -794, -1],
    ["Skyline", -30, -1234, 1],
    ["Port Indigo", 0, -1788, -1],
  ],
  tide: [
    ["Pearl Gate", 1, -67, -1],
    ["Kelp Nursery", 14, -388, 1],
    ["Deep Archive", -1, -798, -1],
    ["Coral Post", -20, -1265, -1],
    ["Pelagic Lab", 45, -1750, -1],
  ],
};
const PI = Math.PI,
  TAU = PI * 2,
  radius = 12;
function top(terrain, x, z, type) {
  let h = terrain.height(x, z);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    for (let d of [6, 12, 15])
      h = Math.max(h, terrain.height(x + Math.cos(a) * d, z + Math.sin(a) * d));
  }
  return Math.max(2, h + (type === "metro" ? 3.71 : 2.55));
}

const themes = {
  dust: {
    accent: 0xff9d36,
    guide: 0x78fbff,
    light: 0xfff0b2,
    body: 0xcf8350,
    shell: 0xf2bc76,
    frame: 0x452a29,
    shade: 0x33262b,
    cloth: [0xe4491e, 0x108286, 0x8c1f3a, 0xe7be63, 0x287a95],
  },
  metro: {
    accent: 0xd98042,
    guide: 0x85e2ef,
    light: 0xffdeb7,
    body: 0x3e4d56,
    shell: 0x95a3a6,
    frame: 0x202935,
    shade: 0x182141,
    cloth: [0xfaaa63, 0x99dbf4, 0xffab5d, 0x80e8d1, 0xef9276],
  },
  tide: {
    accent: 0x66ffc8,
    guide: 0xffc15d,
    light: 0xafffff,
    body: 0x407985,
    shell: 0xd2f0e2,
    frame: 0x153648,
    shade: 0x0d293e,
    cloth: [0xff8031, 0x5dc5ff, 0xffca30, 0x27e396, 0xf59278],
  },
};
const led = (c) => 0x1000000 + c,
  up = new T.Vector3(0, 1, 0);
function texture(width, height, paint) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  paint(c.getContext("2d"), width, height);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
function deckTexture(theme) {
  return texture(768, 768, (c, w, h) => {
    c.translate(w * 0.5, h * 0.5);
    c.fillStyle = hex(theme.shade);
    c.fillRect(-384, -384, w, h);
    const circle = (r, width, color, dashes = []) => {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.setLineDash(dashes);
      c.stroke();
    };
    for (let i = 0; i < 32; i++) {
      c.rotate(PI / 16);
      c.fillStyle = i % 2 ? "#ffffff1d" : "#ffffff10";
      c.fillRect(-28, 267, 56, 86);
      c.fillStyle = "#050919";
      c.fillRect(-1, 103, 2, 293);
      for (let j = 0; j < 5; j++) {
        c.fillStyle = "#030519bd";
        c.fillRect(j * 9 - 19, 304, 6, 27);
      }
    }
    for (let i = 0; i < 6700; i++) {
      c.fillStyle = i % 2 ? "#e1e9ed19" : "#090a0d40";
      c.fillRect(
        Math.random() * w - 384,
        Math.random() * h - 384,
        1 + Math.random() * 6,
        1.1,
      );
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(PI * 0.5);
      c.fillStyle = "#e1e9ed5f";
      for (let j = 0; j < 8; j++) c.fillRect(-74 + j * 19, 285, 8, 36);
    }
    circle(367, 14, hex(theme.guide), [74, 7]);
    circle(352, 3, "#fbf8e9");
    circle(271, 4, "#e2edf680");
    circle(249, 7, hex(theme.accent), [37, 12]);
    circle(203, 9, "#fbf8e9");
    circle(197, 26, "#e2edf61a");
    c.fillStyle = "#ffffff";
    c.fillRect(-101, -129, 54, 258);
    c.fillRect(47, -129, 54, 258);
    c.fillRect(-70, -23, 136, 46);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      c.fillStyle = hex(theme.guide);
      c.beginPath();
      c.moveTo(0, 218);
      c.lineTo(-16, 247);
      c.lineTo(16, 247);
      c.fill();
    }
  });
}
function signage(name, index, t) {
  return texture(768, 162, (c, w, h) => {
    c.fillStyle = hex(t.frame);
    c.fillRect(0, 0, w, h);
    c.fillStyle = hex(t.accent);
    c.fillRect(7, 7, 137, 148);
    c.fillStyle = "#0d1730";
    c.font = "900 93px Arial";
    c.textAlign = "center";
    c.fillText("0" + (index + 1), 75, 117);
    c.fillStyle = "#f1ffff";
    c.textAlign = "left";
    c.font = "900 69px Arial";
    c.fillText(name.toUpperCase(), 172, 104, 539);
    c.fillStyle = hex(t.guide);
    c.fillRect(169, 127, 506, 4);
    for (let i = 0; i < 5; i++) c.fillRect(689 + i * 12, 124, 7, 9);
    c.fillStyle = "#09151c30";
    for (let i = 0; i < h; i += 6) c.fillRect(0, i, w, 2);
  });
}
function crest(theme) {
  return texture(256, 256, (c, w, h) => {
    c.translate(128, 128);
    const accent = hex(theme.guide);
    c.shadowColor = accent;
    c.shadowBlur = 14;
    c.fillStyle = hex(theme.frame) + "cc";
    c.beginPath();
    c.arc(0, 0, 96, 0, TAU);
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 11;
    c.stroke();
    c.lineWidth = 3;
    c.setLineDash([17, 11]);
    c.beginPath();
    c.arc(0, 0, 113, 0, TAU);
    c.stroke();
    c.fillStyle = "#ffffff";
    c.fillRect(-49, -57, 26, 114);
    c.fillRect(23, -57, 26, 114);
    c.fillRect(-31, -12, 62, 24);
  });
}

// Compact the hand-built scenery into two indexed draws per port, one for
// reflective surfaces and another for illuminated windows and signs.
function kit() {
  const library = new Map(),
    pal = new Map();
  function primitive(key, make) {
    if (!library.has(key)) library.set(key, make());
    return library.get(key);
  }
  // Project welded sheet metal in metres on every side of the kit.
  const plating = texture(512, 512, (c, w, h) => {
    let seed = 327685;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    c.fillStyle = "#3c444b";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        const n = Math.floor(201 + 48 * random());
        c.fillStyle = "rgb(" + n + "," + n + "," + n + ")";
        c.fillRect(128 * j, 64 * i, 126, 62);
        c.fillStyle = "#ffffff91";
        c.fillRect(128 * j, 64 * i, 125, 1);
        for (const a of [5, 118])
          for (const b of [5, 55]) {
            c.fillStyle = "#68747a";
            c.fillRect(128 * j + a, 64 * i + b, 2, 2);
          }
        if (random() > 0.54) {
          c.fillStyle = "#58636c";
          for (let k = 0; k < 8; k++)
            c.fillRect(j * 128 + 96 + k * 3, i * 64 + 25, 1.9, 12);
        }
      }
    for (let i = 0; i < 6000; i++) {
      c.fillStyle = i % 2 ? "#34333224" : "#ffffff34";
      c.fillRect(random() * 512, random() * 512, 1 + random() * 11, 1);
    }
  });
  plating.wrapS = plating.wrapT = T.RepeatWrapping;
  const steel = new T.MeshStandardMaterial({
    map: plating,
    bumpMap: plating,
    bumpScale: 0.0018,
    vertexColors: true,
    metalness: 0.27,
    roughness: 0.511,
    side: T.DoubleSide,
  });
  const light = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const v = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    q = new T.Quaternion(),
    m = new T.Matrix4(),
    n = new T.Matrix3();
  function make() {
    const data = [steel, light].map((mat) => ({
      mat,
      xyz: [],
      normal: [],
      color: [],
      index: [],
    }));
    function part(geometry, c, x, y, z, w, h, d, rotation) {
      const store = data[c > 0xffffff ? 1 : 0],
        base = store.xyz.length / 3,
        attr = geometry.attributes;
      if (!pal.has(c)) pal.set(c, new T.Color(c & 0xffffff));
      const tint = pal.get(c);
      if (rotation?.isQuaternion) q.copy(rotation);
      else if (rotation) q.setFromEuler(new T.Euler(...rotation));
      else q.identity();
      m.compose(a.set(x, y, z), q, b.set(w, h, d));
      n.getNormalMatrix(m);
      for (let i = 0; i < attr.position.count; i++) {
        v.fromBufferAttribute(attr.position, i).applyMatrix4(m);
        store.xyz.push(v.x, v.y, v.z);
        const shade = c > 0xffffff ? 1 : 0.947 + 0.068 * attr.position.getY(i);
        v.fromBufferAttribute(attr.normal, i).applyNormalMatrix(n);
        store.normal.push(v.x, v.y, v.z);
        store.color.push(tint.r * shade, tint.g * shade, tint.b * shade);
      }
      for (let index of geometry.index.array) store.index.push(base + index);
    }
    function box(c, x, y, z, w, h, d, r) {
      part(
        primitive("box", () => new T.BoxGeometry()),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
        r,
      );
    }
    function drum(c, x, y, z, r, h, rt = r, count = 24, rot) {
      const slope = rt / r;
      part(
        primitive(
          "drum" + count + "/" + slope,
          () => new T.CylinderGeometry(slope, 1, 1, count),
        ),
        c,
        x,
        y,
        z,
        r,
        h,
        r,
        rot,
      );
    }
    function sphere(c, x, y, z, w, h = w, d = w, segments = 12) {
      part(
        primitive(
          "orb" + segments,
          () => new T.SphereGeometry(1, segments, segments / 2),
        ),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
      );
    }
    function rod(c, x1, y1, z1, x2, y2, z2, r) {
      const dir = v.set(x2 - x1, y2 - y1, z2 - z1),
        length = dir.length();
      if (!length) return;
      const axis = q.setFromUnitVectors(up, dir.normalize());
      drum(
        c,
        (x1 + x2) * 0.5,
        (y1 + y2) * 0.5,
        (z1 + z2) * 0.5,
        r,
        length,
        r,
        6,
        axis,
      );
    }
    function ring(c, x, y, z, r, t, count = 32, rot = [PI / 2, 0, 0]) {
      part(
        primitive(
          "hoop" + count + "/" + t / r,
          () => new T.TorusGeometry(1, t / r, 5, count),
        ),
        c,
        x,
        y,
        z,
        r,
        r,
        r,
        rot,
      );
    }
    function assemble() {
      const g = new T.Group();
      for (let { mat, xyz, normal, color, index } of data)
        if (index.length) {
          const shape = new T.BufferGeometry();
          shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
          shape.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
          shape.setAttribute("color", new T.Float32BufferAttribute(color, 3));
          if (mat === steel) {
            const uv = [];
            for (let i = 0; i < xyz.length; i += 3) {
              const ax = Math.abs(normal[i]),
                ay = Math.abs(normal[i + 1]),
                az = Math.abs(normal[i + 2]);
              uv.push(
                (ax > az && ax > ay ? xyz[i + 2] : xyz[i]) * 0.184,
                (ay > ax && ay > az ? xyz[i + 2] : xyz[i + 1]) * 0.184,
              );
            }
            shape.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
          }
          shape.setIndex(index);
          g.add(new T.Mesh(shape, mat));
        }
      return g;
    }
    return { box, sphere, drum, rod, ring, assemble };
  }
  return {
    make,
    finish() {
      for (let source of library.values()) source.dispose();
      library.clear();
    },
  };
}

function foundation(b, t, planet) {
  const { drum, ring, box, rod } = b;
  drum(t.frame, 0, -1.23, 0, 10.26, 1.65, 11.87, 40);
  drum(t.body, 0, -0.394, 0, 11.94, 0.778, 12, 48);
  ring(led(t.guide), 0, -0.38, 0, 11.974, 0.107, 44);
  ring(led(t.accent), 0, -1.01, 0, 11.4, 0.048, 44);
  drum(t.shade, 0, -6, 0, 7.23, 10, 9.21, 12);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12,
      x = Math.sin(a),
      z = Math.cos(a);
    box(t.frame, x * 11.57, -0.441, z * 11.57, 0.733, 0.817, 1.04, [0, a, 0]);
    box(
      led(i % 3 ? t.light : t.accent),
      x * 11.627,
      0.019,
      z * 11.627,
      0.452,
      0.092,
      0.524,
      [0, a, 0],
    );
    if (i % 2 === 0) {
      drum(t.frame, x * 9.58, -5.27, z * 9.58, 0.77, 9.33, 0.68, 8);
      rod(t.body, x * 9.58, -3.45, z * 9.58, x * 11.3, -1.05, z * 11.3, 0.22);
    }
  }
  // The adjoining gallery sits on independent supports and never crosses
  // the approach corridor. Every tall fixture is outboard of the landing disc.
  box(t.body, 19.5, -0.978, 0, 12.74, 1.728, 27.56);
  box(t.frame, 19.5, -0.114, 0, 12.34, 0.235, 27.26);
  box(t.frame, 12.43, -0.421, 0, 4, 0.78, 5.32);
  for (let sign of [-1, 1]) {
    box(led(t.accent), 12.43, 0.004, sign * 2.39, 3.83, 0.07, 0.131);
    box(led(t.guide), 19.51, -0.468, sign * 13.787, 12.41, 0.148, 0.053);
    box(led(t.guide), 13.1, -0.524, sign * 8.01, 0.066, 0.148, 11.37);
    for (let x of [15.15, 23.91]) {
      drum(t.frame, x, -5.827, sign * 11.74, 0.81, 10.15, 0.88, 10);
      drum(t.body, x, -1.879, sign * 11.74, 1.244, 0.49, 1.244, 10);
    }
  }
  for (let z of [-11, 11]) {
    for (let i = 0; i < 6; i++)
      box(
        i % 2 ? t.frame : t.shell,
        15.4 + i * 1.08,
        0.012,
        z,
        0.518,
        0.067,
        2.77,
      );
  }
  if (planet === "metro") {
    for (let z of [-17, 17]) {
      box(t.body, 20.23, -3.05, z, 5.91, 1.438, 6.23);
      box(led(t.accent), 20.23, -2.712, z, 6.074, 0.167, 6.34);
    }
  }
}

// Sandstone bazaar. Shade sails, stepped windcatchers and a solar still.
function market(b, t, id, solid) {
  const { drum, box, ring, rod, sphere } = b;
  const cloth = t.cloth[id];
  for (let sign of [-1, 1]) {
    const z = sign * 7.58;
    drum(t.body, 21.04, 2.031, z, 4.14, 4.062, 3.796, 12);
    drum(t.shell, 21.04, 3.788, z, 4.13, 0.661, 4.1, 12);
    sphere(cloth, 21.04, 4.149, z, 3.674, 1.911, 3.674, 16);
    ring(led(t.light), 21.04, 4.326, z, 3.681, 0.081, 22);
    drum(t.frame, 21.04, 6.395, z, 0.119, 0.774, 0.064, 8);
    sphere(led(t.accent), 21.04, 6.84, z, 0.178);
    solid(21.04, 0, z, 8.29, 6.84, 8.29);
    for (let i = 0; i < 9; i++) {
      const a = (TAU * i) / 9;
      box(
        t.frame,
        21.04 + Math.cos(a) * 3.94,
        2.18,
        z + Math.sin(a) * 3.94,
        0.9,
        1.326,
        0.409,
        [0, PI / 2 - a, 0],
      );
      box(
        led(i % 3 ? t.light : t.guide),
        21.04 + Math.cos(a) * 4.11,
        2.18,
        z + Math.sin(a) * 4.11,
        0.567,
        0.815,
        0.139,
        [0, PI / 2 - a, 0],
      );
    }
    for (let end of [-1, 1]) {
      const a = z + end * 3.569;
      drum(t.frame, 14.4, 1.974, a, 0.089, 3.948, 0.079, 6);
      rod(t.frame, 14.4, 3.371, a, 19.5, 4.527, a, 0.068);
      solid(14.4, 0, a, 0.13, 3.95, 0.13);
    }
    // The crossed louvers sag toward the middle and cast layered silhouettes.
    for (let i = 0; i < 11; i++) {
      const u = (i - 5) / 5,
        y = 3.588 + 0.397 * u * u;
      box(
        i % 3 === 0 ? t.shell : cloth,
        16.913,
        y,
        z + u * 3.23,
        5.99,
        0.148,
        0.73,
        [0, 0, 0.199],
      );
    }
    box(t.frame, 15.56, 0.503, z, 1.43, 1.04, 6.74);
    solid(16.06, 0, z, 3.036, 4.31, 7.386);
    for (let j = 0; j < 7; j++) {
      const zz = z - 2.67 + j * 0.889;
      box(j % 2 ? t.body : cloth, 15.62, 1.232, zz, 1.12, 0.492, 0.731);
      sphere(
        led(j % 3 ? t.accent : t.guide),
        14.18,
        2.957 + 0.061 * (j - 3) ** 2,
        zz,
        0.143,
      );
    }
  }
  drum(t.frame, 22.17, 4.652, 0, 3.42, 9.304, 2.572, 10);
  drum(t.shell, 22.17, 8.493, 0, 2.882, 1.267, 2.914, 10);
  drum(led(t.accent), 22.17, 9.735, 0, 1.337, 1.335, 1.511, 12);
  ring(t.frame, 22.17, 10.377, 0, 2.191, 0.206, 24);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    rod(
      t.body,
      22.17 + Math.sin(a) * 3.05,
      2,
      Math.cos(a) * 3.05,
      22.17 + Math.sin(a) * 1.57,
      10.688,
      Math.cos(a) * 1.57,
      0.148,
    );
  }
  solid(22.17, 0, 0, 6.85, 10.87, 6.85);
}

// Metropolitan terminal. Split-level lounges, cantilevered observation deck,
// luminous taxi lanes and the matching ribs of two elevated tram shelters.
function pier(b, t, id, solid) {
  const { box, drum, ring } = b;
  const neon = led(t.cloth[id]);
  for (let sign of [-1, 1]) {
    const z = sign * 7.23;
    box(t.frame, 20.09, 2.369, z, 8.45, 4.738, 8.5);
    for (let j = 0; j < 2; j++) {
      const y = 1.505 + j * 2.26;
      box(t.body, 20.09, y, z, 8.695, 1.786, 8.814);
      box(t.shell, 20.09, y + 0.874, z, 8.816, 0.209, 8.954);
      box(j ? neon : led(t.guide), 20.09, y + 0.717, z, 8.85, 0.126, 9.08);
      for (let k = 0; k < 8; k++) {
        const col = (k + j + id) % 4 ? led(t.light) : t.frame;
        box(col, 15.71, y - 0.065, z - 3.59 + 1.013 * k, 0.078, 0.773, 0.554);
        box(
          col,
          16.56 + 1.012 * k,
          y - 0.065,
          z + 4.426 * sign,
          0.648,
          0.773,
          0.073,
        );
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = 15.28 + i * 1.86;
      box(t.shell, x, 5.21, z, 0.236, 0.482, 10.37, [0.07, 0, 0.047]);
      box(led(t.accent), x, 5.413, z, 0.253, 0.092, 10.17, [0.07, 0, 0.047]);
    }
    solid(20.1, 0, z, 9.183, 5.79, 9.084);
  }
  const tall = 9.35 + (id % 3) * 1.49;
  drum(t.frame, 21.1, tall * 0.5, 0, 3.77, tall, 2.88, 16);
  for (let j = 0; j < 2; j++) {
    const y = tall - 2.38 + j * 2.48;
    drum(t.shell, 21.1, y, 0, 4.426, 0.431, 4.28, 24);
    ring(neon, 21.1, y + 0.186, 0, 4.385, 0.114, 26);
    if (!j) drum(t.body, 21.1, y + 1.207, 0, 3.916, 1.995, 3.916, 24);
  }
  for (let j = 0; j < 18; j++) {
    const a = (TAU * j) / 18;
    box(
      j % 3 === 0 ? led(t.guide) : neon,
      21.1 + 3.921 * Math.sin(a),
      tall - 1.08,
      3.921 * Math.cos(a),
      0.842,
      0.889,
      0.083,
      [0, a, 0],
    );
  }
  solid(21.1, 0, 0, 7.53, tall - 2.611, 7.53);
  solid(21.1, tall - 2.611, 0, 8.78, 2.981, 8.78);
}

// Pressurized research capsules suspended between brass support hoops.
function lab(b, t, id, solid) {
  const { sphere, box, rod, ring, drum } = b;
  const enamel = t.cloth[id];
  for (let sign of [-1, 1]) {
    const z = sign * 7.874;
    drum(t.frame, 20.33, 1.14, z, 3.892, 2.28, 3.128, 12);
    sphere(t.body, 20.33, 3.819, z, 4.405, 3.344, 4.451, 20);
    sphere(led(t.guide), 20.33, 3.877, z, 4.499, 0.576, 4.529, 16);
    ring(t.shell, 20.33, 4.274, z, 4.394, 0.183);
    ring(enamel, 20.33, 3.347, z, 4.436, 0.216);
    ring(led(t.accent), 20.33, 4.522, z, 4.347, 0.127);
    for (let i = 0; i < 4; i++)
      ring(t.shell, 20.33, 3.84, z, 4.348, 0.113, 24, [0, (i * PI) / 4, 0]);
    sphere(t.frame, 16.372, 3.638, z, 1.035, 1.65, 1.66, 16);
    sphere(led(t.light), 15.908, 3.638, z, 0.761, 1.157, 1.183, 16);
    ring(enamel, 15.542, 3.638, z, 1.378, 0.135, 24, [0, PI / 2, 0]);
    solid(20.3, 0, z, 9.71, 8.205, 9.192);
    for (let j = 0; j < 4; j++) {
      const tx = 15.433 + j * 0.744,
        tz = sign * 11.967,
        h = 1.065 + j * 0.477;
      drum(enamel, tx, 0.5 * h, tz, 0.223, h, 0.221, 8);
      sphere(led(j % 2 ? t.guide : t.accent), tx, h, tz, 0.278);
    }
  }
  drum(t.frame, 21.341, 3.37, 0, 3.623, 6.74, 2.442, 14);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    const x = 21.341 + Math.sin(a) * 3.29,
      z = Math.cos(a) * 3.29;
    rod(t.shell, x, 1.16, z, x, 9.47, z, 0.235);
    rod(enamel, x, 9.47, z, 21.341, 11.44, 0, 0.263);
    sphere(led(t.light), x, 9.47, z, 0.374);
  }
  for (let i = 0; i < 3; i++)
    ring(i === 1 ? enamel : t.shell, 21.341, 2.72 + i * 3.056, 0, 3.297, 0.214);
  sphere(led(t.accent), 21.341, 8.19, 0, 2.36, 2.793, 2.36, 20);
  for (let sign of [-1, 1]) {
    drum(t.body, 21.341, 3.628, sign * 4.095, 1.357, 4.812, 1.357, 12, [
      PI / 2,
      0,
      0,
    ]);
  }
  solid(21.34, 0, 0, 7.53, 11.52, 7.53);
}

function rotator(b, planet, t, id) {
  const { box, rod, drum, sphere, ring } = b;
  const count = planet === "dust" ? 7 : planet === "metro" ? 4 : 6;
  drum(t.frame, 0, 0.37, 0, 0.58, 0.926, 0.511, 10);
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count,
      u = Math.sin(a),
      v = Math.cos(a);
    if (planet === "dust") {
      box(t.cloth[id], 2.65 * u, 0.552, 2.65 * v, 1.481, 0.171, 4.291, [
        0,
        a,
        0.317,
      ]);
      box(led(t.light), 4.592 * u, 0.663, 4.592 * v, 1.39, 0.186, 0.202, [
        0,
        a,
        0.317,
      ]);
    } else if (planet === "metro") {
      box(
        led(i % 2 ? t.accent : t.guide),
        3.238 * u,
        0.582,
        3.238 * v,
        0.797,
        0.272,
        3.017,
        [0, a, 0],
      );
      rod(t.shell, 0, 0.37, 0, 3.481 * u, 0.381, 3.481 * v, 0.084);
    } else {
      rod(t.shell, 0, 0.37, 0, 3.228 * u, 0.81, 3.228 * v, 0.103);
      sphere(led(t.accent), 3.228 * u, 0.81, 3.228 * v, 0.361, 0.226, 0.347, 8);
    }
  }
  if (planet !== "dust") ring(led(t.guide), 0, 0.365, 0, 3.31, 0.084);
}
function serviceVehicle(b, planet, t, id) {
  const { box, sphere, drum, rod } = b;
  const hull = t.cloth[id];
  if (planet === "tide") {
    sphere(hull, 0, 0, 0, 0.649, 0.559, 1.491, 12);
    sphere(t.shade, 0, 0.235, 0.841, 0.613, 0.504, 0.67, 12);
    box(t.shell, 0, 0, -0.24, 2.64, 0.073, 1.031);
    sphere(led(t.light), 0, 0.01, 1.431, 0.236, 0.127, 0.164, 8);
  } else {
    sphere(t.shell, 0, -0.051, 0, 0.819, 0.478, 2.218, 16);
    sphere(t.frame, 0, 0.249, 0.229, 0.726, 0.51, 1.782, 16);
    sphere(hull, 0, 0.574, 0.219, 0.686, 0.197, 1.477, 12);
    for (let k = 0; k < 4; k++)
      box(led(t.light), 0, 0.329, -0.731 + 0.621 * k, 1.473, 0.185, 0.436);
    sphere(led(t.guide), 0, 0.042, 1.981, 0.425, 0.087, 0.198, 8);
    for (let sign of [-1, 1]) {
      box(t.shell, sign * 0.84, -0.14, -0.652, 0.932, 0.088, 0.481, [
        0,
        sign * 0.558,
        0,
      ]);
      sphere(hull, sign * 1.215, -0.089, -0.887, 0.177, 0.221, 0.718, 10);
    }
  }
  for (let sign of [-1, 1]) {
    drum(t.frame, 0.729 * sign, -0.057, -1.074, 0.304, 1.136, 0.302, 8, [
      PI / 2,
      0,
      0,
    ]);
    sphere(led(t.guide), 0.729 * sign, -0.057, -1.703, 0.222, 0.22, 0.141, 8);
    rod(t.frame, 0.328 * sign, -0.083, 0, 0.93 * sign, -0.183, 0, 0.085);
  }
}

// Small groups of dockworkers are animated together along the gallery.
function crew(b, t, id) {
  const { sphere, drum, rod } = b;
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 0.531,
      z = (i - 1.5) * 3.16,
      h = 1.1 + 0.08 * (i % 3);
    drum(
      i % 2 ? t.shell : t.cloth[id],
      x,
      h * 0.581,
      z,
      0.153,
      h * 0.507,
      0.218,
      7,
    );
    sphere(t.frame, x, h * 0.945, z, 0.164, 0.191, 0.167, 8);
    sphere(led(t.guide), x - 0.104, h * 0.956, z, 0.099, 0.071, 0.121, 8);
    for (let sign of [-1, 1]) {
      rod(
        t.frame,
        x,
        h * 0.42,
        z + 0.069 * sign,
        x,
        0.04,
        z + 0.142 * sign,
        0.068,
      );
      rod(
        t.shell,
        x,
        h * 0.762,
        z + 0.149 * sign,
        x - 0.107,
        h * 0.472,
        z + 0.251 * sign,
        0.052,
      );
    }
  }
}
function beaconMaterial(t) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { clock: { value: 0 }, ink: { value: new T.Color(t.guide) } },
    vertexShader: `varying vec2 v;varying float distanceToEye;
   void main(){
    v=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    distanceToEye=-p.z;
    gl_Position=projectionMatrix*p;
   }`,
    fragmentShader: `varying vec2 v;varying float distanceToEye;uniform float clock;uniform vec3 ink;
   void main(){
     float scan=pow(.5+.5*cos(v.y*14.-clock*4.),9.);
     float strut=pow(.5+.5*cos(v.x*100.531+clock*.69),9.);
     float light=(.043+scan*.118+strut*.161)*smoothstep(.0,.11,v.y)*(1.-smoothstep(.38,.968,v.y));
     gl_FragColor=vec4(ink,light*(1.-smoothstep(122.,370.,distanceToEye)));
     #include <colorspace_fragment>
   }`,
  });
}

// The ramp is stepped at a constant tread depth. Both the generated steps
// and the walker's floor query read the same heights.
const stairStart = 11.76,
  tread = 0.69,
  steps = 24,
  halfWidth = 2.32;
function ramp(b, terrain, place, t) {
  const { x, y, z } = place,
    end = stairStart + tread * (steps - 0.5);
  const low = terrain.height(x, z + end),
    rise = (low - y) / steps;
  for (let i = 0; i < steps; i++) {
    const h = rise * (i + 1),
      v = stairStart + tread * (i + 0.5);
    b.box(
      i % 2 ? t.body : t.frame,
      0,
      h - 0.353,
      v,
      2 * halfWidth,
      0.701,
      tread + 0.039,
    );
    for (let sign of [-1, 1]) {
      b.box(
        t.shell,
        sign * (halfWidth - 0.14),
        h + 0.013,
        v,
        0.141,
        0.029,
        tread - 0.057,
      );
      if (i % 4 === 0)
        b.box(
          led(t.guide),
          sign * (halfWidth - 0.38),
          h + 0.023,
          v,
          0.216,
          0.041,
          0.217,
        );
    }
  }
  return rise;
}

function drapeTexture(t, wet) {
  return texture(384, 384, (c, w, h) => {
    function smudge(x, y, rx, ry, col) {
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0.03, 0, 0, 1);
      g.addColorStop(0, col + "ee");
      g.addColorStop(0.72, col + "bc");
      g.addColorStop(1, col + "00");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    c.scale(6, 6);
    c.translate(22, 25);
    smudge(0, 1, 13.43, 13.96, "#080f1c");
    smudge(20, 1.9, 8.52, 18.86, "#090f19");
    smudge(0, 19, 3.8, 11, "#090f19");
    if (wet)
      for (let i = 0; i < 24; i++) {
        smudge(
          12 * Math.cos((i * TAU) / 24),
          12 * Math.sin((i * TAU) / 24),
          2.88,
          3.98,
          hex(t.guide),
        );
      }
  });
}
// Conform the contact shadow to the actual sampled surface. This avoids
// adding dynamic shadow passes to the terrain's procedural lighting.
function contactShadow(terrain, place, side, material, wet) {
  const { x, y, z } = place;
  const mesh = new T.PlaneGeometry(64, 64, wet ? 2 : 23, wet ? 2 : 23)
    .rotateX(-PI / 2)
    .translate(10, 0, 7);
  const pos = mesh.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = terrain.height(x + side * pos.getX(i), z + pos.getZ(i));
    pos.setY(i, h - y + (wet ? 0.116 : 0.201));
  }
  const m = new T.Mesh(mesh, material);
  m.renderOrder = -8;
  return m;
}
function details(b, t, id, planet) {
  const { box, rod, sphere, drum } = b;
  const paint = t.cloth[id];
  for (let sign of [-1, 1]) {
    // Slender deck rails and alternating breakwater lights.
    for (let x = 14.1; x < 25.1; x += 2.71) {
      rod(t.shell, x, 0, 13.36 * sign, x, 1.17, 13.36 * sign, 0.051);
      sphere(led(t.light), x, 1.19, 13.36 * sign, 0.116, 0.119, 0.105, 6);
    }
    for (let h of [0.47, 1.082])
      box(t.shell, 19.5, h, 13.36 * sign, 10.891, 0.052, 0.054);
    const shift = sign === 1 ? 0 : 1;
    for (let k = 0; k < 2 + ((id + shift) % 2); k++) {
      const x = 17.25 + (k % 2) * 1.473,
        z = 12.02 * sign,
        y = 0.626 + Math.floor(k / 2) * 1.226;
      box(k === 1 ? t.body : paint, x, y, z, 1.371, 1.19, 1.148);
      for (let dx of [-0.479, 0.479])
        box(t.frame, x + dx, y, z, 0.097, 1.238, 1.18);
      box(t.shell, x, y + 0.178, z + 0.576 * sign, 0.398, 0.157, 0.031);
    }
  }
  // The market shades are strung from a sequence of tapered signal poles.
  if (planet === "dust") {
    for (let k = 0; k < 4; k++) {
      const z = -10.729 + k * 7.189;
      drum(t.frame, 24.5, 4.24, z, 0.127, 8.52, 0.092, 6);
      for (let j = 0; j < 4; j++)
        box(
          j % 2 ? t.shell : paint,
          24.5,
          7.976 - j * 0.417,
          z + 0.544,
          0.082,
          0.438,
          1.161 - 0.137 * j,
          [0.12, 0, 0],
        );
      sphere(led(t.light), 24.5, 8.57, z, 0.16);
    }
    // Textile louvres and brass sashes on the central tower.
    for (let y of [2.4, 5.93, 7.81])
      b.ring(t.shell, 22.17, y, 0, 3.173 - 0.031 * y, 0.13, 15);
  } else if (planet === "metro") {
    for (let sign of [-1, 1]) {
      const z = sign * 9.39;
      for (let j = 0; j < 3; j++) {
        drum(t.body, 22.178 + j * 1.14, 5.65, z, 0.406, 1.34, 0.425, 8);
        drum(led(t.guide), 22.178 + j * 1.14, 6.17, z, 0.429, 0.117, 0.444, 8);
      }
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const z = Math.cos(i * 1.318) * 12.673;
      const h = 1.94 + Math.sin(i * 0.62) * 1.44,
        x = 24.727 + Math.sin(i * 2.97) * 0.63;
      rod(t.body, x, 0.104, z, x + 0.337, h, z + 0.19, 0.073);
      sphere(
        led(i % 2 ? t.guide : t.accent),
        x + 0.337,
        h,
        z + 0.19,
        0.218,
        0.268,
        0.218,
        8,
      );
    }
  }
}

export function buildPorts(scene, planet, terrain) {
  const t = themes[planet],
    root = new T.Group(),
    fabric = kit(),
    solids = [],
    places = [],
    stops = [];
  const wet = planet === "metro";
  const drape = new T.MeshBasicMaterial({
    map: drapeTexture(t, wet),
    transparent: true,
    opacity: wet ? 0.24 : 0.578,
    depthWrite: false,
    alphaTest: 0.005,
  });
  const deckMap = deckTexture(t),
    topSurface = new T.MeshStandardMaterial({
      map: deckMap,
      metalness: 0.22,
      roughness: 0.65,
      bumpMap: deckMap,
      bumpScale: 0.002,
    });
  const deckShape = new T.CircleGeometry(radius - 0.024, 48).rotateX(-PI / 2);
  const beaconMap = crest(t),
    shaft = beaconMaterial(t);
  const field = new T.CylinderGeometry(3.43, 1.71, 14.48, 24, 1, true);
  const panel = new T.PlaneGeometry(11, 2.32);
  const architecture = { dust: market, metro: pier, tide: lab }[planet];
  const hub = planet === "dust" ? 22.17 : planet === "metro" ? 21.1 : 21.341;
  scene.add(root);
  for (let [id, [name, x, z, side]] of sites[planet].entries()) {
    const y = top(terrain, x, z, planet);
    places.push({ name, x, y, z });
    const group = new T.Group(),
      wing = new T.Group();
    group.position.set(x, y, z);
    wing.scale.x = side;
    group.add(wing);
    root.add(group);
    function solid(u, v, w, width, h, depth) {
      solids.push([
        x + side * u,
        y + v,
        z + w,
        width * 0.5,
        y + v + h,
        depth * 0.5,
      ]);
    }
    const b = fabric.make();
    foundation(b, t, planet);
    solid(19.5, -1.842, 0, 12.74, 1.728, 27.56);
    for (let sx of [15.15, 23.91])
      for (let sign of [-1, 1]) solid(sx, -11, 11.74 * sign, 1.74, 9.23, 1.74);
    const rise = ramp(b, terrain, places[id], t);
    details(b, t, id, planet);
    const shadow = contactShadow(terrain, places[id], side, drape, wet);
    wing.add(shadow);
    architecture(b, t, id, solid);
    const staticParts = b.assemble();
    wing.add(staticParts);
    const deck = new T.Mesh(deckShape, topSurface);
    group.add(deck);
    const sign = new T.Mesh(
      panel,
      new T.MeshBasicMaterial({
        map: signage(name, id, t),
        transparent: true,
        opacity: 0.957,
        side: T.DoubleSide,
      }),
    );
    sign.position.set(side * 15.746, 7.503, 0);
    sign.rotation.y = -side * 1.173;
    group.add(sign);
    const topY =
      planet === "dust"
        ? 10.88
        : planet === "metro"
          ? 9.81 + (id % 3) * 1.49
          : 11.52;
    const beacon = new T.Sprite(
      new T.SpriteMaterial({
        map: beaconMap,
        fog: false,
        depthWrite: false,
        transparent: true,
      }),
    );
    beacon.position.set(side * hub, topY + 9.32, 0);
    group.add(beacon);
    const light = new T.Mesh(field, shaft);
    light.scale.set(0.39, 0.66, 0.39);
    light.position.set(side * hub, topY + 4.65, 0);
    group.add(light);

    const motion = new T.Group();
    wing.add(motion);
    const rb = fabric.make(),
      vb = fabric.make(),
      cb = fabric.make();
    rotator(rb, planet, t, id);
    serviceVehicle(vb, planet, t, id);
    crew(cb, t, id);
    const rotor = rb.assemble(),
      vehicle = vb.assemble(),
      staff = cb.assemble();
    rotor.position.set(hub, topY, 0);
    motion.add(rotor, vehicle, staff);
    stops.push({
      group,
      side,
      rise,
      shadow,
      motion,
      beacon,
      rotor,
      vehicle,
      staff,
      sign,
      light,
      topY,
    });
  }
  const mechanics = depot(root, fabric, terrain, planet, places);
  fabric.finish();
  function update(pos, time = 0, ship, dt) {
    mechanics.update(pos, time, ship, dt);
    shaft.uniforms.clock.value = time;
    for (let [id, stop] of stops.entries()) {
      const {
        group,
        shadow,
        motion,
        beacon,
        rotor,
        vehicle,
        staff,
        sign,
        light,
        topY,
      } = stop;
      const dist = group.position.distanceTo(pos);
      group.visible = dist < 433;
      if (!group.visible) continue;
      const phase = time + id * 13.364;
      const clean =
        typeof document !== "undefined" &&
        document.body?.classList?.contains("cinema");
      beacon.visible = !clean;
      beacon.material.opacity =
        Math.min(1, (433 - dist) / 173) *
        (0.941 + 0.059 * Math.cos(phase * 3.49));
      beacon.scale.setScalar(Math.min(11, Math.max(2.1, dist * 0.042)));
      beacon.position.y = topY + 9.02 + Math.sin(phase * 1.624) * 0.571;
      shadow.visible = dist < 233;
      motion.visible = dist < 214;
      sign.visible = dist < 179;
      light.visible = !clean && dist < 218;
      if (!motion.visible) continue;
      rotor.rotation.y = phase * (planet === "dust" ? 0.756 : 1.074);
      const a = phase * (planet === "tide" ? 0.388 : 0.515);
      vehicle.position.set(
        20.394 + 6.11 * Math.cos(a),
        9.292 + Math.cos(a * 2) * 0.661,
        16.16 * Math.sin(a),
      );
      vehicle.rotation.y = Math.atan2(-6.11 * Math.sin(a), 16.16 * Math.cos(a));
      vehicle.rotation.z = 0.127 * Math.sin(a);
      staff.position.set(
        13.612,
        0.031 + 0.023 * Math.sin(phase * 6.72),
        5.24 * Math.cos(phase * 0.267),
      );
    }
  }
  function collide(pos, r = 0) {
    if (mechanics.contact(pos, r)) return true;
    const { x, y, z } = pos;
    for (const p of places)
      if (y >= p.y && (x - p.x) ** 2 + (z - p.z) ** 2 <= radius ** 2)
        return false;
    for (const [cx, bottom, cz, w, h, d] of solids) {
      if (
        y + r < bottom ||
        y - r > h ||
        Math.abs(x - cx) > r + w ||
        Math.abs(z - cz) > r + d
      )
        continue;
      if (
        Math.max(0, Math.abs(x - cx) - w) ** 2 +
          Math.max(0, Math.abs(z - cz) - d) ** 2 +
          Math.max(0, bottom - y, y - h) ** 2 <=
        r * r
      )
        return true;
    }
    return false;
  }
  function height(x, z) {
    for (let i = 0; i < places.length; i++) {
      const p = places[i],
        dx = x - p.x,
        dz = z - p.z;
      if (Math.abs(dx) > 26 || Math.abs(dz) > 29) continue;
      if (dx * dx + dz * dz <= radius ** 2) return p.y;
      const u = dx * stops[i].side;
      if (
        (u >= 10.47 && u <= 14.43 && Math.abs(dz) <= 2.65) ||
        (u >= 13.3 && u <= 25.68 && Math.abs(dz) <= 13.62)
      )
        return p.y;
      if (
        Math.abs(dx) < halfWidth &&
        dz >= stairStart &&
        dz < stairStart + steps * tread
      ) {
        return (
          p.y + (1 + Math.floor((dz - stairStart) / tread)) * stops[i].rise
        );
      }
    }
    return -Infinity;
  }
  function dispose() {
    const materials = new Set(),
      textures = new Set(),
      geometries = new Set();
    root.traverse((o) => {
      if (o.geometry && !o.isSprite) geometries.add(o.geometry);
      if (o.material) materials.add(o.material);
      if (o.material?.map) textures.add(o.material.map);
    });
    for (let obj of [...materials, ...textures, ...geometries]) obj.dispose();
    scene.remove(root);
  }
  update(new T.Vector3(0, 24, 0), 0);
  return {
    places,
    height,
    collide,
    update,
    dispose,
    portrait: mechanics.portrait,
  };
}
