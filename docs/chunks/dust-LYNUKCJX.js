import{Da as Ht,E as Zt,G as yt,Ga as Dt,O as $t,P as jt,Q as Et,Sa as Yt,X as ft,Xa as Ut,Z as zt,a as wt,c as Ot,d as Rt,fa as Tt,h as Wt,ia as Ct,n as Pt,q as Xt,t as Qt}from"./chunk-FOGOEDTM.js";var{sin:G,cos:H,PI:it}=Math,at=2*it,K=11950644,X=15646866,Jt=16752424,Y=14240291,dt=3416874,Vt=2104870,A=6048068,pt=12480577,E=16770749,At=1795188,Nt=7600895,Q=16756820,Lt=[Y,At,Jt,10041412,1341561],qt=(...n)=>new yt(...n),z=(n,r,e,s,t)=>[n+G(s)*t,r,e+H(s)*t],kt=class{constructor(){wt(this,"xyz",[]);wt(this,"pigments",[]);wt(this,"indices",[]);wt(this,"extra",[])}point([r,e,s],t,i=0,d=0,u=1){let o=this.xyz.length/3,l=new jt(t);return this.xyz.push(r,e,s),this.pigments.push(l.r*u,l.g*u,l.b*u),this.extra.push(i,d),o}grid(r,e,s,t){this.indices.push(r,e,s,r,s,t)}face(r,e,s,t,i,d=0){let u=this.xyz.length/3;for(let o of[r,e,s,t])this.point(o,i,d);this.grid(u,u+1,u+2,u+3)}turn(r,e,s,t,i=24,d=0,u=at){for(let o=1;o<t.length;o++){let[l,f,x,w]=t[o],[p,M]=t[o-1],y=this.xyz.length/3;for(let g=0;g<=i;g++){let D=d+(u-d)*g/i,k=G(D),q=H(D);if(this.point([r+M*k,e+p,s+M*q],x,w,0,l>p?.8:1),this.point([r+f*k,e+l,s+f*q],x,w),g){let N=y+g*2;this.grid(N-2,N,N+1,N-1)}}}}beam(r,e,s,t,i=0,d=6,u=s){let o=qt(...r),l=qt(...e),f=l.clone().sub(o).normalize(),x=f.clone().cross(Math.abs(f.y)<.8?qt(0,1,0):qt(1,0,0)).normalize(),w=f.clone().cross(x),p=this.xyz.length/3;for(let M=0;M<d;M++){let y=M*at/d,g=x.clone().multiplyScalar(H(y)).addScaledVector(w,G(y));this.point(o.clone().addScaledVector(g,s).toArray(),t,i),this.point(l.clone().addScaledVector(g,u).toArray(),t,i);let D=p+2*M,k=p+2*((M+1)%d);this.grid(D,k,k+1,D+1)}for(let M=1;M<d-1;M++){let y=p+2*M;this.indices.push(p,y+2,y,p+1,y+1,y+3)}}mesh(r){let e=new zt;return e.setAttribute("position",new ft(this.xyz,3)),e.setAttribute("pigment",new ft(this.pigments,3)),e.setAttribute("effect",new ft(this.extra,2)),e.setIndex(this.indices),e.computeVertexNormals(),e.computeBoundingSphere(),new Tt(e,r)}};function ne(n){return new Dt({uniforms:n,side:Rt,vertexShader:`
    attribute vec3 pigment;
    attribute vec2 effect;
    uniform float time;
    varying vec3 color0, world, normal0;
    varying float lamp;
    void main(){
      vec3 p=position;
      float breeze=sin(2.4*time+p.z*1.7+p.x*.72)+.38*sin(4.3*time+p.x*2.15);
      p.y+=effect.y*breeze;
      p.x+=effect.y*.48*sin(3.1*time+p.z);
      color0=pigment; lamp=effect.x;
      normal0=mat3(modelMatrix)*normal;
      world=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,fragmentShader:`
    uniform sampler2D grain;
    uniform vec3 sunAxis;
    varying vec3 world,normal0,color0;
    varying float lamp;
    void main(){
      vec3 view=cameraPosition-world;
      float distance0=length(view);
      vec3 eye=view/max(.001,distance0);
      vec3 N=normalize(normal0);
      if(dot(N,eye)<0.) N=-N;
      float sun=max(0.,dot(N,sunAxis));
      vec2 uv=world.xz+world.y*vec2(.43,.88);
      vec4 fleck=texture2D(grain,uv*.053);
      float wash=texture2D(grain,vec2(world.x-world.z,world.y*.31)*.23).b;
      float scratch=1.-smoothstep(.021,.095,abs(fleck.b-.49)+max(.0,.48-wash));
      float streaks=texture2D(grain,vec2(world.x+world.z,world.y*.08)*.33).g;
      float patina=smoothstep(.43,.62,streaks)*smoothstep(.42,.64,wash);
      float relief=.53+.42*fleck.r+.44*wash-.2*scratch-.16*patina;
      vec3 light=mix(vec3(.48,.25,.175),vec3(.69,.75,.93),.5+.5*N.y);
      vec3 col=color0*relief*(light+vec3(2.04,1.35,.86)*sun);
      col*=mix(vec3(.82,.61,.53),vec3(1.),smoothstep(-2.,3.,world.y));
      float rim=pow(1.-clamp(dot(N,eye),0.,1.),3.);
      col+=vec3(.99,.53,.27)*rim*(.03+.22*sun);
      col+=vec3(1.,.72,.49)*pow(max(0.,dot(reflect(-sunAxis,N),eye)),24.)*.37;
      col+=color0*lamp;
      float haze=1.-exp(-distance0*.00205);
      vec3 air=mix(vec3(.55,.28,.22),vec3(1.,.53,.22),pow(max(0.,dot(-eye,sunAxis)),6.));
      gl_FragColor=vec4(mix(col,air,max(haze,smoothstep(290.,620.,distance0))),1.);
      #include <colorspace_fragment>
    }`})}function ae(n,r,e,s,t,i,d,u,o){let l=d+u,f=(x,w)=>{let p=t+(i-t)*x,M=G(x*it)*.92+G(w*it)*.72;return z(r,e-1.13*w-M+.11*G(8*it*x)*w,s,p,d+u*w)};for(let x=0;x<10;x++){let w=x===1||x===8?E:o;for(let y=0;y<5;y++){let g=n.xyz.length/3;for(let[D,k]of[[x,y],[x+1,y],[x+1,y+1],[x,y+1]])n.point(f(D/10,k/5),w,.12,.17*G(it*D/10)*k/5,.87+.13*H(D*1.85));n.grid(g,g+1,g+2,g+3)}let p=f(x/10,1),M=f((x+1)/10,1);n.beam(p,M,.045,Vt,0,4),n.face(p,M,[M[0],M[1]-.46,M[2]],[p[0],p[1]-.46,p[2]],w),x%3===0&&n.beam([M[0],M[1]-.47,M[2]],[M[0],M[1]-.64,M[2]],.071,Q,1.43)}for(let x of[t,i]){let[w,,p]=z(r,e,s,x,l);n.beam([w,e-11,p],[w,e-.57,p],.093,A),n.beam([w,e-.57,p],[w,e-.22,p],.123,Q,1.3),n.beam(z(r,e,s,x,d),[w,e-.57,p],.05,dt)}}function ie(n,r,e,s,t,i,d){let u=-i*1.05,o=Lt[d%Lt.length];n.turn(r,e,s,[[-7,t*1.08],[1.2,t*1.06,K],[1.5,t,A],[5.3,t*.99,dt],[5.45,t*1.11,A],[5.65,t*1.11,X],[5.84,t*1.09,Y],[5.9,t*1.08,Q,1.1],[6.06,t*1.05,E],[6.44,t*.87,K],[7.03,t*.83,X],[7.09,t*.8,A],[8.6,t*.78,At],[8.8,t*.91,dt],[9.1,t*.91,X],[9.38,t*.84,o],[9.56,t*.75,E],[10.49,t*.63,X],[11.3,t*.42,K],[11.53,t*.25,K],[11.54,.01,A]],32);for(let l=0;l<16;l++){let f=l*at/16;n.beam(z(r,e+7,s,f,.81*t),z(r,e+8.76,s,f,.79*t),.093,A),n.turn(r,e,s,[[7.23,.818*t],[7.57,.82*t,l%5===1?Nt:Q,l%5===1?1.31:.56]],2,f+.038,f+.26),l%2===0&&n.beam(z(r,e-.23,s,f,t*1.08),z(r,e+5.73,s,f,t*1.015),.35,X,0,7,.242)}for(let l=-1;l<2;l++){let f=u+l*.82;n.turn(r,e,s,[[.25,t*1.08],[.48,t*1.09,A],[4.52,t*1.02,Vt],[4.65,t*1.02,Q,1.5],[5.04,t*1.05,o]],8,f-.32,f+.32);for(let w=0;w<6;w++)n.turn(r,e,s,[[3.26+w*.18,t*1.065],[3.32+w*.18,t*1.065,A]],6,f-.31,f+.31);for(let w of[-1,1])n.beam(z(r,e,s,f+.31*w,t*1.1),z(r,e+4.8,s,f+.31*w,t*1.06),.14,K),n.beam(z(r,e+1,s,f+.31*w,t*1.105),z(r,e+2.55,s,f+.31*w,t*1.08),.1,Nt,1.28);for(let w=0;w<8;w++){let p=f-.28+w*.069;n.turn(r,e,s,[[.12,t*1.104],[2.99,t*1.068,w%2?A:dt],[3.14,t*1.073,pt]],2,p,p+.061)}n.turn(r,e,s,[[1.17,t*1.106],[1.28,t*1.106,o],[1.36,t*1.102,E]],10,f-.271,f+.271);let x=z(r,e,s,f-.224,t*1.22);n.turn(...x,[[-.9,.46],[.28,.48,A],[.38,.54,dt],[1.43,.5,K],[1.5,.51,E],[1.71,.48,o],[1.82,.38,A],[1.88,.04,Vt]],10),n.beam([x[0],e+1.86,x[2]],[x[0],e+2.06,x[2]],.08,pt);for(let w=0;w<4;w++){let p=f-.17+w*.087;n.turn(r,e,s,[[3.88,t*1.085],[4.02,t*1.085,w===0?Nt:Q,1.22]],1,p,p+.065)}ae(n,r,e+5.75,s,f-.39,f+.39,1.07*t,4.2,Lt[(d+l+5)%5])}for(let l=0;l<3;l++){let f=r+i*(l-1)*t*.35,x=e+11.15+l*1.75;n.beam([f,e+8,s],[f,x,s],.41,A),n.beam([f,x,s],[f,x+.38,s],.51,E),n.beam([f,x+.38,s],[f,x+1.46,s],.49,K),n.beam([f,x+1.46,s],[f,x+1.51,s],.535,Q,1)}}function re(){let n=new kt;for(let r=0;r<7;r++){let e=r*at/7,s=(t,i,d)=>[t*H(e)-i*G(e),t*G(e)+i*H(e),d];for(let[t,i,d,u,o,l,f]of[[.08,.44,.03,.107,.04,.067,X],[.44,.73,.107,.162,.067,.093,E],[.73,.82,.162,.146,.093,.069,Y],[.82,.88,.146,.129,.069,.055,E]])n.face(s(t,d*.53,o),s(i,u*.53,l),s(i,-u,-l*.35),s(t,-d,-o*.35),f)}return n.beam([0,0,-.17],[0,0,.19],.155,A,0,12,.089),n.beam([0,0,.17],[0,0,.204],.097,Q,1.42,12,.064),n}function ce(n,r,e,s,t,i,d){n.turn(r,e,s,[[-6,i*.49],[3,i*.38,K],[5,i*.31,X],[t*.65,i*.13,X],[t*.68,i*.13,Y],[t*.81,i*.12,E],[t,i*.097,A]],10);for(let l=0;l<8;l++){let f=l*it/4;n.beam(z(r,e-1,s,f,i*.49),z(r,e+t*.63,s,f,i*.17),.16,A),n.beam(z(r,e+3,s,f,i*.431),z(r,e+6,s,f,i*.36),.135,pt)}let u=-d*.44,o=(l,f,x)=>[r+i*(H(u)*H(l)*f+G(u)*x),e+t+i*G(l)*f,s+i*(H(u)*x-G(u)*H(l)*f)];for(let l=0;l<32;l++){for(let f of[.08,.206]){let x=l*at/32,w=(l+1)*at/32;n.beam(o(x,.946,f),o(w,.946,f),i*.025,l%8<3?Y:X,0,4)}if(l%4===0){let f=l*at/32;n.beam(o(f,.946,.08),o(f,.946,.206),i*.032,A),n.beam(o(f,.946,.08),o(f,.13,.01),i*.012,A)}}return o(0,0,.175)}function le(n,r,e,s,t,i){n.turn(r,e,s,[[-10,t*.93],[i*.19,t*.86,K],[i*.23,t*.76,A],[i*.66,t*.39,X],[i*.7,t*.48,K],[i*.75,t*.46,dt],[i*.781,t*.97,pt],[i*.799,t*1.03,A],[i*.816,t*1.11,K],[i*.82,t*1.11,Q,2],[i*.839,t*1.1,X],[i*.84,t*.9,A],[i*.92,t*.76,Vt],[i*.925,t*1.01,A],[i*.94,t*1.02,E],[i*.957,t*.88,Y],[i*.99,t*.4,K],[i,.02,E]],32);for(let d=0;d<20;d++){let u=d*at/20;if(n.beam(z(r,e+i*.835,s,u,.9*t),z(r,e+i*.927,s,u,.78*t),t*.018,X),n.turn(r,e,s,[[i*.853,t*.91],[i*.893,t*.84,d%3===0?Q:At,d%3===0?.97:.22]],3,u+.035,u+.274),d%2===0&&(n.beam(z(r,e+i*.29,s,u,.75*t),z(r,e+i*.76,s,u,.55*t),.25,pt),n.beam(z(r,e+i*.652,s,u,.5*t),z(r,e+i*.8,s,u,.96*t),.22,A)),d%5===0){let o=3+G(d)*3,l=z(r,e+i,s,u,.37*t);n.beam([l[0],e+i*.92,l[2]],[l[0],e+i+o,l[2]],.18,A,0,6,.067),n.beam([l[0],e+i+o,l[2]],[l[0],e+i+o+.24,l[2]],.14,Q,2)}}for(let d=0;d<2;d++){let u=.32+d*.264,o=.735-d*.195;n.turn(r,e,s,[[i*u,t*o],[i*u+.52,t*(o+.026),A],[i*u+1.41,t*(o+.034),Y],[i*u+1.72,t*(o+.032),E],[i*u+2.02,t*(o-.027),A]],22)}for(let d=0;d<12;d++){let u=d*at/12;n.beam(z(r,e+i*.2,s,u,t*.858),z(r,e+i*.653,s,u,t*.428),.31,A),n.beam(z(r,e+i*.42,s,u,t*.694),z(r,e+i*.55,s,u,t*.573),.22,Q,1.1)}n.beam([r,e+i-.2,s],[r,e+i+10,s],.41,A,0,8,.058),n.beam([r,e+i+9.9,s],[r,e+i+10.4,s],.166,Y,2)}function fe(){let n=new kt,r=(e,s,t,i,d,u=10)=>n.beam([e,0,0],[s,0,0],t,d,0,u,i);r(-6,-4,1.04,1.62,A),r(-4,3.8,1.62,1.36,X),r(3.8,5.4,1.36,.91,Y),r(5.4,6.1,.91,.144,X);for(let e=0;e<8;e++){let s=-3.9+e*.95;r(s,s+.135,1.65-e*.031,1.65-e*.031,A)}n.beam([0,.71,0],[4.5,1.16,0],1.26,At,0,10,.63);for(let e of[-1,1]){n.beam([-1,0,0],[-2.8,-1.02,e*2.35],.45,A,0,5),n.beam([-4,-.92,e*2.35],[1.68,-.92,e*2.35],.79,pt,0,10,.57),n.beam([-4,-.92,e*2.35],[-4.8,-.92,e*2.35],.85,A,0,10,.72),n.beam([-4.78,-.92,e*2.35],[-4.98,-.92,e*2.35],.59,Nt,2.4,10),n.face([-3,1,e*.57],[-5,3.5,e*2.47],[-6.3,3.53,e*2.55],[-5,.54,e*.63],Y);for(let s=0;s<5;s++){let t=-3.47+s*1.44;n.beam([t,.32,e*1.53],[t+.57,.32,e*1.53],.079,Q,1.5)}}return n}function Kt(n,r,e){let s=ne(e),t=[],i=[],d=[],u=[],o=[],l=re().mesh(s),f=fe().mesh(s);function x(p,M,y,g,D){o.push([p,M,y,g,D]);for(let k=0;k<=D;k+=2.6)u.push([p,M+k,y,g,g])}let w=[[0,-54,1],[27,-363,-1],[-37,-740,1],[44,-1189,1],[-31,-1550,-1]];for(let[p,M,y]of w){let g=new kt,D=new $t;D.name="Caldera \u2022 wind exchange";for(let j=0;j<(p===0?4:2);j++){let T=j===0?-y:y,a=p+T*[29,26,34,41][j],c=M+[17,24,-4,-23][j],v=r(a,c),m=[7.8,6.33,9.43,6.5][j];ie(g,a,v,c,m,T,(j+2)%5),x(a,v-5,c,m*1.046,14.7),o.push([a,v+9.7,c,m*.55,1.73]);for(let h=-1;h<2;h++){let b=z(a,v+4.3,c,-T*1.05+h*.82,m+2.2);u.push([...b,3.8,3.8])}for(let h=0;h<3;h++){let b=m+1.35+h*.85;g.beam([a+T*b,v-2,c+4],[a+T*b,v+7+h*.81,c+4],.35,h===1?Y:A),g.beam([a+T*b,v+7+h*.81,c+4],[a+T*m*.72,v+7+h*.81,c+4],.36,h===1?Y:A)}}for(let j=0;j<(p===0?3:1);j++){let T=j===0?y:-y,a=p+[36,38,47][j]*T,c=M+[-34,2,-45][j],v=[11.5,8,5.6][j],m=[25,21,36][j],h=r(a,c),b=l.clone();b.position.set(...ce(g,a,h,c,m,v,T)),b.scale.setScalar(v),b.rotation.order="YXZ",b.rotation.y=-T*.44,D.add(b),t.push(b),x(a,h-4,c,v*.32,m*.36+4),x(a,h+m*.36,c,v*.166,m*.64)}let k=p+y*(p===0?62:47),q=M-(p===0?52:63),N=r(k,q);if(le(g,k,N,q,13,51),x(k,N-6,q,10,26),x(k,N+20,q,7,20),x(k,N+40,q,13.4,10),p===0){for(let a of[-1,1])g.beam([a*20,-8,-45],[a*20,15,-45],.185,A),g.beam([a*20,14.4,-45],[a*20,15.46,-45],.28,Q,1.76),x(a*20,-5,-45,.21,20);let T=a=>[(a-.5)*40,14.29-2.2*G(a*it),-45-.56*G(it*a)];for(let a=0;a<35;a++){let c=T(a/35),v=T((a+1)/35);g.beam(c,v,.038,A,0,4);let m=T((a+.5)/35),h=[E,Y,At,Jt][a%4],b=g.point(c,h);g.point([c[0]+.82,c[1],c[2]],h),g.point([m[0],m[1]-.93,m[2]+.35],h,.11,.21),g.indices.push(b,b+1,b+2)}}let C=g.mesh(s);D.add(C),n.add(D),d.push({cx:p,cz:M,root:D,staticMesh:C});let U=f.clone();U.scale.setScalar(p===0?1.41:1.75),n.add(U),i.push({cx:p,cz:M,freighter:U})}return{cast:u,update(p,M){for(let{cx:y,cz:g,root:D}of d)D.visible=Math.hypot(p.x-y,p.z-g)<615;for(let y of t)y.rotation.z=M*(.39+y.scale.x*.015);for(let{cx:y,cz:g,freighter:D}of i){let k=M*.112+.33;D.visible=Math.hypot(p.x-y,p.z-g)<540,D.position.set(y+41*G(k),28+3.1*H(M*.27),g-86+25*H(k)),D.rotation.y=Math.atan2(25*G(k),41*H(k)),D.rotation.x=.19}},collide({x:p,y:M,z:y},g){for(let[D,k,q,N,C]of o)if(!(M+g<k||M-g>k+C||Math.abs(p-D)>N+g)&&(p-D)**2+(y-q)**2<(N+g)**2)return!0;return!1},dispose(){for(let{root:p,staticMesh:M}of d)n.remove(p),M.geometry.dispose();for(let{freighter:p}of i)n.remove(p);f.geometry.dispose(),l.geometry.dispose(),s.dispose()}}}var St=Math.PI*2,B=256,vt=3,Z=768,te=1280,xt=new yt(.242,.301,-.929).normalize(),_t=n=>Math.min(1,Math.max(0,n));function It(n){return n=_t(n),n*n*(3-2*n)}function Bt(n){let r=n|0;return()=>(r=Math.imul(r,1664525)+1013904223>>>0)/4294967296}var Gt=[[8,26,-124],[42,37,-239],[24,47,-355],[-20,51,-472],[-54,40,-579],[-43,28,-712],[-2,22,-840],[34,33,-967],[68,47,-1084],[37,58,-1206],[-8,40,-1320],[-45,30,-1456],[-13,22,-1596],[18,16,-1728]];function Ft(n){let r=0,e=0;for(let[s,,t]of Gt){if(n>=t)return r+(s-r)*_t((n-e)/(t-e));r=s,e=t}return r}function me(n){let e=Bt(n),s=new Uint8Array(512*512*4),t=new Float32Array(512*512),i=1,d=0;for(let o=4;o<=512;o*=2){d+=i;let l=Float32Array.from({length:o*o},e);for(let f=0;f<512;f++){let x=f*o/512,w=x|0,p=It(x-w),M=w*o,y=(w+1)%o*o;for(let g=0;g<512;g++){let D=g*o/512,k=D|0,q=(k+1)%o,N=It(D-k),C=l[M+k]*(1-N)+l[M+q]*N,U=l[y+k]*(1-N)+l[y+q]*N,j=f*512+g;t[j]+=(C*(1-p)+U*p)*i,o===32&&(s[j*4+1]=Math.round(255*t[j]/d)),o===128&&(s[j*4+2]=Math.round(255*t[j]/d))}}i*=.72}for(let o=0;o<t.length;o++)s[o*4]=Math.round(255*t[o]/d),s[o*4+3]=Math.floor(e()*256);let u=new Ct(s,512,512);return u.wrapS=u.wrapT=Wt,u.magFilter=Pt,u.minFilter=Xt,u.generateMipmaps=!0,u.needsUpdate=!0,u}var ee=`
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
`,ue=ee+`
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
`,he=ee+`
varying vec3 p;
varying vec3 N;
varying vec3 strata;
uniform sampler2D penumbra;
uniform vec2 shadowOrigin;
float shadowSample(vec2 uv,float h) {
  return smoothstep(-3.,12.,texture2D(penumbra,uv).r*255.-16.-h);
}
float visibility(vec2 uv,float y){
  const vec2 q=vec2(1.24,.41)/${Z}.;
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
  vec2 suv=(p.xz-p.y*sunAxis.xz/sunAxis.y-shadowOrigin)/${te}.+.5;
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
`;function de(){let n=new Uint8Array(Z*Z),r=new Ct(n,Z,Z,Qt);r.minFilter=r.magFilter=Pt;let e=new Zt,s=Z/te,t=xt.x/xt.y,i=xt.z/xt.y;function d(u,o,l){n.fill(0),e.set(o,l);for(let f of u)for(let[x,w,p,M,y]of f.cast){let g=Z*.5+(x-t*w-o)*s,D=Z*.5+(p-i*w-l)*s,k=M*s,q=y*s,N=Math.floor(w+16);if(!(g+k<0||D+q<0||g-k>=Z||D-q>=Z))for(let C=Math.max(0,Math.ceil(D-q));C<=Math.min(Z-1,D+q);C++){let U=(C-D)/q,j=Math.sqrt(1-U*U)*k,T=C*Z+Math.max(0,Math.ceil(g-j)),a=C*Z+Math.min(Z-1,g+j);for(let c=T;c<=a;c++)n[c]<N&&(n[c]=N)}}r.needsUpdate=!0}return{texture:r,origin:e,refresh:d}}function pe(n,r,e,s,t,i){let d=n*B,u=r*B,o=Bt(e^Math.imul(n,303917)^Math.imul(r,713113)),l=[],f=[],x=[],w=[],p=[];function M(T,a,c,v,m,h){l.push(T,a,c),f.push(v,m,h)}function y(T,a,c,v=!0){let m=v?a:a+1;for(let h=0;h<c;h++)for(let b=0;b<a;b++){let S=T+h*m+b,F=T+h*m+(b+1)%m;x.push(S,S+m,F,F,S+m,F+m)}}let g=32;for(let T=0;T<=g;T++)for(let a=0;a<=g;a++){let c=d+a*B/g,v=u+T*B/g;M(c,t(c,v),v,0,1,1)}y(0,g,g,!1);function D(T,a,c,v,m,h){let b=l.length/3,S=t(T,a),F=[5,11,22][h],V=h===2?[[-.15,1.22],[.031,1.17],[.145,.98],[.21,.86],[.244,.862],[.278,.789],[.47,.779],[.491,.75],[.56,.761],[.588,.724],[.85,.702],[.914,.685],[.933,.711],[.978,.685],[1,.59],[1.019,.002]]:h===1?[[-.19,1.27],[.11,1.062],[.22,.854],[.64,.745],[.78,.681],[.909,.683],[.989,.56],[1,.003]]:[[-.67,1.27],[.67,.66],[1,.01]],W=o()*.401-.2,rt=.54+o()*.41,J=.63+o()*.54,O=o()*6.28,I=o()*6.28,P=h===2?.253*Math.sin(T+a):0,nt=Array.from({length:F},(R,L)=>{let _=(L+.38*o())*St/F,et=st=>Math.sign(st)*Math.pow(Math.abs(st),rt),ot=.81+.154*o()+Math.sin(3*_+O)*.12+Math.sin(7*_+I)*.126;return[et(Math.cos(_))*ot,et(Math.sin(_))*ot,(o()-.5)*.043]}),$=S;for(let[R,L]of V){let _=S+m*R,et=L*(.959+.079*o()+P*Math.sin(R*5)),ot=T+W*c*R;for(let[st,lt,ut]of nt){let bt=ot+c*st*(et+o()*.051),Mt=a+v*lt*(et+o()*.043),ht=_+(ut+.026*st-.024*lt+o()*.009)*m;R<=0&&(ht=Math.min($-(h===0?.81:4),ht));let oe=_t(.646+R*.58)*(.89+o()*.115);M(bt,ht,Mt,.82+.18*_t(R*10),oe,J)}}if(y(b,F,V.length-1),h===0&&m<2.8)return;let tt=Math.max(2,Math.ceil(m/Math.min(5,Math.max(1.4,v*.17)))),ct=S-4,mt=T,gt=1.18;for(let R=0;R<=tt;R++){let L=R/tt,_=1;for(;V[_][0]<L;)_++;let[et,ot]=V[_-1],[st,lt]=V[_],ut=(ot+(lt-ot)*(L-et)/(st-et))*(1+P*Math.sin(L*5)),bt=S+m*L,Mt=T+W*c*L;if(w.push([Mt,bt,a,c*ut*.91,v*ut*.96]),R%2===0||R===tt){let ht=.5*(gt+ut);p.push([.5*(mt+Mt),a,ct,bt,c*ht,v*ht]),mt=Mt,ct=bt,gt=ut}}}function k(T,a,c,v,m,h){D(T,a,c,v,m,h);for(let b=0;b<(h===2?9:3);b++){let S=o()*St,F=.79+o()*.65,V=.1+o()*.26;D(T+Math.cos(S)*c*F,a+Math.sin(S)*v*F,c*V,v*V,Math.max(1.5,V*m*(.13+o()*.44)),0)}}function q(T,a,c){let v=(Ft(c+52)-Ft(c-52))/104,m=1/Math.sqrt(1+v*v),h=m*v,b=Math.sin(c*.03),S=66+b*9,F=a+43+b*5,V=40,W=17,rt=l.length/3,J=Array.from({length:W},(O,I)=>{let P=St*(I+.22*o())/W;return[Math.cos(P)*(.84+.19*o()),-Math.sin(P)*(.94+.28*o())]});for(let O=0;O<=V;O++){let I=(O/V-.5)*Math.PI*1.14,P=Math.sin(I),nt=Math.cos(I),$=12+9*P*P+1.61*Math.sin(I*7)+o()*1.34,tt=S*P+5*b*nt,ct=F*nt*(1+.127*b*P),mt=7.4*Math.sin(I*2.7)+3.4*b*Math.cos(I*4.15);for(let[_,et]of J){let ot=$*_*(.91+.22*o()),st=tt+P*ot,lt=mt+et*$*(.97+.16*o());M(T+st*m+lt*h,ct+nt*ot,c-st*h+lt*m,1,.789+_*nt*.19,.925)}let gt=T+tt*m+mt*h,R=c-tt*h+mt*m,L=$*.91;p.push([gt,R,ct-L,ct+L,L,L*1.23]);for(let _=-1;_<=1;_+=.25)w.push([gt,ct+_*L,R,L*Math.sqrt(1-_*_)*.98,L*Math.sqrt(1-_*_)*1.13])}y(rt,W,V);for(let O of[-1,1]){let I=T+O*S*m,P=c-O*S*h;k(I,P,26,34,a*.59+19,2),O*b>0&&k(I+O*21,P-11,28,49,a+43+b*26,2)}}for(let T of s)T.length===3?q(...T):k(...T,2);for(let T=0;T<10;T++){let a=d+o()*B,c=u+o()*B,v=14+o()*34,m=15+o()*34,h=18+125*Math.pow(o(),1.77),b=Math.abs(a-Ft(c));c<164&&c>Gt.at(-1)[2]-223&&b<87+v*1.56||k(a,c,v,m,h,1)}let N=x.length;for(let T=0;T<28;T++){let a=d+o()*B,c=u+o()*B,v=o()**3*1.32+.25;Math.hypot(a-18,c+1728)<42||D(a,c,v,v*(.5+o()),v*(.5+o()*.72),0)}let C=B/g;for(let T=0;T<42;T++){let a=d+o()*B,c=u+o()*B;for(let v=0;v<8;v++){let m=a+(o()-.5)*12,h=c+(o()-.5)*6;if(m<d||m>=d+B||h<u||h>=u+B||Math.hypot(m-18,h+1728)<40)continue;let b=(m-d)/C,S=(h-u)/C,F=b%1,V=S%1,W=g+1,rt=Math.floor(S)*W+Math.floor(b),J=$=>l[(rt+$)*3+1],O=F+V<=1?J(0)*(1-F-V)+J(1)*F+J(W)*V:J(W+1)*(F+V-1)+J(1)*(1-V)+J(W)*(1-F),I=.055+o()**3*.36,P=l.length/3,nt=.36+.64*o();M(m+I*.16,O+I*.48,h,1,1,nt);for(let $=0;$<5;$++){let tt=($+o()*.32)*St/5;M(m+Math.cos(tt)*I*1.2,O-I*.21,h+Math.sin(tt)*I*.83,1,.43,nt),x.push(P,P+($+1)%5+1,P+$+1)}}}let U=new zt;return U.setAttribute("position",new ft(l,3)),U.setAttribute("geology",new ft(f,3)),U.setIndex(x),U.computeVertexNormals(),{mesh:new Tt(U,i),cast:w,solids:p,mainIndices:N}}function be(n,r=1){let e=typeof r=="number"?r:[...String(r)].reduce((a,c)=>Math.imul(31,a)+c.charCodeAt(0)|0,0),s=Gt.map(a=>[...a]),t=de(),i=me(e),d={grain:{value:i},sunAxis:{value:xt},time:{value:0},penumbra:{value:t.texture},shadowOrigin:{value:t.origin}},u=new Dt({uniforms:d,vertexShader:`
    varying vec3 p;
    varying vec3 N;
    varying vec3 strata;
    attribute vec3 geology;
    void main(){
      p=position;N=normal;strata=geology;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,fragmentShader:he}),o=new Tt(new Ht(3560,42,24),new Dt({uniforms:d,side:Ot,depthWrite:!1,vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,fragmentShader:ue}));o.frustumCulled=!1,o.renderOrder=-10,n.background=new jt(15311989),n.fog=new Et(16230513,.00266);let l=new Ut(16768438,3.55),f=new Yt(12639231,16751216,1.55),x=new Ut(10142975,.92);l.position.copy(xt).multiplyScalar(260),x.position.set(-6,.54,3),n.add(o,f,l,x);let w=Bt(e)()*St;function p(a,c){let v=a-18,m=c+1728,h=It((v*v+m*m-1444)/4840),b=a*.047+c*.087+1.4*Math.sin(a*.036+w)+.84*Math.sin(c*.039-a*.018),S=(Math.sin(b)+.26*Math.sin(2*b+.8))*(.48+2.2*It((Math.abs(a-Ft(c))-18)/74));return h*(Math.sin(.026*a+.016*c+w)*1.63+Math.sin(c*.038-.014*a)*1.29+Math.sin(a*.071+c*.051)*.5+Math.sin(c*.009)*2.12+S)}let M=new Map,y=new Map;function g(a){let c=a[0],v=a.length===3?a[2]:a[1],m=Math.floor(c/B)+"/"+Math.floor(v/B);M.has(m)||M.set(m,[]),M.get(m).push(a)}let D=Bt(e^81297),k=[1,4,8,11].map(a=>s[a]);for(let a of k)g(a);for(let a of[-1,1])for(let c=20-D()*45;c>-1642;c-=49+D()*54){let v=21+D()*31,m=24+D()*23;if(k.some(([,,F])=>Math.abs(c-F)<53))continue;let h=39+D()*28,b=Ft(c)+a*(v+h+.23*m),S=32+D()**1.6*104;g([b,c,v,m,S]),D()>.42&&g([b+.91*v*a,c+m*.68,v*.61,m*.76,S*(.45+D())])}let q=Kt(n,p,d),N=1/0,C=1/0;function U(a,c=0){d.time.value=c,q.update(a,c);let v=Math.floor(a.x/B),m=Math.floor(a.z/B);if(!(v===N&&m===C)){N=v,C=m;for(let[h,b]of y)Math.abs(b.x-v)<=vt&&Math.abs(b.z-m)<=vt||(n.remove(b.mesh),b.mesh.geometry.dispose(),y.delete(h));for(let h=v-vt;h<=v+vt;h++)for(let b=m-vt;b<=m+vt;b++){let S=h+"/"+b;if(y.has(S))continue;let F=pe(h,b,e,M.get(S)||[],p,u);F.x=h,F.z=b,y.set(S,F),n.add(F.mesh)}for(let h of y.values()){let b=Math.max(Math.abs(h.x-v),Math.abs(h.z-m))<2;h.mesh.geometry.setDrawRange(0,b?1/0:h.mainIndices)}t.refresh([...y.values(),q],(v+.5)*B,(m+.5)*B)}}function j({x:a,y:c,z:v},m=0){if(q.collide({x:a,y:c,z:v},m))return!0;let h=Math.floor(a/B),b=Math.floor(v/B);for(let S=h-1;S<=h+1;S++)for(let F=b-1;F<=b+1;F++){let V=y.get(S+"/"+F);if(V){for(let[W,rt,J,O,I,P]of V.solids)if(!(c+m<J||c-m>O||Math.abs(a-W)>I+m)&&((a-W)/(I+m))**2+((v-rt)/(P+m))**2<=1)return!0}}return!1}function T(){q.dispose(),n.remove(o,f,l,x),o.geometry.dispose(),o.material.dispose(),i.dispose(),u.dispose(),t.texture.dispose();for(let{mesh:a}of y.values())n.remove(a),a.geometry.dispose();y.clear()}return U(new yt,0),{points:s,height:p,update:U,collide:j,dispose:T}}export{be as buildSurface};
