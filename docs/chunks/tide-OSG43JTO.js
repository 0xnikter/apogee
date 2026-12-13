import{C as Dt,Da as Ct,E as St,G as it,Ga as Z,L as Ft,N as jt,O as Pt,P as at,Q as At,Sa as _t,X as Y,Xa as It,Z as rt,a as X,c as Mt,d as ot,f as st,fa as lt,h as Tt,ia as ft,la as Q,n as nt,p as ct,ra as Nt,u as zt}from"./chunk-FOGOEDTM.js";var C=Math.PI*2,A=192,Rt=165,mt=32,L=A/mt,{sin:z,cos:F,min:$,max:E,abs:N,sqrt:Ut}=Math,R=(a,i,m)=>a+(i-a)*m,Et=a=>E(0,$(1,a));function q(a,i,m){let o=Et((m-a)/(i-a));return o*o*(3-2*o)}function xt(a){let i=a|0;return()=>(i=Math.imul(i,1664525)+1013904223|0,(i>>>0)/4294967296)}function Gt(a){let i=2166136261;for(let m of String(a))i=Math.imul(i^m.charCodeAt(0),16777619);return i}var H=[[0,24,0],[12,28,-112],[43,34,-239],[22,52,-365],[-18,47,-489],[-51,32,-611],[-22,22,-727],[17,32,-857],[48,52,-983],[27,66,-1102],[-12,51,-1228],[-46,32,-1356],[-20,24,-1488],[17,25,-1615],[45,18,-1750]];function B(a){let i=H.findIndex(u=>u[2]<a);if(i===0)return 0;if(i<0)return H.at(-1)[0];let m=H[i-1],o=H[i];return R(m[0],o[0],q(m[2],o[2],a))}var ut=new Map;function qt(a){return ut.has(a)||ut.set(a,new at(a).toArray()),ut.get(a)}var V=7400959,U=13537611,W=6649977,K=11120288,I=3425621,Vt=1122090,Wt=2982007,dt=16767900,J=[6845817,8426129,9212809,5794163,7832451],O=class{constructor(){X(this,"xyz",[]);X(this,"rgb",[]);X(this,"surface",[]);X(this,"indices",[])}point(i,m,o,u,e=0,p=0,s=1){let t=this.xyz.length/3;this.xyz.push(i,m,o);let r=qt(u);return this.rgb.push(r[0]*s,r[1]*s,r[2]*s),this.surface.push(e,p),t}grid(i,m,o,u){this.indices.push(i,m,o,i,o,u)}face(i,m,o,u,e,p=0,s=0,t=1){let r=this.xyz.length/3;for(let d of[i,m,o,u])this.point(d[0],d[1],d[2],e,p,s,t);this.grid(r,r+1,r+2,r+3)}block(i,m,o,u,e,p,s,t=0,r=1){let d=u/2,h=p/2,f=d*r,n=h*r,x=m+e,c=[i-d,m,o+h],l=[i+d,m,o+h],v=[i+d,m,o-h],k=[i-d,m,o-h],w=[i-f,x,o+n],b=[i+f,x,o+n],g=[i+f,x,o-n],D=[i-f,x,o-n];this.face(c,l,b,w,s,0,t),this.face(l,v,g,b,s,0,t),this.face(v,k,D,g,s,0,t),this.face(k,c,w,D,s,0,t),this.face(w,b,g,D,s,0,t,1.3),this.face(k,v,l,c,s,0,t,.68)}tower(i,m,o,u,e=12){let p;for(let[s,t,r,d=0]of u){if(p){let[h,f]=p;for(let n=0;n<e;n++){let x=n*C/e,c=(n+1)*C/e;this.face([i+f*z(x),m+h,o+f*F(x)],[i+f*z(c),m+h,o+f*F(c)],[i+t*z(c),m+s,o+t*F(c)],[i+t*z(x),m+s,o+t*F(x)],r,0,d,n%2?.86:1)}}p=[s,t]}}bow(i,m,o,u,e,p,s,t,r,d=0,h=1){for(let f=0;f<h;f++){let n=R(u,e,f/h),x=R(u,e,(f+1)/h),c=(b,g,D)=>[i+g*F(b),m+g*z(b),o+D],l=c(n,p,0),v=c(n,s,0),k=c(x,s,0),w=c(x,p,0);if(this.face(l,v,k,w,r,0,d),t){let b=c(n,p,-t),g=c(n,s,-t),D=c(x,s,-t),M=c(x,p,-t);this.face(v,g,D,k,r),this.face(b,l,w,M,r),this.face(g,b,M,D,r),this.face(l,b,g,v,r),this.face(w,k,D,M,r)}}}geometry(){let i=new rt;return i.setAttribute("position",new Y(this.xyz,3)),i.setAttribute("pigment",new Y(this.rgb,3)),i.setAttribute("finish",new Y(this.surface,2)),i.setIndex(this.indices),i.computeVertexNormals(),i.computeBoundingSphere(),i}};function Kt(){let i=new Uint8Array(262144),m=xt(8728),o=Array.from({length:4096},m);function u(p,s,t){let r=Math.floor(p),d=Math.floor(s),h=(x,c)=>o[(x&t-1)+64*(c&t-1)],f=q(0,1,p-r),n=q(0,1,s-d);return R(R(h(r,d),h(r+1,d),f),R(h(r,d+1),h(r+1,d+1),f),n)}for(let p=0;p<256;p++)for(let s=0;s<256;s++){let t=s/256,r=p/256,d=(b,g=t,D=r)=>u(g*b,D*b,b),h=d(4),f=d(8),n=d(16),x=d(64),c=t*8+h*.86+z(r*12*C)*.075,l=r*8+f*.59+F(t*8*C)*.094,v=10,k=10;for(let b=Math.floor(c)-1;b<=Math.floor(c)+1;b++)for(let g=Math.floor(l)-1;g<=Math.floor(l)+1;g++){let D=(b&7)+8*(g&7),M=c-b-o[D],T=l-g-o[64+D],y=M*M+T*T;y<v?(k=v,v=y):y<k&&(k=y)}let w=(p*256+s)*4;i[w]=255*(h*.42+f*.29+n*.15+x*.08+m()*.06),i[w+1]=255*(.5+.5*z(C*(r*18+t*3+h*1.1+f*.45))),i[w+2]=255*Math.exp(-15*(Ut(k)-Ut(v))),i[w+3]=255*(x*.56+m()*.44)}let e=new ft(i,256,256);return e.wrapS=e.wrapT=Tt,e.magFilter=nt,e.minFilter=ct,e.generateMipmaps=!0,e.needsUpdate=!0,e}var Ht=`
uniform float clock;
uniform sampler2D flecks;
uniform vec3 sun;
const float surface=${Rt}.;
vec3 medium(vec3 rd,float h){
  float dawn=max(0.,dot(rd,sun));
  float up=smoothstep(-.57,.82,rd.y+(h-32.)*.002);
  vec3 sea=mix(vec3(.0011,.018,.056),vec3(.024,.46,.54),up*up);
  sea+=vec3(.05,.4,.36)*pow(dawn,6.);
  // Sunlight is attenuated by broken bands of surface waves. The angular
  // coordinate is constant along a beam from the viewer's perspective.
  vec3 side=normalize(cross(sun,vec3(0.,1.,0.)));
  vec3 across=cross(sun,side);
  float angle=atan(dot(rd,across),dot(rd,side));
  float t=clock*.012;
  vec2 uv=vec2(cos(angle),sin(angle));
  float beam=texture2D(flecks,uv*.84+t).r*.74+
    texture2D(flecks,uv*2.7-t*.7).r*.26;
  float shafts=smoothstep(.47,.73,beam);
  float fringe=texture2D(flecks,uv*4.6+t*.43).g;
  sea*=.68+beam*.51;
  sea+=vec3(.28,.91,.85)*shafts*(.068+.26*dawn+.072*up)*(.73+.54*fringe);
  sea+=vec3(.09,.31,.36)*pow(dawn,12.)*(.44+shafts);
  return sea;
}
`,Ot=`
varying vec3 beam;
void main(){
 beam=position;
 vec4 q=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
 gl_Position=q.xyww;
}`,Xt=Ht+`
varying vec3 beam;
void main(){
 vec3 rd=normalize(beam);
 vec3 sea=medium(rd,cameraPosition.y);
 if(rd.y>.04){
   float t=(surface-cameraPosition.y)/rd.y;
   vec2 wave=(cameraPosition.xz+t*rd.xz)*.008;
   vec4 ripples=texture2D(flecks,wave+clock*.009);
   vec4 broad=texture2D(flecks,wave*.37+vec2(.02,-.015)*clock);
   float sparkle=texture2D(flecks,wave*.78+ripples.r*.07+vec2(0.,clock*.016)).b;
   float mask=smoothstep(.04,.48,rd.y);
   sea+=mask*(vec3(.067,.23,.22)*(ripples.r+broad.r-1.)+
     vec3(.24,.56,.52)*sparkle*max(.0,broad.r-.21));
   float sunspot=pow(max(0.,dot(rd,sun)),45.);
   sea+=vec3(.93,1.,.88)*sunspot*(1.9+ripples.g*.65);
 }
 gl_FragColor=vec4(sea,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,Yt=`
attribute vec3 pigment;
attribute vec2 finish;
uniform float clock;
varying vec3 w,n,base;
varying vec2 coat;
void main(){
 base=pigment;
 coat=finish;
 vec3 p=position;
 n=normal;
 #ifdef USE_INSTANCING
   float phase=instanceMatrix[3].x*.17+instanceMatrix[3].z*.14;
   if(finish.x>4.5){
     float spread=abs(position.x);
     p.y+=spread*.34*sin(clock*1.51+phase-spread*1.8);
     p.z+=spread*.09*cos(clock*1.51+phase-spread*1.8);
     p.x+=max(0.,p.z)*.084*sin(clock*1.8+phase-p.z*2.);
   }else{
     p.x+=max(0.,p.z+.15)*.27*sin(clock*9.+phase-p.z*6.);
   }
   p=(instanceMatrix*vec4(p,1.)).xyz;
   n=mat3(instanceMatrix)*normal;
 #else
   if(finish.x>1.5){
     p.x+=sin(clock*1.12+p.z*.147+p.y*.23)*min(3.,finish.x-2.);
     p.z+=.45*cos(clock*.85+p.x*.15)*min(3.,finish.x-2.);
   }
 #endif
 w=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,Zt=Ht+`
uniform sampler2D occlusion;
uniform vec2 tileCenter;
varying vec3 w,n,base;
varying vec2 coat;
void main(){
 vec3 ray=w-cameraPosition;
 float dist=length(ray);
 vec3 rd=ray/max(.001,dist);
 vec3 N=normalize(n);
 if(dot(rd,N)>0.) N=-N;
 float light=max(0.,dot(N,sun));
 vec2 uv=(w.xz+vec2(.37,.63)*w.y)*.055;
 vec4 grain=texture2D(flecks,uv*.58);
 vec4 rock=texture2D(flecks,uv*2.4);
 vec4 fleck=texture2D(flecks,uv*4.89+grain.r*.13);
 float nearDetail=1.-smoothstep(42.,160.,dist);
 // Mineral grain on stone and cross-current sand ridges on the floor.
 float lift=nearDetail*(.037*fleck.a+.063*rock.r+.044*grain.r);
 lift+=nearDetail*step(.5,coat.x)*(1.-step(1.5,coat.x))*(.026*rock.g+.012*fleck.g);
 vec3 dx=dFdx(w),dy=dFdy(w),a=cross(dy,N),b=cross(N,dx);
 float det=dot(dx,a);
 N=normalize(max(abs(det),.000001)*N-sign(det)*(a*dFdx(lift)+b*dFdy(lift)));
 light=max(0.,dot(N,sun));
 vec2 p=(w.xz-sun.xz*w.y/sun.y)*.022;
 vec4 roll=texture2D(flecks,p*.67+vec2(clock*.009,-clock*.011));
 float wave=texture2D(flecks,p+vec2(.016,.008)*clock+roll.r*.085).b;
 float threads=texture2D(flecks,p*2.31+roll.rg*.048+vec2(-.011,.023)*clock).b;
 float caustic=(wave*wave+.22*roll.b+threads*.42)*smoothstep(-.3,.7,light);
 vec3 color=base;
 vec2 projection=(w.xz-w.y*sun.xz/sun.y-tileCenter)/768.+.5;
 vec2 ripple=(rock.ra-.5)*.003;
 float shadeKey=textureLod(occlusion,projection+ripple*.32,1.69).r*255.-22.;
 float shadow=smoothstep(.39,24.,shadeKey-w.y)*.87;
 shadow*=1.-smoothstep(.42,.49,max(abs(projection.x-.5),abs(projection.y-.5)));
 if(coat.x<.5){
   float strata=grain.r*.68+rock.r*.36+rock.a*.18;
   float algae=smoothstep(.62,.85,strata);
   color=mix(color,color*vec3(.26,.83,.47),algae);
   float crust=smoothstep(.54,.77,rock.r*.6+fleck.a*.4);
   color=mix(color,color*vec3(.23,.76,.62),crust*nearDetail);
   color*=1.+nearDetail*(.47*(fleck.a-.5)-.38*smoothstep(.72,.94,fleck.b));
   color*=.26+(.35+grain.r)*rock.r+rock.a*.6;
   light*=.6+.56*rock.r;
 }else if(coat.x<1.5){
   float sand=smoothstep(.65,.97,N.y);
   vec4 shale=texture2D(flecks,vec2(w.x-w.z,w.y*2.+grain.r*7.)*.058);
   float seafloor=texture2D(occlusion,(w.xz-tileCenter)/768.+.5).g;
   float lines=smoothstep(.18,.46,abs(shale.r-.5));
   color*=.22+.78*grain.r+.46*rock.a;
   color=mix(color*vec3(.46,.76,.87)*(.51+lines*.46+shale.a*.43),color,sand);
   color*=(1.+sand*((rock.g-.5)*.39+(fleck.g-.5)*.18))*(1.-seafloor*.68);
   color*=1.+nearDetail*(.58*(fleck.a-.5)-.33*smoothstep(.62,.86,fleck.b));
   color=mix(color,color*vec3(.39,.71,.64),smoothstep(.55,.78,grain.r*.65+rock.a*.35));
 }
 if(coat.x>4.5){
   float belly=smoothstep(.0,.8,-N.y);
   color=mix(color,vec3(.11,.29,.34),belly*.88);
 }
 float fill=.22+.78*max(.0,N.y);
 vec3 shade=vec3(.027,.112,.23)+fill*vec3(.09,.24,.31)+light*vec3(1.,1.4,1.12)*(1.-.91*shadow);
 vec3 lit=color*shade*(.34+.85*roll.r+1.45*caustic*(1.-shadow));
 float sheen=pow(max(0.,dot(N,normalize(sun-rd))),26.);
 lit+=vec3(.1,.45,.52)*sheen*(.2+.65*caustic)*(1.-shadow);
 lit+=base*coat.y*(1.2+.21*sin(2.*clock+w.y*.37));
 // Spectral absorption: greens and blues survive after reds disappear.
 vec3 transmission=exp(-dist*vec3(.012,.0061,.0046))*(1.-smoothstep(215.,374.,dist));
 vec3 haze=medium(rd,cameraPosition.y);
 // Sample suspended silt in the column of light halfway to the fragment.
 vec3 midRay=cameraPosition+ray*.5;
 vec2 lightUV=(midRay.xz-midRay.y*sun.xz/sun.y)*.028;
 float shaft=smoothstep(.45,.73,texture2D(flecks,lightUV+vec2(.01,-.006)*clock).r);
 haze+=vec3(.026,.143,.119)*shaft*(.35+.65*max(dot(rd,sun),0.))*(1.-shadow*.6);
 gl_FragColor=vec4(mix(haze,lit,transmission),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;function $t(a,i,m,o){let u=mt,e=u+1,p=L;for(let s=0;s<=u;s++)for(let t=0;t<=u;t++){let r=i+t*p,d=m+s*p,h=o(r,d),f=q(7,28,h),n=f>.62?4478567:f>.08?6717825:10401949,x=a.point(r,h,d,n,1,0,(.8+.15*z(r*.32+d*.13)+.18*F(d*.27-r*.08))*(1-f*.31));t>0&&s>0&&a.grid(x-e-1,x-1,x,x-e)}}function et(a,i,m,o,u,e,p,s=!1){let t=s?[[u+e*.15,e*.7,I],[u+e*.24,.01,W]]:[[u+.14*e,e*.91,K],[u+.28*e,e*.91,U],[u+.46*e,e*1.12,W],[u+.68*e,e*1.16,K],[u+.82*e,e*1.17,I],[u+.94*e,0,I]],r=J[p()*J.length|0];a.tower(i,m,o,[[0,e*1.28],[e*.3,e*1.23,I],[e*.5,e,K],[e*.7,e,W],[e*.78,e*.88,U],[u*.26,e*.84,r],[u*.27,e*.813,I],[u*.68,e*.78,r],[u*.69,e*.752,I],[u,e*.73,r],...t],10),s||a.block(i,m+u+.88*e,o,e*2.52,e*.34,e*2.52,r)}function ht(a,i,m,o,u){let e=(p,s,t,r=0,d=.01)=>a.bow(i,m,o+d,0,C,u*p,u*s,0,t,r,36);e(0,1.02,Vt),e(.89,.98,U,.3,.04),e(.78,.8,V,1.6,.06),e(.48,.53,dt,.4,.06);for(let p=0;p<24;p++){let s=C*p/24;a.bow(i,m,o+.08,s,s+.045,u*(p%3?.62:.55),u*.74,0,dt,.85)}e(.25,.37,U,.6,.08),e(0,.25,V,2.4,.09)}function Jt(a,i,m,o,u,e,p){let s=m+5,t=23,r=16;for(let h of[-1,1]){let f=i+h*(t+6);e(f,-12,o,12,s+12,r+1),a.block(f,-14,o,17,s+9,r,W,0,.7);for(let x=0;x<6;x++){let c=(s+4)/6;a.block(f,-5+x*c,o,13-x*.3,c-.18,r+.2,J[(x+p)%5])}a.block(f,s-.65,o,15,.9,r+1.2,I),a.block(f,s+.3,o,16,.22,r+1.45,U,.55),a.block(f,s+.52,o,16,.41,r+1.4,K);for(let x of[-1,1])et(a,f+x*4.4,-5,o+8.8,s+3,1.86,u),e(f+x*4.4,-6,o+8.8,3.8,s+6,3.8);a.block(f,1,o+8.3,4,s-3,1,Wt);for(let x of[-1,1])a.block(f+x*1.89,1,o+8.95,.18,s-3,.14,U,.6);for(let x=0;x<10;x++){let c=3+(s-8)*x/10;a.block(f,c,o+9,2.15-u()*.9,.17,.1,V,1),a.block(f+h*.4,c+.31,o+9,.19,.72,.1,V,.8)}let n=p===0?29:19+12*u();a.block(f,s+1,o,13,n,13,J[(p+2)%5],0,.56),a.block(f,s+n,o,8,2,8,U,.15),a.block(f,s+n+2,o,7,10,7,K,0,.02),e(f,s,o,9,n+11,10),ht(a,f,s+8,o+6.6,3.4)}let d=25;for(let h=0;h<d;h++){let f=h*Math.PI/d,n=(h+1)*Math.PI/d,x=J[(h*3+p)%5],c=31+u()*.45+(h===12?3:0);a.bow(i,s,o+8,f+.002,n-.002,t,c,r,x),a.bow(i,s,o+8.12,f,n,t,t+.46,0,U,.82),a.bow(i,s,o+8.2,f,n,t+.62,t+.74,0,V,1.3),a.bow(i,s,o+8.12,f,n,t+1,t+2.2,0,I),a.bow(i,s,o+8.13,f,n,c-.94,c-.11,0,K);let l=i+(t+c)*.5*F((f+n)*.5),v=s+(t+c)*.5*z((f+n)*.5);a.bow(l,v,o+8.2,0,C,.36,.83,0,h%3?U:V,h%3?.52:1.75,4),e(l,v-3.5,o,7,7,r)}a.block(i,s+t-2.6,o+8.3,11,13,1.5,I),ht(a,i,s+t+4,o+9.3,5.25),e(i,s+t-2.6,o+8,11,13,3)}function Lt(a,i,m,o,u,e,p=!1){let s=p?50:34,t=p?43:27,r=p?22:14,d=m+9;for(let n=0;n<5;n++){let x=6-n*1.5,c=n===0?-12:m+1+n*1.6,l=m+2.6+n*1.6;a.block(i,c,o,s+x*2,l-c,t+x*2,n%2?W:I),e(i,c,o,s+x*2,l-c,t+x*2)}let h=u()<.4&&!p,f=p?6:5;for(let n=0;n<f;n++){let x=i+(n/(f-1)-.5)*(s-5),c=h&&n<2?r*(.36+.5*u()):r;et(a,x,d,o+t*.44,c,p?1.95:1.56,u,c<r),e(x,d,o+t*.44,3.8,c+1,3.8)}a.block(i,d,o,s-1,r+1,t*.54,I),e(i,d,o,s-1,r+1,t*.54);for(let n=0;n<5;n++){let x=i+(n-2)*s*.17;a.block(x,d,o+t*.27+.15,s*.11,r*.81,.4,Vt),a.block(x,d+r*.15,o+t*.27+.42,s*.019,r*.54,.2,V,.88)}if(!h){let n=d+r+1.5;a.block(i,n,o,s+2,1.5,t+2,K),a.block(i,n+1.5,o,s+1,.37,t+1,U,.45),a.block(i,n+1.87,o,s+4,1.6,t+5,W),a.block(i,n+3.46,o,s+1,r*.31,t+1,Wt,0,.53),e(i,n,o,s+3,3.46+r*.31,t+3),p&&(a.block(i,n+10,o,12,23,12,W,0,.55),a.block(i,n+33,o,7,7,7,U,0,.02),e(i,n+10,o,10,30,10),ht(a,i,n+2,o+t*.5+3,4.2))}}function Qt(a,i,m,o,u,e){let s=e()*C,t;for(let r=0;r<4;r++){let d=[];for(let h=0;h<6;h++){let f=s+h*C/6,n=[1.29,.88,.57,.03][r]*u*(.8+e()*.36);d.push(a.point(i+n*z(f)+u*.14*r,m+u*([-1.79,.12,.58,.69][r]+e()*.13),o+n*F(f),6517862,0,0,.62+r*.14))}if(t)for(let h=0;h<6;h++)a.grid(t[h],t[(h+1)%6],d[(h+1)%6],d[h]);t=d}}function pt(a,i,m,o,u,e){let p=[4352066,3176272,2329453,6532201],s=3+Math.floor(e()*5);for(let t=0;t<s;t++){let r=e()*C,d=u*(.62+e()*.42),h=e()*C,f=p[Math.floor(e()*4)];for(let n=0;n<=7;n++){let x=n/7,c=r+x*2.4,l=d*.07*(z(h+x*8)*.7+2.8*x),v=d*.047*(1-x*x+.03),k=i+z(r)*l,w=o+F(r)*l,b=a.point(k-z(c)*v,m+x*d,w-F(c)*v,f,2+x,0,.4+x*.6);a.point(k+z(c)*v,m+x*d,w+F(c)*v,f,2+x,.04,.5+x),n&&a.grid(b-2,b-1,b+1,b)}}}function Bt(a,i,m,o,u,e){let p=e()>.5?16743529:11110128;for(let s=0;s<5;s++){let t=u*(.042+e()*.12),r=u*(.32+e()*.69),d=u*(e()-.5)*1.1,h=u*(e()-.5);a.tower(i+d,m,o+h,[[-.76*u,t*.63],[r*.75,t*.8,5650009,.18],[r,t,p,.54],[r+.03,t*.63,dt,.92],[r-t,.1*t,3677756]],6)}}function tt(a,i,m,o,u,e){let p=e()>.64?1369057:e()>.5?16745579:10194175,s=e()*C,t=F(s),r=z(s);function d(h,f,n,x,c,l,v=0){let k=h+z(n)*c,w=f+F(n)*c,b=x*.63,g=.06+l*l*.066,D=v+z(n*3.1+l*2.7)*c*.27,M=a.xyz.length/3,T=l===4?2:3;for(let y=0;y<T;y++){let S=y*C/T,j=t*F(S)*F(n)-r*z(S),P=r*F(S)*F(n)+t*z(S),_=-z(n)*F(S);a.point(i+h*t-r*v+j*x,m+f+_*x,o+h*r+t*v+P*x,p,2.1,g,.62+.11*y),a.point(i+k*t-r*D+j*b,m+w+_*b,o+k*r+t*D+P*b,p,2.1,g+.096,.95+.095*y)}for(let y=0;y<(T===2?1:T);y++){let S=M+y*2,j=M+(y+1)%T*2;a.grid(S,j,j+1,S+1)}if(l<4)for(let y of[-1,1])d(k,w,n*.82+y*(.32+e()*.69),b,c*(.54+e()*.32),l+1,D)}d(0,0,0,u*.062,u*.35,0)}function te(){let a=new O,i=36,m=12;for(let o=0;o<=i;o++){let u=o*2/i-1,e=N(u),p=-.39+.65*e*e-.04*z(e*C),s=.42+.14*e-.26*e*e;for(let t=0;t<=m;t++){let r=t/m,d=R(p,s,r),h=(.105*Math.exp(-14*u*u)+.04)*z(r*Math.PI)**.72-.14*e+.18*e**3,f=t===1?5025466:t===0||t===m?11132901:1522520,n=a.point(u,h,d,f,5,t===0?.37:0);o&&t&&a.grid(n-m-2,n-1,n,n-m-1)}}for(let o of[-1,1]){a.face([o*.14,.009,-.39],[o*.23,.01,-.39],[o*.17,.086,-.56],[o*.12,.07,-.54],5275792,5),a.face([o*.081,.05,.22],[o*.018,.14,.42],[o*.069,.013,.46],[o*.041,.013,.31],1324102,5);for(let u=0;u<32;u++){let e=.14+u%16*.04,p=o*e,s=-.12+e*e*.51+.018*z(u*1.4)+(u>=16?.14:0),t=(.105*Math.exp(-14*e*e)+.04)*z((s+.39-.65*e*e+.04*z(e*C))/(.81+.14*e-.91*e*e+.04*z(e*C))*Math.PI)**.72-.14*e+.18*e**3+.015;a.face([p-.012,t,s],[p,t+.008,s-.012],[p+.012,t,s],[p,t,s+.012],V,5,1.08)}}for(let o=0;o<12;o++){let u=o/12,e=.35+u*.83,p=.018*(1-u);a.face([-p,.015,e],[p,.015,e],[p*.84,.015,e+.07],[-p*.84,.015,e+.07],4166045,5,.3)}return a.geometry()}function ee(){let a=new O,i=[[-.57,.01],[-.32,.19],[.07,.23],[.41,.054]];for(let m=0;m<i.length;m++){let[o,u]=i[m];for(let e=0;e<=6;e++){let p=e*C/6,s=a.point(u*.49*z(p),u*F(p),o,e===0||e===6?1329492:e===3?16768669:m===1?16752448:9294797,4,e===3?.25:.14);m&&e&&a.grid(s-8,s-1,s,s-7)}}for(let m of[-1,1])a.face([0,0,.32],[0,m*.052,.4],[0,m*.24,.65],[0,m*.026,.57],16757061,4,.32),a.face([0,0,.02],[0,m*.15,-.08],[0,m*.28,.14],[0,m*.13,.18],3698552,4);return a.geometry()}function oe(a,i,m){let o=new Q(te(),i,6),u=34,e=5,p=new Q(ee(),i,u*e),s=Array.from({length:p.count},()=>[(m()-.5)*17,(m()-.5)*6.7,(m()-.5)*11,m()*1.35+.59]),t=new jt;for(let d of[o,p])d.frustumCulled=!1,d.instanceMatrix.setUsage(Dt),a.add(d);let r=(d,h,f,n,x,c,l,v)=>{t.position.set(f,n,x),t.rotation.set(.022,c,l,"YXZ"),t.scale.setScalar(v),t.updateMatrix(),d.setMatrixAt(h,t.matrix)};return(d,h)=>{for(let f=0;f<o.count;f++){let n=-82-Math.floor(f/2)*174-f%2*18,x=n+Math.round((d.z-n)/522)*522,c=h*.193-1.08+f*3.1,l=B(x)+34*z(c);r(o,f,l,45+9*z(f*1.3)+2*F(c*3),x+30*F(c),Math.atan2(-34*F(c),30*z(c)),.26+.22*F(c),f%2===0?14.1:7.6)}for(let f=0;f<e;f++){let n=-33-f*82,x=n+Math.round((d.z-n)/410)*410,c=h*.34+1.1+f*3.8,l=B(x)+25*z(c),v=19+6*z(3.21*f)+f*4.6,k=Math.atan2(-25*F(c),18*z(c));for(let w=0;w<u;w++){let b=f*u+w,[g,D,M,T]=s[b];r(p,b,l+g+z(h*.72+w),v+D+F(c*3+g*.36),x+M+18*F(c),k+.19*z(h*1.1+b),.22*z(c+w),T)}}o.instanceMatrix.needsUpdate=p.instanceMatrix.needsUpdate=!0}}function se(a,i,m){let o=new O,u=18,e=0;for(let[r,d,h]of[[.66,.018,.54],[.58,.44,.19],[.32,.81,.14],[.07,.98,.12],[0,1,.55],[-.049,.94,.33]]){for(let f=0;f<=u;f++){let n=f*C/u,x=o.point(d*z(n),r+d*.046*F(6*n),d*F(n),7077375,1,h);f&&e&&o.grid(x-u-2,x-u-1,x,x-1)}e++}for(let r=0;r<13;r++){let d=r*C/13,h=r%3?1+m():2.3+m()*1.25;for(let f=0;f<10;f++){let n=f/9,x=(r%3?.86:.33)*(1-n*.34),c=(r%3?.012:.073)*(1.04-n),l=z(d)*x+.168*n*z(n*8+d),v=F(d)*x+.21*n*F(n*5+d),k=r%3?6290174:13344511,w=o.point(l-c,-h*n,v,k,0,.51);o.point(l+c,-h*n,v,k,0,.45),f&&o.grid(w-2,w-1,w+1,w)}}let p=new Z({uniforms:i,side:ot,transparent:!0,blending:st,depthWrite:!1,vertexShader:`
     attribute vec3 pigment;
     attribute vec2 finish;
     uniform float clock;
     varying vec3 hue;
     varying float grain;
     varying vec3 rel;
     void main(){
       vec3 p=position;
       float a=clock*2.15+instanceMatrix[3].z*.18;
       float wave=sin(a+p.y*1.96);
       p.xz*=.98+.123*wave;
       p.y+=.13*wave;
       p.x+=.145*min(0.,p.y)*cos(a+p.y);
       p.z+=.076*min(0.,p.y)*sin(a-p.y);
       hue=pigment*(.75+.29*wave);
       grain=finish.y;
       rel=p;
       vec3 world=(instanceMatrix*vec4(p,1.)).xyz;
       gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
       grain*=1.-smoothstep(50.,155.,distance(cameraPosition,world));
     }`,fragmentShader:`
     varying vec3 hue,rel;
     varying float grain;
     void main(){
       float stripe=sin(atan(rel.x,rel.z)*9.+rel.y*.94);
       float rib=pow(max(0.,stripe),14.);
       gl_FragColor=vec4(hue,grain*(.62+rib));
       #include <colorspace_fragment>
     }`}),s=new Q(o.geometry(),p,24);s.frustumCulled=!1,a.add(s);let t=new Ft;return(r,d)=>{for(let h=0;h<s.count;h++){let f=Math.floor(h/6),n=h%6,x=f%2?1:-1,c=-21-f*91-n*5,l=c+Math.round((r.z-c)/364)*364,v=n===0?2.59:.65+1.12*N(F(h*1.74)),k=B(l)+x*(19+8*z(n*.95)+3*F(d*.27+h)),w=29+9*F(n*2.2+f)+2.42*z(d*.71-n);t.makeScale(v,v,v).setPosition(k,w,l),s.setMatrixAt(h,t)}s.instanceMatrix.needsUpdate=!0}}function ne(a,i){let m=new rt,o=[];for(let p=0;p<1700;p++)o.push(i()*116,i()*116,i()*116);m.setAttribute("position",new Y(o,3));let u=new Z({uniforms:a,transparent:!0,depthWrite:!1,blending:st,vertexShader:`
     uniform float clock;
     varying float intensity, bubble;
     void main(){
       float f=fract(position.y*9.39);
       bubble=step(.88,f);
       vec3 p=position+vec3(.49*sin(position.z+clock*.78),
          clock*(.19+f*.23+bubble*2.15),clock*.3);
       vec3 delta=mod(p-cameraPosition+58.,116.)-58.;
       float d=length(delta);
       intensity=(.2+.63*f)*(1.-smoothstep(15.,58.,d))*smoothstep(.2,3.,d);
       gl_Position=projectionMatrix*viewMatrix*vec4(delta+cameraPosition,1.);
       gl_PointSize=clamp((bubble*148.+40.)/max(2.,d),1.,20.);
     }`,fragmentShader:`
     varying float intensity,bubble;
     void main(){
       vec2 p=gl_PointCoord*2.-1.;
       float r=length(p);
       float star=1.-smoothstep(.0,1.,r);
       float rim=smoothstep(.57,.84,r)*(1.-smoothstep(.86,1.,r));
       float gleam=1.-smoothstep(.0,.54,length(p+vec2(.34,.32)));
       float glow=mix(star,.29*rim+gleam,bubble);
       gl_FragColor=vec4(.27,.69,.79,intensity*glow);
       #include <colorspace_fragment>
     }`}),e=new Nt(m,u);return e.frustumCulled=!1,e}function ce(a,i,m,o,u){let e=a*A-A/2,p=i*A-A/2,s=new O,t=xt(Gt([m,a,i])),r=[],d=(c,l,v,k,w,b)=>r.push([c,l,v,k*.5,l+w,b*.5]),h=(c,l)=>c>=e&&c<e+A&&l>=p&&l<p+A;$t(s,e,p,o);let f=0;for(let c of[1,4,8,12]){let[l,v,k]=H[c];h(l,k)&&Jt(s,l,v,k,t,d,f),f++}for(let c=0;c<8;c++){let l=-529-c*21,v=B(l);if(!h(v,l))continue;let k=78-3.1*c;for(let b of[-1,1]){let g=v+b*28;et(s,g,-12,l,k+8,3.8,t),d(g,-12,l,7.8,k+12,7.8),s.block(g,k,l,17,5,21,I),s.block(g,k-.6,l,14,.7,21,U,.17),d(g,k,l,17,5,21),c%2===0&&pt(s,g,k,l+4,-13,t)}let w=c%3===0?19:5;s.block(v,k,l,58,4.7,w,W),s.block(v,k-.63,l,58,.81,4,I),s.block(v,k-.83,l,58,.25,1.5,V,1.36),d(v,k-1,l,58,6,w)}for(let c=0;c<H.length-1;c++){let l=H[c][2],v=c%2?1:-1,k=B(l-57)+v*82,w=l-57;h(k,w)&&Lt(s,k,o(k,w)-3,w,t,d,c%3===0);for(let b=0;b<4;b++){let g=l-14-b*24,D=B(g)-v*41;if(g<-505&&g>-700||!h(D,g))continue;let M=(c%3===1?13:28)+t()*13,T=2.24+t(),y=o(D,g)-5,S=t()<.52;s.block(D,-15,g,T*3.9,y+21,T*3.9,W,0,.91),d(D,-15,g,T*3.75,y+21,T*3.75),et(s,D,y+6,g,M,T,t,S),d(D,y,g,T*2.3,M+8,T*2.3),tt(s,D,y+M+6,g,4+t()*5,t)}}let n=N(a*A-B(i*A))<205;if(!n){let c=e+A*(.22+t()*.56),l=p+A*(.22+t()*.56);t()<.38&&Lt(s,c,o(c,l)-4,l,t,d)}for(let c=0;c<(n?47:15);c++){let l=e+A*t(),v=p+A*t(),k=o(l,v),w=N(l-B(v));if(w<19||Math.hypot(l-45,v+1750)<27||k>109)continue;let b=.97+t()**2*(w>43?11:5);N(o(l+b*.71,v)-o(l-b*.71,v))>b*1.52||N(o(l,v+b*.71)-o(l,v-b*.71))>b*1.52||(Qt(s,l,k,v,b,t),b>2.25&&d(l,k-b*.68,v,b*1.5,b*1.37,b*1.52),c%2===0&&pt(s,l+b*.23,k+b*.48,v,4+t()*13,t),c%3!==0&&tt(s,l+b*.3,k+b*.5,v,4+t()*7.8,t),c%4===0&&Bt(s,l,k+b*.45,v,3+t()*6,t))}if(n)for(let c=0;c<32;c++){let l=p+A*t(),v=B(l)+(14+t()*23)*(t()>.5?1:-1);if(h(v,l)&&Math.hypot(v-45,l+1750)>29){let k=o(v,l)-.39;pt(s,v,k-.8,l,5+t()*10,t),tt(s,v+1,k,l,5+t()*9,t),c%2&&(Bt(s,v-1,k,l,3+t()*4,t),tt(s,v-2,k,l+1,3+t()*8,t))}}if(n)for(let c=0;c<110;c++){let l=p+t()*A,v=B(l)+(8+t()*46)*(t()<.5?-1:1);if(!h(v,l)||Math.hypot(v-45,l+1750)<31)continue;let k=o(v,l)-.21,w=.66+t()*2.2;for(let b=0;b<8;b++){let g=b*2.4,D=t()*1.7,M=z(g),T=F(g),y=v+M*D,S=l+T*D,j=w*(.4+t()*.83),P=b%3?2983009:5881484,_=s.point(y-T*.106,k,S+M*.106,P,2,0,.4);s.point(y+T*.106,k,S-M*.106,P,2,0,.4),s.point(y+M*j*.26,k+j,S+T*j*.26,b%5?P:5433052,2.21,b%5?.15:.76),s.indices.push(_,_+1,_+2)}}let x=new lt(s.geometry(),u);return{ix:a,iz:i,mesh:x,solids:r}}function ie(a){let m=new Uint8Array(1179648),o=new ft(m,768,768,zt);o.magFilter=nt,o.minFilter=ct,o.generateMipmaps=!0;let u=new St,e=-a.x/a.y,p=-a.z/a.y;function s(t,r,d){u.set(r,d),m.fill(0);let h=768/2-r,f=768/2-d;function n(x,c,l,v,k,w){if(!(N(x-768/2)>768/2+l+142||N(c-768/2)>768/2+v+142))for(let b=w;b>=k;b-=E(.9,$(l,v)*.74)){let g=x+b*e,D=c+b*p,M=E(0,Math.floor(g-l)),T=$(767,Math.floor(g+l)),y=E(0,Math.floor(D-v)),S=$(767,Math.floor(D+v)),j=Math.round(b+22);for(let P=y;P<=S;P++)for(let _=(P*768+M)*2;_<=(P*768+T)*2;_+=2)j>m[_]&&(m[_]=j)}}for(let x of t.values()){if(N(x.ix*A-r)>A||N(x.iz*A-d)>A)continue;for(let[l,v,k,w,b,g]of x.solids){if(n(l+h,k+f,w,g,v,b),v>26)continue;let D=Math.max(2.2,Math.min(w,g)*.38);for(let M=Math.floor(k+f-g-D);M<k+f+g+D;M++){let T=E(0,N(M-k-f)-g);for(let y=Math.floor(l+h-w-D);y<l+h+w+D;y++){let S=E(0,N(y-l-h)-w),j=(M*768+y)*2+1;m[j]=E(m[j],255*Et(1-(S*S+T*T)/(D*D)))}}}let c=x.mesh.geometry.attributes.position.array;for(let l=0;l<(mt+1)**2;l++){let v=l*3,k=c[v+1];k>15&&n(c[v]+h,c[v+2]+f,3.8,3.8,k-1,k-1)}}o.needsUpdate=!0}return{map:o,center:u,refresh:s}}function re(a,i=0){let m=xt(Gt(i)),o=m()*C;function u(M,T){let y=q(31,60,Math.hypot(M-45,T+1750));if(!y)return 0;let S=q(27,128,N(M-B(T))),j=z(M*.034+.8*z(T*.024))+F(T*.052-M*.017+o),P=z(M*.066-T*.022+o)+.65*F(M*.053+T*.074)+.29*z((M-T)*.23),G=17+56*q(-.93,1.32,P*.64+j*.49)+9*P+9*z(T*.031);return y*(1.97*j+.99*P+S*G)}function e(M,T){let y=Math.floor(M/L)*L,S=Math.floor(T/L)*L,j=(M-y)/L,P=(T-S)/L,_=u(y,S);if(!j&&!P)return _;let G=j>P?u(y+L,S):u(y,S+L);return _*(1-E(j,P))+N(j-P)*G+$(j,P)*u(y+L,S+L)}let p=new Pt;a.add(p),a.fog=new At(549509,.0052),a.background=new at(484739);let s=new It(12255231,2.52),t=new it(-.44,.69,-.61).normalize();s.position.copy(t);let r=new _t(9697023,2374489,1.82);p.add(s,r);let d=ie(t),h={sun:{value:t},clock:{value:0},flecks:{value:Kt()},occlusion:{value:d.map},tileCenter:{value:d.center}},f=new Z({uniforms:h,vertexShader:Yt,fragmentShader:Zt,side:ot}),n=new lt(new Ct(80,24,16),new Z({uniforms:h,vertexShader:Ot,fragmentShader:Xt,side:Mt,depthWrite:!1}));n.frustumCulled=!1,n.renderOrder=8,p.add(n);let x=oe(p,f,m),c=se(p,h,m),l=ne(h,m);p.add(l);let v=new Map,k,w;function b(M,T){h.clock.value=T,x(M,T),c(M,T);let y=Math.round(M.x/A),S=Math.round(M.z/A);if(!(y===k&&S===w)){k=y,w=S;for(let[j,P]of v)N(y-P.ix)<=2&&N(S-P.iz)<=2||(p.remove(P.mesh),P.mesh.geometry.dispose(),v.delete(j));for(let j=y-2;j<=y+2;j++)for(let P=S-2;P<=S+2;P++){let _=j+"/"+P;if(v.has(_))continue;let G=ce(j,P,i,e,f);v.set(_,G),p.add(G.mesh)}d.refresh(v,y*A,S*A)}}function g(M,T=0){let{x:y,y:S,z:j}=M,P=Math.round(y/A),_=Math.round(j/A);for(let G of v.values())if(!(N(G.ix-P)>1||N(G.iz-_)>1)){for(let[vt,bt,kt,wt,gt,yt]of G.solids)if(!(bt>S+T||gt<S-T||N(y-vt)>wt+T||N(j-kt)>yt+T)&&E(N(y-vt)-wt,0)**2+E(N(j-kt)-yt,0)**2+E(bt-S,S-gt,0)**2<=T*T)return!0}return!1}function D(){p.traverse(M=>{M.geometry?.dispose(),M.isInstancedMesh&&(M.material!==f&&M.material.dispose(),M.dispose())}),n.material.dispose(),h.flecks.value.dispose(),d.map.dispose(),l.material.dispose(),f.dispose(),a.remove(p),v.clear()}return b(new it(0,24,0),0),{update:b,height:e,collide:g,points:H.slice(1).map(M=>M.slice()),ceiling:140,dispose:D}}export{re as buildSurface};
