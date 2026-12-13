import * as T from "three";
import { group, mat, box, rod, cyl, bitmap, PI, TAU, batch } from "./models.js";

// All stations are measured along local Y, relative to the vehicle at the pad.
// The joints are also the anchors used by the launch and separation timeline.
const shellWhite = mat(0xe4e5e3, 0.18, 0.45),
  steel = mat(0xa8afb4, 0.61, 0.32),
  graphite = mat(0x1e222b, 0.47, 0.31),
  carbon = mat(0x13161c, 0.21, 0.53),
  bronze = mat(0x865637, 0.49, 0.48),
  foam = mat(0xc86b33, 0.03, 0.87),
  khaki = mat(0x677576, 0.18, 0.59),
  oxide = mat(0xbb471e, 0.16, 0.47),
  glass = mat(0x1c3455, 0.32, 0.13);

function array(p, n, offset, fn) {
  for (let i = 0; i < n; i++) {
    const frame = group(p);
    frame.rotation.y = offset + (i * TAU) / n;
    fn(frame, i);
  }
}

// A turned profile keeps transitions round, including on the exposed interiors.
// UV height follows distance along the vehicle, independent of edge density.
function shell(p, material, stations, n = 40) {
  const geo = new T.LatheGeometry(
    stations.map(([y, r]) => new T.Vector2(r, y)),
    n,
  );
  const { uv, position } = geo.attributes;
  const min = stations[0][0],
    len = stations.at(-1)[0] - min;
  if (len > 0)
    for (let i = 0; i < uv.count; i++)
      uv.setY(i, (position.getY(i) - min) / len);
  const m = new T.Mesh(geo, material);
  m.rotation.y = PI;
  p.add(m);
  return m;
}

function collar(p, material, r, ys, h = 0.03, n = 32) {
  for (let y of ys) cyl(p, material, 0, y, 0, r, h, r, n);
}

// Paint custom wraparound skins. A deterministic seed makes the weathering
// persistent between flights, including around the two sides of the UV seam.
const skins = new Map();
function skin(key, ground, bands, options = {}) {
  if (skins.has(key)) return skins.get(key);
  const {
    title,
    position = 0.5,
    length = 0.3,
    color = "#113765",
    hot = 0,
    russia,
    flag,
    ribs = [],
  } = options;
  let seed = 23811;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const map = bitmap(512, 1536, (c, w, h) => {
    const fill = (color, x, y, a, b) => {
      c.fillStyle = color;
      c.fillRect(x * w, y * h, a * w, b * h);
    };
    fill(ground, 0, 0, 1, 1);
    for (let [y, dy, col] of bands) fill(col, 0, y, 1, dy);
    for (let [a, b] of ribs) {
      for (let j = 0; j < 90; j++) {
        fill("#10070055", j / 90, a, 0.004, b - a);
        fill("#ffffff39", j / 90 + 0.005, a, 0.003, b - a);
      }
    }
    for (let i = 0; i < 11; i++) {
      const y = (i + 0.32) / 11;
      fill("#20252a38", 0, y, 1, 0.0011);
      fill("#fafafa40", 0, y + 0.001, 1, 0.0013);
      for (let j = 0; j < 78; j++)
        fill("#0a0a0a44", j / 78, y - 0.002, 0.0028, 0.0008);
    }
    for (let j = 0; j < 15; j++) {
      fill("#22242624", j / 15, 0.023, 0.002, 1);
      fill("#ffffff40", j / 15 + 0.002, 0.023, 0.003, 1);
    }
    if (hot) {
      for (let j = 0; j < 150; j++) {
        const depth = hot * (0.06 + rand() ** 3),
          x = rand();
        const g = c.createLinearGradient(0, h, 0, h * (1 - depth));
        g.addColorStop(0, "#09090a66");
        g.addColorStop(1, "#35333400");
        fill(g, x, 1 - depth, rand() * 0.05, depth);
      }
    }
    for (let i = 0; i < 1300; i++) {
      const x = rand(),
        y = rand();
      fill(
        rand() > 0.5 ? "#10141e09" : "#ffede20c",
        x,
        y,
        0.0009 + rand() * 0.013,
        0.01 + rand() * 0.17,
      );
    }
    for (let x of [0.43, 0.93]) {
      if (flag) {
        const y = flag;
        fill("#fff", x - 0.061, y, 0.122, 0.025);
        if (russia) {
          fill("#1651a4", x - 0.061, y + 0.008, 0.122, 0.0085);
          fill("#d22422", x - 0.061, y + 0.0165, 0.122, 0.0085);
        } else {
          for (let j = 0; j < 7; j++)
            fill("#ae2531", x - 0.061, y + j * 0.00384, 0.122, 0.00192);
          fill("#193369", x - 0.061, y, 0.055, 0.014);
          for (let j = 0; j < 5; j++)
            for (let k = 0; k < 6; k++)
              fill(
                "#ffffff",
                x - 0.058 + k * 0.009,
                y + 0.0008 + j * 0.0027,
                0.003,
                0.001,
              );
        }
      }
      if (title) {
        c.save();
        c.translate(x * w, position * h);
        c.rotate(-PI / 2);
        c.fillStyle = color;
        c.font = key === "sls" ? "italic 900 68px Arial" : "bold 68px Arial";
        c.textBaseline = "middle";
        c.textAlign = "center";
        c.scale((h * length) / c.measureText(title).width, 1);
        c.fillText(title, 0, 0);
        c.restore();
      }
    }
    const pixels = c.getImageData(0, 0, w, h),
      a = pixels.data;
    for (let i = 0; i < a.length; i += 4) {
      const grit = (rand() - 0.5) * (key === "sls" ? 30 : 12);
      a[i] += grit;
      a[i + 1] += grit;
      a[i + 2] += grit;
    }
    c.putImageData(pixels, 0, 0);
  });
  const result = new T.MeshStandardMaterial({
    map,
    metalness: key === "sls" ? 0.025 : 0.18,
    roughness: key === "sls" ? 0.82 : 0.57,
    bumpMap: map,
    bumpScale: 0.0018,
  });
  skins.set(key, result);
  return result;
}

function bell(p, x, y, z, r, h) {
  const b = group(p, x, y, z);
  shell(
    b,
    graphite,
    [
      [0, r],
      [0.07 * h, r],
      [0.53 * h, r * 0.83],
      [0.88 * h, r * 0.44],
      [h, r * 0.44],
    ],
    20,
  );
  shell(
    b,
    carbon,
    [
      [h, r * 0.34],
      [0.56 * h, r * 0.73],
      [0, r * 0.91],
    ],
    20,
  );
  collar(b, steel, r * 1.03, [0], r * 0.08, 20);
  collar(b, bronze, r * 0.86, [h * 0.51], r * 0.13, 20);
}

function falcon(lower, upper) {
  const paint = skin(
    "falcon",
    "#eceded",
    [
      [0, 0.127, "#1b2029"],
      [0.95, 0.05, "#a4a8aa"],
    ],
    {
      title: "S P A C E X",
      position: 0.34,
      length: 0.29,
      flag: 0.153,
      hot: 0.42,
    },
  );
  shell(lower, paint, [
    [-6.85, 0.38],
    [-6.75, 0.4],
    [1.82, 0.4],
    [1.86, 0.403],
    [3.06, 0.403],
  ]);
  collar(lower, graphite, 0.412, [-6.84, -6.68, 1.88, 2.95], 0.058);
  collar(lower, steel, 0.406, [-6.48, -4.56, -2.36, 1.72, 3.04], 0.028);
  cyl(lower, carbon, 0, 2.95, 0, 0.395, 0.15);
  bell(lower, 0, -7.03, 0, 0.09, 0.24);
  array(lower, 8, 0, (b) => bell(b, 0, -7.03, 0.286, 0.091, 0.24));
  array(lower, 2, PI / 2, (b) => {
    box(b, shellWhite, 0, -2.24, 0.403, 0.057, 8.52, 0.045);
    rod(b, steel, [0, 1.9, 0.4], [0, 2.84, 0.4], 0.02);
  });
  array(lower, 4, PI * 0.24, (b) => {
    // Folded landing legs and lattice panels.
    for (let side of [-1, 1]) {
      rod(
        b,
        carbon,
        [side * 0.129, -6.52, 0.422],
        [side * 0.012, -3.69, 0.418],
        0.04,
      );
      rod(b, graphite, [side * 0.121, -6.48, 0.415], [0, -5.7, 0.456], 0.034);
    }
    rod(b, steel, [0, -6.54, 0.443], [0, -4.23, 0.443], 0.031);
    box(b, graphite, 0, -6.49, 0.45, 0.32, 0.115, 0.08);
    box(b, carbon, 0, -3.66, 0.43, 0.105, 0.15, 0.082);
    box(b, graphite, 0, 2.9, 0.444, 0.37, 0.075, 0.088);
    for (let i = -4; i <= 4; i++)
      box(b, graphite, i * 0.038, 2.67, 0.448, 0.013, 0.412, 0.067);
    for (let i = 0; i <= 6; i++)
      box(b, graphite, 0, 2.475 + 0.065 * i, 0.448, 0.31, 0.013, 0.069);
  });
  bell(upper, 0, 2.43, 0, 0.319, 0.73);
  shell(upper, shellWhite, [
    [3.06, 0.401],
    [5.01, 0.401],
    [5.07, 0.42],
    [5.72, 0.42],
  ]);
  collar(upper, steel, 0.406, [3.07, 3.92, 4.95], 0.022);
  collar(upper, graphite, 0.431, [5.06, 5.75], 0.065);
  array(upper, 4, 0.78, (b) =>
    box(b, shellWhite, 0, 5.42, 0.466, 0.036, 0.65, 0.111),
  );
  const solar = new T.Mesh(
    new T.CylinderGeometry(0.423, 0.423, 0.59, 32, 1, true, PI / 2, PI),
    glass,
  );
  solar.position.y = 5.413;
  upper.add(solar);
  shell(upper, shellWhite, [
    [5.75, 0.404],
    [5.81, 0.422],
    [5.92, 0.427],
    [6.36, 0.268],
    [6.423, 0.219],
    [6.53, 0.129],
    [6.57, 0.026],
    [6.57, 0],
  ]);
  collar(upper, graphite, 0.424, [5.824], 0.04);
  collar(upper, steel, 0.229, [6.419], 0.021);
  array(upper, 2, 0, (b) => {
    for (let s of [-1, 1]) {
      box(
        b,
        graphite,
        s * 0.115,
        6.21,
        0.298,
        0.128,
        0.145,
        0.041,
      ).rotation.set(-0.34, s * 0.33, 0);
      box(b, glass, s * 0.119, 6.21, 0.313, 0.098, 0.114, 0.03).rotation.set(
        -0.34,
        s * 0.33,
        0,
      );
      rod(
        b,
        graphite,
        [s * 0.319, 5.88, 0.286],
        [s * 0.243, 6.134, 0.221],
        0.038,
      );
    }
  });
}

function sls(lower, upper, side) {
  const paint = skin(
    "sls",
    "#cc6b30",
    [
      [0, 0.068, "#dcdddb"],
      [0.53, 0.073, "#bc5e2d"],
      [0.934, 0.01, "#793e27"],
      [0.944, 0.06, "#e2dfd8"],
    ],
    {
      title: "NASA",
      position: 0.226,
      length: 0.177,
      color: "#ffffff",
      flag: 0.355,
      ribs: [
        [0.534, 0.6],
        [0.877, 0.929],
      ],
      hot: 0.1,
    },
  );
  shell(lower, paint, [
    [-6.59, 0.66],
    [-6.15, 0.66],
    [-6.1, 0.642],
    [2.5, 0.642],
    [3.06, 0.642],
  ]);
  collar(
    lower,
    foam,
    0.658,
    [-6.055, -5.82, -2.63, -2.58, -1.842, -1.79, 2.32],
    0.043,
  );
  collar(lower, steel, 0.657, [-6.59, -6.3, 2.47, 3.02], 0.046);
  array(lower, 4, PI / 4, (b) => {
    bell(b, 0, -7.025, 0.364, 0.194, 0.535);
    box(b, shellWhite, 0, -6.396, 0.656, 0.182, 0.416, 0.101);
  });
  array(lower, 2, PI * 0.329, (b) => {
    rod(b, foam, [0, -5.93, 0.682], [0, 1.567, 0.682], 0.053, 12);
    rod(b, steel, [0, 1.57, 0.682], [0, 2.16, 0.632], 0.038);
    for (let y = -5.66; y < 1.6; y += 0.54)
      box(b, bronze, 0, y, 0.659, 0.137, 0.063, 0.149);
  });
  const booster = side();
  const solid = skin(
    "solid",
    "#eeeeee",
    [
      [0.052, 0.008, "#181b21"],
      [0.073, 0.01, "#181b21"],
      [0.19, 0.006, "#101a1f"],
      [0.87, 0.008, "#181b21"],
      [0.948, 0.012, "#181b21"],
    ],
    { hot: 0.21 },
  );
  shell(booster, solid, [
    [-6.77, 0.36],
    [-6.61, 0.36],
    [-6.36, 0.298],
    [0.253, 0.298],
    [0.392, 0.285],
    [0.93, 0.042],
    [0.965, 0],
  ]);
  collar(
    booster,
    graphite,
    0.304,
    [-6.32, -5.69, -4.304, -2.915, -1.52, -0.131],
    0.036,
  );
  collar(
    booster,
    steel,
    0.303,
    [-6.24, -5.62, -4.232, -2.842, -1.45, -0.062, 0.224],
    0.041,
  );
  array(booster, 12, 0, (b) =>
    box(b, carbon, 0, 0.206, 0.298, 0.055, 0.13, 0.009),
  );
  box(booster, shellWhite, 0.303, -3.005, 0, 0.042, 6.422, 0.089);
  bell(booster, 0, -7.024, 0, 0.217, 0.325);
  for (let y of [-6.053, -0.355])
    box(booster, steel, -0.323, y, 0, 0.115, 0.152, 0.27);
  bell(upper, 0, 2.627, 0, 0.272, 0.51);
  shell(upper, shellWhite, [
    [3.06, 0.645],
    [3.58, 0.645],
    [3.612, 0.633],
    [4.289, 0.405],
    [5.463, 0.405],
    [5.68, 0.375],
    [6.129, 0.131],
    [6.195, 0.089],
    [7.28, 0.089],
    [7.46, 0.032],
    [7.5, 0],
  ]);
  collar(upper, steel, 0.649, [3.11, 3.52], 0.036);
  collar(upper, graphite, 0.416, [4.31, 4.92, 5.45], 0.04);
  collar(upper, steel, 0.096, [6.27, 6.93, 7.19], 0.029, 16);
  array(upper, 12, 0, (b, i) => {
    box(b, carbon, 0, 3.263, 0.646, 0.134, 0.216, 0.013);
    if (i % 3 === 0) {
      box(b, carbon, 0, 4.591, 0.403, 0.139, 0.524, 0.014);
      rod(b, graphite, [0, 6.14, 0.097], [0, 6.023, 0.211], 0.035);
    }
  });
}
function soyuz(lower, upper, side) {
  const skinCore = skin(
    "soyuz",
    "#718080",
    [
      [0, 0.315, "#e3e7e5"],
      [0.337, 0.031, "#c64e21"],
      [0.84, 0.021, "#cd481c"],
      [0.889, 0.111, "#58686d"],
    ],
    {
      title: "РОСКОСМОС",
      position: 0.171,
      length: 0.196,
      flag: 0.042,
      russia: true,
      ribs: [
        [0.605, 0.645],
        [0.871, 0.967],
      ],
      hot: 0.17,
    },
  );
  shell(lower, skinCore, [
    [-6.793, 0.453],
    [-6.618, 0.464],
    [-5.802, 0.433],
    [-2.052, 0.433],
    [0.257, 0.561],
    [2.358, 0.561],
  ]);
  collar(lower, steel, 0.468, [-6.77, -6.61], 0.049);
  collar(lower, khaki, 0.568, [0.276, 1.31, 2.32], 0.043);
  collar(lower, graphite, 0.562, [2.407], 0.093);
  array(lower, 4, 0, (b) => {
    bell(b, 0, -7.03, 0.246, 0.136, 0.305);
    box(b, khaki, 0, -3.96, 0.437, 0.066, 3.669, 0.048);
    rod(b, khaki, [0, -2.14, 0.457], [0, 0.26, 0.582], 0.037);
    rod(b, steel, [0, 0.25, 0.579], [0, 2.324, 0.579], 0.025);
  });
  array(lower, 12, 0, (b) => {
    for (let s of [-1, 1])
      rod(b, graphite, [0, 2.422, 0.524], [s * 0.139, 3.064, 0.506], 0.023);
  });
  const shellSide = skin(
    "strap",
    "#708181",
    [
      [0, 0.394, "#dedfda"],
      [0.447, 0.02, "#c34b1b"],
      [0.814, 0.086, "#c84c1b"],
      [0.947, 0.064, "#5b686b"],
    ],
    { hot: 0.21, ribs: [[0.89, 0.988]] },
  );
  const booster = side();
  // Four tapered, inward-leaning tanks with straight inboard faces.
  const taper = shell(
    booster,
    shellSide,
    [
      [-6.79, 0.488],
      [-6.33, 0.488],
      [-5.716, 0.477],
      [-4.53, 0.451],
      [-1.88, 0.282],
      [-0.64, 0.188],
      [0.28, 0.042],
      [0.45, 0],
    ],
    28,
  );
  const position = taper.geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = Math.max(0, (position.getY(i) + 5.716) / 6.166);
    position.setX(i, position.getX(i) + t * 0.355);
  }
  taper.geometry.computeVertexNormals();
  for (let y of [-6.765, -6.46, -5.796])
    cyl(booster, steel, 0, y, 0, 0.49, 0.044, 0.49, 28);
  array(booster, 4, 0.78, (b) => bell(b, 0, -7.029, 0.254, 0.149, 0.298));
  box(booster, graphite, -0.462, -5.78, 0, 0.157, 0.148, 0.136);
  box(booster, khaki, 0.54, -6.51, 0, 0.283, 0.292, 0.041).rotation.z = 0.544;
  for (let s of [-1, 1])
    rod(
      booster,
      steel,
      [0.271, -5.728, s * 0.407],
      [-0.25, -0.183, s * 0.104],
      0.022,
    );

  const upperPaint = skin(
    "soyuzUpper",
    "#e8e8e6",
    [
      [0, 0.084, "#c74a19"],
      [0.541, 0.039, "#3678a8"],
      [0.674, 0.326, "#6b8083"],
      [0.72, 0.026, "#d7511c"],
    ],
    {
      title: "СОЮЗ",
      position: 0.351,
      length: 0.26,
      russia: true,
      flag: 0.159,
      ribs: [
        [0.653, 0.682],
        [0.946, 0.978],
      ],
    },
  );
  array(upper, 4, PI / 4, (b) => bell(b, 0, 2.639, 0.253, 0.128, 0.436));
  shell(upper, upperPaint, [
    [3.06, 0.542],
    [4.163, 0.542],
    [4.303, 0.593],
    [5.843, 0.593],
    [6.381, 0.174],
    [6.51, 0.131],
  ]);
  collar(upper, steel, 0.554, [3.07, 4.152], 0.04);
  collar(upper, shellWhite, 0.603, [4.322, 5.732, 5.867], 0.044);
  array(upper, 4, PI / 4, (b) => {
    box(b, khaki, 0, 3.621, 0.552, 0.101, 0.812, 0.062);
    box(b, shellWhite, 0, 5.765, 0.63, 0.221, 0.473, 0.043);
    rod(b, steel, [0, 6.32, 0.224], [0, 6.803, 0.076], 0.027);
  });
  shell(
    upper,
    shellWhite,
    [
      [6.459, 0.107],
      [7.424, 0.107],
      [7.61, 0.043],
      [7.815, 0.011],
    ],
    18,
  );
  collar(upper, oxide, 0.114, [6.91, 7.408], 0.054, 20);
  array(upper, 4, 0, (b) =>
    rod(b, graphite, [0, 6.96, 0.103], [0, 6.771, 0.19], 0.037),
  );
}

export function launchModel(id) {
  const g = group(),
    lower = group(g),
    upper = group(g),
    boost = [];
  let strapOn;
  function side() {
    strapOn = group();
    return group(strapOn, id === 1 ? 0.995 : 0.935);
  }
  [falcon, sls, soyuz][id](lower, upper, side);
  batch(lower);
  batch(upper);
  if (strapOn) {
    batch(strapOn);
    const count = id === 1 ? 2 : 4;
    for (let i = 0; i < count; i++) {
      const b = strapOn.clone();
      b.rotation.y = (id === 2 ? PI / 4 : 0) + (i * TAU) / count;
      g.add(b);
      boost.push(b);
    }
  }
  return { g, lower, upper, boost };
}
