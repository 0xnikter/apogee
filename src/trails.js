import * as T from "three";

const saturate = (x) => Math.max(0, Math.min(x, 1));
const { sin, cos, abs, min, max } = Math;
const stride = 256 / 24;

// Caldera's visual sand is a triangle mesh. Its smooth height function can
// differ from the interpolated mesh between vertices. Follow the triangles,
// except where a landing deck has raised one of the sampled corners.
function sandSurface(height) {
  const cache = new Map();
  function corner(i, j) {
    const key = i + 10000000 * j;
    if (!cache.has(key)) cache.set(key, height(i * stride, j * stride));
    return cache.get(key);
  }
  return {
    clear: () => cache.clear(),
    at(x, z) {
      const u = x / stride,
        v = z / stride,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      const h = height(x, z);
      const surface =
        a + b <= 1
          ? corner(i, j) * (1 - a - b) +
            corner(i + 1, j) * a +
            corner(i, j + 1) * b
          : corner(i + 1, j + 1) * (a + b - 1) +
            corner(i, j + 1) * (1 - a) +
            corner(i + 1, j) * (1 - b);
      return abs(h - surface) < 0.21 ? surface : h;
    },
  };
}

// Both footprints share a small conforming mesh. Opacity depends only on
// clearance so a parked bike keeps a contact patch even after dismount.
function contacts(scene, dust, tide, height) {
  const cells = 6,
    count = (cells + 1) ** 2;
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(
    new Float32Array(count * 6),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const uv = new T.BufferAttribute(new Float32Array(count * 2 * 3), 3);
  const fade = new T.BufferAttribute(new Float32Array(count * 2), 1).setUsage(
    T.DynamicDrawUsage,
  );
  const indices = [];
  for (let part = 0; part < 2; part++)
    for (let row = 0; row <= cells; row++)
      for (let col = 0; col <= cells; col++) {
        const k = part * count + row * (cells + 1) + col;
        uv.setXYZ(k, (2 * col) / cells - 1, (2 * row) / cells - 1, part);
        if (row && col)
          indices.push(
            k - cells - 2,
            k - 1,
            k,
            k - cells - 2,
            k,
            k - cells - 1,
          );
      }
  geometry.setIndex(indices);
  geometry.setAttribute("position", position);
  geometry.setAttribute("shape", uv);
  geometry.setAttribute("fade", fade);
  const mat = new T.ShaderMaterial({
    uniforms: { wings: { value: dust ? 0.21 : tide ? 0.37 : 0.69 } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
     attribute vec3 shape;
     attribute float fade;
     varying vec3 local;
     varying float amount;
     void main(){
       amount=fade;
       local=shape;
       gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }`,
    fragmentShader: /* glsl */ `
     uniform float wings;
     varying vec3 local;
     varying float amount;
     void main(){
       vec2 p=local.xy;
       float core=dot(p,p);
       float alpha=exp(-core*3.89);
       if(local.z<.5){
          vec2 body=p*vec2(1.47,1.);
          vec2 wing=vec2(abs(p.x)-.37,p.y+.13);
          float lobes=exp(-6.2*dot(wing,wing));
          alpha=.26*alpha+.74*exp(-3.7*dot(body,body))+wings*lobes;
       }
       alpha*=1.-smoothstep(.72,1.,core);
       gl_FragColor=vec4(.002,.003,.009,alpha*amount);
       #include <colorspace_fragment>
     }`,
  });
  const mesh = new T.Mesh(geometry, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const sand = dust ? sandSurface(height) : null;
  function stamp(p, foot, base, deck) {
    const altitude = max(
      0,
      p.y - base - (foot ? 0 : dust ? 1.08 : tide ? 1.77 : 1.85),
    );
    const weight = saturate(1 - altitude / (foot ? 3.5 : dust ? 14 : 23));
    const opacity =
      ((foot ? 0.54 : dust ? 0.56 : tide ? 0.37 : 0.48) * weight ** 2) /
      (1 + altitude * 0.16);
    const extent = 1 + min(5, altitude) * 0.093;
    const rx = (foot ? 0.76 : dust ? 2.36 : tide ? 4.25 : 5.7) * extent;
    const rz = (foot ? 0.94 : dust ? 4.02 : tide ? 5.4 : 5.87) * extent;
    const s = sin(p.yaw || 0),
      c = cos(p.yaw || 0);
    const start = foot ? count : 0;
    for (let i = start; i < start + count; i++) {
      const across = uv.getX(i) * rx,
        along = uv.getY(i) * rz;
      const x = p.x + c * across + s * along,
        z = p.z + s * across - c * along;
      const h = sand && !deck ? sand.at(x, z) : height(x, z);
      // Don't drape a shadow down the vertical rim of a pad.
      const delta = abs(h - base);
      const edge = saturate(
        (0.54 + 0.34 * Math.hypot(across, along) - delta) * 3,
      );
      position.setXYZ(
        i,
        x,
        (edge ? h : base) + (dust && !deck ? 0.032 : 0.019),
        z,
      );
      fade.setX(i, opacity * edge);
    }
    return opacity > 0.006;
  }
  return {
    update(p, floor, deck) {
      mesh.visible = false;
      if (p.respawn || p.y - floor > 26) return;
      sand?.clear();
      mesh.visible = stamp(p, false, floor, deck);
      if (p.walker) {
        const w = p.walker,
          h = height(w.x, w.z);
        mesh.visible =
          stamp(w, true, h, h === height(w.x + 0.23, w.z + 0.33)) ||
          mesh.visible;
      }
      geometry.setDrawRange(0, indices.length * (p.walker ? 1 : 0.5));
      position.needsUpdate = fade.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mat.dispose();
    },
  };
}

// Birth positions stay in world space. A fixed circular buffer feeds one
// instanced draw, with expansion, drift and fading evaluated on the GPU.
const wakeVertex = /* glsl */ `
 attribute vec4 originTime;
 attribute vec4 velocityLife;
 attribute vec4 detail;
 uniform float clock;
 varying vec2 coord;
 varying vec3 style;
 varying float age;
 void main(){
    float t=clock-originTime.w;
    float life=velocityLife.w;
    if(t<0.||t>=life){
       gl_Position=vec4(0.,0.,2.,1.);
       return;
    }
    age=t/life;
    vec2 quad=position.xy;
    coord=quad;
    style=detail.yzw;
    vec3 world=originTime.xyz;
    vec2 extent=vec2(detail.x);
    #ifdef WATER
       vec2 forward=velocityLife.xz;
       vec2 outward=vec2(-forward.y,forward.x)*detail.z;
       world.xz+=outward*(t*3.1+quad.x*detail.x*(.47+age*1.52));
       world.xz+=forward*quad.y*detail.x*(.84+age*.72);
       gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    #else
       world+=velocityLife.xyz*t;
       #ifdef SAND
          if(detail.z<0.){
             world.y-=4.2*t*t;
             extent.y*=1.6;
          }else{
             world.x+=.92*t*t;
             world.y+=.13*t;
             extent*=vec2(1.28,.73)*(.64+1.15*age);
          }
       #else
          world.x+=.095*sin(detail.y*41.+t*7.)*age;
          world.z+=.105*cos(detail.y*17.+t*4.)*age;
          world.y+=.61*t*t;
          extent*=vec2(1.,1.07)*(.87+age*.24);
       #endif
       vec4 view=viewMatrix*vec4(world,1.);
       view.xy+=quad*extent;
       gl_Position=projectionMatrix*view;
    #endif
 }`;
const wakeFragment = /* glsl */ `
 varying vec2 coord;
 varying vec3 style;
 varying float age;
 #if defined(SAND) || defined(WATER)
 float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.11369,.13787,.10987));
   a+=dot(a,a.yzx+19.19);
   return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
              mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 #endif
 void main(){
    vec2 p=coord;
    float radius=length(p);
    if(radius>1.) discard;
    float fade=smoothstep(.0,.055,age)*(1.-smoothstep(.13,1.,age));
    float strength=style.z*fade;
    vec3 color;
    #ifdef SAND
       if(style.y<0.){
          color=vec3(1.,.53,.22);
          strength*=1.-smoothstep(.1,.98,radius);
       }else{
          vec2 st=p*2.7+style.x*32.+vec2(age*.47,age);
          float billow=noise(st)*.62+noise(st*2.42)*.27+noise(st*6.5)*.11;
          float cloud=1.-smoothstep(.04,.99,radius+.35*(.5-billow));
          strength*=cloud*(.37+billow*.84);
          color=mix(vec3(.359,.138,.059),vec3(.98,.59,.274),clamp(.43+.41*p.y+.21*billow,0.,1.));
       }
    #elif defined(WATER)
       float grain=noise(p*8.+style.x*48.+age);
       float arc=p.x+.32*p.y*p.y+.16*(grain-.5);
       float edge=1.-smoothstep(.003,.102,abs(arc-.49));
       float swell=1.-smoothstep(.0,.061,abs(arc-.77));
       float foam=1.-smoothstep(.0,.36,abs(arc-.32));
       strength*=(1.-smoothstep(.64,1.,radius))*(.8*edge+.46*foam*grain+.42*swell*grain);
       color=mix(vec3(.28,.65,.79),vec3(1.,.93,.89),grain);
    #else
       float rim=smoothstep(.45,.86,radius)*(1.-smoothstep(.84,1.,radius));
       float glint=1.-smoothstep(.0,.49,length(p+vec2(.31,-.42)));
       float glow=1.-smoothstep(.02,.31,length(p-vec2(.32,-.57)));
       strength*=.44*rim+.82*glint+.48*glow+.063*(1.-radius);
       color=mix(vec3(.19,.62,.81),vec3(.83,.99,1.),glint+glow*.52);
    #endif
    gl_FragColor=vec4(color,strength);
    #include <colorspace_fragment>
 }`;

export function trails(scene, planet, groundHeight) {
  const dust = planet === "dust",
    tide = planet === "tide",
    water = planet === "metro";
  const shadow = contacts(scene, dust, tide, groundHeight);
  const total = dust ? 176 : 128;
  const geometry = new T.InstancedBufferGeometry();
  geometry.instanceCount = total;
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  const stream = (name) => {
    const attribute = new T.InstancedBufferAttribute(
      new Float32Array(total * 4),
      4,
    ).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const origin = stream("originTime"),
    motion = stream("velocityLife"),
    detail = stream("detail");
  const clock = { value: 0 };
  const mat = new T.ShaderMaterial({
    defines: dust ? { SAND: 1 } : water ? { WATER: 1 } : {},
    uniforms: { clock },
    vertexShader: wakeVertex,
    fragmentShader: wakeFragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const wake = new T.Mesh(geometry, mat);
  wake.renderOrder = 2;
  wake.frustumCulled = false;
  wake.visible = false;
  scene.add(wake);
  let slot = 0,
    until = 0,
    carry = 0,
    prev;
  const rand = Math.random;
  function emit(x, y, z, vx, vy, vz, lifetime, radius, flag, alpha, when) {
    origin.setXYZW(slot, x, y, z, when);
    motion.setXYZW(slot, vx, vy, vz, lifetime);
    detail.setXYZW(slot, radius, rand(), flag, alpha);
    slot = (slot + 1) % total;
    until = max(until, when + lifetime);
  }
  function update(p, dt = 1 / 60, time) {
    if (!p) return;
    dt = max(0, min(0.1, dt));
    const now = Number.isFinite(time) ? time : clock.value + dt;
    clock.value = now;
    wake.visible = now < until;
    const floor = groundHeight(p.x, p.z);
    const deck =
      dust &&
      floor >= 2 &&
      floor === groundHeight(p.x + 0.41, p.z + 0.22) &&
      floor === groundHeight(p.x - 0.18, p.z + 0.32);
    shadow.update(p, floor, deck);
    const speed = abs(p.speed || 0);
    const altitude = max(0, p.y - floor);
    const strength = dust
      ? deck
        ? 0
        : saturate((6 - altitude) / 4.3)
      : tide
        ? 1
        : abs(floor) < 0.01
          ? saturate((13 - altitude) / 10)
          : 0;
    if (p.respawn || p.landed || strength <= 0 || speed < 0.9) {
      prev = null;
      carry = 0;
      return;
    }
    if (!prev || Math.hypot(prev.x - p.x, prev.y - p.y, prev.z - p.z) > 24)
      prev = { x: p.x, y: p.y, z: p.z };
    const yaw = p.yaw || 0,
      s = sin(yaw),
      c = cos(yaw),
      dir = p.speed < 0 ? -1 : 1;
    const thrust = saturate(speed / (tide ? 34 : 51) + (p.boosting ? 0.12 : 0));
    const rate =
      (tide ? 19 + 56 * thrust : water ? 8 + 25 * thrust : 16 + 35 * thrust) *
      Math.sqrt(strength);
    carry += dt * rate;
    if (carry >= 1) {
      while (carry >= 1) {
        carry--;
        const offset = min(dt, carry / rate),
          u = dt ? offset / dt : 0;
        const x = p.x + (prev.x - p.x) * u,
          y = p.y + (prev.y - p.y) * u,
          z = p.z + (prev.z - p.z) * u;
        const when = now - offset;
        if (tide) {
          // The three submersible hulls carry their propulsors at different spacings.
          const mount = p.ship === 2 ? 1.87 : p.ship === 1 ? 1.31 : 1.61;
          const back = p.ship === 1 ? 2.71 : 2.49;
          const swirl = (rand() - 0.5) * 0.48;
          const r = mount * (slot % 2 ? 1 : -1) + swirl;
          const py =
            y +
            0.11 -
            sin(p.pitch || 0) * back +
            sin(p.bank || 0) * r +
            (rand() - 0.5) * 0.39;
          emit(
            x - s * back + c * r,
            py,
            z + c * back + s * r,
            c * swirl * 2 - s * 2.7,
            0.32 + rand() * 1.08,
            s * swirl * 2 + c * 2.7,
            0.63 + rand() * 0.87,
            0.034 + rand() ** 2 * 0.094,
            1,
            0.58 + rand() * 0.37,
            when,
          );
        } else
          for (const side of [-1, 1]) {
            if (water) {
              const width = (1.04 + thrust * 0.51) * (0.89 + rand() * 0.22);
              emit(
                x + c * side * 1.39,
                0.035,
                z + s * side * 1.39,
                s * dir,
                0,
                -c * dir,
                0.81 + rand() * 0.44,
                width,
                side * dir,
                strength * (0.22 + 0.33 * thrust),
                when,
              );
            } else {
              const lateral = side * (0.81 + 0.22 * rand()),
                cross = side * (1.17 + 2.75 * rand());
              const px = x + c * lateral - s * 0.83 * dir,
                pz = z + s * lateral + c * 0.83 * dir;
              const base = groundHeight(px, pz);
              const back = dir * (1.9 + thrust * 1.8);
              emit(
                px,
                base + 0.29,
                pz,
                c * cross - s * back,
                0.47 + rand() * 1.2,
                s * cross + c * back,
                0.61 + rand() * 0.41,
                0.76 + rand() * 0.59,
                1,
                strength * (0.133 + thrust * 0.185),
                when,
              );
              if (rand() < thrust * 0.59)
                emit(
                  px,
                  base + 0.13,
                  pz,
                  c * cross * 1.4 - s * back,
                  1.3 + rand() * 1.04,
                  s * cross * 1.4 + c * back,
                  0.29 + rand() * 0.16,
                  0.014 + rand() * 0.022,
                  -1,
                  strength * 0.54,
                  when,
                );
            }
          }
      }
      motion.needsUpdate = origin.needsUpdate = detail.needsUpdate = true;
      wake.visible = true;
    }
    prev.x = p.x;
    prev.y = p.y;
    prev.z = p.z;
  }
  function dispose() {
    shadow.dispose();
    wake.removeFromParent();
    geometry.dispose();
    mat.dispose();
  }
  return { update, dispose };
}
