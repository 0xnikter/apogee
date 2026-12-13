import * as T from "three";
import { group, TAU, bitmap } from "./models.js";

// Helix is a pair of articulated polar shells around an open, luminous torus.
// Angular coordinates are measured from +Z, the orbit camera's initial view.
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
const carbon = 0x202738,
  basalt = 0x303a4d,
  armor = 0x8493a5,
  edge = 0xb3c6d7,
  bronze = 0xac6342;
const amber = 0xff7831,
  ember = 0xe44618,
  ice = 0x8ddaff,
  nacre = 0xffded0;
let palette;
function surface() {
  const rand = rng(3268);
  const tex = bitmap(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = "#434a52";
    ctx.fillRect(0, 0, w, h);
    let tone;
    function plate(x, y, sx, sy, depth) {
      if (depth && sx > 16 && sy > 14) {
        const cut = 0.22 + rand() * 0.56;
        if (sx * rand() > sy * rand() * 0.75) {
          const dx = Math.round(sx * cut);
          plate(x, y, dx, sy, depth - 1);
          plate(x + dx, y, sx - dx, sy, depth - 1);
        } else {
          const dy = Math.round(sy * cut);
          plate(x, y, sx, dy, depth - 1);
          plate(x, y + dy, sx, sy - dy, depth - 1);
        }
        return;
      }
      tone = Math.floor(149 + rand() * 99);
      ctx.fillStyle = "rgb(" + tone + "," + tone + "," + tone + ")";
      ctx.fillRect(x + 1, y + 1, sx - 1, sy - 1);
      if (rand() > 0.74 && sx > 15 && sy > 11) {
        ctx.fillStyle = "#45494c";
        for (let i = 0; i < Math.floor((sx - 6) / 5); i++)
          ctx.fillRect(x + i * 5 + 4, y + 3, 2, sy - 5);
      }
      if (sy > 12 && sx > 14) {
        ctx.fillStyle = "#1d2534";
        for (let i = 0; i < 2; i++)
          for (let j = 0; j < 2; j++)
            ctx.fillRect(x + 2 + (sx - 5) * i, y + 2 + (sy - 5) * j, 1.3, 1.2);
      }
      ctx.fillStyle = "#ffffffe5";
      ctx.fillRect(x + 1, y + 1, sx - 1, 1);
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 16; j++) plate(128 * i, 64 * j, 128, 64, 3);
    for (let i = 0; i < 7300; i++) {
      ctx.fillStyle = rand() > 0.5 ? "#131a2324" : "#ffffff34";
      ctx.fillRect(rand() * w, rand() * h, rand() * 12, 1 + rand() * 2);
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const deck = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.035,
    metalness: 0.43,
    roughness: 0.48,
    side: T.DoubleSide,
  });
  const trim = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.48,
    roughness: 0.43,
    side: T.DoubleSide,
  });
  const lamps = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  return { deck, trim, lamps };
}
const colorCache = new Map();
function shade(c) {
  if (!colorCache.has(c)) colorCache.set(c, new T.Color(c).toArray());
  return colorCache.get(c);
}
// Indexed strips keep curved paneling, end caps, docking collars and frame
// details in a few GPU batches. Each point in a profile is (radius,y).
class Strips {
  constructor(material) {
    this.material = material;
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
  }
  point(a, r, y, nr, ny, c, u, v, na = 0) {
    const x = Math.sin(a),
      z = Math.cos(a);
    this.p.push(x * r, y, z * r);
    this.n.push(x * nr + z * na, ny, z * nr - x * na);
    this.c.push(...shade(c));
    this.uv.push(u, v);
  }
  line(a, b, n, points, c, { twist = 0, stripe = 0 } = {}) {
    let vv = 0;
    for (let k = 1; k < points.length; k++) {
      const [r, y] = points[k - 1],
        [R, Y] = points[k],
        l = Math.hypot(R - r, Y - y);
      const nr = (Y - y) / l,
        ny = (r - R) / l;
      const m = this.p.length / 3,
        rt = (r + R) * 0.5;
      const color = Array.isArray(c) ? c[(k - 1) % c.length] : c;
      for (let j = 0; j <= n; j++) {
        const t = j / n,
          u = a + (b - a) * t;
        this.point(
          u + twist * y,
          r,
          y,
          nr,
          ny,
          color,
          u * rt * 0.19,
          vv + stripe,
        );
        this.point(
          u + twist * Y,
          R,
          Y,
          nr,
          ny,
          color,
          u * rt * 0.19,
          vv + l * 0.19 + stripe,
        );
        const i = m + j * 2;
        if (j < n) this.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
      vv += l * 0.19;
    }
  }
  // Edge treatment on curved rectangular tiles and arc segments.
  belt(a, b, n, r, y, w, h, c, thickness = 0.03, rim = edge, caps = true) {
    const v = Math.min(h * 0.28, w * 0.33, thickness);
    const profile = [
      [r - w, y - h / 2],
      [r - v, y - h / 2],
      [r, y - h / 2 + v],
      [r, y + h / 2 - v],
      [r - v, y + h / 2],
      [r - w, y + h / 2],
      [r - w, y - h / 2],
    ];
    this.line(a, b, n, profile, [carbon, rim, c, rim, c, basalt]);
    if (caps && b - a < TAU - 0.001) this.ends(a, b, profile, basalt);
  }
  ends(a, b, profile, c, twist = 0) {
    for (const end of [-1, 1]) {
      const start = this.p.length / 3;
      for (let j = 0; j < profile.length - 1; j++) {
        const [r, y] = profile[j];
        this.point(
          (end === 1 ? b : a) + twist * y,
          r,
          y,
          0,
          0,
          c,
          r * 0.2,
          y * 0.2,
          end,
        );
        if (j >= 2) this.i.push(start, start + j - 1, start + j);
      }
    }
  }
  tube(points, c, n = 96) {
    this.line(0, TAU, n, points, c);
  }
  stripe(a, b, n, r, y, h, c) {
    this.line(
      a,
      b,
      n,
      [
        [r, y - h / 2],
        [r, y + h / 2],
      ],
      c,
    );
  }
  finish(target) {
    if (!this.p.length) return;
    const geo = new T.BufferGeometry();
    for (const [key, data, width] of [
      ["position", this.p, 3],
      ["normal", this.n, 3],
      ["color", this.c, 3],
      ["uv", this.uv, 2],
    ]) {
      geo.setAttribute(key, new T.Float32BufferAttribute(data, width));
    }
    geo.setIndex(this.i);
    target.add(new T.Mesh(geo, this.material));
  }
}
function workshop(group) {
  const deck = new Strips(palette.deck),
    trim = new Strips(palette.trim),
    lamp = new Strips(palette.lamps);
  const finish = () => {
    deck.finish(group);
    trim.finish(group);
    lamp.finish(group);
  };
  return { deck, trim, lamp, finish };
}
function arcPoint(r, lat, sign) {
  return [Math.cos(lat) * r, Math.sin(lat) * r * sign];
}
function skin(part) {
  const { deck, trim, lamp, finish } = workshop(part);
  const rand = rng(29075);
  // Recesses reveal a dark truss lattice and illuminated service corridors.
  for (const side of [-1, 1]) {
    const core = [];
    for (let i = 0; i <= 18; i++)
      core.push(arcPoint(5.44, 0.084 + i * (1.482 / 18), side));
    if (side < 0) core.reverse();
    deck.tube(core, basalt, 80);
    for (let row = 0; row < 8; row++) {
      const lat = 0.149 + row * 0.16;
      const r = 5.484 * Math.cos(lat),
        y = side * 5.484 * Math.sin(lat);
      trim.tube(
        [
          [r - 0.11, y - 0.095],
          [r + 0.04, y - 0.082],
          [r + 0.04, y + 0.081],
          [r - 0.15, y + 0.096],
        ],
        [armor, carbon, armor],
        64,
      );
      for (let j = 0; j < 96; j++) {
        const a = (TAU * j) / 96;
        if (rand() > 0.34)
          lamp.stripe(
            a,
            a + 0.025,
            1,
            r + 0.051,
            y,
            0.038,
            rand() > 0.83 ? amber : ice,
          );
      }
    }
    // Helical cuts at the tile boundaries form openings down to the core.
    const rows = [0.105, 0.247, 0.48, 0.716, 0.967, 1.145, 1.32];
    for (let row = 0; row < rows.length - 1; row++) {
      const count = row > 3 ? 12 : 24;
      const delta = TAU / count;
      for (let j = 0; j < count; j++) {
        const rr = 5.72 + rand() * 0.089 + (row === 0 ? 0.12 : 0);
        const hullColor =
          j % 6 === 1 ? 0x52667f : rand() > 0.28 ? armor : 0xaeb9c4;
        const start = rows[row] + 0.009,
          end = rows[row + 1] - 0.005;
        const lo = side === 1 ? start : end,
          hi = side === 1 ? end : start;
        const a = delta * j + (j % (count / 6) === 0 ? 0.043 : 0.004);
        const b = delta * (j + 1) - 0.004;
        const twist = side * 0.071;
        const profile = [
          arcPoint(rr - 0.22, lo, side),
          arcPoint(rr - 0.035, lo, side),
          arcPoint(rr, lo + 0.009 * side, side),
          arcPoint(rr + 0.008, (lo + hi) * 0.5, side),
          arcPoint(rr, hi - 0.009 * side, side),
          arcPoint(rr - 0.035, hi, side),
          arcPoint(rr - 0.21, hi, side),
          arcPoint(rr - 0.22, lo, side),
        ];
        deck.line(
          a,
          b,
          row > 3 ? 7 : 4,
          profile,
          [basalt, edge, hullColor, hullColor, edge, carbon, carbon],
          { twist, stripe: rand() },
        );
        trim.ends(a, b, profile, basalt, twist);
        if (row === 0 || row === 3 || j % 3 === 0) {
          const lat = start + 0.03;
          const p = arcPoint(rr + 0.021, lat, side);
          const t = a + twist * p[1];
          const d = (b - a) * 0.102;
          for (let k = 0; k < 8; k++) {
            lamp.stripe(
              t + 0.019 + d * k,
              t + 0.018 + d * (k + 0.75),
              1,
              p[0] + 0.015,
              p[1],
              row === 0 ? 0.037 : 0.026,
              j % 4 ? ice : amber,
            );
          }
        }
        if (j % (count / 6) === 0) {
          trim.line(
            a - 0.031,
            a - 0.022,
            1,
            [arcPoint(5.604, lo, side), arcPoint(5.605, hi, side)],
            bronze,
            { twist },
          );
          lamp.line(
            a - 0.015,
            a - 0.011,
            1,
            [arcPoint(5.621, lo, side), arcPoint(5.621, hi, side)],
            ice,
            { twist },
          );
        }
      }
    }
    // Tapered pole bearing, circular radiators and long thin beacon spires.
    for (let i = 0; i < 6; i++) {
      const r = 1.61 - i * 0.208,
        h = 5.59 + i * 0.114;
      trim.belt(
        0,
        TAU,
        44,
        r,
        side * h,
        0.28,
        0.181,
        i % 2 ? basalt : armor,
        0.021,
        edge,
      );
      if (i % 2 !== 0) lamp.stripe(0, TAU, 44, r + 0.007, side * h, 0.026, ice);
    }
    trim.tube(
      [
        [0, side * 6.37],
        [0.36, side * 6.35],
        [0.59, side * 6.1],
      ],
      armor,
      40,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      const h = 6.01 + 0.64 * (i % 3 === 0 ? 1 : rand() * 0.7);
      trim.line(
        a - 0.019,
        a + 0.019,
        2,
        [
          [1.11, side * 5.79],
          [1.108, side * h],
          [1.054, side * h],
          [1.062, side * 5.76],
        ],
        alloyTint(i),
      );
      lamp.line(
        a - 0.02,
        a + 0.02,
        2,
        [
          [1.11, side * (h - 0.043)],
          [1.11, side * h],
        ],
        i % 2 ? ember : ice,
      );
    }
  }
  finish();
}
const alloyTint = (i) => (i % 2 ? edge : armor);
function engineHub(parent, sprite) {
  const { deck, trim, lamp, finish } = workshop(parent);
  // A deeply recessed, white-hot equatorial plasma conduit.
  deck.tube(
    [
      [4.91, -0.76],
      [4.86, -0.42],
      [4.84, 0.42],
      [4.91, 0.76],
    ],
    carbon,
  );
  for (const side of [-1, 1]) {
    deck.tube(
      [
        [5.8, side * 0.764],
        [5.8, side * 0.515],
        [5.2, side * 0.392],
        [4.88, side * 0.384],
        [4.88, side * 0.16],
      ],
      [basalt, armor, bronze, carbon],
    );
    for (let i = 0; i < 3; i++) {
      let r = 5.89 + 0.036 * i;
      trim.belt(
        0,
        TAU,
        96,
        r,
        side * (0.481 + i * 0.085),
        0.3,
        0.061,
        carbon,
        0.016,
        armor,
      );
    }
    lamp.stripe(0, TAU, 96, 5.817, side * 0.421, 0.069, ember);
    lamp.stripe(0, TAU, 96, 5.96, side * 0.563, 0.021, ice);
  }
  lamp.stripe(0, TAU, 96, 4.91, 0, 0.39, amber);
  lamp.stripe(0, TAU, 96, 4.92, 0, 0.11, nacre);
  for (let i = 0; i < 72; i++) {
    const a = (TAU * i) / 72;
    const r = i % 6 === 0 ? 5.679 : 5.25;
    trim.line(
      a - 0.012,
      a + 0.012,
      2,
      [
        [r, -0.56],
        [r - 0.15, -0.22],
        [r - 0.15, 0.22],
        [r, 0.56],
      ],
      bronze,
    );
    lamp.stripe(a - 0.009, a + 0.009, 2, r - 0.117, 0, 0.24, ember);
  }
  finish();
  if (sprite)
    for (let i = 0; i < 15; i++) {
      const a = (TAU * i) / 15;
      sprite(
        parent,
        0xff560d,
        5.74 * Math.sin(a),
        0,
        5.74 * Math.cos(a),
        3.7,
        1.58,
      ).material.opacity = 0.64;
    }
}
function orbitalRing(parent, side, sprite) {
  const band = group(parent, 0, side * 0.154, 0);
  band.userData.spin = 0.068 * side;
  const { deck, trim, lamp, finish } = workshop(band);
  const rand = rng(1728 + (side > 0 ? 4 : 0));
  const r = side === 1 ? 7.34 : 6.74;
  trim.belt(0, TAU, 128, r - 0.083, 0, 0.23, 0.09, carbon, 0.014, armor);
  for (let j = 0; j < 3; j++) {
    const R = r - 0.1 - 0.079 * j;
    trim.tube(
      [
        [R, -0.077],
        [R, 0.077],
        [R - 0.033, 0.082],
        [R - 0.033, -0.071],
      ],
      j === 1 ? bronze : edge,
      116,
    );
    if (j === 0) lamp.stripe(0, TAU, 116, R + 0.003, 0, 0.026, ice);
  }
  for (let i = 0; i < 48; i++) {
    const a = (TAU * (i + 0.034)) / 48,
      b = a + 0.124,
      h = i % 4 === 0 ? 0.33 : 0.217;
    if (i % 8 === 0) {
      deck.belt(
        a - 0.013,
        b + 0.014,
        4,
        r + 0.221,
        0,
        0.633,
        0.43,
        armor,
        0.08,
      );
      trim.line(
        a + 0.003,
        b - 0.005,
        4,
        [
          [r + 0.229, -0.108],
          [r + 0.229, 0.117],
        ],
        carbon,
      );
      for (let k = 0; k < 9; k++) {
        const theta = a + 0.013 + k * 0.011;
        lamp.stripe(
          theta,
          theta + 0.006,
          1,
          r + 0.235,
          0,
          0.088,
          k % 3 ? amber : nacre,
        );
      }
      trim.belt(
        a + 0.02,
        b - 0.015,
        4,
        r + 0.296,
        side * 0.182,
        0.341,
        0.09,
        bronze,
      );
      const ang = a + 0.062;
      if (sprite && side > 0)
        sprite(
          band,
          0xff9543,
          Math.sin(ang) * (r + 0.24),
          0,
          Math.cos(ang) * (r + 0.24),
          1.5,
          0.9,
        ).material.opacity = 0.42;
      continue;
    }
    if (i % 4 === 2) {
      for (let k = 0; k < 7; k++) {
        const u = a + k * 0.018;
        trim.line(
          u,
          u + 0.006,
          1,
          [
            [r - 0.293, -0.118],
            [r + 0.069, 0.101],
          ],
          edge,
        );
      }
    } else {
      deck.belt(a, b, 3, r + 0.12, 0, 0.496, h, i % 2 ? armor : edge, 0.033);
      trim.stripe(a + 0.004, b - 0.004, 3, r + 0.126, 0, 0.095, carbon);
      for (let k = 0; k < 12; k++) {
        const u = a + 0.009 + k * 0.009;
        if (rand() > 0.21)
          lamp.stripe(
            u,
            u + 0.006,
            1,
            r + 0.132,
            0,
            0.034,
            i % 5 ? ice : nacre,
          );
      }
    }
  }
  finish();
}
export function citadel(sprite) {
  palette ??= surface();
  const root = group(),
    shell = group(root);
  skin(shell);
  shell.userData.spin = -0.019;
  engineHub(root, sprite);
  for (const side of [-1, 1]) orbitalRing(root, side, sprite);
  return root;
}
