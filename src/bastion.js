import * as T from "three";
import { group, TAU, bitmap } from "./models.js";

// Helix holds two hemispheres together across a recessed equatorial channel.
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
const amber = 0xffbb75,
  ice = 0xb3ddff,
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
      tone = Math.floor(167 + rand() * 78);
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
      if (sx > 20 && sy > 18 && rand() < 0.43) {
        ctx.fillStyle = "#384656";
        ctx.fillRect(x + 5, y + 5, sx - 12, sy - 10);
        ctx.fillStyle = "#8c9aaa";
        for (let k = 0; k < 3; k++)
          ctx.fillRect(
            x + 5 + (k * (sx - 13)) / 3,
            y + 6,
            (sx - 14) / 3 - 1,
            sy - 14,
          );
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
  tex.anisotropy = 6;
  // A second independent scale of recessed bays. The layout is read by
  // both the albedo and tangent-space material response.
  const windows = bitmap(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = "#010206";
    ctx.fillRect(0, 0, w, h);
    for (let y = 4; y < 1024; y += 8) {
      if (rand() < 0.43) continue;
      for (let x = 3; x < 1024;) {
        const len = Math.floor(rand() * 11 + 3);
        const color = rand() < 0.87 ? "#b5e3ff" : "#ffba7d";
        for (let i = 0; i < len; i++) {
          ctx.fillStyle = rand() < 0.26 ? "#142d4f" : color;
          ctx.fillRect(x + 5 * i, y, 2 + rand(), 1.42);
        }
        x += 5 * len + 16 + Math.floor(rand() * 85);
      }
    }
  });
  windows.wrapS = windows.wrapT = T.RepeatWrapping;
  windows.anisotropy = 4;
  const deck = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.006,
    emissiveMap: windows,
    emissive: 0xffe6c6,
    emissiveIntensity: 1.55,
    roughnessMap: tex,
    metalness: 0.27,
    roughness: 0.83,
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
// Arena simulation treats the outside of Helix as a 30-unit sphere at 3.88x.
// The simulator itself checks triangles, including the floor of the recess.
const radius = 7.684;
const eye = new T.Vector3(-0.41, 0.626, 0.68).normalize();
const aperture = 2.094,
  lip = 7.396,
  depth = 1.01;
const dishHeight = (r) => lip - depth + depth * (r / aperture) ** 2;

// Pull the supporting shell below the reflector. There is no hidden sphere
// across the mouth, so a close camera or ship really can enter the bowl.
function excavate(batch) {
  const pos = batch.p;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i],
      y = pos[i + 1],
      z = pos[i + 2];
    const along = x * eye.x + y * eye.y + z * eye.z;
    if (along < 6.95) continue;
    const q = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
    if (q > aperture + 0.162) continue;
    const offset = dishHeight(Math.min(q, aperture)) - 0.141 - along;
    pos[i] += eye.x * offset;
    pos[i + 1] += eye.y * offset;
    pos[i + 2] += eye.z * offset;
  }
}

// A patch follows meridians and has smoothly varying geodesic normals.
// Narrower districts use the same atlas frequency as their larger neighbours.
function patch(mesh, a, b, low, high, r, color, u = 0, v = 0) {
  const index = mesh.p.length / 3,
    du = (b - a) * r * Math.cos((low + high) * 0.5) * 0.49;
  for (const lat of [low, high]) {
    const c = Math.cos(lat),
      s = Math.sin(lat),
      t = v + (lat - low) * r * 0.49;
    mesh.point(a, r * c, r * s, c, s, color, u, t);
    mesh.point(b, r * c, r * s, c, s, color, u + du, t);
  }
  mesh.i.push(index, index + 1, index + 2, index + 2, index + 1, index + 3);
}

function shell(deck, trim, lamp, small) {
  const random = rng(731301);
  const alloys = [
    0xb5c2ce, 0xe2e4e6, 0xc3cdd5, 0xaab5be, 0x939fae, 0xd3dadf, 0xf2f1e9,
  ];
  const seam = 0.0165;
  for (const sign of [-1, 1]) {
    // A dark continuous substructure appears in the gaps. Sharing vertices
    // on every latitude keeps the inner hemisphere cheap even on a phone.
    const count = small ? 96 : 144,
      rings = small ? 19 : 28;
    for (let i = 0; i <= rings; i++) {
      const t = sign * (seam + ((Math.PI / 2 - seam) * i) / rings);
      const c = Math.cos(t),
        s = Math.sin(t),
        r = radius - 0.038;
      for (let j = 0; j <= count; j++) {
        const n = trim.p.length / 3;
        trim.point(
          (j * TAU) / count,
          c * r,
          s * r,
          c,
          s,
          basalt,
          j / count,
          i / rings,
        );
        if (i && j) {
          const p = n - count - 2;
          if (sign > 0) trim.i.push(p, p + 1, n, p, n, n - 1);
          else trim.i.push(p, n, p + 1, p, n - 1, n);
        }
      }
    }
    let start = seam;
    for (let row = 0; start < 1.516; row++) {
      const height = Math.min(
        1.534 - start,
        (small ? 1.31 : 1) *
          (row % 9 === 2
            ? 0.023
            : row % 9 === 5
              ? 0.069
              : 0.036 + random() * 0.021),
      );
      const gap = Math.min(height * 0.21, row % 7 === 4 ? 0.004 : 0.00142);
      const a = sign * (start + gap * 0.5),
        b = sign * (start + height - gap * 0.5);
      const lo = Math.min(a, b),
        hi = Math.max(a, b),
        lat = (lo + hi) * 0.5;
      const columns = Math.max(
        9,
        Math.round(
          (small ? 76 : 109) * Math.cos(lat) * (row % 6 === 1 ? 0.79 : 1),
        ),
      );
      const step = TAU / columns,
        offset = step * random();
      for (let col = 0; col < columns; col++) {
        const u = col * step + offset,
          half = step * (col % 11 === 3 ? 0.466 : 0.488);
        const r = radius + 0.012 + random() * 0.015;
        const district = (Math.floor(col / 4) + Math.floor(row / 3) * 3) % 11;
        const color =
          row % 9 === 2
            ? armor
            : district === 3
              ? 0xa2abb5
              : district === 6
                ? 0xd4d7da
                : alloys[Math.floor(random() * alloys.length)];
        patch(deck, u - half, u + half, lo, hi, r, color, random(), random());
        const dot =
          Math.cos(lat) * (eye.x * Math.sin(u) + eye.z * Math.cos(u)) +
          eye.y * Math.sin(lat);
        if (dot > 0.922) continue;
        // Terraces cast a silhouette at grazing angles. Two nested
        // setbacks leave narrow service galleries and docking lights.
        if (!small && (row * 23 + col * 13) % 6 === 1) {
          const l = u - half * 0.9,
            right = u + half * 0.87,
            y0 = lo + 0.13 * height,
            y1 = hi - 0.12 * height;
          const depth = 0.031 + 0.022 * random();
          const block = (left, right, low, high, rad, col) => {
            patch(deck, left, right, low, high, rad, col, random(), random());
            for (const [a, b] of [
              [
                [left, low],
                [right, low],
              ],
              [
                [right, low],
                [right, high],
              ],
              [
                [right, high],
                [left, high],
              ],
              [
                [left, high],
                [left, low],
              ],
            ]) {
              const idx = trim.p.length / 3;
              for (const [ang, theta] of [a, b]) {
                for (const size of [r - 0.006, rad]) {
                  const c = Math.cos(theta),
                    s = Math.sin(theta);
                  trim.point(ang, size * c, size * s, c, s, carbon, 0, 0);
                }
              }
              trim.i.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
            }
          };
          block(l, right, y0, y1, r + depth, color);
          block(
            l + 0.002,
            u + 0.003,
            y0 + 0.051 * height,
            y1 - 0.19 * height,
            r + depth + 0.012,
            armor,
          );
          patch(
            lamp,
            l + 0.001,
            right - 0.001,
            y1 - 0.15 * height,
            y1 - 0.127 * height,
            r + depth + 0.003,
            ice,
          );
          continue;
        }
        const style = Math.floor(random() * 11);
        if (style === 1) {
          patch(
            trim,
            u - half * 0.77,
            u + half * 0.77,
            lat - height * 0.21,
            lat + height * 0.28,
            r + 0.009,
            carbon,
          );
          if (!small)
            for (let j = -1; j <= 1; j++) {
              const mid = u + half * j * 0.454;
              patch(
                trim,
                mid - half * 0.128,
                mid + half * 0.128,
                lat - height * 0.151,
                lat + height * 0.212,
                r + 0.012,
                armor,
              );
            }
        } else if (style === 2) {
          // A maintenance slot with a silver sill. Alternate the raised end
          // so several adjacent districts never read as one repeated glyph.
          const side = col % 2 ? 1 : -1;
          const slot = u + half * side * 0.14;
          patch(
            trim,
            slot - half * 0.55,
            slot + half * 0.55,
            lat - height * 0.11,
            lat + height * 0.19,
            r + 0.009,
            basalt,
          );
          patch(
            trim,
            u - half * 0.77,
            u + half * 0.77,
            lat - height * 0.18,
            lat - height * 0.107,
            r + 0.012,
            edge,
          );
          if ((row + col) % 3 === 1)
            patch(
              lamp,
              slot - half * 0.36,
              slot + half * 0.36,
              lat,
              lat + height * 0.099,
              r + 0.014,
              nacre,
            );
        } else if (style === 3 || style === 4) {
          patch(
            trim,
            u - half * 0.91,
            u + half * 0.91,
            lat + 0.12 * height,
            lat + 0.23 * height,
            r + 0.01,
            basalt,
          );
        }
        if (random() < (small ? 0.23 : 0.39)) {
          const strips = small ? 2 : 2 + Math.floor(random() * 3);
          for (let k = 0; k < strips; k++) {
            const j = u + ((k + 0.5) / strips - 0.5) * 1.76 * half;
            const size = (half * (0.37 + random() * 0.39)) / strips;
            patch(
              lamp,
              j - size,
              j + size,
              lo + 0.002,
              lo + 0.0044 + 0.0031 * random(),
              r + 0.014,
              (row + col) % 8 ? ice : amber,
            );
          }
        }
      }
      start += height;
    }
    trim.belt(0, TAU, 32, 0.486, sign * 7.67, 0.411, 0.109, armor, 0.016, edge);
    lamp.stripe(0, TAU, 32, 0.488, sign * 7.688, 0.021, nacre);
  }
  excavate(deck);
  excavate(trim);
  excavate(lamp);
}

function channel(trim, lamp, small) {
  const n = small ? 96 : 144,
    step = TAU / n;
  trim.stripe(0, TAU, n, 7.452, 0, 0.307, carbon);
  for (const sign of [-1, 1]) {
    trim.belt(
      0,
      TAU,
      n,
      7.704,
      sign * 0.134,
      0.291,
      0.051,
      basalt,
      0.009,
      edge,
    );
    trim.belt(
      0,
      TAU,
      n,
      7.514,
      sign * 0.086,
      0.109,
      0.024,
      armor,
      0.004,
      bronze,
    );
    trim.stripe(0, TAU, n, 7.713, sign * 0.168, 0.018, armor);
  }
  const random = rng(4368);
  for (let i = 0; i < n; i++) {
    const a = step * i;
    if (i % (n / 12) === 0) {
      // Twelve pressurised arrival locks with nested approach lamps.
      trim.belt(
        a - step * 0.41,
        a + step * 0.41,
        2,
        7.569,
        0,
        0.149,
        0.206,
        basalt,
        0.021,
        armor,
      );
      trim.stripe(a - step * 0.35, a + step * 0.35, 2, 7.574, 0, 0.127, carbon);
      for (const sign of [-1, 1])
        lamp.stripe(
          a - step * 0.34,
          a + step * 0.34,
          2,
          7.583,
          sign * 0.062,
          0.022,
          ice,
        );
      lamp.stripe(a - 0.005, a + 0.005, 1, 7.588, 0, 0.057, nacre);
      for (const sign of [-1, 1])
        lamp.stripe(
          a - step * 0.23,
          a + step * 0.23,
          2,
          7.718,
          sign * 0.153,
          0.029,
          amber,
        );
    } else {
      trim.stripe(
        a - step * 0.491,
        a - step * 0.406,
        1,
        7.531,
        0,
        0.219,
        i % 5 ? armor : bronze,
      );
      for (let j = -1; j <= 1; j++)
        if (random() > 0.23) {
          const b = a + step * (random() * 0.47 - 0.36);
          lamp.stripe(
            b,
            b + step * 0.327,
            1,
            7.506,
            j * 0.047,
            0.024,
            i % 7 ? ice : amber,
          );
        }
    }
  }
}

function observatory(parent, small) {
  const bowl = group(parent);
  bowl.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), eye);
  const { deck, trim, lamp, finish } = workshop(bowl);
  const slices = small ? 64 : 96,
    rows = small ? 11 : 16;
  const random = rng(30971);
  for (let j = 0; j < rows; j++) {
    const outer = aperture - ((aperture - 0.214) * j) / rows;
    const inner = aperture - ((aperture - 0.214) * (j + 1)) / rows;
    for (let i = 0; i < slices; i++) {
      const a = (TAU * i) / slices,
        b = (TAU * (i + 1)) / slices;
      const hue =
        j === 2 || j === rows - 4
          ? 0x596776
          : random() > 0.5
            ? 0x929eab
            : 0xa5adbb;
      deck.line(
        a,
        b,
        1,
        [
          [outer, dishHeight(outer)],
          [inner, dishHeight(inner)],
        ],
        hue,
        { stripe: j * 0.133 },
      );
    }
  }
  // The collar extends below the cut edges of the rectangular pressure tiles.
  trim.tube(
    [
      [2.829, 7.138],
      [2.448, 7.249],
      [2.279, 7.325],
      [2.247, 7.409],
      [2.202, 7.443],
      [2.039, 7.427],
      [2.017, 7.362],
      [2.017, 7.275],
    ],
    [basalt, armor, carbon, edge, basalt, edge, carbon],
    slices,
  );
  for (let i = 0; i < 36; i++) {
    const a = (TAU * i) / 36;
    trim.line(
      a + 0.009,
      a + 0.152,
      3,
      [
        [2.201, 7.454],
        [2.073, 7.448],
      ],
      i % 4 ? armor : bronze,
    );
    if (i % 3 === 0)
      lamp.line(
        a + 0.017,
        a + 0.122,
        2,
        [
          [2.136, 7.458],
          [2.122, 7.456],
        ],
        ice,
      );
    const rib = [];
    for (let j = 0; j <= 7; j++) {
      const r = 2.047 - j * 0.256;
      rib.push([r, dishHeight(r) + 0.016]);
    }
    trim.line(a, a + (i % 3 ? 0.006 : 0.014), 1, rib, i % 3 ? basalt : edge);
  }
  for (const r of [0.399, 0.861, 1.565, 1.867]) {
    const y = dishHeight(r);
    trim.tube(
      [
        [r + 0.036, y + 0.025],
        [r + 0.008, y + 0.046],
        [r - 0.012, y + 0.038],
        [r - 0.034, y - 0.027],
      ],
      [carbon, edge, basalt],
      slices,
    );
  }
  const floor = lip - depth;
  trim.tube(
    [
      [0.286, floor - 0.031],
      [0.285, floor + 0.054],
      [0.238, floor + 0.083],
      [0, floor + 0.08],
    ],
    [carbon, armor, basalt],
    36,
  );
  for (let i = 0; i < 15; i++) {
    const a = (TAU * i) / 15;
    trim.line(
      a,
      a + 0.348,
      2,
      [
        [0.212, floor + 0.09],
        [0.056, floor + 0.126],
      ],
      i % 2 ? armor : carbon,
      { twist: 12 },
    );
  }
  lamp.tube(
    [
      [0.068, floor + 0.132],
      [0.018, floor + 0.133],
    ],
    ice,
    24,
  );
  lamp.tube(
    [
      [0.226, floor + 0.088],
      [0.216, floor + 0.088],
    ],
    nacre,
    40,
  );
  finish();
}

// Materials, maps and immutable buffers are shared across the simulator and
// the battle arena. Each caller still gets its own transform hierarchy.
let template;
export function citadel() {
  if (!template) {
    const small =
      typeof navigator !== "undefined" &&
      (navigator.maxTouchPoints > 0 ||
        (navigator.hardwareConcurrency || 8) <= 4);
    palette = surface();
    template = group();
    const body = group(template);
    body.userData.spin = -0.019;
    const { deck, trim, lamp, finish } = workshop(body);
    shell(deck, trim, lamp, small);
    channel(trim, lamp, small);
    finish();
    observatory(body, small);
  }
  return template.clone();
}
