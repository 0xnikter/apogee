import * as T from "three";
import {
  PI,
  TAU,
  group,
  mat,
  box,
  ball,
  ring,
  rod,
  cyl,
  bitmap,
  sign,
  batch,
  white,
  dark,
  alloy,
  led,
  glow,
  clamp,
  V,
} from "./models.js";
const trim = 0x323d4d,
  graphite = 0x191f28,
  steel = 0x87909b,
  fabric = 0xc9c9c4,
  ice = glow(0xf5ffff),
  lime = glow(0x67f2c8);
function rail(g, a, b, c, r = 0.028) {
  rod(g, c, a, b, r);
  for (let p of [a, b]) ball(g, c, ...p, r);
}
const panels = [];
function rack(n) {
  if (panels[n]) return panels[n];
  const map = bitmap(512, 768, (c, w, h) => {
    c.fillStyle = "#414754";
    c.fillRect(0, 0, w, h);
    for (let row = 0; row < 6; row++) {
      let y = 128 * row,
        black = (n + row * 2) % 5 < 2;
      c.fillStyle = black
        ? "#242935"
        : ["#afb1ab", "#d4d3c8", "#e0e1dc"][(row + n) % 3];
      c.fillRect(4, y + 4, 504, 120);
      c.fillStyle = black ? "#cccfd2" : "#212838";
      c.font = "bold 13px monospace";
      c.fillText(
        [
          "PWR  DISTRIBUTION",
          "LIFE SUPPORT",
          "EXPERIMENT RACK",
          "O₂ / N₂",
          "AIRLOCK CTRL",
          "COMM  01",
        ][row] +
          "     " +
          (n + 1) +
          "-" +
          row,
        26,
        y + 26,
      );
      for (let i = 0; i < 4; i++) {
        c.fillStyle = "#50596a";
        c.fillRect(9 + (i % 2) * 484, y + 9 + Math.floor(i / 2) * 100, 8, 8);
      }
      if ((row + n) % 3 === 1) {
        c.fillStyle = "#414753";
        for (let j = 0; j < 68; j++) c.fillRect(28 + j * 5, y + 46, 3, 56);
        c.fillStyle = "#f8b129";
        c.fillRect(395, y + 45, 82, 28);
        c.fillStyle = "#311f0b";
        c.fillText("CAUTION", 405, y + 65);
      } else
        for (let j = 0; j < 9; j++) {
          let x = 24 + j * 52;
          c.fillStyle = "#151d29";
          c.fillRect(x, y + 47, 39, 45);
          c.fillStyle =
            (j + row + n) % 6 === 1
              ? "#ff8b38"
              : (j + n * 2) % 7 === 3
                ? "#5affc2"
                : "#909ba6";
          c.fillRect(x + 6, y + 52, 26, 12);
          c.fillStyle = "#d5dee0";
          c.fillRect(x + 14, y + 78, 10, 9);
          c.fillStyle = "#434953";
          c.fillRect(x, y + 99, 37, 5);
        }
    }
  });
  return (panels[n] = new T.MeshStandardMaterial({ map, roughness: 0.72 }));
}
function display(dynamic = false) {
  const t = bitmap(768, 440, () => {});
  t.minFilter = T.LinearFilter;
  t.generateMipmaps = false;
  const ctx = t.image.getContext("2d");
  const update = (value, caption, speed, mode) => {
    let c = ctx;
    c.fillStyle = "#070f1c";
    c.fillRect(0, 0, 768, 440);
    c.fillStyle = "#11233b";
    c.fillRect(0, 0, 768, 58);
    c.font = "bold 24px monospace";
    c.fillStyle = "#d3ecff";
    c.fillText("APOGEE    /    " + mode, 26, 38);
    c.fillStyle = "#5cfccc";
    c.fillText("● NOMINAL", 590, 38);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = "#15314a";
      c.fillRect(32, 99 + i * 40, 335, 1);
      c.fillRect(40 + i * 42, 97, 1, 285);
    }
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      for (let i = 0; i < 161; i++) {
        let x = i * 2;
        c.lineTo(
          42 + x,
          354 -
            42 * j -
            3.4 * Math.sqrt(i) -
            Math.sin(i * 0.065 + j) * 19 -
            100 * (i / 160) ** 2,
        );
      }
      c.strokeStyle = ["#7b84fa", "#fc9057", "#32c1fa", "#9affcd"][j];
      c.lineWidth = 3;
      c.stroke();
    }
    c.font = "20px monospace";
    c.fillStyle = "#8cb5c9";
    c.fillText("FLIGHT  /  VECTOR", 36, 412);
    c.fillText(caption, 422, 125);
    c.fillText("VELOCITY", 422, 264);
    c.font = "bold 44px monospace";
    c.fillStyle = "white";
    c.fillText(value, 422, 184, 325);
    c.fillText(speed, 422, 324, 325);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = i < 5 ? "#71cbe6" : "#334969";
      c.fillRect(423 + i * 43, 384, 38, 12);
    }
    t.needsUpdate = true;
  };
  update("408 KM", "ALTITUDE", "7.66 KM/S", dynamic ? "FLIGHT" : "STATION");
  return { m: new T.MeshBasicMaterial({ map: t }), update };
}
export function cockpit() {
  let g = group(),
    dash = display(true),
    screen = display();
  // The window frames and the aft pressure bulkhead are solid geometry around the pilot.
  for (let k = 0; k < 8; k++) {
    const p = group(g);
    p.rotation.y = (k * PI) / 4;
    const side = Math.abs(k - 4) <= 1;
    box(p, trim, 0, 1.55, -1.96, 1.73, 0.79, 0.24);
    box(p, graphite, 0, -1.16, -1.91, 1.71, 1.26, 0.25);
    box(p, steel, 0.8, 0.05, -1.94, 0.118, 2.52, 0.184);
    box(p, dark, 0.78, 0.06, -1.85, 0.126, 2.52, 0.132);
    box(p, trim, 0, 1.1, -1.91, 1.69, 0.13, 0.21);
    box(p, trim, 0, -0.583, -1.91, 1.63, 0.127, 0.234);
    if (side) {
      box(p, fabric, 0, 0.24, -1.975, 1.58, 2, 0.19);
      if (k !== 4) box(p, rack(k), 0, 0.1, -1.83, 1.33, 1.77, 0.16);
      else {
        ring(p, dark, 0, 0.1, -1.83, 0.695, 0.082);
        ring(p, steel, 0, 0.1, -1.79, 0.613, 0.077);
        sign(p, "HATCH  /  A", 0, 0.1, -1.75, 0.652, 0.13);
      }
    }
    for (const s of [-1, 1]) {
      rod(p, trim, [0.4 * s, 1.1, -1.91], [0.78 * s, 0.76, -1.9], 0.081);
      rod(p, trim, [0.4 * s, -0.6, -1.91], [0.78 * s, -0.3, -1.9], 0.088);
      for (let j = 0; j < 5; j++)
        box(p, alloy, s * 0.77, -0.32 + j * 0.32, -1.756, 0.035, 0.035, 0.012);
    }
    box(p, ice, 0, 1.38, -1.82, 0.94, 0.045, 0.04);
    if (k === 1 || k === 7 || !k) {
      let b = group(p, 0, -0.77, -1.45);
      b.rotation.x = -0.44;
      box(b, graphite, 0, 0, 0, 1.28, 0.815, 0.18);
      box(b, k === 0 ? dash.m : screen.m, 0, 0.032, 0.098, 1.126, 0.645, 0.03);
      for (let i = 0; i < 11; i++)
        box(
          b,
          i % 4 ? steel : lime,
          (i - 5) * 0.094,
          -0.346,
          0.119,
          0.067,
          0.034,
          0.023,
        );
    } else box(p, rack(k), 0, -1, -1.68, 1.24, 0.8, 0.13);
  }
  for (let s of [-1, 1]) {
    const y = s * 1.72;
    cyl(g, trim, 0, y, 0, 2.3, 0.15, 2.3, 8);
    for (let j = 0; j < 3; j++)
      ring(
        g,
        j === 1 ? led : steel,
        0,
        y * 0.95,
        0,
        0.57 + 0.14 * j,
        0.042,
      ).rotation.x = PI / 2;
    box(g, trim, s * 0.85, -0.37, 0.91, 0.89, 1.8, 0.29).rotation.x = 0.17;
    box(g, graphite, s * 0.85, -0.72, 0.44, 0.92, 0.28, 1.25);
    for (let i of [-1, 1])
      box(
        g,
        0x596275,
        0.85 * s + i * 0.224,
        -0.032,
        0.72,
        0.125,
        1.06,
        0.08,
      ).rotation.x = 0.17;
    box(g, fabric, 0.85 * s, 0.45, 0.83, 0.62, 0.34, 0.21);
  }
  batch(g);
  g.add(new T.HemisphereLight(0xeeffff, 0xacb8d7, 1.05));
  const key = new T.PointLight(0xc3e6ff, 3.8, 5);
  key.position.set(0, 1.21, -0.57);
  g.add(key);
  return { g, dash, screen };
}
export function station() {
  const g = group(),
    scr = display();
  function portal(p, z, label, back, solid = false) {
    const u = group(p, 0, 0, z);
    for (let i = 0; i < 8; i++) {
      const h = group(u);
      h.rotation.z = (i * PI) / 4;
      box(h, white, 0, 1.438, 0, 1.48, 1.117, 0.23);
      box(h, steel, 0, 0.92, 0, 0.82, 0.16, 0.28);
      box(h, 0xdb8b21, 0, 0.873, 0, 0.58, 0.046, 0.314);
    }
    ring(u, trim, 0, 0, 0, 0.875, 0.076, 32);
    if (solid) {
      cyl(u, fabric, 0, 0, 0, 0.92, 0.16).rotation.x = PI / 2;
      ring(u, steel, 0, 0, 0.09, 0.6, 0.04);
    }
    sign(u, label, 0, 1.24, 0.126, 1.03, 0.22, "#1a4872");
    let b = group(u);
    b.rotation.y = PI;
    sign(b, back, 0, 1.24, 0.125, 1.03, 0.22, "#1a4872");
  }
  function hull(p, n, offset, style) {
    for (let j = 0; j < n; j++) {
      const u = group(p, 0, 0, -offset - 1 - 2 * j);
      for (let k = 0; k < 8; k++) {
        const q = group(u);
        q.rotation.z = (k * PI) / 4;
        if (style === 2 && k === 2 && j === 1) continue;
        if (style === 3 && k === 4 && j === 2) continue;
        const vertical = k === 2 || k === 6;
        box(q, steel, 0, 1.836, 0, 1.54, 0.133, 2.02);
        box(q, fabric, 0, 1.703, 0, 1.408, 0.18, 1.949);
        box(q, 0x47505b, 0.731, 1.68, 0, 0.051, 0.23, 2);
        if (k === 0 || k === 4) {
          for (let s of [-1, 1])
            box(
              q,
              k === 0 ? ice : steel,
              s * 0.532,
              1.59,
              0,
              0.145,
              0.05,
              1.66,
            );
          box(q, white, 0, 1.596, 0, 0.76, 0.045, 1.68);
          for (let i = 0; i < 7; i++)
            box(q, steel, (i - 3) * 0.075, 1.558, -0.52, 0.023, 0.02, 0.4);
          continue;
        }
        if (vertical || (j + k) % 3 === 0) {
          const r = group(q, 0, 1.538, 0);
          r.rotation.x = PI / 2;
          r.rotation.z = k === 2 ? -PI / 2 : PI / 2;
          box(r, rack((j + k + style) % 8), 0, 0, 0, 1.77, 1.29, 0.1);
          if (vertical && (j + k + style) % 2 === 0) {
            box(r, dark, 0, 0.065, 0.17, 0.895, 0.568, 0.11);
            box(r, scr.m, 0, 0.065, 0.237, 0.81, 0.469, 0.03);
            box(r, trim, 0, -0.26, 0.32, 0.88, 0.045, 0.48);
            for (let f = 0; f < 6; f++)
              box(r, steel, 0, -0.234, 0.23 + f * 0.045, 0.76, 0.01, 0.034);
          }
        } else {
          for (let j of [-1, 1]) {
            box(
              q,
              j < 0 ? 0xd4cfbf : 0xe9e6da,
              0,
              1.492,
              j * 0.469,
              1.191,
              0.247,
              0.892,
            );
            for (let i of [-1, 1])
              box(q, 0x8e958e, i * 0.412, 1.354, j * 0.469, 0.065, 0.048, 0.88);
            const l = group(q, 0, 1.36, j * 0.46);
            l.rotation.x = PI / 2;
            sign(
              l,
              "CTB / " + (k + style) + "-" + (j + 2),
              0,
              0,
              0.02,
              0.36,
              0.13,
              "#f9f8ec",
              "#171b24",
            );
          }
        }
        const color = k % 3 === 0 ? 0x2d6597 : alloy;
        rail(q, [0.625, 1.276, -0.656], [0.625, 1.276, 0.656], color, 0.032);
        for (let d of [-1, 1])
          rod(
            q,
            color,
            [0.625, 1.276, d * 0.656],
            [0.625, 1.68, d * 0.656],
            0.031,
          );
        if (k % 2 === 1)
          for (let l = 0; l < 4; l++) {
            const a = [0.47 - l * 0.091, 1.426, -1],
              b = [0.38 - l * 0.09, 1.09 + l * 0.065, 0],
              d = [0.472 - l * 0.091, 1.426, 1];
            const path = new T.CatmullRomCurve3(
              [a, b, d].map((v) => new V(...v)),
            );
            q.add(
              new T.Mesh(
                new T.TubeGeometry(path, 10, 0.019, 5),
                mat([0x343741, 0x556b93, 0xb09264, white][l]),
              ),
            );
          }
      }
    }
  }
  hull(g, 3, 0, 0);
  hull(g, 4, 6, 1);
  hull(g, 3, 14, 2);
  portal(g, 0, "HARMONY", "CREW SHIP", true);
  portal(g, -6, "DESTINY", "HARMONY");
  portal(g, -14, "UNITY", "DESTINY");
  portal(g, -20, "UNITY", "UNITY", true);
  const side = group(g, 0, 0, -17);
  side.rotation.y = PI / 2;
  portal(side, -1.64, "TRANQUILITY", "UNITY");
  hull(side, 4, 1.7, 3);
  portal(side, -9.7, "NODE 3", "NODE 3", true);
  sign(g, "<   CUPOLA", 0, 0.28, -19.86, 1.25, 0.25, "#103b59");
  // Nadir observation bay, central circular window and six slanted lateral panes.
  const bay = group(g, -6.7, -1.7, -17);
  for (let j = 0; j < 6; j++) {
    const t = group(bay);
    t.rotation.y = (j * PI) / 3;
    rod(t, trim, [0, 0.23, 1.474], [0, -1.46, 0.805], 0.087);
    rod(t, alloy, [0, -0.9, 0.87], [0, -1.46, 0.67], 0.044);
  }
  for (let [y, r] of [
    [0.06, 1.4],
    [-0.44, 1.241],
    [-1.42, 0.78],
  ])
    ring(bay, trim, 0, y, 0, r, 0.12, 6).rotation.x = PI / 2;
  ring(bay, alloy, 0, -1.426, 0, 0.65, 0.062).rotation.x = PI / 2;
  batch(g);
  g.add(new T.HemisphereLight(0xf4f8ff, 0xd3e2ff, 1.4));
  for (const [x, z] of [
    [0, -3],
    [0, -9],
    [0, -13],
    [0, -17],
    [-4, -17],
    [-8, -17],
  ]) {
    const lamp = new T.PointLight(0xf1fbff, 5.9, 6.6, 1.5);
    lamp.position.set(x, 0.51, z);
    g.add(lamp);
  }
  return g;
}
export function validPosition(x, y, z) {
  const corridor =
    Math.abs(x) < 1.17 && z > -19.45 && z < -0.5 && Math.abs(y) < 1.17;
  const wing =
    x < 0 && x > -9.1 && Math.abs(z + 17) < 0.68 && Math.abs(y) < 0.69;
  if (wing) return true;
  if (Math.hypot(x + 6.7, z + 17) < 0.55 && y > -2.57 && y < 0.82) return true;
  if (!corridor) return false;
  if (
    Math.min(Math.abs(z + 6), Math.abs(z + 14)) < 0.4 &&
    Math.hypot(x, y) > 0.63
  )
    return false;
  return Math.hypot(x, y) < 1.2;
}
