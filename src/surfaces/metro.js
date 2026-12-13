import { towers as harborBlocks } from "../../lib/harbor.js";
import { airways } from "./traffic.js";
import * as T from "three";
import { createCanal, oceanVert, oceanFrag } from "./metroWater.js";

// The shipping channel is also the racing line. City blocks are indexed in
// channel space, then shifted laterally at the center of each block row.
const route = [
  [0, 26, -129],
  [-34, 37, -249],
  [-60, 53, -375],
  [-50, 48, -493],
  [-18, 34, -626],
  [24, 24, -748],
  [48, 28, -874],
  [45, 42, -996],
  [5, 57, -1132],
  [-33, 61, -1260],
  [-60, 47, -1376],
  [-47, 32, -1518],
  [-15, 21, -1656],
  [0, 18, -1788],
];
const PI = Math.PI;
const street = 57,
  count = 5,
  block = street * count,
  radius = 2;
const sunAxis = new T.Vector3(-0.081, 0.251, -1).normalize();
const clamp = (t) => Math.max(0, Math.min(1, t));
export function channel(z) {
  let x = 0,
    prev = 0;
  for (const [cx, , cz] of route) {
    if (z >= cz) return x + (cx - x) * clamp((z - prev) / (cz - prev));
    x = cx;
    prev = cz;
  }
  return x;
}
function sequence(seed) {
  let x = seed | 0;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function textile(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"));
  const t = new T.CanvasTexture(canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// RGB carries transmission, interior luminance and the darkness of fittings.
// Keep the window grid analytic so it stays sharp even close to the glass.
function curtain(seed) {
  return textile(1024, 1024, (g) => {
    const rand = sequence(seed);
    const rect = (red, green, blue, x, y, w, h) => {
      g.fillStyle =
        "rgb(" + (red | 0) + "," + (green | 0) + "," + (blue | 0) + ")";
      g.fillRect(x, y, w, h);
    };
    for (let row = 0; row < 16; row++) {
      const occupied = rand() > 0.21;
      let energy = 0,
        paint = 0;
      for (let col = 0; col < 16; col++) {
        const x = col * 64,
          y = row * 64;
        if (!col || rand() > 0.69) {
          energy =
            occupied && rand() > 0.55 ? 98 + rand() * 138 : 8 + rand() * 20;
          paint = 96 + rand() * 117;
        }
        // Recesses, back wall, indirect ceiling light, baseboard.
        const power = energy * (0.74 + 0.26 * rand());
        rect(paint, power * 0.46, 22, x, y, 64, 64);
        rect(paint, power * 0.88, 47, x + 3, y + 10, 58, 39);
        rect(paint, power * 0.58, 114, x, y + 47, 64, 17);
        rect(paint, power * 0.22, 135, x, y + 47, 64, 3);
        rect(212, power * 1.6, 6, x + 6, y + 5, 52, 3);
        rect(paint, power * 0.7, 92, x + 8, y + 13, 22, 17);
        rect(paint, power * 0.51, 74, x + 10, y + 15, 18, 13);
        const desk = rand() > 0.52;
        if (!desk && rand() > 0.4) {
          const left = rand() * 37;
          rect(96, power * 0.23, 142, x + left, y + 18, 24, 29);
          for (let k = 0; k < 4; k++) {
            const size = 5 + rand() * 12;
            rect(48, power * 0.57, 98, x + left + 1, y + 20 + k * 6, size, 4);
            rect(
              31,
              power * 0.44,
              142,
              x + left + size + 2,
              y + 20 + k * 6,
              20 - size,
              4,
            );
          }
        }
        if (desk) {
          // Desk banks and equipment in silhouette against the far wall.
          const left = 4 + rand() * 13;
          rect(32, power * 0.12, 191, x + left, y + 38, 43, 3);
          rect(22, power * 0.09, 154, x + left + 1, y + 41, 2, 9);
          rect(22, power * 0.09, 154, x + left + 38, y + 41, 2, 9);
          rect(67, power * 0.1, 207, x + left + 10, y + 28, 17, 8);
          rect(62, power * 0.12, 179, x + left + 17, y + 36, 3, 3);
          if (rand() > 0.36)
            rect(18, power * 0.1, 210, x + left + 27, y + 34, 8, 12);
        }
        // Vary the blind height by room and bank, never by animation time.
        if (rand() > 0.62) {
          const drop = 8 + Math.floor(rand() * 46);
          rect(149, power * 0.57, 143, x, y, 64, drop);
          for (let offset = 2; offset < drop; offset += 3)
            rect(172, power * 0.85, 106, x, y + offset, 64, 1);
        }
        if (rand() > 0.66) {
          const width = 7 + rand() * 14;
          rect(78, power * 0.22, 194, x + 64 - width, y, width, 58);
          rect(106, power * 0.72, 126, x + 64 - width, y, 2, 59);
        }
      }
    }
  });
}
function signage() {
  return textile(1024, 1024, (g) => {
    const ads = [
      ["APOGEE", "FLIGHT SYSTEMS", "09"],
      ["SOLARA", "SOLAR ENERGY", "＋"],
      ["STRATA", "HELIOS GROUP", "23"],
      ["NOVA", "AFTER DARK", "∆"],
      ["PORT", "NORTH TERMINAL", "04"],
      ["KAI", "AIR LINES", "↗"],
      ["ORBIT", "OPEN SERIES", "27"],
      ["ATLAS", "LOGISTICS", "12"],
    ];
    g.fillStyle = "#101010";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 8; i++) {
      const [title, sub, id] = ads[i];
      g.save();
      g.translate((i % 2) * 512, (i >> 1) * 256);
      if (i % 3 === 0) {
        g.fillStyle = "#dddddd";
        g.fillRect(3, 3, 506, 250);
      }
      g.fillStyle = i % 3 === 0 ? "#131313" : "#ffffff";
      g.fillRect(28, 26, 451, 4);
      g.fillRect(28, 225, 451, 4);
      g.font = "900 italic 93px Arial,sans-serif";
      g.fillText(title, 23, 144, 445);
      g.font = "bold 24px sans-serif";
      g.fillText(sub, 30, 194);
      g.font = "bold 37px monospace";
      g.fillText(id, 425, 200);
      for (let j = 0; j < 20; j++)
        g.fillRect(30 + 7 * j, 42, j % 3 === 0 ? 5 : 2, 13);
      g.restore();
    }
  });
}
function noiseMap(seed) {
  const rand = sequence(seed),
    pixels = new Uint8Array(256 * 256);
  for (let i = 0; i < pixels.length; i++) pixels[i] = rand() * 255;
  const map = new T.DataTexture(pixels, 256, 256, T.RedFormat);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
// Distant buildings remain below the cloud layer and never need streaming.
function horizon(seed) {
  return textile(4096, 256, (g) => {
    const rand = sequence(seed);
    g.fillStyle = "black";
    g.fillRect(0, 0, 4096, 256);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = ["#4d4d4d", "#999999", "#eeeeee"][k];
      let x = 0;
      while (x < 4096) {
        const w = 4 + rand() * (12 + 7 * k),
          h = (0.25 + rand() ** 3) * [176, 110, 66][k];
        g.fillRect(x, 256 - h, w, h);
        g.fillRect(x + w * 0.16, 256 - h * 1.13, w * 0.68, h * 0.18);
        if (rand() > 0.63) g.fillRect(x + w * 0.6, 256 - h * 1.35, 1, h * 0.3);
        x += w + rand() * 2;
      }
    }
  });
}
const atmosphere = `
 uniform float tick, night;
 uniform vec3 sunlight;
 uniform sampler2D noiseMap;
 uniform sampler2D distant;
 float grain(vec2 x){return texture2D(noiseMap,x).r;}
 vec3 western(vec3 d){
  float t=clamp(d.y,0.,1.);
  if(night>.5) {
    vec3 blue=mix(vec3(.073,.166,.237),vec3(.012,.026,.067),smoothstep(.0,.56,t));
    return blue+vec3(.116,.055,.04)*pow(max(0.,dot(d,sunlight)),8.);
  }
  float face=clamp(dot(d,sunlight),0.,1.);
  vec3 c=mix(vec3(.868,.572,.459),vec3(.368,.459,.667),smoothstep(.0,.47,t));
  c=mix(c,vec3(.057,.142,.31),smoothstep(.32,.94,t));
  c=mix(c,vec3(.143,.222,.327),smoothstep(.0,.37,-d.y));
  c+=vec3(.162,.069,.021)*pow(face,4.);
  c=mix(c,vec3(1.,.632,.349),pow(face,20.)*.77);
  c+=vec3(.28,.225,.165)*pow(face,106.);
  c+=vec3(.23,.236,.249)*pow(face,810.);
  return c;
 }
 vec3 skyColor(vec3 d){
  float face=clamp(dot(d,sunlight),0.,1.);
  vec3 c=western(d);
  if(night>.5){
   vec2 atlas=vec2(atan(d.x,-d.z)/6.2831853+.5,clamp(d.y*2.88,.005,.995));
   float ridge=texture2D(distant,atlas).r;
   float glow=pow(max(0.,dot(d,sunlight)),41.);
   c+=vec3(.073,.197,.27)*glow;
   c+=vec3(.09,.124,.154)*grain(d.xz/(abs(d.y)+.21)*.25+tick*.00081)*smoothstep(.01,.19,d.y);
   c=mix(c,vec3(.059,.129,.19),.73*ridge);
   return c;
  }
  vec3 moon=normalize(vec3(.865,.634,-.293));
  float incidence=dot(moon,d);
  if(incidence>.986){
    vec3 radial=(d-incidence*moon)/.113;
    float rr=dot(radial,radial);
    if(rr<1.){
      vec3 normal=radial-moon*sqrt(max(.001,1.-rr));
      float phase=max(0.,dot(normal,sunlight));
      vec2 uv=radial.zy*.057+vec2(.63,.42);
      float rock=.45*grain(uv)+.32*grain(uv*2.7)+.22*grain(uv*8.);
      vec3 disk=vec3(.236,.292,.534)+vec3(.956,.752,.634)*sqrt(phase)*(.546+.417*rock);
      disk+=vec3(.25,.189,.119)*pow(rr,12.);
      c=mix(c,disk,(1.-smoothstep(.967,1.,rr))*.66);
    }
  }

  // Two cloud decks shear across the sun. Feathering the undersides keeps
  // a soft sky reflection at grazing angles without a flat orange ceiling.
  vec2 u=d.xz/(max(.0,d.y)+.07)*vec2(.012,.036)+vec2(.00039*tick,.00013*tick);
  float veil=grain(.74*u);
  vec2 v=u+vec2(.003,.005)*veil;
  float n=.46*grain(v)+.27*grain(v*2.21)+.16*grain(v*4.62)+.077*grain(v*9.67)+.033*grain(v*21.35);
  float thickness=smoothstep(.467,.67,n)*smoothstep(.006,.207,d.y);
  vec3 underside=mix(vec3(.339,.349,.542),vec3(.94,.514,.297),pow(face,5.));
  float edge=smoothstep(.451,.536,n)*(1.-smoothstep(.526,.68,n));
  underside+=vec3(.192,.152,.113)*edge;
  c=mix(c,underside,thickness*(.57+.15*veil));
  c+=vec3(.066,.044,.032)*edge;
  c+=vec3(.92,.878,.689)*smoothstep(.99954,.99963,face);
  c+=vec3(.32,.21,.13)*pow(face,2190.);
  vec2 h=vec2(atan(d.x,-d.z)/6.2831853+.5,clamp(d.y*2.88,.005,.995));
  float skyline=texture2D(distant,h).r;
  vec3 fog=mix(vec3(.273,.31,.454),vec3(.726,.381,.237),pow(face,10.));
  c=mix(c,fog,.64*skyline*(1.-smoothstep(.002,.034,-d.y)));
  return c;
 }
 vec3 haze(vec3 c,vec3 d,float distanceToEye,float y){
  float f=clamp(dot(d,sunlight),0.,1.);
  float mist=1.-exp(-distanceToEye*.00256*exp(-max(0.,y-13.)*.0057));
  vec3 smog=mix(vec3(.317,.375,.511),vec3(.88,.546,.362),pow(f,7.));
  smog+=vec3(.222,.189,.112)*pow(f,51.);
  smog=mix(smog,western(d),smoothstep(66.,269.,y)*.8);
  if(night>.5){
    smog=mix(vec3(.068,.162,.232),vec3(.151,.29,.331),pow(f,6.));
    smog+=vec3(.134,.021,.054)*(.5+.5*cos(cameraPosition.z*.011))*exp(-y*.022);
    mist=1.-exp(-distanceToEye*.0032);
  }
  c=mix(c,smog,mist);
  if(distanceToEye>330.) c=mix(c,skyColor(d),smoothstep(330.,521.,distanceToEye));
  return c;
 }
`;
const skyVert = `
 varying vec3 ray;
 void main(){
  ray=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
  gl_Position=p.xyww;
 }
`;
const skyFrag =
  atmosphere +
  `
 varying vec3 ray;
 void main(){
  vec3 d=normalize(ray);
  vec3 c=skyColor(d);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }
`;
// Each block is a single static indexed mesh. A face carries two world-scale
// UVs and three per-building parameters (finish, lighting palette, revision).
class Architecture {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.data = [];
    this.index = [];
    this.colliders = [];
  }
  quad(a, b, c, d, finish, ink, rev, w, h) {
    const u = b[0] - a[0],
      v = b[1] - a[1],
      t = b[2] - a[2];
    const i = d[0] - a[0],
      j = d[1] - a[1],
      k = d[2] - a[2];
    const nx = v * k - t * j,
      ny = t * i - u * k,
      nz = u * j - v * i,
      s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    const off = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let l = 0; l < 4; l++) {
      this.n.push(s * nx, s * ny, s * nz);
      this.data.push(finish, ink, rev);
    }
    this.uv.push(0, 0, w, 0, w, h, 0, h);
    this.index.push(off, off + 1, off + 2, off, off + 2, off + 3);
  }
  // Rectangular and eight-sided volumes with optional taper towards the crown.
  tower(x, z, y, top, w, d, cut, mode, ink, rev, scale = 1, solid = true) {
    const x0 = x - w,
      x1 = x + w,
      z0 = z - d,
      z1 = z + d;
    const ring =
      cut > 0
        ? [
            [x0 + cut, z1],
            [x1 - cut, z1],
            [x1, z1 - cut],
            [x1, z0 + cut],
            [x1 - cut, z0],
            [x0 + cut, z0],
            [x0, z0 + cut],
            [x0, z1 - cut],
          ]
        : [
            [x0, z1],
            [x1, z1],
            [x1, z0],
            [x0, z0],
          ];
    if (solid) this.colliders.push({ x, z, y, top, w, d, cut, scale });
    const roof = [];
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i],
        [c, e] = ring[(i + 1) % ring.length];
      const p = [x + (a - x) * scale, top, z + (b - z) * scale],
        q = [x + (c - x) * scale, top, z + (e - z) * scale];
      const span = Math.sqrt((a - c) ** 2 + (b - e) ** 2);
      this.quad([a, y, b], [c, y, e], q, p, mode, ink, rev, span, top - y);
      roof.push(p);
    }
    if (roof.length === 4) this.quad(...roof, 1, ink, rev, w * 2, d * 2);
    else {
      this.quad(roof[0], roof[1], roof[4], roof[5], 1, ink, rev, w * 2, d * 2);
      this.quad(roof[1], roof[2], roof[3], roof[4], 1, ink, rev, cut, d * 2);
      this.quad(roof[7], roof[0], roof[5], roof[6], 1, ink, rev, cut, d * 2);
    }
    if (y > 4 && mode === 1)
      this.quad(
        [x0, y, z1],
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        1,
        ink,
        rev,
        d * 2,
        w * 2,
      );
  }
  geometry() {
    const m = new T.BufferGeometry();
    for (let [key, value, size] of [
      ["position", this.p, 3],
      ["normal", this.n, 3],
      ["uv", this.uv, 2],
      ["finish", this.data, 3],
    ]) {
      m.setAttribute(key, new T.Float32BufferAttribute(value, size));
    }
    m.setIndex(this.index);
    m.computeBoundingSphere();
    return m;
  }
}
const cityVert = `
 attribute vec3 finish;
 varying vec3 worldPos,wallNormal,info;
 varying vec2 tile;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  worldPos=p.xyz;wallNormal=normal;info=finish;tile=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`;
const cityFrag =
  atmosphere +
  `
 uniform sampler2D office;
 uniform sampler2D signage;
 varying vec3 worldPos,wallNormal,info;
 varying vec2 tile;
 vec3 tint(float x){
  return x<.22?vec3(.27,.826,.918):x<.49?vec3(1.,.478,.254):x<.74?vec3(1.,.765,.43):x<.88?vec3(.362,.553,.93):vec3(.965,.354,.476);
 }

 // Analytic mullions stay stable at long range, even when a whole floor is
 // subpixel. The footprint compensates for oblique views down the canal.
 float seam(float q,float width,float footprint){
  float x=abs(fract(q+.5)-.5);
  float aa=max(.001,footprint*.63);
  return (1.-smoothstep(max(0.,width-aa),width+aa,x))*min(1.,width*1.72/aa);
 }
 vec3 curtainWall(vec3 d,vec3 n,vec3 P,vec3 alloy,float code,float seed,float dist) {
  vec3 along=normalize(vec3(n.z,0.,-n.x));
  float eye=clamp(-dot(d,n),0.,1.);
  vec2 bay=vec2(1.54+.81*seed,3.43+floor(seed*5.)*.164);
  vec2 grid=tile/bay;
  vec2 footprint=fwidth(grid);
  float fine=1.-smoothstep(.24,1.31,max(footprint.x,footprint.y));
  vec2 coords=grid+floor(vec2(seed,code)*16.);
  vec2 uv=coords*.0625;
  vec3 panel=texture2D(office,uv).rgb;
  vec2 parallax=vec2(dot(d,along),d.y)*(.74/(.35+eye))/bay;
  vec3 room=texture2D(office,(coords+parallax)*.0625).rgb;

  // Each pane has a slightly different mounting angle. Skylight, sunset
  // and a second facade reflected across the street move with the observer.
  vec2 cell=floor(coords);
  float bevel=grain((cell+.5)/256.)-.5;
  vec3 normal=normalize(n+along*bevel*.017*fine+vec3(0.,(panel.r-.54)*.018,0.));
  vec3 ray=reflect(d,normal);
  float facing=clamp(dot(ray,sunlight),0.,1.);
  vec3 sky=western(ray);
  float reach=clamp((abs(n.x)>.75?61.:39.)/(dot(ray,n)+.18),14.,164.);
  vec3 remote=P+ray*reach;
  float across=dot(remote,along);
  float ridge=grain(vec2((floor(across/38.)+.5)/256.,.416));
  float crown=33.+120.*ridge;
  float neighbor=1.-smoothstep(crown-1.6,crown+2.5,remote.y);
  vec2 mirrored=vec2(across,remote.y)/vec2(31.,63.);
  vec3 other=texture2D(office,mirrored).rgb;
  vec3 skyline=vec3(.104,.173,.259)+vec3(.25,.22,.187)*(ridge*.44+other.g*.6);
  skyline+=vec3(.34,.182,.087)*pow(facing,10.);
  skyline+=vec3(.086,.098,.124)*other.r;
  skyline*=.72+.28*smoothstep(-13.,54.,remote.y);
  float transmission=clamp(.19+.55*panel.r,.21,.74);
  vec3 exterior=mix(sky,skyline,neighbor*.81);
  float fresnel=.31+.135*code+.521*pow(1.-eye,3.35);
  vec3 glassTint=mix(vec3(.471,.752,.983),vec3(.948,.812,.697),smoothstep(.41,.89,seed));
  vec3 reflected=exterior*mix(glassTint,vec3(1.),fresnel*.87);
  reflected*=.69+.38*transmission;
  reflected+=vec3(1.,.527,.226)*(.286*pow(facing,45.)+1.14*pow(facing,1379.))*(1.-.68*neighbor);

  vec3 interior=mix(vec3(.048,.092,.146),vec3(.111,.148,.194),seed);
  vec3 lamps=mix(vec3(1.,.685,.376),vec3(.653,.831,.988),step(.79,code));
  interior+=lamps*(room.g*.87+panel.g*.19)*(.84+.16*seed);
  interior*=1.-room.b*.44;
  vec3 glass=mix(interior,reflected,clamp(fresnel+.13*transmission,.0,.96));
  float rim=seam(grid.x-.042,.012,footprint.x);
  float post=seam(grid.x,.026,footprint.x);
  float slab=seam(grid.y,.067,footprint.y);
  float sill=seam(grid.y-.087,.014,footprint.y);
  float rib=seam(grid.x*.25,.017,footprint.x*.25);
  float band=seam(grid.y*.166667,.016,footprint.y*.166667);
  vec3 frame=alloy*(.63+.23*panel.r);
  glass=mix(glass,frame,max(post,slab)*.91);
  glass=mix(glass,alloy*1.17,max(rib,band)*.82);
  glass+=vec3(.116,.127,.144)*rim*(1.-slab);
  glass+=vec3(.201,.149,.124)*sill;
  glass+=lamps*seam(grid.y*.166667-.019,.0031,footprint.y*.166667)*.29*step(.58,seed);
  if(night>.5) {
   // Groups of occupied suites, dark elevator cores and lit ceilings behind mullions.
   float floorTint=grain((floor(coords*vec2(.24,1.))+.5)/256.);
   float lit=step(.49,bevel+floorTint*.78);
   vec3 tint=mix(vec3(1.,.684,.357),vec3(.682,.92,1.),step(.48,floorTint));
   float panes=(1.-max(slab,post))*(1.-rib*.65);
   vec3 rooms=vec3(.045,.091,.132)*(.52+.38*panel.r);
   rooms+=tint*lit*panes*(.12+room.g*.84+.42*panel.g+.32*seam(grid.y-.81,.059,footprint.y))*(1.-.78*room.b);
   float radiance=pow(max(0.,dot(ray,sunlight)),9.);
   glass=rooms+(.14+.49*fresnel)*vec3(.061,.154,.219)*(.54+other.g+panel.r);
   glass+=vec3(.102,.194,.23)*radiance;
   glass+=vec3(.136,.225,.236)*sill*floorTint;
  }
  return glass;
 }
 void main(){
  vec3 dir=worldPos-cameraPosition;
  float dist=length(dir);
  vec3 d=dir/max(.001,dist);
  vec3 n=normalize(wallNormal);
  float y=abs(worldPos.y);
  float mode=info.x,code=info.y,r=info.z;
  vec3 neon=tint(code);
  if(worldPos.y<0.) d.y=-d.y;
  vec3 physical=vec3(worldPos.x,y,worldPos.z);
  float sun=clamp(dot(n,sunlight),0.,1.);
  float ambient=.63+.37*smoothstep(.06,74.,y);
  vec3 base=mix(vec3(.112,.152,.211),vec3(.311,.296,.314),r);
  base+=vec3(.496,.268,.122)*sun*(.31+.69*smoothstep(7.,76.,y));
  base+=vec3(.069,.076,.085)*max(n.y,0.);
  base*=ambient;
  vec3 c;
  if(mode<.5){
   c=curtainWall(d,n,physical,base,code,r,dist)*(.79+.21*ambient);
  }else if(mode<1.5){
   // Weathered precast edging, expansion joints and louvred cladding.
   vec2 local=tile*vec2(.242,.65);
   vec2 footprint=fwidth(local);
   float grout=max(seam(local.x,.014,footprint.x),seam(local.y,.018,footprint.y));
   float grit=grain(tile*.036)+.52*grain(tile*.19);
   float louvre=seam(tile.y*4.2,.15,fwidth(tile.y)*4.2);
   c=base*(.896+.116*grit-.28*grout-.163*louvre*step(.57,r));
   c+=vec3(.069,.105,.118)*pow(max(0.,1.-abs(dot(n,d))),3.);
   c+=vec3(.047,.132,.14)*exp(-abs(y-2.95)*1.71);
   if(n.y>.97 && y>19.){
    // Roof-mounted solar strips and their brushed aluminium service gaps.
    vec2 rooftop=physical.xz*vec2(.102,.157);
    vec2 edge=fwidth(rooftop);
    float aisle=max(seam(rooftop.x,.093,edge.x),seam(rooftop.y,.079,edge.y));
    float join=max(seam(rooftop.x*5.,.04,edge.x*5.),seam(rooftop.y*5.,.037,edge.y*5.));
    float fade=1.-smoothstep(.36,1.3,max(edge.x,edge.y));
    vec3 plate=mix(vec3(.118,.182,.239),vec3(.223,.217,.289),r);
    plate+=vec3(.726,.416,.177)*pow(max(0.,dot(reflect(d,n),sunlight)),55.);
    c=mix(c,plate,(1.-aisle)*(.94-.41*join)*fade);
   }
  }else if(mode<2.5){
   c=neon*.916+vec3(.223,.144,.123);
  }else if(mode<3.5){
   vec2 offset=vec2(mod(r,2.),3.-floor(r*.5));
   float glow=texture2D(signage,(offset+tile)*vec2(.5,.25)).r;
   c=base*.31+neon*(.136+.827*glow)+vec3(.253)*glow;
  }else if(mode<4.5){
   float pulse=pow(max(0.,sin(tick*2.97+r*13.)),12.);
   c=neon*(.73+.33*pulse)+vec3(.42)*pulse;
  }else{
   float edge=abs(tile.x-.5);
   float leaves=.5+.5*cos((tile.y-edge*.47)*63.);
   c=mix(vec3(.026,.079,.084),vec3(.278,.315,.142),(.36+.52*r)*(1.-edge)*(.72+.28*leaves));
   c+=vec3(.21,.125,.043)*max(0.,dot(n,sunlight));
  }
  if(night>.5) {
    if(mode>.5 && mode<1.5 || mode>4.5)c*=vec3(.23,.31,.43);
    if(mode>1.5 && mode<4.5)c*=1.24;
    if(mode<1.5) {
      // Lit service galleries and pools of signs spilling onto neighboring metal.
      float run=pow(max(0.,cos(worldPos.z*.11+code*31.)),12.);
      c+=neon*run*.23*(exp(-abs(y-11.)*.064)+exp(-abs(y-87.)*.042));
      c+=vec3(.082,.209,.232)*pow(max(.0,cos(worldPos.z*.35)),4.)*exp(-abs(y-5.)*.17);
    }
  }
  c=haze(c,d,dist,y);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }
`;
// Sidewalk signage faces the canal. Reverse UVs on the opposite bank.
function ad(a, face, x, y, z, w, h, ink, id, axisX) {
  const p = (u, v) =>
    axisX ? [x, y + h * v, z - face * u * w] : [x + face * u * w, y + h * v, z];
  a.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), 3, ink, id, 1, 1);
}
// Fixed in building coordinates so the quay survives stream-out and return.
// All details are batched into the same opaque block as their tower.
function promenade(a, sign, side, z, d, clear, ledge, cap, ink, rev) {
  function trim(x, dz, y, top, w, depth, mode, tone = ink) {
    a.tower(
      side - sign * x,
      z + dz,
      y,
      top,
      w,
      depth,
      0,
      mode,
      tone,
      rev,
      1,
      false,
    );
  }
  const ceiling = Math.min(ledge - 0.23, 9.56);
  if (ceiling > 6) {
    trim(2.94, 0, 3.92, ceiling, 0.085, d - 0.31, 0);
    trim(3.69, 0, ceiling - 0.15, ceiling, 0.81, d, 1);
    trim(4.5, 0, ceiling - 0.14, ceiling - 0.075, 0.018, d - 0.2, 2, 0.61);
    for (let k = -3; k <= 3; k++) {
      trim(3.12, (k * (d - 0.6)) / 3, 3.83, ceiling, 0.18, 0.16, 1);
    }
  }
  for (const dir of [-1, 1]) {
    const pos = dir * (clear - 0.51);
    trim(0.04, pos, ledge, cap, 0.31, 0.19, 1);
    trim(0.04, pos - dir * 0.51, ledge, cap, 0.24, 0.12, 1);
    trim(5.43, dir * d * 0.52, 3.8, 4.27, 0.73, 1.24, 1);
    const x = side - sign * 5.43;
    const center = z + dir * d * 0.52;
    const y = 8.86 + rev * 2.71 + dir * 0.63;
    a.tower(x, center, 4.27, y, 0.21, 0.21, 0, 1, 0.6, rev, 0.48, false);
    for (let i = 0; i < 10; i++) {
      const t = i * 2.4 + rev * 9;
      const dx = Math.cos(t),
        dz = Math.sin(t);
      const point = (r, h, m) => [
        x + r * dx + m * dz,
        y + h,
        center + r * dz - m * dx,
      ];
      const l = 2.36 - i * 0.12;
      const high = 0.5 + i * 0.094;
      const edge = (p, q, r, s) => {
        a.quad(p, q, r, s, 5, ink, i * 0.1, 1, 1);
        a.quad(q, p, s, r, 5, ink, i * 0.1, 1, 1);
      };
      const left = point(l * 0.54, high, -0.32);
      const right = point(l * 0.54, high, 0.32);
      edge(point(0, 0, -0.045), point(0, 0, 0.045), right, left);
      edge(
        left,
        right,
        point(l, high - 1.83 + i * 0.18, 0.025),
        point(l, high - 1.83 + i * 0.18, -0.025),
      );
    }
  }
}

function skyscraper(a, i, j, x, z, rand, night) {
  const sign = i < 0 ? -1 : 1,
    near = Math.abs(i) === 1;
  const top = night
    ? near
      ? 93 + rand() ** 1.53 * 217
      : 112 + rand() * 299
    : near
      ? 31 + rand() ** 1.66 * 141
      : 19 + rand() ** 1.275 * 243;
  const w = 13 + rand() * 9,
    d = 14 + rand() * 10;
  const rev = rand(),
    ink = rand(),
    corner = rand() > 0.32 ? 2 + rand() * (Math.min(w, d) - 4) : 0;
  const tier = top > 95 && rand() < 0.72;
  const shoulder = tier ? 0.62 + rand() * 0.21 : 1;
  const ledge = 5.28 + Math.floor(rand() * 6) * 2.12;
  a.tower(x, z, -0.08, ledge, w + 3, d + 2, 1.7, 1, ink, rev);
  a.tower(x, z, ledge, top * shoulder, w, d, corner, 0, ink, rev);
  if (tier) {
    const ratio = 0.59 + rand() * 0.25;
    a.tower(
      x,
      z,
      top * shoulder,
      top,
      w * ratio,
      d * ratio,
      corner * ratio,
      0,
      ink,
      rev * 0.77,
      0.85,
    );
    if (near)
      a.tower(
        x,
        z,
        top * shoulder - 0.82,
        top * shoulder + 0.32,
        w + 0.27,
        d + 0.27,
        corner,
        2,
        ink,
        rev,
        1,
        false,
      );
  }
  // A different silhouette above the roofline on every block.
  if (rev > 0.46) {
    const half = Math.min(w, d) * 0.57;
    a.tower(x, z, top, top + 3.8, half, half, 0, 1, ink, rev);
    if (rev > 0.64) {
      const h = top + 7 + rand() * 32;
      a.tower(x, z, top + 3.8, h, 0.75, 0.75, 0, 1, ink, rev, 0.23);
      a.tower(x, z, h, h + 0.91, 0.47, 0.47, 0, 4, 0.34, rev, 1, false);
    }
  }
  if (night && near) {
    // Cantilevered illuminated observation decks with end caps and thin guard lights.
    for (let b = 46 + Math.floor(39 * rev); b < top * shoulder - 4; b += 65) {
      a.tower(x, z, b, b + 1.23, w + 2.92, d + 1.49, corner + 1, 1, ink, rev);
      a.tower(
        x,
        z,
        b + 0.5,
        b + 0.76,
        w + 2.94,
        d + 1.51,
        corner + 1,
        2,
        ink,
        rev,
        1,
        false,
      );
      for (const q of [-1, 1]) {
        a.tower(
          x - sign * (w + 1.4),
          z + q * d * 0.58,
          b - 6.1,
          b + 3.4,
          1.5,
          1.48,
          0.5,
          1,
          ink,
          rev,
        );
        a.tower(
          x - sign * (w + 2.93),
          z + q * d * 0.58,
          b - 4.1,
          b + 3.2,
          0.12,
          0.17,
          0.0,
          2,
          ink,
          rev,
          1,
          false,
        );
      }
    }
  }
  if (!near) return;
  const side = x - sign * w,
    front = z + d;
  // Lift shafts and luminous architectural blades.
  const height = top * shoulder + 0.027;
  const bladeWidth = Math.max(0.56, Math.min((w - corner) * 0.22, 2.1));
  const shaft = x - sign * (w - corner - bladeWidth * 0.93);
  a.tower(shaft, front + 0.51, ledge, height, bladeWidth, 1.07, 0, 1, ink, rev);
  a.tower(
    shaft,
    front + 1.67,
    ledge + 1.31,
    height - 0.68,
    bladeWidth * 0.33,
    0.117,
    0,
    2,
    ink,
    rev,
    1,
    false,
  );
  const y = Math.min(
    Math.max(ledge + 1, 0.57 * height),
    ledge + 8 + rand() * 45,
  );
  if (j % 3 !== 1 && d - corner > 4) {
    const width = Math.min(d - corner - 0.6, 9.5);
    a.tower(
      side - sign,
      z,
      y - 0.46,
      y + width + 0.46,
      1.19,
      width + 0.61,
      0,
      1,
      ink,
      rev,
    );
    ad(
      a,
      -sign,
      side - sign * 2.236,
      y,
      z,
      width,
      width,
      ink,
      Math.floor(rand() * 8),
      true,
    );
  } else if (w - corner > 4) {
    const width = Math.min(w - corner - 0.7, 8);
    ad(
      a,
      1,
      x,
      y,
      front + 0.092,
      width,
      width,
      ink,
      Math.floor(rand() * 8),
      false,
    );
  }
  if (rand() > 0.36) {
    for (let k = 0; k < 2; k++) {
      let floor = ledge + (height - ledge) * (0.22 + 0.39 * k);
      a.tower(
        x,
        z,
        floor,
        floor + 1.26,
        w + 1.05,
        d + 1.05,
        corner,
        1,
        ink,
        rev,
      );
      a.tower(
        x,
        z,
        floor + 0.15,
        floor + 0.56,
        w + 1.147,
        d + 1.147,
        corner,
        2,
        ink,
        rev,
        1,
        false,
      );
    }
  }
  promenade(a, sign, side, z, d, d - corner, ledge, height, ink, rev);
  // Elevated quay, landing lights and a guide strip along the open water.
  a.tower(side - sign * 2.5, z, -0.09, 3.8, 4.2, d + 3, 0.94, 1, ink, rev);
  a.tower(
    side - sign * 6.75,
    z,
    2.92,
    3.18,
    0.18,
    d + 2.55,
    0,
    2,
    0.157,
    rev,
    1,
    false,
  );
  for (let c of [-1, 1]) {
    const bx = side - sign * 5.91,
      bz = z + c * (d + 1.06);
    a.tower(bx, bz, 3.8, 6.45, 0.419, 0.419, 0, 1, ink, rev);
    a.tower(bx, bz, 6.45, 7.53, 0.39, 0.39, 0, 2, 0.611, rev, 1, false);
  }
}
// Covered pedestrian crossings and tapered elevator pylons. Bounds include
// beams and guardrails. No supports intrude into the racing gate envelopes.
function crossing(a, j) {
  const bridges = { [-5]: 74, [-12]: 61, [-18]: 95, [-26]: 72 };
  const y = bridges[j];
  if (!y) return;
  const z = j * street,
    x = channel(z),
    ink = j % 2 === 0 ? 0.563 : 0.114;
  a.tower(x, z, y, y + 2.7, 51, 4.6, 1.3, 1, ink, 0.5);
  a.tower(x, z, y + 2.7, y + 6.6, 48, 3.8, 1, 0, ink, 0.4);
  a.tower(x, z, y + 6.6, y + 7.86, 49, 4.41, 1.36, 1, ink, 0.52);
  for (let i of [-1, 1]) {
    const bank = x + i * 32.4;
    a.tower(bank, z, 0, y + 11, 3.81, 5.86, 1.71, 1, ink, 0.69);
    a.tower(bank, z, 5, y + 26, 2.4, 6.6, 1.6, 0, ink, 0.37, 0.69);
    a.tower(bank, z, y + 26, y + 43, 0.81, 0.81, 0, 1, ink, 0.6, 0.16);
    a.tower(bank, z, y + 43, y + 44, 0.41, 0.41, 0, 4, 0.32, 0.71, 1, false);
    a.tower(bank, z + 5.88, 4, y + 12, 0.53, 0.291, 0, 2, ink, 0.6, 1, false);
    a.tower(
      x,
      z + 4.622 * i,
      y + 0.52,
      y + 1.09,
      33.4,
      0.15,
      0,
      2,
      ink,
      0.44,
      1,
      false,
    );
    a.tower(
      x,
      z + 4.476 * i,
      y + 6.82,
      y + 7.16,
      33.4,
      0.16,
      0,
      2,
      ink,
      0.56,
      1,
      false,
    );
    for (let k = 0; k < 8; k++) {
      const left = x - 32 + k * 8,
        high = y + 6.66,
        low = y + 2.39,
        b = z + i * 3.93;
      const p = [left, high, b],
        q = [left + 0.91, high, b],
        r = [left + 7.23, low, b],
        s = [left + 6.32, low, b];
      a.quad(s, r, q, p, 1, ink, 0.5, 1, 6);
      a.quad(p, q, r, s, 1, ink, 0.5, 1, 6);
    }
    for (let k of [-1, 1]) {
      const b = z + k * 4.18,
        high = y + 22.6;
      const p = [bank, high, b],
        q = [bank + i * 0.91, high, b],
        r = [x + i * 4.73, y + 7.73, b],
        s = [x + i * 3.11, y + 7.73, b];
      a.colliders.push({
        beam: [(p[0] + q[0]) * 0.5, high, b, (r[0] + s[0]) * 0.5, y + 7.73],
      });
      a.quad(p, q, r, s, 1, ink, 0.61, 1, 35);
      a.quad(s, r, q, p, 1, ink, 0.61, 1, 35);
      for (let l = 0; l < 4; l++) {
        const dx = 9 + l * 5.7;
        a.tower(
          x + i * dx,
          b,
          y + 7.63,
          y + 7.77 + (dx - 3) * 0.51,
          0.167,
          0.167,
          0,
          1,
          ink,
          0.38,
        );
      }
    }
  }
}

// Port authority towers rise out of the three harbor basins. Their collars,
// service gantries and antennas share the same collision volumes as the mesh.
function harbor(a, x, z, side, variant) {
  const top = side < 0 ? 86 + variant * 17 : 59 + variant * 11,
    ink = side > 0 ? 0.159 : 0.534;
  function drum(base, y, r, t, mode, hue = ink, offset = 0) {
    const n = 20;
    const point = (k, w, Y) => [
      x + offset + Math.cos((k * Math.PI * 2) / n) * w,
      Y,
      z - Math.sin((k * Math.PI * 2) / n) * w,
    ];
    for (let k = 0; k < n; k++) {
      const p = point(k, r, base),
        q = point(k + 1, r, base),
        s = point(k, t, y),
        u = point(k + 1, t, y);
      a.quad(p, q, u, s, mode, hue, 0.338, (2 * Math.PI * r) / n, y - base);
      a.quad(s, u, [x + offset, y, z], [x + offset, y, z], 1, ink, 0.43, 4, 4);
      if (base > 6)
        a.quad(
          q,
          p,
          [x + offset, base, z],
          [x + offset, base, z],
          1,
          ink,
          0.31,
          4,
          4,
        );
    }
    a.colliders.push({
      x: x + offset,
      z,
      y: base,
      top: y,
      w: r,
      d: r,
      scale: t / r,
      round: true,
    });
  }
  drum(0, 4.1, 21, 21, 1);
  drum(4.1, 5, 21, 20, 2);
  drum(5, 11, 20, 14, 1);
  drum(11, top - 16, 14, 8, 0);
  for (let i = 0; i < 4; i++) {
    const t = (i * PI) / 2 - 0.121;
    const px = x + Math.sin(t) * 10,
      pz = z + Math.cos(t) * 10;
    a.tower(px, pz, 10, top - 9, 1.87, 1.87, 0.53, 1, ink, 0.43, 0.69);
    a.tower(
      px + 1.79 * Math.sin(t),
      pz + 1.79 * Math.cos(t),
      11,
      top - 12,
      0.39,
      0.39,
      0,
      2,
      ink,
      0.33,
      1,
      false,
    );
  }
  // Upper glass gallery, then a smaller observation deck above the trusses.
  drum(top - 16, top - 8, 9, 23, 1);
  drum(top - 8, top - 6.87, 23, 24, 2);
  drum(top - 6.87, top + 3, 23.91, 22, 0);
  drum(top + 3, top + 4.06, 22.43, 23, 2);
  drum(top + 4.06, top + 7, 23, 19, 1);
  drum(top + 7, top + 8, 19, 17, 2);
  drum(top + 8, top + 24, 11, 9, 0);
  drum(top + 24, top + 26, 16, 15, 1);
  drum(top + 26, top + 27, 15, 14, 2);
  drum(top + 27, top + 33, 14, 6, 0);
  drum(top + 33, top + 62, 4.38, 1.29, 1);
  a.tower(x, z, top + 62, top + 87, 0.714, 0.714, 0, 1, ink, 0.12, 0.19);
  a.tower(x, z, top + 87, top + 89, 0.69, 0.69, 0, 4, 0.34, 0.73, 1, false);
  if (variant === 2) {
    // Folded terminal piers leave the center of the bay clear for touchdown.
    a.tower(x, z + 3.1, -0.07, 5.5, 23, 27, 4.47, 1, ink, 0.69);
    a.tower(x, z + 3.1, 5.5, 6.17, 23, 27, 4.29, 2, ink, 0.42);
    a.tower(x, z + 18, 6.11, 21.5, 19, 8, 1.91, 0, ink, 0.76, 0.93);
    a.tower(x, z + 18, 21.5, 24.38, 21.28, 9.23, 1.43, 1, ink, 0.83);
    ad(a, 1, x, 8, z + 26.12, 12, 11, ink, 4, false);
    for (let j of [-1, 1]) {
      a.tower(
        x + j * 16.8,
        z + 26.086,
        6.1,
        22.6,
        0.38,
        0.38,
        0,
        2,
        ink,
        0.2,
        1,
        false,
      );
    }
  }
}

// The navigable district is shared with the server. Keep terraces and
// crowns inside its collision volumes and the outer skyline beyond the map.
function arenaQuarter(a, t, index) {
  const { x, z, w, d, top } = t;
  const rand = sequence(9182 + index * 5521),
    hue = rand(),
    seed = rand();
  const cut = 1.3 + 2.6 * rand();
  const panel = (y, h, W, D, c, material, ink = hue, offX = 0, offZ = 0) =>
    a.tower(
      x + offX,
      z + offZ,
      y,
      y + h,
      W,
      D,
      c,
      material,
      ink,
      seed,
      1,
      false,
    );
  // Horizontal ribs alternate with the bronze aprons of the glass towers.
  const tight = index % 3 === 0;
  if (index % 2) {
    for (const face of [-1, 1]) {
      const dx = face * (w - 0.24);
      for (const zOff of [-0.6, 0, 0.6]) {
        panel(
          top * 0.09,
          top * 0.84,
          0.51,
          0.47,
          0.12,
          1,
          hue,
          dx,
          zOff * (d - cut),
        );
        panel(
          top * 0.13,
          top * 0.76,
          0.046,
          0.128,
          0,
          2,
          0.29,
          dx + 0.523 * face,
          zOff * (d - cut),
        );
      }
    }
  }
  panel(-0.1, 2.9, w, d, 1, 1);
  panel(1.91, 0.16, w + 0.035, d + 0.035, 1, 2);
  panel(2.81, 4.14, w - 0.53, d - 0.5, cut, 0);
  panel(6.91, 0.58, w, d, cut, 1);
  panel(7.46, top - 9.17, w - 0.2, d - 0.2, cut, 0);
  for (let y = 10.4; y < top - 4; y += tight ? 4.7 : 11.35 + (index % 4)) {
    panel(y, 0.38, w + 0.08, d + 0.08, cut, 1);
    panel(y + 0.38, 0.055, w + 0.13, d + 0.13, cut, 2);
  }
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      const pillarX = s * (w - cut - 1.42),
        pillarZ = k * (d - 0.18);
      panel(6.2, top - 7.5, 1.02, 0.37, 0.09, 1, hue, pillarX, pillarZ);
      if (index % 3)
        panel(
          10,
          top - 16,
          0.065,
          0.09,
          0,
          2,
          hue,
          pillarX,
          pillarZ + k * 0.39,
        );
    }
    for (let i = 0; i < 4; i++) {
      const dz = (i - 1.5) * (d - cut) * 0.41;
      panel(3, top - 4, 0.26, 0.23, 0.04, 1, hue, s * (w - 0.12), dz);
    }
    if (index % 2 === 0) {
      // Recessed, stepped exhaust banks along the waterline.
      for (let j = 0; j < 7; j++) {
        panel(0.64, 0.55, 0.47, 0.74, 0.13, 1, hue, s * w, (j - 3) * 2.65);
      }
    }
  }
  panel(top - 1.73, 1.3, w, d, cut, 1);
  panel(top - 0.41, 0.11, w, d, cut, 2);
  panel(top - 0.3, 0.3, w - 0.5, d - 0.5, cut, 1);
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      panel(
        top,
        0.19,
        0.16,
        0.16,
        0,
        4,
        0.34,
        (w - cut - 1) * dx,
        (d - 1) * dz,
      );
  for (let i = 0; i < 5; i++) {
    panel(top, 0.24, 1.03, d * 0.43, 0.21, 1, hue, (i - 2) * 2.42, 0);
    for (let k = 0; k < 8; k++)
      panel(
        top + 0.24,
        0.055,
        0.87,
        0.09,
        0,
        1,
        0.1,
        (i - 2) * 2.42,
        (k - 3.5) * d * 0.095,
      );
  }
  if (index % 3 !== 1) {
    const y = top * (index % 2 ? 0.68 : 0.48);
    const sx = Math.sign(-x);
    ad(
      a,
      sx,
      x + sx * (w + 0.25),
      y,
      z,
      Math.min(d * 0.75, 12),
      7.4,
      hue,
      index % 6,
      true,
    );
  }
}

function createBlock(cx, cz, seed, arena, night) {
  const a = new Architecture();
  if (arena && cx === 0 && cz === 0)
    harborBlocks.forEach((tower, i) => arenaQuarter(a, tower, i));
  if (arena && cx === 0 && cz === 0) {
    // East and west suspension lines run outside the playable volume.
    for (const side of [-1, 1]) {
      const z = side * 251;
      const level = side > 0 ? 65 : 41;
      const slab = (x, y, w, h, d, m) =>
        a.tower(x, z, y, y + h, w, d, 0, m, 0.37, 0.45, 1, false);
      slab(0, level, 306, 2.29, 4.14, 1);
      slab(0, level + 0.42, 306, 0.21, 4.29, 2);
      slab(0, level + 2.35, 306, 0.69, 3.98, 1);
      for (const x of [-108, 108]) {
        slab(x, -0.2, 6, 6, 6, 1);
        for (const offset of [-3.45, 3.45]) {
          slab(x + offset, 4, 1.9, level + 73, 4, 1);
          slab(x + offset, level + 77, 1.92, 0.74, 4.01, 2);
        }
        slab(x, level + 73, 5.3, 1.4, 4, 1);
        for (const sign of [-1, 1])
          for (let i = 0; i < 13; i++) {
            const low = x + sign * (18 + i * 6.4),
              high = x + sign * 3.58,
              y = level + 73 - i * 0.89;
            a.quad(
              [high - 0.26, y, z],
              [low - 0.26, level + 3, z],
              [low + 0.26, level + 3, z],
              [high + 0.26, y, z],
              1,
              0.5,
              0.5,
              1,
              108,
            );
            a.quad(
              [high + 0.26, y, z],
              [low + 0.26, level + 3, z],
              [low - 0.26, level + 3, z],
              [high - 0.26, y, z],
              1,
              0.5,
              0.5,
              1,
              108,
            );
          }
      }
    }
  }
  for (let i = cx * count - 2; i <= cx * count + 2; i++) {
    if (i === 0) {
      if (!arena)
        for (let j = cz * count - 2; j <= cz * count + 2; j++) crossing(a, j);
      continue;
    }
    for (let j = cz * count - 2; j <= cz * count + 2; j++) {
      const z = j * street;
      if (!arena && Math.abs(i) === 1) {
        if (j === -31) {
          harbor(a, channel(z) + i * 66, z, i, 2);
          continue;
        }
        if (Math.abs(z + 1788) < 99) continue;
        if ((j === -7 && i > 0) || (j === -16 && i < 0)) {
          harbor(a, channel(z) + i * street, z, i, 1);
          continue;
        }
      }
      const key = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x1b873593) ^ seed;
      const rand = sequence(Math.imul(key ^ (key >>> 16), 0x85ebca6b));
      const x = i * street + channel(z) + (rand() - 0.5) * 5;
      if (!arena || Math.hypot(x, z) > 276)
        skyscraper(a, i, j, x, z, rand, night);
    }
  }
  return a;
}
function intersects(b, pos, r) {
  if (b.beam) {
    const [x, y, z, endX, endY] = b.beam;
    const u = endX - x,
      v = endY - y,
      dx = pos.x - x,
      dy = pos.y - y;
    const f = clamp((dx * u + dy * v) / (u * u + v * v));
    return (
      (dx - f * u) ** 2 + (dy - f * v) ** 2 + (pos.z - z) ** 2 <=
      (r + 0.46) ** 2
    );
  }
  const { x, z, y, top, w, d, cut, scale } = b;
  if (pos.y < y - r || pos.y > top + r) return false;
  const k =
    1 + (scale - 1) * clamp((pos.y + (scale > 1 ? r : -r) - y) / (top - y));
  if (b.round) return (pos.x - x) ** 2 + (pos.z - z) ** 2 <= (w * k + r) ** 2;
  const dx = Math.abs(pos.x - x) - w * k,
    dz = Math.abs(pos.z - z) - d * k;
  if (dx > r || dz > r || dx + dz > Math.SQRT2 * r - cut * k) return false;
  return Math.max(0, dx) ** 2 + Math.max(0, dz) ** 2 <= r * r;
}
export function buildSurface(
  scene,
  seed = 7235,
  { arena = false, night = false } = {},
) {
  const root = new T.Group();
  scene.add(root);
  const prevFog = scene.fog;
  scene.fog = new T.FogExp2(night ? 0x174159 : 0xcb8993, 0.0033);
  const hemi = new T.HemisphereLight(0xb1ceff, 0xa48ab4, 1.63);
  const sun = new T.DirectionalLight(0xffbb7a, 3.98);
  sun.position.copy(sunAxis).multiplyScalar(5);
  const bounce = new T.DirectionalLight(0x9cc8ff, 1.32);
  bounce.position.set(1, 1, 1);
  if (night) {
    hemi.color.set(0x71a1dc);
    hemi.groundColor.set(0x3e668b);
    sun.color.set(0xbdefff);
    sun.intensity = 2.8;
    bounce.color.set(0xfb6662);
    bounce.intensity = 0.72;
  }
  root.add(hemi, sun, bounce);
  const uniforms = {
    night: { value: night ? 1 : 0 },
    sunlight: { value: sunAxis },
    tick: { value: 0 },
    noiseMap: { value: noiseMap(seed) },
    office: { value: curtain(seed) },
    signage: { value: signage() },
    distant: { value: horizon(seed) },
  };
  const towers = new T.ShaderMaterial({
    uniforms,
    vertexShader: cityVert,
    fragmentShader: cityFrag,
  });
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  const canal = createCanal(uniforms, oceanVert, atmosphere + oceanFrag);
  const water = canal.water;
  const traffic = airways(uniforms, seed, { arena, channel, night });
  root.add(sky, water, traffic.mesh);
  const active = new Map();
  let lastX = Infinity,
    lastZ = Infinity;
  function stream(cx, cz) {
    for (const [key, t] of active)
      if (Math.max(Math.abs(t.i - cx), Math.abs(t.j - cz)) > radius) {
        t.mesh.geometry.dispose();
        root.remove(t.mesh);
        canal.reflection.remove(t.mirror);
        active.delete(key);
      }
    for (let i = cx - radius; i <= cx + radius; i++)
      for (let j = cz - radius; j <= cz + radius; j++) {
        const key = i + ":" + j;
        let t = active.get(key);
        if (!t) {
          const blockMesh = createBlock(i, j, seed, arena, night);
          const mesh = new T.Mesh(blockMesh.geometry(), towers);
          const mirror = new T.Mesh(mesh.geometry, towers);
          mirror.scale.y = -1;
          root.add(mesh);
          canal.reflection.add(mirror);
          t = { i, j, mesh, mirror, colliders: blockMesh.colliders };
          active.set(key, t);
        }
        t.mirror.visible = Math.max(Math.abs(i - cx), Math.abs(j - cz)) < 2;
      }
  }
  function update(pos, time) {
    uniforms.tick.value = time;
    traffic.update(pos, time);
    water.position.set(pos.x, 0, pos.z);
    const x = Math.round((pos.x - channel(pos.z)) / block),
      z = Math.round(pos.z / block);
    if (arena && Number.isFinite(lastX)) return;
    if (lastX !== x || lastZ !== z) {
      stream(x, z);
      lastX = x;
      lastZ = z;
    }
  }
  function collide(pos, r = 2.41) {
    const x = (pos.x - channel(pos.z)) / block,
      z = pos.z / block;
    for (const t of active.values()) {
      if (
        Math.abs(x - t.i) > 0.754 + r / block ||
        Math.abs(z - t.j) > 0.599 + r / block
      )
        continue;
      for (const b of t.colliders) if (intersects(b, pos, r)) return true;
    }
    return false;
  }
  function dispose() {
    for (const { mesh } of active.values()) mesh.geometry.dispose();
    active.clear();
    traffic.dispose();
    for (let obj of [sky, water]) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
    towers.dispose();
    canal.dispose();
    for (let { value } of Object.values(uniforms))
      if (value?.isTexture) value.dispose();
    scene.remove(root);
    scene.fog = prevFog;
  }
  update(new T.Vector3(), 0);
  return {
    update,
    height: () => 0,
    collide,
    trafficContact: traffic.contact,
    points: route.map((p) => p.slice()),
    dispose,
  };
}
