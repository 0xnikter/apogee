import * as T from "three";

// Tide • an inundated processional city. One static geometry batch per
// seabed tile, with moving creatures and suspended plankton rendered separately.
const TAU = Math.PI * 2;
const TILE = 192,
  WATERLINE = 165,
  STEPS = 32,
  UNIT = TILE / STEPS;
const { sin, cos, min, max, abs, sqrt } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (t) => max(0, min(1, t));
function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function random(seed) {
  let x = seed | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    return (x >>> 0) / 4294967296;
  };
}
function hash(value) {
  let n = 2166136261;
  for (const c of String(value)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n;
}
const route = [
  [0, 24, 0],
  [12, 28, -112],
  [43, 34, -239],
  [22, 52, -365],
  [-18, 47, -489],
  [-51, 32, -611],
  [-22, 22, -727],
  [17, 32, -857],
  [48, 52, -983],
  [27, 66, -1102],
  [-12, 51, -1228],
  [-46, 32, -1356],
  [-20, 24, -1488],
  [17, 25, -1615],
  [45, 18, -1750],
];
function path(z) {
  const i = route.findIndex((p) => p[2] < z);
  if (i === 0) return 0;
  if (i < 0) return route.at(-1)[0];
  const a = route[i - 1],
    b = route[i];
  return mix(a[0], b[0], smooth(a[2], b[2], z));
}

const palette = new Map();
function shade(c) {
  if (!palette.has(c)) palette.set(c, new T.Color(c).toArray());
  return palette.get(c);
}
const blue = 0x70edff,
  gold = 0xce914b,
  stone = 0x657879,
  light = 0xa9aea0,
  dark = 0x344555;
const black = 0x111f2a,
  jasper = 0x2d8077,
  pearl = 0xffdb9c;
const stones = [0x687579, 0x809291, 0x8c9389, 0x586973, 0x778383];

class Batch {
  xyz = [];
  rgb = [];
  surface = [];
  indices = [];
  point(x, y, z, c, m = 0, glow = 0, shadeBy = 1) {
    const i = this.xyz.length / 3;
    this.xyz.push(x, y, z);
    const color = shade(c);
    this.rgb.push(color[0] * shadeBy, color[1] * shadeBy, color[2] * shadeBy);
    this.surface.push(m, glow);
    return i;
  }
  grid(i, j, k, l) {
    this.indices.push(i, j, k, i, k, l);
  }
  face(a, b, c, d, hue, m = 0, glow = 0, shadeBy = 1) {
    const start = this.xyz.length / 3;
    for (const v of [a, b, c, d])
      this.point(v[0], v[1], v[2], hue, m, glow, shadeBy);
    this.grid(start, start + 1, start + 2, start + 3);
  }
  block(x, y, z, w, h, d, c, glow = 0, ratio = 1) {
    let a = w / 2,
      b = d / 2,
      u = a * ratio,
      v = b * ratio;
    const t = y + h;
    const A = [x - a, y, z + b],
      B = [x + a, y, z + b],
      C = [x + a, y, z - b],
      D = [x - a, y, z - b];
    const E = [x - u, t, z + v],
      F = [x + u, t, z + v],
      G = [x + u, t, z - v],
      H = [x - u, t, z - v];
    this.face(A, B, F, E, c, 0, glow);
    this.face(B, C, G, F, c, 0, glow);
    this.face(C, D, H, G, c, 0, glow);
    this.face(D, A, E, H, c, 0, glow);
    this.face(E, F, G, H, c, 0, glow, 1.3);
    this.face(D, C, B, A, c, 0, glow, 0.68);
  }
  // A lathed profile around the vertical axis.
  tower(x, y, z, profile, n = 12) {
    let prev;
    for (const [h, r, c, g = 0] of profile) {
      if (prev) {
        const [k, s] = prev;
        for (let j = 0; j < n; j++) {
          const a = (j * TAU) / n,
            b = ((j + 1) * TAU) / n;
          this.face(
            [x + s * sin(a), y + k, z + s * cos(a)],
            [x + s * sin(b), y + k, z + s * cos(b)],
            [x + r * sin(b), y + h, z + r * cos(b)],
            [x + r * sin(a), y + h, z + r * cos(a)],
            c,
            0,
            g,
            j % 2 ? 0.86 : 1,
          );
        }
      }
      prev = [h, r];
    }
  }
  // Segment of an annulus on the vertical facade.
  bow(x, y, z, a, b, r, R, d, c, g = 0, n = 1) {
    for (let i = 0; i < n; i++) {
      const l = mix(a, b, i / n),
        u = mix(a, b, (i + 1) / n);
      const at = (t, s, w) => [x + s * cos(t), y + s * sin(t), z + w];
      const A = at(l, r, 0),
        B = at(l, R, 0),
        C = at(u, R, 0),
        D = at(u, r, 0);
      this.face(A, B, C, D, c, 0, g);
      if (d) {
        const E = at(l, r, -d),
          F = at(l, R, -d),
          G = at(u, R, -d),
          H = at(u, r, -d);
        this.face(B, F, G, C, c);
        this.face(E, A, D, H, c);
        this.face(F, E, H, G, c);
        this.face(A, E, F, B, c);
        this.face(D, C, G, H, c);
      }
    }
  }
  geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("pigment", new T.Float32BufferAttribute(this.rgb, 3));
    geo.setAttribute("finish", new T.Float32BufferAttribute(this.surface, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
}

// A repeating noise field, ripple normals and the bright edges of projected
// caustics share one texture. Generated once on load, no per-frame baking.
function waterMap() {
  const size = 256,
    arr = new Uint8Array(size * size * 4),
    rand = random(8728);
  const lattice = Array.from({ length: 64 * 64 }, rand);
  function noise(x, z, period) {
    const X = Math.floor(x),
      Z = Math.floor(z);
    const get = (i, j) => lattice[(i & (period - 1)) + 64 * (j & (period - 1))];
    const tx = smooth(0, 1, x - X),
      tz = smooth(0, 1, z - Z);
    return mix(
      mix(get(X, Z), get(X + 1, Z), tx),
      mix(get(X, Z + 1), get(X + 1, Z + 1), tx),
      tz,
    );
  }
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const s = x / size,
        t = z / size;
      const n = (scale, u = s, v = t) => noise(u * scale, v * scale, scale);
      const a = n(4),
        b = n(8),
        c = n(16),
        f = n(64);
      const u = s * 8 + a * 0.86 + sin(t * 12 * TAU) * 0.075;
      const v = t * 8 + b * 0.59 + cos(s * 8 * TAU) * 0.094;
      let d0 = 10,
        d1 = 10;
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++)
        for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
          const key = (i & 7) + 8 * (j & 7);
          const dx = u - i - lattice[key],
            dz = v - j - lattice[64 + key];
          const d = dx * dx + dz * dz;
          if (d < d0) {
            d1 = d0;
            d0 = d;
          } else if (d < d1) d1 = d;
        }
      const p = (z * size + x) * 4;
      arr[p] =
        255 * (a * 0.42 + b * 0.29 + c * 0.15 + f * 0.08 + rand() * 0.06);
      arr[p + 1] =
        255 * (0.5 + 0.5 * sin(TAU * (t * 18 + s * 3 + a * 1.1 + b * 0.45)));
      arr[p + 2] = 255 * Math.exp(-15 * (sqrt(d1) - sqrt(d0)));
      arr[p + 3] = 255 * (f * 0.56 + rand() * 0.44);
    }
  const map = new T.DataTexture(arr, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const water = /* glsl */ `
uniform float clock;
uniform sampler2D flecks;
uniform vec3 sun;
const float surface=${WATERLINE}.;
vec3 medium(vec3 rd,float h){
  float dawn=max(0.,dot(rd,sun));
  float up=smoothstep(-.57,.82,rd.y+(h-32.)*.002);
  vec3 sea=mix(vec3(.0011,.018,.056),vec3(.024,.46,.54),up*up);
  sea+=vec3(.05,.4,.36)*pow(dawn,6.);
  // Sunlight is attenuated by broken bands of surface waves. The angular
  // coordinate is constant along a beam from the viewer's perspective.
  vec3 side=normalize(cross(sun,vec3(0.,1.,0.)));
  vec3 across=cross(sun,side);
  float angle=atan(dot(rd,across),dot(rd,side));
  float t=clock*.012;
  vec2 uv=vec2(cos(angle),sin(angle));
  float beam=texture2D(flecks,uv*.84+t).r*.74+
    texture2D(flecks,uv*2.7-t*.7).r*.26;
  float shafts=smoothstep(.47,.73,beam);
  float fringe=texture2D(flecks,uv*4.6+t*.43).g;
  sea*=.68+beam*.51;
  sea+=vec3(.28,.91,.85)*shafts*(.068+.26*dawn+.072*up)*(.73+.54*fringe);
  sea+=vec3(.09,.31,.36)*pow(dawn,12.)*(.44+shafts);
  return sea;
}
`;
const skyVertex = /* glsl */ `
varying vec3 beam;
void main(){
 beam=position;
 vec4 q=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
 gl_Position=q.xyww;
}`;
const skyFragment =
  water +
  /* glsl */ `
varying vec3 beam;
void main(){
 vec3 rd=normalize(beam);
 vec3 sea=medium(rd,cameraPosition.y);
 if(rd.y>.04){
   float t=(surface-cameraPosition.y)/rd.y;
   vec2 wave=(cameraPosition.xz+t*rd.xz)*.008;
   vec4 ripples=texture2D(flecks,wave+clock*.009);
   vec4 broad=texture2D(flecks,wave*.37+vec2(.02,-.015)*clock);
   float sparkle=texture2D(flecks,wave*.78+ripples.r*.07+vec2(0.,clock*.016)).b;
   float mask=smoothstep(.04,.48,rd.y);
   sea+=mask*(vec3(.067,.23,.22)*(ripples.r+broad.r-1.)+
     vec3(.24,.56,.52)*sparkle*max(.0,broad.r-.21));
   float sunspot=pow(max(0.,dot(rd,sun)),45.);
   sea+=vec3(.93,1.,.88)*sunspot*(1.9+ripples.g*.65);
 }
 gl_FragColor=vec4(sea,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const ruinVertex = /* glsl */ `
attribute vec3 pigment;
attribute vec2 finish;
uniform float clock;
varying vec3 w,n,base;
varying vec2 coat;
void main(){
 base=pigment;
 coat=finish;
 vec3 p=position;
 n=normal;
 #ifdef USE_INSTANCING
   float phase=instanceMatrix[3].x*.17+instanceMatrix[3].z*.14;
   if(finish.x>4.5){
     float spread=abs(position.x);
     p.y+=spread*.34*sin(clock*1.51+phase-spread*1.8);
     p.z+=spread*.09*cos(clock*1.51+phase-spread*1.8);
     p.x+=max(0.,p.z)*.084*sin(clock*1.8+phase-p.z*2.);
   }else{
     p.x+=max(0.,p.z+.15)*.27*sin(clock*9.+phase-p.z*6.);
   }
   p=(instanceMatrix*vec4(p,1.)).xyz;
   n=mat3(instanceMatrix)*normal;
 #else
   if(finish.x>1.5){
     p.x+=sin(clock*1.12+p.z*.147+p.y*.23)*min(3.,finish.x-2.);
     p.z+=.45*cos(clock*.85+p.x*.15)*min(3.,finish.x-2.);
   }
 #endif
 w=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const ruinFragment =
  water +
  /* glsl */ `
uniform sampler2D occlusion;
uniform vec2 tileCenter;
varying vec3 w,n,base;
varying vec2 coat;
void main(){
 vec3 ray=w-cameraPosition;
 float dist=length(ray);
 vec3 rd=ray/max(.001,dist);
 vec3 N=normalize(n);
 if(dot(rd,N)>0.) N=-N;
 float light=max(0.,dot(N,sun));
 vec2 uv=(w.xz+vec2(.37,.63)*w.y)*.055;
 vec4 grain=texture2D(flecks,uv*.58);
 vec4 rock=texture2D(flecks,uv*2.4);
 vec4 fleck=texture2D(flecks,uv*4.89+grain.r*.13);
 float nearDetail=1.-smoothstep(42.,160.,dist);
 // Mineral grain on stone and cross-current sand ridges on the floor.
 float lift=nearDetail*(.037*fleck.a+.063*rock.r+.044*grain.r);
 lift+=nearDetail*step(.5,coat.x)*(1.-step(1.5,coat.x))*(.026*rock.g+.012*fleck.g);
 vec3 dx=dFdx(w),dy=dFdy(w),a=cross(dy,N),b=cross(N,dx);
 float det=dot(dx,a);
 N=normalize(max(abs(det),.000001)*N-sign(det)*(a*dFdx(lift)+b*dFdy(lift)));
 light=max(0.,dot(N,sun));
 vec2 p=(w.xz-sun.xz*w.y/sun.y)*.022;
 vec4 roll=texture2D(flecks,p*.67+vec2(clock*.009,-clock*.011));
 float wave=texture2D(flecks,p+vec2(.016,.008)*clock+roll.r*.085).b;
 float threads=texture2D(flecks,p*2.31+roll.rg*.048+vec2(-.011,.023)*clock).b;
 float caustic=(wave*wave+.22*roll.b+threads*.42)*smoothstep(-.3,.7,light);
 vec3 color=base;
 vec2 projection=(w.xz-w.y*sun.xz/sun.y-tileCenter)/768.+.5;
 vec2 ripple=(rock.ra-.5)*.003;
 float shadeKey=textureLod(occlusion,projection+ripple*.32,1.69).r*255.-22.;
 float shadow=smoothstep(.39,24.,shadeKey-w.y)*.87;
 shadow*=1.-smoothstep(.42,.49,max(abs(projection.x-.5),abs(projection.y-.5)));
 if(coat.x<.5){
   float strata=grain.r*.68+rock.r*.36+rock.a*.18;
   float algae=smoothstep(.62,.85,strata);
   color=mix(color,color*vec3(.26,.83,.47),algae);
   float crust=smoothstep(.54,.77,rock.r*.6+fleck.a*.4);
   color=mix(color,color*vec3(.23,.76,.62),crust*nearDetail);
   color*=1.+nearDetail*(.47*(fleck.a-.5)-.38*smoothstep(.72,.94,fleck.b));
   color*=.26+(.35+grain.r)*rock.r+rock.a*.6;
   light*=.6+.56*rock.r;
 }else if(coat.x<1.5){
   float sand=smoothstep(.65,.97,N.y);
   vec4 shale=texture2D(flecks,vec2(w.x-w.z,w.y*2.+grain.r*7.)*.058);
   float seafloor=texture2D(occlusion,(w.xz-tileCenter)/768.+.5).g;
   float lines=smoothstep(.18,.46,abs(shale.r-.5));
   color*=.22+.78*grain.r+.46*rock.a;
   color=mix(color*vec3(.46,.76,.87)*(.51+lines*.46+shale.a*.43),color,sand);
   color*=(1.+sand*((rock.g-.5)*.39+(fleck.g-.5)*.18))*(1.-seafloor*.68);
   color*=1.+nearDetail*(.58*(fleck.a-.5)-.33*smoothstep(.62,.86,fleck.b));
   color=mix(color,color*vec3(.39,.71,.64),smoothstep(.55,.78,grain.r*.65+rock.a*.35));
 }
 if(coat.x>4.5){
   float belly=smoothstep(.0,.8,-N.y);
   color=mix(color,vec3(.11,.29,.34),belly*.88);
 }
 float fill=.22+.78*max(.0,N.y);
 vec3 shade=vec3(.027,.112,.23)+fill*vec3(.09,.24,.31)+light*vec3(1.,1.4,1.12)*(1.-.91*shadow);
 vec3 lit=color*shade*(.34+.85*roll.r+1.45*caustic*(1.-shadow));
 float sheen=pow(max(0.,dot(N,normalize(sun-rd))),26.);
 lit+=vec3(.1,.45,.52)*sheen*(.2+.65*caustic)*(1.-shadow);
 lit+=base*coat.y*(1.2+.21*sin(2.*clock+w.y*.37));
 // Spectral absorption: greens and blues survive after reds disappear.
 vec3 transmission=exp(-dist*vec3(.012,.0061,.0046))*(1.-smoothstep(215.,374.,dist));
 vec3 haze=medium(rd,cameraPosition.y);
 // Sample suspended silt in the column of light halfway to the fragment.
 vec3 midRay=cameraPosition+ray*.5;
 vec2 lightUV=(midRay.xz-midRay.y*sun.xz/sun.y)*.028;
 float shaft=smoothstep(.45,.73,texture2D(flecks,lightUV+vec2(.01,-.006)*clock).r);
 haze+=vec3(.026,.143,.119)*shaft*(.35+.65*max(dot(rd,sun),0.))*(1.-shadow*.6);
 gl_FragColor=vec4(mix(haze,lit,transmission),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

function seabed(g, x0, z0, height) {
  const cells = STEPS,
    width = cells + 1,
    unit = UNIT;
  for (let j = 0; j <= cells; j++)
    for (let i = 0; i <= cells; i++) {
      const x = x0 + i * unit,
        z = z0 + j * unit;
      const h = height(x, z),
        rough = smooth(7, 28, h);
      const c = rough > 0.62 ? 0x445667 : rough > 0.08 ? 0x668181 : 0x9eb89d;
      const v = g.point(
        x,
        h,
        z,
        c,
        1,
        0,
        (0.8 +
          0.15 * sin(x * 0.32 + z * 0.13) +
          0.18 * cos(z * 0.27 - x * 0.08)) *
          (1 - rough * 0.31),
      );
      if (i > 0 && j > 0) g.grid(v - width - 1, v - 1, v, v - width);
    }
}

function column(g, x, y, z, h, r, rand, broken = false) {
  const cap = broken
    ? [
        [h + r * 0.15, r * 0.7, dark],
        [h + r * 0.24, 0.01, stone],
      ]
    : [
        [h + 0.14 * r, r * 0.91, light],
        [h + 0.28 * r, r * 0.91, gold],
        [h + 0.46 * r, r * 1.12, stone],
        [h + 0.68 * r, r * 1.16, light],
        [h + 0.82 * r, r * 1.17, dark],
        [h + 0.94 * r, 0, dark],
      ];
  const c = stones[(rand() * stones.length) | 0];
  g.tower(
    x,
    y,
    z,
    [
      [0, r * 1.28],
      [r * 0.3, r * 1.23, dark],
      [r * 0.5, r, light],
      [r * 0.7, r, stone],
      [r * 0.78, r * 0.88, gold],
      [h * 0.26, r * 0.84, c],
      [h * 0.27, r * 0.813, dark],
      [h * 0.68, r * 0.78, c],
      [h * 0.69, r * 0.752, dark],
      [h, r * 0.73, c],
      ...cap,
    ],
    10,
  );
  if (!broken) {
    g.block(x, y + h + 0.88 * r, z, r * 2.52, r * 0.34, r * 2.52, c);
  }
}

function medallion(g, x, y, z, r) {
  const ring = (a, b, c, glow = 0, depth = 0.01) =>
    g.bow(x, y, z + depth, 0, TAU, r * a, r * b, 0, c, glow, 36);
  ring(0, 1.02, black);
  ring(0.89, 0.98, gold, 0.3, 0.04);
  ring(0.78, 0.8, blue, 1.6, 0.06);
  ring(0.48, 0.53, pearl, 0.4, 0.06);
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    g.bow(
      x,
      y,
      z + 0.08,
      a,
      a + 0.045,
      r * (i % 3 ? 0.62 : 0.55),
      r * 0.74,
      0,
      pearl,
      0.85,
    );
  }
  ring(0.25, 0.37, gold, 0.6, 0.08);
  ring(0, 0.25, blue, 2.4, 0.09);
}

function portal(g, x, y, z, rand, solid, style) {
  const spring = y + 5,
    R = 23,
    depth = 16;
  for (const side of [-1, 1]) {
    const xx = x + side * (R + 6);
    solid(xx, -12, z, 12, spring + 12, depth + 1);
    g.block(xx, -14, z, 17, spring + 9, depth, stone, 0, 0.7);
    for (let i = 0; i < 6; i++) {
      const hh = (spring + 4) / 6;
      g.block(
        xx,
        -5 + i * hh,
        z,
        13 - i * 0.3,
        hh - 0.18,
        depth + 0.2,
        stones[(i + style) % 5],
      );
    }
    g.block(xx, spring - 0.65, z, 15, 0.9, depth + 1.2, dark);
    g.block(xx, spring + 0.3, z, 16, 0.22, depth + 1.45, gold, 0.55);
    g.block(xx, spring + 0.52, z, 16, 0.41, depth + 1.4, light);
    // Two fluted columns project in front of a recessed turquoise inscription.
    for (const s of [-1, 1]) {
      column(g, xx + s * 4.4, -5, z + 8.8, spring + 3, 1.86, rand);
      solid(xx + s * 4.4, -6, z + 8.8, 3.8, spring + 6, 3.8);
    }
    g.block(xx, 1, z + 8.3, 4, spring - 3, 1, jasper);
    for (const s of [-1, 1]) {
      g.block(xx + s * 1.89, 1, z + 8.95, 0.18, spring - 3, 0.14, gold, 0.6);
    }
    for (let i = 0; i < 10; i++) {
      const t = 3 + ((spring - 8) * i) / 10;
      g.block(xx, t, z + 9, 2.15 - rand() * 0.9, 0.17, 0.1, blue, 1);
      g.block(xx + side * 0.4, t + 0.31, z + 9, 0.19, 0.72, 0.1, blue, 0.8);
    }
    const crown = style === 0 ? 29 : 19 + 12 * rand();
    g.block(xx, spring + 1, z, 13, crown, 13, stones[(style + 2) % 5], 0, 0.56);
    g.block(xx, spring + crown, z, 8, 2, 8, gold, 0.15);
    g.block(xx, spring + crown + 2, z, 7, 10, 7, light, 0, 0.02);
    solid(xx, spring, z, 9, crown + 11, 10);
    medallion(g, xx, spring + 8, z + 6.6, 3.4);
  }
  const n = 25;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / n,
      b = ((i + 1) * Math.PI) / n;
    const c = stones[(i * 3 + style) % 5];
    const r = 31 + rand() * 0.45 + (i === 12 ? 3 : 0);
    g.bow(x, spring, z + 8, a + 0.002, b - 0.002, R, r, depth, c);
    g.bow(x, spring, z + 8.12, a, b, R, R + 0.46, 0, gold, 0.82);
    g.bow(x, spring, z + 8.2, a, b, R + 0.62, R + 0.74, 0, blue, 1.3);
    g.bow(x, spring, z + 8.12, a, b, R + 1, R + 2.2, 0, dark);
    g.bow(x, spring, z + 8.13, a, b, r - 0.94, r - 0.11, 0, light);
    const cx = x + (R + r) * 0.5 * cos((a + b) * 0.5),
      cy = spring + (R + r) * 0.5 * sin((a + b) * 0.5);
    g.bow(
      cx,
      cy,
      z + 8.2,
      0,
      TAU,
      0.36,
      0.83,
      0,
      i % 3 ? gold : blue,
      i % 3 ? 0.52 : 1.75,
      4,
    );
    solid(cx, cy - 3.5, z, 7, 7, depth);
  }
  g.block(x, spring + R - 2.6, z + 8.3, 11, 13, 1.5, dark);
  medallion(g, x, spring + R + 4, z + 9.3, 5.25);
  solid(x, spring + R - 2.6, z + 8, 11, 13, 3);
}

function sanctuary(g, x, y, z, rand, solid, grand = false) {
  const w = grand ? 50 : 34,
    d = grand ? 43 : 27;
  const h = grand ? 22 : 14;
  const threshold = y + 9;
  // Built into the slope in tiers. The back wall is pierced by tall insets.
  for (let i = 0; i < 5; i++) {
    const s = 6 - i * 1.5,
      bottom = i === 0 ? -12 : y + 1 + i * 1.6;
    const top = y + 2.6 + i * 1.6;
    g.block(
      x,
      bottom,
      z,
      w + s * 2,
      top - bottom,
      d + s * 2,
      i % 2 ? stone : dark,
    );
    solid(x, bottom, z, w + s * 2, top - bottom, d + s * 2);
  }
  const cut = rand() < 0.4 && !grand;
  const row = grand ? 6 : 5;
  for (let i = 0; i < row; i++) {
    const xx = x + (i / (row - 1) - 0.5) * (w - 5);
    const hh = cut && i < 2 ? h * (0.36 + 0.5 * rand()) : h;
    column(
      g,
      xx,
      threshold,
      z + d * 0.44,
      hh,
      grand ? 1.95 : 1.56,
      rand,
      hh < h,
    );
    solid(xx, threshold, z + d * 0.44, 3.8, hh + 1, 3.8);
  }
  g.block(x, threshold, z, w - 1, h + 1, d * 0.54, dark);
  solid(x, threshold, z, w - 1, h + 1, d * 0.54);
  for (let i = 0; i < 5; i++) {
    const xx = x + (i - 2) * w * 0.17;
    g.block(xx, threshold, z + d * 0.27 + 0.15, w * 0.11, h * 0.81, 0.4, black);
    g.block(
      xx,
      threshold + h * 0.15,
      z + d * 0.27 + 0.42,
      w * 0.019,
      h * 0.54,
      0.2,
      blue,
      0.88,
    );
  }
  if (!cut) {
    const t = threshold + h + 1.5;
    g.block(x, t, z, w + 2, 1.5, d + 2, light);
    g.block(x, t + 1.5, z, w + 1, 0.37, d + 1, gold, 0.45);
    g.block(x, t + 1.87, z, w + 4, 1.6, d + 5, stone);
    g.block(x, t + 3.46, z, w + 1, h * 0.31, d + 1, jasper, 0, 0.53);
    solid(x, t, z, w + 3, 3.46 + h * 0.31, d + 3);
    if (grand) {
      g.block(x, t + 10, z, 12, 23, 12, stone, 0, 0.55);
      g.block(x, t + 33, z, 7, 7, 7, gold, 0, 0.02);
      solid(x, t + 10, z, 10, 30, 10);
      medallion(g, x, t + 2, z + d * 0.5 + 3, 4.2);
    }
  }
}

function outcrop(g, x, y, z, r, rand) {
  const sides = 6,
    angle = rand() * TAU;
  let prev;
  for (let i = 0; i < 4; i++) {
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const a = angle + (j * TAU) / sides;
      const radius = [1.29, 0.88, 0.57, 0.03][i] * r * (0.8 + rand() * 0.36);
      ring.push(
        g.point(
          x + radius * sin(a) + r * 0.14 * i,
          y + r * ([-1.79, 0.12, 0.58, 0.69][i] + rand() * 0.13),
          z + radius * cos(a),
          0x637466,
          0,
          0,
          0.62 + i * 0.14,
        ),
      );
    }
    if (prev)
      for (let j = 0; j < sides; j++)
        g.grid(prev[j], prev[(j + 1) % sides], ring[(j + 1) % sides], ring[j]);
    prev = ring;
  }
}

function kelp(g, x, y, z, h, rand) {
  const hues = [0x426842, 0x307750, 0x238b6d, 0x63ac69];
  const blades = 3 + Math.floor(rand() * 5);
  for (let j = 0; j < blades; j++) {
    const a = rand() * TAU,
      b = h * (0.62 + rand() * 0.42),
      phase = rand() * TAU;
    const hue = hues[Math.floor(rand() * 4)];
    for (let i = 0; i <= 7; i++) {
      const t = i / 7,
        turn = a + t * 2.4;
      const r = b * 0.07 * (sin(phase + t * 8) * 0.7 + 2.8 * t),
        w = b * 0.047 * (1 - t * t + 0.03);
      const xx = x + sin(a) * r,
        zz = z + cos(a) * r;
      const v = g.point(
        xx - sin(turn) * w,
        y + t * b,
        zz - cos(turn) * w,
        hue,
        2 + t,
        0,
        0.4 + t * 0.6,
      );
      g.point(
        xx + sin(turn) * w,
        y + t * b,
        zz + cos(turn) * w,
        hue,
        2 + t,
        0.04,
        0.5 + t,
      );
      if (i) g.grid(v - 2, v - 1, v + 1, v);
    }
  }
}

function garden(g, x, y, z, h, rand) {
  const color = rand() > 0.5 ? 0xff7c69 : 0xa986f0;
  for (let i = 0; i < 5; i++) {
    const r = h * (0.042 + rand() * 0.12),
      size = h * (0.32 + rand() * 0.69);
    const ox = h * (rand() - 0.5) * 1.1,
      oz = h * (rand() - 0.5);
    g.tower(
      x + ox,
      y,
      z + oz,
      [
        [-0.76 * h, r * 0.63],
        [size * 0.75, r * 0.8, 0x563659, 0.18],
        [size, r, color, 0.54],
        [size + 0.03, r * 0.63, pearl, 0.92],
        [size - r, 0.1 * r, 0x381e3c],
      ],
      6,
    );
  }
}

function coral(g, x, y, z, h, rand) {
  const hue = rand() > 0.64 ? 0x14e3e1 : rand() > 0.5 ? 0xff846b : 0x9b8cff;
  const r = rand() * TAU;
  const u = cos(r),
    v = sin(r);
  // Lateral growth out of the fan plane catches light from both sides.
  function arm(a, b, angle, radius, len, layer, depth = 0) {
    const xx = a + sin(angle) * len,
      yy = b + cos(angle) * len;
    const width = radius * 0.63;
    const glow = 0.06 + layer * layer * 0.066;
    const nextDepth = depth + sin(angle * 3.1 + layer * 2.7) * len * 0.27;
    const first = g.xyz.length / 3;
    const sides = layer === 4 ? 2 : 3;
    for (let k = 0; k < sides; k++) {
      const phi = (k * TAU) / sides,
        sx = u * cos(phi) * cos(angle) - v * sin(phi),
        sz = v * cos(phi) * cos(angle) + u * sin(phi),
        sy = -sin(angle) * cos(phi);
      g.point(
        x + a * u - v * depth + sx * radius,
        y + b + sy * radius,
        z + a * v + u * depth + sz * radius,
        hue,
        2.1,
        glow,
        0.62 + 0.11 * k,
      );
      g.point(
        x + xx * u - v * nextDepth + sx * width,
        y + yy + sy * width,
        z + xx * v + u * nextDepth + sz * width,
        hue,
        2.1,
        glow + 0.096,
        0.95 + 0.095 * k,
      );
    }
    for (let k = 0; k < (sides === 2 ? 1 : sides); k++) {
      const start = first + k * 2,
        end = first + ((k + 1) % sides) * 2;
      g.grid(start, end, end + 1, start + 1);
    }
    if (layer < 4) {
      for (const side of [-1, 1])
        arm(
          xx,
          yy,
          angle * 0.82 + side * (0.32 + rand() * 0.69),
          width,
          len * (0.54 + rand() * 0.32),
          layer + 1,
          nextDepth,
        );
    }
  }
  arm(0, 0, 0, h * 0.062, h * 0.35, 0);
}

// The wing profile is swept along the ray's span. Coordinates are local to
// each swimmer, so a group can glide independently of its fin animation.
function rayMesh() {
  const g = new Batch(),
    steps = 36,
    chord = 12;
  for (let i = 0; i <= steps; i++) {
    const x = (i * 2) / steps - 1,
      a = abs(x);
    const nose = -0.39 + 0.65 * a * a - 0.04 * sin(a * TAU);
    const tail = 0.42 + 0.14 * a - 0.26 * a * a;
    for (let j = 0; j <= chord; j++) {
      const v = j / chord,
        z = mix(nose, tail, v);
      const y =
        (0.105 * Math.exp(-14 * x * x) + 0.04) * sin(v * Math.PI) ** 0.72 -
        0.14 * a +
        0.18 * a ** 3;
      const c =
        j === 1 ? 0x4caeba : j === 0 || j === chord ? 0xa9dfe5 : 0x173b58;
      const k = g.point(x, y, z, c, 5, j === 0 ? 0.37 : 0);
      if (i && j) g.grid(k - chord - 2, k - 1, k, k - chord - 1);
    }
  }
  for (const s of [-1, 1]) {
    g.face(
      [s * 0.14, 0.009, -0.39],
      [s * 0.23, 0.01, -0.39],
      [s * 0.17, 0.086, -0.56],
      [s * 0.12, 0.07, -0.54],
      0x508090,
      5,
    );
    g.face(
      [s * 0.081, 0.05, 0.22],
      [s * 0.018, 0.14, 0.42],
      [s * 0.069, 0.013, 0.46],
      [s * 0.041, 0.013, 0.31],
      0x143446,
      5,
    );
    for (let i = 0; i < 32; i++) {
      const x = 0.14 + (i % 16) * 0.04,
        a = s * x;
      const z =
        -0.12 + x * x * 0.51 + 0.018 * sin(i * 1.4) + (i >= 16 ? 0.14 : 0);
      const y =
        (0.105 * Math.exp(-14 * x * x) + 0.04) *
          sin(
            ((z + 0.39 - 0.65 * x * x + 0.04 * sin(x * TAU)) /
              (0.81 + 0.14 * x - 0.91 * x * x + 0.04 * sin(x * TAU))) *
              Math.PI,
          ) **
            0.72 -
        0.14 * x +
        0.18 * x ** 3 +
        0.015;
      g.face(
        [a - 0.012, y, z],
        [a, y + 0.008, z - 0.012],
        [a + 0.012, y, z],
        [a, y, z + 0.012],
        blue,
        5,
        1.08,
      );
    }
  }
  for (let i = 0; i < 12; i++) {
    const v = i / 12,
      z = 0.35 + v * 0.83,
      w = 0.018 * (1 - v);
    g.face(
      [-w, 0.015, z],
      [w, 0.015, z],
      [w * 0.84, 0.015, z + 0.07],
      [-w * 0.84, 0.015, z + 0.07],
      0x3f919d,
      5,
      0.3,
    );
  }
  return g.geometry();
}

function fishMesh() {
  const g = new Batch();
  const rows = [
    [-0.57, 0.01],
    [-0.32, 0.19],
    [0.07, 0.23],
    [0.41, 0.054],
  ];
  for (let i = 0; i < rows.length; i++) {
    const [z, r] = rows[i];
    for (let j = 0; j <= 6; j++) {
      const a = (j * TAU) / 6;
      const p = g.point(
        r * 0.49 * sin(a),
        r * cos(a),
        z,
        j === 0 || j === 6
          ? 0x144954
          : j === 3
            ? 0xffde9d
            : i === 1
              ? 0xff9f40
              : 0x8dd3cd,
        4,
        j === 3 ? 0.25 : 0.14,
      );
      if (i && j) g.grid(p - 8, p - 1, p, p - 7);
    }
  }
  for (const side of [-1, 1]) {
    g.face(
      [0, 0, 0.32],
      [0, side * 0.052, 0.4],
      [0, side * 0.24, 0.65],
      [0, side * 0.026, 0.57],
      0xffb145,
      4,
      0.32,
    );
    g.face(
      [0, 0, 0.02],
      [0, side * 0.15, -0.08],
      [0, side * 0.28, 0.14],
      [0, side * 0.13, 0.18],
      0x386f78,
      4,
    );
  }
  return g.geometry();
}

function wildlife(root, material, rand) {
  const rays = new T.InstancedMesh(rayMesh(), material, 6);
  const count = 34,
    schools = 5;
  const fish = new T.InstancedMesh(fishMesh(), material, count * schools);
  const shoal = Array.from({ length: fish.count }, () => [
    (rand() - 0.5) * 17,
    (rand() - 0.5) * 6.7,
    (rand() - 0.5) * 11,
    rand() * 1.35 + 0.59,
  ]);
  const transform = new T.Object3D();
  for (const group of [rays, fish]) {
    group.frustumCulled = false;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(group);
  }
  const put = (group, i, x, y, z, yaw, roll, scale) => {
    transform.position.set(x, y, z);
    transform.rotation.set(0.022, yaw, roll, "YXZ");
    transform.scale.setScalar(scale);
    transform.updateMatrix();
    group.setMatrixAt(i, transform.matrix);
  };
  return (pos, t) => {
    for (let i = 0; i < rays.count; i++) {
      const dz = -82 - Math.floor(i / 2) * 174 - (i % 2) * 18;
      const z = dz + Math.round((pos.z - dz) / 522) * 522;
      const a = t * 0.193 - 1.08 + i * 3.1;
      const x = path(z) + 34 * sin(a);
      put(
        rays,
        i,
        x,
        45 + 9 * sin(i * 1.3) + 2 * cos(a * 3),
        z + 30 * cos(a),
        Math.atan2(-34 * cos(a), 30 * sin(a)),
        0.26 + 0.22 * cos(a),
        i % 2 === 0 ? 14.1 : 7.6,
      );
    }
    for (let i = 0; i < schools; i++) {
      const dz = -33 - i * 82,
        z = dz + Math.round((pos.z - dz) / 410) * 410;
      const a = t * 0.34 + 1.1 + i * 3.8,
        cx = path(z) + 25 * sin(a);
      const y = 19 + 6 * sin(3.21 * i) + i * 4.6;
      const theta = Math.atan2(-25 * cos(a), 18 * sin(a));
      for (let j = 0; j < count; j++) {
        const k = i * count + j,
          [u, v, w, s] = shoal[k];
        put(
          fish,
          k,
          cx + u + sin(t * 0.72 + j),
          y + v + cos(a * 3 + u * 0.36),
          z + w + 18 * cos(a),
          theta + 0.19 * sin(t * 1.1 + k),
          0.22 * sin(a + j),
          s,
        );
      }
    }
    rays.instanceMatrix.needsUpdate = fish.instanceMatrix.needsUpdate = true;
  };
}

function jellyfish(root, uniforms, rand) {
  const g = new Batch(),
    steps = 18;
  let row = 0;
  for (const [h, r, glow] of [
    [0.66, 0.018, 0.54],
    [0.58, 0.44, 0.19],
    [0.32, 0.81, 0.14],
    [0.07, 0.98, 0.12],
    [0, 1, 0.55],
    [-0.049, 0.94, 0.33],
  ]) {
    for (let j = 0; j <= steps; j++) {
      const a = (j * TAU) / steps;
      const i = g.point(
        r * sin(a),
        h + r * 0.046 * cos(6 * a),
        r * cos(a),
        0x6bfdff,
        1,
        glow,
      );
      if (j && row) g.grid(i - steps - 2, i - steps - 1, i, i - 1);
    }
    row++;
  }
  for (let j = 0; j < 13; j++) {
    const a = (j * TAU) / 13,
      len = j % 3 ? 1 + rand() : 2.3 + rand() * 1.25;
    for (let i = 0; i < 10; i++) {
      const v = i / 9,
        r = (j % 3 ? 0.86 : 0.33) * (1 - v * 0.34),
        w = (j % 3 ? 0.012 : 0.073) * (1.04 - v);
      const x = sin(a) * r + 0.168 * v * sin(v * 8 + a),
        z = cos(a) * r + 0.21 * v * cos(v * 5 + a);
      const c = j % 3 ? 0x5ffafe : 0xcb9eff;
      const k = g.point(x - w, -len * v, z, c, 0, 0.51);
      g.point(x + w, -len * v, z, c, 0, 0.45);
      if (i) g.grid(k - 2, k - 1, k + 1, k);
    }
  }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
     attribute vec3 pigment;
     attribute vec2 finish;
     uniform float clock;
     varying vec3 hue;
     varying float grain;
     varying vec3 rel;
     void main(){
       vec3 p=position;
       float a=clock*2.15+instanceMatrix[3].z*.18;
       float wave=sin(a+p.y*1.96);
       p.xz*=.98+.123*wave;
       p.y+=.13*wave;
       p.x+=.145*min(0.,p.y)*cos(a+p.y);
       p.z+=.076*min(0.,p.y)*sin(a-p.y);
       hue=pigment*(.75+.29*wave);
       grain=finish.y;
       rel=p;
       vec3 world=(instanceMatrix*vec4(p,1.)).xyz;
       gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
       grain*=1.-smoothstep(50.,155.,distance(cameraPosition,world));
     }`,
    fragmentShader: /* glsl */ `
     varying vec3 hue,rel;
     varying float grain;
     void main(){
       float stripe=sin(atan(rel.x,rel.z)*9.+rel.y*.94);
       float rib=pow(max(0.,stripe),14.);
       gl_FragColor=vec4(hue,grain*(.62+rib));
       #include <colorspace_fragment>
     }`,
  });
  const cluster = new T.InstancedMesh(g.geometry(), material, 24);
  cluster.frustumCulled = false;
  root.add(cluster);
  const matrix = new T.Matrix4();
  return (pos, t) => {
    for (let i = 0; i < cluster.count; i++) {
      const group = Math.floor(i / 6),
        j = i % 6,
        side = group % 2 ? 1 : -1;
      const start = -21 - group * 91 - j * 5;
      const z = start + Math.round((pos.z - start) / 364) * 364;
      const size = j === 0 ? 2.59 : 0.65 + 1.12 * abs(cos(i * 1.74));
      const x =
        path(z) + side * (19 + 8 * sin(j * 0.95) + 3 * cos(t * 0.27 + i));
      const y = 29 + 9 * cos(j * 2.2 + group) + 2.42 * sin(t * 0.71 - j);
      matrix.makeScale(size, size, size).setPosition(x, y, z);
      cluster.setMatrixAt(i, matrix);
    }
    cluster.instanceMatrix.needsUpdate = true;
  };
}

function plankton(uniforms, rand) {
  const g = new T.BufferGeometry(),
    pts = [];
  for (let i = 0; i < 1700; i++)
    pts.push(rand() * 116, rand() * 116, rand() * 116);
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
     uniform float clock;
     varying float intensity, bubble;
     void main(){
       float f=fract(position.y*9.39);
       bubble=step(.88,f);
       vec3 p=position+vec3(.49*sin(position.z+clock*.78),
          clock*(.19+f*.23+bubble*2.15),clock*.3);
       vec3 delta=mod(p-cameraPosition+58.,116.)-58.;
       float d=length(delta);
       intensity=(.2+.63*f)*(1.-smoothstep(15.,58.,d))*smoothstep(.2,3.,d);
       gl_Position=projectionMatrix*viewMatrix*vec4(delta+cameraPosition,1.);
       gl_PointSize=clamp((bubble*148.+40.)/max(2.,d),1.,20.);
     }`,
    fragmentShader: /* glsl */ `
     varying float intensity,bubble;
     void main(){
       vec2 p=gl_PointCoord*2.-1.;
       float r=length(p);
       float star=1.-smoothstep(.0,1.,r);
       float rim=smoothstep(.57,.84,r)*(1.-smoothstep(.86,1.,r));
       float gleam=1.-smoothstep(.0,.54,length(p+vec2(.34,.32)));
       float glow=mix(star,.29*rim+gleam,bubble);
       gl_FragColor=vec4(.27,.69,.79,intensity*glow);
       #include <colorspace_fragment>
     }`,
  });
  const specks = new T.Points(g, mat);
  specks.frustumCulled = false;
  return specks;
}

function makeTile(ix, iz, seed, height, material) {
  const x0 = ix * TILE - TILE / 2,
    z0 = iz * TILE - TILE / 2;
  const g = new Batch(),
    rand = random(hash([seed, ix, iz]));
  const solids = [];
  const solid = (x, y, z, w, h, d) =>
    solids.push([x, y, z, w * 0.5, y + h, d * 0.5]);
  const inside = (x, z) => x >= x0 && x < x0 + TILE && z >= z0 && z < z0 + TILE;
  seabed(g, x0, z0, height);
  let i = 0;
  for (const index of [1, 4, 8, 12]) {
    const [x, y, z] = route[index];
    if (inside(x, z)) portal(g, x, y, z, rand, solid, i);
    i++;
  }
  // The central gallery drops into a vaulted section, broken by skylights.
  for (let bay = 0; bay < 8; bay++) {
    const z = -529 - bay * 21,
      x = path(z);
    if (!inside(x, z)) continue;
    const h = 78 - 3.1 * bay;
    for (const side of [-1, 1]) {
      const xx = x + side * 28;
      column(g, xx, -12, z, h + 8, 3.8, rand);
      solid(xx, -12, z, 7.8, h + 12, 7.8);
      g.block(xx, h, z, 17, 5, 21, dark);
      g.block(xx, h - 0.6, z, 14, 0.7, 21, gold, 0.17);
      solid(xx, h, z, 17, 5, 21);
      if (bay % 2 === 0) kelp(g, xx, h, z + 4, -13, rand);
    }
    const width = bay % 3 === 0 ? 19 : 5;
    g.block(x, h, z, 58, 4.7, width, stone);
    g.block(x, h - 0.63, z, 58, 0.81, 4, dark);
    g.block(x, h - 0.83, z, 58, 0.25, 1.5, blue, 1.36);
    solid(x, h - 1, z, 58, 6, width);
  }
  for (let j = 0; j < route.length - 1; j++) {
    const z = route[j][2];
    const side = j % 2 ? 1 : -1;
    const tx = path(z - 57) + side * 82,
      tz = z - 57;
    if (inside(tx, tz))
      sanctuary(g, tx, height(tx, tz) - 3, tz, rand, solid, j % 3 === 0);
    for (let k = 0; k < 4; k++) {
      const cz = z - 14 - k * 24,
        cx = path(cz) - side * 41;
      if (cz < -505 && cz > -700) continue;
      if (!inside(cx, cz)) continue;
      const h = (j % 3 === 1 ? 13 : 28) + rand() * 13,
        r = 2.24 + rand();
      const base = height(cx, cz) - 5;
      const broken = rand() < 0.52;
      g.block(cx, -15, cz, r * 3.9, base + 21, r * 3.9, stone, 0, 0.91);
      solid(cx, -15, cz, r * 3.75, base + 21, r * 3.75);
      column(g, cx, base + 6, cz, h, r, rand, broken);
      solid(cx, base, cz, r * 2.3, h + 8, r * 2.3);
      coral(g, cx, base + h + 6, cz, 4 + rand() * 5, rand);
    }
  }
  const near = abs(ix * TILE - path(iz * TILE)) < 205;
  if (!near) {
    const x = x0 + TILE * (0.22 + rand() * 0.56),
      z = z0 + TILE * (0.22 + rand() * 0.56);
    if (rand() < 0.38) sanctuary(g, x, height(x, z) - 4, z, rand, solid);
  }
  for (let j = 0; j < (near ? 47 : 15); j++) {
    const x = x0 + TILE * rand(),
      z = z0 + TILE * rand(),
      y = height(x, z);
    const edge = abs(x - path(z));
    if (edge < 19 || Math.hypot(x - 45, z + 1750) < 27 || y > 109) continue;
    const r = 0.97 + rand() ** 2 * (edge > 43 ? 11 : 5);
    if (
      abs(height(x + r * 0.71, z) - height(x - r * 0.71, z)) > r * 1.52 ||
      abs(height(x, z + r * 0.71) - height(x, z - r * 0.71)) > r * 1.52
    )
      continue;
    outcrop(g, x, y, z, r, rand);
    if (r > 2.25) solid(x, y - r * 0.68, z, r * 1.5, r * 1.37, r * 1.52);
    if (j % 2 === 0)
      kelp(g, x + r * 0.23, y + r * 0.48, z, 4 + rand() * 13, rand);
    if (j % 3 !== 0)
      coral(g, x + r * 0.3, y + r * 0.5, z, 4 + rand() * 7.8, rand);
    if (j % 4 === 0) garden(g, x, y + r * 0.45, z, 3 + rand() * 6, rand);
  }
  // Low shoals near the channel floor catch sunlight from the surface.
  if (near) {
    for (let j = 0; j < 32; j++) {
      const z = z0 + TILE * rand(),
        x = path(z) + (14 + rand() * 23) * (rand() > 0.5 ? 1 : -1);
      if (inside(x, z) && Math.hypot(x - 45, z + 1750) > 29) {
        const y = height(x, z) - 0.39;
        kelp(g, x, y - 0.8, z, 5 + rand() * 10, rand);
        coral(g, x + 1, y, z, 5 + rand() * 9, rand);
        if (j % 2) {
          garden(g, x - 1, y, z, 3 + rand() * 4, rand);
          coral(g, x - 2, y, z + 1, 3 + rand() * 8, rand);
        }
      }
    }
  }
  // Short shoals of waving eelgrass and bioluminescent seed tips.
  // Added last to keep route generation and encounter seeds stable.
  if (near)
    for (let i = 0; i < 110; i++) {
      const z = z0 + rand() * TILE,
        x = path(z) + (8 + rand() * 46) * (rand() < 0.5 ? -1 : 1);
      if (!inside(x, z) || Math.hypot(x - 45, z + 1750) < 31) continue;
      const base = height(x, z) - 0.21,
        h = 0.66 + rand() * 2.2;
      for (let k = 0; k < 8; k++) {
        const a = k * 2.4,
          r = rand() * 1.7,
          u = sin(a),
          v = cos(a),
          xx = x + u * r,
          zz = z + v * r;
        const len = h * (0.4 + rand() * 0.83),
          hue = k % 3 ? 0x2d8461 : 0x59be8c;
        const b = g.point(xx - v * 0.106, base, zz + u * 0.106, hue, 2, 0, 0.4);
        g.point(xx + v * 0.106, base, zz - u * 0.106, hue, 2, 0, 0.4);
        g.point(
          xx + u * len * 0.26,
          base + len,
          zz + v * len * 0.26,
          k % 5 ? hue : 0x52e6dc,
          2.21,
          k % 5 ? 0.15 : 0.76,
        );
        g.indices.push(b, b + 1, b + 2);
      }
    }
  const mesh = new T.Mesh(g.geometry(), material);
  return { ix, iz, mesh, solids };
}

// Red stores the highest solid along the light direction. Green stores
// contact darkening around bases. Refresh once when a tile changes.
function shadeMap(sun) {
  const size = 768,
    data = new Uint8Array(size * size * 2);
  const map = new T.DataTexture(data, size, size, T.RGFormat);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  const center = new T.Vector2();
  const sx = -sun.x / sun.y,
    sz = -sun.z / sun.y;
  function refresh(loaded, originX, originZ) {
    center.set(originX, originZ);
    data.fill(0);
    const ax = size / 2 - originX,
      az = size / 2 - originZ;
    function cast(x, z, width, depth, base, h) {
      if (
        abs(x - size / 2) > size / 2 + width + 142 ||
        abs(z - size / 2) > size / 2 + depth + 142
      )
        return;
      // Columns and arches form soft shadows along the light direction.
      for (
        let level = h;
        level >= base;
        level -= max(0.9, min(width, depth) * 0.74)
      ) {
        const px = x + level * sx,
          pz = z + level * sz;
        const x0 = max(0, Math.floor(px - width)),
          x1 = min(size - 1, Math.floor(px + width));
        const z0 = max(0, Math.floor(pz - depth)),
          z1 = min(size - 1, Math.floor(pz + depth));
        const value = Math.round(level + 22);
        for (let j = z0; j <= z1; j++) {
          for (let k = (j * size + x0) * 2; k <= (j * size + x1) * 2; k += 2) {
            if (value > data[k]) data[k] = value;
          }
        }
      }
    }
    for (const tile of loaded.values()) {
      if (
        abs(tile.ix * TILE - originX) > TILE ||
        abs(tile.iz * TILE - originZ) > TILE
      )
        continue;
      for (const [x, b, z, w, t, d] of tile.solids) {
        cast(x + ax, z + az, w, d, b, t);
        if (b > 26) continue;
        const cr = Math.max(2.2, Math.min(w, d) * 0.38);
        for (let j = Math.floor(z + az - d - cr); j < z + az + d + cr; j++) {
          const vz = max(0, abs(j - z - az) - d);
          for (let k = Math.floor(x + ax - w - cr); k < x + ax + w + cr; k++) {
            const ux = max(0, abs(k - x - ax) - w),
              i = (j * size + k) * 2 + 1;
            data[i] = max(
              data[i],
              255 * clamp(1 - (ux * ux + vz * vz) / (cr * cr)),
            );
          }
        }
      }
      const field = tile.mesh.geometry.attributes.position.array;
      for (let j = 0; j < (STEPS + 1) ** 2; j++) {
        const i = j * 3,
          h = field[i + 1];
        if (h > 15)
          cast(field[i] + ax, field[i + 2] + az, 3.8, 3.8, h - 1, h - 1);
      }
    }
    map.needsUpdate = true;
  }
  return { map, center, refresh };
}

export function buildSurface(scene, seed = 0) {
  const rand = random(hash(seed));
  const phase = rand() * TAU;
  function rawHeight(x, z) {
    const landing = smooth(31, 60, Math.hypot(x - 45, z + 1750));
    if (!landing) return 0;
    const shore = smooth(27, 128, abs(x - path(z)));
    const undulation =
      sin(x * 0.034 + 0.8 * sin(z * 0.024)) +
      cos(z * 0.052 - x * 0.017 + phase);
    const crags =
      sin(x * 0.066 - z * 0.022 + phase) +
      0.65 * cos(x * 0.053 + z * 0.074) +
      0.29 * sin((x - z) * 0.23);
    const ridges = smooth(-0.93, 1.32, crags * 0.64 + undulation * 0.49);
    const shelf = 17 + 56 * ridges + 9 * crags + 9 * sin(z * 0.031);
    return landing * (1.97 * undulation + 0.99 * crags + shore * shelf);
  }

  // Match collision heights to the exact triangle beneath a ship. Mesh
  // vertices sit on a stable world lattice across all streamed tiles.
  function height(x, z) {
    const u = Math.floor(x / UNIT) * UNIT,
      v = Math.floor(z / UNIT) * UNIT;
    const a = (x - u) / UNIT,
      b = (z - v) / UNIT;
    const h = rawHeight(u, v);
    if (!a && !b) return h;
    const mid = a > b ? rawHeight(u + UNIT, v) : rawHeight(u, v + UNIT);
    return (
      h * (1 - max(a, b)) +
      abs(a - b) * mid +
      min(a, b) * rawHeight(u + UNIT, v + UNIT)
    );
  }
  const root = new T.Group();
  scene.add(root);
  scene.fog = new T.FogExp2(0x086285, 0.0052);
  scene.background = new T.Color(0x076583);
  const light = new T.DirectionalLight(0xbaffff, 2.52);
  const sun = new T.Vector3(-0.44, 0.69, -0.61).normalize();
  light.position.copy(sun);
  const ambient = new T.HemisphereLight(0x93f6ff, 0x243b59, 1.82);
  root.add(light, ambient);
  const shadow = shadeMap(sun);
  const uniforms = {
    sun: { value: sun },
    clock: { value: 0 },
    flecks: { value: waterMap() },
    occlusion: { value: shadow.map },
    tileCenter: { value: shadow.center },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: ruinVertex,
    fragmentShader: ruinFragment,
    side: T.DoubleSide,
  });
  const sky = new T.Mesh(
    new T.SphereGeometry(80, 24, 16),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 8;
  root.add(sky);
  const swim = wildlife(root, material, rand);
  const drift = jellyfish(root, uniforms, rand);
  const particles = plankton(uniforms, rand);
  root.add(particles);
  const loaded = new Map();
  let tileX, tileZ;
  function update(pos, time) {
    uniforms.clock.value = time;
    swim(pos, time);
    drift(pos, time);
    const cx = Math.round(pos.x / TILE),
      cz = Math.round(pos.z / TILE);
    if (cx === tileX && cz === tileZ) return;
    tileX = cx;
    tileZ = cz;
    for (const [key, tile] of loaded) {
      if (abs(cx - tile.ix) <= 2 && abs(cz - tile.iz) <= 2) continue;
      root.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      loaded.delete(key);
    }
    for (let x = cx - 2; x <= cx + 2; x++)
      for (let z = cz - 2; z <= cz + 2; z++) {
        const key = x + "/" + z;
        if (loaded.has(key)) continue;
        const tile = makeTile(x, z, seed, height, material);
        loaded.set(key, tile);
        root.add(tile.mesh);
      }
    shadow.refresh(loaded, cx * TILE, cz * TILE);
  }
  function collide(pos, r = 0) {
    const { x, y, z } = pos,
      cx = Math.round(x / TILE),
      cz = Math.round(z / TILE);
    for (const tile of loaded.values()) {
      if (abs(tile.ix - cx) > 1 || abs(tile.iz - cz) > 1) continue;
      for (const [u, base, v, w, top, d] of tile.solids) {
        if (
          base > y + r ||
          top < y - r ||
          abs(x - u) > w + r ||
          abs(z - v) > d + r
        )
          continue;
        if (
          max(abs(x - u) - w, 0) ** 2 +
            max(abs(z - v) - d, 0) ** 2 +
            max(base - y, y - top, 0) ** 2 <=
          r * r
        )
          return true;
      }
    }
    return false;
  }
  function dispose() {
    root.traverse((obj) => {
      obj.geometry?.dispose();
      if (obj.isInstancedMesh) {
        if (obj.material !== material) obj.material.dispose();
        obj.dispose();
      }
    });
    sky.material.dispose();
    uniforms.flecks.value.dispose();
    shadow.map.dispose();
    particles.material.dispose();
    material.dispose();
    scene.remove(root);
    loaded.clear();
  }
  update(new T.Vector3(0, 24, 0), 0);
  return {
    update,
    height,
    collide,
    points: route.slice(1).map((p) => p.slice()),
    ceiling: 140,
    dispose,
  };
}
