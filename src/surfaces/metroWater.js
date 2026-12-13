import * as T from "three";

// Reflect only the nearby static blocks. The opposite bank sees exactly
// the same camera and facades, while the race, HUD and cockpit render once.
// Unoccupied texels are transparent so the wave shader can supply the sky.
export function createCanal(uniforms, vertexShader, fragmentShader) {
  const reflection = new T.Scene();
  const target = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
  });
  const canvas = new T.Vector2();
  const clear = new T.Color();
  const small =
    typeof navigator !== "undefined" &&
    (navigator.maxTouchPoints > 0 || (navigator.hardwareConcurrency || 8) <= 4);

  // Ocean vertices cluster around the observer. Preserve a kilometre-scale
  // horizon without asking the GPU to animate a uniform kilometre-wide grid.
  const steps = small ? 46 : 84;
  const plane = new T.PlaneGeometry(2, 2, steps, steps).rotateX(-Math.PI / 2);
  const position = plane.attributes.position;
  const spread = (t) => t * 31 + 1669 * t ** 5;
  for (let i = 0; i < position.count; ++i) {
    position.setXYZ(i, spread(position.getX(i)), 0, spread(position.getZ(i)));
  }
  plane.computeBoundingSphere();
  const material = new T.ShaderMaterial({
    uniforms: {
      ...uniforms,
      reflectionMap: { value: target.texture },
      pixelStep: { value: new T.Vector2(1, 1) },
    },
    vertexShader,
    fragmentShader,
  });
  const water = new T.Mesh(plane, material);
  water.renderOrder = -100;
  water.frustumCulled = false;
  water.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(canvas);
    const scale = Math.min(
      small ? 0.46 : 0.68,
      (small ? 544 : 1088) / Math.max(1, canvas.x, canvas.y),
    );
    const w = Math.max(1, Math.round(canvas.x * scale));
    const h = Math.max(1, Math.round(canvas.y * scale));
    if (w !== target.width || h !== target.height) {
      target.setSize(w, h);
      material.uniforms.pixelStep.value.set(1 / w, 1 / h);
    }
    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.render(reflection, camera);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(clear, alpha);
    }
  };
  return {
    water,
    reflection,
    dispose() {
      reflection.clear();
      target.dispose();
    },
  };
}

export const oceanVert = `
 uniform float tick;
 varying vec3 p;
 varying vec4 projected;
 void main(){
  vec4 pos=modelMatrix*vec4(position,1.);
  vec2 q=pos.xz;
  float swell=.067*sin(dot(q,vec2(.34,.72))+tick*1.53);
  swell+=.046*sin(dot(q,vec2(-.76,.29))+tick*1.94);
  swell+=.039*sin(dot(q,vec2(.18,-.34))+tick*1.23);
  pos.y+=swell*(1.-smoothstep(27.,91.,length(q-cameraPosition.xz)));
  p=pos.xyz;
  projected=projectionMatrix*viewMatrix*pos;
  gl_Position=projected;
 }
`;

export const oceanFrag = `
 varying vec3 p;
 varying vec4 projected;
 uniform sampler2D reflectionMap;
 uniform vec2 pixelStep;
 uniform mat4 projectionMatrix;

 // Derivatives of crossing swells plus short, wind-driven capillary ripples.
 // The frequencies are fixed to the city, even as the mesh follows the ship.
 vec2 gradient(vec2 q,float dist){
  vec2 v=vec2(.34,.72)*.052*cos(dot(q,vec2(.34,.72))+tick*1.53);
  v+=vec2(-.76,.29)*.032*cos(dot(q,vec2(-.76,.29))+tick*1.94);
  v+=vec2(.18,-.34)*.028*cos(dot(q,vec2(.18,-.34))+tick*1.23);
  float nearWeight=1.-smoothstep(25.,245.,dist);
  vec2 wind=vec2(.009,-.005)*tick;
  vec2 a=vec2(q.x*.005+q.y*.0017,q.y*.019-q.x*.0046);
  vec2 b=vec2(q.x*.011-q.y*.006,q.y*.043+q.x*.001);
  vec2 rough=vec2(grain(a+wind),grain(a*.72-wind*.57))-.5;
  rough+=.77*(vec2(grain(b-wind.yx),grain(b*1.57+wind*1.23))-.5);
  rough+=.41*(vec2(grain(b*2.9+wind),grain(a*5.2-wind))-.5);
  return v*(.24+.52*nearWeight)+rough*vec2(.053,.102)*(.52+.48*nearWeight);
 }
 void main(){
  vec3 ray=p-cameraPosition;
  float dist=length(ray);
  vec3 d=ray/max(dist,.001);
  vec2 slope=gradient(p.xz,dist);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 r=reflect(d,n);
  float facing=clamp(dot(n,-d),0.,1.);
  float fresnel=.14+.74*pow(1.-facing,3.8);

  vec2 base=projected.xy/projected.w*.5+.5;
  vec4 screen=projectionMatrix*vec4(mat3(viewMatrix)*vec3(r.x,-r.y,r.z),0.);
  vec2 warp=screen.xy/max(.06,screen.w)*.5+.5-base;
  vec2 delta=clamp(warp,vec2(-.062),vec2(.062));
  vec2 uv=base+delta*(.72-.33*facing);
  vec2 extent=abs(uv-.5);
  float frame=1.-smoothstep(.475,.515,max(extent.x,extent.y));
  vec2 spread=vec2(.51,1.53)*pixelStep+delta*.075;
  vec4 view=.54*texture2D(reflectionMap,uv);
  view+=.23*texture2D(reflectionMap,uv-spread);
  view+=.23*texture2D(reflectionMap,uv+spread);
  view*=frame;
  vec3 sky=western(normalize(vec3(r.x,max(.004,r.y),r.z)));
  vec3 reflected=view.rgb+(1.-view.a)*sky;
  float light=clamp(dot(r,sunlight),0.,1.);
  float glitter=.19*pow(light,136.)+.69*pow(light,1050.)+2.55*pow(light,5760.);
  float flecks=grain(p.xz*vec2(.053,.137)-tick*.027);
  float sheen=pow(max(0.,dot(r.xz,normalize(sunlight.xz))),18.);
  vec3 deep=mix(vec3(.019,.093,.132),vec3(.052,.227,.259),facing);
  vec3 color=mix(deep,reflected*vec3(.91,.97,1.),fresnel);
  color+=vec3(1.,.61,.263)*glitter*(1.-.94*view.a)*(.56+.81*flecks);
  color+=vec3(.48,.234,.109)*sheen*(.12+max(.0,-slope.y));
  color+=vec3(.05,.13,.19)*(.32+2.8*abs(slope.y));
  if(night>.5) color=mix(vec3(.013,.058,.081),reflected*1.25,.44+.41*fresnel)
    +vec3(.047,.212,.244)*(.24+abs(slope.y));
  color=mix(color,western(d),smoothstep(190.,610.,dist)*.84);
  gl_FragColor=vec4(clamp(color,0.,1.),1.);
 }
`;
