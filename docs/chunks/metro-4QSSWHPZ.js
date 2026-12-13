import{C as K,Ca as F,G as N,K as Q,L as Z,M as J,N as $,Oa as ae,T as ee,Ta as G,V as te,ba as I,c as V,d as W,ea as oe,h as z,ha as ie,n as H,oa as ne,p as X,pa as re,t as Y,xa as se}from"./chunk-YRTYNUEU.js";var fe=[[0,26,-129],[-34,37,-249],[-60,53,-375],[-50,48,-493],[-18,34,-626],[24,24,-748],[48,28,-874],[45,42,-996],[5,57,-1132],[-33,61,-1260],[-60,47,-1376],[-47,32,-1518],[-15,21,-1656],[0,18,-1788]],de=Math.PI,R=57,P=5,E=R*P,C=2,ce=new N(-.052,.217,-1).normalize(),_=i=>Math.max(0,Math.min(1,i));function S(i){let r=0,n=0;for(let[t,,e]of fe){if(i>=e)return r+(t-r)*_((i-n)/(e-n));r=t,n=e}return r}function D(i){let r=i|0;return()=>(r=Math.imul(r,1664525)+1013904223>>>0)/4294967296}function U(i,r,n){let t=document.createElement("canvas");t.width=i,t.height=r,n(t.getContext("2d"));let e=new ne(t);return e.wrapS=e.wrapT=z,e.anisotropy=4,e}function he(i){return U(1024,1024,r=>{let n=D(i),t=(e,o,s,a,f,d,c)=>{r.fillStyle="rgb("+(e|0)+","+(o|0)+","+(s|0)+")",r.fillRect(a,f,d,c)};t(0,0,33,0,0,1024,1024);for(let e=0;e<1024;e+=64){let o=n()>.42,s=0;for(let a=0;a<1024;a+=32){(a===0||n()>.68)&&(s=o&&n()>.5?47+n()*185:0);let f=130+n()*117;t(0,0,160,a,e,32,1),t(0,0,81,a,e+3,32,5),t(16,0,115,a,e+10,32,7),t(f,0,20,a+1,e+18,29,43);let d=s*(.82+.18*n()),c=20+Math.floor(n()*20),h=n()>.67?26+Math.round(n()*18):19;t(f*.93,d,c,a+1,e+h,29,59-h),t(253,d*1.35,120,a+4,e+h,23,2),t(f,d*.78,c,a+1,e+37,29,22),n()>.51&&t(36,d*.13,44,a+n()*17,e+43,7+n()*10,16),n()>.7&&t(11,0,122,a+14,e+16,2,47),t(0,0,133,a+30,e+1,1,62)}}})}function me(){return U(1024,1024,i=>{let r=[["APOGEE","FLIGHT SYSTEMS","09"],["SOLARA","SOLAR ENERGY","\uFF0B"],["STRATA","HELIOS GROUP","23"],["NOVA","AFTER DARK","\u2206"],["PORT","NORTH TERMINAL","04"],["KAI","AIR LINES","\u2197"],["ORBIT","OPEN SERIES","27"],["ATLAS","LOGISTICS","12"]];i.fillStyle="#101010",i.fillRect(0,0,1024,1024);for(let n=0;n<8;n++){let[t,e,o]=r[n];i.save(),i.translate(n%2*512,(n>>1)*256),n%3===0&&(i.fillStyle="#dddddd",i.fillRect(3,3,506,250)),i.fillStyle=n%3===0?"#131313":"#ffffff",i.fillRect(28,26,451,4),i.fillRect(28,225,451,4),i.font="900 italic 93px Arial,sans-serif",i.fillText(t,23,144,445),i.font="bold 24px sans-serif",i.fillText(e,30,194),i.font="bold 37px monospace",i.fillText(o,425,200);for(let s=0;s<20;s++)i.fillRect(30+7*s,42,s%3===0?5:2,13);i.restore()}})}function ve(i){let r=D(i),n=new Uint8Array(256*256);for(let e=0;e<n.length;e++)n[e]=r()*255;let t=new oe(n,256,256,Y);return t.magFilter=H,t.minFilter=X,t.generateMipmaps=!0,t.wrapS=t.wrapT=z,t.needsUpdate=!0,t}function ue(i){return U(4096,256,r=>{let n=D(i);r.fillStyle="black",r.fillRect(0,0,4096,256);for(let t=0;t<3;t++){r.fillStyle=["#4d4d4d","#999999","#eeeeee"][t];let e=0;for(;e<4096;){let o=4+n()*(12+7*t),s=(.25+n()**3)*[176,110,66][t];r.fillRect(e,256-s,o,s),r.fillRect(e+o*.16,256-s*1.13,o*.68,s*.18),n()>.63&&r.fillRect(e+o*.6,256-s*1.35,1,s*.3),e+=o+n()*2}}})}var j=`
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
`,pe=`
 varying vec3 ray;
 void main(){
  ray=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
  gl_Position=p.xyww;
 }
`,we=j+`
 varying vec3 ray;
 void main(){
  vec3 d=normalize(ray);
  vec3 c=skyColor(d);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
 }
`,O=class{constructor(){this.p=[],this.n=[],this.uv=[],this.data=[],this.index=[],this.colliders=[]}quad(r,n,t,e,o,s,a,f,d){let c=n[0]-r[0],h=n[1]-r[1],p=n[2]-r[2],l=e[0]-r[0],m=e[1]-r[1],w=e[2]-r[2],v=h*w-p*m,g=p*l-c*w,b=c*m-h*l,u=1/(Math.sqrt(v*v+g*g+b*b)||1),M=this.p.length/3;this.p.push(...r,...n,...t,...e);for(let T=0;T<4;T++)this.n.push(u*v,u*g,u*b),this.data.push(o,s,a);this.uv.push(0,0,f,0,f,d,0,d),this.index.push(M,M+1,M+2,M,M+2,M+3)}tower(r,n,t,e,o,s,a,f,d,c,h=1,p=!0){let l=r-o,m=r+o,w=n-s,v=n+s,g=a>0?[[l+a,v],[m-a,v],[m,v-a],[m,w+a],[m-a,w],[l+a,w],[l,w+a],[l,v-a]]:[[l,v],[m,v],[m,w],[l,w]];p&&this.colliders.push({x:r,z:n,y:t,top:e,w:o,d:s,cut:a,scale:h});let b=[];for(let u=0;u<g.length;u++){let[M,T]=g[u],[y,x]=g[(u+1)%g.length],k=[r+(M-r)*h,e,n+(T-n)*h],q=[r+(y-r)*h,e,n+(x-n)*h],A=Math.sqrt((M-y)**2+(T-x)**2);this.quad([M,t,T],[y,t,x],q,k,f,d,c,A,e-t),b.push(k)}b.length===4?this.quad(...b,1,d,c,o*2,s*2):(this.quad(b[0],b[1],b[4],b[5],1,d,c,o*2,s*2),this.quad(b[1],b[2],b[3],b[4],1,d,c,a,s*2),this.quad(b[7],b[0],b[5],b[6],1,d,c,a,s*2)),t>4&&f===1&&this.quad([l,t,v],[l,t,w],[m,t,w],[m,t,v],1,d,c,s*2,o*2)}geometry(){let r=new te;for(let[n,t,e]of[["position",this.p,3],["normal",this.n,3],["uv",this.uv,2],["finish",this.data,3]])r.setAttribute(n,new ee(t,e));return r.setIndex(this.index),r.computeBoundingSphere(),r}},ge=`
 attribute vec3 finish;
 varying vec3 worldPos,wallNormal,info;
 varying vec2 tile;
 void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  worldPos=p.xyz;wallNormal=normal;info=finish;tile=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
 }
`,xe=j+`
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
`,ye=`
 varying vec3 p;
 void main(){
  vec4 pos=modelMatrix*vec4(position,1.);
  p=pos.xyz;
  gl_Position=projectionMatrix*viewMatrix*pos;
 }
`,Me=j+`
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
`;function B(i,r,n,t,e,o,s,a,f,d){let c=(h,p)=>d?[n,t+s*p,e-r*h*o]:[n+r*h*o,t+s*p,e];i.quad(c(-1,0),c(1,0),c(1,1),c(-1,1),3,a,f,1,1)}function be(i,r,n,t,e,o){let s=r<0?-1:1,a=Math.abs(r)===1,f=a?31+o()**1.66*141:19+o()**1.275*243,d=13+o()*9,c=14+o()*10,h=o(),p=o(),l=o()>.32?2+o()*(Math.min(d,c)-4):0,m=f>95&&o()<.72,w=m?.62+o()*.21:1,v=5.28+Math.floor(o()*6)*2.12;if(i.tower(t,e,-.08,v,d+3,c+2,1.7,1,p,h),i.tower(t,e,v,f*w,d,c,l,0,p,h),m){let x=.59+o()*.25;i.tower(t,e,f*w,f,d*x,c*x,l*x,0,p,h*.77,.85),a&&i.tower(t,e,f*w-.82,f*w+.32,d+.27,c+.27,l,2,p,h,1,!1)}if(h>.46){let x=Math.min(d,c)*.57;if(i.tower(t,e,f,f+3.8,x,x,0,1,p,h),h>.64){let k=f+7+o()*32;i.tower(t,e,f+3.8,k,.75,.75,0,1,p,h,.23),i.tower(t,e,k,k+.91,.47,.47,0,4,.34,h,1,!1)}}if(!a)return;let g=t-s*d,b=e+c,u=f*w+.027,M=Math.max(.56,Math.min((d-l)*.22,2.1)),T=t-s*(d-l-M*.93);i.tower(T,b+.51,v,u,M,1.07,0,1,p,h),i.tower(T,b+1.67,v+1.31,u-.68,M*.33,.117,0,2,p,h,1,!1);let y=Math.min(Math.max(v+1,.57*u),v+8+o()*45);if(n%3!==1&&c-l>4){let x=Math.min(c-l-.6,9.5);i.tower(g-s,e,y-.46,y+x+.46,1.19,x+.61,0,1,p,h),B(i,-s,g-s*2.236,y,e,x,x,p,Math.floor(o()*8),!0)}else if(d-l>4){let x=Math.min(d-l-.7,8);B(i,1,t,y,b+.092,x,x,p,Math.floor(o()*8),!1)}if(o()>.36)for(let x=0;x<2;x++){let k=v+(u-v)*(.22+.39*x);i.tower(t,e,k,k+1.26,d+1.05,c+1.05,l,1,p,h),i.tower(t,e,k+.15,k+.56,d+1.147,c+1.147,l,2,p,h,1,!1)}i.tower(g-s*2.5,e,-.09,3.8,4.2,c+3,.94,1,p,h),i.tower(g-s*6.75,e,2.78,3.36,.18,c+2.55,0,2,.157,h,1,!1);for(let x of[-1,1]){let k=g-s*5.91,q=e+x*(c+1.06);i.tower(k,q,3.8,6.45,.419,.419,0,1,p,h),i.tower(k,q,6.45,7.53,.39,.39,0,2,.611,h,1,!1)}}function Te(i,r){let t={[-5]:74,[-12]:61,[-18]:95,[-26]:72}[r];if(!t)return;let e=r*R,o=S(e),s=r%2===0?.563:.114;i.tower(o,e,t,t+2.7,51,4.6,1.3,1,s,.5),i.tower(o,e,t+2.7,t+6.6,48,3.8,1,0,s,.4),i.tower(o,e,t+6.6,t+7.86,49,4.41,1.36,1,s,.52);for(let a of[-1,1]){let f=o+a*32.4;i.tower(f,e,0,t+11,3.81,5.86,1.71,1,s,.69),i.tower(f,e,5,t+26,2.4,6.6,1.6,0,s,.37,.69),i.tower(f,e,t+26,t+43,.81,.81,0,1,s,.6,.16),i.tower(f,e,t+43,t+44,.41,.41,0,4,.32,.71,1,!1),i.tower(f,e+5.88,4,t+12,.53,.291,0,2,s,.6,1,!1),i.tower(o,e+4.622*a,t+.52,t+1.09,33.4,.15,0,2,s,.44,1,!1),i.tower(o,e+4.476*a,t+6.82,t+7.16,33.4,.16,0,2,s,.56,1,!1);for(let d=0;d<8;d++){let c=o-32+d*8,h=t+6.66,p=t+2.39,l=e+a*3.93,m=[c,h,l],w=[c+.91,h,l],v=[c+7.23,p,l],g=[c+6.32,p,l];i.quad(g,v,w,m,1,s,.5,1,6),i.quad(m,w,v,g,1,s,.5,1,6)}for(let d of[-1,1]){let c=e+d*4.18,h=t+22.6,p=[f,h,c],l=[f+a*.91,h,c],m=[o+a*4.73,t+7.73,c],w=[o+a*3.11,t+7.73,c];i.colliders.push({beam:[(p[0]+l[0])*.5,h,c,(m[0]+w[0])*.5,t+7.73]}),i.quad(p,l,m,w,1,s,.61,1,35),i.quad(w,m,l,p,1,s,.61,1,35);for(let v=0;v<4;v++){let g=9+v*5.7;i.tower(o+a*g,c,t+7.63,t+7.77+(g-3)*.51,.167,.167,0,1,s,.38)}}}}function le(i,r,n,t,e){let o=t<0?86+e*17:59+e*11,s=t>0?.159:.534;function a(f,d,c,h,p,l=s,m=0){let v=(g,b,u)=>[r+m+Math.cos(g*Math.PI*2/20)*b,u,n-Math.sin(g*Math.PI*2/20)*b];for(let g=0;g<20;g++){let b=v(g,c,f),u=v(g+1,c,f),M=v(g,h,d),T=v(g+1,h,d);i.quad(b,u,T,M,p,l,.338,2*Math.PI*c/20,d-f),i.quad(M,T,[r+m,d,n],[r+m,d,n],1,s,.43,4,4),f>6&&i.quad(u,b,[r+m,f,n],[r+m,f,n],1,s,.31,4,4)}i.colliders.push({x:r+m,z:n,y:f,top:d,w:c,d:c,scale:h/c,round:!0})}a(0,4.1,21,21,1),a(4.1,5,21,20,2),a(5,11,20,14,1),a(11,o-16,14,8,0);for(let f=0;f<4;f++){let d=f*de/2-.121,c=r+Math.sin(d)*10,h=n+Math.cos(d)*10;i.tower(c,h,10,o-9,1.87,1.87,.53,1,s,.43,.69),i.tower(c+1.79*Math.sin(d),h+1.79*Math.cos(d),11,o-12,.39,.39,0,2,s,.33,1,!1)}if(a(o-16,o-8,9,23,1),a(o-8,o-6.87,23,24,2),a(o-6.87,o+3,23.91,22,0),a(o+3,o+4.06,22.43,23,2),a(o+4.06,o+7,23,19,1),a(o+7,o+8,19,17,2),a(o+8,o+24,11,9,0),a(o+24,o+26,16,15,1),a(o+26,o+27,15,14,2),a(o+27,o+33,14,6,0),a(o+33,o+62,4.38,1.29,1),i.tower(r,n,o+62,o+87,.714,.714,0,1,s,.12,.19),i.tower(r,n,o+87,o+89,.69,.69,0,4,.34,.73,1,!1),e===2){i.tower(r,n+3.1,-.07,5.5,23,27,4.47,1,s,.69),i.tower(r,n+3.1,5.5,6.17,23,27,4.29,2,s,.42),i.tower(r,n+18,6.11,21.5,19,8,1.91,0,s,.76,.93),i.tower(r,n+18,21.5,24.38,21.28,9.23,1.43,1,s,.83),B(i,1,r,8,n+26.12,12,11,s,4,!1);for(let f of[-1,1])i.tower(r+f*16.8,n+26.086,6.1,22.6,.38,.38,0,2,s,.2,1,!1)}}function ke(i,r,n){let t=new O;for(let e=i*P-2;e<=i*P+2;e++){if(e===0){for(let o=r*P-2;o<=r*P+2;o++)Te(t,o);continue}for(let o=r*P-2;o<=r*P+2;o++){let s=o*R;if(Math.abs(e)===1){if(o===-31){le(t,S(s)+e*66,s,e,2);continue}if(Math.abs(s+1788)<99)continue;if(o===-7&&e>0||o===-16&&e<0){le(t,S(s)+e*R,s,e,1);continue}}let a=Math.imul(e,668265261)^Math.imul(o,461845907)^n,f=D(Math.imul(a^a>>>16,2246822507)),d=e*R+S(s)+(f()-.5)*5;be(t,e,o,d,s,f)}}return t}function Se(i,r){let n=new O,e=[[-3.35,.49,-.13,.14],[-1.28,1.21,-.51,.713],[1.518,1.179,-.508,.694],[2.74,.714,-.361,.352]].map(([l,m,w,v])=>[[-m,w,l],[m,w,l],[m*.73,v,l],[-m*.73,v,l]]);for(let l=1;l<e.length;l++){let m=e[l-1],w=e[l];for(let v=0;v<4;v++){let g=(v+1)%4;n.quad(m[v],m[g],w[g],w[v],v===2&&l===1?1:0,.51,1,1,1)}}n.quad(...e[0].reverse(),2,.35,1,1,1),n.quad(...e.at(-1),0,.41,1,1,1);for(let l of[-1,1]){let m=l*.857;n.quad([m-.279,-.19,2.77],[m+.279,-.19,2.77],[m+.279,.23,2.77],[m-.279,.23,2.77],2,.37,1,1,1),n.quad([m-.279,.05,2.73],[m+.279,.05,2.73],[m+.037,.05,13.7],[m-.037,.05,13.7],3,.425,1,1,1),n.quad([m,-.179,2.75],[m,.247,2.75],[m,.052,13.7],[m,-.042,13.7],3,.42,1,1,1)}let o=new F({uniforms:i,vertexShader:`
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
  `,fragmentShader:j+`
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
  `,transparent:!0,depthWrite:!1,side:W,forceSinglePass:!0}),s=D(r^11127),a=98,f=new ie(n.geometry(),o,a);f.instanceMatrix.setUsage(K),f.frustumCulled=!1,f.renderOrder=-2;let d=[];for(let l=0;l<a;l++){let m=l%2===0?-1:1;d.push({dir:m,origin:s()*804,speed:20+s()*39,level:s(),scale:.53+s()*.55}),f.setColorAt(l,new J(s(),s(),0))}let c=new Q,h=(l,m)=>l-m*Math.floor(l/m+.5);return{mesh:f,update:(l,m)=>{for(let w=0;w<a;w++){let{dir:v,origin:g,speed:b,level:u,scale:M}=d[w],T=g+m*b*v;if(w<70){let y=w%14-6.5,x=l.z+h(y*R-l.z,R*14),k=l.x+h(T-l.x,804);c.position.set(k,81+31*u+v*6,x),c.rotation.y=-v*Math.PI/2}else{let y=l.z+h(T-l.z,804),x=S(y)+v*(21.1+u*3.47);c.position.set(x,18+u*57,y),c.rotation.y=Math.atan2(v*(S(y-8)-S(y+8)),-v*16)}c.scale.setScalar(M),c.updateMatrix(),f.setMatrixAt(w,c.matrix)}f.instanceMatrix.needsUpdate=!0}}}function qe(i,r,n){if(i.beam){let[m,w,v,g,b]=i.beam,u=g-m,M=b-w,T=r.x-m,y=r.y-w,x=_((T*u+y*M)/(u*u+M*M));return(T-x*u)**2+(y-x*M)**2+(r.z-v)**2<=(n+.46)**2}let{x:t,z:e,y:o,top:s,w:a,d:f,cut:d,scale:c}=i;if(r.y<o-n||r.y>s+n)return!1;let h=1+(c-1)*_((r.y+(c>1?n:-n)-o)/(s-o));if(i.round)return(r.x-t)**2+(r.z-e)**2<=(a*h+n)**2;let p=Math.abs(r.x-t)-a*h,l=Math.abs(r.z-e)-f*h;return p>n||l>n||p+l>Math.SQRT2*n-d*h?!1:Math.max(0,p)**2+Math.max(0,l)**2<=n*n}function Re(i,r=7235){let n=new Z;i.add(n);let t=i.fog;i.fog=new $(13339027,.0033);let e=new ae(11652863,10783412,1.63),o=new G(16759674,3.98);o.position.copy(ce).multiplyScalar(5);let s=new G(10275071,1.32);s.position.set(1,1,1),n.add(e,o,s);let a={sunlight:{value:ce},tick:{value:0},noiseMap:{value:ve(r)},office:{value:he(r)},signage:{value:me()},distant:{value:ue(r)}},f=new F({uniforms:a,vertexShader:ge,fragmentShader:xe}),d=new I(new re(2,2,2),new F({uniforms:a,vertexShader:pe,fragmentShader:we,side:V,depthWrite:!1}));d.frustumCulled=!1,d.renderOrder=10;let c=new I(new se(3400,3400).rotateX(-Math.PI*.5),new F({uniforms:a,vertexShader:ye,fragmentShader:Me,transparent:!0,depthWrite:!0}));c.renderOrder=-100;let h=Se(a,r);n.add(d,c,h.mesh);let p=new Map,l=1/0,m=1/0;function w(u,M){for(let[T,y]of p)Math.max(Math.abs(y.i-u),Math.abs(y.j-M))>C&&(y.mesh.geometry.dispose(),n.remove(y.mesh,y.mirror),p.delete(T));for(let T=u-C;T<=u+C;T++)for(let y=M-C;y<=M+C;y++){let x=T+":"+y,k=p.get(x);if(!k){let q=ke(T,y,r),A=new I(q.geometry(),f),L=new I(A.geometry,f);L.scale.y=-1,n.add(A,L),k={i:T,j:y,mesh:A,mirror:L,colliders:q.colliders},p.set(x,k)}k.mirror.visible=Math.max(Math.abs(T-u),Math.abs(y-M))<2}}function v(u,M){a.tick.value=M,h.update(u,M),c.position.set(u.x,0,u.z);let T=Math.round((u.x-S(u.z))/E),y=Math.round(u.z/E);(l!==T||m!==y)&&(w(T,y),l=T,m=y)}function g(u,M=2.41){let T=(u.x-S(u.z))/E,y=u.z/E;for(let x of p.values())if(!(Math.abs(T-x.i)>.754+M/E||Math.abs(y-x.j)>.599+M/E)){for(let k of x.colliders)if(qe(k,u,M))return!0}return!1}function b(){for(let{mesh:u}of p.values())u.geometry.dispose();p.clear(),h.mesh.dispose();for(let u of[d,c,h.mesh])u.geometry.dispose(),u.material.dispose();f.dispose();for(let{value:u}of Object.values(a))u?.isTexture&&u.dispose();i.remove(n),i.fog=t}return v(new N,0),{update:v,height:()=>0,collide:g,points:fe.map(u=>u.slice()),dispose:b}}export{Re as buildSurface};
