import * as T from "three";
import { texture } from "./world.js";

// The inner game sphere ends at 220. Distant forms orbit beyond the playable
// volume and use world coordinates for parallax, leaving the planet below.
const TAU = Math.PI * 2;
const sun = new T.Vector3(0.77, 0.31, -1).normalize();
function random(seed) {
  let x = seed;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Tileable gas density at six spatial scales plus independent curl and grain.
function cloudField() {
  const size = 256,
    n = size * size;
  const rgb = new Uint8Array(n * 4),
    rand = random(293761);
  for (let channel = 0; channel < 3; channel++) {
    const sums = new Float32Array(n);
    let amp = 1,
      total = 0;
    for (let scale = 4; scale <= 128; scale *= 2) {
      const f = Float32Array.from({ length: scale * scale }, rand);
      const factor = scale / size;
      total += amp;
      for (let j = 0; j < size; j++) {
        const y = j * factor,
          iy = Math.floor(y),
          t = y - iy,
          v = t * t * (3 - 2 * t);
        const top = iy * scale,
          bottom = ((iy + 1) % scale) * scale;
        for (let i = 0; i < size; i++) {
          const x = i * factor,
            ix = Math.floor(x),
            k = (ix + 1) % scale,
            s = x - ix,
            u = s * s * (3 - 2 * s);
          const a = f[top + ix] + (f[top + k] - f[top + ix]) * u;
          const b = f[bottom + ix] + (f[bottom + k] - f[bottom + ix]) * u;
          sums[j * size + i] += (a + (b - a) * v) * amp;
        }
      }
      amp *= channel === 2 ? 0.82 : 0.61;
    }
    for (let i = 0; i < n; i++)
      rgb[4 * i + channel] = Math.min(
        255,
        Math.max(0, 128 + 362 * (sums[i] / total - 0.5)),
      );
  }
  for (let i = 0; i < n; i++) rgb[4 * i + 3] = rand() * 255;
  const map = new T.DataTexture(rgb, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function veil(time, kind) {
  const geo = new T.SphereGeometry(2630, 64, 28, 0, TAU, 0, Math.PI / 2);
  const material = new T.ShaderMaterial({
    uniforms: { clock: time, kind, field: { value: cloudField() } },
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
     varying vec3 ray;
     void main(){
       ray=position-cameraPosition;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: /* glsl */ `
     uniform float clock,kind;
     uniform sampler2D field;
     varying vec3 ray;
     void main(){
       vec3 d=normalize(ray);
       float longitude=atan(d.x,-d.z)*.15915494;
       float h=d.y;
       float t=clock*.003;
       vec2 p=vec2(longitude*5.,h-.12*d.x);
       vec4 drift=texture2D(field,p*.6+vec2(t*.06,.15));
       vec4 vapor=texture2D(field,p*2.+drift.rg*.18);
       vec4 fine=texture2D(field,p*6.+vapor.rg*.24);
       vec3 color;
       float opacity;
       if(kind<.5){
          // A tilted stellar nursery with dust lanes silhouetted in its core.
          float mid=.315+.142*d.x+.063*d.z+.125*(drift.r-.5);
          float offset=h-mid+(vapor.g-.5)*.081;
          float width=.11+.098*drift.g;
          float spine=exp(-abs(offset)*15.);
          float cloud=exp(-pow(abs(offset/width),2.));
          float wisps=drift.g*.48+vapor.r*.38+fine.b*.19;
          float ridge=1.-smoothstep(.0,.36,abs(vapor.b+fine.r*.23-.68));
          float filaments=smoothstep(.42,.88,wisps+ridge*.10);
          float lane=exp(-abs(offset+.075*drift.b-.054)*44.);
          color=mix(vec3(.008,.015,.065),vec3(.204,.113,.356),drift.b);
          color+=vec3(.138,.097,.22)*ridge+vec3(.275,.303,.374)*spine*filaments;
          color=mix(color,vec3(.013,.009,.041),lane*.72);
          opacity=cloud*(.07+.55*filaments*wisps+.16*ridge);
       }else if(kind<1.5){
          // A tenuous, wind-sheared band of red dust in high orbit.
          float mid=.168+.084*d.x-.056*d.z;
          float offset=h-mid;
          vec2 uv=vec2(longitude*4.+t*.37,offset*2.7+.13*drift.g);
          vec3 plume=texture2D(field,uv+vec2(0.,vapor.r*.22)).rgb;
          float lane=exp(-abs(offset+(plume.r-.5)*.087)*33.);
          float sand=exp(-abs(offset)*10.)*smoothstep(.18,.92,plume.r+vapor.g*.29);
          float gold=pow(max(0.,dot(d,normalize(vec3(.77,.31,-1.)))),5.);
          color=mix(vec3(.29,.046,.026),vec3(.78,.28,.044),plume.g+gold*.19);
          color+=vec3(.34,.17,.08)*(lane+gold)*.47;
          opacity=sand*(.4+fine.b*.34)+lane*plume.b*.31;
       }else{
          // Folded auroral curtains. Bright filaments begin at a moving rim
          // and fade upward at independent heights.
          float u=longitude*6.-t*.52;
          float ridge=.164+.052*sin(6.283185*(longitude*3.-t))+
              .056*d.z+.071*(drift.r-.5);
          float a=h-ridge;
          vec2 fieldUV=vec2(u+a*.34+.076*sin(a*12.+u*12.566+clock*.18),.21+t*.12);
          vec4 stream=texture2D(field,fieldUV);
          float line=exp(-abs(a+.037*(stream.r-.5))*73.);
          float rays=texture2D(field,vec2(fieldUV.x*5.,.66+t*.5)).b;
          float veil=smoothstep(-.027,.023,a)*exp(-max(0.,a)*(4.5+4.*vapor.g+4.*stream.b));
          float power=smoothstep(.34,.84,stream.r*.64+rays*.56);
          color=mix(vec3(.013,.39,.87),vec3(.56,.035,.998),smoothstep(.02,.24,a+stream.g*.07));
          color+=vec3(.42,.19,.61)*line;
          opacity=(.092+power*.77)*veil+.46*line*stream.r+.087*exp(-abs(a)*8.);
       }
       float mask=smoothstep(.01,.067,d.y)*smoothstep(.003,.052,normalize(ray+cameraPosition).y);
       gl_FragColor=vec4(color,clamp(opacity,0.,.77)*mask);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9200;
  return mesh;
}

function globe(earth, time) {
  const uniforms = {
    day: { value: texture(earth ? "earth_daymap" : "moon") },
    clouds: { value: texture("earth_clouds", false) },
    night: { value: texture("earth_nightmap") },
    sun: { value: sun },
    clock: time,
    earth: { value: earth ? 1 : 0 },
  };
  const geometry = new T.SphereGeometry(1, 72, 48);
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 world,n;
      varying vec2 coord;
      void main(){
         coord=uv;
         world=(modelMatrix*vec4(position,1.)).xyz;
         n=mat3(modelMatrix)*normal;
         gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D day,night,clouds;
      uniform float earth,clock;
      uniform vec3 sun;
      varying vec3 world,n;
      varying vec2 coord;
      void main(){
         vec3 eye=normalize(cameraPosition-world);
         vec3 N=normalize(n);
         vec3 albedo=texture2D(day,coord).rgb;
         float mu=max(0.,dot(N,eye));
         float incidence=dot(N,sun);
         float light=smoothstep(-.15,.28,incidence);
         vec3 col;
         if(earth>.5){
           vec2 drift=coord+vec2(clock*.00032,.0);
           float vapor=texture2D(clouds,drift).r;
           float penumbra=texture2D(clouds,drift+vec2(.0021,.0013)).r;
           float water=smoothstep(.0,.065,albedo.b-albedo.r);
           albedo=mix(albedo*1.52,vec3(.008,.047,.14)+albedo*.18,water);
           albedo*=1.-penumbra*.52;
           vec3 cities=texture2D(night,coord).rgb;
           float spec=pow(max(0.,dot(N,normalize(eye+sun))),70.);
           vec3 cloud=vec3(.873,.952,1.)*(.54+.77*vapor);
           albedo=mix(albedo,cloud,smoothstep(.055,.75,vapor));
           vec3 noon=(albedo+vec3(.78,.85,1.)*water*spec*(1.-vapor))*max(.14,incidence+.13);
           vec3 dusk=vec3(.003,.007,.023)+albedo*.026+cities*vec3(2.6,1.87,1.2);
           col=mix(dusk,noon*1.27,light);
           float sunset=exp(-abs(incidence+.03)*14.);
           col+=vec3(.32,.08,.028)*sunset*vapor;
           col+=vec3(.12,.42,1.)*pow(1.-mu,3.)*(.11+.78*light);
           col+=vec3(.68,.81,1.)*pow(1.-mu,11.)*light;
         }else{
           float rock=albedo.r;
           vec2 texel=vec2(.0007,.0014);
           float high=texture2D(day,coord-texel).r;
           float low=texture2D(day,coord+texel).r;
           float relief=clamp((high-low)*5.,-.46,.46);
           float key=max(.0,incidence+.028+relief*.37);
           col=vec3(.003,.005,.014)+albedo*vec3(.046,.092,.211);
           col+=vec3(1.,.945,.84)*max(.0,rock+relief*.2)*key*1.74;
           col+=vec3(.12,.21,.46)*pow(1.-mu,5.)*(.18+.82*light);
         }
         gl_FragColor=vec4(col,1.);
         #include <tonemapping_fragment>
         #include <colorspace_fragment>
      }`,
  });
  const root = new T.Group();
  const disk = new T.Mesh(geometry, material);
  root.add(disk);
  if (earth) {
    const limb = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: /* glsl */ `
       varying vec3 N,view;
       void main(){
          N=mat3(modelMatrix)*normal;
          vec4 world=modelMatrix*vec4(position,1.);
          view=cameraPosition-world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
       }`,
        fragmentShader: /* glsl */ `
       varying vec3 N,view;
       uniform vec3 sun;
       void main(){
          vec3 normal=normalize(N);
          float mu=abs(dot(normal,normalize(view)));
          float key=clamp(dot(normal,sun)+.59,.05,1.);
          float a=pow(clamp(mu/.375,0.,1.),6.);
          gl_FragColor=vec4(.19,.42,.99,a*key*.52);
          #include <colorspace_fragment>
       }`,
      }),
    );
    limb.scale.setScalar(1.075);
    limb.renderOrder = -9150;
    root.add(limb);
  }
  return root;
}

function convoy() {
  const unit = new T.BoxGeometry();
  const points = [],
    hues = [],
    light = [],
    index = [];
  function plate(x, y, z, w, h, d, color, emission) {
    const offset = points.length / 3,
      vertex = unit.attributes.position;
    const shade = new T.Color(color);
    for (let i = 0; i < vertex.count; i++) {
      points.push(
        x + vertex.getX(i) * w,
        y + vertex.getY(i) * h,
        z + vertex.getZ(i) * d,
      );
      hues.push(shade.r, shade.g, shade.b);
      light.push(emission);
    }
    for (const i of unit.index.array) index.push(i + offset);
  }
  // A single deployable solar sail, antenna rail, and low-profile bus.
  plate(0, 0, 0, 12, 4.2, 2.4, 0xc0c6d3, 0.14);
  plate(-4, 0, 1.37, 3, 2.72, 0.34, 0xcc8c41, 0.2);
  plate(0, -2.36, 0, 9, 0.48, 1.39, 0x535e6c, 0.05);
  plate(0, 2.74, 0, 2.65, 1.3, 1.54, 0x9499a2, 0.35);
  plate(0, 11.44, 0, 8.48, 16.3, 0.4, 0x7094b7, 0.2);
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 4; j++)
      plate(i * 2.7, 5.48 + j * 3.97, 0.25, 2.46, 3.55, 0.18, 0x153871, 0.21);
  plate(4.66, 0.08, 1.37, 1.76, 1.57, 0.51, 0xffdbc3, 2.13);
  unit.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("alloy", new T.Float32BufferAttribute(hues, 3));
  geo.setAttribute("emission", new T.Float32BufferAttribute(light, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const material = new T.ShaderMaterial({
    uniforms: { sun: { value: sun } },
    vertexShader: /* glsl */ `
     attribute vec3 alloy;
     attribute float emission;
     varying vec3 pigment;
     uniform vec3 sun;
     void main(){
       vec3 n=normalize(mat3(instanceMatrix)*normal);
       float key=max(0.,dot(n,sun));
       vec3 form=(instanceMatrix*vec4(position,1.)).xyz;
       vec3 eye=normalize(cameraPosition-form);
       float glint=pow(max(0.,dot(n,normalize(sun+eye))),22.);
       pigment=alloy*(emission+vec3(.39,.48,.77)+key*.94)+glint*.44;
       gl_Position=projectionMatrix*viewMatrix*vec4(form,1.);
     }`,
    fragmentShader: /* glsl */ `
     varying vec3 pigment;
     void main(){
       gl_FragColor=vec4(pigment,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  });
  const count = 15,
    group = new T.InstancedMesh(geo, material, count * 3);
  group.frustumCulled = false;
  group.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const frame = new T.Object3D();
  return {
    group,
    update(t) {
      for (let i = 0; i < group.count; i++) {
        const n = i % count,
          train = Math.floor(i / count);
        const a = (n - 7) * 0.054 + (train * TAU) / 3 + 0.26 + t * 0.053;
        const r = 785 + train * 51;
        frame.position.set(
          Math.sin(a) * r,
          189 + 81 * Math.sin(a + 0.1) + 16 * train,
          -Math.cos(a) * r,
        );
        frame.rotation.set(
          0.21 + Math.sin(a * 2) * 0.12,
          -a - 0.39,
          -0.63 + 0.04 * Math.sin(n * 0.27 + t * 0.4),
          "YXZ",
        );
        frame.updateMatrix();
        group.setMatrixAt(i, frame.matrix);
      }
      group.instanceMatrix.needsUpdate = true;
    },
  };
}

function rockGeometry(detail, seed) {
  const geo = new T.IcosahedronGeometry(1, detail),
    v = geo.attributes.position;
  const rand = random(seed);
  const craters = Array.from({ length: 17 }, () => {
    const height = rand() * 2 - 1,
      angle = rand() * TAU,
      r = Math.sqrt(1 - height * height);
    return [
      r * Math.sin(angle),
      height,
      r * Math.cos(angle),
      0.05 + 0.31 * rand() ** 2,
    ];
  });
  craters.push([0.32, 0.08, 0.944, 0.35]);
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    let h =
      1 +
      0.088 * Math.sin(5 * x + seed) * Math.cos(6 * y + z) +
      0.046 * Math.sin(9 * z + x * 11) +
      0.04 * Math.sin(13 * y - 11 * z);
    for (const [a, b, c, r] of craters) {
      const d = Math.hypot(x - a, y - b, z - c) / r;
      h +=
        r *
        (0.12 * Math.exp(-((d - 1) ** 2) * 37) - 0.32 * Math.max(0, 1 - d * d));
    }
    v.setXYZ(i, x * h * 1.14, y * h * 0.8, z * h);
  }
  geo.computeVertexNormals();
  return geo;
}

// Compose the skyline closer to the center on narrow displays.
function framing(camera) {
  return Math.max(0.54, Math.min(1, camera.aspect));
}
function debris() {
  const group = new T.Group();
  const mat = new T.ShaderMaterial({
    uniforms: { sun: { value: sun }, map: { value: texture("moon") } },
    vertexShader: /* glsl */ `
     varying vec3 axis;
     varying vec2 coord;
     void main(){
       vec4 p=vec4(position,1.);
       axis=normal;
       #ifdef USE_INSTANCING
         p=instanceMatrix*p;
         axis=mat3(instanceMatrix)*axis;
       #endif
       coord=uv;
       axis=mat3(modelMatrix)*axis;
       gl_Position=projectionMatrix*modelViewMatrix*p;
     }`,
    fragmentShader: /* glsl */ `
      varying vec3 axis;
      varying vec2 coord;
      uniform vec3 sun;
      uniform sampler2D map;
      void main(){
        float key=max(0.,dot(normalize(axis),sun));
        float lunar=texture2D(map,coord).r;
        vec3 col=(vec3(.043,.029,.026)+vec3(1.,.61,.39)*key)*(.09+lunar*1.4);
        col+=vec3(.004,.003,.009);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const phobos = new T.Mesh(rockGeometry(18, 23), mat),
    deimos = new T.Mesh(rockGeometry(10, 78), mat);
  phobos.scale.setScalar(149);
  deimos.scale.setScalar(77);
  const belt = new T.InstancedMesh(rockGeometry(1, 76), mat, 372);
  const frame = new T.Object3D(),
    rand = random(7468);
  for (let i = 0; i < belt.count; i++) {
    const a = rand() * TAU,
      r = 744 + rand() * 486;
    const h =
      r * (0.201 + 0.075 * Math.sin(a) + 0.045 * Math.cos(2 * a)) +
      (rand() - 0.5) * 122;
    const s = 1.5 + rand() ** 3 * 16;
    frame.position.set(r * Math.sin(a), Math.max(58, h), -r * Math.cos(a));
    frame.scale.set(s * 0.76, s * (0.76 + rand()), s);
    frame.rotation.set(6 * rand(), 6 * rand(), 6 * rand());
    frame.updateMatrix();
    belt.setMatrixAt(i, frame.matrix);
  }
  group.add(phobos, deimos, belt);
  return {
    group,
    update(t, camera) {
      phobos.position.set(
        (-697 + 125 * Math.sin(t * 0.027)) * framing(camera),
        486,
        -1477 + 70 * Math.cos(t * 0.039),
      );
      phobos.rotation.set(0.21, -0.03 + t * 0.018, 0.45);
      deimos.position.set(
        550 * framing(camera),
        582 + 73 * Math.cos(t * 0.03),
        -1864 + 150 * Math.sin(t * 0.033),
      );
      deimos.rotation.set(0.61, t * 0.02, -0.35);
      belt.rotation.y = -0.018 * t;
    },
  };
}

function orbit(time) {
  const group = new T.Group();
  const moon = globe(false, time),
    train = convoy();
  moon.scale.setScalar(191);
  group.add(moon, train.group);
  return {
    group,
    update(t, camera) {
      const arc = Math.sin(t * 0.024);
      moon.position.set(
        (-624 + 169 * arc) * framing(camera),
        495 - 67 * arc,
        -1810 + 344 * arc,
      );
      moon.rotation.set(0.27, -0.28 + t * 0.0015, -0.32);
      train.update(t);
    },
  };
}
function eclipse(time) {
  const group = globe(true, time);
  group.scale.setScalar(471);
  return {
    group,
    update(t, camera) {
      group.position.set(
        (-516 + 117 * Math.cos(t * 0.016)) * framing(camera),
        676,
        -1804 + 109 * Math.sin(t * 0.015),
      );
      group.rotation.set(0.39, 2.15 + t * 0.0035, -0.24);
    },
  };
}

export function createDeepSky(scene) {
  const root = new T.Group(),
    clock = { value: 0 },
    kind = { value: 0 };
  root.visible = false;
  scene.add(root);
  const sectors = {};
  let gas, active;
  function update(sector, camera, time) {
    if (!["orbit", "mars", "eclipse"].includes(sector)) {
      root.visible = false;
      return;
    }
    root.visible = true;
    if (!gas) {
      gas = veil(clock, kind);
      root.add(gas);
    }
    if (!sectors[sector]) {
      const set =
        sector === "orbit"
          ? orbit(clock)
          : sector === "mars"
            ? debris()
            : eclipse(clock);
      sectors[sector] = set;
      root.add(set.group);
    }
    if (active !== sectors[sector]) {
      if (active) active.group.visible = false;
      active = sectors[sector];
      active.group.visible = true;
      kind.value = sector === "orbit" ? 0 : sector === "mars" ? 1 : 2;
    }
    clock.value = time;
    active.update(time, camera);
  }
  function dispose() {
    root.removeFromParent();
    gas?.material.uniforms.field.value.dispose();
    const resources = new Set();
    root.traverse((obj) => {
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) resources.add(obj.material);
      if (obj.isInstancedMesh) resources.add(obj);
    });
    resources.forEach((item) => item.dispose());
  }
  return { update, dispose };
}
