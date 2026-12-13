import{Ca as pe,E as ze,G as he,M as Te,N as De,Oa as Fe,T as me,Ta as ve,V as Ae,ba as ue,c as Me,ea as de,h as ye,n as fe,q as be,t as we,za as Se}from"./chunk-YRTYNUEU.js";var re=Math.PI*2,S=256,K=3,q=768,ke=1280,Q=new he(.242,.301,-.929).normalize(),ce=c=>Math.min(1,Math.max(0,c));function ge(c){return c=ce(c),c*c*(3-2*c)}function le(c){let u=c|0;return()=>(u=Math.imul(u,1664525)+1013904223>>>0)/4294967296}var xe=[[8,26,-124],[42,37,-239],[24,47,-355],[-20,51,-472],[-54,40,-579],[-43,28,-712],[-2,22,-840],[34,33,-967],[68,47,-1084],[37,58,-1206],[-8,40,-1320],[-45,30,-1456],[-13,22,-1596],[18,16,-1728]];function ie(c){let u=0,M=0;for(let[v,,p]of xe){if(c>=p)return u+(v-u)*ce((c-M)/(p-M));u=v,M=p}return u}function Ie(c){let M=le(c),v=new Uint8Array(512*512*4),p=new Float32Array(512*512),N=1,k=0;for(let e=4;e<=512;e*=2){k+=N;let b=Float32Array.from({length:e*e},M);for(let L=0;L<512;L++){let V=L*e/512,j=V|0,C=ge(V-j),I=j*e,g=(j+1)%e*e;for(let d=0;d<512;d++){let m=d*e/512,w=m|0,U=(w+1)%e,P=ge(m-w),z=b[I+w]*(1-P)+b[I+U]*P,W=b[g+w]*(1-P)+b[g+U]*P,r=L*512+d;p[r]+=(z*(1-C)+W*C)*N,e===32&&(v[r*4+1]=Math.round(255*p[r]/k)),e===128&&(v[r*4+2]=Math.round(255*p[r]/k))}}N*=.72}for(let e=0;e<p.length;e++)v[e*4]=Math.round(255*p[e]/k),v[e*4+3]=Math.floor(M()*256);let y=new de(v,512,512);return y.wrapS=y.wrapT=ye,y.magFilter=fe,y.minFilter=be,y.generateMipmaps=!0,y.needsUpdate=!0,y}var qe=`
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
`,Ue=qe+`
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
`,_e=qe+`
varying vec3 p;
varying vec3 N;
varying vec3 strata;
uniform sampler2D penumbra;
uniform vec2 shadowOrigin;
float shadowSample(vec2 uv,float h) {
  return smoothstep(-3.,12.,texture2D(penumbra,uv).r*255.-16.-h);
}
float visibility(vec2 uv,float y){
  const vec2 q=vec2(1.24,.41)/${q}.;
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
  float relief=(.38*line+.25*seam+.39*gullies+.75*cracks+grit.r*1.29)*stone*farDetail;
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(relief)*a+dFdy(relief)*b;
  n=normalize(max(abs(det),.00001)*n-.062*sign(det)*grad);
  vec3 sand=mix(vec3(.421,.104,.028),vec3(1.056,.596,.288),coarse.r*.65+fine.g*.35);
  float wave=sin(p.x*2.39+p.z*5.37+coarse.r*68.+fine.g*8.);
  sand*=1.+wave*.108*(1.-smoothstep(34.,89.,dist));
  vec3 base=mix(sand,rock,stone)*strata.z;
  base*=.69+.38*coarse.r+.18*fine.b+(grit.r+grit.a-1.)*.37*farDetail;
  vec2 suv=(p.xz-p.y*sunAxis.xz/sunAxis.y-shadowOrigin)/${ke}.+.5;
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
`;function Le(){let c=new Uint8Array(q*q),u=new de(c,q,q,we);u.minFilter=u.magFilter=fe;let M=new ze,v=q/ke,p=Q.x/Q.y,N=Q.z/Q.y;function k(y,e,b){c.fill(0),M.set(e,b);for(let L of y)for(let[V,j,C,I,g]of L.cast){let d=q*.5+(V-p*j-e)*v,m=q*.5+(C-N*j-b)*v,w=I*v,U=g*v,P=Math.floor(j+16);if(!(d+w<0||m+U<0||d-w>=q||m-U>=q))for(let z=Math.max(0,Math.ceil(m-U));z<=Math.min(q-1,m+U);z++){let W=(z-m)/U,r=Math.sqrt(1-W*W)*w,t=z*q+Math.max(0,Math.ceil(d-r)),o=z*q+Math.min(q-1,d+r);for(let a=t;a<=o;a++)c[a]<P&&(c[a]=P)}}u.needsUpdate=!0}return{texture:u,origin:M,refresh:k}}function Ve(c,u,M,v,p,N){let k=c*S,y=u*S,e=le(M^Math.imul(c,303917)^Math.imul(u,713113)),b=[],L=[],V=[],j=[],C=[];function I(r,t,o,a,n,s){b.push(r,t,o),L.push(a,n,s)}function g(r,t,o,a=!0){let n=a?t:t+1;for(let s=0;s<o;s++)for(let i=0;i<t;i++){let l=r+s*n+i,f=r+s*n+(i+1)%n;V.push(l,l+n,f,f,l+n,f+n)}}let d=24;for(let r=0;r<=d;r++)for(let t=0;t<=d;t++){let o=k+t*S/d,a=y+r*S/d;I(o,p(o,a),a,0,1,1)}g(0,d,d,!1);function m(r,t,o,a,n,s){let i=b.length/3,l=p(r,t),f=[5,11,22][s],T=s===2?[[-.15,1.22],[.031,1.17],[.145,.98],[.21,.86],[.244,.862],[.278,.789],[.47,.779],[.491,.75],[.56,.761],[.588,.724],[.85,.702],[.914,.685],[.933,.711],[.978,.685],[1,.59],[1.019,.002]]:s===1?[[-.19,1.27],[.11,1.062],[.22,.854],[.64,.745],[.78,.681],[.909,.683],[.989,.56],[1,.003]]:[[-.67,1.27],[.67,.66],[1,.01]],G=e()*.401-.2,ee=.54+e()*.41,te=.63+e()*.54,_=e()*6.28,F=e()*6.28,D=s===2?.253*Math.sin(r+t):0,H=Array.from({length:f},(A,x)=>{let h=(x+.38*e())*re/f,B=R=>Math.sign(R)*Math.pow(Math.abs(R),ee),O=.81+.154*e()+Math.sin(3*h+_)*.12+Math.sin(7*h+F)*.126;return[B(Math.cos(h))*O,B(Math.sin(h))*O,(e()-.5)*.043]}),oe=l;for(let[A,x]of T){let h=l+n*A,B=x*(.959+.079*e()+D*Math.sin(A*5)),O=r+G*o*A;for(let[R,E,Z]of H){let ne=O+o*R*(B+e()*.051),se=t+a*E*(B+e()*.043),J=h+(Z+.026*R-.024*E+e()*.009)*n;A<=0&&(J=Math.min(oe-(s===0?.81:4),J));let je=ce(.646+A*.58)*(.89+e()*.115);I(ne,J,se,.82+.18*ce(A*10),je,te)}}if(g(i,f,T.length-1),s===0&&n<2.8)return;let X=Math.max(2,Math.ceil(n/Math.min(5,Math.max(1.4,a*.17)))),$=l-4,Y=r,ae=1.18;for(let A=0;A<=X;A++){let x=A/X,h=1;for(;T[h][0]<x;)h++;let[B,O]=T[h-1],[R,E]=T[h],Z=(O+(E-O)*(x-B)/(R-B))*(1+D*Math.sin(x*5)),ne=l+n*x,se=r+G*o*x;if(j.push([se,ne,t,o*Z*.91,a*Z*.96]),A%2===0||A===X){let J=.5*(ae+Z);C.push([.5*(Y+se),t,$,ne,o*J,a*J]),Y=se,$=ne,ae=Z}}}function w(r,t,o,a,n,s){m(r,t,o,a,n,s);for(let i=0;i<(s===2?9:3);i++){let l=e()*re,f=.79+e()*.65,T=.1+e()*.26;m(r+Math.cos(l)*o*f,t+Math.sin(l)*a*f,o*T,a*T,Math.max(1.5,T*n*(.13+e()*.44)),0)}}function U(r,t,o){let a=(ie(o+52)-ie(o-52))/104,n=1/Math.sqrt(1+a*a),s=n*a,i=Math.sin(o*.03),l=66+i*9,f=t+43+i*5,T=40,G=17,ee=b.length/3,te=Array.from({length:G},(_,F)=>{let D=re*(F+.22*e())/G;return[Math.cos(D)*(.84+.19*e()),-Math.sin(D)*(.94+.28*e())]});for(let _=0;_<=T;_++){let F=(_/T-.5)*Math.PI*1.14,D=Math.sin(F),H=Math.cos(F),oe=12+9*D*D+1.61*Math.sin(F*7)+e()*1.34,X=l*D+5*i*H,$=f*H*(1+.127*i*D),Y=7.4*Math.sin(F*2.7)+3.4*i*Math.cos(F*4.15);for(let[h,B]of te){let O=oe*h*(.91+.22*e()),R=X+D*O,E=Y+B*oe*(.97+.16*e());I(r+R*n+E*s,$+H*O,o-R*s+E*n,1,.789+h*H*.19,.925)}let ae=r+X*n+Y*s,A=o-X*s+Y*n,x=oe*.91;C.push([ae,A,$-x,$+x,x,x*1.23]);for(let h=-1;h<=1;h+=.25)j.push([ae,$+h*x,A,x*Math.sqrt(1-h*h)*.98,x*Math.sqrt(1-h*h)*1.13])}g(ee,G,T);for(let _ of[-1,1]){let F=r+_*l*n,D=o-_*l*s;w(F,D,26,34,t*.59+19,2),_*i>0&&w(F+_*21,D-11,28,49,t+43+i*26,2)}}for(let r of v)r.length===3?U(...r):w(...r,2);for(let r=0;r<10;r++){let t=k+e()*S,o=y+e()*S,a=14+e()*34,n=15+e()*34,s=18+125*Math.pow(e(),1.77),i=Math.abs(t-ie(o));o<164&&o>xe.at(-1)[2]-223&&i<87+a*1.56||w(t,o,a,n,s,1)}let P=V.length;for(let r=0;r<28;r++){let t=k+e()*S,o=y+e()*S,a=e()**3*1.32+.25;Math.hypot(t-18,o+1728)<42||m(t,o,a,a*(.5+e()),a*(.5+e()*.72),0)}let z=new Ae;return z.setAttribute("position",new me(b,3)),z.setAttribute("geology",new me(L,3)),z.setIndex(V),z.computeVertexNormals(),{mesh:new ue(z,N),cast:j,solids:C,mainIndices:P}}function Ce(c,u=1){let M=typeof u=="number"?u:[...String(u)].reduce((t,o)=>Math.imul(31,t)+o.charCodeAt(0)|0,0),v=xe.map(t=>[...t]),p=Le(),N=Ie(M),k={grain:{value:N},sunAxis:{value:Q},time:{value:0},penumbra:{value:p.texture},shadowOrigin:{value:p.origin}},y=new pe({uniforms:k,vertexShader:`
    varying vec3 p;
    varying vec3 N;
    varying vec3 strata;
    attribute vec3 geology;
    void main(){
      p=position;N=normal;strata=geology;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,fragmentShader:_e}),e=new ue(new Se(3560,42,24),new pe({uniforms:k,side:Me,depthWrite:!1,vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,fragmentShader:Ue}));e.frustumCulled=!1,e.renderOrder=-10,c.background=new Te(15311989),c.fog=new De(16230513,.00266);let b=new ve(16768438,3.55),L=new Fe(12639231,16751216,1.55),V=new ve(10142975,.92);b.position.copy(Q).multiplyScalar(260),V.position.set(-6,.54,3),c.add(e,L,b,V);let j=le(M)()*re;function C(t,o){let a=t-18,n=o+1728;return ge((a*a+n*n-1444)/4840)*(Math.sin(.026*t+.016*o+j)*1.63+Math.sin(o*.038-.014*t)*1.29+Math.sin(t*.071+o*.051)*.5+Math.sin(o*.009)*2.12)}let I=new Map,g=new Map;function d(t){let o=t[0],a=t.length===3?t[2]:t[1],n=Math.floor(o/S)+"/"+Math.floor(a/S);I.has(n)||I.set(n,[]),I.get(n).push(t)}let m=le(M^81297),w=[1,4,8,11].map(t=>v[t]);for(let t of w)d(t);for(let t of[-1,1])for(let o=20-m()*45;o>-1642;o-=49+m()*54){let a=21+m()*31,n=24+m()*23;if(w.some(([,,f])=>Math.abs(o-f)<53))continue;let s=39+m()*28,i=ie(o)+t*(a+s+.23*n),l=32+m()**1.6*104;d([i,o,a,n,l]),m()>.42&&d([i+.91*a*t,o+n*.68,a*.61,n*.76,l*(.45+m())])}let U=1/0,P=1/0;function z(t,o=0){k.time.value=o;let a=Math.floor(t.x/S),n=Math.floor(t.z/S);if(!(a===U&&n===P)){U=a,P=n;for(let[s,i]of g)Math.abs(i.x-a)<=K&&Math.abs(i.z-n)<=K||(c.remove(i.mesh),i.mesh.geometry.dispose(),g.delete(s));for(let s=a-K;s<=a+K;s++)for(let i=n-K;i<=n+K;i++){let l=s+"/"+i;if(g.has(l))continue;let f=Ve(s,i,M,I.get(l)||[],C,y);f.x=s,f.z=i,g.set(l,f),c.add(f.mesh)}for(let s of g.values()){let i=Math.max(Math.abs(s.x-a),Math.abs(s.z-n))<2;s.mesh.geometry.setDrawRange(0,i?1/0:s.mainIndices)}p.refresh(g.values(),(a+.5)*S,(n+.5)*S)}}function W({x:t,y:o,z:a},n=0){let s=Math.floor(t/S),i=Math.floor(a/S);for(let l=s-1;l<=s+1;l++)for(let f=i-1;f<=i+1;f++){let T=g.get(l+"/"+f);if(T){for(let[G,ee,te,_,F,D]of T.solids)if(!(o+n<te||o-n>_||Math.abs(t-G)>F+n)&&((t-G)/(F+n))**2+((a-ee)/(D+n))**2<=1)return!0}}return!1}function r(){c.remove(e,L,b,V),e.geometry.dispose(),e.material.dispose(),N.dispose(),y.dispose(),p.texture.dispose();for(let{mesh:t}of g.values())c.remove(t),t.geometry.dispose();g.clear()}return z(new he,0),{points:v,height:C,update:z,collide:W,dispose:r}}export{Ce as buildSurface};
