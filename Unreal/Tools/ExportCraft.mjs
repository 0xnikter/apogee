/**
 * Rebuild the native craft library from the original Apogee web project's
 * procedural models. Usage: node Tools/ExportCraft.mjs [path/to/apogee]
 *
 * This optional authoring step uses that project's existing esbuild and
 * Playwright packages and an installed Chrome or Playwright Chromium.
 * No browser, web server, JavaScript runtime or external models ship in-game.
 */
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const project = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(process.argv[2] || resolve(project, ".."));
const requireWeb = createRequire(resolve(web, "package.json"));
const { build } = requireWeb("esbuild");
const { chromium } = requireWeb("@playwright/test");
const out = resolve(project, "Content/Craft/Apogee.apcraft");

// Called in the offline, temporary browser context after bundling.
function extract(
  T,
  makeRide,
  makeWalker,
  makeBars,
  launchModel,
  fittings,
  instruments,
  Forge,
  boot,
) {
  const meshChunks = new Map(),
    textures = new Map();
  const white = "#ffffff",
    V = T.Vector3;
  const unit = (p) => [-p.z, p.x, p.y];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const colorByte = (x) => Math.round(clamp(x) * 255);
  const textureId = (map) => {
    if (!map) return 0;
    const source = map.image;
    if (!source?.width || !source?.height)
      throw Error("Missing texture pixels");
    if (!textures.has(source)) textures.set(source, 1000 + textures.size);
    return textures.get(source);
  };

  function appearance(mesh, stripe) {
    const m = mesh.material;
    const paint = mesh.name === "Livery" || m === stripe;
    const decal = mesh.name === "Stencils";
    const visor = mesh.name === "Canopy" || mesh.name === "Visor";
    const base = visor
      ? new T.Color(0.016, 0.083, 0.153)
      : paint
        ? new T.Color(1, 1, 1)
        : m.color;
    if (!base) throw Error("Unsupported surface " + mesh.name);
    const emission = visor
      ? 0.132
      : m.isMeshBasicMaterial
        ? m.map
          ? 0.83
          : 3.8
        : 0;
    const rough = visor ? 0.114 : (m.roughness ?? 0.46);
    const metallic = visor ? 0.583 : (m.metalness ?? 0);
    return {
      flags: (paint ? 1 : 0) | (decal ? 2 : 0),
      tex: textureId(m.map),
      metallic,
      rough,
      emission,
      base,
      visor,
      decal,
    };
  }
  function emitterPoints(root) {
    const exhaust = root.getObjectByName("Exhaust");
    const result = [];
    if (!exhaust) return result;
    const a = exhaust.geometry.attributes;
    for (let i = 0; i < a.position.count; i += 4) {
      const mode = a.meta ? a.meta.getY(i) : a.engine.getX(i);
      if (mode !== 2 && !(mode === 3 && a.meta)) continue;
      const p = new V()
        .fromBufferAttribute(a.position, i)
        .applyMatrix4(exhaust.matrixWorld)
        .multiplyScalar(100);
      const radius = (a.meta ? a.meta.getX(i) : a.width.getX(i)) * 100;
      const engine = [...unit(p), radius];
      if (
        !result.some(
          (e) =>
            Math.hypot(e[0] - engine[0], e[1] - engine[1], e[2] - engine[2]) <
            0.02,
        )
      )
        result.push(engine);
    }
    return result;
  }

  // This is a handedness change. The source's outward normals remain outward,
  // while winding becomes clockwise for Unreal's procedural mesh renderer.
  function model(id, root, options = {}) {
    const {
      scale = 100,
      vertical = 0,
      flat = false,
      stripe,
      exclude,
      nozzles,
      display,
      narrow = false,
      pivot = [0, 0, 0],
    } = options;
    const sections = new Map();
    const anchors = [];
    root.updateWorldMatrix(true, true);
    const inverse = flat
      ? new T.Matrix4().copy(root.matrixWorld).invert()
      : new T.Matrix4();
    function visit(node) {
      if (
        node === exclude ||
        node.name === "Exhaust" ||
        node.material?.transparent ||
        !node.visible
      )
        return;
      if (node !== root && flat && !node.isMesh) return;
      if (node.isMesh) {
        const appearanceData = appearance(node, stripe);
        if (!narrow && display && node.material.map === display)
          appearanceData.flags |= 4;
        const { flags, tex, metallic, rough, emission, base, visor, decal } =
          appearanceData;
        const key = [flags, tex, metallic, rough, emission].join(":");
        if (!sections.has(key))
          sections.set(key, {
            flags,
            tex,
            metallic,
            rough,
            emission,
            vertices: [],
            triangles: [],
            unique: new Map(),
          });
        const section = sections.get(key);
        const transform = inverse.clone().multiply(node.matrixWorld);
        const normals = new T.Matrix3().getNormalMatrix(transform);
        const geo = node.geometry,
          a = geo.attributes,
          idx = geo.index;
        const verts = [];
        for (let i = 0; i < a.position.count; i++) {
          const p = new V()
            .fromBufferAttribute(a.position, i)
            .applyMatrix4(transform);
          const n = new V()
            .fromBufferAttribute(a.normal, i)
            .applyMatrix3(normals)
            .normalize();
          p.y += vertical;
          p.multiplyScalar(scale);
          if (decal) p.addScaledVector(n, 0.184);
          const u = a.uv?.getX(i) ?? 0,
            v = a.uv?.getY(i) ?? 0;
          const c = base.clone();
          if (a.color && node.material.vertexColors)
            c.multiply(new T.Color().fromBufferAttribute(a.color, i));
          if (visor) c.multiplyScalar(0.59 + 0.64 * clamp(n.y + 0.34));
          const position = unit(p).map((x, k) => x - pivot[k]),
            normal = unit(n);
          if (
            node.material.map &&
            node.material.map === display &&
            (narrow || v >= 0.499)
          ) {
            anchors.push({
              u,
              v: narrow ? v : (v - 0.5) * 2,
              point: new V(...position),
              normal: new V(...normal),
            });
          }
          const vertex = [
            ...position.map((x) => Math.round(x * 10000) / 10000),
            ...normal.map((x) => Math.round(x * 32767)),
            ...[u, 1 - v].map((x) => (tex ? Math.round(x * 1e6) / 1e6 : 0)),
            ...[c.r, c.g, c.b].map(colorByte),
            255,
          ];
          if (!vertex.every(Number.isFinite))
            throw Error("Nonfinite vertex in " + id);
          const token = vertex.join("|");
          if (!section.unique.has(token)) {
            section.unique.set(token, section.vertices.length);
            section.vertices.push(vertex);
          }
          verts.push(section.unique.get(token));
        }
        const ref = (i) => verts[idx ? idx.getX(i) : i];
        for (let i = 0; i < (idx?.count ?? verts.length); i += 3) {
          const ia = ref(i),
            ib = ref(i + 1),
            ic = ref(i + 2);
          const [a, b, c] = [ia, ib, ic].map((x) => section.vertices[x]);
          const p = new V(...a),
            normal = new V()
              .subVectors(new V(...b), p)
              .cross(new V().subVectors(new V(...c), p));
          if (normal.lengthSq() < 1e-14) continue;
          const sum = new V(
            a[3] + b[3] + c[3],
            a[4] + b[4] + c[4],
            a[5] + b[5] + c[5],
          );
          if (normal.dot(sum) > 0) section.triangles.push(ia, ic, ib);
          else section.triangles.push(ia, ib, ic);
        }
      }
      for (const child of node.children) visit(child);
    }
    visit(root);
    let readout = [];
    if (display) {
      const corner = (x, y) =>
        anchors.find(
          (a) => Math.abs(a.u - x) < 0.005 && Math.abs(a.v - y) < 0.005,
        );
      const origin = corner(0, 0),
        right = corner(1, 0),
        top = corner(0, 1);
      if (!origin || !right || !top)
        throw Error("Display corners not found: " + id);
      const dx = right.point.clone().sub(origin.point),
        dy = top.point.clone().sub(origin.point);
      const center = origin.point
        .clone()
        .addScaledVector(dx, 0.5)
        .addScaledVector(dy, 0.519)
        .addScaledVector(origin.normal, 0.136);
      readout = [
        ...center.toArray(),
        ...dx.multiplyScalar(narrow ? 0.235 : 0.153).toArray(),
        ...dy.multiplyScalar(0.265).toArray(),
      ];
    }
    const parts = [...sections.values()].filter((s) => s.triangles.length);
    const jets = nozzles ?? (flat ? [] : emitterPoints(root));
    const bytes =
      12 +
      jets.length * 16 +
      readout.length * 4 +
      parts.reduce(
        (n, s) => n + 28 + s.vertices.length * 32 + s.triangles.length * 4,
        0,
      );
    const data = new Uint8Array(bytes),
      dv = new DataView(data.buffer);
    let off = 0;
    const word = (n) => {
      dv.setUint32(off, n, true);
      off += 4;
    };
    const scalar = (n) => {
      if (!Number.isFinite(n)) throw Error("Invalid float");
      dv.setFloat32(off, n, true);
      off += 4;
    };
    word(parts.length);
    word(jets.length);
    word(readout.length);
    for (const nozzle of jets) nozzle.forEach(scalar);
    readout.forEach(scalar);
    for (const s of parts) {
      [s.flags, s.tex, s.vertices.length, s.triangles.length].forEach(word);
      [s.metallic, s.rough, s.emission].forEach(scalar);
      for (const v of s.vertices) {
        scalar(v[0]);
        scalar(v[1]);
        scalar(v[2]);
        for (let j = 3; j <= 5; j++) {
          dv.setInt16(off, v[j], true);
          off += 2;
        }
        off += 2;
        scalar(v[6]);
        scalar(v[7]);
        for (let j = 8; j < 12; j++) data[off++] = v[j];
      }
      s.triangles.forEach(word);
    }
    if (!parts.length || off !== bytes) throw Error("Bad geometry chunk " + id);
    meshChunks.set(id, data);
  }
  function rocket(i) {
    const g = launchModel(i).g;
    const bounds = new T.Box3().setFromObject(g);
    const scale = [7000, 9800, 4600][i] / (bounds.max.y - bounds.min.y);
    const nozzles = [];
    function bell(x, z, y, r) {
      nozzles.push([
        -z * scale,
        x * scale,
        (y - bounds.min.y) * scale,
        r * scale,
      ]);
    }
    const ring = (x, z, rotation, count, d, y, r) => {
      for (let j = 0; j < count; j++) {
        const angle = rotation + (j * Math.PI * 2) / count;
        bell(x + Math.sin(angle) * d, z + Math.cos(angle) * d, y, r);
      }
    };
    if (i === 0) {
      bell(0, 0, -7.03, 0.09);
      ring(0, 0, 0, 8, 0.286, -7.03, 0.091);
    }
    if (i === 1) {
      ring(0, 0, Math.PI / 4, 4, 0.364, -7.025, 0.194);
      for (let s of [-1, 1]) bell(s * 0.995, 0, -7.024, 0.217);
    }
    if (i === 2) {
      ring(0, 0, 0, 4, 0.246, -7.03, 0.136);
      for (let j = 0; j < 4; j++) {
        const t = Math.PI * 0.25 + j * Math.PI * 0.5;
        ring(
          0.935 * Math.cos(t),
          -0.935 * Math.sin(t),
          0.78 + t,
          4,
          0.254,
          -7.029,
          0.149,
        );
      }
    }
    model(10 + i, g, { scale, vertical: -bounds.min.y, nozzles });
  }

  // The numeric field is filled by the native speed readout at runtime.
  function gauge(texture, sea = false, narrow = false) {
    const c = texture.image,
      g = c.getContext("2d");
    g.fillStyle = "#04111a";
    g.fillRect(0, 0, c.width, narrow ? c.height : 256);
    g.strokeStyle = "#163543";
    g.lineWidth = 1;
    for (let i = 0; i < c.width; i += 25) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 200);
      g.stroke();
    }
    g.fillStyle = sea ? "#64f8db" : "#65dbff";
    g.fillRect(23, 15, c.width - 46, 5);
    g.fillRect(23, narrow ? 171 : 229, c.width - 46, 4);
    g.textAlign = "center";
    g.font = "bold 29px monospace";
    if (narrow) {
      g.fillText("M/S", 438, 107);
      return;
    }
    g.font = "bold 53px monospace";
    g.fillText("APOGEE", 167, 133);
    g.fillText(sea ? "SONAR" : "NAV", 862, 133);
    g.font = "bold 30px monospace";
    g.fillText("M/S", 740, 156);
    g.fillStyle = "#071626";
    g.fillRect(0, 256, 512, 256);
    g.strokeStyle = "#2a5369";
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(240, 384, 26 + 28 * i, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(128, 384);
    g.lineTo(352, 384);
    g.moveTo(240, 272);
    g.lineTo(240, 496);
    g.stroke();
    g.fillStyle = "#74ffff";
    g.fillText(sea ? "SUB" : "FD", 77, 313);
    g.beginPath();
    g.moveTo(240, 355);
    g.lineTo(223, 399);
    g.lineTo(240, 390);
    g.lineTo(257, 399);
    g.closePath();
    g.fill();
  }
  // The display texture ID is the first of a contiguous set. Native code
  // selects +0..2 by hull, and +3..5 for the three launch configurations.
  function panel(sea, hull, launch) {
    const display = instruments();
    display.draw(
      { planet: sea ? "tide" : "metro", time: 5, altitude: 123, y: 42 },
      hull,
      "#ff682f",
    );
    gauge(display.map, sea);
    if (launch) {
      const ctx = display.map.image.getContext("2d");
      ctx.fillStyle = "#071626";
      ctx.fillRect(512, 256, 512, 256);
      ctx.strokeStyle = "#b6e4ff";
      ctx.lineWidth = 4;
      ctx.fillStyle = "#86edff";
      ctx.textAlign = "right";
      ctx.font = "bold 32px monospace";
      ctx.fillText(["FALCON 9", "SLS", "SOYUZ"][hull], 980, 327);
      ctx.fillStyle = "#76f1c6";
      ctx.fillText("ASCENT", 980, 428);
      const stack = (x, bottom, w, h) => {
        ctx.beginPath();
        ctx.moveTo(x - w, bottom);
        ctx.lineTo(x - w, bottom - h * 0.76);
        ctx.lineTo(x, bottom - h);
        ctx.lineTo(x + w, bottom - h * 0.76);
        ctx.lineTo(x + w, bottom);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "#ff7131";
        ctx.fillRect(x - w + 1, bottom - h * 0.52, w * 2 - 2, 8);
      };
      stack(685, 476, 21, 197);
      if (hull) {
        stack(642, 476, 12, 135);
        stack(728, 476, 12, 135);
      }
    }
    textureId(display.map);
    return display.map;
  }
  function cabin(sea) {
    const map = panel(sea, 0, false);
    for (let i = 1; i < 3; i++) panel(sea, i, false);
    if (!sea) for (let i = 0; i < 3; i++) panel(false, i, true);
    const fit = fittings(map);
    fit.seal.visible = sea;
    model(sea ? 31 : 30, fit.root, { stripe: fit.stripe, display: map });
  }
  for (let i = 0; i < 3; i++) {
    model(1 + i, makeRide("metro", i, white));
    const bike = makeRide("dust", i, white),
      pilot = bike.getObjectByName("Rider");
    model(4 + i, bike, { exclude: pilot });
    if (!i) model(20, pilot, { flat: true, scale: 150.8 });
    model(7 + i, makeRide("tide", i, white));
    rocket(i);
  }
  const walker = makeWalker(white);
  model(21, walker.getObjectByName("Pelvis"), { flat: true });
  for (let i = 0; i < 2; i++) {
    const s = i * 2 - 1;
    model(22 + i, walker.getObjectByName("Sleeve" + s), { flat: true });
    model(24 + i, walker.getObjectByName("Thigh" + s), { flat: true });
    const shank = new Forge(),
      sole = new Forge();
    boot(
      {
        rod: shank.rod.bind(shank),
        oval: sole.oval.bind(sole),
        block: sole.block.bind(sole),
      },
      [0, 0, 0],
      [0.007 * s, -0.434, 0],
    );
    model(26 + i, shank.finish("Shank"));
    model(28 + i, sole.finish("Sole"), { pivot: [0, 0.7 * s, -43.4] });
  }
  cabin(false);
  cabin(true);
  const bars = makeBars(white),
    display = bars.getObjectByName("Telemetry").material.map;
  gauge(display, false, true);
  model(32, bars, { display, narrow: true });

  // Fully authored mip chains keep the native housing and decals sharp under motion.
  function pixels(source) {
    const pow = (n) => Math.min(2048, 2 ** Math.ceil(Math.log2(n)));
    let w = pow(source.width),
      h = pow(source.height);
    const mips = Math.max(Math.log2(w), Math.log2(h)) + 1;
    let length = 12;
    for (let i = 0; i < mips; i++)
      length += Math.max(1, w >> i) * Math.max(1, h >> i) * 4;
    const data = new Uint8Array(length),
      view = new DataView(data.buffer);
    view.setUint32(0, w, true);
    view.setUint32(4, h, true);
    view.setUint32(8, mips, true);
    let at = 12,
      previous = source;
    for (let i = 0; i < mips; i++) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(previous, 0, 0, w, h);
      const rgba = ctx.getImageData(0, 0, w, h).data;
      for (let j = 0; j < rgba.length; j += 4) {
        data[at++] = rgba[j + 2];
        data[at++] = rgba[j + 1];
        data[at++] = rgba[j];
        data[at++] = rgba[j + 3];
      }
      previous = c;
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
    }
    return data;
  }
  const sources = new Map([...textures].map(([canvas, key]) => [key, canvas]));
  const keys = [...meshChunks.keys(), ...sources.keys()];
  window.craftChunk = (key) => {
    const bytes = meshChunks.get(key) || pixels(sources.get(key));
    let bin = "";
    for (let i = 0; i < bytes.length; i += 32768)
      bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(bin);
  };
  return keys;
}

const plan = await build({
  absWorkingDir: web,
  write: false,
  bundle: true,
  platform: "browser",
  target: "es2020",
  stdin: {
    resolveDir: web,
    contents: [
      'import * as T from "three";',
      'import { makeRide, makeWalker, makeBars, Forge, boot } from "./src/rides.js";',
      'import { launchModel } from "./src/rockets.js";',
      'import { fittings, instruments } from "./src/canopy.js";',
      "window.craftKeys=(" +
        extract.toString() +
        ")(T,makeRide,makeWalker,makeBars,launchModel,fittings,instruments,Forge,boot);",
    ].join("\n"),
  },
  plugins: [
    {
      name: "expose-internal-builders",
      setup(builder) {
        builder.onLoad(
          { filter: /[/\\]src[/\\](canopy|rides)\.js$/ },
          async ({ path }) => ({
            contents:
              (await readFile(path, "utf8")) +
              (path.endsWith("canopy.js")
                ? "\nexport {fittings,instruments};"
                : "\nexport {Forge,boot};"),
            loader: "js",
          }),
        );
      },
    },
  ],
});
const browser = await chromium
  .launch({ channel: "chrome", headless: true })
  .catch(() => chromium.launch({ headless: true }));
try {
  const page = await browser.newPage();
  await page.route(/^https?:/, (request) => request.abort());
  page.on("pageerror", (error) => console.error(error.stack));
  await page.addScriptTag({ content: plan.outputFiles[0].text });
  const keys = await page.evaluate(() => window.craftKeys);
  if (
    !Array.isArray(keys) ||
    keys.length < 25 ||
    new Set(keys).size !== keys.length
  )
    throw Error("Craft generation did not complete");
  keys.sort((a, b) => a - b);
  const chunks = [],
    header = Buffer.alloc(12 + 16 * keys.length);
  header.write("APC2");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(keys.length, 8);
  let offset = header.length;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const raw = Buffer.from(
      await page.evaluate((k) => window.craftChunk(k), key),
      "base64",
    );
    const compressed = deflateSync(raw, { level: 9 });
    [key, offset, compressed.length, raw.length].forEach((value, j) =>
      header.writeUInt32LE(value, 12 + i * 16 + 4 * j),
    );
    chunks.push(compressed);
    offset += compressed.length;
    console.log(key, raw.length, compressed.length);
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out + ".tmp", Buffer.concat([header, ...chunks]));
  await rename(out + ".tmp", out);
  console.log("Wrote", offset, "bytes to Content/Craft/Apogee.apcraft");
} finally {
  await browser.close();
}
