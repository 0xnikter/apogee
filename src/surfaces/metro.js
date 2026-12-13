import * as T from "three";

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
const sunAxis = new T.Vector3(-0.052, 0.217, -1).normalize();
const clamp = (t) => Math.max(0, Math.min(1, t));
function channel(z) {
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
// Each channel has a physical meaning. R is glass coverage, G is warm
// interior light, B separates painted mullions, chrome and unlit spandrels.
function curtain(seed) {
  return textile(1024, 1024, (g) => {
    const rand = sequence(seed);
    const fill = (r, b, c, x, y, w, h) => {
      g.fillStyle = "rgb(" + (r | 0) + "," + (b | 0) + "," + (c | 0) + ")";
      g.fillRect(x, y, w, h);
    };
    fill(0, 0, 33, 0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 64) {
      const on = rand() > 0.42;
      let energy = 0;
      for (let x = 0; x < 1024; x += 32) {
        if (x === 0 || rand() > 0.68)
          energy = on && rand() > 0.5 ? 47 + rand() * 185 : 0;
        const r = 130 + rand() * 117;
        fill(0, 0, 160, x, y, 32, 1);
        fill(0, 0, 81, x, y + 3, 32, 5);
        fill(16, 0, 115, x, y + 10, 32, 7);
        fill(r, 0, 20, x + 1, y + 18, 29, 43);
        const power = energy * (0.82 + 0.18 * rand());
        const base = 20 + Math.floor(rand() * 20);
        const top = rand() > 0.67 ? 26 + Math.round(rand() * 18) : 19;
        fill(r * 0.93, power, base, x + 1, y + top, 29, 59 - top);
        fill(253, power * 1.35, 120, x + 4, y + top, 23, 2);
        fill(r, power * 0.78, base, x + 1, y + 37, 29, 22);
        if (rand() > 0.51)
          fill(
            36,
            power * 0.13,
            44,
            x + rand() * 17,
            y + 43,
            7 + rand() * 10,
            16,
          );
        if (rand() > 0.7) fill(11, 0, 122, x + 14, y + 16, 2, 47);
        fill(0, 0, 133, x + 30, y + 1, 1, 62);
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
 uniform float tick;
 uniform vec3 sunlight;
 uniform sampler2D noiseMap;
 float grain(vec2 x){return texture2D(noiseMap,x).r;}
 vec3 western(vec3 d){
  float t=clamp(d.y,0.,1.);
  float face=max(0.,dot(d,sunlight));
  vec3 c=mix(vec3(.83,.56,.59),vec3(.29,.375,.63),smoothstep(.0,.48,t));
  c=mix(c,vec3(.06,.12,.29),smoothstep(.34,.95,t));
  c=mix(c,vec3(.256,.28,.435),smoothstep(.0,.32,-d.y));
  c+=vec3(.21,.105,.017)*pow(face,4.);
  c=mix(c,vec3(1.,.616,.303),pow(face,15.)*.79);
  c+=vec3(.334,.295,.176)*pow(face,83.);
  c+=vec3(.14,.155,.33)*pow(face,550.);
  return c;
 }
 uniform sampler2D distant;
 vec3 skyColor(vec3 d){
  float face=max(0.,dot(d,sunlight));
  vec3 c=western(d);
  // A pale, partly lit moon is visible above the eastern roofs in free flight.
  vec3 moon=normalize(vec3(.865,.634,-.293));
  float incidence=dot(moon,d);
  if(incidence>.969){
    vec3 radial=(d-incidence*moon)/.159;
    float rr=dot(radial,radial);
    if(rr<1.){
      vec3 normal=radial-moon*sqrt(max(.001,1.-rr));
      float phase=max(0.,dot(normal,sunlight));
      vec2 uv=radial.zy*.057+vec2(.63,.42);
      float rock=.45*grain(uv)+.32*grain(uv*2.7)+.22*grain(uv*8.);
      vec3 disk=vec3(.236,.292,.534)+vec3(.956,.752,.634)*sqrt(phase)*(.546+.417*rock);
      disk+=vec3(.25,.189,.119)*pow(rr,12.);
      c=mix(c,disk,(1.-smoothstep(.988,1.,rr))*.77);
    }
  }
  vec2 u=d.xz/(max(.0,d.y)+.062)*.037+vec2(.0018*tick,0.);
  u.y*=1.87;
  float n=.44*grain(u)+.27*grain(u*2.35)+.17*grain(u*5.36)+.08*grain(u*11.87)+.04*grain(u*25.39);
  float thickness=smoothstep(.415,.674,n)*smoothstep(.047,.208,d.y);
  vec3 rim=mix(vec3(.36,.347,.57),vec3(1.,.597,.397),pow(face,4.));
  rim+=vec3(.16,.109,.081)*(1.-smoothstep(.474,.638,n));
  c=mix(c,rim,thickness*.76);
  c+=vec3(.94,.89,.53)*smoothstep(.99944,.99952,face);
  vec2 h=vec2(atan(d.x,-d.z)/6.2831853+.5,clamp(d.y*2.66,.005,.995));
  float silhouettes=texture2D(distant,h).r;
  vec3 fog=mix(vec3(.32,.33,.51),vec3(.76,.377,.32),pow(face,10.));
  c=mix(c,fog,.56*silhouettes*(1.-smoothstep(.012,.139,-d.y)));
  return c;
 }
 vec3 haze(vec3 c,vec3 d,float distanceToEye,float y){
  float f=max(0.,dot(d,sunlight));
  float mist=1.-exp(-distanceToEye*.0035*exp(-max(0.,y-14.)*.005));
  vec3 smog=mix(vec3(.365,.335,.516),vec3(.892,.55,.418),pow(f,6.));
  smog+=vec3(.217,.19,.093)*pow(f,40.);
  smog=mix(smog,western(d),smoothstep(54.,281.,y)*.8);
  c=mix(c,smog,mist);
  if(distanceToEye>318.)c=mix(c,skyColor(d),smoothstep(318.,493.,distanceToEye));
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
  return x<.22?vec3(.11,.874,1.):x<.49?vec3(1.,.345,.174):x<.74?vec3(1.,.763,.382):x<.88?vec3(.27,.46,1.):vec3(.97,.264,.571);
 }
 void main(){
  vec3 dir=worldPos-cameraPosition;
  float dist=length(dir);
  vec3 d=dir/max(.001,dist);
  vec3 n=normalize(wallNormal);
  float y=abs(worldPos.y);
  float mode=info.x,code=info.y,r=info.z;
  vec3 neon=tint(code);
  float sun=clamp(dot(n,sunlight),0.,1.);
  vec3 base=vec3(.104,.129,.207)+.088*r;
  base+=vec3(.346,.164,.085)*sun*smoothstep(8.,85.,y);
  vec2 chart=tile;
  bool wet=worldPos.y<0.;
  if(wet){
   d.y=-d.y;
   float delta=grain(worldPos.xz*.011+tick*.013);
   chart+=vec2(delta-.5,0.)*4.;
  }
  vec3 c;
  if(mode<.5){
   vec3 reflected=reflect(d,n);
   vec2 st=chart/(vec2(61.,58.)*(.75+.46*r))+vec2(floor(r*8.)*.125,0.);
   vec3 detail=texture2D(office,st).rgb;
   float repeatCount=4.+floor(r*8.);
   float strip=abs(fract(st.x*repeatCount)-.5);
   float horizontal=abs(fract(st.y*2.)-.5);
   float steel=smoothstep(.454,.486,strip);
   float frame=smoothstep(.462,.479,horizontal);
   float glint=pow(max(0.,dot(reflected,sunlight)),96.);
   vec3 sky=western(reflected);
   float wash=smoothstep(-.22,.65,reflected.y);
   vec3 high=sky*(.28+wash*.38)*(1.-steel*.38);
   high+=vec3(1.,.5,.24)*glint*(.42+.44*wash);
   vec3 glass=base*(.54+detail.b*.67)+high*detail.r;
   glass+=vec3(.064,.052,.04)*frame;
   glass*=.65+.35*smoothstep(1.,64.,y);
   glass+=mix(vec3(1.,.646,.388),vec3(.54,.779,1.),step(.58,r))*detail.g*(.68+code*.32);
   c=mix(glass,base*1.25,steel*.68);
   float accent=smoothstep(.482,.5,horizontal);
   float line=smoothstep(.45,.5,strip);
   c+=neon*accent*(.22+.35*step(.74,r));
   c+=neon*line*step(.64,code)*.36;
  }else if(mode<1.5){
   vec3 p=texture2D(office,chart*.0214).rgb;
   c=base*(.78+.21*n.y+p.b*.52)+.066*p.r;
   c+=vec3(.032,.014,.017)*step(.81,fract(tile.y*.69));
  }else if(mode<2.5){
   c=neon*1.16+vec3(.246,.149,.153);
  }else if(mode<3.5){
   vec2 offset=vec2(mod(r,2.),3.-floor(r*.5));
   float glow=texture2D(signage,(offset+chart)*vec2(.5,.25)).r;
   c=base*.31+neon*(.174+.852*glow)+vec3(.29)*glow;
   c*=.948+.052*sin(chart.y*168.+tick*6.);
  }else{
   c=neon*1.07+vec3(.67)*smoothstep(.42,.92,sin(tick*4.+r*13.));
  }
  c=haze(c,d,dist,y);
  if(wet)c*=.62;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }
`;
const oceanVert = `
 varying vec3 p;
 void main(){
  vec4 pos=modelMatrix*vec4(position,1.);
  p=pos.xyz;
  gl_Position=projectionMatrix*viewMatrix*pos;
 }
`;
const oceanFrag =
  atmosphere +
  `
 varying vec3 p;
 void main(){
  vec3 direction=p-cameraPosition;
  float distanceToEye=length(direction);
  vec3 d=direction/max(.001,distanceToEye);
  vec2 st=p.xz*vec2(.005,.017);
  float wave=.52*grain(st+tick*.009)+.3*grain(1.738*st-tick*.015)+.18*grain(3.47*st+vec2(.18,-.013*tick))-.5;
  float grazing=pow(1.-abs(d.y),4.);
  vec3 normal=normalize(vec3(wave*.193,1.,wave*.063));
  vec3 r=reflect(d,normal);
  float sparkle=pow(max(0.,dot(r,sunlight)),470.);
  vec3 sea=mix(vec3(.021,.079,.139),western(r)*.665,.18+.76*grazing);
  sea+=wave*vec3(.327,.36,.404)+sparkle*vec3(1.36,.71,.325);
  float mixFactor=clamp(.69-grazing*.29+wave*.78,.16,.98);
  sea=haze(sea,d,distanceToEye,0.);
  gl_FragColor=vec4(sea,max(smoothstep(242.,348.,distanceToEye),mixFactor));
 }
`;
// Sidewalk signage faces the canal. Reverse UVs on the opposite bank.
function ad(a, face, x, y, z, w, h, ink, id, axisX) {
  const p = (u, v) =>
    axisX ? [x, y + h * v, z - face * u * w] : [x + face * u * w, y + h * v, z];
  a.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), 3, ink, id, 1, 1);
}
function skyscraper(a, i, j, x, z, rand) {
  const sign = i < 0 ? -1 : 1,
    near = Math.abs(i) === 1;
  const top = near ? 31 + rand() ** 1.66 * 141 : 19 + rand() ** 1.275 * 243;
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
  // Elevated quay, landing lights and a guide strip along the open water.
  a.tower(side - sign * 2.5, z, -0.09, 3.8, 4.2, d + 3, 0.94, 1, ink, rev);
  a.tower(
    side - sign * 6.75,
    z,
    2.78,
    3.36,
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

function createBlock(cx, cz, seed) {
  const a = new Architecture();
  for (let i = cx * count - 2; i <= cx * count + 2; i++) {
    if (i === 0) {
      for (let j = cz * count - 2; j <= cz * count + 2; j++) crossing(a, j);
      continue;
    }
    for (let j = cz * count - 2; j <= cz * count + 2; j++) {
      const z = j * street;
      if (Math.abs(i) === 1) {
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
      skyscraper(a, i, j, x, z, rand);
    }
  }
  return a;
}
// Service craft traverse lateral streets and follow a pair of dedicated
// guideways up the canal. Each stream wraps well outside the visible range.
function airways(uniforms, seed) {
  const a = new Architecture();
  const sections = [
    [-3.35, 0.49, -0.13, 0.14],
    [-1.28, 1.21, -0.51, 0.713],
    [1.518, 1.179, -0.508, 0.694],
    [2.74, 0.714, -0.361, 0.352],
  ];
  const nose = sections.map(([z, w, y, roof]) => [
    [-w, y, z],
    [w, y, z],
    [w * 0.73, roof, z],
    [-w * 0.73, roof, z],
  ]);
  for (let j = 1; j < nose.length; j++) {
    const p = nose[j - 1],
      q = nose[j];
    for (let k = 0; k < 4; k++) {
      let l = (k + 1) % 4;
      a.quad(p[k], p[l], q[l], q[k], k === 2 && j === 1 ? 1 : 0, 0.51, 1, 1, 1);
    }
  }
  a.quad(...nose[0].reverse(), 2, 0.35, 1, 1, 1);
  a.quad(...nose.at(-1), 0, 0.41, 1, 1, 1);
  for (let i of [-1, 1]) {
    const x = i * 0.857;
    a.quad(
      [x - 0.279, -0.19, 2.77],
      [x + 0.279, -0.19, 2.77],
      [x + 0.279, 0.23, 2.77],
      [x - 0.279, 0.23, 2.77],
      2,
      0.37,
      1,
      1,
      1,
    );
    a.quad(
      [x - 0.279, 0.05, 2.73],
      [x + 0.279, 0.05, 2.73],
      [x + 0.037, 0.05, 13.7],
      [x - 0.037, 0.05, 13.7],
      3,
      0.425,
      1,
      1,
      1,
    );
    a.quad(
      [x, -0.179, 2.75],
      [x, 0.247, 2.75],
      [x, 0.052, 13.7],
      [x, -0.042, 13.7],
      3,
      0.42,
      1,
      1,
      1,
    );
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
   attribute vec3 finish;
   varying vec3 info,point,wall;
   varying float drop;
   void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    point=p.xyz;
    wall=mat3(instanceMatrix)*normal;
    info=vec3(finish.x,instanceColor.r,instanceColor.g);
    drop=uv.y;
    gl_Position=projectionMatrix*viewMatrix*p;
   }
  `,
    fragmentShader:
      atmosphere +
      `
   varying vec3 info,point,wall;
   varying float drop;
   void main(){
    vec3 ray=point-cameraPosition;
    float far=length(ray);
    vec3 d=ray/far;
    vec3 light=info.y<.46?vec3(.39,.92,1.):vec3(1.,.51,.17);
    float bright=max(0.,dot(normalize(wall),sunlight));
    vec3 col=mix(vec3(.09,.112,.19),vec3(.57,.48,.42),info.z)*(.71+bright);
    if(info.x>.5)col=vec3(.156,.425,.65);
    if(info.x>1.5)col=light*1.52;
    float alpha=info.x>2.5?(1.-drop)*.76:1.;
    if(far>241.)alpha*=1.-smoothstep(241.,364.,far);
    gl_FragColor=vec4(haze(col,d,far,point.y),alpha);
   }
  `,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const rand = sequence(seed ^ 0x2b77);
  const total = 98;
  const m = new T.InstancedMesh(a.geometry(), material, total);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.frustumCulled = false;
  m.renderOrder = -2;
  const craft = [];
  for (let i = 0; i < total; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    craft.push({
      dir,
      origin: rand() * 804,
      speed: 20 + rand() * 39,
      level: rand(),
      scale: 0.53 + rand() * 0.55,
    });
    m.setColorAt(i, new T.Color(rand(), rand(), 0));
  }
  const transform = new T.Object3D();
  const wrap = (v, span) => v - span * Math.floor(v / span + 0.5);
  const update = (pos, t) => {
    for (let i = 0; i < total; i++) {
      const { dir, origin, speed, level, scale } = craft[i];
      const offset = origin + t * speed * dir;
      if (i < 70) {
        const row = (i % 14) - 6.5;
        const z = pos.z + wrap(row * street - pos.z, street * 14);
        const x = pos.x + wrap(offset - pos.x, 804);
        transform.position.set(x, 81 + 31 * level + dir * 6, z);
        transform.rotation.y = (-dir * Math.PI) / 2;
      } else {
        const z = pos.z + wrap(offset - pos.z, 804);
        const x = channel(z) + dir * (21.1 + level * 3.47);
        transform.position.set(x, 18 + level * 57, z);
        transform.rotation.y = Math.atan2(
          dir * (channel(z - 8) - channel(z + 8)),
          -dir * 16,
        );
      }
      transform.scale.setScalar(scale);
      transform.updateMatrix();
      m.setMatrixAt(i, transform.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return { mesh: m, update };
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
export function buildSurface(scene, seed = 7235) {
  const root = new T.Group();
  scene.add(root);
  const prevFog = scene.fog;
  scene.fog = new T.FogExp2(0xcb8993, 0.0033);
  const hemi = new T.HemisphereLight(0xb1ceff, 0xa48ab4, 1.63);
  const sun = new T.DirectionalLight(0xffbb7a, 3.98);
  sun.position.copy(sunAxis).multiplyScalar(5);
  const bounce = new T.DirectionalLight(0x9cc8ff, 1.32);
  bounce.position.set(1, 1, 1);
  root.add(hemi, sun, bounce);
  const uniforms = {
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
  const water = new T.Mesh(
    new T.PlaneGeometry(3400, 3400).rotateX(-Math.PI * 0.5),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: oceanVert,
      fragmentShader: oceanFrag,
      transparent: true,
      depthWrite: true,
    }),
  );
  water.renderOrder = -100;
  const traffic = airways(uniforms, seed);
  root.add(sky, water, traffic.mesh);
  const active = new Map();
  let lastX = Infinity,
    lastZ = Infinity;
  function stream(cx, cz) {
    for (const [key, t] of active)
      if (Math.max(Math.abs(t.i - cx), Math.abs(t.j - cz)) > radius) {
        t.mesh.geometry.dispose();
        root.remove(t.mesh, t.mirror);
        active.delete(key);
      }
    for (let i = cx - radius; i <= cx + radius; i++)
      for (let j = cz - radius; j <= cz + radius; j++) {
        const key = i + ":" + j;
        let t = active.get(key);
        if (!t) {
          const blockMesh = createBlock(i, j, seed);
          const mesh = new T.Mesh(blockMesh.geometry(), towers);
          const mirror = new T.Mesh(mesh.geometry, towers);
          mirror.scale.y = -1;
          root.add(mesh, mirror);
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
    traffic.mesh.dispose();
    for (let obj of [sky, water, traffic.mesh]) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
    towers.dispose();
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
    points: route.map((p) => p.slice()),
    dispose,
  };
}
