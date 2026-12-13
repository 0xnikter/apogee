import { createDeepSky } from "./deepsky.js";
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { texture, sprite } from "./world.js";
import { dress, makeFighter, animateFighter } from "./hangar.js";
import { citadel } from "./bastion.js";
const V = T.Vector3;
let env;
export function studioLight(scene, intensity = 0.72) {
  if (!env) {
    env = new HDRLoader().load("assets/hangar.hdr", (hdr) => {
      hdr.mapping = T.EquirectangularReflectionMapping;
      hdr.needsUpdate = true;
    });
    env.mapping = T.EquirectangularReflectionMapping;
  }
  scene.environment = env;
  scene.environmentIntensity = intensity;
}
function makeBackdrop() {
  const mesh = new T.Mesh(
    new T.SphereGeometry(2900, 40, 28),
    new T.ShaderMaterial({
      uniforms: {
        day: { value: texture("earth_daymap") },
        clouds: { value: texture("earth_clouds", false) },
        night: { value: texture("earth_nightmap") },
        milky: { value: texture("stars_milky_way") },
        axis: { value: new V() },
        sun: { value: new V() },
        angle: { value: 0 },
        kind: { value: 0 },
      },
      vertexShader: `varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;
  uniform vec3 axis,sun;
  uniform sampler2D day,clouds,night,milky;
  uniform float angle,kind;
  vec2 uvFor(vec3 n){return vec2(atan(n.z,n.x)*.15915494+.5,asin(clamp(n.y,-1.,1.))*.31830989+.5);}
  float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  void main(){
   vec3 d=normalize(ray);
   vec2 space=uvFor(normalize(vec3(d.x,d.y*.89-d.x*.455,d.z)));
   vec3 star=texture2D(milky,space).rgb;
   vec2 st=space*vec2(1800.,900.);
   float glint=hash(floor(st));
   vec3 sky=vec3(.001,.002,.005)+star*vec3(.56,.71,1.)+.58*pow(glint,130.)*exp(-34.*dot(fract(st)-.5,fract(st)-.5));
   bool red=kind>.5&&kind<1.5;
   vec3 air=red?vec3(1.,.26,.08):kind>1.5?vec3(.64,.36,1.):vec3(.12,.43,1.);
   vec3 sunlight=kind>1.5?vec3(.55,.65,1.):vec3(1.,.62,.29);
   float b=dot(d,axis),h=1.-dot(axis,axis)+b*b;
   float sf=distance(d,sun);
   float alt=b<0.?1.:sqrt(max(0.,1.-h))-1.;
   float glow=exp(-abs(alt)*165.);
   float lit=exp(-sf*4.8);
   vec3 col=sky;
   col+=air*(glow*.52+exp(-abs(alt)*39.)*.065)*(.28+lit);
   if(h>0.&&b>0.){
    vec3 n=normalize(d*(b-sqrt(h))-axis);
    float mu=clamp(dot(n,-d),0.,1.);
    float light=dot(n,sun)+.36;
    float daylit=smoothstep(-.19,.44,light);
    vec3 q=vec3(n.x,n.y*.72+n.z*.694,-n.y*.694+n.z*.72);
    vec2 uv=uvFor(q)+vec2(angle,0.);
    vec3 a=texture2D(day,uv).rgb;
    float c=texture2D(clouds,uv).r;
    float fine=texture2D(clouds,uv*4.26).r;
    float sh=texture2D(clouds,uv+vec2(.0006,.0003)).r;
    vec3 surf=a;
    if(kind<.5){
     float sea=smoothstep(-.005,.074,a.b-a.r);
     surf=mix(a*1.14,vec3(.003,.031,.087)+a*.16,sea);
     surf*=1.-.56*sh;
     surf=mix(surf,vec3(.98,.96,1.)*(.54+.53*c+.28*fine),smoothstep(.055,.91,c*.96+c*fine*.36));
     surf+=sea*pow(max(0.,dot(reflect(d,n),sun)),95.)*sunlight*.52;
    }
    vec3 cities=kind<.5?texture2D(night,uv).rgb*vec3(2.4,1.55,1.13):vec3(0.);
    vec3 surface=surf*(max(.0,light)+.14)*1.32*mix(vec3(1.,.48,.29),vec3(1.),smoothstep(-.08,.3,light));
    vec3 dusk=vec3(.001,.002,.006)+surf*.018+cities*.68;
    col=mix(dusk,surface,daylit);
    col=mix(col,air*(.11+daylit*.37+lit*.96),pow(1.-mu,3.8)*.89);
    col+=air*glow*(.21+daylit*.56+lit*1.2);
   }
   float source=exp(-sf*8.)*.36+exp(-sf*28.)*1.75+exp(-sf*120.)*7.;
   float flare=exp(-abs(d.y-sun.y)*1030.)*exp(-sf*8.);
   col+=sunlight*source+vec3(1.,.82,.54)*(2.*flare+exp(-sf*370.)*26.);
   col+=air*.009*exp(-sf*2.);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
    }),
  );
  mesh.renderOrder = -10000;
  mesh.frustumCulled = false;
  return mesh;
}

export function starSystem() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.08, 6000);
  const background = makeBackdrop(),
    u = background.material.uniforms;
  const sun = new T.DirectionalLight(0xffedcf, 2.95),
    rim = new T.DirectionalLight(0x87ceff, 2.45),
    fill = new T.HemisphereLight(0xd0e6ff, 0x537db9, 0.81);
  scene.add(background, sun, rim, fill);
  studioLight(scene);
  let base, sector;
  const sky = createDeepSky(scene);
  function setMap(v) {
    if (v !== sector) {
      sector = v;
      u.kind.value = v === "mars" ? 1 : v === "eclipse" ? 2 : 0;
      u.day.value = texture(
        v === "mars" ? "mars" : v === "eclipse" ? "moon" : "earth_daymap",
      );
    }
  }
  function update(time, lobby, sector) {
    setMap(sector);
    sky.update(lobby ? null : sector, camera, time);
    const aspect = innerWidth / innerHeight,
      portrait = aspect < 0.97;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    background.position.copy(camera.position);
    u.angle.value = 0.32 + time * 0.00095;
    const limb = portrait ? 0.125 : -0.045;
    u.axis.value.set(
      0.235,
      -1.0 + (lobby ? limb : -0.1),
      lobby ? -1.35 : -0.72,
    );
    u.sun.value
      .set(
        lobby ? (portrait ? 0.209 : 0.506) : 0.77,
        lobby ? (portrait ? 0.14 : 0.151) : 0.31,
        -1,
      )
      .normalize();
    sun.position.set(6, 5, -4);
    rim.position.set(-5, 3, 5);
    if (lobby) {
      sun.position.set(-5, 6, 3);
      rim.position.set(6, 3, -4);
      rim.color.set(0xffcc88);
      rim.intensity = 5;
    } else {
      rim.color.set(0x87ceff);
      rim.intensity = 2.45;
    }
    if (!lobby && !base) {
      base = citadel(sprite);
      base.scale.setScalar(3.88);
      scene.add(base);
    }
    if (base) {
      base.visible = !lobby;
      base.rotation.set(0.13, time * 0.015, 0.16);
      for (const c of base.children)
        if (c.userData.spin) c.rotation.y = time * c.userData.spin;
    }
  }
  return { scene, camera, update };
}

export function showroom(system) {
  const { scene, camera } = system,
    turntable = new T.Group();
  scene.add(turntable);
  let district,
    harbor,
    loading,
    active = false;
  const showcase = new T.Group();
  function loadPort() {
    if (loading || harbor) return;
    loading = import("./surfaces/metro.js")
      .then(({ buildSurface }) => {
        if (!active) return;
        district = new T.Scene();
        studioLight(district, 0.64);
        harbor = buildSurface(district, 7235, { arena: true });
        const key = new T.DirectionalLight(0xffeed9, 2.4);
        key.position.set(-4, 7, 5);
        district.add(key, showcase);
      })
      .catch((e) => console.warn("Meridian preview unavailable", e.message))
      .finally(() => (loading = null));
  }
  function release() {
    active = false;
    if (!district) return;
    scene.add(turntable);
    showcase.removeFromParent();
    harbor?.dispose();
    district = harbor = null;
  }
  let ship,
    key,
    begin = 0,
    spin = 0,
    tilt = 0,
    hold;
  function drag(e) {
    if (e.type === "pointerdown")
      hold = { x: e.clientX, y: e.clientY, spin, tilt };
    else if (e.type === "pointermove" && hold) {
      spin = hold.spin + (e.clientX - hold.x) * 0.009;
      tilt = T.MathUtils.clamp(
        hold.tilt + (e.clientY - hold.y) * 0.007,
        -1.24,
        1.7,
      );
    } else if (e.type !== "pointermove") hold = null;
  }
  function frame(gear, time, sector) {
    if (key !== gear.ship + gear.color + "/" + (gear.skin ?? 0)) {
      if (ship) {
        turntable.remove(ship);
        ship.getObjectByName("Exhaust")?.material.dispose();
      }
      ship = makeFighter(gear.ship, gear.color);
      if (gear.skin) dress(ship, gear.skin, gear.color);
      turntable.add(ship);
      key = gear.ship + gear.color + "/" + (gear.skin ?? 0);
      begin = time;
      spin = tilt = 0;
    }
    turntable.visible = true;
    const intro = Math.max(0, 1 - (time - begin) / 0.74) ** 3;
    const aspect = innerWidth / innerHeight,
      portrait = aspect < 0.97;
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    camera.fov = 42;
    active = sector === "metro";
    if (active) loadPort();
    else if (district) release();
    if (harbor) {
      if (turntable.parent !== showcase) showcase.add(turntable);
      camera.position.set(
        -7 + 3 * Math.sin(time * 0.084),
        portrait ? 39 : 28,
        139 + 9 * Math.sin(time * 0.099),
      );
      camera.rotation.set(
        portrait ? -0.095 : -0.087,
        portrait ? 0.022 : 0.116,
        0,
        "YXZ",
      );
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      showcase.position.copy(camera.position);
      showcase.quaternion.copy(camera.quaternion);
      harbor.update(camera.position, time);
    } else system.update(time, true, sector);
    const height = 2 * Math.tan((camera.fov * Math.PI) / 360) * 11;
    const width = height * aspect;
    turntable.position.set(
      portrait ? -0.03 * width : width * 0.133,
      (portrait ? 0.19 : 0.036) * height + Math.sin(time * 0.85) * 0.065,
      -11 - intro * 2,
    );
    turntable.scale.setScalar(
      Math.min(portrait ? 1.29 : 1.4, width * (portrait ? 0.094 : 0.059)),
    );
    turntable.rotation.set(
      0.475 + 0.037 * Math.sin(time * 0.47) + tilt,
      2.2 + 0.12 * Math.sin(time * 0.29) + intro * 0.55 + spin,
      0.093 + Math.cos(time * 0.41) * 0.05,
      "ZXY",
    );
    animateFighter(ship, time, 0.29);
    return district ?? scene;
  }
  return {
    frame,
    drag,
    reset() {
      spin = tilt = 0;
    },
    hide() {
      release();
      turntable.visible = false;
      hold = null;
    },
  };
}
