import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeFighter, animateFighter } from "./hangar.js";

const { PI, sin, cos, abs } = Math,
  TAU = 2 * PI;
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (n) => Math.max(0, Math.min(1, n));
const axisY = v(0, 1, 0),
  axisZ = v(0, 0, 1);
const white = 0xffffff,
  pearl = 0xf2eee6,
  slate = 0x465263,
  black = 0x11151d,
  dark = 0x242c38,
  grey = 0x8e99a7,
  alloy = 0xb3b4ba,
  bronze = 0xba8452,
  cyan = 0x74edff,
  amber = 0xff994c,
  red = 0xff3821;
const S = 0,
  P = 1,
  M = 2,
  L = 3,
  V = 4;
const prototypes = new Map();
let paintLibrary;
function enamel() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  let r = 0x6da63;
  const rand = () =>
    (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  g.fillStyle = "#8b9097";
  g.fillRect(0, 0, 1024, 1024);
  function plate(x, y, w, h) {
    if (w * h > 56600 || (w * h > 21400 && rand() > 0.42)) {
      if (w > h) {
        let cut = Math.floor(w * (0.36 + rand() * 0.28));
        plate(x, y, cut, h);
        plate(x + cut, y, w - cut, h);
      } else {
        let cut = Math.floor(h * (0.36 + rand() * 0.28));
        plate(x, y, w, cut);
        plate(x, y + cut, w, h - cut);
      }
      return;
    }
    const grey = (227 + rand() * 26) | 0,
      k = rand() > 0.5 ? 6 : 14;
    g.fillStyle = "rgb(" + grey + "," + grey + "," + (grey + 2) + ")";
    g.beginPath();
    g.moveTo(x + 2, y + k);
    g.lineTo(x + k, y + 1);
    g.lineTo(x + w - 1, y + 1);
    g.lineTo(x + w - 1, y + h - k);
    g.lineTo(x + w - k, y + h - 1);
    g.lineTo(x + 2, y + h - 1);
    g.closePath();
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = "#f5f6fb";
    g.stroke();
    if (rand() > 0.36) {
      g.fillStyle = "#303b4a9e";
      for (let xx of [10, w - 10])
        for (let yy of [10, h - 10]) {
          g.beginPath();
          g.arc(x + xx, y + yy, 1.77, 0, TAU);
          g.fill();
        }
    }
    if (rand() > 0.56) {
      g.fillStyle = "#29374898";
      for (let i = 0; i < 5; i++)
        g.fillRect(x + 23 + i * 3.2, y + h - 16, 1.8, 9);
      g.fillRect(x + 43, y + h - 16, 21, 2.4);
      g.fillRect(x + 43, y + h - 12, 16, 1.8);
    }
    if (rand() > 0.89) {
      g.fillStyle = "#38435764";
      g.fillRect(x + w * 0.38, y + 12, w * 0.24, 11);
      g.fillStyle = "#19212d";
      g.fillRect(x + w * 0.4, y + 14, w * 0.2, 5);
    }
  }
  for (let x = 0; x < 2; x++)
    for (let y = 0; y < 2; y++) plate(512 * x, 512 * y, 512, 512);
  g.fillStyle = "#17233518";
  for (let i = 0; i < 6000; i++)
    g.fillRect(
      rand() * 1024,
      rand() * 1024,
      rand() * 2,
      0.8 + rand() ** 7 * 19,
    );
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function materials() {
  if (paintLibrary) return paintLibrary;
  const map = enamel();
  const common = { vertexColors: true, map, bumpMap: map, bumpScale: 0.00125 };
  paintLibrary = [
    new T.MeshStandardMaterial({ ...common, metalness: 0.35, roughness: 0.43 }),
    new T.MeshStandardMaterial({
      ...common,
      metalness: 0.23,
      roughness: 0.348,
    }),
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.64,
      roughness: 0.313,
    }),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    new T.ShaderMaterial({
      vertexShader: `
    varying vec3 N,E;
    void main(){
     vec4 eye=modelViewMatrix*vec4(position,1.);
     E=-eye.xyz;N=normalMatrix*normal;
     gl_Position=projectionMatrix*eye;
    }
   `,
      fragmentShader: `
    varying vec3 N,E;
    void main(){
     vec3 n=normalize(N),e=normalize(E);
     float edge=pow(1.-clamp(dot(n,e),0.,1.),3.);
     vec3 r=reflect(-e,n);
     float glint=pow(max(0.,dot(r,normalize(vec3(-.72,.92,.16)))),19.);
     vec3 glass=mix(vec3(.002,.006,.016),vec3(.023,.16,.29),smoothstep(.0,.84,r.y));
     glass+=vec3(.24,.62,.97)*(.22*exp(-abs(r.y-.415+.061*r.x)*42.)+.37*edge);
     glass+=vec3(1.,.928,.74)*(glint*.926+.38*pow(max(0.,dot(r,normalize(vec3(.95,.3,-.24)))),15.));
     gl_FragColor=vec4(glass,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }
   `,
    }),
  ];
  return paintLibrary;
}

// A static part is one indexed buffer per finish. All instances of a chassis
// share vertices, including individually posed limbs of the walking pilot.
class Forge {
  constructor() {
    this.bins = Array.from({ length: 10 }, () => ({
      p: [],
      n: [],
      uv: [],
      rgb: [],
      i: [],
    }));
    this.effects = [];
  }
  add(geo, kind, color, position = [0, 0, 0], rotation = null, scale = null) {
    if (scale) geo.scale(...scale);
    if (rotation)
      geo.applyQuaternion(
        rotation.isQuaternion
          ? rotation
          : new T.Quaternion().setFromEuler(new T.Euler(...rotation)),
      );
    geo.translate(...position);
    const a = geo.attributes,
      b = this.bins[kind],
      o = b.p.length / 3,
      ink = new T.Color(color);
    const dx = (o * 0.071) % 1,
      dy = (o * 0.037) % 1;
    for (let i = 0; i < a.position.count; i++) {
      const ny = a.normal.getY(i),
        f = kind === L ? 1 : 0.84 + ny * 0.16;
      b.p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
      b.n.push(a.normal.getX(i), ny, a.normal.getZ(i));
      b.uv.push((a.uv?.getX(i) || 0) + dx, (a.uv?.getY(i) || 0) + dy);
      b.rgb.push(ink.r * f, ink.g * f, ink.b * f);
    }
    if (geo.index) for (let i of geo.index.array) b.i.push(i + o);
    else for (let j = 0; j < a.position.count; j++) b.i.push(j + o);
    geo.dispose();
  }
  oval(center, size, c, k = S, tilt = null, n = 16) {
    const sphere = new T.SphereGeometry(
      1,
      n,
      Math.max(6, Math.round(n * 0.55)),
    );
    sphere.attributes.uv.array.forEach(
      (v, i, arr) =>
        (arr[i] =
          v * (i % 2 ? size[1] * 0.83 : Math.max(size[0], size[2]) * 2.056)),
    );
    this.add(sphere, k, c, center, tilt, size);
  }
  block(center, size, c, k = S, tilt = null, r = 0.0) {
    const geo = r
      ? new RoundedBoxGeometry(...size, 1, r)
      : new T.BoxGeometry(...size);
    const scale = Math.max(...size) * 0.375;
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
    this.add(geo, k, c, center, tilt);
  }
  rod(a, b, r, c, k = M, r2 = r, n = 10) {
    const start = v(...a),
      end = v(...b),
      dir = end.clone().sub(start),
      len = dir.length();
    const rot = new T.Quaternion().setFromUnitVectors(axisY, dir.normalize());
    const geo = new T.CylinderGeometry(r2, r, len, n);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * 1.44 * (r + r2), uv.getY(i) * len * 0.42);
    this.add(geo, k, c, start.lerp(end, 0.5).toArray(), rot);
  }
  ring(center, radius, width, c, k = M, normal = [0, 0, 1], n = 24) {
    this.add(
      new T.TorusGeometry(radius, width, 6, n),
      k,
      c,
      center,
      new T.Quaternion().setFromUnitVectors(axisZ, v(...normal).normalize()),
    );
  }
  cable(points, r, c, k = M, steps = 9) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => v(...p))),
        steps,
        r,
        6,
        false,
      ),
      k,
      c,
    );
  }
  // Profiles are [x, y, z, half width, half height]. A superellipse gives
  // radiused edges on armor, or a continuous round section on a pressure hull.
  shape(points, color, kind = S, power = 0.66, n = 16, axis = "z") {
    const p = [],
      uv = [],
      tri = [];
    const powerOf = (t) => Math.sign(t) * Math.pow(Math.abs(t), power);
    let length = 0;
    const width = points.reduce((w, s) => Math.max(w, s[3] + s[4]), 0);
    for (let i = 0; i < points.length; i++) {
      const [x, y, z, rx, ry] = points[i];
      if (i) {
        const old = points[i - 1];
        length += Math.hypot(x - old[0], y - old[1], z - old[2]);
      }
      for (let j = 0; j <= n; j++) {
        const a = (TAU * (j % n)) / n,
          u = powerOf(cos(a)) * rx,
          t = powerOf(sin(a)) * ry;
        if (axis === "x") p.push(x, y + t, z - u);
        else if (axis === "y") p.push(x + t, y, z + u);
        else p.push(x + u, y + t, z);
        uv.push(((width * j) / n) * 1.065, length * 0.368);
        if (i && j) {
          const idx = i * (n + 1) + j;
          tri.push(idx - n - 2, idx - n - 1, idx, idx - n - 2, idx, idx - 1);
        }
      }
    }
    for (const end of [0, points.length - 1]) {
      const offset = p.length / 3,
        base = end * (n + 1);
      const [x, y, z] = points[end];
      p.push(x, y, z);
      uv.push(0.5, 0.5);
      for (let j = 0; j < n; j++) {
        p.push(...p.slice((base + j) * 3, (base + j) * 3 + 3));
        uv.push(
          0.5 + 0.13 * cos((j * TAU) / n),
          0.5 + 0.13 * sin((j * TAU) / n),
        );
        const a = offset + 1 + j,
          b = offset + 1 + ((j + 1) % n);
        if (!end) tri.push(offset, b, a);
        else tri.push(offset, a, b);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    for (let i = 0; i < points.length; i++) {
      const base = i * (n + 1),
        attr = geo.attributes.normal;
      const a = v()
        .fromBufferAttribute(attr, base)
        .add(v().fromBufferAttribute(attr, base + n))
        .normalize();
      attr.setXYZ(base, a.x, a.y, a.z);
      attr.setXYZ(base + n, a.x, a.y, a.z);
    }
    this.add(geo, kind, color);
  }
  plume(x, y, z, r, kind = 1, c = cyan) {
    this.effects.push([x, y, z, r, kind, c]);
  }
  finish(name) {
    const g = new T.Group();
    g.name = name;
    this.bins.forEach((b, j) => {
      if (!b.i.length) return;
      const geo = new T.BufferGeometry();
      for (let [key, data, size] of [
        ["position", b.p, 3],
        ["normal", b.n, 3],
        ["uv", b.uv, 2],
        ["color", b.rgb, 3],
      ]) {
        geo.setAttribute(key, new T.Float32BufferAttribute(data, size));
      }
      geo.setIndex(b.i);
      geo.computeBoundingSphere();
      const m = new T.Mesh(geo, materials()[j]);
      m.name = [
        "Armor",
        "Livery",
        "Hardware",
        "Lights",
        "Visor",
        "Canvas",
        "Leather",
        "Dust shield",
        "Desert shell",
        "Stripe",
      ][j];
      g.add(m);
    });
    if (this.effects.length) g.add(exhaust(this.effects));
    return g;
  }
}
// Fixed emitters, thrust cones and bubbles share one transparent pass.
function exhaust(effects) {
  const p = [],
    uv = [],
    data = [],
    rgb = [],
    idx = [];
  for (let [x, y, z, r, kind, c] of effects) {
    let count = kind === 3 ? 15 : 1;
    let ink = new T.Color(c);
    for (let j = 0; j < count; j++) {
      const o = p.length / 3,
        phase = (j * 0.618033 + 0.173 * x + 0.551) % 1;
      for (let [u, t] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        p.push(x, y, z);
        uv.push(u, t);
        data.push(r, kind, phase);
        rgb.push(ink.r, ink.g, ink.b);
      }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const geo = new T.BufferGeometry();
  for (let [key, values] of [
    ["position", p],
    ["uv", uv],
    ["meta", data],
    ["ink", rgb],
  ])
    geo.setAttribute(
      key,
      new T.Float32BufferAttribute(values, key === "uv" ? 2 : 3),
    );
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 3.6;
  const mat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, drive: { value: 0 } },
    vertexShader: `
    uniform float clock,drive;
    attribute vec3 meta,ink;
    varying vec3 pigment;
    varying vec2 tc;
    varying float alpha,mode;
    void main(){
      tc=uv;mode=meta.y;alpha=1.;pigment=ink;
      float width=meta.x;
      float seed=meta.z;
      float scale=length(modelViewMatrix[0].xyz);
      float thrust=drive*(.953+.047*sin(clock*34.+position.x*9.));
      vec4 p=modelViewMatrix*vec4(position,1.);
      if(mode>2.5){
        float age=fract(seed+clock*(.53+.112*sin(seed*22.)));
        float arc=19.*seed+age*2.35;
        vec3 drift=vec3(cos(arc)*(.44+.9*age),sin(arc)*.616+age*age*2.17,age*(1.9+5.23*thrust));
        p=modelViewMatrix*vec4(position+drift*width,1.);
        p.xy+=uv*width*scale*(.024+.076*fract(seed*7.))*(.594+.55*age);
        alpha=(1.-age)*(.185+thrust*.39);
      }else if(mode>1.5){
        float t=uv.y*.5+.5;
        vec3 axis=modelViewMatrix[2].xyz;
        vec2 crossAxis=length(axis.xy)<.0001?vec2(1.,0.):normalize(vec2(-axis.y,axis.x));
        p.xyz+=axis*t*width*(.43+5.1*thrust);
        p.xy+=uv.x*(1.-t*.98)*width*scale*crossAxis;
        alpha=(.21+.77*thrust)*(1.-t);
      }else{
        p.xy+=uv*scale*width*(1.+thrust*.16);
        if(mode>.5)alpha=smoothstep(-.156,.472,modelViewMatrix[2].z/scale)*(.57+.36*thrust);
      }
      gl_Position=projectionMatrix*p;
    }
  `,
    fragmentShader: `
   varying vec3 pigment;
   varying vec2 tc;
   varying float alpha,mode;
   uniform float clock;
   void main(){
    float d=length(tc);
    float lit=exp(-d*4.77);
    if(mode>2.5)lit=exp(-abs(d-.73)*11.)+.147*(1.-smoothstep(.0,.84,d));
    else if(mode>1.5)lit=pow(max(0.,1.-abs(tc.x)),1.6)*(.74+.26*sin(clock*28.-tc.y*14.));
    else if(mode>.5)lit+=exp(-abs(tc.y)*33.-abs(tc.x)*3.2)*.416;
    gl_FragColor=vec4(pigment,alpha*lit);
    #include <colorspace_fragment>
   }
  `,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = "Exhaust";
  mesh.renderOrder = 2;
  return mesh;
}
function jet(a, x, y, z, r, sub = false) {
  const tube = (from, to, rad, r2, color, kind = M) =>
    a.rod(
      [x, y, z + r * from],
      [x, y, z + r * to],
      rad * r,
      color,
      kind,
      r * r2,
      20,
    );
  tube(-3.87, -1.7, 0.894, 1.386, dark);
  tube(-1.9, -1.71, 1.418, 1.42, alloy);
  tube(-1.694, -1.317, 1.331, 1.257, bronze);
  tube(-1.38, -1.103, 1.358, 1.331, slate);
  tube(-1.217, -0.364, 1.15, 1.06, black);
  tube(-0.336, -0.122, 0.965, 1.121, alloy);
  tube(-0.148, -0.079, 1.136, 1.114, dark);
  tube(-0.075, -0.063, 0.98, 0.98, 0x0d293e, L);
  a.ring([x, y, z - 0.048 * r], r * 0.893, r * 0.052, sub ? cyan : 0x438fff, L);
  a.ring([x, y, z - 0.029 * r], r * 1.075, r * 0.052, slate);
  for (let i = 0; i < 16; i++) {
    const t = (i * TAU) / 16,
      ct = cos(t),
      st = sin(t);
    a.rod(
      [x + ct * r * 1.221, y + st * r * 1.221, z - r * 1.128],
      [x + ct * r * 1.184, y + st * r * 1.184, z - r * 0.169],
      r * 0.131,
      i % 2 ? ironBlue : slate,
      M,
      r * 0.087,
      5,
    );
    if (sub && i % 2 === 0) {
      a.rod(
        [x + ct * r * 0.189, y + st * r * 0.189, z - r * 0.044],
        [
          x + cos(t + 0.33) * r * 0.76,
          y + sin(t + 0.33) * r * 0.76,
          z - 0.033 * r,
        ],
        r * 0.086,
        ironBlue,
        M,
        r * 0.127,
        4,
      );
    }
  }
  if (sub) {
    tube(-0.113, 0.036, 0.253, 0.168, grey);
    a.ring([x, y, z], r * 0.25, r * 0.068, cyan, L);
    a.plume(x, y, z + 0.082 * r, r * 1.716, 1, 0x39e8ff);
    a.plume(x, y, z + 0.1 * r, r, 3, 0x85eaff);
  } else {
    tube(-0.065, -0.032, 0.761, 0.743, 0x2d98fe, L);
    tube(-0.051, -0.017, 0.531, 0.523, 0xc0feff, L);
    a.plume(x, y, z + 0.04 * r, 3.7 * r, 1, 0x249dff);
    a.plume(x, y, z + 0.026 * r, r, 2, 0x51c4ff);
  }
}
const ironBlue = 0x8b9caf;
const pointAlong = (a, b, t) => a.map((x, i) => x + t * (b[i] - x));
const piece = (a, p, q, r, r2, c, k, lo, hi, n = 10) =>
  a.rod(pointAlong(p, q, lo), pointAlong(p, q, hi), r, c, k, r2, n);
function pilotChest(a, seated) {
  // The torso is built around the pelvis at (0,0,0). Position the armor
  // relative to the spine so the same suit fits both walking and seated poses.
  const angle = seated ? -0.604 : -0.046;
  const at = (x, y, z) => [
    x,
    y * cos(angle) - z * sin(angle),
    y * sin(angle) + z * cos(angle),
  ];
  const inside = seated ? 0x303743 : dark;
  a.oval([0, 0.021, 0], [0.184, 0.116, 0.135], black);
  a.rod(at(0, 0.019, 0), at(0, 0.31, 0), 0.134, dark, S, 0.174, 14);
  a.oval(at(0, 0.393, 0), [0.222, 0.247, 0.143], inside, S, [angle, 0, 0]);
  a.oval(at(0, 0.398, -0.071), [0.211, 0.181, 0.109], pearl, S, [
    angle + 0.064,
    0,
    0,
  ]);
  a.rod(at(0, 0.485, 0), at(0, 0.644, 0), 0.109, black, M, 0.098, 14);
  a.rod(at(0, 0.554, 0), at(0, 0.592, 0), 0.129, grey, M, 0.12, 16);
  for (let i = 0; i < 4; i++) {
    const y = 0.097 + i * 0.048;
    a.block(
      at(0, y, -0.132),
      [0.227, 0.036, 0.048],
      slate,
      S,
      [angle, 0, 0],
      0.011,
    );
  }
  a.rod(at(0, 0.025, 0), at(0, 0.09, 0), 0.17, black, M, 0.168, 14);
  a.block(
    at(0, 0.059, -0.174),
    [0.104, 0.056, 0.028],
    ironBlue,
    M,
    [angle, 0, 0],
    0.009,
  );
  // Back-mounted oxygen supply and recessed light spine.
  a.block(
    at(0, 0.332, 0.147),
    [0.285, 0.363, 0.138],
    dark,
    S,
    [angle, 0, 0],
    0.042,
  );
  a.block(
    at(0, 0.347, 0.188),
    [0.232, 0.312, 0.106],
    pearl,
    S,
    [angle, 0, 0],
    0.03,
  );
  a.block(
    at(0, 0.371, 0.244),
    [0.081, 0.219, 0.021],
    white,
    P,
    [angle, 0, 0],
    0.01,
  );
  a.block(at(0, 0.373, 0.259), [0.028, 0.168, 0.008], black, M, [angle, 0, 0]);
  for (let i = 0; i < 4; i++)
    a.block(at(0, 0.342 + i * 0.032, 0.266), [0.014, 0.021, 0.005], cyan, L, [
      angle,
      0,
      0,
    ]);
  for (let side of [-1, 1]) {
    const x = 0.148 * side;
    a.rod(at(x, 0.19, 0.123), at(x, 0.487, 0.128), 0.041, slate, M, 0.043, 9);
    a.rod(at(x, 0.313, 0.123), at(x, 0.455, 0.126), 0.043, grey, M, 0.044, 9);
    a.cable(
      [
        at(x, 0.43, 0.134),
        at(0.191 * side, 0.512, 0.083),
        at(0.116 * side, 0.539, -0.084),
        at(0.092 * side, 0.264, -0.13),
      ],
      0.024,
      black,
      M,
    );
    a.block(
      at(0.122 * side, 0.423, -0.152),
      [0.101, 0.154, 0.043],
      white,
      P,
      [angle, 0.197 * side, side * 0.11],
      0.014,
    );
    a.block(
      at(0.151 * side, 0.061, -0.062),
      [0.08, 0.094, 0.069],
      slate,
      S,
      [angle, 0, 0],
      0.01,
    );
  }
  a.block(at(0, 0.391, -0.181), [0.062, 0.018, 0.008], cyan, L, [angle, 0, 0]);
  const head = at(0, 0.73, -0.054);
  helmet(a, head);
  return at;
}
function helmet(a, head) {
  const p = (x, y, z) => [head[0] + x, head[1] + y, head[2] + z];
  a.oval(head, [0.167, 0.174, 0.181], pearl, S, [-0.134, 0, 0], 22);
  a.oval(
    p(0, 0.012, 0.008),
    [0.059, 0.174, 0.182],
    white,
    P,
    [-0.134, 0, 0],
    18,
  );
  // Sealed visor wraps around the helmet's temples.
  a.oval(
    p(0, -0.006, -0.078),
    [0.178, 0.121, 0.156],
    black,
    M,
    [0.028, 0, 0],
    20,
  );
  a.oval(
    p(0, 0.001, -0.097),
    [0.174, 0.104, 0.153],
    white,
    V,
    [0.05, 0, 0],
    24,
  );
  a.oval(p(0, -0.108, -0.079), [0.127, 0.066, 0.141], pearl, S, [0.13, 0, 0]);
  a.block(
    p(0, -0.118, -0.208),
    [0.107, 0.046, 0.039],
    slate,
    S,
    [0.144, 0, 0],
    0.009,
  );
  for (let i = -1; i <= 1; i++)
    a.block(p(i * 0.024, -0.114, -0.228), [0.011, 0.023, 0.005], black, M);
  for (let sign of [-1, 1]) {
    const x = 0.166 * sign;
    a.rod(
      p(0.137 * sign, -0.024, 0.013),
      p(x, -0.024, 0.013),
      0.075,
      dark,
      M,
      0.071,
      12,
    );
    a.rod(
      p(x, -0.024, 0.013),
      p(0.181 * sign, -0.024, 0.013),
      0.05,
      grey,
      M,
      0.046,
      14,
    );
    a.rod(
      p(0.18 * sign, -0.024, 0.013),
      p(0.183 * sign, -0.024, 0.013),
      0.033,
      white,
      P,
      0.032,
      12,
    );
    a.cable(
      [
        p(0.155 * sign, 0.072, -0.011),
        p(0.109 * sign, 0.113, -0.097),
        p(0.038 * sign, 0.114, -0.149),
      ],
      0.008,
      slate,
      M,
      6,
    );
  }
  a.block(
    p(0, -0.039, 0.174),
    [0.154, 0.039, 0.022],
    black,
    M,
    [-0.3, 0, 0],
    0.008,
  );
  a.block(p(0, -0.039, 0.188), [0.106, 0.013, 0.008], cyan, L, [-0.3, 0, 0]);
}
function upperArm(a, s, p, q) {
  a.rod(p, q, 0.086, black, S, 0.067, 11);
  a.oval(p, [0.105, 0.107, 0.116], pearl, S, [0, 0, s * 0.14], 13);
  piece(a, p, q, 0.099, 0.085, pearl, S, 0.117, 0.448);
  piece(a, p, q, 0.098, 0.096, white, P, 0.203, 0.318);
  piece(a, p, q, 0.081, 0.078, slate, M, 0.457, 0.582);
  a.oval(q, [0.081, 0.078, 0.082], dark, S, null, 11);
  a.oval(
    [q[0] + s * 0.041, q[1], q[2] + 0.024],
    [0.054, 0.068, 0.071],
    slate,
    M,
    null,
    10,
  );
}
function gauntlet(a, p, q) {
  a.rod(p, q, 0.074, black, S, 0.049, 11);
  piece(a, p, q, 0.087, 0.063, pearl, S, 0.173, 0.764, 12);
  piece(a, p, q, 0.081, 0.072, white, P, 0.38, 0.55, 12);
  piece(a, p, q, 0.062, 0.063, ironBlue, M, 0.764, 0.844);
  a.oval(q, [0.059, 0.068, 0.065], black, S, null, 12);
}
function thigh(a, s, p, q) {
  a.rod(p, q, 0.105, dark, S, 0.078, 12);
  piece(a, p, q, 0.108, 0.096, slate, S, 0.189, 0.624, 12);
  piece(a, p, q, 0.111, 0.106, white, P, 0.246, 0.352, 12);
  a.oval(q, [0.093, 0.096, 0.095], black, M, null, 11);
  a.oval(
    [q[0] + s * 0.012, q[1], q[2] - 0.048],
    [0.084, 0.108, 0.069],
    pearl,
    S,
    null,
    11,
  );
}
function boot(a, p, q) {
  a.rod(p, q, 0.082, black, S, 0.065, 11);
  piece(a, p, q, 0.091, 0.073, pearl, S, 0.193, 0.736, 12);
  piece(a, p, q, 0.087, 0.081, white, P, 0.31, 0.471, 12);
  piece(a, p, q, 0.074, 0.073, slate, M, 0.761, 0.884);
  a.oval(q, [0.077, 0.071, 0.082], black, S, null, 10);
  a.block(
    [q[0], q[1] - 0.018, q[2] - 0.058],
    [0.141, 0.088, 0.24],
    dark,
    S,
    null,
    0.033,
  );
  a.block(
    [q[0], q[1] - 0.068, q[2] - 0.061],
    [0.143, 0.029, 0.251],
    black,
    M,
    null,
    0.011,
  );
  a.block(
    [q[0], q[1] - 0.021, q[2] - 0.143],
    [0.146, 0.053, 0.077],
    slate,
    S,
    null,
    0.018,
  );
}
// Cut leather, canvas and a rubbed bronze shell replace the rescue suit on
// the open speeder. Keep the pressure suit for a walker outside the canyon.
const cloth = 5,
  hide = 6,
  shield = 7,
  sand = 8,
  patrol = 9;
const canvas = 0x9b8161,
  leather = 0x563328,
  linen = 0xd2b183,
  gunmetal = 0x3c3934,
  tan = 0xb9905e,
  brass = 0xb57632,
  soot = 0x292321,
  oxblood = 0xae3922;
function fieldKit() {
  if (materials()[cloth]) return;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  let seed = 410912;
  const roll = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const img = ctx.createImageData(512, 512);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const i = 4 * (y * 512 + x);
      const weave = ((x >> 1) + (y >> 1)) & 1 ? (x & 1) * 34 : (y & 1) * 34;
      const f = 197 + weave + roll() * 21 - (x % 51 === 0 ? 36 : 0);
      img.data[i] = f;
      img.data[i + 1] = f - 1;
      img.data[i + 2] = f - 4;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const weave = new T.CanvasTexture(c);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.colorSpace = T.SRGBColorSpace;
  materials()[cloth] = new T.MeshStandardMaterial({
    vertexColors: true,
    map: weave,
    bumpMap: weave,
    bumpScale: 0.0018,
    roughness: 0.913,
    metalness: 0.012,
  });
  materials()[hide] = new T.MeshStandardMaterial({
    vertexColors: true,
    map: weave,
    bumpMap: weave,
    bumpScale: 0.00124,
    roughness: 0.537,
    metalness: 0.078,
  });
  materials()[shield] = new T.ShaderMaterial({
    vertexShader: `
    #include <morphtarget_pars_vertex>
    varying vec3 normalView, eye;
    void main(){
      vec3 transformed=position;
      vec3 objectNormal=normal;
      #include <morphnormal_vertex>
      #include <morphtarget_vertex>
      vec4 p=modelViewMatrix*vec4(transformed,1.);
      normalView=normalMatrix*objectNormal;
      eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `
    varying vec3 normalView,eye;
    void main(){
      vec3 n=normalize(normalView),v=normalize(eye),r=reflect(-v,n);
      float rim=pow(clamp(1.-dot(n,v),0.,1.),2.);
      float horizon=.18+.115*r.x-.032*sin(r.x*18.);
      vec3 amber=mix(vec3(.021,.005,.002),vec3(.195,.058,.013),smoothstep(-.4,.15,r.y));
      vec3 sky=mix(vec3(.736,.395,.126),vec3(.071,.164,.205),smoothstep(.15,.83,r.y));
      vec3 col=mix(amber,sky,smoothstep(horizon-.025,horizon+.027,r.y));
      col+=vec3(.644,.402,.132)*exp(-abs(r.y-horizon-.047)*36.);
      col+=vec3(1.,.876,.719)*pow(max(0.,dot(r,normalize(vec3(-.6,.47,.86)))),95.)*2.;
      gl_FragColor=vec4(col+vec3(.29,.156,.061)*rim,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const enamelMap = document.createElement("canvas");
  enamelMap.width = enamelMap.height = 1024;
  const brush = enamelMap.getContext("2d");
  brush.drawImage(materials()[S].map.image, 0, 0);
  for (const n of [19, 69, 267]) {
    const speck = document.createElement("canvas");
    speck.width = speck.height = n;
    const g = speck.getContext("2d");
    const rgba = g.createImageData(n, n);
    for (let i = 0; i < rgba.data.length; i += 4) {
      rgba.data[i] = 51;
      rgba.data[i + 1] = 34;
      rgba.data[i + 2] = 21;
      rgba.data[i + 3] = 54 * roll() ** 3;
    }
    g.putImageData(rgba, 0, 0);
    brush.drawImage(speck, 0, 0, 1024, 1024);
  }
  for (let j = 0; j < 390; j++) {
    const x = roll() * 1024,
      y = roll() * 1024;
    for (let k = 0; k < 8; k++) {
      const a = x + roll() * 14,
        b = y + roll() * 25;
      brush.fillStyle = "#301d1593";
      brush.fillRect(a, b, 1.3, 1 + roll() * 7);
      brush.fillStyle = "#ffffed9a";
      brush.fillRect(a + 2, b, 1, 1 + roll() * 3);
    }
  }
  const map = new T.CanvasTexture(enamelMap);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  for (let id of [sand, patrol]) {
    materials()[id] = new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.0037,
      vertexColors: true,
      metalness: 0.32,
      roughness: id === sand ? 0.486 : 0.409,
    });
  }
}

// Cross-sections are elliptical along the limb axis, with smaller compression
// folds at the elbow and knee. This avoids toy-like spheres and rigid tubes.
function tailor(a, start, end, rows, color, kind = cloth, n = 12) {
  const A = v(...start),
    dir = v(...end).sub(A);
  const geometry = new T.BufferGeometry(),
    pts = [],
    uv = [],
    tri = [];
  const basis = v(1, 0, 0);
  if (abs(dir.x) > dir.length() * 0.9) basis.set(0, 0, 1);
  const across = basis.cross(dir).normalize();
  const wide = dir.clone().cross(across).normalize();
  for (let i = 0; i < rows.length; i++) {
    const [t, r, h = r, offset = 0] = rows[i];
    const center = A.clone()
      .addScaledVector(dir, t)
      .addScaledVector(across, offset);
    for (let j = 0; j < n; j++) {
      const u = (TAU * j) / n;
      const p = center
        .clone()
        .addScaledVector(wide, r * cos(u))
        .addScaledVector(across, h * sin(u));
      pts.push(...p.toArray());
      uv.push((j / n) * 0.86, t * dir.length() * 2.17);
      if (i) {
        const o = (i - 1) * n + j,
          k = (i - 1) * n + ((j + 1) % n);
        tri.push(o, k, k + n, o, k + n, o + n);
      }
    }
  }
  const last = (rows.length - 1) * n;
  for (let i = 1; i < n - 1; i++)
    tri.push(0, i + 1, i, last, last + i, last + i + 1);
  geometry.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(tri.reverse());
  geometry.computeVertexNormals();
  a.add(geometry, kind, color);
}

function dustHelmet(a, center) {
  const p = (x, y, z) => [x + center[0], y + center[1], z + center[2]];
  const shell = (rows, c, k, power = 0.78, n = 22) =>
    a.shape(
      rows.map(([y, z, rz, rx]) => [...p(0, y, z), rz, rx]),
      c,
      k,
      power,
      n,
      "y",
    );
  shell(
    [
      [-0.141, 0.006, 0.118, 0.098],
      [-0.086, 0.008, 0.148, 0.137],
      [0.018, 0.006, 0.171, 0.144],
      [0.085, 0.016, 0.148, 0.135],
      [0.145, 0.021, 0.099, 0.091],
      [0.161, 0.024, 0.044, 0.036],
    ],
    gunmetal,
    M,
  );
  shell(
    [
      [-0.099, 0.089, 0.092, 0.107],
      [-0.024, 0.049, 0.139, 0.149],
      [0.054, 0.015, 0.171, 0.15],
      [0.103, 0.021, 0.152, 0.135],
      [0.142, 0.022, 0.121, 0.108],
      [0.165, 0.019, 0.073, 0.065],
      [0.17, 0.017, 0.041, 0.039],
    ],
    0xd7b589,
    sand,
    0.911,
  );
  // Tinted wraparound lens inset inside diagonal cheek guards.
  shell(
    [
      [-0.076, -0.084, 0.093, 0.106],
      [-0.041, -0.083, 0.112, 0.141],
      [0.032, -0.084, 0.109, 0.143],
      [0.076, -0.066, 0.12, 0.124],
    ],
    black,
    hide,
    0.564,
  );
  shell(
    [
      [-0.059, -0.097, 0.099, 0.118],
      [-0.017, -0.087, 0.122, 0.149],
      [0.046, -0.085, 0.118, 0.145],
      [0.063, -0.085, 0.103, 0.119],
    ],
    white,
    shield,
    0.568,
    28,
  );
  shell(
    [
      [-0.148, -0.1, 0.078, 0.073],
      [-0.108, -0.113, 0.104, 0.113],
      [-0.083, -0.115, 0.102, 0.107],
      [-0.042, -0.13, 0.061, 0.065],
    ],
    soot,
    hide,
    0.584,
  );
  shell(
    [
      [-0.137, -0.165, 0.052, 0.065],
      [-0.083, -0.159, 0.063, 0.078],
      [-0.052, -0.155, 0.054, 0.047],
    ],
    0xb9966c,
    sand,
    0.634,
    14,
  );
  for (let j = -2; j <= 2; j++)
    a.block(
      p(j * 0.021, -0.101, -0.22 + abs(j) * 0.006),
      [0.012, 0.037, 0.011],
      black,
      M,
      [-0.11, 0, 0],
    );
  a.shape(
    [
      [...p(0, 0.068, -0.233), 0.113, 0.008],
      [...p(0, 0.078, -0.197), 0.143, 0.016],
      [...p(0, 0.084, -0.116), 0.148, 0.021],
      [...p(0, 0.062, 0.025), 0.147, 0.025],
    ],
    0x594334,
    hide,
    0.52,
  );
  a.shape(
    [
      [...p(0, 0.081, -0.226), 0.117, 0.005],
      [...p(0, 0.092, -0.152), 0.142, 0.009],
      [...p(0, 0.096, -0.091), 0.132, 0.014],
      [...p(0, 0.064, 0.02), 0.126, 0.013],
    ],
    0xd3a476,
    sand,
    0.62,
  );
  for (const s of [-1, 1]) {
    const cheek = [
      [s * 0.048, -0.116, -0.202],
      [s * 0.101, -0.091, -0.162],
      [s * 0.131, -0.073, -0.098],
      [s * 0.147, -0.028, 0.018],
    ];
    a.cable(
      cheek.map((q) => p(...q)),
      0.022,
      0xd1ad7f,
      sand,
      6,
    );
    a.cable(
      [
        p(s * 0.067, -0.123, -0.193),
        p(s * 0.102, -0.105, -0.12),
        p(s * 0.121, -0.102, 0.015),
      ],
      0.011,
      black,
      M,
      5,
    );
    a.rod(
      p(0.137 * s, -0.013, 0.028),
      p(0.162 * s, -0.014, 0.028),
      0.063,
      black,
      M,
      0.057,
      16,
    );
    a.rod(
      p(0.162 * s, -0.014, 0.028),
      p(0.175 * s, -0.014, 0.028),
      0.049,
      brass,
      M,
      0.043,
      16,
    );
    a.rod(
      p(0.175 * s, -0.014, 0.028),
      p(0.181 * s, -0.014, 0.028),
      0.033,
      soot,
      hide,
      0.032,
      12,
    );
    a.rod(
      p(0.181 * s, -0.014, 0.028),
      p(0.184 * s, -0.014, 0.028),
      0.014,
      amber,
      L,
      0.012,
      10,
    );
    a.cable(
      [
        p(0.096 * s, 0.078, -0.115),
        p(0.081 * s, 0.14, -0.034),
        p(0.081 * s, 0.128, 0.116),
        p(0.099 * s, 0.073, 0.153),
      ],
      0.009,
      leather,
      hide,
      8,
    );
    a.block(
      p(s * 0.072, 0.012, 0.178),
      [0.049, 0.029, 0.026],
      brass,
      M,
      [0.145, 0.28 * s, 0],
      0.006,
    );
  }
  a.cable(
    [
      p(-0.138, 0.014, 0.066),
      p(-0.103, 0.025, 0.157),
      p(0, 0.029, 0.188),
      p(0.103, 0.025, 0.157),
      p(0.138, 0.014, 0.066),
    ],
    0.014,
    leather,
    hide,
  );
  a.block(
    p(0, -0.013, 0.191),
    [0.143, 0.039, 0.017],
    black,
    hide,
    [0.18, 0, 0],
    0.005,
  );
  a.block(p(0, -0.015, 0.203), [0.088, 0.009, 0.006], amber, L);
  for (let j = 0; j < 3; j++)
    a.block(
      p(-0.041 + j * 0.026, 0.083, 0.162),
      [0.011, 0.036, 0.011],
      oxblood,
      hide,
      [-0.419, 0, -0.209],
    );
}

const seatHeight = 0.277,
  seatZ = 0.346,
  pilotScale = 1.508;
function posedPilot(tuck, turn, wave) {
  const a = new Forge(),
    angle = -0.497 - 0.217 * tuck;
  const rot = (x = 0, y = 0, z = 0) => [angle + x, y, z + turn * 0.116];
  const at = (x, y, z) => {
    const h = y * cos(angle) - z * sin(angle);
    return [
      x - h * turn * 0.156,
      h + x * turn * 0.137,
      y * sin(angle) + z * cos(angle),
    ];
  };
  const waist = at(0, 0.061, 0),
    chest = at(0, 0.523, 0);
  a.oval([0, 0.017, 0.006], [0.187, 0.109, 0.143], 0x403433, cloth, [
    angle * 0.3,
    0,
    0,
  ]);
  tailor(
    a,
    waist,
    chest,
    [
      [-0.093, 0.165, 0.141],
      [0.031, 0.176, 0.144],
      [0.125, 0.159, 0.124],
      [0.23, 0.177, 0.145],
      [0.293, 0.164, 0.125],
      [0.36, 0.181, 0.137],
      [0.497, 0.184, 0.146],
      [0.742, 0.208, 0.163],
      [0.917, 0.239, 0.147],
      [1.028, 0.198, 0.124],
      [1.112, 0.112, 0.096],
    ],
    0x665145,
    cloth,
    18,
  );
  // Crossed load straps, brass adjusters, stitched piping and side satchels.
  for (const s of [-1, 1]) {
    const path = [
      at(s * 0.139, 0.083, 0.089),
      at(s * 0.167, 0.284, 0.114),
      at(s * 0.162, 0.457, 0.121),
      at(s * 0.163, 0.54, 0.041),
      at(0.143 * s, 0.526, -0.088),
      at(0.102 * s, 0.382, -0.159),
      at(0.065 * s, 0.152, -0.139),
    ];
    a.cable(path, 0.031, leather, hide, 15);
    a.cable(
      path.map((p) => [
        p[0] + s * 0.008,
        p[1] + 0.014,
        p[2] + (p[2] < -0.35 ? -0.011 : 0.018),
      ]),
      0.007,
      tan,
      cloth,
      14,
    );
    a.block(
      at(0.119 * s, 0.405, -0.178),
      [0.086, 0.073, 0.046],
      brass,
      M,
      rot(0.02, 0.05, s * 0.2),
      0.009,
    );
    a.block(
      at(0.119 * s, 0.406, -0.2),
      [0.052, 0.034, 0.014],
      soot,
      hide,
      rot(0.021, 0.053, s * 0.2),
    );
    a.block(
      at(0.162 * s, 0.104, 0.039),
      [0.117, 0.148, 0.17],
      leather,
      hide,
      rot(0.03, 0.07 * s),
      0.024,
    );
    a.block(
      at(0.208 * s, 0.143, 0.05),
      [0.043, 0.071, 0.156],
      canvas,
      cloth,
      rot(0.03, 0.067 * s),
      0.009,
    );
    a.block(
      at(0.229 * s, 0.106, 0.049),
      [0.021, 0.096, 0.041],
      soot,
      hide,
      rot(),
    );
    a.block(
      at(0.239 * s, 0.095, 0.044),
      [0.012, 0.025, 0.029],
      brass,
      M,
      rot(),
    );
  }
  tailor(
    a,
    waist,
    chest,
    [
      [0.025, 0.183, 0.156],
      [0.177, 0.179, 0.147],
    ],
    soot,
    hide,
    16,
  );
  a.block(at(0, 0.104, -0.158), [0.121, 0.072, 0.036], brass, M, rot(), 0.013);
  // Reinforced survival pack with an asymmetric side canister and roll.
  a.block(
    at(0, 0.331, 0.143),
    [0.317, 0.367, 0.151],
    leather,
    hide,
    rot(),
    0.047,
  );
  a.block(
    at(-0.012, 0.309, 0.204),
    [0.261, 0.263, 0.093],
    canvas,
    cloth,
    rot(),
    0.036,
  );
  a.block(
    at(-0.012, 0.369, 0.251),
    [0.253, 0.115, 0.056],
    0xa4875f,
    cloth,
    rot(0.07),
    0.022,
  );
  const packL = at(-0.218, 0.487, 0.175),
    packR = at(0.218, 0.487, 0.175);
  a.rod(packL, packR, 0.076, 0x92734d, cloth, 0.074, 16);
  for (const s of [-1, 1]) {
    const x = s * 0.089;
    a.rod(
      at(x - 0.018, 0.487, 0.175),
      at(x + 0.018, 0.487, 0.175),
      0.079,
      leather,
      hide,
      0.079,
      14,
    );
    a.cable(
      [
        at(x, 0.496, 0.244),
        at(x, 0.418, 0.27),
        at(x, 0.314, 0.273),
        at(x, 0.195, 0.242),
        at(x, 0.162, 0.204),
      ],
      0.014,
      leather,
      hide,
    );
    a.block(at(x, 0.34, 0.281), [0.048, 0.046, 0.017], brass, M, rot(), 0.004);
    a.block(at(x, 0.342, 0.291), [0.031, 0.021, 0.007], soot, hide, rot());
  }
  a.block(
    at(-0.011, 0.262, 0.256),
    [0.093, 0.052, 0.023],
    soot,
    hide,
    rot(),
    0.005,
  );
  for (let j = 0; j < 3; j++)
    a.block(
      at(-0.037 + 0.026 * j, 0.263, 0.27),
      [0.017, 0.009, 0.012],
      j === 2 ? amber : cyan,
      L,
      rot(),
    );
  a.rod(
    at(0.179, 0.182, 0.164),
    at(0.179, 0.406, 0.164),
    0.045,
    steelTone,
    M,
    0.043,
    12,
  );
  for (const h of [0.202, 0.326, 0.398])
    a.rod(
      at(0.179, h - 0.012, 0.164),
      at(0.179, h + 0.012, 0.164),
      0.047,
      brass,
      M,
    );
  a.rod(
    at(-0.172, 0.385, 0.157),
    at(-0.196, 0.734, 0.187),
    0.007,
    steelTone,
    M,
    0.004,
    6,
  );
  a.block(at(-0.194, 0.715, 0.186), [0.016, 0.031, 0.015], amber, L);
  // Wound neck cloth and two tapered, rippling tails.
  for (let k = 0; k < 4; k++)
    a.oval(
      at(0, 0.543 + k * 0.03, -0.014),
      [0.237 - k * 0.017, 0.066, 0.184 - k * 0.011],
      [0x823628, 0xc64425, 0xaa2917, 0xd34a24][k],
      cloth,
      rot(0.122, 0, k % 2 ? 0.098 : -0.113),
      18,
    );
  const knot = at(-0.126, 0.592, 0.129);
  for (let j = 0; j < 2; j++) {
    const rows = [];
    for (let k = 0; k <= 19; k++) {
      const u = k / 19,
        flutter =
          sin(9 * u + 1.5 * j) * 0.027 + wave * cos(10 * u + 1.5 * j) * 0.057;
      rows.push([
        knot[0] -
          (j ? 0.147 : 0.269) * u +
          0.055 * sin(7 * u) * u +
          turn * 0.26 * u +
          wave * 0.082 * u,
        knot[1] -
          0.093 * u -
          (j ? 0.09 : 0) * u +
          flutter * u +
          tuck * 0.162 * u,
        knot[2] + u * (j ? 1.06 : 1.415),
        (0.098 + 0.017 * j) * (1 - 0.661 * u),
        0.009 + 0.004 * sin(3 * u + 0.2),
      ]);
    }
    const bin = a.bins[cloth],
      start = bin.p.length;
    a.shape(rows, j ? 0xeb5b26 : 0xb72811, cloth, 0.72, 8);
    const seam = [];
    for (let i = 0; i < rows.length; i++) {
      const u = i / (rows.length - 1);
      const tilt = (0.299 + 0.871 * sin(u * 6 + j * 0.82) + wave * 0.31) * u;
      const [x, y, z, w] = rows[i];
      for (let k = 0; k < 9; k++) {
        const q = start + 3 * (9 * i + k);
        for (const data of [bin.p, bin.n]) {
          const a0 = data === bin.p ? x : 0,
            b0 = data === bin.p ? y : 0;
          const dx = data[q] - a0,
            dy = data[q + 1] - b0;
          data[q] = a0 + dx * cos(tilt) - dy * sin(tilt);
          data[q + 1] = b0 + dx * sin(tilt) + dy * cos(tilt);
        }
      }
      seam.push([x - w * cos(tilt), y - w * sin(tilt), z]);
    }
    // End cap shares the final fold of the fabric.
    const tip = start + rows.length * 27 + 27;
    for (let k = 0; k < 8; k++) {
      const target = tip + 3 + 3 * k,
        source = start + (rows.length - 1) * 27 + k * 3;
      for (let d = 0; d < 3; d++) bin.p[target + d] = bin.p[source + d];
    }
    a.cable(seam, 0.004, j ? tan : 0xff8a38, cloth, 18);
  }
  const head = at(-0.024 * turn, 0.732, -0.046);
  dustHelmet(a, head);
  for (const s of [-1, 1]) {
    const shoulder = at(0.218 * s, 0.481, 0.006);
    const hand = [
      (s * 0.503) / pilotScale,
      (0.58 - seatHeight) / pilotScale,
      (-0.862 - seatZ) / pilotScale,
    ];
    // Two-link reach with a lateral elbow pole. Palms remain pinned to the
    // steering bar across all poses, even when the shoulders turn or dip.
    const delta = v(...hand).sub(v(...shoulder)),
      D = delta.length();
    const pole = v(0.78 * s, -1, 0.38);
    delta.normalize();
    pole.addScaledVector(delta, -pole.dot(delta)).normalize();
    const along = (D * D + 0.319 ** 2 - 0.374 ** 2) / (2 * D);
    const elbow = v(...shoulder)
      .addScaledVector(delta, along)
      .addScaledVector(
        pole,
        Math.sqrt(Math.max(0.001, 0.319 ** 2 - along ** 2)),
      )
      .toArray();
    tailor(
      a,
      shoulder,
      elbow,
      [
        [-0.22, 0.066],
        [-0.083, 0.107],
        [0.163, 0.111],
        [0.321, 0.096],
        [0.477, 0.098],
        [0.612, 0.087],
        [0.733, 0.092],
        [0.822, 0.079],
        [0.907, 0.089],
        [1.05, 0.076],
      ],
      canvas,
      cloth,
    );
    piece(a, shoulder, elbow, 0.116, 0.111, 0x463222, hide, 0.268, 0.412, 16);
    piece(a, shoulder, elbow, 0.12, 0.119, brass, M, 0.296, 0.322, 16);
    piece(a, shoulder, elbow, 0.112, 0.103, leather, hide, 0.405, 0.479, 16);
    piece(a, shoulder, elbow, 0.098, 0.094, tan, cloth, 0.664, 0.711, 16);
    a.oval(
      [shoulder[0] + s * 0.052, shoulder[1] + 0.024, shoulder[2]],
      [0.082, 0.099, 0.113],
      s > 0 ? 0xd4b181 : 0xa04722,
      sand,
      [0, 0, s * 0.199],
      14,
    );
    a.oval(
      [elbow[0] + 0.021 * s, elbow[1] - 0.01, elbow[2]],
      [0.089, 0.088, 0.084],
      leather,
      hide,
      null,
      11,
    );
    tailor(
      a,
      elbow,
      hand,
      [
        [0, 0.079],
        [0.15, 0.087],
        [0.295, 0.079],
        [0.43, 0.075],
        [0.687, 0.062],
        [0.854, 0.054],
        [1, 0.055],
      ],
      0x564738,
      cloth,
    );
    piece(a, elbow, hand, 0.083, 0.069, leather, hide, 0.225, 0.69);
    for (let t of [0.235, 0.366, 0.612, 0.713])
      piece(
        a,
        elbow,
        hand,
        0.09 - 0.021 * t,
        0.091 - 0.021 * t,
        t === 0.366 ? brass : soot,
        t === 0.366 ? M : hide,
        t,
        t + 0.039,
      );
    a.oval(
      [hand[0], hand[1] + 0.019, hand[2] + 0.025],
      [0.069, 0.048, 0.074],
      soot,
      hide,
      null,
      12,
    );
    for (let i = 0; i < 4; i++) {
      const x = hand[0] + (i - 1.5) * 0.026;
      a.cable(
        [
          [x, hand[1] + 0.043, hand[2] + 0.019],
          [x, hand[1] + 0.04, hand[2] - 0.024],
          [x, hand[1] - 0.001, hand[2] - 0.039],
          [x, hand[1] - 0.026, hand[2] - 0.016],
        ],
        0.013,
        leather,
        hide,
        5,
      );
    }
    const cuff = pointAlong(elbow, hand, 0.492);
    a.block(
      [cuff[0] + 0.057 * s, cuff[1] + 0.051, cuff[2]],
      [0.034, 0.066, 0.094],
      steelTone,
      M,
      [0.038, 0.052, -0.467 * s],
      0.011,
    );
    a.block(
      [cuff[0] + 0.067 * s, cuff[1] + 0.067, cuff[2]],
      [0.015, 0.031, 0.047],
      amber,
      L,
      [0.038, 0.052, -0.467 * s],
    );
    const hip = [s * 0.107, 0.007, 0],
      knee = [s * 0.258, -0.157, -0.413],
      ankle = [s * 0.244, -0.546, -0.091];
    tailor(
      a,
      hip,
      knee,
      [
        [-0.119, 0.09],
        [0.126, 0.119, 0.122],
        [0.291, 0.124, 0.119],
        [0.547, 0.111, 0.108],
        [0.764, 0.098],
        [0.83, 0.106],
        [0.894, 0.093],
        [1.067, 0.084],
      ],
      0x494138,
      cloth,
    );
    piece(a, hip, knee, 0.123, 0.119, leather, hide, 0.479, 0.577);
    piece(a, hip, knee, 0.113, 0.109, soot, hide, 0.688, 0.74);
    a.block(
      [s * 0.303, -0.048, -0.21],
      [0.079, 0.145, 0.164],
      canvas,
      cloth,
      [-0.338, 0, 0.079 * s],
      0.021,
    );
    a.block(
      [s * 0.337, -0.008, -0.226],
      [0.024, 0.059, 0.161],
      leather,
      hide,
      [-0.338, 0, 0],
      0.007,
    );
    a.oval(
      [s * 0.273, -0.163, -0.451],
      [0.086, 0.106, 0.068],
      0xb9925c,
      sand,
      [0.31, 0, 0],
      14,
    );
    tailor(
      a,
      knee,
      ankle,
      [
        [0, 0.085],
        [0.143, 0.088],
        [0.217, 0.083],
        [0.384, 0.102],
        [0.58, 0.087],
        [0.748, 0.071],
        [0.84, 0.069],
        [0.894, 0.076],
        [1.038, 0.073],
      ],
      0x49332b,
      hide,
    );
    for (const t of [0.245, 0.332, 0.591, 0.704])
      piece(
        a,
        knee,
        ankle,
        0.108 - t * 0.032,
        0.106 - t * 0.032,
        t === 0.332 ? tan : soot,
        hide,
        t,
        t + 0.048,
      );
    a.block(
      [ankle[0], -0.551, -0.156],
      [0.147, 0.11, 0.252],
      leather,
      hide,
      null,
      0.04,
    );
    a.block(
      [ankle[0], -0.616, -0.161],
      [0.156, 0.027, 0.275],
      black,
      hide,
      null,
      0.009,
    );
    a.block(
      [ankle[0], -0.557, -0.249],
      [0.15, 0.079, 0.095],
      gunmetal,
      M,
      null,
      0.024,
    );
  }
  return a.finish("Rider");
}
const steelTone = 0x756d62;
let suitPrototype;
function seatedPilot() {
  if (!suitPrototype) {
    fieldKit();
    const base = posedPilot(0, 0, 0);
    const poses = [
      posedPilot(1, 0, 0),
      posedPilot(0, 1, 0),
      posedPilot(0, 0, 1),
    ];
    for (const [i, part] of base.children.entries()) {
      const geo = part.geometry;
      for (const field of ["position", "normal"]) {
        geo.morphAttributes[field] = poses.map(
          (g) => g.children[i].geometry.attributes[field],
        );
      }
      geo.computeBoundingSphere();
      part.updateMorphTargets();
    }
    base.scale.setScalar(pilotScale);
    base.position.set(0, seatHeight, seatZ);
    suitPrototype = base;
  }
  return suitPrototype.clone();
}
function bike(index) {
  fieldKit();
  const a = new Forge(),
    racer = index === 1,
    truck = index === 2;
  const base = racer ? slate : truck ? 0xb99b6d : 0xdbc699,
    lower = racer ? dark : ironBlue;
  const nose = racer ? -2.856 : truck ? -2.499 : -2.677;
  // The keel, saddle and steering head are distinct load-bearing parts.
  a.shape(
    [
      [0, -0.179, -1.69, 0.097, 0.105],
      [0, -0.123, -1.334, 0.24, 0.191],
      [0, -0.254, -0.67, 0.332, 0.369],
      [0, -0.36, 0.083, 0.301, 0.331],
      [0, -0.241, 0.974, 0.322, 0.371],
      [0, -0.047, 1.688, 0.163, 0.27],
    ],
    dark,
    S,
    0.58,
  );
  a.shape(
    [
      [0, -0.21, -1.509, 0.139, 0.041],
      [0, -0.497, -0.917, 0.28, 0.126],
      [0, -0.6, 0.044, 0.28, 0.136],
      [0, -0.484, 0.88, 0.231, 0.135],
      [0, -0.268, 1.509, 0.155, 0.066],
    ],
    lower,
    S,
    0.55,
  );
  a.shape(
    [
      [0, 0.103, -0.203, 0.154, 0.082],
      [0, 0.106, 0.067, 0.228, 0.088],
      [0, 0.088, 0.434, 0.218, 0.088],
      [0, 0.223, 0.812, 0.268, 0.124],
      [0, 0.285, 1.061, 0.186, 0.101],
    ],
    black,
    S,
    0.53,
  );
  a.shape(
    [
      [0, 0.124, -0.094, 0.157, 0.062],
      [0, 0.128, 0.077, 0.219, 0.071],
      [0, 0.118, 0.414, 0.216, 0.072],
      [0, 0.259, 0.823, 0.259, 0.104],
    ],
    dark,
    S,
    0.67,
  );
  a.shape(
    [
      [0, 0.148, 0.732, 0.211, 0.14],
      [0, 0.167, 1.202, 0.338, 0.228],
      [0, 0.074, 1.79, 0.255, 0.24],
      [0, 0.163, 2.284, 0.154, 0.151],
      [0, 0.214, 2.593, 0.051, 0.056],
    ],
    base,
    S,
    0.67,
  );
  a.shape(
    [
      [0, 0.33, 0.862, 0.123, 0.074],
      [0, 0.301, 1.219, 0.17, 0.126],
      [0, 0.25, 1.847, 0.11, 0.08],
      [0, 0.233, 2.589, 0.046, 0.048],
    ],
    white,
    P,
    0.51,
  );
  a.shape(
    [
      [0, 0.118, -1.893, 0.071, 0.133],
      [0, 0.123, -1.349, 0.303, 0.292],
      [0, 0.176, -0.773, 0.369, 0.313],
      [0, 0.116, -0.266, 0.269, 0.226],
      [0, 0.119, 0.026, 0.148, 0.07],
    ],
    base,
    S,
    0.8,
  );
  a.shape(
    [
      [0, 0.183, -1.661, 0.098, 0.159],
      [0, 0.37, -1.098, 0.193, 0.111],
      [0, 0.399, -0.729, 0.201, 0.102],
      [0, 0.27, -0.286, 0.116, 0.076],
    ],
    white,
    P,
    0.79,
  );
  a.shape(
    [
      [0, 0.239, -1.876, 0.068, 0.071],
      [0, 0.47, -1.49, 0.213, 0.103],
      [0, 0.601, -1.192, 0.287, 0.099],
      [0, 0.699, -1.023, 0.246, 0.04],
    ],
    black,
    M,
    0.76,
  );
  a.shape(
    [
      [0, 0.27, -1.847, 0.062, 0.073],
      [0, 0.516, -1.468, 0.201, 0.104],
      [0, 0.636, -1.183, 0.268, 0.089],
      [0, 0.726, -1.017, 0.231, 0.047],
    ],
    white,
    V,
    0.78,
    22,
  );
  a.block(
    [0, 0.561, -1.043],
    [0.377, 0.146, 0.119],
    dark,
    S,
    [-0.39, 0, 0],
    0.021,
  );
  a.block([0, 0.573, -0.984], [0.294, 0.078, 0.016], cyan, L, [-0.39, 0, 0]);
  a.rod([0, 0.073, -1.861], [0, 0.089, -2.001], 0.071, grey, M, 0.082, 12);
  a.rod([0, 0.089, -1.998], [0, 0.091, -2.019], 0.071, cyan, L, 0.064, 14);
  a.plume(0, 0.098, -2.027, 0.639, 0, cyan);
  jet(a, 0, -0.158, 2.05, 0.271);
  for (let s of [-1, 1]) {
    const rail = (points, c, k, power = 0.61, n = 14) =>
      a.shape(
        points.map(([x, y, z, w, h]) => [x * s, y, z, w, h]),
        c,
        k,
        power,
        n,
      );
    const c = (x, y, z) => [x * s, y, z];
    const wide = truck ? 0.872 : racer ? 0.731 : 0.813;
    // Front suspension and the two independently sprung ground-effect skis.
    a.rod(
      c(0.163, -0.173, -0.486),
      c(wide, -0.289, -1.8),
      0.112,
      slate,
      M,
      0.076,
      10,
    );
    a.rod(
      c(0.184, 0.164, -1.412),
      c(wide, -0.206, -1.947),
      0.073,
      grey,
      M,
      0.057,
    );
    a.rod(
      c(0.242, 0.053, -0.843),
      c(wide, -0.167, -1.301),
      0.086,
      black,
      M,
      0.069,
    );
    a.rod(
      c(0.379, 0.009, -0.929),
      c(0.669, -0.093, -1.189),
      0.062,
      bronze,
      M,
      0.064,
    );
    a.cable(
      [
        c(0.244, 0.017, -0.678),
        c(0.41, 0.152, -1.03),
        c(0.541, 0.077, -1.692),
        c(wide, -0.143, -1.883),
      ],
      0.027,
      black,
    );
    rail(
      [
        [wide, -0.478, nose, 0.089, 0.073],
        [wide, -0.444, -2.248, 0.207, 0.158],
        [wide - 0.023, -0.318, -1.697, 0.273, 0.237],
        [wide - 0.117, -0.312, -1.064, 0.209, 0.191],
        [0.527, -0.301, -0.402, 0.048, 0.077],
      ],
      black,
      S,
    );
    rail(
      [
        [wide, -0.438, nose - 0.042, 0.068, 0.058],
        [wide + 0.018, -0.313, -2.219, 0.205, 0.157],
        [wide, -0.154, -1.733, 0.26, 0.167],
        [wide - 0.082, -0.124, -1.204, 0.181, 0.113],
        [0.582, -0.169, -0.711, 0.069, 0.056],
      ],
      base,
      S,
    );
    rail(
      [
        [wide, -0.411, nose - 0.047, 0.053, 0.04],
        [wide + 0.063, -0.194, -2.19, 0.128, 0.069],
        [wide + 0.062, -0.018, -1.758, 0.139, 0.063],
        [wide + 0.018, -0.043, -1.291, 0.08, 0.063],
        [wide - 0.086, -0.097, -1.011, 0.036, 0.022],
      ],
      white,
      P,
    );
    rail(
      [
        [wide, -0.543, nose + 0.024, 0.052, 0.04],
        [wide + 0.051, -0.547, -2.191, 0.232, 0.078],
        [wide + 0.022, -0.503, -1.723, 0.263, 0.102],
        [wide - 0.041, -0.462, -1.317, 0.197, 0.062],
      ],
      lower,
      S,
    );
    a.cable(
      [
        c(wide + 0.141, -0.517, nose + 0.205),
        c(wide + 0.263, -0.413, -2.111),
        c(wide + 0.284, -0.291, -1.778),
        c(wide + 0.217, -0.258, -1.361),
      ],
      0.017,
      cyan,
      L,
    );
    a.plume((wide + 0.255) * s, -0.353, -1.943, 0.273, 0, cyan);
    // Exposed induction wheel, pressure cap and hub bearing.
    const hub = c(wide + 0.159, -0.211, -1.532);
    a.rod(hub, c(wide + 0.276, -0.211, -1.532), 0.193, dark, M, 0.187, 18);
    a.ring(
      c(wide + 0.279, -0.211, -1.532),
      0.157,
      0.026,
      grey,
      M,
      [s, 0, 0],
      20,
    );
    a.ring(
      c(wide + 0.289, -0.211, -1.532),
      0.122,
      0.013,
      cyan,
      L,
      [s, 0, 0],
      20,
    );
    a.rod(
      c(wide + 0.281, -0.211, -1.532),
      c(wide + 0.301, -0.211, -1.532),
      0.071,
      bronze,
      M,
      0.065,
      10,
    );
    a.rod(
      c(wide, -0.515, -1.989),
      c(wide, -0.682, -1.989),
      0.191,
      dark,
      M,
      0.147,
      14,
    );
    a.ring(c(wide, -0.681, -1.989), 0.136, 0.018, cyan, L, [0, -1, 0]);
    // Raised forks carry the grips and control cables back to the rider.
    const handle = c(0.503, 0.58, -0.862);
    a.rod(c(0.158, 0.247, -0.887), c(0.29, 0.544, -0.906), 0.051, ironBlue);
    a.rod(c(0.294, 0.536, -0.907), handle, 0.034, grey);
    a.rod(c(0.408, 0.58, -0.862), c(0.652, 0.58, -0.862), 0.036, black);
    a.rod(c(0.629, 0.58, -0.862), c(0.662, 0.58, -0.862), 0.044, bronze);
    a.cable(
      [
        c(0.602, 0.575, -0.873),
        c(0.645, 0.601, -1.01),
        c(0.372, 0.487, -1.202),
        c(0.24, 0.215, -0.953),
      ],
      0.017,
      dark,
    );
    a.cable(
      [
        c(0.266, 0.508, -1.164),
        c(0.473, 0.562, -1.177),
        c(0.649, 0.536, -1.052),
      ],
      0.023,
      grey,
    );
    rail(
      [
        [0.337, 0.497, -1.394, 0.049, 0.043],
        [0.511, 0.573, -1.19, 0.104, 0.082],
        [0.604, 0.611, -1.018, 0.116, 0.076],
        [0.663, 0.593, -0.839, 0.025, 0.026],
      ],
      white,
      P,
    );
    a.rod(c(0.435, -0.666, 0.1), c(0.229, -0.666, 0.1), 0.039, grey);
    a.rod(c(0.229, -0.676, 0.1), c(0.223, -0.358, 0.39), 0.057, slate);
    a.block(
      c(0.364, -0.684, 0.074),
      [0.206, 0.039, 0.334],
      black,
      M,
      null,
      0.011,
    );
    // Twin rear thrust pods and heat shielding. Keep their nozzles visible
    // around the pilot from the default chase camera.
    const x = truck ? 0.879 : racer ? 0.657 : 0.743,
      r = truck ? 0.331 : racer ? 0.233 : 0.271;
    a.rod(c(0.222, -0.381, 0.538), c(x, -0.143, 1.268), 0.122, slate, M, 0.092);
    a.rod(c(0.231, 0.134, 0.976), c(x, -0.052, 1.391), 0.111, grey, M, 0.072);
    a.cable(
      [
        c(0.244, 0.238, 0.837),
        c(0.383, 0.322, 1.092),
        c(x - 0.13, 0.245, 1.518),
        c(x, 0.067, 2.006),
      ],
      0.049,
      bronze,
    );
    rail(
      [
        [0.312, 0.064, 0.589, 0.041, 0.086],
        [x - 0.184, 0.029, 0.949, 0.18, 0.227],
        [x, -0.08, 1.393, 1.22 * r, 1.313 * r],
        [x, -0.117, 1.898, 1.408 * r, 1.438 * r],
        [x, -0.094, 2.236, 1.227 * r, 1.172 * r],
      ],
      dark,
      S,
      0.71,
    );
    rail(
      [
        [0.41, 0.117, 0.702, 0.064, 0.048],
        [x - 0.09, 0.189, 1.044, 0.191, 0.157],
        [x, 0.196, 1.537, 1.161 * r, 0.156],
        [x, 0.149, 2.021, 1.201 * r, 0.166],
        [x, 0.147, 2.343, 0.241, 0.077],
      ],
      base,
      S,
    );
    rail(
      [
        [x - 0.184, 0.249, 0.974, 0.066, 0.037],
        [x, 0.286, 1.441, 0.136, 0.083],
        [x + 0.071, 0.252, 2.027, 0.143, 0.087],
        [x + 0.13, 0.231, 2.364, 0.078, 0.042],
      ],
      white,
      P,
    );
    rail(
      [
        [x - 0.017, -0.126, 1.086, 0.164, 0.108],
        [x + 0.069, -0.261, 1.51, r * 1.193, 0.162],
        [x + 0.021, -0.389, 2.142, 0.279, 0.099],
        [x, -0.321, 2.405, 0.137, 0.063],
      ],
      lower,
      S,
    );
    for (let i = 0; i < 5; i++) {
      a.rod(
        c(x + r * 1.26, -0.168, 1.426 + i * 0.092),
        c(x + r * 1.264, 0.049, 1.49 + i * 0.092),
        0.023,
        i % 2 ? grey : bronze,
        M,
        0.028,
        5,
      );
    }
    a.rod(
      c(x - 0.188, 0.204, 2.359),
      c(x + 0.189, 0.201, 2.361),
      0.021,
      red,
      L,
    );
    a.plume(s * x, 0.202, 2.373, 0.326, 0, red);
    jet(a, x * s, -0.113, 2.719, r);
    if (racer) {
      rail(
        [
          [0.666, 0.201, 1.232, 0.057, 0.063],
          [0.918, 0.451, 1.818, 0.063, 0.149],
          [1.176, 0.794, 2.504, 0.039, 0.049],
        ],
        dark,
        S,
      );
      rail(
        [
          [0.886, 0.493, 1.858, 0.065, 0.044],
          [1.194, 0.82, 2.544, 0.039, 0.036],
        ],
        white,
        P,
      );
      a.rod(c(1.038, 0.647, 2.179), c(1.184, 0.824, 2.527), 0.021, cyan, L);
    } else if (truck) {
      rail(
        [
          [0.51, 0.241, 0.823, 0.089, 0.108],
          [0.823, 0.35, 1.122, 0.247, 0.165],
          [0.893, 0.438, 1.722, 0.257, 0.196],
          [0.906, 0.383, 2.021, 0.151, 0.117],
        ],
        grey,
        S,
      );
      for (let i = 0; i < 2; i++)
        a.block(
          c(0.862, 0.57, 1.302 + 0.378 * i),
          [0.382, 0.046, 0.071],
          dark,
          M,
          [0.097, 0.136 * s, 0],
          0.012,
        );
      a.block(c(0.861, 0.434, 2.044), [0.209, 0.027, 0.014], amber, L);
      a.rod(
        c(0.949, -0.024, -1.567),
        c(1.112, 0.294, -1.271),
        0.046,
        slate,
        M,
        0.027,
      );
      a.rod(c(1.112, 0.294, -1.271), c(1.114, 0.356, -1.238), 0.03, amber, L);
    } else {
      rail(
        [
          [x + 0.034, 0.214, 1.605, 0.053, 0.061],
          [x + 0.19, 0.317, 2.088, 0.072, 0.077],
          [x + 0.308, 0.441, 2.437, 0.039, 0.037],
        ],
        dark,
        S,
      );
      a.rod(
        c(x + 0.189, 0.331, 2.089),
        c(x + 0.312, 0.452, 2.444),
        0.031,
        white,
        P,
        0.022,
      );
      a.rod(
        c(x + 0.303, 0.448, 2.404),
        c(x + 0.328, 0.463, 2.459),
        0.023,
        cyan,
        L,
      );
    }
    // Overlapping ceramic louvers around the drive. The vented saddle and
    // heat-discoloured plumbing are deliberately visible from chase height.
    const tip = 2.719;
    for (let i = 0; i < 16; i++) {
      const theta = (TAU * (i + 0.5)) / 16;
      const station = (z, rad) =>
        c(x + cos(theta) * rad * r, -0.113 + sin(theta) * rad * r, z);
      a.rod(
        station(tip - r * 0.979, 1.255),
        station(tip - r * 0.281, 1.222),
        r * 0.114,
        i % 4 === 0 ? brass : 0x95836d,
        M,
        r * 0.087,
        5,
      );
      if (i % 2 === 0)
        a.rod(
          station(tip - r * 0.086, 0.71),
          station(tip - 0.004, 0.718),
          r * 0.044,
          amber,
          L,
          r * 0.043,
          6,
        );
    }
    a.ring(
      c(x, -0.113, tip - r * 0.776),
      1.286 * r,
      0.013,
      brass,
      M,
      [0, 0, 1],
      28,
    );
    a.ring(
      c(x, -0.113, tip - r * 0.923),
      1.283 * r,
      0.014,
      steelTone,
      M,
      [0, 0, 1],
      28,
    );
    a.ring(
      c(x, -0.113, tip - 0.003),
      r * 0.713,
      0.014,
      0x354968,
      M,
      [0, 0, 1],
      28,
    );
    a.ring(c(x, -0.113, tip + 0.004), r * 0.587, 0.009, cyan, L);
    // Airframe ribs and armoured conduits framing the nacelles.
    for (let h of [0, 0.061]) {
      a.cable(
        [
          c(0.298, 0.077 + h, 0.777),
          c(x - 0.156, 0.264 + h, 1.067),
          c(x - 0.197, 0.281 + h, 1.521),
          c(x - 0.231, 0.216 + h, 1.963),
          c(x - 0.201, 0.133 + h, 2.284),
        ],
        0.022,
        h ? brass : soot,
        M,
        12,
      );
    }
    for (let k = 0; k < 8; k++) {
      const z = 1.392 + k * 0.086,
        top = 0.368 - 0.064 * (z - 1.42);
      a.block(
        c(x + 0.018, top, z),
        [r * 0.819, 0.078, 0.059],
        k === 1 || k === 7 ? brass : gunmetal,
        M,
        [-0.11, 0.171 * s, 0.026 * s],
      );
      a.block(
        c(x + 0.018, top + 0.036, z),
        [r * 0.755, 0.013, 0.028],
        k === 2 ? amber : ironBlue,
        k === 2 ? L : M,
        [-0.11, 0.171 * s, 0.026 * s],
      );
    }
    a.rod(
      c(x - r * 0.937, 0.207, 2.361),
      c(x + r * 0.932, 0.203, 2.366),
      0.029,
      gunmetal,
      M,
      0.028,
      8,
    );
    a.rod(
      c(x - 0.153, 0.212, 2.389),
      c(x + 0.152, 0.212, 2.389),
      0.016,
      red,
      L,
    );
    // Side skirts, turbine intake, pylon guards and embossed stripes.
    const outer = wide + 0.285;
    for (let j = 0; j < 10; j++) {
      const t = (TAU * j) / 10;
      a.rod(
        c(outer, -0.211 + cos(t) * 0.083, -1.532 + sin(t) * 0.083),
        c(
          outer + 0.036,
          -0.211 + cos(t + 0.228) * 0.149,
          -1.532 + sin(t + 0.228) * 0.149,
        ),
        0.014,
        gunmetal,
        M,
        0.021,
        5,
      );
    }
    a.ring(
      c(outer + 0.025, -0.211, -1.532),
      0.176,
      0.016,
      brass,
      M,
      [s, 0, 0],
      24,
    );
    rail(
      [
        [wide, -0.359, nose - 0.049, 0.084, 0.093],
        [wide + 0.067, -0.134, -2.163, 0.126, 0.059],
        [wide + 0.087, 0.052, -1.763, 0.147, 0.089],
        [wide + 0.064, 0.076, -1.353, 0.117, 0.091],
        [wide - 0.011, 0.045, -1.087, 0.058, 0.036],
      ],
      gunmetal,
      M,
      0.48,
    );
    rail(
      [
        [wide, -0.327, nose - 0.023, 0.065, 0.044],
        [wide + 0.063, -0.098, -2.154, 0.121, 0.052],
        [wide + 0.091, 0.092, -1.807, 0.131, 0.062],
        [wide + 0.074, 0.16, -1.435, 0.117, 0.041],
        [wide + 0.021, 0.113, -1.174, 0.062, 0.025],
      ],
      base,
      S,
      0.57,
    );
    for (let j = 0; j < 5; j++) {
      const zz = -1.928 + 0.083 * j;
      a.block(
        c(wide + 0.083, 0.136 + 0.016 * j, zz),
        [0.218, 0.041, 0.046],
        dark,
        M,
        [-0.14, 0.12 * s, 0],
      );
    }
    a.cable(
      [
        c(wide, -0.483, nose - 0.068),
        c(wide + 0.139, -0.381, nose + 0.211),
        c(wide + 0.222, -0.248, -2.131),
        c(wide + 0.244, -0.137, -1.714),
      ],
      0.026,
      steelTone,
      M,
      9,
    );
    a.rod(
      c(wide - 0.083, -0.337, nose + 0.054),
      c(wide + 0.101, -0.336, nose + 0.067),
      0.027,
      amber,
      L,
    );
    a.cable(
      [
        c(0.215, -0.147, -0.584),
        c(0.497, 0.031, -0.976),
        c(0.572, 0.099, -1.487),
        c(wide - 0.05, 0.093, -1.447),
      ],
      0.032,
      brass,
      M,
    );
    a.cable(
      [
        c(0.174, -0.188, -0.681),
        c(0.392, -0.149, -1.297),
        c(0.492, -0.171, -2.017),
        c(wide, -0.219, -2.078),
      ],
      0.031,
      gunmetal,
      M,
    );
    // Long engine casing bridges the empty space below the tank.
    rail(
      [
        [0.171, -0.06, -1.51, 0.059, 0.109],
        [0.327, -0.143, -0.944, 0.119, 0.237],
        [0.339, -0.218, -0.491, 0.108, 0.269],
        [0.317, -0.344, 0.121, 0.076, 0.124],
      ],
      leather,
      M,
      0.571,
    );
    for (let i = 0; i < 5; i++) {
      const z = -1.077 + 0.116 * i;
      a.rod(
        c(0.435, -0.253, z),
        c(0.421, -0.073, z + 0.059),
        0.026,
        i % 2 ? steelTone : brass,
        M,
        0.028,
        7,
      );
    }
    a.cable(
      [
        c(0.252, -0.149, -1.16),
        c(0.4, -0.468, -0.787),
        c(0.246, -0.466, 0.024),
        c(0.271, -0.352, 0.602),
        c(0.371, -0.226, 0.913),
      ],
      0.028,
      brass,
      M,
    );
    for (let i = 0; i < 4; i++) {
      const x = 0.442 + i * 0.044;
      a.ring(c(x, 0.58, -0.862), 0.036, 0.004, steelTone, M, [s, 0, 0], 8);
    }
    a.rod(
      c(0.328, 0.424, -1.189),
      c(0.521, 0.491, -1.136),
      0.011,
      steelTone,
      M,
    );
    a.block(
      c(0.391, 0.595, -0.908),
      [0.084, 0.089, 0.111],
      gunmetal,
      M,
      [0, 0.09 * s, 0.21 * s],
      0.012,
    );
    a.block(
      c(0.391, 0.641, -0.899),
      [0.046, 0.012, 0.046],
      s === 1 ? red : cyan,
      L,
    );
    // Canted plates catch a thin moving reflection over the rear pods.
    rail(
      [
        [x + 0.082, 0.167, 1.633, 0.04, 0.05],
        [x + 0.169, 0.276, 1.954, 0.05, 0.083],
        [x + 0.271, 0.468, 2.409, 0.049, 0.119],
        [x + 0.296, 0.539, 2.539, 0.024, 0.044],
      ],
      base,
      S,
      0.514,
      12,
    );
    rail(
      [
        [x + 0.207, 0.361, 2.086, 0.034, 0.023],
        [x + 0.275, 0.536, 2.418, 0.043, 0.039],
        [x + 0.297, 0.566, 2.538, 0.016, 0.026],
      ],
      white,
      P,
      0.589,
      12,
    );
  }
  // Waxed tactical roll, retaining straps and a pressed tail bulkhead.
  a.shape(
    [
      [0, 0.289, 1.284, 0.209, 0.154],
      [0, 0.285, 1.521, 0.224, 0.151],
      [0, 0.264, 1.882, 0.189, 0.122],
      [0, 0.233, 2.424, 0.063, 0.071],
    ],
    gunmetal,
    M,
    0.52,
  );
  a.rod(
    [-0.406, 0.471, 1.118],
    [0.406, 0.471, 1.118],
    0.127,
    canvas,
    cloth,
    0.124,
    20,
  );
  for (const s of [-1, 1]) {
    a.rod(
      [s * 0.369, 0.471, 1.118],
      [s * 0.413, 0.471, 1.118],
      0.126,
      leather,
      hide,
      0.114,
      16,
    );
    a.rod(
      [s * 0.411, 0.471, 1.118],
      [s * 0.419, 0.471, 1.118],
      0.082,
      tan,
      cloth,
      0.077,
      12,
    );
    a.rod(
      [s * 0.214, 0.471, 1.118],
      [s * 0.277, 0.471, 1.118],
      0.134,
      leather,
      hide,
      0.134,
      16,
    );
    a.block(
      [s * 0.243, 0.568, 1.203],
      [0.091, 0.028, 0.071],
      brass,
      M,
      [0.671, 0, 0],
      0.006,
    );
    a.block(
      [s * 0.243, 0.58, 1.218],
      [0.048, 0.018, 0.036],
      black,
      hide,
      [0.671, 0, 0],
    );
    a.cable(
      [
        [s * 0.241, 0.56, 1.226],
        [s * 0.253, 0.381, 1.298],
        [s * 0.266, 0.366, 1.564],
        [s * 0.154, 0.31, 1.997],
      ],
      0.024,
      leather,
      hide,
    );
  }
  for (let j = 0; j < 6; j++) {
    a.block(
      [0, 0.438 - 0.013 * j, 1.484 + j * 0.087],
      [0.279 - 0.006 * j, 0.059, 0.053],
      j === 0 ? brass : steelTone,
      M,
      [-0.174, 0, 0],
    );
  }
  a.rod([0, 0.214, 2.317], [0, 0.229, 2.673], 0.098, gunmetal, M, 0.054, 12);
  a.rod([0, 0.229, 2.658], [0, 0.231, 2.703], 0.048, red, L, 0.044, 12);
  a.rod([0, 0.128, -1.984], [0, 0.159, -2.097], 0.119, gunmetal, M, 0.098, 14);
  a.rod([0, 0.159, -2.099], [0, 0.159, -2.133], 0.079, amber, L, 0.073, 14);
  a.ring([0, 0.159, -2.129], 0.089, 0.012, brass, M);
  a.bins[sand] = a.bins[S];
  a.bins[S] = { i: [] };
  const g = a.finish("Caldera");
  g.add(seatedPilot());
  return g;
}
function walker() {
  const core = new Forge();
  pilotChest(core, false);
  const root = new T.Group();
  root.name = "Surveyor";
  const pelvis = core.finish("Pelvis");
  pelvis.position.y = 0.963;
  root.add(pelvis);
  for (let s of [-1, 1]) {
    const arm = new Forge(),
      elbow = [0.03 * s, -0.303, -0.038],
      hand = [s * 0.014, -0.567, -0.137];
    upperArm(arm, s, [0, 0, 0], elbow);
    gauntlet(arm, elbow, hand);
    const reach = arm.finish("Sleeve" + s);
    reach.position.set(0.224 * s, 0.489, -0.02);
    pelvis.add(reach);
    const leg = new Forge(),
      knee = [0.013 * s, -0.445, 0];
    thigh(leg, s, [0, 0, 0], knee);
    const upper = leg.finish("Thigh" + s);
    upper.position.set(0.111 * s, 0, 0);
    pelvis.add(upper);
    const foot = new Forge();
    boot(foot, [0, 0, 0], [0.007 * s, -0.434, 0]);
    const shin = foot.finish("Shin" + s);
    shin.position.set(...knee);
    upper.add(shin);
  }
  return root;
}
function duplicate(key, factory, color) {
  if (!prototypes.has(key)) prototypes.set(key, factory());
  const model = prototypes.get(key).clone();
  const ink = materials()[key.startsWith("dust") ? patrol : P].clone();
  ink.color.set(/^#[0-9a-f]{6}$/i.test(color) ? color : "#ff6428");
  model.traverse((o) => {
    if (o.isMesh && o.material === materials()[P]) o.material = ink;
  });
  const flame = model.getObjectByName("Exhaust");
  if (flame) {
    flame.material = flame.material.clone();
    flame.material.addEventListener("dispose", () => ink.dispose());
  }
  return model;
}
export function makeWalker(color = "#ff6428") {
  return duplicate("walker", walker, color);
}
export function animateWalker(body, time, stride01 = 0) {
  const t = time * 8.46,
    stride = clamp(stride01),
    swing = sin(t),
    step = swing * stride;
  const pelvis = body.getObjectByName("Pelvis");
  if (!pelvis) return;
  pelvis.position.y =
    0.963 +
    0.004 * sin(time * 2.7) -
    0.025 * stride +
    0.031 * abs(swing) * stride;
  pelvis.rotation.set(-0.045 * stride, -0.113 * step, -0.027 * step, "YXZ");
  for (let s of [-1, 1]) {
    const hip = 0.51 * step * s;
    const shin = (0.051 + 0.646 * Math.max(0, cos(t) * s)) * stride;
    body.getObjectByName("Thigh" + s).rotation.x = hip + 0.33 * shin;
    body.getObjectByName("Shin" + s).rotation.x = -shin;
    body
      .getObjectByName("Sleeve" + s)
      .rotation.set(
        -s * step * 0.418 + 0.041,
        -s * 0.098,
        s * (0.064 + 0.021 * sin(time * 2.05)),
      );
  }
}
export function makeRide(planet, index = 0, color = "#ff6428") {
  const i = [0, 1, 2].includes(index) ? index : 0;
  const kind =
    planet === "dust" || planet === "caldera"
      ? "dust"
      : planet === "tide" || planet === "pelagos"
        ? "tide"
        : "fighter";
  if (kind === "fighter") return makeFighter(i, color);
  const g = duplicate(
    kind + i,
    () => (kind === "tide" ? submersible(i) : bike(i)),
    color,
  );
  g.userData.ride = kind;
  g.userData.airframe = i;
  animateRide(g, 0, 0.2);
  return g;
}
export function animateRide(group, time, thrust = 0.3, bank = 0) {
  animateFighter(group, time, thrust);
  if (group.userData.ride === "dust") {
    const pilot = group.getObjectByName("Rider");
    if (pilot?.visible) {
      const power = clamp(thrust);
      const lean = Math.max(-1, Math.min(1, bank * 1.67));
      const flutter =
        (0.224 + 0.739 * power) *
        (0.61 * sin(time * 8.13) +
          0.29 * sin(time * 12.69) +
          0.1 * cos(time * 17));
      for (const part of pilot.children) {
        const weights = part.morphTargetInfluences;
        if (!weights) continue;
        weights[0] = power + 0.021 * sin(time * 2.761);
        weights[1] = lean;
        weights[2] = flutter;
      }
    }
  }
}
export function disposeRide(group) {
  const gauge = group?.getObjectByName("Telemetry");
  if (gauge) {
    gauge.material.map.dispose();
    gauge.material.dispose();
    gauge.geometry.dispose();
  }
  const jet = group?.getObjectByName("Exhaust");
  if (jet) jet.material.dispose();
  else group?.getObjectByName("Livery")?.material.dispose();
}
function submersible(index) {
  const a = new Forge(),
    ray = index === 0,
    shark = index === 1,
    lab = index === 2;
  const pearlcoat = shark ? slate : pearl,
    keel = shark ? black : grey;
  const beam = lab ? 1.208 : shark ? 0.83 : 1.027,
    crown = lab ? 0.99 : shark ? 0.786 : 0.904;
  const bow = lab ? -3.151 : shark ? -3.728 : -3.446;
  const transom = shark ? 3.673 : 3.393;
  a.shape(
    [
      [0, -0.077, bow, 0.112, 0.119],
      [0, -0.086, bow + 0.251, 0.526, 0.266],
      [0, -0.058, -2.523, 0.81 * beam, 0.486],
      [0, -0.018, -1.647, beam, 0.762 * crown],
      [0, 0.001, -0.438, beam * 1.282, crown],
      [0, 0.008, 0.221, beam * 1.336, crown * 1.05],
      [0, 0.052, 1.332, beam * 1.062, crown * 0.895],
      [0, 0.103, 2.218, beam * 0.736, crown * 0.708],
      [0, 0.203, 2.954, 0.447, 0.443],
      [0, 0.276, transom, 0.164, 0.228],
    ],
    keel,
    S,
    0.914,
    24,
  );
  // Pressure hull rests above an exposed, dark keel.
  a.shape(
    [
      [0, -0.191, bow + 0.102, 0.224, 0.128],
      [0, -0.261, -2.872, 0.709, 0.213],
      [0, -0.352, -1.718, beam * 1.014, 0.435],
      [0, -0.417, -0.251, beam * 1.216, 0.593],
      [0, -0.374, 0.674, beam * 1.179, 0.588],
      [0, -0.21, 1.748, beam * 0.891, 0.482],
      [0, 0.023, 2.733, 0.466, 0.331],
    ],
    dark,
    S,
    0.86,
    22,
  );
  a.shape(
    [
      [0, -0.031, bow - 0.026, 0.103, 0.071],
      [0, 0.084, bow + 0.313, 0.497, 0.151],
      [0, 0.121, -2.633, 0.84 * beam, 0.226],
      [0, 0.196, -1.819, 1.029 * beam, 0.247],
      [0, 0.343, -0.51, 1.188 * beam, 0.382],
      [0, 0.384, 0.473, 1.221 * beam, 0.55],
      [0, 0.371, 1.276, beam * 1.008, 0.504],
      [0, 0.371, 2.298, 0.667 * beam, 0.363],
      [0, 0.333, 2.927, 0.41, 0.243],
      [0, 0.365, transom + 0.024, 0.154, 0.143],
    ],
    pearlcoat,
    S,
    0.73,
    24,
  );
  a.shape(
    [
      [0, 0.001, bow - 0.033, 0.104, 0.074],
      [0, 0.243, bow + 0.445, 0.21, 0.076],
      [0, 0.315, -2.496, 0.158, 0.068],
      [0, 0.331, -2.11, 0.142, 0.08],
    ],
    white,
    P,
  );
  a.shape(
    [
      [0, 0.672, -0.177, 0.193, 0.18],
      [0, 0.786, 0.627, 0.267, 0.194],
      [0, 0.721, 1.293, 0.234, 0.198],
      [0, 0.593, 2.331, 0.169, 0.149],
      [0, 0.423, transom, 0.132, 0.093],
    ],
    white,
    P,
    0.77,
  );
  // A broad, segmented observation dome set inside a layered sill.
  const z0 = lab ? -1.289 : shark ? -1.193 : -1.369;
  const height = lab ? 0.922 : shark ? 0.768 : 0.849,
    width = lab ? 1.043 : shark ? 0.797 : 0.921,
    depth = lab ? 1.173 : shark ? 1.36 : 1.289;
  const dome = (w, h, d, y, z, c, k) =>
    a.oval(
      [0, y, z0 + z],
      [w * width, h * height, d * depth],
      c,
      k,
      [-0.193, 0, 0],
      32,
    );
  dome(1.166, 0.874, 1.139, 0.248, 0.028, dark, M);
  dome(1.105, 0.962, 1.097, 0.296, 0.026, alloy, M);
  dome(1.071, 0.969, 1.056, 0.331, 0.011, black, M);
  dome(1.046, 1.016, 1.043, 0.362, 0, white, V);
  for (let u of [-0.614, 0.486]) {
    const arch = [];
    for (let i = 0; i <= 18; i++) {
      const angle = (-0.061 + (1.122 * i) / 18) * PI;
      const a0 = Math.sqrt(1 - u * u),
        h = 1.023 * height * sin(angle) * a0,
        z = depth * u * 1.048;
      arch.push([
        1.051 * width * cos(angle) * a0,
        0.362 + h * cos(-0.193) - z * sin(-0.193),
        z0 + z * cos(-0.193) + h * sin(-0.193),
      ]);
    }
    a.cable(arch, 0.026, black, M, 21, 6);
  }
  // Dorsal communications fairing and vented dive planes.
  a.shape(
    [
      [0, 0.671, 0.327, 0.258, 0.151],
      [0, 0.761, 1.027, 0.371, 0.211],
      [0, 0.744, 1.763, 0.307, 0.142],
      [0, 0.541, 2.533, 0.189, 0.116],
    ],
    pearlcoat,
    S,
    0.63,
  );
  if (shark) {
    a.shape(
      [
        [0, 0.575, 1.083, 0.837, 0.114],
        [0, 0.999, 1.361, 0.649, 0.097],
        [0, 1.739, 2.035, 0.311, 0.048],
        [0, 1.996, 2.443, 0.111, 0.022],
      ],
      dark,
      S,
      0.81,
      16,
      "y",
    );
    a.shape(
      [
        [0, 1.514, 1.879, 0.412, 0.068],
        [0, 1.861, 2.243, 0.211, 0.046],
        [0, 2.001, 2.469, 0.087, 0.024],
      ],
      white,
      P,
      0.652,
      16,
      "y",
    );
    a.rod([0, 2.007, 2.398], [0, 2.013, 2.562], 0.018, cyan, L);
  } else {
    a.shape(
      [
        [0, 0.633, 1.782, 0.591, 0.128],
        [0, 1.012, 2.118, 0.49, 0.087],
        [0, 1.337, 2.74, 0.248, 0.051],
        [0, 1.422, 2.957, 0.082, 0.022],
      ],
      pearlcoat,
      S,
      0.79,
      16,
      "y",
    );
    a.shape(
      [
        [0, 1.143, 2.496, 0.341, 0.083],
        [0, 1.357, 2.761, 0.232, 0.053],
        [0, 1.426, 2.966, 0.072, 0.032],
      ],
      white,
      P,
      0.767,
      16,
      "y",
    );
  }
  if (lab) {
    a.rod([0, 0.851, 0.714], [0, 1.472, 0.811], 0.072, slate, M, 0.057);
    a.oval([0, 1.491, 0.805], [0.159, 0.088, 0.319], pearl, S, [-0.056, 0, 0]);
    a.ring([0, 1.528, 0.808], 0.112, 0.024, amber, L, [0, 1, 0]);
    a.block([0, 1.482, 0.487], [0.123, 0.059, 0.028], cyan, L);
  }
  a.rod(
    [0, 0.293, transom - 0.114],
    [0, 0.296, transom + 0.056],
    0.171,
    dark,
    M,
    0.157,
    16,
  );
  a.ring([0, 0.297, transom + 0.054], 0.113, 0.027, cyan, L);
  a.plume(0, 0.297, transom + 0.064, 0.571, 1, cyan);
  for (let s of [-1, 1]) {
    const c = (x, y, z) => [x * s, y, z];
    const rail = (points, col, k, power = 0.67, n = 16) =>
      a.shape(
        points.map(([x, y, z, w, h]) => [s * x, y, z, w, h]),
        col,
        k,
        power,
        n,
      );
    const fin = (points, col, k, power = 0.79) => {
      const rows = points.map(([x, y, z, w, h]) => [x * s, y, z, w, h]);
      a.shape(s < 0 ? rows.reverse() : rows, col, k, power, 16, "x");
    };
    // Broad rays, narrow scythes and the cargo configuration use the same
    // pressure vessel but different hydrofoil plans and propulsor mounts.
    const tip = ray ? 3.564 : shark ? 3.247 : 3.071;
    const reach = ray ? 1.938 : shark ? 2.894 : 2.271;
    const rise = ray ? 0.453 : shark ? 0.221 : 0.054;
    fin(
      [
        [0.569, 0.044, -0.039, 1.82, 0.33],
        [1.121, 0.057, 0.167, 1.521, 0.279],
        [1.788, 0.027, 0.668, 1.214, 0.172],
        [2.523, 0.028, 1.303, 0.762, 0.113],
        [tip - 0.346, rise * 0.435, reach - 0.272, 0.467, 0.078],
        [tip, rise, reach, 0.128, 0.021],
      ],
      pearlcoat,
      S,
    );
    fin(
      [
        [1.013, -0.106, 0.215, 1.483, 0.219],
        [1.724, -0.094, 0.627, 1.013, 0.177],
        [2.351, -0.128, 1.133, 0.599, 0.095],
        [tip - 0.054, rise - 0.023, reach, 0.151, 0.021],
      ],
      dark,
      S,
    );
    fin(
      [
        [0.921, 0.071, -1.119, 0.229, 0.072],
        [1.651, 0.097, -0.368, 0.234, 0.117],
        [2.239, 0.057, 0.369, 0.177, 0.104],
        [tip - 0.428, rise * 0.393, reach - 0.645, 0.156, 0.074],
        [tip + 0.013, rise + 0.016, reach - 0.025, 0.091, 0.031],
      ],
      white,
      P,
    );
    if (!lab) {
      fin(
        [
          [1.756, 0.066, 0.184, 0.076, 0.056],
          [2.109, 0.121, 0.542, 0.073, 0.093],
          [tip - 0.174, rise * 0.756, reach - 0.083, 0.081, 0.043],
        ],
        white,
        P,
      );
    }
    a.oval(c(tip, rise, reach), [0.041, 0.051, 0.172], grey, M);
    a.rod(
      c(tip, rise + 0.016, reach + 0.103),
      c(tip, rise + 0.024, reach + 0.197),
      0.028,
      s > 0 ? cyan : red,
      L,
    );
    a.plume(s * tip, rise + 0.019, reach + 0.209, 0.389, 0, s > 0 ? cyan : red);
    // Tail stabilizers and the gold-trimmed sensor ribbon.
    fin(
      [
        [0.129, 0.226, 2.46, 0.672, 0.125],
        [0.891, 0.189, 2.729, 0.437, 0.079],
        [1.517, 0.34, 3.349, 0.187, 0.041],
        [1.71, 0.497, 3.614, 0.093, 0.017],
      ],
      pearlcoat,
      S,
    );
    fin(
      [
        [0.762, 0.247, 2.767, 0.107, 0.068],
        [1.552, 0.403, 3.412, 0.093, 0.041],
        [1.713, 0.51, 3.61, 0.083, 0.023],
      ],
      white,
      P,
    );
    rail(
      [
        [0.286, -0.021, bow + 0.107, 0.067, 0.067],
        [0.757 * beam, 0.097, -2.662, 0.123, 0.119],
        [1.057 * beam, 0.097, -1.724, 0.112, 0.157],
        [1.267 * beam, 0.168, -0.746, 0.128, 0.214],
        [1.31 * beam, 0.133, 0.168, 0.069, 0.083],
      ],
      white,
      P,
    );
    a.cable(
      [
        c(0.407, 0.08, bow + 0.168),
        c(0.727 * beam, 0.148, -2.685),
        c(1.014 * beam, 0.21, -1.837),
        c(1.21 * beam, 0.264, -0.923),
      ],
      0.026,
      cyan,
      L,
      18,
    );
    a.cable(
      [
        c(0.418, 0.189, -2.669),
        c(0.79 * width, 0.357, -2.228),
        c(width * 1.026, 0.523, z0),
        c(0.792 * width, 0.728, -0.365),
      ],
      0.054,
      dark,
      M,
      18,
    );
    // Clustered deep water lamps and maneuvering ports.
    const xlight = lab ? 0.611 : 0.531;
    a.oval(c(xlight, -0.187, bow + 0.311), [0.216, 0.154, 0.298], dark, M);
    a.rod(
      c(xlight, -0.167, bow + 0.133),
      c(xlight, -0.164, bow + 0.033),
      0.134,
      ironBlue,
      M,
      0.128,
      14,
    );
    a.rod(
      c(xlight, -0.164, bow + 0.043),
      c(xlight, -0.164, bow + 0.017),
      0.107,
      cyan,
      L,
      0.092,
      14,
    );
    a.plume(s * xlight, -0.164, bow, 0.812, 0, cyan);
    if (lab) {
      a.rod(
        c(0.921, -0.476, -1.573),
        c(0.951, -0.426, -2.674),
        0.146,
        grey,
        M,
        0.186,
        14,
      );
      a.rod(
        c(0.951, -0.426, -2.63),
        c(0.951, -0.457, -2.817),
        0.161,
        black,
        M,
        0.159,
        14,
      );
      a.rod(
        c(0.951, -0.457, -2.812),
        c(0.954, -0.466, -2.864),
        0.126,
        amber,
        L,
        0.116,
        14,
      );
      a.plume(s * 0.954, -0.467, -2.911, 0.684, 0, amber);
    }
    const x = lab ? 1.869 : shark ? 1.311 : 1.609,
      r = lab ? 0.55 : shark ? 0.378 : 0.465;
    const z = lab ? 2.349 : shark ? 2.564 : 2.301;
    const h = lab ? 0.086 : shark ? 0.159 : 0.045;
    a.rod(
      c(x, h, z - 1.6),
      c(x, h, z - 0.407),
      r * 1.084,
      black,
      M,
      r * 1.358,
      22,
    );
    rail(
      [
        [x - 0.198, h - 0.046, -0.831, 0.154, 0.164],
        [x - 0.127, h, -0.427, r * 0.941, r * 0.924],
        [x, h, 0.386, r * 1.291, r * 1.243],
        [x, h, 1.23, r * 1.447, r * 1.394],
        [x, h, z - 0.212, r * 1.282, r * 1.291],
      ],
      pearlcoat,
      S,
      0.977,
      20,
    );
    rail(
      [
        [x - 0.233, h + 0.129, -0.826, 0.092, 0.057],
        [x - 0.131, h + r * 0.818, -0.481, 0.144, 0.132],
        [x, h + r * 1.147, 0.378, 0.174, 0.126],
        [x, h + r * 1.293, 1.209, 0.208, 0.124],
        [x, h + r * 1.25, z - 0.228, 0.128, 0.063],
      ],
      white,
      P,
      0.708,
    );
    a.ring(c(x, h, z - 0.324), 1.221 * r, r * 0.178, white, P, [0, 0, 1], 28);
    a.ring(c(x, h, z - 0.189), r * 1.256, r * 0.072, grey, M, [0, 0, 1], 28);
    a.ring(c(x, h, z - 0.101), r * 1.243, r * 0.043, cyan, L, [0, 0, 1], 28);
    jet(a, x * s, h, z, r, true);
    for (let i = 0; i < 5; i++) {
      const u = 0.623 + i * 0.144;
      a.rod(
        c(x + r * 0.732, h + r * 0.993, u),
        c(x + r * 0.976, h + r * 0.817, u + 0.058),
        0.034,
        dark,
        M,
        0.024,
        6,
      );
    }
    // Body-mounted lift inlets behind the viewport.
    rail(
      [
        [0.342, 0.784, 0.208, 0.11, 0.061],
        [0.533, 0.866, 0.823, 0.183, 0.092],
        [0.485, 0.762, 1.31, 0.197, 0.082],
        [0.403, 0.626, 1.971, 0.137, 0.067],
      ],
      dark,
      S,
    );
    for (let j = 0; j < 7; j++) {
      const y = 0.947 - j * 0.029,
        u = 0.81 + j * 0.128;
      a.rod(
        c(0.39, y, u),
        c(0.646, y - 0.031, u + 0.077),
        0.033,
        grey,
        M,
        0.025,
        5,
      );
    }
  }
  return a.finish("Pelagos");
}

function handlebars() {
  const a = new Forge();
  a.shape(
    [
      [0, -0.477, -1.693, 0.06, 0.035],
      [0, -0.417, -1.281, 0.206, 0.041],
      [0, -0.433, -0.913, 0.342, 0.071],
      [0, -0.526, -0.638, 0.369, 0.115],
    ],
    black,
    S,
    0.53,
  );
  a.shape(
    [
      [0, -0.461, -1.642, 0.044, 0.035],
      [0, -0.403, -1.283, 0.182, 0.047],
      [0, -0.396, -1.051, 0.275, 0.047],
      [0, -0.432, -0.826, 0.312, 0.023],
    ],
    white,
    P,
    0.599,
  );
  a.block(
    [0, -0.501, -0.689],
    [0.529, 0.271, 0.126],
    black,
    S,
    [-0.39, 0, 0],
    0.039,
  );
  a.block(
    [0, -0.474, -0.641],
    [0.494, 0.203, 0.073],
    slate,
    M,
    [-0.39, 0, 0],
    0.023,
  );
  a.block(
    [0, -0.452, -0.612],
    [0.471, 0.167, 0.031],
    black,
    S,
    [-0.39, 0, 0],
    0.016,
  );
  a.block(
    [0, -0.352, -0.723],
    [0.47, 0.027, 0.206],
    dark,
    S,
    [-0.22, 0, 0],
    0.016,
  );
  a.block(
    [0, -0.337, -0.683],
    [0.395, 0.009, 0.042],
    ironBlue,
    M,
    [-0.22, 0, 0],
  );
  a.rod([0, -0.713, -0.302], [0, -0.638, -0.62], 0.082, ironBlue, M, 0.086, 20);
  for (let s of [-1, 1]) {
    const c = (x, y, z) => [x * s, y, z];
    const grip = c(0.516, -0.357, -0.652);
    a.cable(
      [
        c(0.074, -0.57, -0.636),
        c(0.198, -0.518, -0.719),
        c(0.328, -0.39, -0.684),
        c(0.442, -0.353, -0.655),
        c(0.687, -0.356, -0.607),
      ],
      0.031,
      alloy,
      M,
    );
    a.cable(
      [
        c(0.119, -0.592, -0.622),
        c(0.273, -0.505, -0.683),
        c(0.373, -0.314, -0.773),
        c(0.517, -0.344, -0.784),
      ],
      0.012,
      black,
      M,
    );
    a.cable(
      [
        c(0.119, -0.513, -0.642),
        c(0.267, -0.534, -0.633),
        c(0.386, -0.386, -0.701),
        c(0.494, -0.348, -0.687),
      ],
      0.011,
      bronze,
      M,
    );
    a.rod(
      c(0.392, -0.355, -0.681),
      c(0.678, -0.356, -0.602),
      0.046,
      black,
      M,
      0.046,
      16,
    );
    a.rod(
      c(0.644, -0.354, -0.609),
      c(0.682, -0.357, -0.601),
      0.059,
      slate,
      M,
      0.057,
      16,
    );
    a.rod(
      c(0.672, -0.354, -0.602),
      c(0.688, -0.356, -0.599),
      0.057,
      white,
      P,
      0.058,
      16,
    );
    a.rod(
      c(0.334, -0.379, -0.681),
      c(0.415, -0.356, -0.674),
      0.067,
      dark,
      M,
      0.077,
      12,
    );
    a.block(
      c(0.364, -0.344, -0.613),
      [0.068, 0.114, 0.061],
      dark,
      S,
      [-0.27, -0.212 * s, 0],
      0.012,
    );
    a.block(
      c(0.364, -0.319, -0.578),
      [0.043, 0.017, 0.024],
      s > 0 ? red : cyan,
      L,
      null,
      0.004,
    );
    for (let i = 0; i < 2; i++)
      a.block(
        c(0.364, -0.354 - i * 0.025, -0.586),
        [0.041, 0.014, 0.021],
        grey,
        M,
      );
    // Brush guards, hand levers and five armored fingers.
    a.cable(
      [
        c(0.38, -0.348, -0.72),
        c(0.447, -0.293, -0.82),
        c(0.613, -0.269, -0.796),
        c(0.738, -0.314, -0.656),
        c(0.67, -0.356, -0.611),
      ],
      0.019,
      ironBlue,
      M,
      14,
    );
    a.shape(
      [
        [0.409 * s, -0.308, -0.989, 0.061, 0.031],
        [0.55 * s, -0.279, -0.911, 0.142, 0.051],
        [0.677 * s, -0.286, -0.777, 0.117, 0.052],
        [0.733 * s, -0.321, -0.618, 0.031, 0.034],
      ],
      white,
      P,
      0.57,
    );
    const wrist = c(0.441, -0.541, -0.352);
    gauntlet(a, wrist, grip);
    a.oval(
      grip,
      [0.109, 0.087, 0.094],
      dark,
      S,
      [-0.41, 0.138 * s, 0.072 * s],
      16,
    );
    a.block(
      c(0.526, -0.292, -0.647),
      [0.142, 0.042, 0.087],
      slate,
      M,
      [-0.177, -0.256 * s, 0],
      0.017,
    );
    a.block(
      c(0.536, -0.269, -0.653),
      [0.073, 0.011, 0.036],
      white,
      P,
      [-0.177, -0.256 * s, 0],
      0.008,
    );
    for (let j = 0; j < 4; j++) {
      const x = 0.468 + j * 0.037;
      a.rod(
        c(x, -0.297, -0.67 + 0.009 * j),
        c(x, -0.353, -0.751 + 0.009 * j),
        0.023,
        black,
        S,
        0.019,
      );
      a.rod(
        c(x, -0.292, -0.679 + 0.009 * j),
        c(x, -0.31, -0.711 + 0.009 * j),
        0.018,
        grey,
        M,
        0.017,
      );
    }
    a.rod(
      c(0.469, -0.378, -0.626),
      c(0.438, -0.342, -0.652),
      0.032,
      black,
      S,
      0.028,
    );
    // Fairing beneath the short windscreen.
    a.cable(
      [
        c(0.041, -0.389, -1.369),
        c(0.243, -0.399, -1.024),
        c(0.342, -0.491, -0.657),
      ],
      0.019,
      ironBlue,
      M,
    );
    a.cable(
      [
        c(0.15, -0.397, -1.181),
        c(0.254, -0.406, -1.025),
        c(0.311, -0.438, -0.891),
      ],
      0.012,
      cyan,
      L,
    );
    for (let j = 0; j < 3; j++) {
      a.rod(
        c(0.236, -0.5 + j * 0.042, -0.612 - j * 0.019),
        c(0.235, -0.496 + j * 0.042, -0.603 - j * 0.019),
        0.008,
        grey,
        M,
        0.007,
        7,
      );
    }
  }
  return a.finish("Bars");
}
export function makeBars(color = "#ff6428") {
  const bars = duplicate("bars", handlebars, color);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const gauge = new T.Mesh(
    new T.PlaneGeometry(0.411, 0.145),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  gauge.name = "Telemetry";
  gauge.rotation.x = -0.39;
  gauge.position.set(0, -0.439, -0.591);
  bars.position.y = 0.082;
  bars.add(gauge);
  animateBars(bars, 0);
  return bars;
}
export function animateBars(bars, time, speed, energy = 100, bank = 0) {
  if (!bars) return;
  bars.rotation.z = bank * 0.092;
  const gauge = bars.getObjectByName("Telemetry");
  if (!gauge) return;
  const stamp = Math.floor(time * 15) + (Number.isFinite(speed) ? 0.5 : 0);
  if (gauge.userData.last === stamp) return;
  gauge.userData.last = stamp;
  const map = gauge.material.map,
    ctx = map.image.getContext("2d");
  ctx.fillStyle = "#06131e";
  ctx.fillRect(0, 0, 512, 192);
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i / 24 < clamp(energy / 100) ? "#6cf1d8" : "#1c3446";
    ctx.fillRect(22 + i * 19.7, 151, 15, 12);
  }
  ctx.textAlign = "center";
  ctx.font = "bold 60px Arial";
  if (!Number.isFinite(speed)) {
    ctx.fillStyle = "#ddf8ff";
    ctx.fillText("APOGEE", 256, 111);
  } else {
    ctx.font = "800 106px monospace";
    ctx.fillStyle = "#eaf9ff";
    ctx.fillText(Math.round(Math.max(speed, 0)), 232, 114);
    ctx.font = "bold 36px monospace";
    ctx.fillStyle = "#76dfff";
    ctx.fillText("M/S", 381, 111);
    ctx.fillStyle = "#193c4b";
    ctx.fillRect(24, 18, 464, 8);
    ctx.fillStyle = "#6cd8ff";
    ctx.fillRect(24, 18, 464 * clamp(speed / 100), 8);
  }
  map.needsUpdate = true;
}
