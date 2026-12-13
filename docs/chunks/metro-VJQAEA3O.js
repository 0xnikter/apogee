import{f as ue,h as je}from"./chunk-UMZV7GX5.js";import{Ba as Re,C as ae,D as Z,E as ne,G as re,Ga as E,K as ye,N as be,O as H,P as K,Q as Me,R as Te,Sa as ze,W as ke,X as Q,Xa as ce,Z as J,c as ge,fa as O,h as se,ia as qe,la as Se,n as W,p as xe,sa as Ce,t as we,ta as Pe}from"./chunk-FOGOEDTM.js";var I=15328726,A=8885410,D=5661296,$=2106676,F=3488842,ee=1780807,V=12840703,te=16730657,G=16758634,Ge=6807295,Ue=[[-.73,-1],[.73,-1],[1,-.56],[1,.61],[.72,1],[-.72,1],[-1,.61],[-1,-.56]];function Ne(c){let h=[],r=[],s=[],f=(e,o,a,p,w,x)=>{let y=h.length/3;h.push(...e,...o,...a,...p);for(let k=0;k<4;k++)r.push(w>>16,w>>8&255,w&255,x);s.push(y,y+1,y+2,y,y+2,y+3)};function i(e,o,a=0,p=Ue){let w=e.map(([T,S,v,b,u=0])=>p.map(([M,C])=>[u+M*S,b+C*v,T])),x=p.length;for(let T=1;T<w.length;T++){let S=w[T-1],v=w[T];for(let b=0;b<x;b++){let u=(b+1)%x;f(S[b],S[u],v[u],v[b],o,a)}}let y=w[0],k=w.at(-1);for(let T=1;T<x-1;T+=2){let S=Math.min(T+2,x-1);f(y[0],y[S],y[T+1],y[T],o,a),f(k[0],k[T],k[T+1],k[S],o,a)}}let m=[[-1,-1],[1,-1],[1,1],[-1,1]],t=(e,o,a,p,w,x,y,k=0)=>i([[a-x/2,p/2,w/2,o,e],[a+x/2,p/2,w/2,o,e]],y,k,m),g=Array.from({length:12},(e,o)=>[Math.cos(o*Math.PI/6),Math.sin(o*Math.PI/6)]),d=(e,o,a,p,w,x,y=0)=>i([[a-w*.5,p,p,o,e],[a+w*.5,p,p,o,e]],x,y,g);function l(e,o,a,p,w){let x=a-w*.5,y=a+w*.5;i([[x,p*.65,p*.65,o,e],[x+.38,p,p,o,e],[y-.43,p,p,o,e],[y,p*.81,p*.81,o,e]],A,0,g),d(e,o,x-.027,p*.598,.076,$),d(e,o,x-.084,p*.326,.063,D),d(e,o,x+.57,p*1.04,.179,I,2),d(e,o,y-.43,p*1.036,.203,F),d(e,o,y+.041,p*.786,.107,$),d(e,o,y+.112,p*.598,.066,Ge,3),d(e,o,y+.151,p*.396,.047,ee,1),d(e,o,y+.186,p*.192,.045,A)}if(c===0){i([[-8.75,.86,.51,-.39],[-7.01,1.66,1.09,-.09],[-5.66,1.76,1.24,0],[5.06,1.76,1.24,0],[6.71,1.626,.89,.23],[8.29,1.23,.58,.47]],I),i([[-8.6,.891,.181,.009],[-7.031,1.536,.612,.357],[-5.61,1.814,.73,.573],[5.422,1.81,.722,.578],[6.428,1.706,.627,.526],[7.504,1.52,.343,.584]],ee,1),i([[-7.307,.541,.068,.875],[-5.64,1.373,.27,1.187],[5.3,1.404,.26,1.201],[7.6,1.049,.127,.883]],A),i([[-8.27,.942,.122,-.663],[-6.3,1.391,.441,-.971],[5.3,1.34,.42,-.981],[8.08,.923,.14,.083]],F);for(let e of[-1,1]){t(e*1.758,-.37,.02,.162,.489,11.612,I,2),t(e*1.846,-.25,.067,.036,.068,10.256,G,3);for(let o=0;o<11;o++){let a=-5.04+o*1.009;t(e*1.818,.549,a,.057,.656,.097,D),o!==5&&t(e*1.816,.408,a-.506,.044,.216,.714,o%4===0?G:V,4)}for(let o of[-5.788,.577,5.48])t(e*1.796,.233,o,.094,1.295,.227,A),t(e*1.635,-.736,o,.171,.596,.261,D);t(e*.599,-.447,-8.768,.41,.091,.14,V,3),t(e*.918,.562,8.314,.411,.086,.093,te,3),l(e*1.704,-.418,5.854,.528,4.632),l(e*1.625,-.56,-5.552,.441,2.553),t(e*.881,1.454,.15,.267,.103,9.337,D);for(let o=0;o<6;o++)t(e*.332,1.498,3.8+o*.186,.503,.133,.096,F)}t(0,.082,8.101,1.138,.289,.471,D),t(0,.089,8.357,.87,.086,.058,G,3)}else if(c===1){i([[-5.31,.469,.196,-.209],[-4.441,1.093,.432,-.149],[-2.615,1.34,.771,-.004],[.637,1.48,.746,.079],[3.017,1.29,.544,.218],[4.463,.761,.278,.394]],I,2),i([[-4.223,.762,.113,.182],[-1.661,1.166,.578,.545],[.486,1.171,.588,.599],[2.464,.684,.319,.501]],ee,1),i([[-1.919,.56,.052,1.014],[.671,.814,.099,1.131],[2.631,.598,.103,.763]],A),i([[-4.483,.892,.226,-.411],[-1.941,1.167,.276,-.586],[2.69,.963,.158,-.302]],$);for(let e of[-1,1]){i([[-3.13,.126,.112,-.019,e*1.166],[.427,.664,.216,-.097,e*1.424],[3.731,.389,.136,.154,e*1.638]],A),i([[.514,.089,.073,.288,e*1.267],[2.728,.121,.442,.681,e*1.382],[4.027,.073,.617,1.03,e*1.523]],F),t(e*1.378,.808,2.893,.117,.102,.847,I,2),l(e*1.737,-.013,2.374,.517,3.994),t(e*1.476,-.27,-1.03,.094,.112,2.703,F),t(e*1.507,-.227,-1.03,.053,.054,2.373,V,3),t(e*.368,-.188,-5.307,.227,.072,.089,V,3),t(e*.537,.38,4.466,.426,.108,.073,te,3);for(let o=0;o<4;o++)t(e*.427,.772,2.241+o*.241,.576,.117,.116,F)}t(0,.334,4.496,1.42,.176,.088,$),t(0,.354,4.55,.514,.064,.03,A);for(let e of[-1,1]){t(e*.526,.356,4.562,.351,.079,.049,te,3),t(e*1.585,.486,2.834,.068,.064,1.31,G,3);for(let o=0;o<4;o++)t(e*(.161+o*.139),.214,4.541,.059,.089,.056,D)}}else{i([[-12.397,1.126,.367,.214],[-10.531,1.991,1.106,.607],[-8.11,2.062,1.222,.813],[-6.617,1.938,.667,1.023],[8.77,1.909,.683,1.037],[11.68,1.283,.327,.868]],F),i([[-12.111,1.298,.091,.618],[-10.386,2.038,.667,1.104],[-8.13,2.137,.691,1.326],[-7.347,2.134,.58,1.316]],ee,1),i([[-10.733,1.373,.057,1.569],[-8.68,1.682,.152,2.024],[-6.614,1.261,.186,1.842]],I),t(0,.368,.129,2.768,.912,21.482,D);for(let e=0;e<4;e++){let o=-5.814+e*4.232;i([[o-2,1.826,1.423,-.833],[o+2,1.826,1.423,-.833]],e===2?A:I,2);for(let a of[-1,1]){for(let p=0;p<4;p++)t(a*1.844,-.759,o-1.11+p*.757,.083,1.429,.088,D);t(a*1.858,-.32,o,.074,.229,3.751,A),t(a*1.906,-.331,o-.617,.064,.076,.746,G,3),t(a*1.733,-.854,o+1.91,.198,2.53,.152,F),t(a*1.05,-2.262,o,.183,.091,3.525,F)}t(0,1.73,o,2.611,.203,3.914,A)}for(let e of[-1,1])t(e*1.92,.767,.176,.303,.407,18.469,I),t(e*2.081,.792,.635,.034,.084,12.58,G,3),l(e*1.491,.507,9.263,.84,5.899),l(e*1.44,-.519,-9.244,.801,3.892),t(e*1.287,-.913,9.426,1.268,1.834,1.251,D),t(e*1.296,-.799,10.14,.94,.18,.26,te,3),t(e*.842,.178,-12.407,.422,.104,.082,V,3)}let n=new J;return n.setAttribute("position",new Q(h,3)),n.setAttribute("coat",new ke(r,4,!1)),n.setIndex(s),n.computeVertexNormals(),n.computeBoundingSphere(),n}var We=`
 attribute vec4 coat;
 varying vec3 wall,point,metal;
 varying float kind;
 void main(){
   vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
   point=p.xyz;
   wall=mat3(modelMatrix*instanceMatrix)*normal;
   kind=coat.w;
   metal=kind>1.5&&kind<2.5?instanceColor:coat.rgb/255.;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,Ve=`
 uniform float night;
 uniform vec3 sunlight;
 varying vec3 wall,point,metal;
 varying float kind;
 void main(){
   vec3 ray=point-cameraPosition;
   float dist=max(.001,length(ray));
   vec3 d=ray/dist, n=normalize(wall), reflected=reflect(d,n);
   float direct=max(0.,dot(n,sunlight));
   float sun=max(0.,dot(d,sunlight));
   float hot=pow(max(0.,dot(reflected,sunlight)),32.);
   float rim=pow(clamp(1.+dot(n,d),0.,1.),3.);
   vec3 sky=mix(vec3(.293,.253,.43),vec3(.997,.611,.37),pow(max(0.,dot(reflected,sunlight)),6.));
   vec3 albedo=metal*(vec3(.31,.36,.534)+n.y*.156+direct*vec3(.62,.352,.18));
   vec3 color=albedo+.147*sky+hot*vec3(.817,.54,.27)+rim*sky*.297;
   if(kind>.5&&kind<1.5){
     color=mix(metal,sky,.167+.53*rim+.18*max(0.,reflected.y))+hot;
     color+=vec3(.54,.321,.137)*exp(-45.*abs(reflected.y-.08));
   }
   if(kind>2.5)color=metal*(kind>3.5?.71:1.28);
   vec3 mist=mix(vec3(.365,.335,.516),vec3(.892,.55,.418),pow(sun,6.));
   float haze=1.-exp(-dist*.0035*exp(-max(0.,point.y-14.)*.005));
   if(night>.5){
    color=kind>2.5?color*1.54:color*vec3(.39,.55,.69)+vec3(.105,.336,.387)*rim;
    mist=vec3(.109,.212,.279);
   }
   color=mix(color,mist,haze);
   // Fade before the lane is recycled. Rare near-camera passes dissolve too.
   float opacity=(1.-smoothstep(257.,401.,dist))*smoothstep(2.,7.,dist);
   if(opacity<.003)discard;
   gl_FragColor=vec4(color,opacity);
 }`;function De(c,h,{arena:r=!1,channel:s,night:f=!1}={}){let i=new H;i.name="Meridian \u2022 civil aviation";let m=new E({uniforms:c,vertexShader:We,fragmentShader:Ve,transparent:!0}),t=new Map,g=[],d=new be,l=[14910792,12047834,15516026,4820138,12868942,7514257],n=(h|0)^3828140,e=()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296;function o(v,b){t.has(v)||t.set(v,[]),t.get(v).push(b)}if(!r&&s)for(let v=0;v<2;v++)for(let b=0;b<5;b++)o(v?b%2:1-b%2,{longitudinal:!0,dir:v?1:-1,base:(v?-132:-57)+b*202+e()*12,speed:v?35:26.8,alt:v?39.3:23.1,span:1010,scale:1.17+.11*e(),phase:e()*6.28});if(f)for(let v=0;v<3;v++)for(let b=0;b<11;b++){let u=v===1?-1:1;o((b+v)%3,{longitudinal:!0,dir:u,base:(b-5)*86+v*28,speed:v===0?36:v===1?52:24,alt:[51,129,161][v],span:946,scale:1.04+e()*.24,phase:e()*6.28})}let a=r?3:f?24:12;for(let v=0;v<a;v++){let b=v%2===0?1:-1,u=r?v%2*2:v%3,M=r?(v-1)*6-.5:f?v-12.5:(v-6)*2-1.5;o(u,{dir:b,base:v===6&&!r?-48:e()*928-464,speed:u===2?16+e()*4:26+e()*11,alt:r?218+v*31:f?136+v%4*13:[103,81,55,72][v%4]+e()*5,row:M*57,repeat:(r?18:24)*57,span:928,scale:r?1.37:.895+e()*.096,phase:e()*6.28})}for(let[v,b]of t){let u=new Se(Ne(v),m,b.length);u.name=["Meridian Express","Channel taxi","Cargo service"][v],u.frustumCulled=!1,u.renderOrder=-2,u.instanceMatrix.setUsage(ae);for(let M=0;M<b.length;M++){let C=new K(l[Math.floor(e()*l.length)]);b[M].paint=C.convertLinearToSRGB(),u.setColorAt(M,b[M].paint)}u.instanceColor.setUsage(ae),i.add(u),g.push([u,b])}let p=(v,b)=>v-b*Math.floor(v/b+.5),w=v=>(s(v-8)+2*s(v)+s(v+8))*.25,x=-100,y=[];function k(v,b){for(let u of y){let M=v.x-u.x,C=v.y-u.y,P=v.z-u.z,q=Z.clamp(M*u.dx+P*u.dz,-u.half,u.half);if((M-q*u.dx)**2+C*C+(P-q*u.dz)**2<(b+u.radius)**2)return u}}function T(v,b){y.length=0;for(let[u,M]of g){let C=0;for(let P=0;P<M.length;P++){let q=M[P],z=q.base+q.dir*b*q.speed,R,j,ve=0,N;if(q.longitudinal){j=v.z+p(z-v.z,q.span);let ie=w(j);R=ie-q.dir*(f?16.8:13.4);let pe=w(j-11),he=w(j+11);N=Math.atan2(-q.dir*(he-pe),-q.dir*22),ve=Z.clamp((pe+he-2*ie)*.049,-.13,.13)}else R=v.x+p(z-v.x,q.span),j=v.z+p(q.row-v.z,q.repeat),N=-q.dir*Math.PI*.5;(v.x-R)**2+(v.z-j)**2>453**2||(d.position.set(R,q.alt+.46*Math.sin(q.phase+b*.58),j),d.rotation.set(.009*Math.cos(q.phase+b*.58),N,ve,"YXZ"),d.scale.setScalar(q.scale),!r&&Math.abs(R-v.x)<39&&Math.abs(j-v.z)<39&&Math.abs(q.alt-v.y)<12&&(q.x=R,q.y=d.position.y,q.z=j,q.dx=-Math.sin(N),q.dz=-Math.cos(N),q.half=(u.name==="Cargo service"?10.1:u.name==="Channel taxi"?3.8:7.6)*q.scale,q.radius=(u.name==="Cargo service"?2.13:u.name==="Channel taxi"?1.3:1.55)*q.scale,y.push(q),(R-v.x)**2+(q.y-v.y)**2+(j-v.z)**2<576&&b-x>1.3&&b-(q.passTime??-100)>6&&(ue("pass",Z.clamp((R-v.x)*.052,-.94,.94)),x=q.passTime=b)),d.updateMatrix(),u.setColorAt(C,q.paint),u.setMatrixAt(C++,d.matrix))}u.count=C,u.instanceColor.needsUpdate=!0,u.instanceMatrix.needsUpdate=!0}}function S(){for(let[v]of g)v.geometry.dispose(),v.dispose();m.dispose(),i.clear()}return{mesh:i,update:T,contact:k,dispose:S}}function Fe(c,h,r){let s=new Te,f=new ye(1,1,{minFilter:W,magFilter:W,generateMipmaps:!1,depthBuffer:!0,stencilBuffer:!1}),i=new ne,m=new K,t=typeof navigator<"u"&&(navigator.maxTouchPoints>0||(navigator.hardwareConcurrency||8)<=4),g=t?46:84,d=new Re(2,2,g,g).rotateX(-Math.PI/2),l=d.attributes.position,n=a=>a*31+1669*a**5;for(let a=0;a<l.count;++a)l.setXYZ(a,n(l.getX(a)),0,n(l.getZ(a)));d.computeBoundingSphere();let e=new E({uniforms:{...c,reflectionMap:{value:f.texture},pixelStep:{value:new ne(1,1)}},vertexShader:h,fragmentShader:r}),o=new O(d,e);return o.renderOrder=-100,o.frustumCulled=!1,o.onBeforeRender=(a,p,w)=>{a.getDrawingBufferSize(i);let x=Math.min(t?.46:.68,(t?544:1088)/Math.max(1,i.x,i.y)),y=Math.max(1,Math.round(i.x*x)),k=Math.max(1,Math.round(i.y*x));(y!==f.width||k!==f.height)&&(f.setSize(y,k),e.uniforms.pixelStep.value.set(1/y,1/k));let T=a.getRenderTarget(),S=a.getClearAlpha();a.getClearColor(m);try{a.setRenderTarget(f),a.setClearColor(0,0),a.clear(),a.render(s,w)}finally{a.setRenderTarget(T),a.setClearColor(m,S)}},{water:o,reflection:s,dispose(){s.clear(),f.dispose()}}}var Ie=`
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
`,Ee=`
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
`;var Oe=[[0,26,-129],[-34,37,-249],[-60,53,-375],[-50,48,-493],[-18,34,-626],[24,24,-748],[48,28,-874],[45,42,-996],[5,57,-1132],[-33,61,-1260],[-60,47,-1376],[-47,32,-1518],[-15,21,-1656],[0,18,-1788]],_e=Math.PI,X=57,L=5,U=X*L,_=2,Le=new re(-.081,.251,-1).normalize(),le=c=>Math.max(0,Math.min(1,c));function B(c){let h=0,r=0;for(let[s,,f]of Oe){if(c>=f)return h+(s-h)*le((c-r)/(f-r));h=s,r=f}return h}function Y(c){let h=c|0;return()=>(h=Math.imul(h,1664525)+1013904223>>>0)/4294967296}function de(c,h,r){let s=document.createElement("canvas");s.width=c,s.height=h,r(s.getContext("2d"));let f=new Ce(s);return f.wrapS=f.wrapT=se,f.anisotropy=4,f}function Xe(c){return de(1024,1024,h=>{let r=Y(c),s=(f,i,m,t,g,d,l)=>{h.fillStyle="rgb("+(f|0)+","+(i|0)+","+(m|0)+")",h.fillRect(t,g,d,l)};for(let f=0;f<16;f++){let i=r()>.21,m=0,t=0;for(let g=0;g<16;g++){let d=g*64,l=f*64;(!g||r()>.69)&&(m=i&&r()>.55?98+r()*138:8+r()*20,t=96+r()*117);let n=m*(.74+.26*r());s(t,n*.46,22,d,l,64,64),s(t,n*.88,47,d+3,l+10,58,39),s(t,n*.58,114,d,l+47,64,17),s(t,n*.22,135,d,l+47,64,3),s(212,n*1.6,6,d+6,l+5,52,3),s(t,n*.7,92,d+8,l+13,22,17),s(t,n*.51,74,d+10,l+15,18,13);let e=r()>.52;if(!e&&r()>.4){let o=r()*37;s(96,n*.23,142,d+o,l+18,24,29);for(let a=0;a<4;a++){let p=5+r()*12;s(48,n*.57,98,d+o+1,l+20+a*6,p,4),s(31,n*.44,142,d+o+p+2,l+20+a*6,20-p,4)}}if(e){let o=4+r()*13;s(32,n*.12,191,d+o,l+38,43,3),s(22,n*.09,154,d+o+1,l+41,2,9),s(22,n*.09,154,d+o+38,l+41,2,9),s(67,n*.1,207,d+o+10,l+28,17,8),s(62,n*.12,179,d+o+17,l+36,3,3),r()>.36&&s(18,n*.1,210,d+o+27,l+34,8,12)}if(r()>.62){let o=8+Math.floor(r()*46);s(149,n*.57,143,d,l,64,o);for(let a=2;a<o;a+=3)s(172,n*.85,106,d,l+a,64,1)}if(r()>.66){let o=7+r()*14;s(78,n*.22,194,d+64-o,l,o,58),s(106,n*.72,126,d+64-o,l,2,59)}}}})}function Ye(){return de(1024,1024,c=>{let h=[["APOGEE","FLIGHT SYSTEMS","09"],["SOLARA","SOLAR ENERGY","\uFF0B"],["STRATA","HELIOS GROUP","23"],["NOVA","AFTER DARK","\u2206"],["PORT","NORTH TERMINAL","04"],["KAI","AIR LINES","\u2197"],["ORBIT","OPEN SERIES","27"],["ATLAS","LOGISTICS","12"]];c.fillStyle="#101010",c.fillRect(0,0,1024,1024);for(let r=0;r<8;r++){let[s,f,i]=h[r];c.save(),c.translate(r%2*512,(r>>1)*256),r%3===0&&(c.fillStyle="#dddddd",c.fillRect(3,3,506,250)),c.fillStyle=r%3===0?"#131313":"#ffffff",c.fillRect(28,26,451,4),c.fillRect(28,225,451,4),c.font="900 italic 93px Arial,sans-serif",c.fillText(s,23,144,445),c.font="bold 24px sans-serif",c.fillText(f,30,194),c.font="bold 37px monospace",c.fillText(i,425,200);for(let m=0;m<20;m++)c.fillRect(30+7*m,42,m%3===0?5:2,13);c.restore()}})}function Ze(c){let h=Y(c),r=new Uint8Array(256*256);for(let f=0;f<r.length;f++)r[f]=h()*255;let s=new qe(r,256,256,we);return s.magFilter=W,s.minFilter=xe,s.generateMipmaps=!0,s.wrapS=s.wrapT=se,s.needsUpdate=!0,s}function He(c){return de(4096,256,h=>{let r=Y(c);h.fillStyle="black",h.fillRect(0,0,4096,256);for(let s=0;s<3;s++){h.fillStyle=["#4d4d4d","#999999","#eeeeee"][s];let f=0;for(;f<4096;){let i=4+r()*(12+7*s),m=(.25+r()**3)*[176,110,66][s];h.fillRect(f,256-m,i,m),h.fillRect(f+i*.16,256-m*1.13,i*.68,m*.18),r()>.63&&h.fillRect(f+i*.6,256-m*1.35,1,m*.3),f+=i+r()*2}}})}var me=`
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
`,Ke=`
 varying vec3 ray;
 void main(){
  ray=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
  gl_Position=p.xyww;
 }
`,Qe=me+`
 varying vec3 ray;
 void main(){
  vec3 d=normalize(ray);
  vec3 c=skyColor(d);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }
`,fe=class{constructor(){this.p=[],this.n=[],this.uv=[],this.data=[],this.index=[],this.colliders=[]}quad(h,r,s,f,i,m,t,g,d){let l=r[0]-h[0],n=r[1]-h[1],e=r[2]-h[2],o=f[0]-h[0],a=f[1]-h[1],p=f[2]-h[2],w=n*p-e*a,x=e*o-l*p,y=l*a-n*o,k=1/(Math.sqrt(w*w+x*x+y*y)||1),T=this.p.length/3;this.p.push(...h,...r,...s,...f);for(let S=0;S<4;S++)this.n.push(k*w,k*x,k*y),this.data.push(i,m,t);this.uv.push(0,0,g,0,g,d,0,d),this.index.push(T,T+1,T+2,T,T+2,T+3)}tower(h,r,s,f,i,m,t,g,d,l,n=1,e=!0){let o=h-i,a=h+i,p=r-m,w=r+m,x=t>0?[[o+t,w],[a-t,w],[a,w-t],[a,p+t],[a-t,p],[o+t,p],[o,p+t],[o,w-t]]:[[o,w],[a,w],[a,p],[o,p]];e&&this.colliders.push({x:h,z:r,y:s,top:f,w:i,d:m,cut:t,scale:n});let y=[];for(let k=0;k<x.length;k++){let[T,S]=x[k],[v,b]=x[(k+1)%x.length],u=[h+(T-h)*n,f,r+(S-r)*n],M=[h+(v-h)*n,f,r+(b-r)*n],C=Math.sqrt((T-v)**2+(S-b)**2);this.quad([T,s,S],[v,s,b],M,u,g,d,l,C,f-s),y.push(u)}y.length===4?this.quad(...y,1,d,l,i*2,m*2):(this.quad(y[0],y[1],y[4],y[5],1,d,l,i*2,m*2),this.quad(y[1],y[2],y[3],y[4],1,d,l,t,m*2),this.quad(y[7],y[0],y[5],y[6],1,d,l,t,m*2)),s>4&&g===1&&this.quad([o,s,w],[o,s,p],[a,s,p],[a,s,w],1,d,l,m*2,i*2)}geometry(){let h=new J;for(let[r,s,f]of[["position",this.p,3],["normal",this.n,3],["uv",this.uv,2],["finish",this.data,3]])h.setAttribute(r,new Q(s,f));return h.setIndex(this.index),h.computeBoundingSphere(),h}},Je=`
 attribute vec3 finish;
 varying vec3 worldPos,wallNormal,info;
 varying vec2 tile;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  worldPos=p.xyz;wallNormal=normal;info=finish;tile=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`,$e=me+`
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
`;function oe(c,h,r,s,f,i,m,t,g,d){let l=(n,e)=>d?[r,s+m*e,f-h*n*i]:[r+h*n*i,s+m*e,f];c.quad(l(-1,0),l(1,0),l(1,1),l(-1,1),3,t,g,1,1)}function et(c,h,r,s,f,i,m,t,g,d){function l(e,o,a,p,w,x,y,k=g){c.tower(r-h*e,s+o,a,p,w,x,0,y,k,d,1,!1)}let n=Math.min(m-.23,9.56);if(n>6){l(2.94,0,3.92,n,.085,f-.31,0),l(3.69,0,n-.15,n,.81,f,1),l(4.5,0,n-.14,n-.075,.018,f-.2,2,.61);for(let e=-3;e<=3;e++)l(3.12,e*(f-.6)/3,3.83,n,.18,.16,1)}for(let e of[-1,1]){let o=e*(i-.51);l(.04,o,m,t,.31,.19,1),l(.04,o-e*.51,m,t,.24,.12,1),l(5.43,e*f*.52,3.8,4.27,.73,1.24,1);let a=r-h*5.43,p=s+e*f*.52,w=8.86+d*2.71+e*.63;c.tower(a,p,4.27,w,.21,.21,0,1,.6,d,.48,!1);for(let x=0;x<10;x++){let y=x*2.4+d*9,k=Math.cos(y),T=Math.sin(y),S=(P,q,z)=>[a+P*k+z*T,w+q,p+P*T-z*k],v=2.36-x*.12,b=.5+x*.094,u=(P,q,z,R)=>{c.quad(P,q,z,R,5,g,x*.1,1,1),c.quad(q,P,R,z,5,g,x*.1,1,1)},M=S(v*.54,b,-.32),C=S(v*.54,b,.32);u(S(0,0,-.045),S(0,0,.045),C,M),u(M,C,S(v,b-1.83+x*.18,.025),S(v,b-1.83+x*.18,-.025))}}}function tt(c,h,r,s,f,i,m){let t=h<0?-1:1,g=Math.abs(h)===1,d=m?g?93+i()**1.53*217:112+i()*299:g?31+i()**1.66*141:19+i()**1.275*243,l=13+i()*9,n=14+i()*10,e=i(),o=i(),a=i()>.32?2+i()*(Math.min(l,n)-4):0,p=d>95&&i()<.72,w=p?.62+i()*.21:1,x=5.28+Math.floor(i()*6)*2.12;if(c.tower(s,f,-.08,x,l+3,n+2,1.7,1,o,e),c.tower(s,f,x,d*w,l,n,a,0,o,e),p){let u=.59+i()*.25;c.tower(s,f,d*w,d,l*u,n*u,a*u,0,o,e*.77,.85),g&&c.tower(s,f,d*w-.82,d*w+.32,l+.27,n+.27,a,2,o,e,1,!1)}if(e>.46){let u=Math.min(l,n)*.57;if(c.tower(s,f,d,d+3.8,u,u,0,1,o,e),e>.64){let M=d+7+i()*32;c.tower(s,f,d+3.8,M,.75,.75,0,1,o,e,.23),c.tower(s,f,M,M+.91,.47,.47,0,4,.34,e,1,!1)}}if(m&&g)for(let u=46+Math.floor(39*e);u<d*w-4;u+=65){c.tower(s,f,u,u+1.23,l+2.92,n+1.49,a+1,1,o,e),c.tower(s,f,u+.5,u+.76,l+2.94,n+1.51,a+1,2,o,e,1,!1);for(let M of[-1,1])c.tower(s-t*(l+1.4),f+M*n*.58,u-6.1,u+3.4,1.5,1.48,.5,1,o,e),c.tower(s-t*(l+2.93),f+M*n*.58,u-4.1,u+3.2,.12,.17,0,2,o,e,1,!1)}if(!g)return;let y=s-t*l,k=f+n,T=d*w+.027,S=Math.max(.56,Math.min((l-a)*.22,2.1)),v=s-t*(l-a-S*.93);c.tower(v,k+.51,x,T,S,1.07,0,1,o,e),c.tower(v,k+1.67,x+1.31,T-.68,S*.33,.117,0,2,o,e,1,!1);let b=Math.min(Math.max(x+1,.57*T),x+8+i()*45);if(r%3!==1&&n-a>4){let u=Math.min(n-a-.6,9.5);c.tower(y-t,f,b-.46,b+u+.46,1.19,u+.61,0,1,o,e),oe(c,-t,y-t*2.236,b,f,u,u,o,Math.floor(i()*8),!0)}else if(l-a>4){let u=Math.min(l-a-.7,8);oe(c,1,s,b,k+.092,u,u,o,Math.floor(i()*8),!1)}if(i()>.36)for(let u=0;u<2;u++){let M=x+(T-x)*(.22+.39*u);c.tower(s,f,M,M+1.26,l+1.05,n+1.05,a,1,o,e),c.tower(s,f,M+.15,M+.56,l+1.147,n+1.147,a,2,o,e,1,!1)}et(c,t,y,f,n,n-a,x,T,o,e),c.tower(y-t*2.5,f,-.09,3.8,4.2,n+3,.94,1,o,e),c.tower(y-t*6.75,f,2.92,3.18,.18,n+2.55,0,2,.157,e,1,!1);for(let u of[-1,1]){let M=y-t*5.91,C=f+u*(n+1.06);c.tower(M,C,3.8,6.45,.419,.419,0,1,o,e),c.tower(M,C,6.45,7.53,.39,.39,0,2,.611,e,1,!1)}}function ot(c,h){let s={[-5]:74,[-12]:61,[-18]:95,[-26]:72}[h];if(!s)return;let f=h*X,i=B(f),m=h%2===0?.563:.114;c.tower(i,f,s,s+2.7,51,4.6,1.3,1,m,.5),c.tower(i,f,s+2.7,s+6.6,48,3.8,1,0,m,.4),c.tower(i,f,s+6.6,s+7.86,49,4.41,1.36,1,m,.52);for(let t of[-1,1]){let g=i+t*32.4;c.tower(g,f,0,s+11,3.81,5.86,1.71,1,m,.69),c.tower(g,f,5,s+26,2.4,6.6,1.6,0,m,.37,.69),c.tower(g,f,s+26,s+43,.81,.81,0,1,m,.6,.16),c.tower(g,f,s+43,s+44,.41,.41,0,4,.32,.71,1,!1),c.tower(g,f+5.88,4,s+12,.53,.291,0,2,m,.6,1,!1),c.tower(i,f+4.622*t,s+.52,s+1.09,33.4,.15,0,2,m,.44,1,!1),c.tower(i,f+4.476*t,s+6.82,s+7.16,33.4,.16,0,2,m,.56,1,!1);for(let d=0;d<8;d++){let l=i-32+d*8,n=s+6.66,e=s+2.39,o=f+t*3.93,a=[l,n,o],p=[l+.91,n,o],w=[l+7.23,e,o],x=[l+6.32,e,o];c.quad(x,w,p,a,1,m,.5,1,6),c.quad(a,p,w,x,1,m,.5,1,6)}for(let d of[-1,1]){let l=f+d*4.18,n=s+22.6,e=[g,n,l],o=[g+t*.91,n,l],a=[i+t*4.73,s+7.73,l],p=[i+t*3.11,s+7.73,l];c.colliders.push({beam:[(e[0]+o[0])*.5,n,l,(a[0]+p[0])*.5,s+7.73]}),c.quad(e,o,a,p,1,m,.61,1,35),c.quad(p,a,o,e,1,m,.61,1,35);for(let w=0;w<4;w++){let x=9+w*5.7;c.tower(i+t*x,l,s+7.63,s+7.77+(x-3)*.51,.167,.167,0,1,m,.38)}}}}function Be(c,h,r,s,f){let i=s<0?86+f*17:59+f*11,m=s>0?.159:.534;function t(g,d,l,n,e,o=m,a=0){let w=(x,y,k)=>[h+a+Math.cos(x*Math.PI*2/20)*y,k,r-Math.sin(x*Math.PI*2/20)*y];for(let x=0;x<20;x++){let y=w(x,l,g),k=w(x+1,l,g),T=w(x,n,d),S=w(x+1,n,d);c.quad(y,k,S,T,e,o,.338,2*Math.PI*l/20,d-g),c.quad(T,S,[h+a,d,r],[h+a,d,r],1,m,.43,4,4),g>6&&c.quad(k,y,[h+a,g,r],[h+a,g,r],1,m,.31,4,4)}c.colliders.push({x:h+a,z:r,y:g,top:d,w:l,d:l,scale:n/l,round:!0})}t(0,4.1,21,21,1),t(4.1,5,21,20,2),t(5,11,20,14,1),t(11,i-16,14,8,0);for(let g=0;g<4;g++){let d=g*_e/2-.121,l=h+Math.sin(d)*10,n=r+Math.cos(d)*10;c.tower(l,n,10,i-9,1.87,1.87,.53,1,m,.43,.69),c.tower(l+1.79*Math.sin(d),n+1.79*Math.cos(d),11,i-12,.39,.39,0,2,m,.33,1,!1)}if(t(i-16,i-8,9,23,1),t(i-8,i-6.87,23,24,2),t(i-6.87,i+3,23.91,22,0),t(i+3,i+4.06,22.43,23,2),t(i+4.06,i+7,23,19,1),t(i+7,i+8,19,17,2),t(i+8,i+24,11,9,0),t(i+24,i+26,16,15,1),t(i+26,i+27,15,14,2),t(i+27,i+33,14,6,0),t(i+33,i+62,4.38,1.29,1),c.tower(h,r,i+62,i+87,.714,.714,0,1,m,.12,.19),c.tower(h,r,i+87,i+89,.69,.69,0,4,.34,.73,1,!1),f===2){c.tower(h,r+3.1,-.07,5.5,23,27,4.47,1,m,.69),c.tower(h,r+3.1,5.5,6.17,23,27,4.29,2,m,.42),c.tower(h,r+18,6.11,21.5,19,8,1.91,0,m,.76,.93),c.tower(h,r+18,21.5,24.38,21.28,9.23,1.43,1,m,.83),oe(c,1,h,8,r+26.12,12,11,m,4,!1);for(let g of[-1,1])c.tower(h+g*16.8,r+26.086,6.1,22.6,.38,.38,0,2,m,.2,1,!1)}}function it(c,h,r){let{x:s,z:f,w:i,d:m,top:t}=h,g=Y(9182+r*5521),d=g(),l=g(),n=1.3+2.6*g(),e=(a,p,w,x,y,k,T=d,S=0,v=0)=>c.tower(s+S,f+v,a,a+p,w,x,y,k,T,l,1,!1),o=r%3===0;if(r%2)for(let a of[-1,1]){let p=a*(i-.24);for(let w of[-.6,0,.6])e(t*.09,t*.84,.51,.47,.12,1,d,p,w*(m-n)),e(t*.13,t*.76,.046,.128,0,2,.29,p+.523*a,w*(m-n))}e(-.1,2.9,i,m,1,1),e(1.91,.16,i+.035,m+.035,1,2),e(2.81,4.14,i-.53,m-.5,n,0),e(6.91,.58,i,m,n,1),e(7.46,t-9.17,i-.2,m-.2,n,0);for(let a=10.4;a<t-4;a+=o?4.7:11.35+r%4)e(a,.38,i+.08,m+.08,n,1),e(a+.38,.055,i+.13,m+.13,n,2);for(let a of[-1,1]){for(let p of[-1,1]){let w=a*(i-n-1.42),x=p*(m-.18);e(6.2,t-7.5,1.02,.37,.09,1,d,w,x),r%3&&e(10,t-16,.065,.09,0,2,d,w,x+p*.39)}for(let p=0;p<4;p++){let w=(p-1.5)*(m-n)*.41;e(3,t-4,.26,.23,.04,1,d,a*(i-.12),w)}if(r%2===0)for(let p=0;p<7;p++)e(.64,.55,.47,.74,.13,1,d,a*i,(p-3)*2.65)}e(t-1.73,1.3,i,m,n,1),e(t-.41,.11,i,m,n,2),e(t-.3,.3,i-.5,m-.5,n,1);for(let a of[-1,1])for(let p of[-1,1])e(t,.19,.16,.16,0,4,.34,(i-n-1)*a,(m-1)*p);for(let a=0;a<5;a++){e(t,.24,1.03,m*.43,.21,1,d,(a-2)*2.42,0);for(let p=0;p<8;p++)e(t+.24,.055,.87,.09,0,1,.1,(a-2)*2.42,(p-3.5)*m*.095)}if(r%3!==1){let a=t*(r%2?.68:.48),p=Math.sign(-s);oe(c,p,s+p*(i+.25),a,f,Math.min(m*.75,12),7.4,d,r%6,!0)}}function st(c,h,r,s,f){let i=new fe;if(s&&c===0&&h===0&&je.forEach((m,t)=>it(i,m,t)),s&&c===0&&h===0)for(let m of[-1,1]){let t=m*251,g=m>0?65:41,d=(l,n,e,o,a,p)=>i.tower(l,t,n,n+o,e,a,0,p,.37,.45,1,!1);d(0,g,306,2.29,4.14,1),d(0,g+.42,306,.21,4.29,2),d(0,g+2.35,306,.69,3.98,1);for(let l of[-108,108]){d(l,-.2,6,6,6,1);for(let n of[-3.45,3.45])d(l+n,4,1.9,g+73,4,1),d(l+n,g+77,1.92,.74,4.01,2);d(l,g+73,5.3,1.4,4,1);for(let n of[-1,1])for(let e=0;e<13;e++){let o=l+n*(18+e*6.4),a=l+n*3.58,p=g+73-e*.89;i.quad([a-.26,p,t],[o-.26,g+3,t],[o+.26,g+3,t],[a+.26,p,t],1,.5,.5,1,108),i.quad([a+.26,p,t],[o+.26,g+3,t],[o-.26,g+3,t],[a-.26,p,t],1,.5,.5,1,108)}}}for(let m=c*L-2;m<=c*L+2;m++){if(m===0){if(!s)for(let t=h*L-2;t<=h*L+2;t++)ot(i,t);continue}for(let t=h*L-2;t<=h*L+2;t++){let g=t*X;if(!s&&Math.abs(m)===1){if(t===-31){Be(i,B(g)+m*66,g,m,2);continue}if(Math.abs(g+1788)<99)continue;if(t===-7&&m>0||t===-16&&m<0){Be(i,B(g)+m*X,g,m,1);continue}}let d=Math.imul(m,668265261)^Math.imul(t,461845907)^r,l=Y(Math.imul(d^d>>>16,2246822507)),n=m*X+B(g)+(l()-.5)*5;(!s||Math.hypot(n,g)>276)&&tt(i,m,t,n,g,l,f)}}return i}function at(c,h,r){if(c.beam){let[a,p,w,x,y]=c.beam,k=x-a,T=y-p,S=h.x-a,v=h.y-p,b=le((S*k+v*T)/(k*k+T*T));return(S-b*k)**2+(v-b*T)**2+(h.z-w)**2<=(r+.46)**2}let{x:s,z:f,y:i,top:m,w:t,d:g,cut:d,scale:l}=c;if(h.y<i-r||h.y>m+r)return!1;let n=1+(l-1)*le((h.y+(l>1?r:-r)-i)/(m-i));if(c.round)return(h.x-s)**2+(h.z-f)**2<=(t*n+r)**2;let e=Math.abs(h.x-s)-t*n,o=Math.abs(h.z-f)-g*n;return e>r||o>r||e+o>Math.SQRT2*r-d*n?!1:Math.max(0,e)**2+Math.max(0,o)**2<=r*r}function mt(c,h=7235,{arena:r=!1,night:s=!1}={}){let f=new H;c.add(f);let i=c.fog;c.fog=new Me(s?1524057:13339027,.0033);let m=new ze(11652863,10783412,1.63),t=new ce(16759674,3.98);t.position.copy(Le).multiplyScalar(5);let g=new ce(10275071,1.32);g.position.set(1,1,1),s&&(m.color.set(7447004),m.groundColor.set(4089483),t.color.set(12447743),t.intensity=2.8,g.color.set(16475746),g.intensity=.72),f.add(m,t,g);let d={night:{value:s?1:0},sunlight:{value:Le},tick:{value:0},noiseMap:{value:Ze(h)},office:{value:Xe(h)},signage:{value:Ye()},distant:{value:He(h)}},l=new E({uniforms:d,vertexShader:Je,fragmentShader:$e}),n=new O(new Pe(2,2,2),new E({uniforms:d,vertexShader:Ke,fragmentShader:Qe,side:ge,depthWrite:!1}));n.frustumCulled=!1,n.renderOrder=10;let e=Fe(d,Ie,me+Ee),o=e.water,a=De(d,h,{arena:r,channel:B,night:s});f.add(n,o,a.mesh);let p=new Map,w=1/0,x=1/0;function y(v,b){for(let[u,M]of p)Math.max(Math.abs(M.i-v),Math.abs(M.j-b))>_&&(M.mesh.geometry.dispose(),f.remove(M.mesh),e.reflection.remove(M.mirror),p.delete(u));for(let u=v-_;u<=v+_;u++)for(let M=b-_;M<=b+_;M++){let C=u+":"+M,P=p.get(C);if(!P){let q=st(u,M,h,r,s),z=new O(q.geometry(),l),R=new O(z.geometry,l);R.scale.y=-1,f.add(z),e.reflection.add(R),P={i:u,j:M,mesh:z,mirror:R,colliders:q.colliders},p.set(C,P)}P.mirror.visible=Math.max(Math.abs(u-v),Math.abs(M-b))<2}}function k(v,b){d.tick.value=b,a.update(v,b),o.position.set(v.x,0,v.z);let u=Math.round((v.x-B(v.z))/U),M=Math.round(v.z/U);r&&Number.isFinite(w)||(w!==u||x!==M)&&(y(u,M),w=u,x=M)}function T(v,b=2.41){let u=(v.x-B(v.z))/U,M=v.z/U;for(let C of p.values())if(!(Math.abs(u-C.i)>.754+b/U||Math.abs(M-C.j)>.599+b/U)){for(let P of C.colliders)if(at(P,v,b))return!0}return!1}function S(){for(let{mesh:v}of p.values())v.geometry.dispose();p.clear(),a.dispose();for(let v of[n,o])v.geometry.dispose(),v.material.dispose();l.dispose(),e.dispose();for(let{value:v}of Object.values(d))v?.isTexture&&v.dispose();c.remove(f),c.fog=i}return k(new re,0),{update:k,height:()=>0,collide:T,trafficContact:a.contact,points:Oe.map(v=>v.slice()),dispose:S}}export{mt as buildSurface,B as channel};
