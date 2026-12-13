import { runWorld } from "./run.js";
import { citadel } from "./bastion.js";
import { launchModel } from "./rockets.js";
import { dress, makeFighter, animateFighter } from "./hangar.js";
import { fleet, wreckage } from "./fleet.js";
import { roadster } from "./roadster.js";
import { horizon, skyShader } from "./horizon.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  PI,
  TAU,
  V,
  clamp,
  mix,
  group,
  mat,
  glow,
  box,
  cyl,
  ball,
  ring,
  rod,
  bitmap,
  batch,
  capsule,
  satellite,
  enemy,
} from "./models.js";
import { cockpit, station } from "./interiors.js";
export const asset = (name) => window.AP_ASSETS?.[name] || "assets/" + name;
const textures = {},
  loader = new T.TextureLoader();
export const texture = (name, srgb = true) => {
  if (!textures[name]) {
    const t = (textures[name] = loader.load(asset(name + ".webp")));
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = T.RepeatWrapping;
  }
  return textures[name];
};
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
function haloTexture(cloud = false) {
  return bitmap(256, 256, (c, w, h) => {
    function puff(x, y, r, alpha) {
      const grad = c.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, "rgba(255,255,255," + alpha + ")");
      grad.addColorStop(
        0.45,
        "rgba(255,255,255," + alpha * (cloud ? 0.6 : 0.19) + ")",
      );
      grad.addColorStop(1, "#ffffff00");
      c.fillStyle = grad;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (cloud)
      for (let i = 0; i < 240; i++) {
        const a = Math.random() * TAU,
          r = Math.random() ** 0.61 * 83;
        puff(
          128 + Math.cos(a) * r,
          128 + Math.sin(a) * r,
          9 + Math.random() * 33,
          0.28,
        );
      }
    else puff(128, 128, 128, 1);
  });
}
function vaporTexture() {
  const size = 256;
  const values = Float32Array.from({ length: 256 * 256 }, () => Math.random());
  const pixel = (x, y) => values[(x & 255) + ((y & 255) << 8)];
  function noise(x, y) {
    let a = Math.floor(x),
      b = Math.floor(y),
      u = ease(x - a),
      v = ease(y - b);
    return mix(
      mix(pixel(a, b), pixel(a + 1, b), u),
      mix(pixel(a, b + 1), pixel(a + 1, b + 1), u),
      v,
    );
  }
  let pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let i = (y * size + x) * 4;
      const n =
        noise(x / 42, y / 42) * 0.5 +
        noise(x / 18, y / 18) * 0.24 +
        noise(x / 8, y / 8) * 0.16 +
        noise(x / 4, y / 4) * 0.07 +
        noise(x / 2, y / 2) * 0.03;
      const radius = Math.hypot(x - 128, y - 128) / 120;
      const d = ease((1 - radius + (n - 0.54) * 0.98) * 1.56);
      const l = clamp(0.24 + n * 0.65 + y / 870);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = l * 255;
      pixels[i + 3] = 255 * d * ease((1.05 - radius) * 5);
    }
  const t = new T.DataTexture(pixels, size, size);
  t.colorSpace = T.SRGBColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const halo = haloTexture(),
  smoke = vaporTexture();
export function sprite(p, col, x, y, z, w, h = w, fog = false) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: fog ? smoke : halo,
      color: col,
      blending: fog ? T.NormalBlending : T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  p.add(s);
  s.position.set(x, y, z);
  s.scale.set(w, h, 1);
  return s;
}
const vertexShader =
  "varying vec3 n; varying vec3 v; varying vec2 coord;void main(){coord=uv; n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);v=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
const frag = `
varying vec3 n; varying vec3 v; varying vec2 coord;
uniform sampler2D diffuseMap,clouds,night;
uniform float time,earth;
uniform vec3 atm,tint;
void main(){
 vec3 N=normalize(n),V=normalize(v),L=normalize(vec3(.94,.38,.48));
 float sun=dot(N,L),rim=1.-max(0.,dot(N,V)), day=smoothstep(-.19,.3,sun);
 vec3 base=texture2D(diffuseMap,coord).rgb*tint;
 vec3 lights=vec3(.001,.002,.006);
 float spec=0.;
 if(earth>.5){
   vec2 uv=coord+vec2(time*.00008,0.);
   float c=texture2D(clouds,uv).r;
   float shadow=texture2D(clouds,uv+vec2(.001,.0005)).r;
   float water=smoothstep(.011,.09,base.b-base.r);
   spec=pow(max(0.,dot(reflect(-L,N),V)),27.)*water*.48;
   base=mix(base*vec3(1.,1.16,1.32)*(1.-.41*shadow),vec3(.91,.935,.96),c);
   lights+=texture2D(night,coord).rgb*vec3(2.,1.6,1.);
 }
 vec3 color=base*(.035+1.26*max(0.,sun)+.17*day)+lights*(1.-day)+spec;
 color+=atm*(pow(rim,3.8)*.65+pow(rim,10.)*.63)*(.07+1.4*day);
 color+=vec3(.38,.57,.88)*pow(rim,20.)*day*length(atm);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`;
function orbitalBody(scene) {
  const globe = group(scene),
    uniforms = {
      diffuseMap: { value: texture("earth_daymap") },
      clouds: { value: texture("earth_clouds", false) },
      night: { value: texture("earth_nightmap") },
      time: { value: 0 },
      earth: { value: 1 },
      atm: { value: new T.Color(0x2989ff) },
      tint: { value: new T.Color(0xffffff) },
    };
  const geometry = new T.SphereGeometry(1, 192, 128);
  const sphere = new T.Mesh(
    geometry,
    new T.ShaderMaterial({ vertexShader, fragmentShader: frag, uniforms }),
  );
  const air = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: `varying vec3 n;varying vec3 v;uniform vec3 atm;void main(){
 vec3 N=normalize(n),V=normalize(v);float a=abs(dot(N,V));float s=smoothstep(-.3,.55,dot(N,normalize(vec3(.94,.38,.48))));
 gl_FragColor=vec4(atm*(.06+s*1.6),.95*smoothstep(0.,.237,a)*pow(a*4.38,1.65));
 #include <colorspace_fragment>
 }`,
      side: T.BackSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  air.scale.setScalar(1.026);
  globe.add(sphere, air);
  const rings = group(globe);
  for (let i = 0; i < 48; i++) {
    const r = 1.27 + i * 0.019;
    rings.add(
      new T.Mesh(
        new T.RingGeometry(r, r + 0.0192, 160),
        new T.MeshBasicMaterial({
          color: i % 6 ? 0xbea885 : 0x968267,
          side: T.DoubleSide,
          transparent: true,
          opacity: i === 31 || i === 32 ? 0.02 : 0.18 + 0.54 * Math.random(),
          depthWrite: false,
        }),
      ),
    );
  }
  rings.rotation.set(1.29, 0.21, -0.12, "ZXY");
  const set = (name, world) => {
    uniforms.diffuseMap.value = texture(name);
    uniforms.earth.value = +(!world && name === "earth_daymap");
    uniforms.tint.value.set(world?.tint || "#ffffff");
    uniforms.atm.value.set(
      world?.air ||
        {
          moon: "#111320",
          mars: "#e87542",
          mercury: "#292938",
          venus_atmosphere: "#fcce8d",
          saturn: "#f1d3a8",
          jupiter: "#bc8e70",
        }[name] ||
        "#2a83ff",
    );
    rings.visible = world ? world.rings : name === "saturn";
  };
  set("earth_daymap");
  return { globe, sphere, set, uniforms };
}
function ground(scene) {
  const g = group(scene),
    works = group(g);
  const frame = mat(0x697986, 0.57, 0.45),
    darkSteel = mat(0x303847, 0.38, 0.49),
    cladding = mat(0xc9d2d7, 0.28, 0.59);
  const whitePaint = mat(0xe7e6dc, 0.12, 0.6),
    warning = 0xe5ab48,
    redLead = 0x9d3930;
  const sodium = glow(0xffcf88),
    neon = glow(0xe4f6ff),
    redLamp = glow(0xff4032);
  const beacons = [];
  function beacon(x, y, z, w = 1) {
    const s = sprite(g, 0xff391e, x, y, z, w);
    beacons.push(s);
  }
  // Map the corrugated cladding, raised joints, service panels and scuffing
  // once per finish. A small bump component keeps the shadows soft at distance.
  function finish(kind) {
    const siding = kind === "siding",
      slab = kind === "slab";
    const map = bitmap(512, 256, (c, w, h) => {
      c.fillStyle = siding ? "#aebbc4" : slab ? "#6b7177" : "#424f5b";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 512; i += siding ? 8 : 32) {
        c.fillStyle = siding ? "#ffffff35" : "#f2ffff10";
        c.fillRect(i + 1, 0, siding ? 2 : 24, h);
        c.fillStyle = siding ? "#06153361" : "#04081830";
        c.fillRect(i + 6, 0, 2, h);
      }
      for (let i = 0; i < 2200; i++) {
        c.fillStyle = Math.random() > 0.5 ? "#fff0c319" : "#14152325";
        c.fillRect(
          Math.random() * w,
          Math.random() * h,
          Math.random() * 7,
          Math.random() * 2,
        );
      }
      for (let i = 0; i <= 512; i += 128) {
        c.fillStyle = "#18232d9a";
        c.fillRect(i, 0, 3, h);
        c.fillStyle = "#eff5ff50";
        c.fillRect(i + 3, 0, 2, h);
        for (let j = 12; j < h; j += 21) {
          c.fillStyle = "#1017297b";
          c.fillRect(i + 7, j, 3, 3);
        }
      }
      const shadow = c.createLinearGradient(0, 0, 0, h);
      shadow.addColorStop(0, "#040e2359");
      shadow.addColorStop(0.14, "#19202a08");
      shadow.addColorStop(0.7, "#19202a11");
      shadow.addColorStop(1, "#01091991");
      c.fillStyle = shadow;
      c.fillRect(0, 0, w, h);
      if (!slab && !siding) {
        c.fillStyle = "#101e2b";
        c.fillRect(0, 56, w, 6);
        c.fillRect(0, h - 28, w, 11);
        c.fillStyle = "#eca648";
        c.fillRect(0, 9, w, 5);
        c.fillRect(0, 17, w, 2);
        for (let i = 0; i < 4; i++) {
          c.fillStyle = "#b49e61";
          c.fillRect(i * 128 + 17, 35, 27, 9);
          c.fillStyle = "#121a24";
          c.fillRect(i * 128 + 18, 90, 94, 105);
          for (let j = 0; j < 14; j++) {
            c.fillStyle = "#445565";
            c.fillRect(i * 128 + 19, 91 + j * 7.28, 92, 4.76);
          }
        }
      }
    });
    return new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.036,
      metalness: slab ? 0.1 : 0.397,
      roughness: slab ? 0.828 : 0.667,
    });
  }
  const siding = finish("siding"),
    slab = finish("slab"),
    grille = finish("deck");
  const asphalt = bitmap(1536, 1536, (c, w, h) => {
    c.fillStyle = "#5c6366";
    c.fillRect(0, 0, w, h);
    c.translate(w * 0.5, h * 0.5);
    c.scale(w / 98, h / 98);
    const area = (x, z, l, d, col) => {
      c.fillStyle = col;
      c.fillRect(x - l * 0.5, z - d * 0.5, l, d);
    };
    for (let i = 0; i < 34; i++)
      for (let j = 0; j < 34; j++) {
        area(
          (i - 17) * 3,
          (j - 17) * 3,
          2.966,
          2.966,
          `rgba(200,204,205,${0.039 + Math.random() * 0.16})`,
        );
      }
    for (let i = 0; i < 4; i++) {
      c.rotate(PI * 0.5);
      area(0, 32, 8, 35, "#43484e");
      area(-3.9, 32, 0.08, 35, "#c9bfa9");
      area(3.9, 32, 0.08, 35, "#c9bfa9");
      for (let j = 0; j < 15; j++) area(0, 15 + j * 2.45, 0.14, 1.3, "#d4ad6d");
      for (let side of [-1, 1]) {
        area(3.66 * side, 32, 0.045, 35, "#d1c6a9");
        area(3.47 * side, 32, 0.056, 35, "#b19e65");
        area(4.09 * side, 32, 0.11, 35, "#181f2b");
        for (let k = 0; k < 76; k++) {
          const v = (Math.random() - 0.5) * 0.51;
          area(
            (1.36 + (k % 2) * 1.03 + v) * side,
            29 + Math.random() * 5,
            0.106 + Math.random() * 0.076,
            16 + Math.random() * 12,
            "#11141c11",
          );
        }
        for (let j = 0; j < 3; j++) {
          const z = 24 + j * 9;
          area(1.967 * side, z, 0.122, 2, "#d8cbb1");
          for (let turn of [-1, 1]) {
            c.save();
            c.translate(1.967 * side + turn * 0.295, z - 0.597 * side);
            c.rotate(-side * turn * 0.692);
            area(0, 0, 0.135, 0.99, "#d8cbb1");
            c.restore();
          }
        }
      }
      for (let j = 0; j < 16; j++)
        area(-3.29 + j * 0.442, 17.619, 0.247, 1.51, "#c6c1ae");
      area(0, 16.531, 7.36, 0.117, "#decca4");
      area(0, 18.64, 7.36, 0.117, "#decca4");
      area(0, 10, 19, 0.085, "#dfbb79");
      area(0, 11, 19, 0.045, "#dfbb79");
      area(0, 11.11, 19, 0.045, "#dfbb79");
      for (let j = 0; j < 23; j++) {
        c.save();
        c.translate(-8.99 + j * 0.81, 10.5);
        c.rotate(-0.64);
        area(0, 0, 0.256, 1.23, "#d6a53c");
        c.restore();
      }
      area(-11, 0, 1.89, 22, "#34393b");
      for (let j = 0; j < 75; j++)
        area(-11, j * 0.29 - 10.87, 1.88, 0.18, "#51585e");
    }
    area(0, 0, 12, 16, "#343c40");
    const shadow = (x, z, l, r) => {
      c.save();
      c.translate(x, z);
      c.rotate(0.224);
      c.scale(r, l);
      const grad = c.createLinearGradient(0, 0, 0, 1);
      grad.addColorStop(0, "#040711b8");
      grad.addColorStop(0.85, "#0308135e");
      grad.addColorStop(1, "#02031100");
      area(0, 0.5, 1, 1, grad);
      c.restore();
    };
    shadow(3.1, -0.5, 35, 3.8);
    shadow(0, 0, 39, 0.94);
    shadow(0, -1.5, 13, 9.3);
    for (let side of [-1, 1]) {
      shadow(17 * side, -11, 11, 6.53);
      shadow(25 * side, -18, 10, 14);
    }
    const pixels = c.getImageData(0, 0, w, h),
      a = pixels.data;
    for (let i = 0; i < a.length; i += 4) {
      const n = (Math.random() - 0.5) * 23;
      a[i] += n;
      a[i + 1] += n;
      a[i + 2] += n;
    }
    c.putImageData(pixels, 0, 0);
  });
  const apron = new T.Mesh(
    new T.PlaneGeometry(98, 98),
    new T.MeshStandardMaterial({
      map: asphalt,
      bumpMap: asphalt,
      bumpScale: 0.061,
      roughness: 0.92,
    }),
  );
  apron.position.y = -9.096;
  apron.rotation.x = -PI / 2;
  g.add(apron);

  // Mobile launch platform, exhaust trench, perimeter catwalks and feeds.
  box(works, grille, 0, -8.733, 0, 10.4, 0.74, 12.7);
  for (let side of [-1, 1]) {
    box(works, grille, side * 2.883, -7.737, 0, 3.866, 1.25, 8.35);
    box(works, slab, side * 3.395, -8.17, 0, 3.776, 0.83, 11.78);
    box(works, darkSteel, side * 2.98, -7.173, 0, 4, 0.146, 8.633);
    box(works, darkSteel, side * 1.17, -7.589, 0, 0.37, 1.46, 3.6);
    box(works, frame, side * 2.906, -7.49, 4.22, 3.277, 0.38, 0.12);
    box(works, warning, side * 2.906, -7.421, 4.29, 3.3, 0.048, 0.045);
    for (let i = 0; i <= 9; i++) {
      let x = side * (1.345 + i * 0.35);
      box(works, darkSteel, x, -7.675, 4.205, 0.07, 1.095, 0.087);
      box(works, warning, x, -6.955, 4.23, 0.019, 0.295, 0.018);
    }
    for (let i = 0; i < 2; i++)
      box(
        works,
        warning,
        side * 2.924,
        -6.849 - 0.102 * i,
        4.233,
        3.34,
        0.014,
        0.014,
      );
    for (let j = 0; j < 4; j++) {
      const x = side * (5.33 + j * 0.28);
      rod(
        works,
        j === 0 ? redLead : cladding,
        [x, -8.52, -14],
        [x, -8.52, 10],
        0.106,
        10,
      );
      for (let z of [-12, -6, -2, 2, 6, 9])
        cyl(works, frame, x, -8.748, z, 0.114, 0.511, 0.11, 8);
      rod(works, frame, [x, -8.49, 9.98], [x, -9.065, 10.44], 0.103, 8);
    }
    for (let i = 0; i < 6; i++)
      box(works, slab, side * 5.243, -8.851, 14 + i * 2.11, 0.41, 0.42, 1.73);
    // Service yard stacks and insulated pressure vessels.
    for (let j = 0; j < 4; j++) {
      const x = side * (14.712 + j * 1.529),
        z = -10.64;
      cyl(works, cladding, x, -7.691, z, 0.693, 2.83, 0.693, 20);
      ball(works, whitePaint, x, -6.293, z, 0.695, 0.3, 0.695);
      for (let y of [-8.44, -6.864])
        cyl(works, frame, x, y, z, 0.71, 0.05, 0.71, 20);
      cyl(works, frame, x, -5.985, z, 0.111, 0.202, 0.111, 10);
      rod(works, darkSteel, [x, -5.876, z], [x, -5.876, z - 1.42], 0.06, 8);
      rod(
        works,
        darkSteel,
        [x, -5.876, z - 1.41],
        [x, -8.762, z - 1.41],
        0.06,
        8,
      );
    }
    rod(
      works,
      cladding,
      [side * 14.275, -8.737, -10.984],
      [side * 5.194, -8.737, -10.984],
      0.13,
      10,
    );
    box(works, siding, side * 24, -7.94, -19, 10.5, 2.4, 6);
    box(works, frame, side * 24, -6.708, -19, 10.7, 0.18, 6.2);
    for (let i = -6; i <= 6; i++) {
      box(
        works,
        darkSteel,
        side * 24 + i * 0.781,
        -7.347,
        -15.977,
        0.69,
        0.32,
        0.073,
      );
      if (i % 4 === 0)
        box(
          works,
          sodium,
          side * 24 + i * 0.781,
          -7.351,
          -15.935,
          0.645,
          0.29,
          0.02,
        );
    }
    const sphere = group(works, side * 10.79, -7.1, -19);
    ball(sphere, whitePaint, 0, 0, 0, 1.793);
    cyl(sphere, frame, 0, -0.441, 0, 1.766, 0.09, 1.78, 24);
    for (let i = 0; i < 6; i++) {
      const t = (i * TAU) / 6;
      cyl(
        sphere,
        frame,
        Math.cos(t) * 1.316,
        -1.39,
        Math.sin(t) * 1.316,
        0.088,
        1.37,
        0.088,
        8,
      );
    }
  }
  box(works, darkSteel, 0, -7.122, 0, 2.39, 0.14, 2.416);
  for (let z of [-2.144, 2.144])
    box(works, frame, 0, -7.313, z, 3.2, 0.41, 0.53);

  // Trussed launch umbilical tower. All static pieces share material batches.
  const tower = group(works, 3.051, 0, -0.77),
    top = 5.52;
  box(tower, grille, 0.34, -0.726, -0.145, 0.747, 12.86, 1.159);
  for (let j = 0; j < 11; j++) {
    const y = -7.08 + j * 1.145;
    box(tower, frame, 0, y, 0, 1.952, 0.107, 1.937);
    box(tower, darkSteel, 0, y - 0.089, 0, 1.891, 0.093, 1.89);
    box(
      tower,
      j % 3 ? neon : sodium,
      -0.15,
      y - 0.063,
      0.976,
      1.27,
      0.046,
      0.017,
    );
    for (let side of [-1, 1]) {
      box(tower, warning, side * 0.891, y + 0.153, 0.955, 0.022, 0.28, 0.019);
      box(tower, frame, side * 0.891, y + 0.166, 0.941, 0.071, 0.328, 0.068);
    }
    box(tower, warning, 0, y + 0.285, 0.957, 1.857, 0.017, 0.024);
    for (let i = 0; i < 4; i++) {
      const p = group(tower);
      p.rotation.y = (i * PI) / 2;
      rod(p, frame, [-0.818, y, 0.825], [0.818, y + 1.145, 0.825], 0.049, 6);
      rod(p, frame, [0.818, y, 0.825], [-0.818, y + 1.145, 0.825], 0.036, 6);
      box(p, cladding, 0.825, y + 0.567, 0.825, 0.114, 1.148, 0.111);
    }
    if (j === 3 || j === 8)
      box(tower, whitePaint, 0, y + 0.524, -0.801, 1.724, 0.7, 0.562);
  }
  for (let i = 0; i < 7; i++) {
    const x = 0.983 + i * 0.137;
    cyl(
      tower,
      i === 0 || i === 3 ? redLead : cladding,
      x,
      -1.341,
      -0.14,
      0.056,
      11.654,
      0.056,
      9,
    );
    for (let y of [-6.4, -3.3, 0.0, 2.91])
      box(tower, frame, x, y, -0.14, 0.158, 0.087, 0.17);
  }
  box(tower, whitePaint, 0, top - 0.226, 0, 1.68, 0.754, 1.79);
  box(tower, darkSteel, 0, top - 0.14, 0.911, 1.542, 0.21, 0.062);
  for (let x of [-0.61, -0.32, -0.02, 0.35, 0.64])
    box(tower, neon, x, top - 0.14, 0.952, 0.207, 0.132, 0.026);
  box(tower, cladding, 0, top + 0.184, 0, 2.152, 0.133, 2.17);
  for (let i = 0; i < 2; i++) {
    const x = i ? -0.696 : 0.72,
      h = i ? 1.124 : 2.56;
    cyl(tower, whitePaint, x, top + 0.19 + 0.5 * h, -0.33, 0.056, h, 0.028, 10);
    cyl(tower, redLamp, x, top + 0.19 + h, -0.33, 0.061, 0.092, 0.061, 10);
    beacon(x + 3.051, top + 0.19 + h, -1.1, 0.88);
  }
  // Retract as a separate unit before the vehicle climbs past the tower.
  const arm = group(g, 2.207, 0, -0.421);
  for (let y of [5.267, 1.918, -3.18]) {
    const crew = y > 5,
      end = crew ? 1.697 : 1.602;
    box(
      arm,
      crew ? whitePaint : frame,
      -end * 0.5,
      y,
      0,
      end,
      crew ? 0.451 : 0.103,
      crew ? 0.58 : 0.307,
    );
    box(arm, darkSteel, -end, y, 0, 0.109, crew ? 0.458 : 0.162, 0.626);
    for (let j = 0; j < 8; j++) {
      const x = (-end * (j + 0.5)) / 8;
      box(arm, darkSteel, x, y, 0.305, 0.037, crew ? 0.462 : 0.373, 0.033);
      if (crew) box(arm, frame, x + 0.09, y, 0.304, 0.13, 0.142, 0.019);
    }
    if (!crew)
      rod(arm, frame, [-0.04, y - 0.719, 0], [-end * 0.94, y, 0], 0.044, 6);
  }
  batch(arm);
  for (let [x, z, height] of [
    [-13.35, -14.24, 21.3],
    [15.72, -9.88, 19.7],
    [29.24, 18.48, 20.86],
    [-17.77, 15.675, 19.3],
  ]) {
    const mast = group(works, x, -9.11, z);
    for (let side of [-1, 1]) {
      rod(
        mast,
        cladding,
        [side * 0.531, 0, 0],
        [side * 0.103, height - 4.1, 0],
        0.074,
        7,
      );
      for (let j = 0; j < 12; j++) {
        const t = j / 12,
          t2 = (j + 1) / 12;
        rod(
          mast,
          frame,
          [side * (0.531 - 0.428 * t), t * (height - 4.1), 0],
          [-side * (0.531 - 0.428 * t2), t2 * (height - 4.1), 0],
          0.025,
          5,
        );
      }
    }
    cyl(mast, whitePaint, 0, height - 2.084, 0, 0.142, 4.21, 0.062, 10);
    cyl(mast, redLamp, 0, height, 0, 0.077, 0.124, 0.077, 10);
    beacon(x, height - 9.11, z, 1.3);
  }
  // Service yard. The hangars share a road to the west and a staggered row
  // of hangar doors. Do not scatter buildings over the distant orthophoto.
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * (12 + (i >> 1) * 8.68),
      z = i % 2 ? -36 : -32,
      h = 1.81 + ((i * 3.78) % 1) * 1.58;
    box(works, siding, x, -9.14 + h * 0.5, z, 7.36, h, 6.51);
    box(works, frame, x, -9.11 + h, z, 7.607, 0.151, 6.766);
    box(works, grille, x, -9.21 + h * 0.5, z + 3.263, 2.944, h * 0.842, 0.054);
    box(works, frame, x - 2, -9.025 + h, z, 1.66, 0.44, 1.94);
    for (let j = 0; j < 4; j++)
      box(
        works,
        neon,
        x - 1.42 + j * 0.929,
        -9.121 + h * 0.768,
        z + 3.345,
        0.694,
        0.099,
        0.047,
      );
  }
  for (let side of [-1, 1]) {
    const x = side * 10.79;
    ring(works, frame, x, -7.211, -19, 1.848, 0.047, 28).rotation.x = PI / 2;
    cyl(works, frame, x, -5.24, -19, 0.284, 0.145, 0.284, 14);
    rod(
      works,
      cladding,
      [x, -5.169, -19],
      [x + side * 2.013, -5.169, -19],
      0.06,
      9,
    );
    rod(
      works,
      cladding,
      [x + side * 2.013, -5.169, -19],
      [x + side * 2.013, -8.92, -19],
      0.06,
      9,
    );
    for (let j = -1; j <= 1; j++) {
      box(works, frame, side * 5.15, -7.277, j * 3.38, 0.141, 2.92, 0.166);
      box(works, cladding, side * 5.15, -5.89, j * 3.38, 0.524, 0.338, 0.18);
      box(
        works,
        neon,
        side * 5.15,
        -5.89,
        j * 3.38 + 0.112,
        0.482,
        0.244,
        0.04,
      );
      sprite(
        g,
        0xffe6be,
        side * 5.15,
        -5.89,
        j * 3.38 + 0.184,
        2.75,
        1.35,
      ).material.opacity = 0.8;
    }
    for (let i = 0; i < 10; i++) {
      const x = side * (1.243 + i * 0.347),
        z = 5.93;
      box(works, frame, x, -8.194, z, 0.071, 0.541, 0.058);
      if (i % 3 === 0)
        box(works, sodium, x, -8.053, z + 0.042, 0.069, 0.061, 0.03);
    }
    for (let j = 0; j < 4; j++) {
      const z = 4.031 - 0.423 * j;
      box(works, cladding, side * 2.964, -7.084, z, 3.732, 0.064, 0.11);
      box(
        works,
        darkSteel,
        side * 2.964,
        -7.062,
        z - 0.083,
        3.732,
        0.056,
        0.084,
      );
    }
    for (let j = 0; j < 5; j++) {
      const x = side * (1.657 + j * 0.234);
      const mid = [x, -7.153, 1.527];
      rod(
        works,
        j === 0 ? redLead : cladding,
        [x, -7.153, -2.681],
        mid,
        0.076,
        8,
      );
      rod(works, frame, mid, [x, -6.719, 1.644], 0.075, 8);
      rod(works, darkSteel, [x, -6.719, 1.644], [x, -6.719, 2.168], 0.075, 8);
    }
    for (let i = 0; i < 12; i++) {
      box(
        works,
        frame,
        side * 3.935,
        -9.016,
        11 + i * 2.127,
        0.054,
        0.084,
        0.162,
      );
      box(
        works,
        sodium,
        side * 3.935,
        -8.965,
        11 + i * 2.127,
        0.056,
        0.036,
        0.147,
      );
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (0.834 + i * 0.173);
      box(works, frame, x, -7.654, 5.936, 0.071, 1.402, 0.168);
      rod(works, darkSteel, [x, -6.964, 5.91], [x, -6.964, 4.311], 0.052, 7);
    }
  }
  batch(works);
  // Project the actual equipment footprint onto the apron once. This keeps
  // the broad sun shadows and thin truss details without a per-frame pass.
  const canvas = asphalt.image,
    ctx = canvas.getContext("2d");
  ctx.resetTransform();
  const shade = document.createElement("canvas");
  shade.width = canvas.width;
  shade.height = canvas.height;
  const pen = shade.getContext("2d");
  pen.translate(shade.width * 0.5, shade.height * 0.5);
  pen.scale(shade.width / 98, shade.height / 98);
  pen.fillStyle = "#040c1f";
  for (let m of works.children) {
    const a = m.geometry.attributes.position;
    const project = (i) => {
      const h = Math.max(0, a.getY(i) + 9.096);
      return [a.getX(i) - h * 0.714, a.getZ(i) + h * 2.987];
    };
    for (let i = 0; i < a.count; i += 3) {
      if (Math.max(a.getY(i), a.getY(i + 1), a.getY(i + 2)) < -9.04) continue;
      const [a0, b0] = project(i),
        [a1, b1] = project(i + 1),
        [a2, b2] = project(i + 2);
      if ((a1 - a0) * (b2 - b0) - (b1 - b0) * (a2 - a0) < 0.0008) continue;
      pen.beginPath();
      pen.moveTo(a0, b0);
      pen.lineTo(a1, b1);
      pen.lineTo(a2, b2);
      pen.fill();
    }
  }
  pen.rotate(0.235);
  pen.fillRect(-0.46, 4, 0.92, 45);
  ctx.globalAlpha = 0.567;
  ctx.drawImage(shade, 0, 0);
  ctx.globalAlpha = 1;
  const margin = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.5,
    500,
    canvas.width * 0.5,
    canvas.height * 0.5,
    764,
  );
  margin.addColorStop(0, "#fff");
  margin.addColorStop(1, "#fff0");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = margin;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  asphalt.needsUpdate = true;
  apron.material.transparent = true;
  apron.material.depthWrite = false;
  apron.renderOrder = -12;
  // Low coastal scrub breaks up the horizon. Billboards use a continuous
  // silhouette so they blend into the late-afternoon haze from every azimuth.
  const trees = bitmap(2048, 128, (c, w, h) => {
    c.fillStyle = "#252f2c";
    c.fillRect(0, h * 0.754, w, h * 0.255);
    for (let i = 0; i < 2500; i++) {
      const x = Math.random() * w;
      const r = 5 + Math.random() * 13;
      const y =
        h *
        (0.605 +
          0.106 * Math.sin(0.014 * x) +
          0.067 * Math.sin(0.044 * x) +
          Math.random() * 0.227);
      c.fillStyle = ["#202829", "#35362e", "#524333", "#343532", "#363939"][
        i % 5
      ];
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
      if (i % 7 === 0) {
        c.fillStyle = "#242d2d";
        c.fillRect(x - 1, y, 2, 34);
        c.beginPath();
        c.arc(x, y - 8, 0.69 * r, 0, TAU);
        c.fill();
      }
    }
  });
  trees.wrapS = T.RepeatWrapping;
  trees.repeat.set(3, 1);
  const scrub = new T.MeshBasicMaterial({
    map: trees,
    side: T.DoubleSide,
    transparent: true,
    alphaTest: 0.008,
    depthWrite: false,
  });
  for (let r of [51, 82, 117]) {
    const belt = new T.Mesh(
      new T.CylinderGeometry(r, r, 6.31, 80, 1, true),
      scrub,
    );
    belt.position.y = -6.813;
    belt.rotation.y = r * 0.348;
    g.add(belt);
  }
  const marine = new T.FogExp2(0xcf9e87, 0.00756);
  for (let i = 0; i < 4; i++) {
    sprite(
      g,
      i % 2 ? 0xa9d6ff : 0xffc672,
      3.05,
      -5.94 + 3.435 * i,
      0.213,
      1.61,
      0.737,
    ).material.opacity = 0.8;
  }
  return {
    g,
    update(age, progress, alt, base) {
      scrub.opacity = (base === 2 ? 0.29 : 0.745) * (1 - ease(alt / 0.046));
      marine.density = 0.00756 * (1 - ease(alt / 0.147));
      scene.fog = marine;
      arm.rotation.y = -ease(progress) * 1.38;
      for (let i = 0; i < beacons.length; i++)
        beacons[i].material.opacity =
          0.083 + 0.87 * Math.max(0, Math.sin(age * 3.67 + i * 0.163)) ** 12;
    },
  };
}
function skybox(scene) {
  const { uniforms, update } = horizon(texture, (key) => {
    textures[key]?.dispose();
    delete textures[key];
  });
  let sky = new T.Mesh(
    new T.SphereGeometry(5100, 64, 48),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader,
      fragmentShader: skyShader,
    }),
  );
  scene.add(sky);
  const points = [],
    cols = [];
  for (let i = 0; i < 7800; i++) {
    const v = new V().randomDirection().multiplyScalar(3300);
    points.push(...v.toArray());
    let c = Math.random() ** 2 * 0.78 + 0.12;
    cols.push(c * 0.8, c * 0.92, c);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  const stars = new T.Points(
    geo,
    new T.PointsMaterial({
      vertexColors: true,
      size: 1.55,
      transparent: true,
      sizeAttenuation: false,
    }),
  );
  scene.add(stars);
  const clip = [new T.Plane(new V(0, 1, 0), 0)];
  return (s, launch, near) => {
    update(s, launch, near);
    stars.visible = !near || uniforms.altitude.value > 14;
    stars.material.opacity =
      (near ? ease((uniforms.altitude.value - 14) / 41) : 1) *
      (1 - uniforms.jump.value) *
      0.93;
    // Keep point stars above the Earth limb.
    stars.material.clippingPlanes = clip;
    const h = uniforms.altitude.value;
    clip[0].constant = near
      ? (3300 * Math.sqrt(h * (2 * 6371 + h))) / (6371 + h)
      : 4000;
  };
}
function jet(scene) {
  const jets = group(scene);
  for (let i = 0; i < 3; i++) {
    const m = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, layer: { value: i } },
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader:
        "varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p;uniform float clock,layer;void main(){
   float a=1.-p.y;
   float f=sin(85.*a-58.*clock+3.*sin(p.x*52.+clock*11.))*.19+sin(28.*a-clock*27.)*.1+.72;
   vec3 col=mix(vec3(1.,.86,.46),vec3(1.,.094,.008),min(1.,layer*.4+a));
   gl_FragColor=vec4(col,pow(p.y,1.7)*f*(1.-layer*.29));}`,
    });
    const shell = new T.Mesh(
      new T.CylinderGeometry(
        0.4 + i * 0.089,
        0.21 + 0.66 * i,
        6 + i * 1.5,
        32,
        1,
        true,
      ),
      m,
    );
    shell.position.y = -3 - i * 0.75;
    jets.add(shell);
  }
  const aura = sprite(jets, 0xff9138, 0, -0.8, 0, 7);
  sprite(jets, 0xfffaf0, 0, -0.2, 0, 2.5);
  const light = new T.PointLight(0xff8438, 12, 9);
  light.position.y = -0.7;
  jets.add(light);
  for (let i = 0; i < 25; i++) {
    const g = sprite(
      jets,
      i < 15 ? 0xffe849 : 0xff6722,
      (Math.random() - 0.5) * 0.66,
      -i * 0.219,
      (Math.random() - 0.5) * 0.57,
      1.35 + i * 0.042,
      2.05,
    );
    g.material.opacity = (1 - i / 25) ** 0.84;
  }
  return {
    jets,
    update(t) {
      jets.children
        .slice(0, 3)
        .forEach((o) => (o.material.uniforms.clock.value = t));
      aura.material.opacity = 0.8 + 0.187 * Math.cos(t * 121);
    },
  };
}
export function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  renderer.localClippingEnabled = true;
  return renderer;
}
export function engine(canvas, renderer = createRenderer(canvas)) {
  const scene = new T.Scene(),
    indoors = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.04, 6600),
    sun = new T.DirectionalLight(0xffeed9, 3.15),
    ambient = new T.HemisphereLight(0xbcd6ff, 0x776a69, 1.4),
    rim = new T.DirectionalLight(0x89bfff, 1.97);
  sun.position.set(6, 5, 3);
  rim.position.set(-6, 0.2, -4);
  scene.add(sun, ambient, rim);
  let quality = 1.5;
  function resize(q = quality) {
    quality = q;
    const a = innerWidth / innerHeight;
    camera.aspect = a;
    renderer.setPixelRatio(q);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.updateProjectionMatrix();
  }
  resize();
  const planet = orbitalBody(scene),
    setSky = skybox(scene),
    groundScene = ground(scene),
    exhaust = jet(scene),
    cabin = cockpit();
  let lab,
    issLoaded = false;
  const plumes = Array.from({ length: 4 }, () => jet(scene));
  const ships = [0, 1, 2].map(capsule),
    rockets = [0, 1, 2].map(launchModel);
  ships.forEach((m) => scene.add(m));
  rockets.forEach((m) => scene.add(m.g));
  const iss = group(scene),
    car = roadster(texture("dawn")),
    relay = satellite(true),
    gate = citadel(sprite),
    chain = group(scene);
  scene.add(car, relay, gate);
  const sat = satellite(),
    traffic = fleet(scene, gate, sat, sprite),
    debris = wreckage(scene, sprite);
  for (let i = -6; i <= 6; i++) {
    let s = sat.clone();
    chain.add(s);
    s.position.set(i * 8, i * 2.7, -i * i * 1.68);
    s.rotation.set(0.35, -0.67, 0.37);
  }
  const drones = [],
    drone = enemy();
  for (let i = 0; i < 8; i++) {
    const d = drone.clone();
    drones.push(d);
    scene.add(d);
  }
  const vapor = [],
    cloudbank = group(scene);
  for (let i = 0; i < 72; i++)
    vapor.push(sprite(cloudbank, 0xffd9be, 0, 0, 0, 8, 7, true));
  const companions = [],
    rivals = ships.map((item) => {
      const r = item.clone();
      scene.add(r);
      return r;
    });
  let hullPoints;
  // Voxelise the loaded station in model space once. Only occupied cells
  // near the travelling capsule are tested during a free approach.
  const key = (x, y, z) => x + 512 * y + 262144 * z;
  const cells = new Set();
  function hullContact(ship) {
    if (!issLoaded) return false;
    const c = ship.position.clone();
    c.z -= 0.71;
    iss.worldToLocal(c);
    if (c.z > 27 || c.z < -50) return false;
    if (!hullPoints) {
      iss.updateWorldMatrix(true, true);
      const inv = iss.matrixWorld.clone().invert();
      const p = new V();
      iss.traverse((o) => {
        if (!o.isMesh) return;
        const trs = inv.clone().multiply(o.matrixWorld);
        const vertices = o.geometry.attributes.position;
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(trs);
          cells.add(key(Math.round(p.x), Math.round(p.y), Math.round(p.z)));
        }
      });
      hullPoints = true;
    }
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++)
        for (let k = -4; k <= 4; k++) {
          if (i * i + j * j + 0.56 * k * k > 9) continue;
          if (
            cells.has(
              key(
                Math.round(c.x) + i,
                Math.round(c.y) + j,
                Math.round(c.z) + k,
              ),
            )
          )
            return true;
        }
    return false;
  }
  // On a free approach, test the actual moving surfaces. Batches of adjacent
  // triangles share a bounding box so the distant parts of a rotating habitat
  // (or a satellite train) can be skipped. Geometry can be instanced.
  const chunks = new WeakMap(),
    tri = new T.Triangle(),
    nearest = new V(),
    inv = new T.Matrix4(),
    localSphere = new T.Sphere();
  function intersects(geometry, sphere) {
    const attrs = geometry.attributes.position,
      index = geometry.index?.array;
    const count = index?.length ?? attrs.count;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingSphere.intersectsSphere(sphere)) return false;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox.intersectsSphere(sphere)) return false;
    let partition = chunks.get(geometry);
    if (!partition) {
      partition = [];
      for (let start = 0; start < count; start += 192) {
        const bounds = new T.Box3(),
          end = Math.min(start + 192, count);
        for (let i = start; i < end; i++)
          bounds.expandByPoint(
            nearest.fromBufferAttribute(attrs, index ? index[i] : i),
          );
        partition.push({ bounds, start, end });
      }
      chunks.set(geometry, partition);
    }
    for (const { bounds, start, end } of partition) {
      if (!bounds.intersectsSphere(sphere)) continue;
      for (let i = start; i < end; i += 3) {
        tri.a.fromBufferAttribute(attrs, index ? index[i] : i);
        tri.b.fromBufferAttribute(attrs, index ? index[i + 1] : i + 1);
        tri.c.fromBufferAttribute(attrs, index ? index[i + 2] : i + 2);
        tri.closestPointToPoint(sphere.center, nearest);
        if (sphere.containsPoint(nearest)) return true;
      }
    }
    return false;
  }
  const probes = Array.from({ length: 5 }, () => new T.Sphere());
  function contact(target, vehicle, isFighter) {
    const nose = isFighter ? 1.17 : vehicle === ships[2] ? 1.076 : 0.81;
    const sample = (i, x, y, radius) => {
      const s = probes[i];
      s.center
        .set(x, y, 0)
        .applyQuaternion(vehicle.quaternion)
        .add(vehicle.position);
      s.radius = radius;
    };
    sample(0, 0, nose, isFighter ? 0.297 : 0.411);
    sample(1, 0, 0.126, 0.675);
    sample(2, 0, -0.637, 0.659);
    if (isFighter) {
      sample(3, -0.863, -0.41, 0.331);
      sample(4, 0.863, -0.41, 0.331);
    }
    let hit = false;
    target.updateWorldMatrix(true, true);
    target.traverseVisible((obj) => {
      if (
        hit ||
        !obj.isMesh ||
        !obj.geometry.attributes.position ||
        (obj.material?.transparent && obj.material.opacity < 0.45)
      )
        return;
      inv.copy(obj.matrixWorld).invert();
      for (let i = 0; i < (isFighter ? 5 : 3); i++) {
        if (
          intersects(
            obj.geometry,
            localSphere.copy(probes[i]).applyMatrix4(inv),
          )
        ) {
          hit = true;
          break;
        }
      }
    });
    return hit;
  }
  // Flight capsules use local +Y for the nose, hangar airframes use -Z.
  const interceptor = group(scene);
  let custom, keyGear;
  function airframe(gear, time, drive) {
    const key =
      (gear?.ship ?? 0) + "/" + (gear?.color ?? "") + "/" + (gear?.skin ?? 0);
    if (key !== keyGear) {
      if (custom) {
        interceptor.remove(custom);
        custom.getObjectByName("Exhaust")?.material.dispose();
      }
      custom = makeFighter(gear?.ship, gear?.color);
      if (gear?.skin) dress(custom, gear.skin, gear.color);
      keyGear = key;
      const shape = new T.Box3();
      custom.traverse((o) => {
        if (!o.isMesh || o.name === "Exhaust") return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        shape.union(o.geometry.boundingBox);
      });
      const extent = shape.getSize(new V());
      custom.scale.setScalar(3.35 / Math.max(1, extent.z, extent.x * 0.924));
      custom.rotation.x = PI / 2;
      interceptor.add(custom);
    }
    animateFighter(custom, time, drive);
    return interceptor;
  }
  const guide = ring(scene, glow(0x69f3eb), 0, 0, 0, 0.4, 0.024);
  const objects = { iss, roadster: car, relay, starlink: chain, citadel: gate };
  let requested = false,
    failed = false;
  function loadISS() {
    if (requested) return;
    requested = true;
    failed = false;
    new GLTFLoader().load(
      asset("iss.glb"),
      (res) => {
        const g = res.scene;
        g.traverse((o) => {
          if (o.isMesh) {
            o.material.side = T.DoubleSide;
            o.material.metalness = 0.19;
          }
        });
        iss.add(g);
        issLoaded = true;
      },
      undefined,
      () => {
        failed = true;
      },
    );
  }
  const wake = group(scene);
  const tail = sprite(wake, 0x68b4ff, 0, 0, 0, 1.4);
  const flare = sprite(wake, 0x96edff, 0, 0, 0, 0.62);
  let course;
  let lastHud = -1,
    identity;
  function frame(s) {
    const {
      phase: p,
      id,
      cam,
      yaw,
      pitch,
      zoom,
      t,
      age,
      body,
      world,
      target,
      dx,
      dy,
      dist,
    } = s;
    const launch = p === "ascent" || p === "pad" || p === "count",
      inside = p === "station",
      realCam = cam || inside;
    const a = p === "ascent" ? t : 0,
      k = launch ? ease((a - 5) / 10) : 1;
    scene.visible = true;
    interceptor.visible = false;
    const useFighter =
      p === "battle" ||
      ((target === "deep" || target === "citadel") &&
        ["space", "warp", "crash"].includes(p));
    const r = rockets[id],
      ship = useFighter
        ? airframe(
            s.gear,
            age,
            p === "warp" ? 1 : 0.29 + Math.max(0, s.nose) * 0.78,
          )
        : ships[id],
      local = s.offset || new V();
    for (let i = 0; i < 3; i++) {
      ships[i].visible = false;
      rockets[i].g.visible = false;
    }

    planet.uniforms.time.value = age;

    let code = [body, world?.tint, world?.air, world?.rings].join("/");
    if (identity !== code) {
      planet.set(body, world);
      identity = code;
    }
    const near = launch || (body === "earth_daymap" && !world);
    const radius = near ? 1300 : 390 * (world?.radius || 1);
    planet.globe.scale.setScalar(radius);
    setSky(s, launch, near);
    const warp = p === "warp",
      through = warp
        ? ease(Math.min(s.t / s.travelTime, 1 - s.t / s.travelTime) * 4.5)
        : 0;
    planet.globe.visible = !near && !launch && through < 0.7;
    if (!near) {
      planet.globe.position.set(
        0,
        -radius * 0.37,
        -radius * 3.23 - 100 - s.lift * 100,
      );
      planet.sphere.rotation.set(0.14 + s.lat, s.lon, 0.13);
    }
    if (p === "editor") {
      const depth =
        (radius * (innerWidth > 760 ? 3.95 : 5.5)) /
        Math.pow(world.radius, 0.44);
      planet.globe.position.set(
        innerWidth > 760 ? depth * 0.178 : 0,
        innerWidth > 760 ? 0 : depth * 0.277,
        -depth,
      );
    }
    const alt = launch && p === "ascent" ? s.height || 0 : 0;
    const low = launch && alt < 2,
      ground = groundScene.g;
    ground.visible = low;
    ground.position.y = -alt * 200;
    if (low)
      groundScene.update(
        age,
        p === "count" ? t - 1.42 : p === "ascent" ? 1 : 0,
        alt,
        s.base,
      );
    else scene.fog = null;
    cloudbank.visible = launch && !cam && a < 11;
    if (cloudbank.visible)
      vapor.forEach((v, i) => {
        const seed = (i * 783.463) % 1,
          j = (i * 513.772) % 1,
          b = (i * 57.318) % 1,
          plume = i < 42;
        const idle = p !== "ascent";
        v.visible = idle ? i < 25 : plume ? alt < 1.6 : a > 0.41;
        if (!v.visible) return;
        if (!idle && !plume) {
          // Lit condensation in the wake. Above the tropopause it thins out.
          const f = (seed + age * 0.897) % 1;
          const size = 1.54 + f * (3.74 + 4.15 * j);
          const angle = ease((a - 3) / 19) * 1.32;
          const dist = 9.83 + f * 39;
          v.position.set(
            -Math.sin(angle) * dist + (j - 0.5) * size * 0.691,
            -Math.cos(angle) * dist,
            (b - 0.5) * size * 0.863,
          );
          v.material.opacity =
            (0.71 - f * 0.55) *
            ease(f * 7) *
            ease((a - 0.41) * 2) *
            (1 - ease((a - 6.88) / 4.09));
          v.scale.set(size, size * 1.425, 1);
          v.material.rotation = TAU * b + 0.024 * age;
          v.material.color.set(f < 0.068 ? 0xffafa3 : 0xfaf1ee);
        } else if (idle) {
          // A shallow vent stream falls down the vehicle, drifting clear of the pad.
          const f = (age * 0.241 + seed) % 1,
            high = i < 10;
          const size = (high ? 0.449 : 0.89) + f * (high ? 1.99 : 4.29);
          v.position.set(
            -0.35 - (0.17 + j * 0.71) * f * (high ? 2.48 : 5.7),
            (high ? 1.49 : -4.971) - f * (high ? 2.49 : 2.387),
            -0.154 + (b - 0.54) * f * 1.52,
          );
          v.material.opacity = (high ? 0.29 : 0.38) * Math.sin(f * PI);
          v.scale.set(size, size * 0.719, 1);
          v.material.rotation = TAU * b + 0.11 * age;
          v.material.color.set(0xdde8f2);
        } else {
          const f = (a * 0.41 + seed) % 1;
          const energy = ease((a + 0.093) * 1.84);
          v.position.set(
            (i % 2 ? 1 : -1) * (0.3 + (4 + j * 10) * f) * energy,
            -7.49 - alt * 200 + f * (2 + b * 4) * energy,
            (b * 6 - 3) * energy,
          );
          v.material.rotation = b * TAU + age * (j - 0.5) * 0.24;
          v.scale.setScalar(1.015 + energy * (2.61 + f * (9 + j * 6)));
          v.material.opacity = 0.93 * (1 - f * f) * energy;
          v.material.color.set(f < 0.38 && a < 1.074 ? 0xffc48b : 0xe7d8c6);
        }
      });
    const sep = ease((a - 11) / 4),
      release = ease((a - 19) / 4),
      angle = ease((a - 3) / 19) * 1.32;
    const aspect = camera.aspect,
      narrow = Math.max(1, 0.95 / aspect);
    const dir = new V(Math.sin(angle), Math.cos(angle), 0),
      up = new V(0, 1, 0);
    const focus = new V(),
      offset = new V();
    if (camera.view?.enabled) camera.clearViewOffset();
    camera.fov = realCam ? 79 : 52;
    camera.up.copy(up);
    camera.rotation.order = "YXZ";
    camera.updateProjectionMatrix();
    const shipActive = !launch || a >= 19;
    plumes.forEach((o) => (o.jets.visible = false));
    if (launch) {
      r.g.visible = !realCam && a < 23;
      r.g.rotation.set(s.nose * 0.17, 0.15, -angle - s.bank * 0.15, "ZXY");
      dir.copy(up).applyQuaternion(r.g.quaternion);
      r.g.position.copy(dir).multiplyScalar(-sep * 4.41 - release * 11);
      r.lower.position.y = -1 * Math.max(0, a - 11) ** 1.55 * 1.8;
      r.lower.rotation.z = sep * 0.17;
      r.boost.forEach((m, i) => {
        const f = clamp((a - 8) / 4);
        m.position.set(
          Math.cos(m.rotation.y) * f * 4,
          -f * f * 15,
          -Math.sin(m.rotation.y) * f * 4,
        );
      });
      exhaust.jets.visible = p === "ascent" && a < 19 && !realCam;
      exhaust.jets.position
        .copy(r.g.position)
        .addScaledVector(dir, a < 11 ? -7.06 : 2.68);
      exhaust.jets.quaternion.copy(r.g.quaternion);
      exhaust.jets.scale.setScalar(
        (a < 11 ? 1 : 0.6) * (0.92 + 0.07 * Math.random()),
      );
      exhaust.update(age);
      if (a < 8 && a > 0 && !realCam)
        for (const [i, booster] of r.boost.entries()) {
          const p = plumes[i],
            fire = p.jets;
          fire.visible = true;
          fire.position
            .set(id === 1 ? 0.995 : 0.935, -6.94, 0)
            .applyQuaternion(booster.quaternion)
            .applyQuaternion(r.g.quaternion);
          fire.quaternion.copy(r.g.quaternion);
          fire.scale.set(0.55, 0.78 + Math.random() * 0.1, 0.55);
          p.update(age + i * 0.1);
        }
      ship.visible = shipActive && !realCam;
      ship.position.copy(dir).multiplyScalar(1.66 * (1 - release));
      ship.rotation.set(-release * 1.44, 0.15, -angle + release * 1.24, "ZXY");
      ship.scale.setScalar(0.6 + 0.4 * release);
      if (realCam) {
        camera.position.set(0, 5.32 * (1 - sep), 0);
        camera.rotation.set(
          -0.083 - k * 0.218 + pitch + s.nose * 0.17,
          yaw - 0.04 - s.bank * 0.15,
          angle * 0.12,
          "YXZ",
        );
      } else {
        // A shifted frustum places the tower on the unobstructed side of
        // preflight controls, then eases to a centered chase view at lift-off.
        const framing = 1 - ease(a / 1.49);
        const portrait = 1 - ease((aspect - 0.63) / 0.32);
        const length = [13.61, 14.53, 14.84][id];
        const heroRange = length / (mix(0.699, 0.441, portrait) * 0.974);
        const distance =
          mix(
            (23 - sep * 10 - release * 5) * (1 + (narrow - 1) * 0.52),
            heroRange,
            framing,
          ) * zoom;
        const theta =
          yaw +
          0.15 +
          ease(a / 12) * 0.84 -
          release * 0.53 +
          framing * (0.064 + 0.073 * Math.sin(age * 0.126));
        const el = clamp(
          pitch - 0.09 - 0.127 * framing + 0.65 * ease(a / 6.7) - 0.21 * k,
          -1.37,
          1.37,
        );
        focus.y = mix(-0.83 + sep * 0.6, [-0.21, 0.23, 0.395][id], framing);
        camera.position
          .setFromSphericalCoords(distance, PI / 2 - el, theta)
          .add(focus);
        const vibration = p === "ascent" ? (1 - ease(a / 5)) * 0.042 : 0;
        camera.position.x += vibration * Math.sin(age * 79);
        camera.position.y += vibration * Math.cos(age * 132);
        if (framing > 0)
          camera.setViewOffset(
            aspect,
            1,
            -aspect * framing * mix(0.16, 0.199, portrait),
            framing * mix(0.05, 0.24, portrait),
            aspect,
            1,
          );
        camera.lookAt(focus);
      }
    } else {
      exhaust.jets.visible = false;
      const attached = p === "docked",
        dock = p === "dock" || attached;
      ship.visible = !inside && !cam && p !== "editor";
      ship.scale.setScalar(1);
      const isPlanet = !objects[target] && target !== "deep",
        zig = s.bank;
      const rendezvous = target === "relay" || target === "starlink";
      ship.position.set(
        dock
          ? 0
          : (rendezvous ? -0.714 : useFighter ? -0.436 : -1.22) / narrow +
              zig * 0.36,
        dock
          ? 0
          : (rendezvous ? -0.933 : useFighter ? -1.26 : -1.16) + s.nose * 0.57,
        -0.32 - s.nose * 0.46 * (dock ? 0 : 1),
      );
      ship.rotation.set(
        -PI / 2 + s.nose * 0.4 + (useFighter ? -0.113 : 0),
        zig * 0.35 - 0.24 * (dock ? 0 : 1),
        -zig * 0.4,
        "YXZ",
      );
      if (dock) ship.rotation.set(-PI / 2, 0, 0);
      if (realCam) {
        camera.position.set(0, 0, -0.6);
        camera.rotation.set(pitch, yaw, 0, "YXZ");
      } else {
        const elevation = clamp(
          pitch +
            (dock
              ? 0.18
              : useFighter && target === "citadel"
                ? 0.116
                : near
                  ? isPlanet
                    ? 0.345
                    : 0.185
                  : 0.07),
          -1.42,
          1.42,
        );
        const side =
          yaw +
          (attached
            ? 1.13
            : isPlanet
              ? near
                ? 0.46
                : Math.min(0.24, 0.17 * aspect)
              : 0);
        focus.set(0, 0, attached ? -1.8 : -0.6);
        camera.position
          .setFromSphericalCoords(
            (attached ? 7.2 : 7.6) *
              zoom *
              (1 + (narrow - 1) * (useFighter ? 0.584 : 0.35)),
            PI / 2 - elevation,
            side,
          )
          .add(focus);
        camera.lookAt(focus);
        if (p === "editor") {
          camera.position.set(0, 0, 0);
          camera.rotation.set(0, 0, 0);
        }
        if (p === "dock") {
          const view = new V(0, 0, -Math.min(dist, 6));
          camera.position.setFromSphericalCoords(
            8.7 * zoom,
            PI / 2 - clamp(0.26 + pitch, -1.45, 1.45),
            yaw,
          );
          camera.lookAt(view);
        }
      }
    }
    if (warp) {
      const defaultPos = camera.position.clone(),
        defaultRot = camera.quaternion.clone();
      const modelPos = ship.position.clone(),
        modelRot = ship.quaternion.clone();
      const f = s.t / s.travelTime;
      const surge = ease(f * 4);
      ship.position.set(
        -1.1 * (1 - surge),
        -1.25 - 0.36 * through,
        -1.4 * through,
      );
      ship.rotation.set(
        -1.57 - 0.14 * through,
        0.18 * (1 - through),
        0.33 * Math.sin(f * 7),
        "YXZ",
      );
      camera.fov += (cam ? 12 : 19) * through;
      if (!cam) {
        camera.position.set(2.6 * (1 - surge), 1.25 + through, 6 + through);
        camera.lookAt(0, 0, -8);
      } else camera.rotation.set(s.pitch, s.yaw, 0, "YXZ");
      camera.rotateZ(Math.sin(f * 6) * 0.11 * through);
      const blend = ease(Math.max(0, 1 - through));
      camera.position.lerp(defaultPos, blend);
      camera.quaternion.slerp(defaultRot, blend);
      ship.position.lerp(modelPos, blend);
      ship.quaternion.slerp(modelRot, blend);
    }
    wake.visible =
      !useFighter && ship.visible && (warp || (p === "space" && s.nose > 0.03));
    if (wake.visible) {
      wake.position
        .copy(ship.position)
        .add(new V(0, -1.43, 0).applyQuaternion(ship.quaternion));
      const f = (warp ? 1.38 * through : s.nose) * (1 + Math.random() * 0.42);
      tail.scale.setScalar(f * 3.1);
      flare.scale.setScalar(f * 1.25);
    }
    Object.values(objects).forEach((m) => (m.visible = false));
    guide.visible = false;
    const m = objects[target];
    if (!launch && !inside && through < 0.91 && m) {
      m.visible = true;
      const approach = p === "dock" || p === "docked",
        d = approach ? dist : 16 * narrow;
      m.position.set(0, 0, -d);
      if (m === iss) {
        loadISS();
        m.scale.setScalar(approach ? 0.345 : 0.255);
        m.rotation.set(
          approach ? 0 : 0.19,
          approach ? 0 : -0.38,
          approach ? 0 : 0.218,
        );
        if (approach) {
          // NASA VTAD coordinates of the forward mating adapter on Harmony, in metres.
          const tip = new V(0, -0.67326, 21.00535).multiplyScalar(0.345);
          m.position.set(dx, dy, -d - (id === 2 ? 0.37 : 0)).sub(tip);
        } else
          m.position
            .set(-1.22 / narrow, -1.16, -24 * narrow)
            .sub(
              new V(0, -0.67326, 21.00535)
                .multiplyScalar(0.255)
                .applyQuaternion(m.quaternion),
            );
        guide.visible = approach && p !== "docked";
        guide.position.set(dx, dy, -d + 0.059);
      }
      if (m === car) {
        m.rotation.set(
          0.14 + 0.1 * Math.sin(t * 0.28),
          -0.66 + 0.35 * Math.sin(t * 0.16),
          -0.12,
          "YXZ",
        );
        m.position.set(0.248 / narrow, -0.064, -5.46 * Math.pow(narrow, 1.51));
      }
      if (m === chain) {
        m.position.set(0.018, -0.276, -6.8 * narrow);
        m.rotation.y = age * 0.08;
      }
      if (m === relay) {
        m.rotation.set(0.48, 0.4 * Math.sin(age * 0.46), 0.25);
        m.position.set(dx, dy, -d - 1.11);
        guide.visible = approach && p !== "docked";
        guide.position.set(dx, dy, -d + 0.12);
      }
      if (m === gate) {
        m.scale.setScalar(2.16);
        m.position.set(0, 1, -41 * narrow);
        m.rotation.set(0.39, age * 0.043, -0.27);
      }
      if (p === "space" || p === "crash") m.position.sub(local);
      if (p === "space")
        s.objectRange = m.position.distanceTo(ship.position) * 3.5;
    }
    traffic(warp && through < 0.91 ? { ...s, phase: "space" } : s, narrow);
    for (const belt of gate.children)
      if (belt.userData.spin) belt.rotation.y = age * belt.userData.spin;
    debris(s, ship, camera);
    s.collision = false;
    if (p === "space" && m === iss) {
      s.range = Math.max(0, 24 * narrow + local.z - 1.6) / 0.255;
      s.collision = hullContact(ship);
    } else if (p === "space" && m?.visible) {
      s.collision = contact(m, ship, useFighter);
    }
    rivals.forEach((r) => (r.visible = false));
    if (p === "duel") {
      if (m) m.visible = false;
      camera.position.set(0, 0, 7);
      camera.rotation.set(0, 0, 0);
      camera.fov = 52;
      const opp = rivals[s.duel.ship];
      opp.visible = true;
      opp.scale.setScalar(1.13);
      opp.rotation.set(PI / 2, -s.bx * 0.38, s.by * 0.32, "YXZ");
      ship.position.set((s.ax * 1.17) / narrow, -1.69 + s.ay * 0.47, -0.5);
      ship.scale.setScalar(0.76);
      ship.rotation.set(
        -PI / 2 + s.ay * 0.16,
        s.ax * 0.28,
        -s.ax * 0.42,
        "YXZ",
      );
      s.duelScale = Math.min(aspect, 1) * 3.2;
      s.rival.set(
        (s.bx - s.ax) * s.duelScale,
        (s.by - s.ay) * s.duelScale,
        -11.5,
      );
      opp.position.copy(s.rival);
      sun.position.set(6, 4, 6);
    }
    if (target === "deep") {
      planet.globe.position.set(346 / narrow, 36, -1650);
    }
    if (target === "roadster") planet.globe.position.set(370, -265, -1180);
    companions.forEach((p) => (p.g.visible = false));
    if (p === "space")
      for (let [i, peer] of (s.peers || [])
        .slice()
        .sort((a, b) => Number(b.tag === s.follow) - Number(a.tag === s.follow))
        .slice(0, 6)
        .entries()) {
        let item = companions[i];
        if (!item || item.ship !== peer.ship) {
          if (item) scene.remove(item.g);
          const g = ships[peer.ship].clone();
          g.scale.setScalar(0.52);
          scene.add(g);
          item = companions[i] = { g, ship: peer.ship, tag: "" };
        }
        const b = item.g;
        b.visible = true;
        const here =
          !objects[target] && target !== "deep" ? s.relative : s.offset;
        const to = new V(
          ((peer.tag > s.pilotTag ? 1 : -1) * (3.66 + i * 0.67) +
            (peer.x * 0.1 - here.x) * 0.47) /
            narrow,
          1.47 +
            (peer.y * 0.1 - here.y) * 0.45 +
            Math.sin(age * 0.4 + i) * 0.22,
          -7 - i * 2.1 + (peer.z * 0.1 - here.z) * 0.42,
        );
        if (peer.tag === s.follow) {
          to.set(
            1.7 / narrow + (peer.x * 0.1 - here.x) * 0.085,
            0.55 + (peer.y * 0.1 - here.y) * 0.093,
            -3.3 + (peer.z * 0.1 - here.z) * 0.053,
          );
          b.scale.setScalar(0.94);
        } else b.scale.setScalar(0.52);
        b.position.lerp(to, item.tag === peer.tag ? 0.053 : 1);
        item.tag = peer.tag;
        b.rotation.set(
          -1.32,
          -0.32 + Math.sin(age * 0.135 + i) * 0.47,
          0.15 * i,
          "YXZ",
        );
      }
    drones.forEach((o, i) => {
      o.visible = p === "battle" && s.foes[i]?.active;
      if (o.visible) {
        let e = s.foes[i];
        o.position.set(e.x, e.y, e.z);
        o.rotation.set(
          0,
          0.18 * Math.sin(age + i),
          0.47 * Math.sin(age * 2 + i),
        );
      }
    });
    sun.intensity = inside ? 0 : 3.26;
    rim.intensity = inside ? 0 : 1.74;
    ambient.intensity = inside ? 0.28 : launch ? 1.38 : 1.22;
    sun.position.set(6, 5 * mix(0.24, 1, k), mix(-1.16, 3, k));
    sun.color.set(warp ? 0x7ad4ff : launch ? 0xffcb99 : 0xffeed9);
    if (warp) rim.intensity += through * 6;
    camera.near = realCam ? 0.04 : low ? 0.46 : 0.12;
    camera.updateProjectionMatrix();
    if (inside) {
      if (!lab) {
        lab = station();
        scene.add(lab);
      }
      camera.position.copy(s.pos);
      camera.rotation.set(pitch, yaw, 0, "YXZ");
    }
    if (lab) lab.visible = inside;
    if (p === "run" && !course) course = runWorld(scene, traffic.cargo, sprite);
    if (p === "run") {
      ship.visible = false;
      wake.visible = false;
    } else planet.globe.rotation.z = 0;
    course?.(s, camera, planet, sun, gate);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.clear();
    renderer.render(scene, camera);
    if (cam && !inside) {
      if (!indoors.children.length) indoors.add(cabin.g);
      if (Math.abs(age - lastHud) > 0.22) {
        cabin.dash.update(s.alt + " KM", "ALTITUDE", s.speed + " KM/S", s.name);
        cabin.screen.update(
          s.alt + " KM",
          "ALTITUDE",
          s.speed + " KM/S",
          "TELEMETRY",
        );
        lastHud = age;
      }
      offset.copy(camera.position);
      const rot = camera.quaternion.clone();
      camera.position.set(0, 0, 0);
      camera.rotation.set(pitch, yaw, 0, "YXZ");
      renderer.clearDepth();
      renderer.render(indoors, camera);
      camera.position.copy(offset);
      camera.quaternion.copy(rot);
      camera.updateMatrixWorld();
    }
  }
  const project = (x, y, z) => {
    let v = new V(x, y, z).project(camera);
    return [
      ((1 + v.x) * innerWidth) / 2,
      ((1 - v.y) * innerHeight) / 2,
      v.z > 1 || v.z < -1,
    ];
  };
  const picker = new T.Raycaster();
  function pick(x, y) {
    picker.setFromCamera(
      new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
      camera,
    );
    for (const obj of [gate, traffic.train]) {
      if (obj.visible && picker.intersectObject(obj, true).length)
        return obj === gate ? "citadel" : "starlink";
    }
  }
  return {
    pick,
    frame,
    resize,
    loadISS,
    retry() {
      requested = false;
      loadISS();
    },
    failed: () => failed,
    project,
    ready: () => issLoaded,
    clear: () => renderer.clear(),
  };
}
