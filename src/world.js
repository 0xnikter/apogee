import { runWorld } from "./run.js";
import { citadel, fleet, wreckage } from "./fleet.js";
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
  glow,
  box,
  cyl,
  ball,
  ring,
  rod,
  bitmap,
  sign,
  batch,
  white,
  dark,
  alloy,
  led,
  red,
  launchModel,
  capsule,
  satellite,
  enemy,
} from "./models.js";
import { cockpit, station } from "./interiors.js";
export const asset = (name) => window.AP_ASSETS?.[name] || "assets/" + name;
const textures = {},
  loader = new T.TextureLoader();
const texture = (name, srgb = true) => {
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
function sprite(p, col, x, y, z, w, h = w, fog = false) {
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
  let g = group(scene),
    tower = group(g, 3.16, 0, 0),
    light = glow(0xffcc88);
  const asphalt = new T.MeshStandardMaterial({
    map: bitmap(512, 512, (c) => {
      c.fillStyle = "#484a51";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 6000; i++) {
        c.fillStyle = Math.random() < 0.5 ? "#00000023" : "#ffffff16";
        c.fillRect(Math.random() * 512, Math.random() * 512, 1, 1);
      }
      c.strokeStyle = "#30323a";
      for (let i = 0; i < 512; i += 64) c.strokeRect(i, 0, 64, 512);
      c.beginPath();
      c.arc(256, 256, 158, 0, TAU);
      c.strokeStyle = "#d2bc81";
      c.lineWidth = 2;
      c.stroke();
    }),
    roughness: 0.8,
  });
  cyl(g, asphalt, 0, -8.7, 0, 17, 0.92, 14, 48);
  for (let i = 0; i < 18; i++) {
    const p = group(g);
    p.rotation.y = (i * PI) / 9;
    box(p, alloy, 0, -7.4, 2.1, 0.18, 2, 0.19);
    rod(p, alloy, [0, -6.69, 2.1], [0.81, -8.1, 2.1], 0.051);
    for (let j = 0; j < 3; j++)
      rod(
        p,
        j === 0 ? 0xc6a053 : alloy,
        [1.44 + j * 0.12, -8.13, 1.3],
        [1.44 + j * 0.12, -8.13, 9.43],
        0.041,
      );
    if (i % 3 === 0) {
      cyl(p, alloy, 0, -5.56, 13, 0.065, 5.3);
      box(p, light, 0, -2.9, 13, 0.68, 0.38, 0.14);
    }
  }
  for (let r = 0; r < 4; r++) {
    const p = group(g);
    p.rotation.y = (r * PI) / 2;
    box(p, 0x535469, 0, -9.18, 18, 1.05, 0.15, 16);
    for (let i = 0; i < 8; i++)
      box(p, light, 0.55, -9.07, 10 + i * 2, 0.074, 0.09, 0.13);
  }
  for (let i = 0; i < 12; i++) {
    const x = i * 0.62 - 9;
    cyl(g, alloy, x, -7.12, -6, 0.245, 1.46);
    ball(g, white, x, -6.43, -6, 0.25);
  }
  for (let i = 0; i < 8; i++) {
    rod(
      tower,
      dark,
      [-0.6 + i * 0.1, -7, -0.67],
      [-0.6 + i * 0.1, 5.6, -0.67],
      0.071,
    );
    box(tower, alloy, 0, i * 1.5 - 6, -0.85, 1.5, 0.51, 0.16);
  }
  cyl(g, alloy, 0, -7.65, 0, 2.24, 1);
  for (let i = 0; i < 11; i++) {
    let y = -7.55 + i * 1.19;
    box(tower, trim(), 0, y, 0, 2.48, 0.093, 2.22);
    box(tower, light, 0, y + 0.142, 1.02, 1.6, 0.049, 0.03);
    for (let j = 0; j < 4; j++) {
      let p = group(tower);
      p.rotation.y = (j * PI) / 2;
      rod(p, alloy, [-1, y, 1], [1, y + 1.19, 1], 0.047);
      rod(p, alloy, [1, y, 1], [-1, y + 1.19, 1], 0.047);
      rod(p, dark, [1, y, 1], [1, y + 1.19, 1], 0.098);
      rod(p, alloy, [-1, y + 0.27, 1.115], [1, y + 0.27, 1.115], 0.017);
    }
  }
  function trim() {
    return 0x454954;
  }
  for (let j = 0; j < 4; j++) {
    const p = group(g);
    p.rotation.y = (j * PI) / 2;
    for (let i = 0; i < 11; i++) {
      let x = (i - 5) * 0.81;
      rod(p, alloy, [x, -8.1, 5], [x, -8.1, 8.75], 0.087);
      cyl(p, alloy, x, -7.65, 8.75, 0.283, 1.36);
      ball(p, white, x, -6.97, 8.75, 0.287, 0.15, 0.287);
    }
    for (let k = 0; k < 4; k++) {
      let p2 = group(p, k * 2.7 + 9, 0, 49);
      cyl(p2, alloy, 0, -7.41, 0, 1.21, 3.8);
      ball(p2, white, 0, -5.5, 0, 1.22, 0.5, 1.22);
      ring(p2, dark, 0, -6.22, 0, 1.21, 0.037).rotation.x = PI / 2;
    }
  }
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      const x = i * 12,
        z = j * 10;
      cyl(g, alloy, x, 0, z, 0.08, 17, 0.03);
      ball(g, red, x, 8.5, z, 0.127);
      rod(g, alloy, [x, 8.44, z], [-x, 8.44, z], 0.013);
    }
  batch(g);

  for (let i = 0; i < 12; i++)
    sprite(g, 0xffaf5c, 3.4, -7.38 + i * 1.18, 1.28, 1.8);
  return { g };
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
export function engine(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.autoClear = false;
  renderer.localClippingEnabled = true;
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
  for (let i = 0; i < 112; i++)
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
    const r = rockets[id],
      ship = ships[id],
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
    cloudbank.visible = launch && alt < 1.6;
    if (cloudbank.visible)
      vapor.forEach((v, i) => {
        const seed = (i * 783.463) % 1,
          j = (i * 513.772) % 1,
          b = (i * 57.318) % 1,
          plume = i < 42;
        if (plume) {
          const f = (a * 0.41 + seed) % 1;
          v.position.set(
            (i % 2 ? 1 : -1) * (0.3 + (4 + j * 10) * f),
            -7 - alt * 200 + f * (2 + b * 4),
            b * 6 - 3,
          );
          v.material.rotation = b * TAU + age * (j - 0.5) * 0.24;
          v.scale.setScalar(2.61 + f * (9 + j * 6));
          v.material.opacity = 0.95 * (1 - f * f);
          v.material.color.set(f < 0.3 && a > 0 ? 0xffba70 : 0xd3c6b9);
        } else {
          v.position.set(
            (j - 0.5) * 165,
            (i < 83 ? b * 4 - 12 : 100 + b * 23) - alt * 200,
            seed * -108 - 21,
          );
          v.scale.set(10 + b * 37, 2 + seed * 6, 1);
          v.material.opacity = 0.29 * (1 - k);
          v.material.rotation = j * 0.35;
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
      exhaust.jets.visible = a < 19;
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
        const distance =
          (23 - sep * 10 - release * 5) * zoom * (1 + (narrow - 1) * 0.52);
        const theta = yaw + 0.15 + ease(a / 12) * 0.84 - release * 0.53;
        const el = clamp(
          pitch - 0.09 + 0.65 * ease(a / 6.7) - 0.21 * k,
          -1.37,
          1.37,
        );
        focus.y = -0.83 + sep * 0.6;
        camera.position
          .setFromSphericalCoords(distance, PI / 2 - el, theta)
          .add(focus);
        const vibration = (1 - ease(a / 5)) * 0.042;
        camera.position.x += vibration * Math.sin(age * 79);
        camera.position.y += vibration * Math.cos(age * 132);
        camera.lookAt(focus);
      }
    } else {
      exhaust.jets.visible = false;
      const attached = p === "docked",
        dock = p === "dock" || attached;
      ship.visible = !inside && !cam && p !== "editor";
      ship.scale.setScalar(1);
      const isPlanet = !objects[target],
        zig = s.bank;
      ship.position.set(
        dock ? 0 : -1.22 / narrow + zig * 0.36,
        dock ? 0 : -1.16 + s.nose * 0.57,
        -0.32 - s.nose * 0.46 * (dock ? 0 : 1),
      );
      ship.rotation.set(
        -PI / 2 + s.nose * 0.4,
        zig * 0.35 - 0.24 * (dock ? 0 : 1),
        -zig * 0.4,
        "YXZ",
      );
      if (dock) ship.rotation.set(-PI / 2, 0, 0);
      if (realCam) {
        camera.position.set(0, 0, -0.6);
        camera.rotation.set(pitch, yaw + zig * 0.25, -zig * 0.18, "YXZ");
      } else {
        const elevation = clamp(
          pitch + (dock ? 0.18 : near ? (isPlanet ? 0.345 : 0.185) : 0.07),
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
            (attached ? 7.2 : 7.6) * zoom * (1 + (narrow - 1) * 0.35),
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
    wake.visible = ship.visible && (warp || (p === "space" && s.nose > 0.03));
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
        m.position.set(0.66 / narrow, 0.56, -4.63 * Math.pow(narrow, 1.64));
      }
      if (m === chain) {
        m.position.set(0.1, 0.6, -6.8 * narrow);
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
    if (p === "space" && m === iss) {
      s.range = Math.max(0, 24 * narrow + local.z - 1.6) / 0.255;
      s.collision = hullContact(ship);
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
    ambient.intensity = inside ? 0.28 : launch ? 0.9 : 1.22;
    sun.position.set(6, 5 * mix(0.24, 1, k), mix(-0.6, 3, k));
    sun.color.set(warp ? 0x7ad4ff : launch ? 0xffbe83 : 0xffeed9);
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
