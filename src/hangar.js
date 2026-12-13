import * as T from "three";

// Airframe coordinates: the commander faces -Z, starboard is +X, dorsal is +Y.
// A section is [station, half width, half height, vertical offset, lateral offset].
// All three ships reuse the same material library, surface maps and nozzle shader.
const { sin, cos, PI, pow, abs } = Math,
  TAU = 2 * PI;
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const shell = 0,
  paint = 1,
  metal = 2,
  lamp = 3,
  glass = 4,
  stencil = 5;
const enamel = 0xeaeae6,
  ice = 0x9caab9,
  carbon = 0x242936,
  slate = 0x454e5c,
  black = 0x0d1520,
  steel = 0x8c939a,
  copper = 0xac7251,
  cream = 0xffe6be,
  blue = 0x84eaff,
  white = 0xffffff;
let shared, glowMaterial;
const bodies = [],
  liveries = new Map(),
  tintCache = new Map();
function tint(c) {
  if (!tintCache.has(c)) tintCache.set(c, new T.Color(c));
  return tintCache.get(c);
}
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
function atlas() {
  const size = 1536,
    rand = random(346);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = "#414552";
  g.fillRect(0, 0, size, size);
  function edge(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - 4, y);
    g.lineTo(x + w, y + 4);
    g.lineTo(x + w, y + h - r);
    g.lineTo(x + w - r, y + h);
    g.lineTo(x + 2, y + h);
    g.lineTo(x, y + h - 2);
    g.lineTo(x, y + r);
    g.closePath();
  }
  // Vary the size and position of service panels so successive strips do not line up.
  function tile(x, y, w, h, depth = 0) {
    if (depth < 7 && (w > 305 || h > 355 || (w * h > 23000 && rand() > 0.33))) {
      const f = Math.round((0.34 + 0.32 * rand()) * 16) / 16;
      if (w > h * 0.87) {
        const a = Math.round(w * f);
        tile(x, y, a, h, depth + 1);
        tile(x + a, y, w - a, h, depth + 1);
      } else {
        const a = Math.round(h * f);
        tile(x, y, w, a, depth + 1);
        tile(x, y + a, w, h - a, depth + 1);
      }
      return;
    }
    const tone = 223 + Math.floor(rand() * 32),
      r = rand() < 0.48 ? 3 : 12;
    edge(x + 1.6, y + 1.6, w - 3, h - 3, r);
    g.fillStyle =
      "rgb(" + tone + "," + tone + "," + Math.min(255, tone + 2) + ")";
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = "#afafb6";
    g.stroke();
    edge(x + 3, y + 3, w - 7, h - 7, r);
    g.strokeStyle = "#ffffffab";
    g.stroke();
    if (rand() > 0.16)
      for (let i of [12, w - 12])
        for (let j of [9, h - 9]) {
          g.fillStyle = "#3f485b9c";
          g.fillRect(x + i, y + j, 2, 2);
          g.fillStyle = "#ffffff";
          g.fillRect(x + i, y + j + 2, 2, 1.25);
        }
    if (w > 87 && h > 69 && rand() > 0.58) {
      let a = x + w * 0.167,
        b = y + h * 0.2;
      edge(a, b, w * 0.624, h * 0.53, 6);
      g.strokeStyle = "#65696ea6";
      g.lineWidth = 1.45;
      g.stroke();
      g.fillStyle = "#39424c";
      g.fillRect(a + 6, b + 7, w * 0.12, 5);
      g.fillStyle = "#676c7a";
      g.font = "bold 8px monospace";
      g.fillText("P" + Math.floor(933 * rand()), a + 8, b + 24);
    } else if (w > 83 && h > 70 && rand() > 0.67) {
      const n = 6 + Math.floor(rand() * 7);
      for (let i = 0; i < n; i++) {
        g.fillStyle = "#4b5560";
        g.fillRect(x + w * 0.16, y + h * 0.17 + i * 3.5, w * 0.55, 2.1);
      }
    }
    if (rand() > 0.69) {
      g.fillStyle = "#636778";
      g.fillRect(x + 12, y + h - 20, 25, 5);
      g.fillStyle = "#f1bc64";
      g.fillRect(x + 13, y + h - 20, 11, 5);
    }
    let stain = g.createLinearGradient(x, y, x + w, y + h);
    stain.addColorStop(0, "#29303820");
    stain.addColorStop(0.21, "#29303800");
    stain.addColorStop(0.86, "#29303800");
    stain.addColorStop(1, "#29303813");
    g.fillStyle = stain;
    g.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      tile((i * size) / 2, (j * size) / 2, size / 2, size / 2);
  // Fine streaks and edge wear are baked once and filtered with the base map.
  g.fillStyle = "#17233516";
  for (let i = 0; i < 9000; i++)
    g.fillRect(
      rand() * size,
      rand() * size,
      0.4 + rand() * 1.7,
      1 + rand() ** 3 * 16,
    );
  g.fillStyle = "#ffffff8a";
  for (let i = 0; i < 3200; i++)
    g.fillRect(
      rand() * size,
      rand() * size,
      0.5 + rand(),
      1 + rand() ** 4 * 19,
    );
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function stencilMap() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = g.strokeStyle = "white";
  const polygon = (points) => {
    g.beginPath();
    g.moveTo(...points[0]);
    points.slice(1).forEach((p) => g.lineTo(...p));
    g.closePath();
    g.fill();
  };
  for (let i = 0; i < 8; i++) {
    g.save();
    g.translate((i % 2) * 512, (i >> 1) * 128);
    if (i < 3) {
      g.font = "900 italic 126px Arial,sans-serif";
      g.fillText(["K 09", "V 77", "A 24"][i], 32, 108);
      polygon([
        [332, 104],
        [375, 23],
        [417, 23],
        [374, 104],
      ]);
      polygon([
        [389, 104],
        [432, 23],
        [461, 23],
        [418, 104],
      ]);
      g.clearRect(33, 63, 263, 5);
    } else if (i === 3) {
      polygon([
        [27, 93],
        [252, 11],
        [485, 94],
        [257, 56],
      ]);
      polygon([
        [168, 98],
        [259, 71],
        [344, 98],
        [256, 113],
      ]);
    } else if (i === 4) {
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(81, 16);
      g.lineTo(30, 109);
      g.lineTo(133, 109);
      g.closePath();
      g.stroke();
      g.fillRect(76, 45, 11, 30);
      g.fillRect(76, 82, 11, 11);
      g.font = "bold 60px monospace";
      g.fillText("CAUTION", 154, 72);
      g.fillRect(159, 86, 321, 7);
      g.fillRect(159, 99, 245, 5);
    } else if (i === 5) {
      g.font = "900 italic 89px Arial,sans-serif";
      g.fillText("APOGEE", 29, 91, 399);
      g.fillRect(29, 101, 451, 6);
      g.fillRect(63, 14, 415, 5);
      polygon([
        [431, 91],
        [457, 32],
        [480, 32],
        [454, 91],
      ]);
    } else if (i === 6) {
      for (let j = 0; j < 7; j++) {
        let x = 25 + j * 62;
        polygon([
          [x, 103],
          [x + 52, 24],
          [x + 84, 24],
          [x + 32, 103],
        ]);
      }
      g.fillRect(24, 13, 461, 6);
      g.fillRect(24, 108, 461, 6);
    } else {
      polygon([
        [34, 14],
        [63, 14],
        [100, 65],
        [63, 114],
        [34, 114],
        [71, 65],
      ]);
      polygon([
        [82, 14],
        [111, 14],
        [148, 65],
        [111, 114],
        [82, 114],
        [119, 65],
      ]);
      g.font = "bold 55px monospace";
      g.fillText("ACCESS", 175, 79);
      g.fillRect(173, 94, 296, 7);
      g.fillRect(173, 22, 214, 5);
    }
    g.restore();
  }
  const map = new T.CanvasTexture(c);
  map.anisotropy = 4;
  return map;
}

// Project labels onto the actual triangulated armor once, preserving panel
// seams, taper and mirrored lettering without issuing a draw per marking.
function stamp(a, id, color, center, width, up, depth = 0.12) {
  for (let side of [-1, 1]) {
    const o = v(side * center[0], center[1], center[2]);
    const u = v(width[0], side * width[1], side * width[2]);
    const t = v(side * up[0], up[1], up[2]);
    const n = u.clone().cross(t).normalize();
    const hw = u.length() * 0.5,
      hh = t.length() * 0.5;
    u.normalize();
    t.normalize();
    const extent = Math.sqrt(hw * hw + hh * hh + depth * depth) * 1.35;
    const min = o.clone().addScalar(-extent),
      max = o.clone().addScalar(extent);
    for (let bin of [a.bins[shell], a.bins[paint]]) {
      const { p, i: indices, n: normal } = bin;
      for (let h = 0; h < indices.length; h += 3) {
        const j = indices[h] * 3,
          k = indices[h + 1] * 3,
          l = indices[h + 2] * 3;
        if (n.x * normal[j] + n.y * normal[j + 1] + n.z * normal[j + 2] < 0.57)
          continue;
        if (
          Math.min(p[j], p[k], p[l]) > max.x ||
          Math.max(p[j], p[k], p[l]) < min.x ||
          Math.min(p[j + 1], p[k + 1], p[l + 1]) > max.y ||
          Math.max(p[j + 1], p[k + 1], p[l + 1]) < min.y ||
          Math.min(p[j + 2], p[k + 2], p[l + 2]) > max.z ||
          Math.max(p[j + 2], p[k + 2], p[l + 2]) < min.z
        )
          continue;
        let points = [j, k, l].map((x) => v().fromArray(p, x).sub(o));
        for (let [axis, limit] of [
          [u, hw],
          [t, hh],
          [n, depth],
        ]) {
          for (let sign of [-1, 1]) {
            if (points.length < 3) break;
            const out = [];
            let prev = points.at(-1),
              d = prev.dot(axis) * sign - limit;
            for (let point of points) {
              const f = point.dot(axis) * sign - limit;
              if (f <= 0 !== d <= 0)
                out.push(prev.clone().lerp(point, d / (d - f)));
              if (f <= 0) out.push(point);
              prev = point;
              d = f;
            }
            points = out;
          }
        }
        if (points.length < 3) continue;
        const uv = points.map((p) => [
          ((id % 2) + 0.5 + (p.dot(u) * 0.499) / hw) * 0.5,
          (3 - (id >> 1) + 0.5 + (p.dot(t) * 0.499) / hh) * 0.25,
        ]);
        a.panel(
          stencil,
          color,
          points.map((p) => p.add(o)),
          uv,
          1,
          points.map(() => v().fromArray(normal, j)),
        );
      }
    }
  }
}

function materials() {
  if (shared) return shared;
  const map = atlas(),
    coating = { map, bumpMap: map, bumpScale: 0.00195, vertexColors: true };
  const visor = new T.ShaderMaterial({
    vertexShader: `
    varying vec3 normalView;
    varying vec3 eye;
    void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       eye=-p.xyz;normalView=normalMatrix*normal;
       gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 normalView;
    varying vec3 eye;
    void main(){
       vec3 n=normalize(normalView),e=normalize(eye),r=reflect(-e,n);
       float f=pow(clamp(1.-dot(e,n),0.,1.),3.);
       float spot=pow(max(0.,dot(r,normalize(vec3(-.72,.87,.96)))),22.);
       float soft=pow(max(0.,dot(r,normalize(vec3(.48,.9,-.45)))),12.);
       float panel=smoothstep(.72,.74,r.y)*(1.-smoothstep(.795,.81,r.y))*smoothstep(-.4,.15,-r.x);
       vec3 col=mix(vec3(.003,.008,.016),vec3(.014,.092,.17),smoothstep(.22,.75,r.y));
       col+=vec3(.88,.96,1.)*spot*.88+vec3(.39,.73,1.)*(soft*.36+panel*.35);
       float slit=exp(-148.*abs(r.y-.287-r.x*.087))*smoothstep(-.228,.255,r.x);
       float glint=exp(-96.*abs(r.y-.606))*smoothstep(.28,.65,r.x);
       col+=vec3(.024,.146,.231)*slit+vec3(.34,.221,.109)*glint;
       col+=vec3(.66,.88,1.)*f*.72;
       gl_FragColor=vec4(col,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }`,
  });
  shared = [
    new T.MeshStandardMaterial({
      ...coating,
      metalness: 0.27,
      roughness: 0.48,
    }),
    new T.MeshStandardMaterial({
      ...coating,
      metalness: 0.23,
      roughness: 0.41,
    }),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.53,
      roughness: 0.34,
    }),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    visor,
    new T.MeshStandardMaterial({
      map: stencilMap(),
      alphaTest: 0.32,
      alphaToCoverage: true,
      vertexColors: true,
      metalness: 0.16,
      roughness: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  ];
  glowMaterial = new T.ShaderMaterial({
    uniforms: { drive: { value: 0.25 }, clock: { value: 0 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
     attribute vec3 tint;
     attribute float width;
     attribute float engine;
     varying vec2 uv0;varying vec3 pigment;varying float strength;varying float type;
     uniform float drive;uniform float clock;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       float scale=length(modelViewMatrix[0].xyz);
       float power=clamp(drive,0.,1.)*(.96+.04*cos(clock*38.+position.x*23.));
       float facing=smoothstep(-.17,.54,normalize(modelViewMatrix[2].xyz).z);
       float s=width*scale;
       if(engine>3.5){
          p.xy+=uv*vec2(s*4.31,s*.52);
          strength=facing*(.14+.49*power);
       }else if(engine>2.5){
          p=modelViewMatrix*vec4(position+vec3(uv*width,0.),1.);
          strength=facing*(.863+.127*power);
       }else if(engine>1.5){
          vec3 plume=(modelViewMatrix*vec4(0.,0.,1.,0.)).xyz;
          p.xyz+=plume*(1.+power*5.)*width*uv.y;
          vec2 crossAxis=length(plume.xy)<.001?vec2(1.,0.):normalize(vec2(-plume.y,plume.x));
          p.xy+=s*crossAxis*uv.x*(1.-uv.y*.87);
          strength=.14+.85*power;
       }else{
          p.xy+=uv*s*(1.+power*engine*.4);
          strength=engine>.5?facing*(.374+.27*power):(.84+.16*sin(clock*2.7+position.z));
       }
       type=engine;uv0=uv;pigment=tint;
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader: `
     varying vec2 uv0;varying vec3 pigment;varying float strength;varying float type;
     uniform float drive;uniform float clock;
     void main(){
       float d=length(uv0);
       vec3 col=pigment;
       float alpha=max(0.,exp(-d*4.4)-.012);
       if(type>3.5){
         alpha=exp(-19.*abs(uv0.y)-4.5*abs(uv0.x));
       }else if(type>2.5){
         float angle=atan(uv0.y,uv0.x+.0001);
         float flicker=.5+.5*sin(clock*11.74)*cos(clock*9.38);
         float noise=sin(angle*13.+d*27.+clock*8.)*.51+cos(angle*8.-clock*4.-d*23.)*.49;
         float r=d+noise*.013;
         float hot=exp(-r*r*5.)*(.72+drive*.63+.12*flicker);
         float edge=exp(-abs(r-.762)*34.)+.52*exp(-abs(r-.929)*52.);
         float swirl=.095*noise+.34*cos(clock*8.+r*23.)+.12*cos(angle*15.-clock*3.);
         float rim=.76+.24*cos(angle*20.);
         col=vec3(.012,.111,.52)*(.739+swirl)*rim;
         col+=vec3(.109,.82,1.)*edge;
         col+=vec3(.68,1.,1.)*hot;
         alpha=1.-smoothstep(.963,1.,r);
       }else if(type>1.5){
         float stream=sin(uv0.y*47.-clock*38.)*cos(uv0.x*27.-clock*13.);
         float ripple=uv0.x*(1.+.129*stream);
         col=mix(pigment,vec3(.2,.8,1.),exp(-uv0.y*5.));
         alpha=pow(max(0.,1.-abs(ripple)),1.54)*pow(max(0.,1.-uv0.y),1.81)*(.8+.15*stream);
       }
       gl_FragColor=vec4(col,strength*alpha);
       #include <colorspace_fragment>
     }`,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  return shared;
}

const fuselage = [
  [1, -0.28],
  [1, 0.21],
  [0.79, 0.72],
  [0.43, 0.95],
  [0.28, 1],
  [-0.28, 1],
  [-0.43, 0.95],
  [-0.79, 0.72],
  [-1, 0.21],
  [-1, -0.28],
  [-0.62, -0.91],
  [-0.31, -1],
  [0.31, -1],
  [0.62, -0.91],
];
const blade = [
  [1, -0.12],
  [1, 0.11],
  [0.83, 0.56],
  [0.34, 1],
  [-0.69, 0.67],
  [-1, 0.22],
  [-1, -0.08],
  [-0.76, -0.55],
  [0.34, -1],
  [0.82, -0.66],
];
const chamfer = [
  [1, -0.54],
  [1, 0.54],
  [0.7, 1],
  [-0.7, 1],
  [-1, 0.54],
  [-1, -0.54],
  [-0.72, -1],
  [0.72, -1],
];
const ellipse = (n) =>
  Array.from({ length: n }, (_, i) => [cos((TAU * i) / n), sin((TAU * i) / n)]);
const circle = ellipse(20);
class Maker {
  constructor() {
    this.bins = Array.from({ length: 6 }, () => ({
      p: [],
      n: [],
      a: [],
      uv: [],
      i: [],
    }));
    this.glows = { p: [], uv: [], color: [], width: [], engine: [], i: [] };
    this.side = 1;
    this.rand = random(913);
  }
  both(fn) {
    for (let side of [-1, 1]) {
      this.side = side;
      fn(side);
    }
    this.side = 1;
  }
  panel(kind, c, points, uv, fade = 1, normals = null) {
    const b = this.bins[kind],
      o = b.p.length / 3,
      ink = tint(c);
    const flat = normals
      ? null
      : v()
          .subVectors(points[1], points[0])
          .cross(v().subVectors(points[2], points[0]))
          .normalize();
    for (let j = 0; j < points.length; j++) {
      let p = points[j],
        n = flat || normals[j];
      b.p.push(this.side * p.x, p.y, p.z);
      b.n.push(this.side * n.x, n.y, n.z);
      const k = fade * (0.84 + 0.16 * n.y);
      b.a.push(k * ink.r, k * ink.g, k * ink.b);
      b.uv.push(...(uv?.[j] || [0, 0]));
      if (j >= 2)
        b.i.push(
          o,
          this.side > 0 ? o + j - 1 : o + j,
          this.side > 0 ? o + j : o + j - 1,
        );
    }
  }
  // Loft beveled polygonal sections. Adjacent hulls share world-scale UV density
  // while their UV origins vary, which keeps mirrored parts visually distinct.
  loft(kind, col, stations, section = fuselage, axis = "z", smooth = false) {
    const rings = [],
      n = section.length;
    const point = (u, w, d) =>
      axis === "x" ? v(d, w, -u) : axis === "y" ? v(w, d, u) : v(u, w, d);
    const normals = [];
    for (let i = 0; i < stations.length; i++) {
      const [d, w, h, y = 0, x = 0] = stations[i];
      const row = section.map(([a, b]) =>
        point(w * a + (axis === "x" ? -x : x), h * b + y, d),
      );
      rings.push(row);
      if (smooth)
        normals.push(
          section.map(([a, b]) => point(a / w, b / h, 0).normalize()),
        );
    }
    const start = rings[0],
      end = rings.at(-1),
      length = stations.at(-1)[0] - stations[0][0];
    let u = this.rand(),
      v0 = this.rand();
    const k = 0.242;
    const cap = (a, i) =>
      section.map(([x, y]) => [x * k * a[i][1] + u, y * k * a[i][2] + v0]);
    this.panel(
      kind,
      col,
      [...start].reverse(),
      cap(stations, 0).reverse(),
      0.73,
    );
    this.panel(kind, col, end, cap(stations, stations.length - 1), 0.68);
    for (let j = 0; j < n; j++) {
      const l = (j + 1) % n;
      const du = k * Math.max(...rings.map((r) => r[j].distanceTo(r[l])));
      for (let h = 1; h < rings.length; h++) {
        const a = rings[h - 1],
          b = rings[h];
        const v1 = v0 + k * (stations[h - 1][0] - stations[0][0]),
          v2 = v0 + k * (stations[h][0] - stations[0][0]);
        const points = [a[j], a[l], b[l], b[j]];
        const ns = smooth
          ? [normals[h - 1][j], normals[h - 1][l], normals[h][l], normals[h][j]]
          : null;
        this.panel(
          kind,
          col,
          points,
          [
            [u, v1],
            [u + du, v1],
            [u + du, v2],
            [u, v2],
          ],
          1,
          ns,
        );
      }
      u += du;
    }
  }
  rail(a, b, r, c, kind = metal, n = 7, r2 = r) {
    const p = v(...a),
      q = v(...b),
      dir = q.clone().sub(p).normalize();
    const u = dir
        .clone()
        .cross(abs(dir.y) > 0.95 ? v(0, 0, 1) : v(0, 1, 0))
        .normalize(),
      w = dir.clone().cross(u);
    const near = [],
      far = [],
      ns = [];
    for (let j = 0; j < n; j++) {
      const d = u
        .clone()
        .multiplyScalar(cos((j * TAU) / n))
        .addScaledVector(w, sin((j * TAU) / n));
      ns.push(d);
      near.push(p.clone().addScaledVector(d, r));
      far.push(q.clone().addScaledVector(d, r2));
    }
    for (let j = 0; j < n; j++) {
      const l = (j + 1) % n;
      this.panel(kind, c, [near[j], near[l], far[l], far[j]], null, 1, [
        ns[j],
        ns[l],
        ns[l],
        ns[j],
      ]);
    }
    this.panel(kind, c, near.reverse(), null, 0.84);
    this.panel(kind, c, far, null, 0.84);
  }
  flare(x, y, z, r, c, engine = 0) {
    const b = this.glows,
      o = b.p.length / 3;
    for (let [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      b.p.push(this.side * x, y, z);
      b.uv.push(i, engine === 2 ? 0.5 + 0.5 * j : j);
      b.color.push(...tint(c).toArray());
      b.engine.push(engine);
      b.width.push(r);
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  finish() {
    const g = new T.Group(),
      m = materials();
    function geom(attributes, index) {
      const geo = new T.BufferGeometry();
      for (const [key, data] of Object.entries(attributes)) {
        const size =
          key === "uv" ? 2 : ["engine", "width"].includes(key) ? 1 : 3;
        geo.setAttribute(key, new T.Float32BufferAttribute(data, size));
      }
      geo.setIndex(index);
      geo.computeBoundingSphere();
      return geo;
    }
    this.bins.forEach((b, j) => {
      if (!b.i.length) return;
      const mesh = new T.Mesh(
        geom({ position: b.p, normal: b.n, uv: b.uv, color: b.a }, b.i),
        m[j],
      );
      mesh.name = [
        "Hull",
        "Livery",
        "Hardware",
        "Lights",
        "Canopy",
        "Stencils",
      ][j];
      g.add(mesh);
    });
    const b = this.glows;
    const mesh = new T.Mesh(
      geom(
        {
          position: b.p,
          uv: b.uv,
          tint: b.color,
          engine: b.engine,
          width: b.width,
        },
        b.i,
      ),
      glowMaterial,
    );
    mesh.name = "Exhaust";
    mesh.renderOrder = 2;
    g.add(mesh);
    return g;
  }
}
function drive(a, x, y, z, r, mini = false) {
  const count = mini ? 12 : 20;
  const drum = (base, end, w, t, c, k = metal) =>
    a.rail(
      [x, y, z + r * base],
      [x, y, z + r * end],
      r * w,
      c,
      k,
      count,
      r * t,
    );
  // Stepped exhaust bell, insulated collar, refractory teeth and a recessed core.
  drum(-2.87, -1.62, 1.22, 1.4, black);
  drum(-1.72, -1.56, 1.47, 1.43, steel);
  drum(-1.54, -1.21, 1.33, 1.34, copper);
  drum(-1.27, -1.18, 1.4, 1.4, black);
  drum(-1.17, -0.87, 1.24, 1.16, slate);
  drum(-1.03, -0.87, 1.33, 1.29, steel);
  drum(-0.86, -0.63, 1.13, 1.02, black);
  drum(-0.66, -0.28, 1.02, 1.12, copper);
  drum(-0.28, -0.087, 1.14, 1.18, steel);
  drum(-0.086, -0.035, 1.12, 1.08, black);
  drum(-0.064, -0.018, 0.97, 0.99, 0x112f5c, lamp);
  drum(-0.036, 0, 0.89, 0.91, 0x040c26, lamp);
  drum(-0.02, 0.04, 0.71, 0.76, 0x010927, lamp);
  for (let i = 0; i < count; i++) {
    const theta = (i * TAU) / count;
    const at = (d, u, rho) =>
      v(
        x + r * (rho * cos(theta) - u * sin(theta)),
        y + r * (rho * sin(theta) + u * cos(theta)),
        z + r * d,
      );
    const segment = (z0, z1, r0, r1, h, c, k = metal) => {
      const s = (PI / count) * h;
      a.panel(k, c, [
        at(z0, -s, r0),
        at(z0, s, r0),
        at(z1, s, r1),
        at(z1, -s, r1),
      ]);
    };
    segment(-1.53, -1.16, 1.38, 1.38, 0.8, i % 2 ? steel : slate);
    segment(-0.91, 0.068, 1.13, 1.216, 0.83, i % 2 ? slate : ironGray);
    segment(0.068, 0.074, 1.216, 1.07, 0.83, alloyGray);
    if (i % 2 === 0) segment(-0.85, -0.68, 1.214, 1.208, 0.48, blue, lamp);
    if (!mini && i % 2 === 1) {
      a.rail(
        at(-2.9, 0, 1.43).toArray(),
        at(-1.66, 0, 1.5).toArray(),
        r * 0.052,
        alloyGray,
        metal,
        5,
      );
    }
  }
  a.flare(x, y, z + r * 0.08, r * 3.1, 0x43a0ff, 1);
  a.flare(x, y, z + r * 0.226, r * 1.73, 0x62ccff, 1);
  a.flare(x, y, z + r * 0.084, r * 0.972, 0x63ccff, 3);
  a.flare(x, y, z + r * 0.211, r * 1.375, 0x77d6ff, 4);
  a.flare(x, y, z + r * 0.05, r * 0.98, 0x55beff, 2);
}
const alloyGray = 0xa9b8cb,
  ironGray = 0x5c697d;
function beacon(a, x, y, z, size = 0.03) {
  const c = a.side > 0 ? 0x5cfff4 : 0xff443d;
  a.rail([x, y, z - size], [x, y, z + size], size, c, lamp, 6);
  a.flare(x, y, z, size * 9, c);
}
// The windscreen rides on its own coaming. Recessed trim and a contrasting
// gasket separate it from the painted shell in silhouettes and closeups.
function cockpit(a, z, y, s = 1, tall = 1) {
  const table = [
    [-1.22, 0.075, 0.123, -0.01],
    [-1.034, 0.254, 0.178, 0.017],
    [-0.54, 0.404, 0.305, 0.078],
    [-0.076, 0.468, 0.378, 0.132],
    [0.36, 0.456, 0.354, 0.152],
    [0.758, 0.392, 0.261, 0.125],
    [1.04, 0.294, 0.165, 0.086],
  ];
  const stations = (width, height, dy, dz) =>
    table.map(([u, w, h, q]) => [
      z + (u + dz) * s,
      w * s * width,
      h * s * tall * height,
      y + (q + dy) * tall * s,
    ]);
  a.loft(metal, black, stations(1.175, 1.082, -0.081, 0.002));
  a.loft(metal, steel, stations(1.096, 1.028, -0.045, 0.004));
  a.loft(metal, carbon, stations(1.074, 1, -0.005, 0));
  a.loft(glass, white, stations(1, 1.07, 0.037, 0), ellipse(32), "z", true);
  for (let [i, d] of [
    [1, 0.034],
    [4, 0.027],
    [5, 0.058],
  ]) {
    const f = stations(1.024, 1.095, 0.046, 0)[i];
    a.loft(
      metal,
      carbon,
      [
        [f[0] - s * d, ...f.slice(1)],
        [f[0] + s * d, ...f.slice(1)],
      ],
      circle,
      "z",
      true,
    );
  }
  a.both(() => {
    for (let i = 1; i < table.length; i++) {
      const coords = ([u, w, h, q]) => [
        w * s * 0.87,
        y + (q + 0.207 + h * 0.11) * s * tall,
        z + u * s,
      ];
      a.rail(coords(table[i - 1]), coords(table[i]), 0.019 * s, black);
    }
    a.rail(
      [0.452 * s, y + 0.04 * s, z - 0.36 * s],
      [0.552 * s, y + 0.05 * s, z + 0.381 * s],
      0.021 * s,
      alloyGray,
    );
  });
}
// External plumbing with clamps at each bend. Sculpted panels meet the
// underlying mechanical core while keeping the main armor surfaces clean.
function conduit(a, points, r, c) {
  for (let i = 1; i < points.length; i++) {
    const s = points[i - 1],
      e = points[i];
    a.rail(s, e, r, c, metal, 6);
    a.rail(
      s,
      s.map((x, k) => x + (e[k] - x) * 0.127),
      r * 1.19,
      black,
      metal,
      6,
    );
  }
}
function airbrake(a, x, y, z, w, h, n) {
  a.loft(
    metal,
    black,
    [
      [z, w, 0.025, y, x],
      [z + n * h, w * 0.971, 0.024, y - 0.045, x],
    ],
    chamfer,
  );
  for (let i = 0; i < n; i++) {
    const k = y - (0.045 * i) / n;
    a.loft(
      metal,
      i % 4 ? slate : ironGray,
      [
        [z + i * h, w * 0.881, 0.014, k + 0.019, x],
        [z + i * h + h * 0.655, w * 0.844, 0.012, k + 0.056, x],
      ],
      chamfer,
    );
  }
}
// Long-range, twin-shoulder interceptor with four separate swept surfaces.
function falcon(a) {
  const frame = [
    [-3.99, 0.034, 0.046, -0.25],
    [-3.61, 0.189, 0.132, -0.203],
    [-2.85, 0.313, 0.253, -0.104],
    [-2.16, 0.396, 0.324, -0.049],
    [-1.46, 0.551, 0.434, 0.012],
    [-0.61, 0.766, 0.579, 0.043],
    [0.29, 0.927, 0.587, 0.013],
    [1.23, 0.914, 0.563, -0.051],
    [1.7, 0.716, 0.544, -0.084],
    [2.12, 0.538, 0.411, -0.137],
  ];
  a.loft(shell, carbon, frame);
  a.loft(shell, enamel, [
    [-3.83, 0.121, 0.073, -0.203],
    [-3.59, 0.195, 0.122, -0.158],
    [-2.73, 0.353, 0.249, -0.063],
    [-2.1, 0.432, 0.28, 0.046],
    [-1.32, 0.583, 0.322, 0.176],
    [-0.42, 0.793, 0.35, 0.209],
    [0.28, 0.918, 0.301, 0.214],
    [1.07, 0.819, 0.331, 0.164],
    [1.77, 0.584, 0.304, 0.133],
  ]);
  a.loft(paint, white, [
    [-3.76, 0.11, 0.041, -0.131],
    [-3.44, 0.15, 0.062, -0.023],
    [-2.72, 0.143, 0.06, 0.142],
    [-2.18, 0.107, 0.041, 0.301],
  ]);
  a.loft(metal, black, [
    [-4.021, 0.043, 0.039, -0.244],
    [-3.84, 0.124, 0.092, -0.198],
  ]);
  a.loft(metal, ironGray, [
    [0.97, 0.587, 0.366, 0.16],
    [1.85, 0.543, 0.316, 0.044],
    [2.38, 0.353, 0.271, -0.027],
  ]);
  a.loft(shell, enamel, [
    [0.23, 0.38, 0.299, 0.525],
    [0.82, 0.474, 0.208, 0.539],
    [1.6, 0.366, 0.198, 0.407],
    [1.93, 0.271, 0.155, 0.352],
  ]);
  cockpit(a, -1.022, 0.376, 0.946, 1.12);
  a.loft(
    paint,
    white,
    [
      [0.147, 0.071, 0.056, 0.768],
      [0.633, 0.102, 0.056, 0.728],
      [1.48, 0.094, 0.056, 0.603],
      [1.88, 0.063, 0.042, 0.492],
    ],
    chamfer,
  );
  a.both(() => {
    // Lower wing and independent slotted tip, unpainted leading edge.
    a.loft(
      shell,
      carbon,
      [
        [0.44, 1.59, 0.186, -0.089, 0.139],
        [1.22, 1.139, 0.184, -0.091, 0.284],
        [1.71, 0.921, 0.146, -0.071, 0.588],
        [2.81, 0.541, 0.091, 0.16, 1.562],
        [3.56, 0.31, 0.061, 0.398, 2.218],
        [3.74, 0.092, 0.032, 0.438, 2.46],
      ],
      blade,
      "x",
    );
    a.loft(
      shell,
      enamel,
      [
        [0.64, 1.411, 0.2, 0.04, 0.181],
        [1.5, 0.845, 0.152, 0.037, 0.498],
        [2.28, 0.599, 0.097, 0.134, 1.148],
        [2.743, 0.533, 0.077, 0.218, 1.575],
        [3.48, 0.272, 0.048, 0.42, 2.226],
      ],
      blade,
      "x",
    );
    a.loft(
      paint,
      white,
      [
        [2.466, 0.62, 0.121, 0.154, 1.33],
        [2.85, 0.542, 0.103, 0.25, 1.683],
      ],
      blade,
      "x",
    );
    a.loft(
      shell,
      carbon,
      [
        [2.886, 0.545, 0.109, 0.249, 1.73],
        [2.943, 0.511, 0.106, 0.267, 1.776],
      ],
      blade,
      "x",
    );
    a.loft(
      metal,
      ice,
      [
        [1.89, 0.025, 0.035, -0.028, -0.106],
        [3.691, 0.033, 0.019, 0.437, 2.255],
      ],
      chamfer,
      "x",
    );
    a.loft(
      shell,
      slate,
      [
        [1.473, 0.592, 0.091, -0.184, 1.853],
        [2.282, 0.282, 0.076, -0.084, 2.385],
        [3.326, 0.088, 0.044, 0.031, 3.126],
      ],
      blade,
      "x",
    );
    a.loft(
      paint,
      white,
      [
        [2.707, 0.223, 0.071, -0.04, 2.717],
        [3.45, 0.058, 0.043, 0.046, 3.177],
      ],
      blade,
      "x",
    );
    a.loft(
      shell,
      enamel,
      [
        [1.984, 0.077, 0.074, 0.333, 3.612],
        [2.393, 0.136, 0.092, 0.428, 3.661],
        [2.748, 0.073, 0.053, 0.52, 3.712],
      ],
      chamfer,
    );
    beacon(a, 3.715, 0.535, 2.743);
    // Shoulder intake and engine casing.
    a.loft(
      metal,
      black,
      [
        [-1.47, 0.097, 0.133, -0.082, 0.77],
        [-0.99, 0.318, 0.278, 0.033, 1.032],
        [-0.642, 0.467, 0.446, 0.09, 1.17],
        [0.78, 0.566, 0.537, 0.118, 1.46],
        [1.51, 0.546, 0.542, 0.16, 1.535],
        [2.097, 0.457, 0.448, 0.169, 1.552],
      ],
      chamfer,
    );
    a.loft(shell, enamel, [
      [-1.485, 0.065, 0.097, 0.019, 0.755],
      [-1.16, 0.172, 0.181, 0.177, 0.926],
      [-0.653, 0.393, 0.283, 0.304, 1.164],
      [0.18, 0.47, 0.267, 0.417, 1.346],
      [1.013, 0.528, 0.296, 0.401, 1.48],
      [1.536, 0.502, 0.221, 0.442, 1.548],
      [1.708, 0.4, 0.157, 0.449, 1.552],
    ]);
    a.loft(shell, enamel, [
      [-1.25, 0.134, 0.074, -0.163, 1.068],
      [-0.56, 0.349, 0.144, -0.202, 1.277],
      [1.49, 0.562, 0.163, -0.222, 1.537],
      [1.997, 0.39, 0.118, -0.145, 1.551],
    ]);
    a.loft(paint, white, [
      [-1.174, 0.05, 0.083, 0.061, 1.162],
      [-0.631, 0.114, 0.166, 0.134, 1.537],
      [0.421, 0.155, 0.219, 0.177, 1.852],
      [1.386, 0.122, 0.265, 0.213, 1.971],
      [1.724, 0.077, 0.175, 0.149, 1.982],
    ]);
    // An inset dark intake framed by flush white ceramic plating.
    a.loft(
      metal,
      black,
      [
        [-1.248, 0.193, 0.173, 0.006, 1.133],
        [-0.763, 0.331, 0.264, 0.05, 1.166],
      ],
      chamfer,
    );
    for (let j = 0; j < 4; j++)
      a.rail(
        [1.028 + j * 0.061, -0.107, -1.259],
        [1.069 + j * 0.061, 0.127, -1.265],
        0.014,
        slate,
        metal,
        4,
      );
    a.rail([0.97, 0.154, -1.254], [1.271, 0.158, -1.256], 0.0188, blue, lamp);
    a.flare(1.117, 0.18, -1.289, 0.246, blue);
    // Panel pinstripes and dorsal service channels.
    a.loft(
      paint,
      white,
      [
        [-1.164, 0.046, 0.023, 0.34, 0.92],
        [-0.666, 0.072, 0.036, 0.574, 1.128],
        [0.169, 0.107, 0.039, 0.672, 1.346],
        [0.956, 0.127, 0.053, 0.662, 1.51],
        [1.583, 0.082, 0.051, 0.618, 1.542],
      ],
      chamfer,
    );
    a.loft(
      metal,
      black,
      [
        [-0.64, 0.089, 0.056, 0.503, 0.806],
        [0.751, 0.127, 0.05, 0.524, 0.932],
        [1.521, 0.142, 0.027, 0.419, 0.889],
      ],
      chamfer,
    );
    conduit(
      a,
      [
        [0.77, 0.551, -0.513],
        [0.949, 0.605, 0.057],
        [0.96, 0.598, 0.963],
        [1.132, 0.398, 1.87],
      ],
      0.031,
      steel,
    );
    conduit(
      a,
      [
        [0.726, 0.534, -0.158],
        [0.844, 0.572, 0.148],
        [0.867, 0.566, 1.026],
        [1.026, 0.344, 1.858],
      ],
      0.026,
      copper,
    );
    airbrake(a, 0.693, 0.537, 0.34, 0.132, 0.115, 7);
    // Articulated rear fins.
    a.loft(
      shell,
      carbon,
      [
        [0.341, 0.71, 0.116, 1.484, 1.541],
        [0.76, 0.599, 0.093, 1.745, 1.821],
        [1.432, 0.276, 0.061, 2.13, 2.566],
        [1.554, 0.086, 0.036, 2.237, 2.738],
      ],
      blade,
      "y",
    );
    a.loft(
      shell,
      enamel,
      [
        [0.605, 0.483, 0.121, 1.668, 1.711],
        [1.395, 0.203, 0.074, 2.097, 2.524],
      ],
      blade,
      "y",
    );
    a.loft(
      paint,
      white,
      [
        [1.23, 0.272, 0.089, 2.032, 2.368],
        [1.434, 0.178, 0.069, 2.174, 2.574],
      ],
      blade,
      "y",
    );
    a.rail([1.518, 0.33, 1.186], [2.09, 1.437, 2.284], 0.026, ice);
    // Slotted shoulder vents in the black area just above the outboard stripe.
    for (let j = 0; j < 7; j++) {
      const x = 1.952 + j * 0.013,
        z = 0.589 + j * 0.103;
      a.rail(
        [x, 0.253, z],
        [x - 0.048, 0.382, z + 0.031],
        0.022,
        j % 3 ? slate : ironGray,
        metal,
        4,
      );
    }
    a.rail(
      [1.885, 0.262, 0.44],
      [2.011, 0.292, 1.437],
      0.017,
      ironGray,
      metal,
      5,
    );
    a.rail([1.993, 0.311, 1.421], [1.999, 0.288, 1.612], 0.019, blue, lamp, 5);
    drive(a, 1.558, 0.16, 2.75, 0.39);
    drive(a, 0.376, -0.101, 2.427, 0.253, true);
    a.rail([0.558, -0.26, 1.296], [0.441, -0.376, 2.321], 0.057, steel);
    // Stem scallop, seam stripe and forward recognition light.
    a.loft(
      paint,
      white,
      [
        [-3.354, 0.021, 0.022, -0.086, 0.242],
        [-2.117, 0.031, 0.098, 0.092, 0.421],
        [-1.522, 0.069, 0.096, 0.226, 0.563],
        [-0.722, 0.096, 0.079, 0.311, 0.739],
      ],
      chamfer,
    );
    a.rail([0.347, 0.004, -2.682], [0.396, 0.061, -2.352], 0.015, blue, lamp);
  });
  stamp(
    a,
    0,
    enamel,
    [1.822, 0.151, -0.061],
    [-0.185, 0, -0.719],
    [0, 0.159, 0],
    0.199,
  );
  stamp(
    a,
    5,
    carbon,
    [1.512, 0.568, 0.352],
    [-0.168, -0.064, -0.744],
    [-0.127, 0.106, 0.017],
    0.143,
  );
  stamp(
    a,
    3,
    carbon,
    [3.199, 0.391, 1.968],
    [0.418, 0.149, 0.291],
    [0.097, 0.053, -0.235],
    0.172,
  );
  stamp(
    a,
    4,
    carbon,
    [0.327, 0.153, -2.131],
    [-0.111, -0.093, -0.434],
    [-0.037, 0.074, 0],
    0.141,
  );
  stamp(
    a,
    6,
    enamel,
    [2.136, 0.971, 2.369],
    [0, 0, -0.423],
    [0.121, 0.163, 0.103],
    0.175,
  );
}
// An ultra-thin arrowhead. Two long forward booms extend from a continuous
// lifting body into a narrow fork around the recessed cockpit.
function racer(a) {
  a.loft(shell, slate, [
    [-2.734, 0.071, 0.089, -0.152],
    [-2.31, 0.32, 0.227, -0.128],
    [-1.631, 0.571, 0.333, -0.039],
    [-0.814, 0.834, 0.426, 0.027],
    [0.175, 1.116, 0.47, 0.057],
    [0.984, 1.518, 0.506, 0.052],
    [1.907, 1.254, 0.463, 0.026],
    [2.484, 0.684, 0.416, 0.02],
    [2.83, 0.474, 0.292, 0.039],
  ]);
  a.loft(
    shell,
    carbon,
    [
      [-2.783, 0.052, 0.059, -0.181],
      [-2.377, 0.342, 0.17, -0.141],
      [-1.426, 0.609, 0.213, -0.241],
      [-0.052, 1.085, 0.25, -0.241],
      [1.726, 1.142, 0.317, -0.238],
      [2.342, 0.702, 0.248, -0.161],
    ],
    chamfer,
  );
  a.loft(shell, black, [
    [-2.44, 0.125, 0.095, 0.013],
    [-1.87, 0.327, 0.145, 0.179],
    [-0.874, 0.616, 0.22, 0.306],
    [0.415, 0.732, 0.189, 0.372],
    [1.26, 0.714, 0.109, 0.502],
    [2.256, 0.531, 0.106, 0.483],
  ]);
  a.loft(
    paint,
    white,
    [
      [-2.763, 0.057, 0.036, -0.1],
      [-2.29, 0.127, 0.072, 0.077],
      [-1.76, 0.141, 0.058, 0.308],
      [-1.298, 0.115, 0.029, 0.383],
    ],
    chamfer,
  );
  cockpit(a, -0.762, 0.377, 1.1, 0.843);
  a.loft(
    shell,
    ice,
    [
      [0.036, 0.36, 0.19, 0.484],
      [0.68, 0.481, 0.173, 0.563],
      [1.415, 0.282, 0.112, 0.607],
      [2.358, 0.162, 0.109, 0.479],
    ],
    chamfer,
  );
  a.loft(
    paint,
    white,
    [
      [0.306, 0.136, 0.11, 0.633],
      [0.76, 0.146, 0.046, 0.701],
      [1.62, 0.084, 0.056, 0.646],
      [2.346, 0.044, 0.035, 0.568],
    ],
    chamfer,
  );
  a.loft(
    shell,
    carbon,
    [
      [0.727, 0.238, 0.053, 0.141, 1.295],
      [0.927, 0.428, 0.059, 0.175, 1.613],
      [1.69, 0.251, 0.023, 0.264, 2.351],
      [1.788, 0.126, 0.021, 0.302, 2.547],
    ],
    blade,
    "y",
  );
  a.loft(
    paint,
    white,
    [
      [1.532, 0.235, 0.025, 0.271, 2.258],
      [1.778, 0.146, 0.029, 0.302, 2.553],
    ],
    blade,
    "y",
  );
  a.rail([0.297, 1.786, 2.459], [0.298, 1.78, 2.663], 0.017, blue, lamp);
  drive(a, 0, -0.015, 3.221, 0.444);
  a.both(() => {
    // A continuous delta runs through the bases of both outriggers.
    a.loft(
      shell,
      carbon,
      [
        [0.49, 1.68, 0.246, -0.05, 0.502],
        [1.057, 1.733, 0.241, -0.071, 0.585],
        [1.91, 1.165, 0.193, -0.157, 1.074],
        [2.744, 0.722, 0.111, -0.164, 1.673],
        [3.523, 0.272, 0.038, -0.049, 2.208],
        [3.766, 0.054, 0.021, 0.081, 2.483],
      ],
      blade,
      "x",
    );
    a.loft(
      shell,
      ironGray,
      [
        [0.734, 1.365, 0.254, 0.079, 0.367],
        [1.438, 1.118, 0.225, 0.026, 0.625],
        [2.224, 0.718, 0.113, 0.01, 1.274],
        [2.836, 0.524, 0.043, -0.043, 1.839],
        [3.472, 0.211, 0.024, 0.002, 2.227],
      ],
      blade,
      "x",
    );
    a.loft(
      paint,
      white,
      [
        [1.559, 0.175, 0.057, 0.165, 0.082],
        [2.323, 0.142, 0.054, 0.056, 0.791],
        [3.747, 0.058, 0.034, 0.086, 2.448],
      ],
      blade,
      "x",
    );
    a.loft(
      shell,
      enamel,
      [
        [2.142, 0.056, 0.052, 0.051, 0.568],
        [2.714, 0.035, 0.051, -0.008, 1.208],
        [3.603, 0.028, 0.032, 0.066, 2.246],
      ],
      chamfer,
      "x",
    );
    a.loft(
      metal,
      black,
      [
        [1.45, 0.49, 0.068, 0.183, 0.796],
        [2.032, 0.389, 0.072, 0.089, 1.228],
        [2.94, 0.253, 0.03, -0.013, 1.863],
      ],
      blade,
      "x",
    );
    // Forward-swept armored runners and rim-lit centerline slots.
    a.loft(
      shell,
      carbon,
      [
        [-4.02, 0.049, 0.043, -0.276, 1.237],
        [-3.339, 0.125, 0.157, -0.2, 1.2],
        [-1.68, 0.249, 0.265, -0.078, 1.167],
        [-0.461, 0.386, 0.385, 0.012, 1.262],
        [0.511, 0.569, 0.382, 0.049, 1.43],
        [1.227, 0.631, 0.391, 0.078, 1.574],
        [2.054, 0.459, 0.311, 0.062, 1.655],
      ],
      chamfer,
    );
    a.loft(
      shell,
      ice,
      [
        [-3.96, 0.044, 0.019, -0.228, 1.241],
        [-3.223, 0.116, 0.087, -0.092, 1.212],
        [-1.325, 0.195, 0.121, 0.137, 1.149],
        [-0.526, 0.288, 0.134, 0.251, 1.238],
        [0.07, 0.221, 0.112, 0.302, 1.328],
      ],
      chamfer,
    );
    a.loft(
      paint,
      white,
      [
        [-4.041, 0.033, 0.036, -0.268, 1.243],
        [-3.364, 0.086, 0.093, -0.059, 1.199],
        [-1.576, 0.136, 0.121, 0.118, 1.211],
        [-0.839, 0.162, 0.089, 0.222, 1.356],
        [0.571, 0.166, 0.102, 0.291, 1.831],
        [1.839, 0.112, 0.095, 0.168, 2.023],
      ],
      chamfer,
    );
    a.loft(
      metal,
      black,
      [
        [-3.273, 0.041, 0.086, -0.175, 1.078],
        [-1.472, 0.081, 0.093, 0.017, 0.953],
        [-0.347, 0.088, 0.137, 0.063, 0.952],
      ],
      chamfer,
    );
    a.rail([1.051, -0.116, -3.249], [0.907, 0.081, -1.519], 0.02, blue, lamp);
    a.flare(1.015, -0.061, -2.712, 0.253, blue);
    a.rail(
      [1.213, -0.282, -4.036],
      [1.246, -0.274, -4.064],
      0.019,
      white,
      lamp,
    );
    a.flare(1.22, -0.278, -4.024, 0.192, blue);
    a.loft(
      metal,
      black,
      [
        [-1.259, 0.067, 0.067, -0.104, 1.432],
        [-0.385, 0.106, 0.154, -0.054, 1.602],
        [0.529, 0.176, 0.099, 0.009, 1.973],
      ],
      chamfer,
    );
    for (let i = 0; i < 7; i++) {
      const z = -0.898 + i * 0.116,
        x = 1.566 + i * 0.027;
      a.rail(
        [x, -0.154, z],
        [x + 0.026, 0.066, z + 0.043],
        0.033,
        i % 3 ? steel : slate,
        metal,
        4,
      );
    }
    // Body shoulders terminate at a pair of crescent stabilizers.
    a.loft(shell, ironGray, [
      [-0.85, 0.108, 0.089, 0.261, 1.247],
      [-0.346, 0.289, 0.142, 0.287, 1.331],
      [0.642, 0.436, 0.198, 0.348, 1.494],
      [1.45, 0.378, 0.166, 0.379, 1.566],
      [2.08, 0.199, 0.092, 0.331, 1.667],
    ]);
    a.loft(metal, black, [
      [0.038, 0.081, 0.046, 0.422, 1.398],
      [0.735, 0.164, 0.073, 0.486, 1.503],
      [1.51, 0.112, 0.073, 0.474, 1.572],
      [1.864, 0.052, 0.044, 0.381, 1.61],
    ]);
    for (let i = 0; i < 6; i++)
      a.rail(
        [1.412, 0.549, 0.753 + i * 0.115],
        [1.637, 0.561, 0.753 + i * 0.115],
        0.029,
        steel,
        metal,
        5,
      );
    a.loft(
      shell,
      carbon,
      [
        [1.432, 0.634, 0.106, 0.334, 1.752],
        [1.96, 0.454, 0.073, 0.441, 2.106],
        [2.712, 0.218, 0.048, 0.603, 2.998],
        [2.963, 0.073, 0.017, 0.69, 3.249],
      ],
      blade,
      "x",
    );
    a.loft(
      paint,
      white,
      [
        [1.873, 0.164, 0.054, 0.461, 1.73],
        [2.577, 0.166, 0.057, 0.612, 2.748],
        [2.978, 0.053, 0.024, 0.68, 3.244],
      ],
      blade,
      "x",
    );
    a.rail([1.847, 0.474, 1.935], [2.799, 0.613, 3.111], 0.023, blue, lamp);
    a.loft(
      shell,
      slate,
      [
        [1.201, 0.719, 0.118, -0.197, 1.762],
        [1.611, 0.582, 0.091, -0.329, 2.126],
        [2.067, 0.215, 0.034, -0.675, 2.819],
      ],
      blade,
      "x",
    );
    a.loft(
      paint,
      white,
      [
        [1.776, 0.389, 0.093, -0.438, 2.389],
        [2.117, 0.18, 0.032, -0.709, 2.885],
      ],
      blade,
      "x",
    );
    beacon(a, 3.74, 0.092, 2.467, 0.037);
    // Exposed trim lines lead into three separate propulsion modules.
    a.loft(
      paint,
      white,
      [
        [-1.293, 0.052, 0.067, 0.319, 0.536],
        [-0.459, 0.051, 0.082, 0.421, 0.623],
        [0.652, 0.123, 0.064, 0.466, 0.858],
        [1.97, 0.081, 0.064, 0.415, 0.958],
      ],
      chamfer,
    );
    airbrake(a, 0.675, 0.566, 0.97, 0.178, 0.136, 7);
    conduit(
      a,
      [
        [0.772, 0.381, -0.417],
        [0.943, 0.452, 0.238],
        [1.081, 0.452, 1.392],
        [1.184, 0.292, 2.135],
      ],
      0.034,
      steel,
    );
    conduit(
      a,
      [
        [0.812, 0.323, -0.587],
        [1.084, 0.383, 0.169],
        [1.241, 0.471, 1.381],
        [1.241, 0.352, 2.17],
      ],
      0.023,
      copper,
    );
    a.loft(
      shell,
      carbon,
      [
        [1.09, 0.432, 0.245, 0.201, 0.98],
        [1.902, 0.358, 0.326, 0.121, 0.994],
        [2.41, 0.331, 0.257, 0.117, 1.051],
      ],
      chamfer,
    );
    drive(a, 1.061, 0.132, 2.744, 0.252, true);
    a.loft(
      metal,
      ironGray,
      [
        [1.814, 0.241, 0.168, 0.085, 1.705],
        [2.373, 0.149, 0.124, 0.046, 1.84],
      ],
      chamfer,
    );
    a.rail([1.694, 0.038, 2.384], [1.981, 0.04, 2.384], 0.036, blue, lamp);
    a.flare(1.818, 0.032, 2.454, 0.321, blue);
  });
  stamp(
    a,
    1,
    enamel,
    [1.943, 0.182, 0.345],
    [-0.316, -0.023, -0.586],
    [0, 0.122, 0],
    0.216,
  );
  stamp(
    a,
    3,
    enamel,
    [2.823, -0.054, 1.883],
    [0.404, 0.075, 0.29],
    [0.114, 0.035, -0.297],
    0.131,
  );
  stamp(
    a,
    5,
    carbon,
    [1.547, 0.431, -0.037],
    [-0.173, -0.064, -0.702],
    [-0.136, 0.069, 0.021],
    0.162,
  );
  stamp(
    a,
    6,
    carbon,
    [1.217, 0.097, -2.391],
    [0, -0.028, -0.207],
    [-0.124, 0, 0],
    0.101,
  );
}

// Heavy orbital tug with inset bridge, twin thrust pods and isolated radiators.
function cruiser(a) {
  a.loft(
    shell,
    slate,
    [
      [-3.881, 0.367, 0.197, -0.334],
      [-3.566, 0.736, 0.388, -0.26],
      [-2.65, 0.984, 0.479, -0.17],
      [-1.76, 1.116, 0.637, -0.066],
      [-0.562, 1.366, 0.685, 0.044],
      [0.922, 1.604, 0.74, 0.056],
      [2.262, 1.436, 0.642, 0.032],
      [2.962, 1.017, 0.497, -0.038],
    ],
    chamfer,
  );
  a.loft(
    shell,
    carbon,
    [
      [-3.79, 0.511, 0.198, -0.39],
      [-2.743, 0.996, 0.289, -0.428],
      [-1.95, 1.143, 0.314, -0.417],
      [0.282, 1.625, 0.436, -0.375],
      [1.637, 1.43, 0.394, -0.356],
      [2.86, 1.027, 0.294, -0.284],
    ],
    chamfer,
  );
  a.loft(
    metal,
    black,
    [
      [-3.895, 0.377, 0.162, -0.329],
      [-3.576, 0.799, 0.177, -0.273],
      [-2.43, 1.083, 0.174, -0.234],
      [-1.776, 1.174, 0.196, -0.167],
      [-1.412, 1.144, 0.171, -0.165],
    ],
    chamfer,
  );
  // Glacis, inset flight deck, armored chin.
  a.loft(
    shell,
    enamel,
    [
      [-3.838, 0.499, 0.096, -0.167],
      [-3.438, 0.849, 0.156, 0.016],
      [-2.394, 1.024, 0.151, 0.22],
      [-1.699, 1.158, 0.236, 0.319],
      [-0.664, 1.184, 0.292, 0.433],
      [-0.286, 0.882, 0.168, 0.548],
    ],
    chamfer,
  );
  a.loft(
    shell,
    ice,
    [
      [-3.903, 0.412, 0.092, -0.493],
      [-3.542, 0.776, 0.141, -0.504],
      [-2.44, 1.054, 0.129, -0.539],
      [-1.911, 0.906, 0.168, -0.488],
    ],
    chamfer,
  );
  a.loft(
    paint,
    white,
    [
      [-3.849, 0.181, 0.07, -0.126],
      [-3.415, 0.202, 0.066, 0.136],
      [-2.315, 0.286, 0.068, 0.343],
      [-1.853, 0.11, 0.041, 0.488],
    ],
    chamfer,
  );
  a.loft(shell, carbon, [
    [-2.384, 0.288, 0.148, 0.35],
    [-1.822, 0.673, 0.245, 0.496],
    [-0.544, 0.817, 0.289, 0.647],
    [0.397, 0.734, 0.246, 0.754],
    [0.88, 0.599, 0.216, 0.735],
  ]);
  cockpit(a, -1, 0.621, 1.324, 0.92);
  a.loft(
    shell,
    slate,
    [
      [-0.183, 0.572, 0.156, 0.898],
      [0.548, 0.795, 0.216, 0.876],
      [1.455, 0.708, 0.239, 0.774],
      [2.125, 0.551, 0.176, 0.675],
    ],
    chamfer,
  );
  a.loft(
    shell,
    enamel,
    [
      [0.068, 0.527, 0.109, 1.029],
      [0.417, 0.623, 0.151, 0.996],
      [1.241, 0.51, 0.168, 0.941],
      [1.539, 0.42, 0.092, 0.872],
    ],
    chamfer,
  );
  a.loft(
    paint,
    white,
    [
      [0.056, 0.129, 0.054, 1.099],
      [0.455, 0.161, 0.076, 1.099],
      [1.248, 0.135, 0.064, 1.066],
      [1.55, 0.091, 0.058, 0.926],
    ],
    chamfer,
  );
  airbrake(a, 0, 0.949, 1.488, 0.36, 0.104, 6);
  a.loft(
    shell,
    carbon,
    [
      [1.618, 0.616, 0.452, 0.391],
      [2.519, 0.629, 0.491, 0.369],
      [3.154, 0.493, 0.422, 0.36],
    ],
    chamfer,
  );
  drive(a, 0, 0.311, 3.737, 0.41);
  a.both(() => {
    a.loft(
      metal,
      carbon,
      [
        [-3.697, 0.057, 0.086, -0.031, 0.54],
        [-2.707, 0.101, 0.122, 0.191, 0.76],
        [-1.666, 0.126, 0.118, 0.414, 0.876],
      ],
      chamfer,
    );
    a.loft(
      paint,
      white,
      [
        [-3.533, 0.063, 0.078, 0.093, 0.611],
        [-2.497, 0.101, 0.094, 0.291, 0.831],
        [-1.696, 0.094, 0.081, 0.485, 0.922],
      ],
      chamfer,
    );
    a.rail(
      [0.128, -0.351, -3.902],
      [0.383, -0.34, -3.919],
      0.045,
      blue,
      lamp,
      6,
    );
    a.rail(
      [0.405, -0.327, -3.895],
      [0.657, -0.291, -3.679],
      0.044,
      blue,
      lamp,
      6,
    );
    a.flare(0.293, -0.344, -3.947, 0.423, blue);
    for (let i = 0; i < 5; i++) {
      const z = -2.914 + 0.189 * i,
        x = 0.978 + 0.034 * i;
      a.rail(
        [x, -0.306, z],
        [x + 0.033, -0.092, z + 0.108],
        0.038,
        i % 2 ? steel : slate,
        metal,
        4,
      );
    }
    // Armored floating spine with stacked heat exchangers and intake cowling.
    a.loft(
      metal,
      black,
      [
        [-1.971, 0.132, 0.124, 0.422, 0.982],
        [-1.206, 0.293, 0.29, 0.492, 1.046],
        [0.39, 0.318, 0.341, 0.603, 1.116],
        [1.793, 0.315, 0.295, 0.548, 1.131],
        [2.779, 0.242, 0.118, 0.471, 0.997],
      ],
      chamfer,
    );
    a.loft(
      shell,
      enamel,
      [
        [-1.929, 0.142, 0.094, 0.459, 0.972],
        [-1.317, 0.242, 0.168, 0.632, 1.02],
        [-0.542, 0.25, 0.146, 0.748, 1.074],
        [0.375, 0.279, 0.162, 0.823, 1.113],
        [0.63, 0.196, 0.134, 0.839, 1.089],
      ],
      chamfer,
    );
    a.loft(
      paint,
      white,
      [
        [-1.272, 0.242, 0.164, 0.65, 1.02],
        [-0.936, 0.253, 0.168, 0.701, 1.049],
      ],
      chamfer,
    );
    airbrake(a, 1.119, 0.934, 0.602, 0.263, 0.117, 8);
    a.loft(
      shell,
      ice,
      [
        [1.59, 0.281, 0.189, 0.643, 1.132],
        [2.009, 0.276, 0.161, 0.612, 1.17],
        [2.679, 0.201, 0.142, 0.521, 1.08],
      ],
      chamfer,
    );
    conduit(
      a,
      [
        [0.727, 0.835, 0.061],
        [0.814, 0.829, 1.145],
        [0.798, 0.673, 2.067],
        [0.747, 0.51, 2.852],
      ],
      0.042,
      copper,
    );
    conduit(
      a,
      [
        [0.595, 0.817, 0.023],
        [0.739, 0.89, 1.123],
        [0.736, 0.713, 2.087],
        [0.675, 0.592, 2.792],
      ],
      0.034,
      steel,
    );
    // Trim thrusters below the centerline.
    drive(a, 0.586, -0.272, 3.375, 0.283, true);
    // Deep mechanical spars connect two isolated power pods.
    a.loft(
      shell,
      slate,
      [
        [0.814, 2.096, 0.388, 0.019, 0.445],
        [1.417, 1.714, 0.365, 0.035, 0.547],
        [1.971, 1.639, 0.453, 0.093, 0.726],
        [2.412, 1.377, 0.443, 0.022, 0.834],
      ],
      chamfer,
      "x",
    );
    for (let z of [-0.576, 0.409, 0.673, 1.84]) {
      a.rail(
        [1.13, 0.381, z - 0.132],
        [2.342, 0.487, z + 0.235],
        0.111,
        black,
        metal,
        8,
      );
      a.rail(
        [1.248, 0.48, z - 0.083],
        [2.162, 0.568, z + 0.165],
        0.059,
        z > 0 ? copper : steel,
        metal,
        6,
      );
    }
    a.rail(
      [1.621, 0.486, 0.145],
      [1.621, 0.486, 1.931],
      0.122,
      slate,
      metal,
      8,
    );
    a.rail(
      [1.621, 0.511, 0.369],
      [1.621, 0.511, 0.876],
      0.14,
      alloyGray,
      metal,
      8,
    );
    a.loft(
      shell,
      carbon,
      [
        [-2.369, 0.298, 0.311, -0.012, 1.94],
        [-1.848, 0.561, 0.521, 0.02, 2.063],
        [-1.061, 0.722, 0.647, 0.046, 2.197],
        [0.715, 0.833, 0.733, 0.072, 2.37],
        [1.829, 0.821, 0.767, 0.096, 2.412],
        [2.372, 0.691, 0.682, 0.106, 2.367],
      ],
      chamfer,
    );
    a.loft(
      shell,
      ice,
      [
        [-2.465, 0.352, 0.136, 0.132, 1.951],
        [-1.948, 0.552, 0.218, 0.323, 2.071],
        [-1.26, 0.621, 0.211, 0.463, 2.185],
        [-0.468, 0.669, 0.226, 0.572, 2.272],
        [0.23, 0.661, 0.19, 0.602, 2.321],
      ],
      chamfer,
    );
    a.loft(
      shell,
      enamel,
      [
        [-2.406, 0.297, 0.071, 0.23, 1.939],
        [-1.856, 0.46, 0.085, 0.485, 2.083],
        [-1.258, 0.571, 0.116, 0.61, 2.211],
        [-0.561, 0.599, 0.118, 0.706, 2.259],
        [-0.217, 0.518, 0.085, 0.736, 2.286],
      ],
      chamfer,
    );
    a.loft(
      paint,
      white,
      [
        [-2.46, 0.126, 0.081, 0.206, 1.93],
        [-1.897, 0.184, 0.076, 0.526, 2.074],
        [-1.254, 0.202, 0.124, 0.628, 2.182],
        [-0.568, 0.231, 0.128, 0.735, 2.261],
        [-0.207, 0.168, 0.11, 0.765, 2.27],
      ],
      chamfer,
    );
    // Exposed service gap behind each cowl.
    for (let i = 0; i < 3; i++) {
      let z = -0.217 + 0.134 * i;
      a.loft(
        metal,
        i === 1 ? copper : slate,
        [
          [z, 0.654, 0.119, 0.697, 2.294],
          [z + 0.062, 0.649, 0.113, 0.708, 2.314],
        ],
        chamfer,
      );
    }
    a.loft(
      paint,
      white,
      [
        [0.22, 0.681, 0.252, 0.626, 2.335],
        [0.539, 0.693, 0.267, 0.666, 2.349],
        [1.46, 0.688, 0.247, 0.698, 2.399],
        [1.826, 0.597, 0.199, 0.701, 2.41],
        [2.444, 0.347, 0.119, 0.637, 2.368],
      ],
      chamfer,
    );
    a.loft(
      shell,
      enamel,
      [
        [0.555, 0.715, 0.253, 0.689, 2.375],
        [1.467, 0.699, 0.255, 0.703, 2.406],
        [1.749, 0.621, 0.249, 0.656, 2.402],
      ],
      chamfer,
    );
    airbrake(a, 2.394, 0.96, 0.735, 0.312, 0.107, 6);
    a.loft(
      shell,
      ice,
      [
        [-2.424, 0.347, 0.111, -0.266, 1.946],
        [-1.71, 0.586, 0.182, -0.397, 2.092],
        [-1.372, 0.631, 0.195, -0.419, 2.18],
      ],
      chamfer,
    );
    a.loft(
      shell,
      slate,
      [
        [-1.24, 0.654, 0.19, -0.458, 2.187],
        [-0.151, 0.739, 0.224, -0.458, 2.316],
        [1.019, 0.791, 0.208, -0.539, 2.397],
        [2.274, 0.621, 0.148, -0.481, 2.38],
      ],
      chamfer,
    );
    // Forward slit with three recessed instrumentation ports.
    a.loft(
      metal,
      black,
      [
        [-2.476, 0.311, 0.146, -0.052, 1.945],
        [-2.202, 0.417, 0.212, -0.018, 1.98],
      ],
      chamfer,
    );
    for (let i = -1; i <= 1; i++) {
      let x = 1.932 + i * 0.184;
      a.rail([x, -0.063, -2.397], [x, -0.063, -2.491], 0.078, steel, metal, 10);
      a.rail(
        [x, -0.063, -2.474],
        [x, -0.063, -2.499],
        0.052,
        i === -1 ? cream : blue,
        lamp,
        10,
      );
    }
    a.flare(1.954, -0.061, -2.506, 0.331, blue);
    conduit(
      a,
      [
        [2.556, 0.009, -1.709],
        [2.961, 0.186, -0.93],
        [3.182, 0.243, 0.224],
        [3.231, 0.225, 1.59],
        [3.036, 0.198, 2.201],
      ],
      0.055,
      copper,
    );
    conduit(
      a,
      [
        [2.582, 0.014, -1.657],
        [3.021, 0.067, -0.898],
        [3.194, 0.091, 0.196],
        [3.216, 0.118, 1.527],
        [3.017, 0.101, 2.147],
      ],
      0.038,
      steel,
    );
    for (let i = 0; i < 7; i++) {
      const z = -0.377 + 0.288 * i,
        x = i < 3 ? 3.155 + 0.033 * i : 3.231;
      a.rail(
        [x, -0.219, z],
        [x + 0.034, 0.314, z + 0.115],
        0.084,
        ironGray,
        metal,
        4,
      );
    }
    // Outboard fairing and stabilizer.
    a.loft(
      shell,
      enamel,
      [
        [-1.372, 0.067, 0.176, -0.006, 2.819],
        [-0.791, 0.13, 0.293, 0.063, 3.059],
        [0.131, 0.138, 0.318, 0.088, 3.245],
        [0.567, 0.107, 0.319, 0.103, 3.32],
      ],
      chamfer,
    );
    a.loft(
      paint,
      white,
      [
        [0.226, 0.141, 0.32, 0.115, 3.271],
        [0.531, 0.142, 0.32, 0.117, 3.32],
      ],
      chamfer,
    );
    a.loft(
      shell,
      slate,
      [
        [0.318, 0.684, 0.199, 2.929, 1.092],
        [0.884, 0.476, 0.152, 3.043, 1.429],
        [1.378, 0.249, 0.071, 3.193, 1.984],
      ],
      blade,
      "y",
    );
    a.loft(
      paint,
      white,
      [
        [1.036, 0.439, 0.124, 3.106, 1.582],
        [1.417, 0.219, 0.066, 3.203, 2.023],
      ],
      blade,
      "y",
    );
    beacon(a, 3.209, 1.426, 2.052, 0.043);
    drive(a, 2.384, 0.129, 2.987, 0.568);
  });
  stamp(
    a,
    2,
    carbon,
    [3.286, 0.112, -0.272],
    [-0.154, 0, -0.647],
    [0, 0.266, 0],
    0.174,
  );
  stamp(
    a,
    3,
    carbon,
    [2.106, 0.565, -1.647],
    [0.689, 0.03, -0.126],
    [-0.055, 0.083, -0.278],
    0.144,
  );
  stamp(
    a,
    4,
    carbon,
    [0.432, 0.271, -2.894],
    [-0.058, -0.1, -0.457],
    [-0.129, 0, 0],
    0.136,
  );
  stamp(
    a,
    5,
    carbon,
    [1.046, 0.836, -0.403],
    [-0.06, -0.082, -0.635],
    [-0.169, 0.018, 0],
    0.114,
  );
  stamp(
    a,
    6,
    carbon,
    [3.138, 1.219, 1.74],
    [0, 0, -0.284],
    [0.082, 0.141, 0.136],
    0.155,
  );
}

function build(index) {
  const a = new Maker();
  [falcon, racer, cruiser][index](a);
  return a.finish();
}

// Airframes and finishes are shared. Dispose only the ship's own Exhaust
// material on retirement. That shader includes all glows in one pass.
export function makeFighter(index = 0, color = "#ff682f", sprite) {
  const i = [0, 1, 2].includes(index) ? index : 0;
  const model = (bodies[i] ??= build(i)).clone();
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : "#ff682f";
  if (!liveries.has(c)) {
    // Keep repeated colors cheap while bounding custom online liveries.
    if (liveries.size >= 64) {
      const oldest = liveries.keys().next().value;
      liveries.get(oldest).dispose();
      liveries.delete(oldest);
    }
    const shade = shared[paint].clone();
    shade.color.set(c);
    liveries.set(c, shade);
  }
  model.getObjectByName("Livery").material = liveries.get(c);
  const flame = model.getObjectByName("Exhaust");
  flame.material = glowMaterial.clone();
  model.userData.airframe = i;
  animateFighter(model, 0, 0.2);
  return model;
}
export function animateFighter(g, time, thrust = 0.3) {
  const flame = g.getObjectByName("Exhaust");
  if (!flame) return;
  const u = flame.material.uniforms;
  u.clock.value = Number.isFinite(time) ? time : 0;
  u.drive.value = Number.isFinite(thrust)
    ? Math.min(1, Math.max(0, thrust))
    : 0.2;
}

// Cinema bodies are optional. Keep the four compressed files in memory but
// retain decoded buffers only while a ship is using them. The original fighter
// and its per-instance exhaust shader stay alive throughout a change of skin.
const hullBytes = new Map(),
  activeHulls = new Map(),
  fittings = new WeakMap();

// Two reusable, tileable finishes for the imported hulls. The paint carries
// service joins, grime and chipped edges. Brightwork uses fine brushed streaks
// instead, so glazing and polished fairings never inherit the panel pattern.
let wornEnamel, brushedAlloy;
function flightFinish(brushed) {
  const size = globalThis.matchMedia?.("(pointer: coarse)").matches
    ? 512
    : 1024;
  const rand = random(brushed ? 813657 : 21961);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = brushed ? "#fafbff" : "#f5f3ef";
  g.fillRect(0, 0, size, size);

  // The repeated row and column align bilinear noise at both wrap seams.
  const source = document.createElement("canvas");
  function patina(n, strength) {
    source.width = source.height = n + 1;
    const context = source.getContext("2d");
    const layer = context.createImageData(n + 1, n + 1);
    const bytes = layer.data;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const p = 4 * (j * (n + 1) + i),
          q = 4 * ((j % n) * (n + 1) + (i % n));
        const f = rand();
        bytes[p] = brushed ? 37 : 62;
        bytes[p + 1] = 48;
        bytes[p + 2] = brushed ? 59 : 37;
        bytes[p + 3] = p === q ? strength * f * f * f : bytes[q + 3];
      }
    context.putImageData(layer, 0, 0);
    g.drawImage(source, 0.5, 0.5, n, n, 0, 0, size, size);
  }
  patina(13, brushed ? 9 : 35);
  patina(49, brushed ? 12 : 42);
  patina(183, brushed ? 13 : 47);
  g.scale(size / 1024, size / 1024);
  if (!brushed) {
    // Gaps catch soot. Each service latch leaves a narrow downstream stain.
    const rows = [0, 178, 313, 538, 762, 921, 1024];
    for (let j = 1; j < rows.length; j++) {
      const y = rows[j - 1],
        h = rows[j] - y;
      let x = 0;
      while (x < 1024) {
        let w = Math.floor(94 + rand() * 177);
        if (1024 - x - w < 90) w = 1024 - x;
        g.fillStyle = rand() < 0.52 ? "#61554912" : "#ffffff10";
        g.fillRect(x, y, w, h);
        g.fillStyle = "#3b363147";
        g.fillRect(x, y, w, 1.3);
        g.fillRect(x, y, 1.2, h);
        g.fillStyle = "#ffffffcd";
        g.fillRect(x + 2, y + 2, w - 3, 0.98);
        g.fillRect(x + 2, y + 2, 0.98, h - 3);
        if (rand() > 0.26) {
          for (let offset of [9, w - 9]) {
            const a = x + offset,
              b = y + 8;
            g.fillStyle = "#373332b0";
            g.fillRect(a - 1, b - 1, 2.1, 2.1);
            const run = 6 + rand() * 44;
            const wash = g.createLinearGradient(a, b, a, b + run);
            wash.addColorStop(0, "#46332061");
            wash.addColorStop(1, "#735a3600");
            g.fillStyle = wash;
            g.fillRect(a - 1.6, b + 1, 3.8, run);
          }
        }
        if (rand() < 0.43) {
          g.strokeStyle = "#494f5a70";
          g.lineWidth = 1.2;
          g.strokeRect(x + 13, y + h - 36, 43, 21);
          g.fillStyle = "#4748488c";
          for (let i = 0; i < 5; i++)
            g.fillRect(x + 17 + 5 * i, y + h - 31, 2, 11);
          g.fillStyle = "#d6954b";
          g.fillRect(x + 45, y + h - 30, 7, 3);
        }
        x += w;
      }
    }
  }
  for (let i = 0; i < (brushed ? 11700 : 6200); i++) {
    const x = rand() * 1024,
      y = rand() * 1024;
    g.fillStyle =
      i % 3 === 0 ? "#ffffffa1" : brushed ? "#3f546015" : "#48342826";
    g.fillRect(
      x,
      y,
      brushed ? 0.44 : 0.51 + rand() * 0.94,
      1 + rand() ** 5 * (brushed ? 52 : 21),
    );
  }
  if (!brushed)
    for (let i = 0; i < 153; i++) {
      const x = rand() * 1024,
        y = rand() * 1024;
      for (let j = 0; j < 12; j++) {
        const a = x + rand() * 17,
          b = y + rand() * 11;
        g.fillStyle = "#1d27353d";
        g.fillRect(a, b, 1.7, 1.5);
        g.fillStyle = "#ffffff88";
        g.fillRect(a, b + 1.6, 1.5, 0.9);
      }
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const surface = document.createElement("canvas");
  surface.width = surface.height = 512;
  const ctx = surface.getContext("2d");
  ctx.drawImage(c, 0, 0, 512, 512);
  const image = ctx.getImageData(0, 0, 512, 512);
  // R is relief, G is microsurface roughness. Wear broadens highlights
  // precisely where the underlying coating has been scored or oxidized.
  for (let i = 0; i < image.data.length; i += 4) {
    const value = image.data[i];
    image.data[i + 1] = Math.min(255, 154 + (255 - value) * 1.31 + rand() * 19);
  }
  ctx.putImageData(image, 0, 0);
  const relief = new T.CanvasTexture(surface);
  for (const tex of [map, relief]) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = size === 512 ? 1 : 4;
  }
  return { map, relief };
}

// Some authoring passes use solid-colour alloys and intentionally omit UVs.
// A continuous oblique projection keeps the fine grain consistent across
// bevels and avoids the dark all-zero texel or divergent per-vertex seams.
function ageSurface(position, normal, uv, color, skin, textured, brushed) {
  let hasUV = false;
  for (let i = 0; i < uv.length; i++)
    if (uv[i] !== 0) {
      hasUV = true;
      break;
    }
  const contrast = brushed
    ? 0.069
    : skin === 4
      ? 0.204
      : skin === 6
        ? 0.081
        : 0.152;
  for (let i = 0, p = 0; i < position.length; i += 3, p += 2) {
    const x = position[i],
      y = position[i + 1],
      z = position[i + 2];
    if (!hasUV) {
      uv[p] = x * 0.209 + y * 0.089 + 0.431;
      uv[p + 1] = z * 0.226 - y * 0.116 + 0.219;
    } else if (textured) {
      uv[p] *= 1.37;
      uv[p + 1] *= 1.37;
    }
    // Cooler patches around the intake, oxide downstream and contact shadow
    // under the shell. Calculated once per vertex at decode, never per frame.
    const lee = Math.max(0, -normal[i + 1] / 32767);
    const tide =
      0.5 +
      0.5 * sin(x * 3.43 + y * 4.28 + sin(z * 3.14)) * cos(z * 2.39 - y * 1.84);
    const exhaust = Math.min(1, Math.max(0, (z - 0.97) * 0.39));
    const wear = contrast * (0.65 * tide + 0.68 * lee + 0.92 * exhaust);
    color[i] = Math.round(color[i] * (1 - wear * (skin === 5 ? 1.21 : 0.88)));
    color[i + 1] = Math.round(color[i + 1] * (1 - wear));
    color[i + 2] = Math.round(
      color[i + 2] * (1 - wear * (skin === 5 ? 0.62 : 1.08)),
    );
  }
}

function decodeHull(raw, skin) {
  const view = new DataView(raw);
  let at = 0;
  function integer() {
    const n = view.getUint32(at, true);
    at += 4;
    return n;
  }
  function scalar() {
    const n = view.getFloat32(at, true);
    at += 4;
    if (!Number.isFinite(n)) throw Error("Invalid hull coordinate");
    return n;
  }
  const count = integer(),
    sockets = integer(),
    anchors = integer();
  if (!count || count > 64 || sockets > 128 || anchors !== 0)
    throw Error("Invalid hull header");

  // APC2 uses centimetres in UE's left-handed +X,+Y,+Z (forward,right,up).
  // Undo the exporter reflection, preserving the original triangle winding.
  // Limit long hulls to the flight envelope of the existing 7.8 m interceptors.
  const unit = [0.0092, 0.0079, 0.01, 0.01][skin - 3];
  const glow = new Maker();
  const driveColor = [0xff367d, 0x54d9ff, 0xff2411, 0x818aff][skin - 3];
  for (let i = 0; i < sockets; i++) {
    const z = -scalar() * unit,
      x = scalar() * unit,
      y = scalar() * unit,
      r = scalar() * unit;
    if (!(r > 0 && r < 4)) throw Error("Invalid engine socket");
    const width = r * (skin === 4 ? 1.65 : skin === 5 ? 1.8 : 1);
    glow.flare(x, y, z + r * 0.1, width * 3.25, driveColor, 1);
    glow.flare(x, y, z + r * 0.16, width * 1.72, driveColor, 4);
    if (skin !== 5) glow.flare(x, y, z + r * 0.06, width * 0.97, driveColor, 2);
  }

  const parts = [];
  for (let p = 0; p < count; p++) {
    const flags = integer(),
      texture = integer(),
      vertices = integer(),
      indices = integer(),
      metalness = scalar(),
      roughness = scalar(),
      emission = scalar();
    if (
      !vertices ||
      vertices > 250000 ||
      !indices ||
      indices > 900000 ||
      indices % 3 ||
      at + vertices * 32 + indices * 4 > raw.byteLength
    )
      throw Error("Invalid hull section");
    const position = new Float32Array(3 * vertices),
      normal = new Int16Array(3 * vertices),
      uv = new Float32Array(2 * vertices),
      color = new Uint8Array(3 * vertices);
    for (let i = 0; i < vertices; i++) {
      const j = 3 * i;
      position[j + 2] = -scalar() * unit;
      position[j] = scalar() * unit;
      position[j + 1] = scalar() * unit;
      normal[j] = view.getInt16(at + 2, true);
      normal[j + 1] = view.getInt16(at + 4, true);
      normal[j + 2] = -view.getInt16(at, true);
      at += 8;
      uv[2 * i] = scalar();
      uv[2 * i + 1] = scalar();
      color[j] = view.getUint8(at);
      color[j + 1] = view.getUint8(at + 1);
      color[j + 2] = view.getUint8(at + 2);
      at += 4;
    }
    const idx =
      vertices <= 65535 ? new Uint16Array(indices) : new Uint32Array(indices);
    for (let j = 0; j < indices; j++) {
      const k = integer();
      if (k >= vertices) throw Error("Invalid hull triangle");
      idx[j] = k;
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.setAttribute("position", new T.BufferAttribute(position, 3));
    geo.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
    geo.setAttribute("color", new T.BufferAttribute(color, 3, true));
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    let mat,
      name = "Hull";
    if (emission >= 1) {
      name = "Lights";
      mat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      mat.color.multiplyScalar(Math.min(emission, 2.1));
    } else if (roughness < 0.14 && color[0] < 35 && color[1] < 40) {
      name = "Canopy";
      mat = shared[glass];
    } else {
      const brushed = metalness > 0.59 || roughness < 0.18;
      const exposed = texture === 1002 || metalness > 0.3 || skin === 6;
      const finish = !exposed
        ? null
        : brushed
          ? (brushedAlloy ??= flightFinish(true))
          : (wornEnamel ??= flightFinish(false));
      if (finish)
        ageSurface(
          position,
          normal,
          uv,
          color,
          skin,
          texture === 1002,
          brushed,
        );
      mat = new T.MeshStandardMaterial({
        vertexColors: true,
        metalness,
        roughness: finish ? Math.min(0.95, roughness * 1.32) : roughness,
        map: finish?.map ?? null,
        bumpMap: finish?.relief ?? null,
        roughnessMap: finish?.relief ?? null,
        bumpScale: brushed ? 0.0021 : 0.0057,
      });
      if (flags & 1) name = "Livery";
    }
    const part = new T.Mesh(geo, mat);
    part.name = name;
    parts.push(part);
  }
  if (at !== raw.byteLength) throw Error("Unexpected data after hull");
  const exhaust = glow.finish().getObjectByName("Exhaust").geometry;
  return { parts, exhaust };
}

async function fetchHull(entry) {
  const {
    skin,
    controller: { signal },
  } = entry;
  let bytes = hullBytes.get(skin);
  if (!bytes) {
    const filename = "hull-" + (skin + 37) + ".bin";
    const response = await fetch(
      globalThis.AP_ASSETS?.[filename] || "assets/" + filename,
      { signal },
    );
    if (!response.ok) throw Error("Could not load " + filename);
    bytes = await response.blob();
  }
  const stream = bytes
    .stream()
    .pipeThrough(new DecompressionStream("deflate"), { signal });
  const raw = await new Response(stream).arrayBuffer();
  if (signal.aborted) return;
  entry.model = decodeHull(raw, skin);
  hullBytes.set(skin, bytes);
}

function retainHull(skin) {
  let entry = activeHulls.get(skin);
  if (!entry) {
    entry = { skin, controller: new AbortController(), refs: 0 };
    activeHulls.set(skin, entry);
    entry.ready = fetchHull(entry);
  }
  entry.refs++;
  return entry;
}

function releaseHull(entry) {
  if (!entry || --entry.refs > 0) return;
  activeHulls.delete(entry.skin);
  if (!entry.model) {
    entry.controller.abort();
    return;
  }
  entry.model.exhaust.dispose();
  for (const part of entry.model.parts) {
    part.geometry.dispose();
    if (part.material !== shared[glass]) part.material.dispose();
  }
}

function cancelFit(state) {
  if (!state.pending) return;
  releaseHull(state.pending.entry);
  state.pending = null;
}

function removeFit(ship, state) {
  for (const part of state.parts) {
    ship.remove(part);
    if (part.name === "Livery") part.material.dispose();
  }
  state.parts = [];
  state.jet.geometry = state.originalJet;
  releaseHull(state.entry);
  state.entry = null;
}

function recolor(parts, color) {
  for (const part of parts)
    if (part.name === "Livery") part.material.color.set(color);
}

// Returns true after an atomic swap. A failed, superseded or retired request
// leaves the current model intact and resolves false. Repeated calls coalesce.
export function dress(ship, skin, color) {
  const jet = ship?.getObjectByName("Exhaust");
  if (!jet?.geometry.attributes.engine || ship.userData.ride)
    return Promise.resolve(false);
  let state = fittings.get(ship);
  const external = Number.isInteger(skin) && skin >= 3 && skin <= 6;
  if (!state && !external) return Promise.resolve(true);
  if (!state) {
    const original = ship.children.filter(
      (o) =>
        o.isMesh &&
        o !== jet &&
        ["Hull", "Livery", "Hardware", "Lights", "Canopy", "Stencils"].includes(
          o.name,
        ),
    );
    state = {
      jet,
      original,
      originalJet: jet.geometry,
      parts: [],
      entry: null,
      pending: null,
      retired: false,
    };
    fittings.set(ship, state);
    const retire = () => {
      jet.material.removeEventListener("dispose", retire);
      state.retired = true;
      cancelFit(state);
      removeFit(ship, state);
    };
    jet.material.addEventListener("dispose", retire);
  }
  if (state.retired) return Promise.resolve(false);
  if (!external) {
    cancelFit(state);
    if (state.entry) {
      removeFit(ship, state);
      ship.add(...state.original);
      delete ship.userData.skin;
    }
    return Promise.resolve(true);
  }
  const ink = /^#[0-9a-f]{6}$/i.test(color) ? color : "#ff682f";
  if (state.pending?.entry.skin === skin) {
    state.pending.ink = ink;
    return state.pending.ready;
  }
  cancelFit(state);
  if (state.entry?.skin === skin) {
    recolor(state.parts, ink);
    return Promise.resolve(true);
  }
  const entry = retainHull(skin);
  const request = { entry, ink };
  state.pending = request;
  request.ready = entry.ready
    .then(() => {
      if (state.pending !== request) return false;
      const { parts, exhaust } = entry.model;
      const next = parts.map((part) => {
        const instance = part.clone();
        if (instance.name === "Livery")
          instance.material = part.material.clone();
        return instance;
      });
      recolor(next, request.ink);
      if (state.entry) removeFit(ship, state);
      else for (const child of state.original) ship.remove(child);
      jet.geometry = exhaust;
      ship.add(...next);
      state.entry = entry;
      state.parts = next;
      state.pending = null;
      ship.userData.skin = skin;
      return true;
    })
    .catch((error) => {
      if (state.pending === request) {
        cancelFit(state);
        console.warn("Keeping current airframe.", error);
      }
      return false;
    });
  return request.ready;
}
