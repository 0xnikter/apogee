import{Da as St,E as Dt,G as ut,Ga as gt,P as Tt,Q as kt,Sa as Ft,X as dt,Xa as xt,Z as At,c as yt,fa as pt,h as bt,ia as vt,n as mt,q as wt,t as zt}from"./chunk-FOGOEDTM.js";var it=Math.PI*2,p=256,ot=3,I=768,qt=1280,at=new ut(.242,.301,-.929).normalize(),lt=c=>Math.min(1,Math.max(0,c));function ft(c){return c=lt(c),c*c*(3-2*c)}function ht(c){let v=c|0;return()=>(v=Math.imul(v,1664525)+1013904223>>>0)/4294967296}var Mt=[[8,26,-124],[42,37,-239],[24,47,-355],[-20,51,-472],[-54,40,-579],[-43,28,-712],[-2,22,-840],[34,33,-967],[68,47,-1084],[37,58,-1206],[-8,40,-1320],[-45,30,-1456],[-13,22,-1596],[18,16,-1728]];function ct(c){let v=0,A=0;for(let[y,,M]of Mt){if(c>=M)return v+(y-v)*lt((c-A)/(M-A));v=y,A=M}return v}function Ut(c){let A=ht(c),y=new Uint8Array(512*512*4),M=new Float32Array(512*512),G=1,b=0;for(let e=4;e<=512;e*=2){b+=G;let w=Float32Array.from({length:e*e},A);for(let C=0;C<512;C++){let U=C*e/512,j=U|0,R=ft(U-j),q=j*e,z=(j+1)%e*e;for(let f=0;f<512;f++){let u=f*e/512,S=u|0,_=(S+1)%e,N=ft(u-S),L=w[q+S]*(1-N)+w[q+_]*N,B=w[z+S]*(1-N)+w[z+_]*N,W=C*512+f;M[W]+=(L*(1-R)+B*R)*G,e===32&&(y[W*4+1]=Math.round(255*M[W]/b)),e===128&&(y[W*4+2]=Math.round(255*M[W]/b))}}G*=.72}for(let e=0;e<M.length;e++)y[e*4]=Math.round(255*M[e]/b),y[e*4+3]=Math.floor(A()*256);let g=new vt(y,512,512);return g.wrapS=g.wrapT=bt,g.magFilter=mt,g.minFilter=wt,g.generateMipmaps=!0,g.needsUpdate=!0,g}var jt=`
uniform sampler2D grain;
uniform vec3 sunAxis;
uniform float time;
vec3 air(vec3 d){
  float e=max(d.y,0.);
  float a=max(dot(d,sunAxis),0.);
  vec3 horizon=mix(vec3(.581,.277,.254),vec3(.964,.542,.238),a*a*a);
  vec3 zenith=mix(vec3(.025,.092,.164), vec3(.009,.028,.079),smoothstep(.15,.83,e));
  vec3 c=mix(zenith,horizon,exp(-e*6.7));
  c+=vec3(.312,.115,.043)*pow(a,13.)+vec3(.914,.493,.137)*pow(a,63.);
  return c;
}
`,_t=jt+`
varying vec3 direction;
void main(){
  vec3 d=normalize(direction);
  float e=max(.0,d.y), a=max(0.,dot(d,sunAxis));
  vec3 col=air(d);
  vec2 uv=d.xz/(e+.03);
  vec2 w=uv*vec2(.056,.18)+time*vec2(.00067,.00005);
  float cloud=texture2D(grain,w+texture2D(grain,w*.41).rg*.28).r;
  cloud+=.24*(texture2D(grain,w*3.).r-.48);
  float cirrus=smoothstep(.53,.73,cloud)*smoothstep(.04,.25,e);
  col=mix(col,vec3(1.,.74,.56),cirrus*(.29+.29*a));
  // A pale, distant crescent seen through the high atmosphere.
  vec3 moon=normalize(vec3(-.36,.409,-1.));
  vec2 delta=vec2(dot(d,normalize(cross(moon,vec3(0.,1.,0.)))),dot(d,normalize(cross(normalize(cross(moon,vec3(0.,1.,0.))),moon))))/.131;
  float r=dot(delta,delta);
  vec3 n=vec3(delta,sqrt(max(0.,1.-r)));
  float cres=max(0.,dot(n,normalize(vec3(1.,.14,-.38))));
  col+=vec3(.59,.532,.476)*cres*(.55+texture2D(grain,delta*.26).r)*(1.-smoothstep(.978,1.,r));
  // Distant ridges merge into the airborne dust at the outer tile boundary.
  vec2 axis=normalize(d.xz+vec2(.00001));
  for(int i=0;i<3;i++){
    float s=float(i);
    vec2 sampleUV=axis*(.53+s*.19)+s*.321;
    float peak=texture2D(grain,sampleUV).r*.29+texture2D(grain,sampleUV*4.4).r*.039-.062-s*.022;
    float ridge=(1.-smoothstep(peak-.002,peak+.002,d.y))*smoothstep(.007,.061,d.y);
    col=mix(col,mix(vec3(.26,.12,.17),vec3(.72,.248,.086),pow(a,3.)),ridge*(.2+.07*s));
  }
  col+=vec3(1.,.95,.644)*(1.-smoothstep(.061,.0625,length(d-sunAxis)))*3.;
  col+=vec3(.5,.201,.066)*exp(-length(d-sunAxis)*10.)*smoothstep(.003,.084,e);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`,Lt=jt+`
varying vec3 p;
varying vec3 N;
varying vec3 strata;
uniform sampler2D penumbra;
uniform vec2 shadowOrigin;
float shadowSample(vec2 uv,float h) {
  return smoothstep(-3.,12.,texture2D(penumbra,uv).r*255.-16.-h);
}
float visibility(vec2 uv,float y){
  const vec2 q=vec2(1.24,.41)/${I}.;
  float a=shadowSample(uv,y)*1.25;
  a+=shadowSample(uv+q,y)+shadowSample(uv-q,y);
  a+=shadowSample(uv+vec2(-q.y,q.x),y)+shadowSample(uv+vec2(q.y,-q.x),y);
  return 1.-a*.19047619;
}
void main(){
  vec3 rel=p-cameraPosition;
  float dist=length(rel);
  vec3 d=rel/max(.001,dist);
  vec3 n=normalize(N);
  vec2 st=p.xz+vec2(.814,.438)*p.y;
  vec4 coarse=texture2D(grain,st*.009);
  vec4 fine=texture2D(grain,st*.057);
  vec4 grit=texture2D(grain,st*.431);
  vec4 erosion=texture2D(grain,vec2(p.x+p.z,p.y*.18+coarse.g*3.)*.075);
  vec4 fractures=texture2D(grain,vec2(p.x-p.z,p.y*.41+fine.g)*.125+vec2(0.,grit.r*.065));
  float stone=strata.x,ao=strata.y;
  // Sloping mineral deposits with cross-cutting pale beds and darker seams.
  float height=p.y+p.x*.036+sin(p.z*.042)*1.25+coarse.g*4.8+fine.r*1.24+grit.r*.284;
  float layer=texture2D(grain,vec2(.38,height*.023)).b;
  float bed=sin(height*.597+coarse.b*3.2)+sin(height*.226);
  float gullies=min(1.,abs(erosion.b-.5)*8.+.09);
  float cracks=smoothstep(.03,.087,abs(fractures.r-.45)+max(.0,.526-erosion.b));
  float seam=smoothstep(.33,.51,layer);
  float line=smoothstep(.38,.74,sin(height*4.73+fine.r*3.6));
  float bands=mix(1.,seam,smoothstep(.16,.78,stone))*.15 + .85;
  vec3 rock=mix(vec3(.266,.055,.021),vec3(.816,.278,.078),smoothstep(-1.35,1.14,bed)*.41+layer*.59);
  rock=mix(rock,vec3(.9,.524,.245),smoothstep(1.21,1.84,bed)*.39);
  float farDetail=1.-smoothstep(83.,255.,dist);
  rock*=bands*(.63+.52*fine.r+.168*line*farDetail);
  rock*=mix(.78+.46*erosion.r,.481+.493*erosion.r+.184*cracks+.18*gullies,farDetail);
  // Thin bedding and narrow iron-rich deposits cut through the wider beds.
  float shale=sin(height*2.35+fine.g*4.8);
  float shelf=smoothstep(.57,.98,shale)*(1.-smoothstep(.97,1.,shale));
  float vein=smoothstep(.80,.99,cos(height*1.13+erosion.b*4.));
  rock*=1.+farDetail*(shelf*.23-vein*.31+.13*(fractures.b-.5));
  rock+=vec3(.14,.07,.029)*shelf*smoothstep(.38,.57,erosion.r)*farDetail;
  // Wind folds the fine ripples around larger crescents. Mipmapped grain
  // and a footprint filter prevent the bright crests from strobing at speed.
  float phase=p.x*1.64+p.z*4.46+coarse.g*41.+fine.b*5.7+sin(p.x*.62+fine.g*3.);
  float wave=sin(phase)+.26*sin(phase*2.+.91);
  float ripples=(1.-smoothstep(.6,2.7,fwidth(phase)))*(.31+.69*smoothstep(.32,.68,coarse.b));
  float grains=texture2D(grain,st*.032).a-.5;
  float relief=(.38*line+.25*seam+.39*gullies+.75*cracks+grit.r*1.29+.5*shelf-.23*vein)*stone*farDetail;
  relief+=(1.-stone)*(.32*wave*ripples+.23*grains+.54*grit.b)*farDetail;
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(relief)*a+dFdy(relief)*b;
  n=normalize(max(abs(det),.00001)*n-.062*sign(det)*grad);
  vec3 sand=mix(vec3(.421,.104,.028),vec3(1.056,.596,.288),coarse.r*.65+fine.g*.35);
  sand*=1.+wave*ripples*.132+grains*.42*farDetail;
  sand=mix(sand,sand*vec3(.44,.33,.31),smoothstep(.22,.41,grains)*.72);
  vec3 base=mix(sand,rock,stone)*strata.z;
  base*=.69+.38*coarse.r+.18*fine.b+(grit.r+grit.a-1.)*.37*farDetail;
  vec2 suv=(p.xz-p.y*sunAxis.xz/sunAxis.y-shadowOrigin)/${qt}.+.5;
  float lit=visibility(suv+(grit.rg-.5)*.0032,p.y+stone*5.);
  lit=mix(lit,1.,smoothstep(.397,.493,max(abs(suv.x-.5),abs(suv.y-.5))));
  float diff=max(dot(n,sunAxis)+.105+(fine.r-.5)*.24,0.);
  vec3 bounce=vec3(.192,.259,.488)*(.56+.58*max(.0,n.y))+vec3(.158,.103,.072)*max(.0,1.-n.y);
  vec3 direct=vec3(2.,1.52,1.01)*diff*lit;
  vec3 col=base*(bounce+direct)*ao;

  float dust=1.-exp(-dist*.00186*exp(-max(.0,p.y)*.0046));
  dust*=.47+.53*smoothstep(25.,260.,dist);
  float haze=mix(dust,1.,smoothstep(370.,740.,dist));
  col=mix(col,air(d),haze);

  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`;function Vt(){let c=new Uint8Array(I*I),v=new vt(c,I,I,zt);v.minFilter=v.magFilter=mt;let A=new Dt,y=I/qt,M=at.x/at.y,G=at.z/at.y;function b(g,e,w){c.fill(0),A.set(e,w);for(let C of g)for(let[U,j,R,q,z]of C.cast){let f=I*.5+(U-M*j-e)*y,u=I*.5+(R-G*j-w)*y,S=q*y,_=z*y,N=Math.floor(j+16);if(!(f+S<0||u+_<0||f-S>=I||u-_>=I))for(let L=Math.max(0,Math.ceil(u-_));L<=Math.min(I-1,u+_);L++){let B=(L-u)/_,W=Math.sqrt(1-B*B)*S,t=L*I+Math.max(0,Math.ceil(f-W)),a=L*I+Math.min(I-1,f+W);for(let o=t;o<=a;o++)c[o]<N&&(c[o]=N)}}v.needsUpdate=!0}return{texture:v,origin:A,refresh:b}}function Pt(c,v,A,y,M,G){let b=c*p,g=v*p,e=ht(A^Math.imul(c,303917)^Math.imul(v,713113)),w=[],C=[],U=[],j=[],R=[];function q(t,a,o,s,n,r){w.push(t,a,o),C.push(s,n,r)}function z(t,a,o,s=!0){let n=s?a:a+1;for(let r=0;r<o;r++)for(let i=0;i<a;i++){let l=t+r*n+i,d=t+r*n+(i+1)%n;U.push(l,l+n,d,d,l+n,d+n)}}let f=32;for(let t=0;t<=f;t++)for(let a=0;a<=f;a++){let o=b+a*p/f,s=g+t*p/f;q(o,M(o,s),s,0,1,1)}z(0,f,f,!1);function u(t,a,o,s,n,r){let i=w.length/3,l=M(t,a),d=[5,11,22][r],h=r===2?[[-.15,1.22],[.031,1.17],[.145,.98],[.21,.86],[.244,.862],[.278,.789],[.47,.779],[.491,.75],[.56,.761],[.588,.724],[.85,.702],[.914,.685],[.933,.711],[.978,.685],[1,.59],[1.019,.002]]:r===1?[[-.19,1.27],[.11,1.062],[.22,.854],[.64,.745],[.78,.681],[.909,.683],[.989,.56],[1,.003]]:[[-.67,1.27],[.67,.66],[1,.01]],V=e()*.401-.2,Z=.54+e()*.41,O=.63+e()*.54,T=e()*6.28,x=e()*6.28,D=r===2?.253*Math.sin(t+a):0,Y=Array.from({length:d},(F,k)=>{let m=(k+.38*e())*it/d,$=H=>Math.sign(H)*Math.pow(Math.abs(H),Z),E=.81+.154*e()+Math.sin(3*m+T)*.12+Math.sin(7*m+x)*.126;return[$(Math.cos(m))*E,$(Math.sin(m))*E,(e()-.5)*.043]}),P=l;for(let[F,k]of h){let m=l+n*F,$=k*(.959+.079*e()+D*Math.sin(F*5)),E=t+V*o*F;for(let[H,K,tt]of Y){let nt=E+o*H*($+e()*.051),rt=a+s*K*($+e()*.043),et=m+(tt+.026*H-.024*K+e()*.009)*n;F<=0&&(et=Math.min(P-(r===0?.81:4),et));let It=lt(.646+F*.58)*(.89+e()*.115);q(nt,et,rt,.82+.18*lt(F*10),It,O)}}if(z(i,d,h.length-1),r===0&&n<2.8)return;let X=Math.max(2,Math.ceil(n/Math.min(5,Math.max(1.4,s*.17)))),J=l-4,Q=t,st=1.18;for(let F=0;F<=X;F++){let k=F/X,m=1;for(;h[m][0]<k;)m++;let[$,E]=h[m-1],[H,K]=h[m],tt=(E+(K-E)*(k-$)/(H-$))*(1+D*Math.sin(k*5)),nt=l+n*k,rt=t+V*o*k;if(j.push([rt,nt,a,o*tt*.91,s*tt*.96]),F%2===0||F===X){let et=.5*(st+tt);R.push([.5*(Q+rt),a,J,nt,o*et,s*et]),Q=rt,J=nt,st=tt}}}function S(t,a,o,s,n,r){u(t,a,o,s,n,r);for(let i=0;i<(r===2?9:3);i++){let l=e()*it,d=.79+e()*.65,h=.1+e()*.26;u(t+Math.cos(l)*o*d,a+Math.sin(l)*s*d,o*h,s*h,Math.max(1.5,h*n*(.13+e()*.44)),0)}}function _(t,a,o){let s=(ct(o+52)-ct(o-52))/104,n=1/Math.sqrt(1+s*s),r=n*s,i=Math.sin(o*.03),l=66+i*9,d=a+43+i*5,h=40,V=17,Z=w.length/3,O=Array.from({length:V},(T,x)=>{let D=it*(x+.22*e())/V;return[Math.cos(D)*(.84+.19*e()),-Math.sin(D)*(.94+.28*e())]});for(let T=0;T<=h;T++){let x=(T/h-.5)*Math.PI*1.14,D=Math.sin(x),Y=Math.cos(x),P=12+9*D*D+1.61*Math.sin(x*7)+e()*1.34,X=l*D+5*i*Y,J=d*Y*(1+.127*i*D),Q=7.4*Math.sin(x*2.7)+3.4*i*Math.cos(x*4.15);for(let[m,$]of O){let E=P*m*(.91+.22*e()),H=X+D*E,K=Q+$*P*(.97+.16*e());q(t+H*n+K*r,J+Y*E,o-H*r+K*n,1,.789+m*Y*.19,.925)}let st=t+X*n+Q*r,F=o-X*r+Q*n,k=P*.91;R.push([st,F,J-k,J+k,k,k*1.23]);for(let m=-1;m<=1;m+=.25)j.push([st,J+m*k,F,k*Math.sqrt(1-m*m)*.98,k*Math.sqrt(1-m*m)*1.13])}z(Z,V,h);for(let T of[-1,1]){let x=t+T*l*n,D=o-T*l*r;S(x,D,26,34,a*.59+19,2),T*i>0&&S(x+T*21,D-11,28,49,a+43+i*26,2)}}for(let t of y)t.length===3?_(...t):S(...t,2);for(let t=0;t<10;t++){let a=b+e()*p,o=g+e()*p,s=14+e()*34,n=15+e()*34,r=18+125*Math.pow(e(),1.77),i=Math.abs(a-ct(o));o<164&&o>Mt.at(-1)[2]-223&&i<87+s*1.56||S(a,o,s,n,r,1)}let N=U.length;for(let t=0;t<28;t++){let a=b+e()*p,o=g+e()*p,s=e()**3*1.32+.25;Math.hypot(a-18,o+1728)<42||u(a,o,s,s*(.5+e()),s*(.5+e()*.72),0)}let L=p/f;for(let t=0;t<42;t++){let a=b+e()*p,o=g+e()*p;for(let s=0;s<8;s++){let n=a+(e()-.5)*12,r=o+(e()-.5)*6;if(n<b||n>=b+p||r<g||r>=g+p||Math.hypot(n-18,r+1728)<40)continue;let i=(n-b)/L,l=(r-g)/L,d=i%1,h=l%1,V=f+1,Z=Math.floor(l)*V+Math.floor(i),O=P=>w[(Z+P)*3+1],T=d+h<=1?O(0)*(1-d-h)+O(1)*d+O(V)*h:O(V+1)*(d+h-1)+O(1)*(1-h)+O(V)*(1-d),x=.055+e()**3*.36,D=w.length/3,Y=.36+.64*e();q(n+x*.16,T+x*.48,r,1,1,Y);for(let P=0;P<5;P++){let X=(P+e()*.32)*it/5;q(n+Math.cos(X)*x*1.2,T-x*.21,r+Math.sin(X)*x*.83,1,.43,Y),U.push(D,D+(P+1)%5+1,D+P+1)}}}let B=new At;return B.setAttribute("position",new dt(w,3)),B.setAttribute("geology",new dt(C,3)),B.setIndex(U),B.computeVertexNormals(),{mesh:new pt(B,G),cast:j,solids:R,mainIndices:N}}function Nt(c,v=1){let A=typeof v=="number"?v:[...String(v)].reduce((t,a)=>Math.imul(31,t)+a.charCodeAt(0)|0,0),y=Mt.map(t=>[...t]),M=Vt(),G=Ut(A),b={grain:{value:G},sunAxis:{value:at},time:{value:0},penumbra:{value:M.texture},shadowOrigin:{value:M.origin}},g=new gt({uniforms:b,vertexShader:`
    varying vec3 p;
    varying vec3 N;
    varying vec3 strata;
    attribute vec3 geology;
    void main(){
      p=position;N=normal;strata=geology;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,fragmentShader:Lt}),e=new pt(new St(3560,42,24),new gt({uniforms:b,side:yt,depthWrite:!1,vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,fragmentShader:_t}));e.frustumCulled=!1,e.renderOrder=-10,c.background=new Tt(15311989),c.fog=new kt(16230513,.00266);let w=new xt(16768438,3.55),C=new Ft(12639231,16751216,1.55),U=new xt(10142975,.92);w.position.copy(at).multiplyScalar(260),U.position.set(-6,.54,3),c.add(e,C,w,U);let j=ht(A)()*it;function R(t,a){let o=t-18,s=a+1728,n=ft((o*o+s*s-1444)/4840),r=t*.047+a*.087+1.4*Math.sin(t*.036+j)+.84*Math.sin(a*.039-t*.018),i=(Math.sin(r)+.26*Math.sin(2*r+.8))*(.48+2.2*ft((Math.abs(t-ct(a))-18)/74));return n*(Math.sin(.026*t+.016*a+j)*1.63+Math.sin(a*.038-.014*t)*1.29+Math.sin(t*.071+a*.051)*.5+Math.sin(a*.009)*2.12+i)}let q=new Map,z=new Map;function f(t){let a=t[0],o=t.length===3?t[2]:t[1],s=Math.floor(a/p)+"/"+Math.floor(o/p);q.has(s)||q.set(s,[]),q.get(s).push(t)}let u=ht(A^81297),S=[1,4,8,11].map(t=>y[t]);for(let t of S)f(t);for(let t of[-1,1])for(let a=20-u()*45;a>-1642;a-=49+u()*54){let o=21+u()*31,s=24+u()*23;if(S.some(([,,l])=>Math.abs(a-l)<53))continue;let n=39+u()*28,r=ct(a)+t*(o+n+.23*s),i=32+u()**1.6*104;f([r,a,o,s,i]),u()>.42&&f([r+.91*o*t,a+s*.68,o*.61,s*.76,i*(.45+u())])}let _=1/0,N=1/0;function L(t,a=0){b.time.value=a;let o=Math.floor(t.x/p),s=Math.floor(t.z/p);if(!(o===_&&s===N)){_=o,N=s;for(let[n,r]of z)Math.abs(r.x-o)<=ot&&Math.abs(r.z-s)<=ot||(c.remove(r.mesh),r.mesh.geometry.dispose(),z.delete(n));for(let n=o-ot;n<=o+ot;n++)for(let r=s-ot;r<=s+ot;r++){let i=n+"/"+r;if(z.has(i))continue;let l=Pt(n,r,A,q.get(i)||[],R,g);l.x=n,l.z=r,z.set(i,l),c.add(l.mesh)}for(let n of z.values()){let r=Math.max(Math.abs(n.x-o),Math.abs(n.z-s))<2;n.mesh.geometry.setDrawRange(0,r?1/0:n.mainIndices)}M.refresh(z.values(),(o+.5)*p,(s+.5)*p)}}function B({x:t,y:a,z:o},s=0){let n=Math.floor(t/p),r=Math.floor(o/p);for(let i=n-1;i<=n+1;i++)for(let l=r-1;l<=r+1;l++){let d=z.get(i+"/"+l);if(d){for(let[h,V,Z,O,T,x]of d.solids)if(!(a+s<Z||a-s>O||Math.abs(t-h)>T+s)&&((t-h)/(T+s))**2+((o-V)/(x+s))**2<=1)return!0}}return!1}function W(){c.remove(e,C,w,U),e.geometry.dispose(),e.material.dispose(),G.dispose(),g.dispose(),M.texture.dispose();for(let{mesh:t}of z.values())c.remove(t),t.geometry.dispose();z.clear()}return L(new ut,0),{points:y,height:R,update:L,collide:B,dispose:W}}export{Nt as buildSurface};
