import * as T from "three";
import { caravan } from "./caravan.js";

// Eroded sandstone basin. One mesh per tile includes dunes, talus, towers,
// and arches. Quantized tile coordinates seed all surface features.
const TAU = Math.PI * 2,
  tileSize = 256,
  reach = 3,
  mapSize = 768,
  span = 1280;
const sunAxis = new T.Vector3(0.242, 0.301, -0.929).normalize();
const clamp = (t) => Math.min(1, Math.max(0, t));
function smooth(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
function rng(seed) {
  let s = seed | 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const route = [
  [8, 26, -124],
  [42, 37, -239],
  [24, 47, -355],
  [-20, 51, -472],
  [-54, 40, -579],
  [-43, 28, -712],
  [-2, 22, -840],
  [34, 33, -967],
  [68, 47, -1084],
  [37, 58, -1206],
  [-8, 40, -1320],
  [-45, 30, -1456],
  [-13, 22, -1596],
  [18, 16, -1728],
];
function course(z) {
  let x = 0,
    prev = 0;
  for (let [cx, , cz] of route) {
    if (z >= cz) return x + (cx - x) * clamp((z - prev) / (cz - prev));
    x = cx;
    prev = cz;
  }
  return x;
}

// Seamless multi-scale noise, packed once for the rock, sand and sky shaders.
function grain(seed) {
  const n = 512,
    random = rng(seed),
    data = new Uint8Array(n * n * 4),
    sum = new Float32Array(n * n);
  let weight = 1,
    total = 0;
  for (let side = 4; side <= n; side *= 2) {
    total += weight;
    const field = Float32Array.from({ length: side * side }, random);
    for (let i = 0; i < n; i++) {
      const v = (i * side) / n,
        j = v | 0,
        sy = smooth(v - j),
        top = j * side,
        bot = ((j + 1) % side) * side;
      for (let k = 0; k < n; k++) {
        const u = (k * side) / n,
          p = u | 0,
          q = (p + 1) % side,
          sx = smooth(u - p);
        const a = field[top + p] * (1 - sx) + field[top + q] * sx,
          b = field[bot + p] * (1 - sx) + field[bot + q] * sx;
        const id = i * n + k;
        sum[id] += (a * (1 - sy) + b * sy) * weight;
        if (side === 32) data[id * 4 + 1] = Math.round((255 * sum[id]) / total);
        if (side === 128)
          data[id * 4 + 2] = Math.round((255 * sum[id]) / total);
      }
    }
    weight *= 0.72;
  }
  for (let i = 0; i < sum.length; i++) {
    data[i * 4] = Math.round((255 * sum[i]) / total);
    data[i * 4 + 3] = Math.floor(random() * 256);
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const atmosphere = `
uniform sampler2D grain;
uniform vec3 sunAxis;
uniform float time;
vec3 air(vec3 d){
  float e=max(d.y,0.);
  float a=max(dot(d,sunAxis),0.);
  vec3 horizon=mix(vec3(.581,.277,.254),vec3(.964,.542,.238),a*a*a);
  vec3 zenith=mix(vec3(.025,.092,.164), vec3(.009,.028,.079),smoothstep(.15,.83,e));
  vec3 c=mix(zenith,horizon,exp(-e*6.7));
  c+=vec3(.312,.115,.043)*pow(a,13.)+vec3(.914,.493,.137)*pow(a,63.);
  return c;
}
`;

const skyFragment =
  atmosphere +
  `
varying vec3 direction;
void main(){
  vec3 d=normalize(direction);
  float e=max(.0,d.y), a=max(0.,dot(d,sunAxis));
  vec3 col=air(d);
  vec2 uv=d.xz/(e+.03);
  vec2 w=uv*vec2(.056,.18)+time*vec2(.00067,.00005);
  float cloud=texture2D(grain,w+texture2D(grain,w*.41).rg*.28).r;
  cloud+=.24*(texture2D(grain,w*3.).r-.48);
  float cirrus=smoothstep(.53,.73,cloud)*smoothstep(.04,.25,e);
  col=mix(col,vec3(1.,.74,.56),cirrus*(.29+.29*a));
  // A pale, distant crescent seen through the high atmosphere.
  vec3 moon=normalize(vec3(-.36,.409,-1.));
  vec2 delta=vec2(dot(d,normalize(cross(moon,vec3(0.,1.,0.)))),dot(d,normalize(cross(normalize(cross(moon,vec3(0.,1.,0.))),moon))))/.131;
  float r=dot(delta,delta);
  vec3 n=vec3(delta,sqrt(max(0.,1.-r)));
  float cres=max(0.,dot(n,normalize(vec3(1.,.14,-.38))));
  col+=vec3(.59,.532,.476)*cres*(.55+texture2D(grain,delta*.26).r)*(1.-smoothstep(.978,1.,r));
  // Distant ridges merge into the airborne dust at the outer tile boundary.
  vec2 axis=normalize(d.xz+vec2(.00001));
  for(int i=0;i<3;i++){
    float s=float(i);
    vec2 sampleUV=axis*(.53+s*.19)+s*.321;
    float peak=texture2D(grain,sampleUV).r*.29+texture2D(grain,sampleUV*4.4).r*.039-.062-s*.022;
    float ridge=(1.-smoothstep(peak-.002,peak+.002,d.y))*smoothstep(.007,.061,d.y);
    col=mix(col,mix(vec3(.26,.12,.17),vec3(.72,.248,.086),pow(a,3.)),ridge*(.2+.07*s));
  }
  col+=vec3(1.,.95,.644)*(1.-smoothstep(.061,.0625,length(d-sunAxis)))*3.;
  col+=vec3(.5,.201,.066)*exp(-length(d-sunAxis)*10.)*smoothstep(.003,.084,e);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`;

const groundFragment =
  atmosphere +
  `
varying vec3 p;
varying vec3 N;
varying vec3 strata;
uniform sampler2D penumbra;
uniform vec2 shadowOrigin;
float shadowSample(vec2 uv,float h) {
  return smoothstep(-3.,12.,texture2D(penumbra,uv).r*255.-16.-h);
}
float visibility(vec2 uv,float y){
  const vec2 q=vec2(1.24,.41)/${mapSize}.;
  float a=shadowSample(uv,y)*1.25;
  a+=shadowSample(uv+q,y)+shadowSample(uv-q,y);
  a+=shadowSample(uv+vec2(-q.y,q.x),y)+shadowSample(uv+vec2(q.y,-q.x),y);
  return 1.-a*.19047619;
}
void main(){
  vec3 rel=p-cameraPosition;
  float dist=length(rel);
  vec3 d=rel/max(.001,dist);
  vec3 n=normalize(N);
  vec2 st=p.xz+vec2(.814,.438)*p.y;
  vec4 coarse=texture2D(grain,st*.009);
  vec4 fine=texture2D(grain,st*.057);
  vec4 grit=texture2D(grain,st*.431);
  vec4 erosion=texture2D(grain,vec2(p.x+p.z,p.y*.18+coarse.g*3.)*.075);
  vec4 fractures=texture2D(grain,vec2(p.x-p.z,p.y*.41+fine.g)*.125+vec2(0.,grit.r*.065));
  float stone=strata.x,ao=strata.y;
  // Sloping mineral deposits with cross-cutting pale beds and darker seams.
  float height=p.y+p.x*.036+sin(p.z*.042)*1.25+coarse.g*4.8+fine.r*1.24+grit.r*.284;
  float layer=texture2D(grain,vec2(.38,height*.023)).b;
  float bed=sin(height*.597+coarse.b*3.2)+sin(height*.226);
  float gullies=min(1.,abs(erosion.b-.5)*8.+.09);
  float cracks=smoothstep(.03,.087,abs(fractures.r-.45)+max(.0,.526-erosion.b));
  float seam=smoothstep(.33,.51,layer);
  float line=smoothstep(.38,.74,sin(height*4.73+fine.r*3.6));
  float bands=mix(1.,seam,smoothstep(.16,.78,stone))*.15 + .85;
  vec3 rock=mix(vec3(.266,.055,.021),vec3(.816,.278,.078),smoothstep(-1.35,1.14,bed)*.41+layer*.59);
  rock=mix(rock,vec3(.9,.524,.245),smoothstep(1.21,1.84,bed)*.39);
  float farDetail=1.-smoothstep(83.,255.,dist);
  rock*=bands*(.63+.52*fine.r+.168*line*farDetail);
  rock*=mix(.78+.46*erosion.r,.481+.493*erosion.r+.184*cracks+.18*gullies,farDetail);
  // Thin bedding and narrow iron-rich deposits cut through the wider beds.
  float shale=sin(height*2.35+fine.g*4.8);
  float shelf=smoothstep(.57,.98,shale)*(1.-smoothstep(.97,1.,shale));
  float vein=smoothstep(.80,.99,cos(height*1.13+erosion.b*4.));
  rock*=1.+farDetail*(shelf*.23-vein*.31+.13*(fractures.b-.5));
  rock+=vec3(.14,.07,.029)*shelf*smoothstep(.38,.57,erosion.r)*farDetail;
  // Wind folds the fine ripples around larger crescents. Mipmapped grain
  // and a footprint filter prevent the bright crests from strobing at speed.
  float phase=p.x*1.64+p.z*4.46+coarse.g*41.+fine.b*5.7+sin(p.x*.62+fine.g*3.);
  float wave=sin(phase)+.26*sin(phase*2.+.91);
  float ripples=(1.-smoothstep(.6,2.7,fwidth(phase)))*(.31+.69*smoothstep(.32,.68,coarse.b));
  float grains=texture2D(grain,st*.032).a-.5;
  float relief=(.38*line+.25*seam+.39*gullies+.75*cracks+grit.r*1.29+.5*shelf-.23*vein)*stone*farDetail;
  relief+=(1.-stone)*(.32*wave*ripples+.23*grains+.54*grit.b)*farDetail;
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(relief)*a+dFdy(relief)*b;
  n=normalize(max(abs(det),.00001)*n-.062*sign(det)*grad);
  vec3 sand=mix(vec3(.421,.104,.028),vec3(1.056,.596,.288),coarse.r*.65+fine.g*.35);
  sand*=1.+wave*ripples*.132+grains*.42*farDetail;
  sand=mix(sand,sand*vec3(.44,.33,.31),smoothstep(.22,.41,grains)*.72);
  vec3 base=mix(sand,rock,stone)*strata.z;
  base*=.69+.38*coarse.r+.18*fine.b+(grit.r+grit.a-1.)*.37*farDetail;
  vec2 suv=(p.xz-p.y*sunAxis.xz/sunAxis.y-shadowOrigin)/${span}.+.5;
  float lit=visibility(suv+(grit.rg-.5)*.0032,p.y+stone*5.);
  lit=mix(lit,1.,smoothstep(.397,.493,max(abs(suv.x-.5),abs(suv.y-.5))));
  float diff=max(dot(n,sunAxis)+.105+(fine.r-.5)*.24,0.);
  vec3 bounce=vec3(.192,.259,.488)*(.56+.58*max(.0,n.y))+vec3(.158,.103,.072)*max(.0,1.-n.y);
  vec3 direct=vec3(2.,1.52,1.01)*diff*lit;
  vec3 col=base*(bounce+direct)*ao;

  float dust=1.-exp(-dist*.00186*exp(-max(.0,p.y)*.0046));
  dust*=.47+.53*smoothstep(25.,260.,dist);
  float haze=mix(dust,1.,smoothstep(370.,740.,dist));
  col=mix(col,air(d),haze);

  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`;

// Occlusion atlas. Orthographically project eroded slices along the sun axis
// whenever a tile is crossed, avoiding an extra shadow render on each frame.
function occlusion() {
  const data = new Uint8Array(mapSize * mapSize);
  const texture = new T.DataTexture(data, mapSize, mapSize, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  const origin = new T.Vector2();
  const scale = mapSize / span,
    u = sunAxis.x / sunAxis.y,
    v = sunAxis.z / sunAxis.y;
  function refresh(tiles, x, z) {
    data.fill(0);
    origin.set(x, z);
    for (let tile of tiles)
      for (let [px, py, pz, rx, rz] of tile.cast) {
        const a = mapSize * 0.5 + (px - u * py - x) * scale,
          b = mapSize * 0.5 + (pz - v * py - z) * scale;
        const w = rx * scale,
          h = rz * scale,
          level = Math.floor(py + 16);
        if (a + w < 0 || b + h < 0 || a - w >= mapSize || b - h >= mapSize)
          continue;
        for (
          let j = Math.max(0, Math.ceil(b - h));
          j <= Math.min(mapSize - 1, b + h);
          j++
        ) {
          const y = (j - b) / h,
            d = Math.sqrt(1 - y * y) * w;
          let start = j * mapSize + Math.max(0, Math.ceil(a - d)),
            end = j * mapSize + Math.min(mapSize - 1, a + d);
          for (let i = start; i <= end; i++)
            if (data[i] < level) data[i] = level;
        }
      }
    texture.needsUpdate = true;
  }
  return { texture, origin, refresh };
}

function makeTile(ix, iz, seed, dress, height, surface) {
  const ox = ix * tileSize,
    oz = iz * tileSize;
  const rand = rng(seed ^ Math.imul(ix, 303917) ^ Math.imul(iz, 713113));
  const vertices = [],
    channels = [],
    indices = [],
    cast = [],
    solids = [];
  function vertex(x, y, z, stone, ao, tint) {
    vertices.push(x, y, z);
    channels.push(stone, ao, tint);
  }
  function connect(start, count, segments, wrap = true) {
    const row = wrap ? count : count + 1;
    for (let i = 0; i < segments; i++)
      for (let j = 0; j < count; j++) {
        const a = start + i * row + j,
          c = start + i * row + ((j + 1) % row);
        indices.push(a, a + row, c, c, a + row, c + row);
      }
  }
  const steps = 32;
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= steps; j++) {
      const x = ox + (j * tileSize) / steps,
        z = oz + (i * tileSize) / steps;
      vertex(x, height(x, z), z, 0, 1, 1);
    }
  connect(0, steps, steps, false);

  function cliff(x, z, r, d, h, kind) {
    const start = vertices.length / 3,
      base = height(x, z);
    const count = [5, 11, 22][kind];
    const sides =
      kind === 2
        ? [
            [-0.15, 1.22],
            [0.031, 1.17],
            [0.145, 0.98],
            [0.21, 0.86],
            [0.244, 0.862],
            [0.278, 0.789],
            [0.47, 0.779],
            [0.491, 0.75],
            [0.56, 0.761],
            [0.588, 0.724],
            [0.85, 0.702],
            [0.914, 0.685],
            [0.933, 0.711],
            [0.978, 0.685],
            [1, 0.59],
            [1.019, 0.002],
          ]
        : kind === 1
          ? [
              [-0.19, 1.27],
              [0.11, 1.062],
              [0.22, 0.854],
              [0.64, 0.745],
              [0.78, 0.681],
              [0.909, 0.683],
              [0.989, 0.56],
              [1, 0.003],
            ]
          : [
              [-0.67, 1.27],
              [0.67, 0.66],
              [1, 0.01],
            ];
    const lean = rand() * 0.401 - 0.2,
      power = 0.54 + rand() * 0.41,
      tint = 0.63 + rand() * 0.54;
    const wave = rand() * 6.28,
      flute = rand() * 6.28,
      profile = kind === 2 ? 0.253 * Math.sin(x + z) : 0;
    const angles = Array.from({ length: count }, (_, j) => {
      const a = ((j + 0.38 * rand()) * TAU) / count;
      const flatten = (v) => Math.sign(v) * Math.pow(Math.abs(v), power);
      const sc =
        0.81 +
        0.154 * rand() +
        Math.sin(3 * a + wave) * 0.12 +
        Math.sin(7 * a + flute) * 0.126;
      return [
        flatten(Math.cos(a)) * sc,
        flatten(Math.sin(a)) * sc,
        (rand() - 0.5) * 0.043,
      ];
    });
    let ground = base;
    for (let [t, scale] of sides) {
      const cy = base + h * t,
        rr = scale * (0.959 + 0.079 * rand() + profile * Math.sin(t * 5));
      const center = x + lean * r * t;
      for (let [u, v, jitter] of angles) {
        const x1 = center + r * u * (rr + rand() * 0.051),
          z1 = z + d * v * (rr + rand() * 0.043);
        let y = cy + (jitter + 0.026 * u - 0.024 * v + rand() * 0.009) * h;
        if (t <= 0) y = Math.min(ground - (kind === 0 ? 0.81 : 4), y);
        const ao = clamp(0.646 + t * 0.58) * (0.89 + rand() * 0.115);
        vertex(x1, y, z1, 0.82 + 0.18 * clamp(t * 10), ao, tint);
      }
    }
    connect(start, count, sides.length - 1);
    if (kind === 0 && h < 2.8) return;
    const levels = Math.max(
      2,
      Math.ceil(h / Math.min(5, Math.max(1.4, d * 0.17))),
    );
    let lastY = base - 4,
      lastX = x,
      lastR = 1.18;
    for (let j = 0; j <= levels; j++) {
      const t = j / levels;
      let k = 1;
      while (sides[k][0] < t) k++;
      const [a, b] = sides[k - 1],
        [c, e] = sides[k];
      const factor =
        (b + ((e - b) * (t - a)) / (c - a)) * (1 + profile * Math.sin(t * 5));
      const cy = base + h * t,
        cx = x + lean * r * t;
      cast.push([cx, cy, z, r * factor * 0.91, d * factor * 0.96]);
      if (j % 2 === 0 || j === levels) {
        const f = 0.5 * (lastR + factor);
        solids.push([0.5 * (lastX + cx), z, lastY, cy, r * f, d * f]);
        lastX = cx;
        lastY = cy;
        lastR = factor;
      }
    }
  }

  function mesa(x, z, r, d, h, quality) {
    cliff(x, z, r, d, h, quality);
    for (let i = 0; i < (quality === 2 ? 9 : 3); i++) {
      const a = rand() * TAU,
        reach = 0.79 + rand() * 0.65,
        k = 0.1 + rand() * 0.26;
      cliff(
        x + Math.cos(a) * r * reach,
        z + Math.sin(a) * d * reach,
        r * k,
        d * k,
        Math.max(1.5, k * h * (0.13 + rand() * 0.44)),
        0,
      );
    }
  }

  function bridge(x, y, z) {
    const slope = (course(z + 52) - course(z - 52)) / 104,
      co = 1 / Math.sqrt(1 + slope * slope),
      si = co * slope;
    const bend = Math.sin(z * 0.03),
      u = 66 + bend * 9,
      v = y + 43 + bend * 5,
      segments = 40,
      count = 17,
      start = vertices.length / 3;
    const shape = Array.from({ length: count }, (_, i) => {
      const a = (TAU * (i + 0.22 * rand())) / count;
      return [
        Math.cos(a) * (0.84 + 0.19 * rand()),
        -Math.sin(a) * (0.94 + 0.28 * rand()),
      ];
    });
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments - 0.5) * Math.PI * 1.14,
        sa = Math.sin(a),
        ca = Math.cos(a);
      const size = 12 + 9 * sa * sa + 1.61 * Math.sin(a * 7) + rand() * 1.34;
      const sx = u * sa + 5 * bend * ca,
        sy = v * ca * (1 + 0.127 * bend * sa),
        sz = 7.4 * Math.sin(a * 2.7) + 3.4 * bend * Math.cos(a * 4.15);
      for (let [r, d] of shape) {
        const t = size * r * (0.91 + 0.22 * rand());
        const px = sx + sa * t,
          pz = sz + d * size * (0.97 + 0.16 * rand());
        vertex(
          x + px * co + pz * si,
          sy + ca * t,
          z - px * si + pz * co,
          1,
          0.789 + r * ca * 0.19,
          0.925,
        );
      }
      const cx = x + sx * co + sz * si,
        cz = z - sx * si + sz * co;
      const b = size * 0.91;
      solids.push([cx, cz, sy - b, sy + b, b, b * 1.23]);
      for (let t = -1; t <= 1; t += 0.25)
        cast.push([
          cx,
          sy + t * b,
          cz,
          b * Math.sqrt(1 - t * t) * 0.98,
          b * Math.sqrt(1 - t * t) * 1.13,
        ]);
    }
    connect(start, count, segments);
    for (let sign of [-1, 1]) {
      const ax = x + sign * u * co,
        az = z - sign * u * si;
      mesa(ax, az, 26, 34, y * 0.59 + 19, 2);
      if (sign * bend > 0)
        mesa(ax + sign * 21, az - 11, 28, 49, y + 43 + bend * 26, 2);
    }
  }

  for (let spec of dress) {
    if (spec.length === 3) bridge(...spec);
    else mesa(...spec, 2);
  }
  for (let j = 0; j < 10; j++) {
    const x = ox + rand() * tileSize,
      z = oz + rand() * tileSize;
    const r = 14 + rand() * 34,
      d = 15 + rand() * 34,
      h = 18 + 125 * Math.pow(rand(), 1.77);
    const dist = Math.abs(x - course(z));
    if (z < 164 && z > route.at(-1)[2] - 223 && dist < 87 + r * 1.56) continue;
    mesa(x, z, r, d, h, 1);
  }
  const mainIndices = indices.length;
  for (let i = 0; i < 28; i++) {
    const x = ox + rand() * tileSize,
      z = oz + rand() * tileSize;
    const r = rand() ** 3 * 1.32 + 0.25;
    if (Math.hypot(x - 18, z + 1728) < 42) continue;
    cliff(x, z, r, r * (0.5 + rand()), r * (0.5 + rand() * 0.72), 0);
  }
  // Fans of chipped gravel sit in the existing near-only index range.
  // The mesh shares its terrain vertices' exact height at each lattice cell.
  const unit = tileSize / steps;
  for (let i = 0; i < 42; i++) {
    const ox1 = ox + rand() * tileSize,
      oz1 = oz + rand() * tileSize;
    for (let k = 0; k < 8; k++) {
      const x = ox1 + (rand() - 0.5) * 12,
        z = oz1 + (rand() - 0.5) * 6;
      if (
        x < ox ||
        x >= ox + tileSize ||
        z < oz ||
        z >= oz + tileSize ||
        Math.hypot(x - 18, z + 1728) < 40
      )
        continue;
      const u = (x - ox) / unit,
        v = (z - oz) / unit,
        a = u % 1,
        b = v % 1;
      const row = steps + 1,
        base = Math.floor(v) * row + Math.floor(u);
      const read = (offset) => vertices[(base + offset) * 3 + 1];
      const y =
        a + b <= 1
          ? read(0) * (1 - a - b) + read(1) * a + read(row) * b
          : read(row + 1) * (a + b - 1) +
            read(1) * (1 - b) +
            read(row) * (1 - a);
      const r = 0.055 + rand() ** 3 * 0.36,
        start = vertices.length / 3,
        tint = 0.36 + 0.64 * rand();
      vertex(x + r * 0.16, y + r * 0.48, z, 1, 1, tint);
      for (let j = 0; j < 5; j++) {
        const angle = ((j + rand() * 0.32) * TAU) / 5;
        vertex(
          x + Math.cos(angle) * r * 1.2,
          y - r * 0.21,
          z + Math.sin(angle) * r * 0.83,
          1,
          0.43,
          tint,
        );
        indices.push(start, start + ((j + 1) % 5) + 1, start + j + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("geology", new T.Float32BufferAttribute(channels, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, surface);
  return { mesh, cast, solids, mainIndices };
}

export function buildSurface(scene, seed = 1) {
  const randomSeed =
    typeof seed === "number"
      ? seed
      : [...String(seed)].reduce(
          (a, c) => (Math.imul(31, a) + c.charCodeAt(0)) | 0,
          0,
        );
  const points = route.map((p) => [...p]);
  const shadow = occlusion(),
    noise = grain(randomSeed);
  const uniforms = {
    grain: { value: noise },
    sunAxis: { value: sunAxis },
    time: { value: 0 },
    penumbra: { value: shadow.texture },
    shadowOrigin: { value: shadow.origin },
  };
  const surface = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
    varying vec3 p;
    varying vec3 N;
    varying vec3 strata;
    attribute vec3 geology;
    void main(){
      p=position;N=normal;strata=geology;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader: groundFragment,
  });
  const sky = new T.Mesh(
    new T.SphereGeometry(3560, 42, 24),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
      fragmentShader: skyFragment,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.background = new T.Color(0xe9a475);
  scene.fog = new T.FogExp2(0xf7a871, 0.00266);
  const light = new T.DirectionalLight(0xffddb6, 3.55),
    ambient = new T.HemisphereLight(0xc0dbff, 0xff9a70, 1.55),
    fill = new T.DirectionalLight(0x9ac4ff, 0.92);
  light.position.copy(sunAxis).multiplyScalar(260);
  fill.position.set(-6, 0.54, 3);
  scene.add(sky, ambient, light, fill);
  const phase = rng(randomSeed)() * TAU;
  function height(x, z) {
    const u = x - 18,
      v = z + 1728;
    const fade = smooth((u * u + v * v - 1444) / 4840);
    const wind =
      x * 0.047 +
      z * 0.087 +
      1.4 * Math.sin(x * 0.036 + phase) +
      0.84 * Math.sin(z * 0.039 - x * 0.018);
    const dune =
      (Math.sin(wind) + 0.26 * Math.sin(2 * wind + 0.8)) *
      (0.48 + 2.2 * smooth((Math.abs(x - course(z)) - 18) / 74));
    return (
      fade *
      (Math.sin(0.026 * x + 0.016 * z + phase) * 1.63 +
        Math.sin(z * 0.038 - 0.014 * x) * 1.29 +
        Math.sin(x * 0.071 + z * 0.051) * 0.5 +
        Math.sin(z * 0.009) * 2.12 +
        dune)
    );
  }

  const dress = new Map(),
    loaded = new Map();
  function mark(spec) {
    const x = spec[0],
      z = spec.length === 3 ? spec[2] : spec[1];
    const key = Math.floor(x / tileSize) + "/" + Math.floor(z / tileSize);
    if (!dress.has(key)) dress.set(key, []);
    dress.get(key).push(spec);
  }
  const random = rng(randomSeed ^ 81297);
  const spans = [1, 4, 8, 11].map((i) => points[i]);
  for (let gate of spans) mark(gate);
  for (let side of [-1, 1]) {
    for (let z = 20 - random() * 45; z > -1642; z -= 49 + random() * 54) {
      const r = 21 + random() * 31,
        d = 24 + random() * 23;
      if (spans.some(([, , c]) => Math.abs(z - c) < 53)) continue;
      const clearance = 39 + random() * 28;
      const x = course(z) + side * (r + clearance + 0.23 * d);
      const h = 32 + random() ** 1.6 * 104;
      mark([x, z, r, d, h]);
      if (random() > 0.42)
        mark([
          x + 0.91 * r * side,
          z + d * 0.68,
          r * 0.61,
          d * 0.76,
          h * (0.45 + random()),
        ]);
    }
  }
  const yards = caravan(scene, height, uniforms);
  let lastX = Infinity,
    lastZ = Infinity;
  function update(pos, time = 0) {
    uniforms.time.value = time;
    yards.update(pos, time);
    const sx = Math.floor(pos.x / tileSize),
      sz = Math.floor(pos.z / tileSize);
    if (sx === lastX && sz === lastZ) return;
    lastX = sx;
    lastZ = sz;
    for (let [key, tile] of loaded) {
      if (Math.abs(tile.x - sx) <= reach && Math.abs(tile.z - sz) <= reach)
        continue;
      scene.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      loaded.delete(key);
    }
    for (let x = sx - reach; x <= sx + reach; x++)
      for (let z = sz - reach; z <= sz + reach; z++) {
        const key = x + "/" + z;
        if (loaded.has(key)) continue;
        const tile = makeTile(
          x,
          z,
          randomSeed,
          dress.get(key) || [],
          height,
          surface,
        );
        tile.x = x;
        tile.z = z;
        loaded.set(key, tile);
        scene.add(tile.mesh);
      }
    for (let tile of loaded.values()) {
      const near = Math.max(Math.abs(tile.x - sx), Math.abs(tile.z - sz)) < 2;
      tile.mesh.geometry.setDrawRange(0, near ? Infinity : tile.mainIndices);
    }
    shadow.refresh(
      [...loaded.values(), yards],
      (sx + 0.5) * tileSize,
      (sz + 0.5) * tileSize,
    );
  }
  function collide({ x, y, z }, radius = 0) {
    if (yards.collide({ x, y, z }, radius)) return true;
    const ix = Math.floor(x / tileSize),
      iz = Math.floor(z / tileSize);
    for (let a = ix - 1; a <= ix + 1; a++)
      for (let b = iz - 1; b <= iz + 1; b++) {
        const tile = loaded.get(a + "/" + b);
        if (!tile) continue;
        for (let [cx, cz, lo, hi, rx, rz] of tile.solids) {
          if (
            y + radius < lo ||
            y - radius > hi ||
            Math.abs(x - cx) > rx + radius
          )
            continue;
          if (
            ((x - cx) / (rx + radius)) ** 2 + ((z - cz) / (rz + radius)) ** 2 <=
            1
          )
            return true;
        }
      }
    return false;
  }
  function dispose() {
    yards.dispose();
    scene.remove(sky, ambient, light, fill);
    sky.geometry.dispose();
    sky.material.dispose();
    noise.dispose();
    surface.dispose();
    shadow.texture.dispose();
    for (let { mesh } of loaded.values()) {
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
    loaded.clear();
  }
  update(new T.Vector3(), 0);
  return { points, height, update, collide, dispose };
}
