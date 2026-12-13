import * as T from "three";
// Each georeferenced orthophoto uses the launch pad as its origin.
// First two numbers are texture UVs, the third is scene width in km.
const bases = [
  [
    -80.5772,
    28.5619,
    [0.546049, 0.53884, 4.29662],
    [0.552631, 0.45798, 34.373],
    [0.467105, 0.472163, 206.2379],
  ],
  [
    -80.6208,
    28.6272,
    [0.553907, 0.481197, 4.29395],
    [0.553613, 0.544525, 34.3516],
    [0.446436, 0.507421, 206.1098],
  ],
  [63.342, 45.996, [0.5, 0.5, 8], [0.5, 0.5, 42]],
  [
    -120.6107,
    34.6321,
    [0.5, 0.5, 8],
    [0.5, 0.5, 30],
    [0.48826, 0.52019, 193.21],
  ],
  [128.334, 51.884, [0.5, 0.5, 8], [0.5, 0.5, 42]],
];
export function horizon(texture, unload) {
  const u = {};
  const add = (name, value) => (u[name] = { value });
  add("earthMap", texture("earth_daymap"));
  add("vapor", texture("earth_clouds", false));
  add("cities", texture("earth_nightmap"));
  add("dawn", texture("dawn"));
  add("stars", texture("stars_milky_way"));
  add("altitude", 0);
  add("nearEarth", 1);
  add("origin", new T.Vector2());
  add("site", new T.Vector2());
  add("jump", 0);
  add("time", 0);
  add("jumpPhase", 0);
  for (let i = 0; i < 4; i++) {
    add("orth" + i, null);
    add("bounds" + i, new T.Vector3());
  }
  const noise = new T.DataTexture(
    Uint8Array.from({ length: 65536 }, () => Math.random() * 256),
    256,
    256,
    T.RedFormat,
  );
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.magFilter = T.LinearFilter;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  add("randomTex", noise);
  let base = -1,
    data = [];
  function update(s, launch, near) {
    if (base !== s.base) {
      base = s.base;
      const [x, y, a, b, c] = bases[base];
      u.site.value.set((x * Math.PI) / 180, (y * Math.PI) / 180);
      const far = base === 1 ? [0.49764, 0.50404, 1800] : [0.5, 0.5, 1800];
      const next = [16, 13, c ? 10 : "far", "far"].map(
        (l) =>
          "pad-" +
          (base === 1 && (l === 10 || l === "far") ? 0 : base) +
          "-" +
          l,
      );
      data.forEach((n) => {
        if (!next.includes(n)) unload(n);
      });
      data = next;
      [a, b, c || far, far].forEach((bounds, i) => {
        u["bounds" + i].value.fromArray(bounds);
        u["orth" + i].value = texture(data[i]);
      });
    }
    const pad = launch && s.phase !== "ascent";
    u.origin.value.set(
      pad ? u.site.value.x : s.lon,
      pad ? u.site.value.y : s.lat,
    );
    u.altitude.value = launch
      ? pad
        ? 0
        : s.height || 0
      : 408 * (1 + s.lift * 0.46);
    u.nearEarth.value = near || launch ? 1 : 0;
    u.time.value = s.age;
    const f = s.phase === "warp" ? Math.min(s.t / s.travelTime, 1) : 0;
    u.jumpPhase.value = f;
    u.jump.value = Math.min(1, f * 4.5, (1 - f) * 4.5);
  }
  return { uniforms: u, update };
}
export const skyShader = `
varying vec3 v;varying vec2 coord;
uniform sampler2D dawn,stars,earthMap,vapor,cities,randomTex,orth0,orth1,orth2,orth3;
uniform vec3 bounds0,bounds1,bounds2,bounds3;
uniform vec2 origin,site;
uniform float time,altitude,nearEarth,jump,jumpPhase;
const float R=6371.;
const float PI=3.14159265;
float noiseAt(vec2 uv){return texture2D(randomTex,uv/256.).r;}
float fbm(vec2 p){
 mat2 m=mat2(1.63,-1.23,1.23,1.63);
 float f=.52*noiseAt(p);p=m*p;f+=.26*noiseAt(p);p=m*p;f+=.13*noiseAt(p);p=m*p;f+=.066*noiseAt(p);p=m*p;return f+.033*noiseAt(p);
}
vec3 patchColor(sampler2D img, vec3 bounds, vec2 km, vec3 under){
 vec2 uv=km/bounds.z+bounds.xy;
 float a=length(km)/bounds.z;
 float fade=1.-smoothstep(.24,.43,a);
 vec4 data=texture2D(img,clamp(uv,vec2(.001),vec2(.999)));
 vec4 neighborhood=textureLod(img,uv,7.);
 fade*=smoothstep(.6,.98,neighborhood.a)*smoothstep(.005,.05,dot(neighborhood.rgb,vec3(1.)));
 if(bounds.z<43. && bounds.z>38. && site.x<1.2)fade*=1.-smoothstep(.02,.13,uv.y-.5);
 fade*=data.a*smoothstep(.0001,.004,dot(data.rgb,vec3(1.)));
 return mix(under,data.rgb,fade);
}
vec3 sky(vec3 r){
 vec3 space=texture2D(stars,coord).rgb*vec3(.76,.88,1.25)+vec3(.0003,.0008,.0032);
 float h=max(.004,.046+altitude+cameraPosition.y*.005);
 float high=smoothstep(7.,64.,h);
 vec3 light=normalize(mix(vec3(.083,.039,-.996),vec3(.81,.125,-.61),nearEarth<.5?1.:high));
 float sun=max(0.,dot(r,light));
 space+=vec3(.98,.85,.67)*(pow(sun,60.)*.09+pow(sun,760.)*.6+10.*pow(sun,4800.));
 if(nearEarth<.5)return space;
 float rh=R+h, c=h*(2.*R+h),b=-rh*r.y,disc=b*b-c;
 float edge=r.y+sqrt(c)/rh;
 float daylight=smoothstep(.28,6.941,h);
 vec3 solar=vec3(1.,.616,.281);
 vec3 rim=mix(vec3(.91,.42,.18),vec3(.063,.356,.99),daylight);
 float horizon=exp(-abs(edge)*(15.+high*74.));
 vec3 air=texture2D(dawn,vec2(fract(coord.x-.135),.5+abs(coord.y-.5))).rgb;
 air=pow(max(air,vec3(.001)),vec3(1.36,1.226,1.09))*vec3(.733,.82,1.);
 air=mix(air*vec3(1.4,.796,.555),air,smoothstep(.012,.43,r.y));
 vec3 upper=mix(vec3(.038,.197,.49),vec3(.001,.036,.13),smoothstep(.02,.74,r.y));
 air=mix(air,upper,smoothstep(.46,9.118,h));
 vec3 above=mix(air,space,smoothstep(.0,1.,high+max(r.y,0.)*.29));
 above+=solar*(pow(sun,42.)*.434+pow(sun,230.)*.96+pow(sun,6720.)*4.12)*(1.-high*.66);
 vec3 glow=mix(vec3(.002,.035,.163),rim,exp(-abs(edge)*29.))*horizon;
 above+=glow*(.59+.92*high);
 vec3 col=above;
 vec2 delta=vec2(atan(sin(origin.x-site.x),cos(origin.x-site.x))*cos(site.y),origin.y-site.y)*R+cameraPosition.xz*vec2(.005,-.005);
 vec2 dir=vec2(r.x,-r.z);
 if(b>0. && disc>=0.){
   // Stable positive ray/sphere intersection, including at the launch pad.
   float dist=c/(b+sqrt(disc));
   vec3 norm=normalize(vec3(0.,rh,0.)+r*dist);
   float sl=sin(origin.y),cl=cos(origin.y);
   vec2 ll=vec2(origin.x+atan(norm.x,norm.y*cl+norm.z*sl),asin(clamp(norm.y*sl-norm.z*cl,-1.,1.)));
   vec2 uv=ll/vec2(2.*PI,PI)+.5;
   vec2 km=dir*dist+delta;
   vec3 earth=texture2D(earthMap,uv).rgb;
   earth=patchColor(orth3,bounds3,km,earth);
   if(length(km)<bounds2.z*.46)earth=patchColor(orth2,bounds2,km,earth);
   if(length(km)<bounds1.z*.46)earth=patchColor(orth1,bounds1,km,earth);
   if(length(km)<bounds0.z*.46)earth=patchColor(orth0,bounds0,km,earth);
   float water=smoothstep(.002,.021,earth.b-earth.r);
   float spec=pow(max(0.,dot(reflect(-light,norm),-r)),98.);
   float ebb=fbm(km*.95+time*.002);
   float shallows=smoothstep(.02,.175,earth.g-earth.r);
   vec3 sea=mix(vec3(.001,.019,.064),vec3(.009,.17,.256),shallows);
   sea+=earth*vec3(.041,.183,.309);
   sea*=.78+ebb*.42;
   sea+=spec*mix(solar,vec3(1.),daylight)*(.18+.78*ebb);
   earth=mix(earth*vec3(1.08,1.06,1.),sea,water);
   // Cloud shadows are offset toward the anti-solar side, below a separate
   // layer of small cumulus features in the global weather map.
   vec2 cloudUv=uv+vec2(time*.000012,0.);
   float coverage=texture2D(vapor,cloudUv).r;
   float shadow=texture2D(vapor,cloudUv+vec2(.00039,.00007)).r;
   float detail=fbm(km*.175+ebb*.55+time*.001);
   float amount=smoothstep(.14,.993,coverage*.816+detail*.373+ebb*.188-.14);
   float altitudeMix=smoothstep(6.,49.,h);
   float cover=smoothstep(.2,.82,shadow*.74+detail*.374-.071);
   earth*=1.-.527*cover*altitudeMix;
   vec3 cloudTop=vec3(.769,.859,.967)*(.528+.874*detail+.311*(coverage-shadow));
   earth=mix(earth,cloudTop,amount*altitudeMix*.935);
   float path=dist/(1.+h*.041);
   vec3 haze=mix(vec3(.846,.342,.143),vec3(.129,.326,.797),daylight);
   float extinction=mix(.058,.0055,smoothstep(.16,6.813,h));
   col=mix(earth*mix(vec3(1.057,.784,.695),vec3(1.08,1.134,1.226),daylight),haze,1.-exp(-path*extinction));
   float night=1.-smoothstep(-.2,.15,cos(ll.x-site.x));
   col=mix(col,earth*.031+texture2D(cities,uv).rgb*vec3(2.,1.5,1.),night);
   col+=glow*(.66+.89*high)*(1.-.81*night);
   col=mix(col,above,smoothstep(-.018,.0,edge));
 }
 if(h>.11 && h<128.){
   // Layered approach, underflight and overflight. Each sample stays anchored
   // to the local tangent plane as the launch camera climbs through the deck.
   float base=2.14;
   float ry=abs(r.y)<.00001?.00001:r.y;
   float t=(base-h)/ry;
   if(t>0. && t<185.){
      vec2 pt=(dir*t+delta)*.913+vec2(.005*time,0.);
      float m=fbm(pt*.121);
      float lo=fbm(pt*.814+vec2(.1,.24)*m);
      float hi=fbm(pt*3.68+lo*.435);
      float d=.355*m+.489*lo+.156*hi;
      float alpha=smoothstep(.512,.625,d);
      float volume=fbm(pt*.814+vec2(.471,.178)*m);
      float scatter=.27+.82*smoothstep(.428,.734,lo+hi*.104)+.375*(lo-volume);
      vec3 cloudColor=mix(vec3(.413,.436,.587),vec3(1.,.918,.839),scatter);
      float fade=smoothstep(.11,.869,h)*(1.-smoothstep(27.,165.,t))*(1.-smoothstep(42.,128.,h));
      float shape=smoothstep(.071,.615,t);
      col=mix(col,cloudColor,alpha*.866*fade*shape);
   }
 }
 return col;
}
vec3 tunnel(vec3 r){
 vec2 p=r.xy/max(.03,-r.z);
 float f=jumpPhase;
 p+=sin(f*3.14159)*vec2(.094*sin(f*6.),.045*cos(f*7.));
 float rad=max(.002,length(p));
 float a=atan(p.y,p.x)/6.283185+.5;
 float z=log(rad)-f*6.4;
 vec2 uv=vec2(a*128.+sin(z*1.7)*1.6+f*15.,z*3.);
 float field=fbm(uv*.43);
 float dust=fbm(uv*vec2(1.83,.36));
 float shell=pow(field*.8+dust*.63,4.);
 vec3 c=mix(vec3(.014,.028,.102),vec3(.16,.095,.54),field)*shell;
 c+=vec3(.14,.57,1.2)*pow(dust,6.)*7.*(1.3+sin(z*9.+field*5.));
 float trace=noiseAt(vec2(floor(a*512.),floor(z*.71)*19.));
 c+=vec3(.56,.91,1.)*smoothstep(.943,1.,trace)*pow(max(0.,sin(z*4.46+trace*300.)),9.)*5.;
 c+=vec3(.3,.72,1.3)*exp(-rad*12.)*2.+vec3(.96,.97,1.)*exp(-rad*48.)*5.;
 c+=vec3(.23,.38,.7)*exp(-abs(p.y)*165.)*exp(-rad*6.);
 return c;
}
void main(){
 vec3 r=normalize(-v);
 vec3 c=sky(r);
 if(jump>0.)c=mix(c,tunnel(mat3(viewMatrix)*r),smoothstep(0.,1.,jump));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}
`;
