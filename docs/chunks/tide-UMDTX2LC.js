import{C as St,Ca as Z,E as jt,G as it,J as At,K as Dt,L as Pt,M as at,N as Ft,Oa as It,T as Y,Ta as Nt,V as rt,a as X,ba as lt,c as Mt,d as ot,ea as ft,f as st,h as Tt,ha as Q,n as nt,na as Ct,p as ct,u as zt,za as _t}from"./chunk-YRTYNUEU.js";var _=Math.PI*2,F=192,qt=165,ht=32,L=F/ht,{sin:M,cos:j,min:$,max:B,abs:C,sqrt:Ut}=Math,q=(r,n,p)=>r+(n-r)*p,Et=r=>B(0,$(1,r));function K(r,n,p){let e=Et((p-r)/(n-r));return e*e*(3-2*e)}function vt(r){let n=r|0;return()=>(n=Math.imul(n,1664525)+1013904223|0,(n>>>0)/4294967296)}function Gt(r){let n=2166136261;for(let p of String(r))n=Math.imul(n^p.charCodeAt(0),16777619);return n}var H=[[0,24,0],[12,28,-112],[43,34,-239],[22,52,-365],[-18,47,-489],[-51,32,-611],[-22,22,-727],[17,32,-857],[48,52,-983],[27,66,-1102],[-12,51,-1228],[-46,32,-1356],[-20,24,-1488],[17,25,-1615],[45,18,-1750]];function G(r){let n=H.findIndex(u=>u[2]<r);if(n===0)return 0;if(n<0)return H.at(-1)[0];let p=H[n-1],e=H[n];return q(p[0],e[0],K(p[2],e[2],r))}var ut=new Map;function Kt(r){return ut.has(r)||ut.set(r,new at(r).toArray()),ut.get(r)}var V=7400959,U=13537611,W=6649977,O=11120288,N=3425621,Vt=1122090,Wt=2982007,dt=16767900,J=[6845817,8426129,9212809,5794163,7832451],R=class{constructor(){X(this,"xyz",[]);X(this,"rgb",[]);X(this,"surface",[]);X(this,"indices",[])}point(n,p,e,u,t=0,v=0,s=1){let o=this.xyz.length/3;this.xyz.push(n,p,e);let l=Kt(u);return this.rgb.push(l[0]*s,l[1]*s,l[2]*s),this.surface.push(t,v),o}grid(n,p,e,u){this.indices.push(n,p,e,n,e,u)}face(n,p,e,u,t,v=0,s=0,o=1){let l=this.xyz.length/3;for(let m of[n,p,e,u])this.point(m[0],m[1],m[2],t,v,s,o);this.grid(l,l+1,l+2,l+3)}block(n,p,e,u,t,v,s,o=0,l=1){let m=u/2,d=v/2,a=m*l,i=d*l,h=p+t,c=[n-m,p,e+d],f=[n+m,p,e+d],x=[n+m,p,e-d],b=[n-m,p,e-d],k=[n-a,h,e+i],w=[n+a,h,e+i],g=[n+a,h,e-i],S=[n-a,h,e-i];this.face(c,f,w,k,s,0,o),this.face(f,x,g,w,s,0,o),this.face(x,b,S,g,s,0,o),this.face(b,c,k,S,s,0,o),this.face(k,w,g,S,s,0,o,1.3),this.face(b,x,f,c,s,0,o,.68)}tower(n,p,e,u,t=12){let v;for(let[s,o,l,m=0]of u){if(v){let[d,a]=v;for(let i=0;i<t;i++){let h=i*_/t,c=(i+1)*_/t;this.face([n+a*M(h),p+d,e+a*j(h)],[n+a*M(c),p+d,e+a*j(c)],[n+o*M(c),p+s,e+o*j(c)],[n+o*M(h),p+s,e+o*j(h)],l,0,m,i%2?.86:1)}}v=[s,o]}}bow(n,p,e,u,t,v,s,o,l,m=0,d=1){for(let a=0;a<d;a++){let i=q(u,t,a/d),h=q(u,t,(a+1)/d),c=(w,g,S)=>[n+g*j(w),p+g*M(w),e+S],f=c(i,v,0),x=c(i,s,0),b=c(h,s,0),k=c(h,v,0);if(this.face(f,x,b,k,l,0,m),o){let w=c(i,v,-o),g=c(i,s,-o),S=c(h,s,-o),y=c(h,v,-o);this.face(x,g,S,b,l),this.face(w,f,k,y,l),this.face(g,w,y,S,l),this.face(f,w,g,x,l),this.face(k,b,S,y,l)}}}geometry(){let n=new rt;return n.setAttribute("position",new Y(this.xyz,3)),n.setAttribute("pigment",new Y(this.rgb,3)),n.setAttribute("finish",new Y(this.surface,2)),n.setIndex(this.indices),n.computeVertexNormals(),n.computeBoundingSphere(),n}};function Ot(){let n=new Uint8Array(262144),p=vt(8728),e=Array.from({length:4096},p);function u(v,s,o){let l=Math.floor(v),m=Math.floor(s),d=(h,c)=>e[(h&o-1)+64*(c&o-1)],a=K(0,1,v-l),i=K(0,1,s-m);return q(q(d(l,m),d(l+1,m),a),q(d(l,m+1),d(l+1,m+1),a),i)}for(let v=0;v<256;v++)for(let s=0;s<256;s++){let o=s/256,l=v/256,m=(w,g=o,S=l)=>u(g*w,S*w,w),d=m(4),a=m(8),i=m(16),h=m(64),c=o*8+d*.86+M(l*12*_)*.075,f=l*8+a*.59+j(o*8*_)*.094,x=10,b=10;for(let w=Math.floor(c)-1;w<=Math.floor(c)+1;w++)for(let g=Math.floor(f)-1;g<=Math.floor(f)+1;g++){let S=(w&7)+8*(g&7),y=c-w-e[S],T=f-g-e[64+S],z=y*y+T*T;z<x?(b=x,x=z):z<b&&(b=z)}let k=(v*256+s)*4;n[k]=255*(d*.42+a*.29+i*.15+h*.08+p()*.06),n[k+1]=255*(.5+.5*M(_*(l*18+o*3+d*1.1+a*.45))),n[k+2]=255*Math.exp(-15*(Ut(b)-Ut(x))),n[k+3]=255*(h*.56+p()*.44)}let t=new ft(n,256,256);return t.wrapS=t.wrapT=Tt,t.magFilter=nt,t.minFilter=ct,t.generateMipmaps=!0,t.needsUpdate=!0,t}var Ht=`
uniform float clock;
uniform sampler2D flecks;
uniform vec3 sun;
const float surface=${qt}.;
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
  sea*=.78+beam*.37;
  sea+=vec3(.28,.91,.85)*smoothstep(.48,.84,beam)*(.052+.23*dawn+.072*up);
  return sea;
}
`,Rt=`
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
 vec2 p=(w.xz-sun.xz*w.y/sun.y)*.022;
 vec4 roll=texture2D(flecks,p*.67+vec2(clock*.009,-clock*.011));
 float wave=texture2D(flecks,p+vec2(.016,.008)*clock+roll.r*.085).b;
 float caustic=(wave*wave+.19*roll.b)*smoothstep(-.3,.7,light);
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
   color*=.26+(.35+grain.r)*rock.r+rock.a*.6;
   light*=.6+.56*rock.r;
 }else if(coat.x<1.5){
   float sand=smoothstep(.65,.97,N.y);
   vec4 shale=texture2D(flecks,vec2(w.x-w.z,w.y*2.+grain.r*7.)*.058);
   float seafloor=texture2D(occlusion,(w.xz-tileCenter)/768.+.5).g;
   float lines=smoothstep(.18,.46,abs(shale.r-.5));
   color*=.22+.78*grain.r+.46*rock.a;
   color=mix(color*vec3(.46,.76,.87)*(.51+lines*.46+shale.a*.43),color,sand);
   color*=(1.+sand*(rock.g-.5)*.35)*(1.-seafloor*.68);
 }
 if(coat.x>4.5){
   float belly=smoothstep(.0,.8,-N.y);
   color=mix(color,vec3(.11,.29,.34),belly*.88);
 }
 float fill=.22+.78*max(.0,N.y);
 vec3 shade=vec3(.027,.112,.23)+fill*vec3(.09,.24,.31)+light*vec3(1.,1.4,1.12)*(1.-.91*shadow);
 vec3 lit=color*shade*(.42+.76*roll.r+1.24*caustic*(1.-shadow));
 float sheen=pow(max(0.,dot(N,normalize(sun-rd))),26.);
 lit+=vec3(.1,.45,.52)*sheen*(.2+.65*caustic)*(1.-shadow);
 lit+=base*coat.y*(1.2+.21*sin(2.*clock+w.y*.37));
 // Spectral absorption: greens and blues survive after reds disappear.
 vec3 transmission=exp(-dist*vec3(.012,.0061,.0046))*(1.-smoothstep(215.,374.,dist));
 vec3 haze=medium(rd,cameraPosition.y);
 gl_FragColor=vec4(mix(haze,lit,transmission),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;function $t(r,n,p,e){let u=ht,t=u+1,v=L;for(let s=0;s<=u;s++)for(let o=0;o<=u;o++){let l=n+o*v,m=p+s*v,d=e(l,m),a=K(7,28,d),i=a>.62?4478567:a>.08?6717825:10401949,h=r.point(l,d,m,i,1,0,(.8+.15*M(l*.32+m*.13)+.18*j(m*.27-l*.08))*(1-a*.31));o>0&&s>0&&r.grid(h-t-1,h-1,h,h-t)}}function et(r,n,p,e,u,t,v,s=!1){let o=s?[[u+t*.15,t*.7,N],[u+t*.24,.01,W]]:[[u+.14*t,t*.91,O],[u+.28*t,t*.91,U],[u+.46*t,t*1.12,W],[u+.68*t,t*1.16,O],[u+.82*t,t*1.17,N],[u+.94*t,0,N]],l=J[v()*J.length|0];r.tower(n,p,e,[[0,t*1.28],[t*.3,t*1.23,N],[t*.5,t,O],[t*.7,t,W],[t*.78,t*.88,U],[u*.26,t*.84,l],[u*.27,t*.813,N],[u*.68,t*.78,l],[u*.69,t*.752,N],[u,t*.73,l],...o],10),s||r.block(n,p+u+.88*t,e,t*2.52,t*.34,t*2.52,l)}function mt(r,n,p,e,u){let t=(v,s,o,l=0,m=.01)=>r.bow(n,p,e+m,0,_,u*v,u*s,0,o,l,36);t(0,1.02,Vt),t(.89,.98,U,.3,.04),t(.78,.8,V,1.6,.06),t(.48,.53,dt,.4,.06);for(let v=0;v<24;v++){let s=_*v/24;r.bow(n,p,e+.08,s,s+.045,u*(v%3?.62:.55),u*.74,0,dt,.85)}t(.25,.37,U,.6,.08),t(0,.25,V,2.4,.09)}function Jt(r,n,p,e,u,t,v){let s=p+5,o=23,l=16;for(let d of[-1,1]){let a=n+d*(o+6);t(a,-12,e,12,s+12,l+1),r.block(a,-14,e,17,s+9,l,W,0,.7);for(let h=0;h<6;h++){let c=(s+4)/6;r.block(a,-5+h*c,e,13-h*.3,c-.18,l+.2,J[(h+v)%5])}r.block(a,s-.65,e,15,.9,l+1.2,N),r.block(a,s+.3,e,16,.22,l+1.45,U,.55),r.block(a,s+.52,e,16,.41,l+1.4,O);for(let h of[-1,1])et(r,a+h*4.4,-5,e+8.8,s+3,1.86,u),t(a+h*4.4,-6,e+8.8,3.8,s+6,3.8);r.block(a,1,e+8.3,4,s-3,1,Wt);for(let h of[-1,1])r.block(a+h*1.89,1,e+8.95,.18,s-3,.14,U,.6);for(let h=0;h<10;h++){let c=3+(s-8)*h/10;r.block(a,c,e+9,2.15-u()*.9,.17,.1,V,1),r.block(a+d*.4,c+.31,e+9,.19,.72,.1,V,.8)}let i=v===0?29:19+12*u();r.block(a,s+1,e,13,i,13,J[(v+2)%5],0,.56),r.block(a,s+i,e,8,2,8,U,.15),r.block(a,s+i+2,e,7,10,7,O,0,.02),t(a,s,e,9,i+11,10),mt(r,a,s+8,e+6.6,3.4)}let m=25;for(let d=0;d<m;d++){let a=d*Math.PI/m,i=(d+1)*Math.PI/m,h=J[(d*3+v)%5],c=31+u()*.45+(d===12?3:0);r.bow(n,s,e+8,a+.002,i-.002,o,c,l,h),r.bow(n,s,e+8.12,a,i,o,o+.46,0,U,.82),r.bow(n,s,e+8.2,a,i,o+.62,o+.74,0,V,1.3),r.bow(n,s,e+8.12,a,i,o+1,o+2.2,0,N),r.bow(n,s,e+8.13,a,i,c-.94,c-.11,0,O);let f=n+(o+c)*.5*j((a+i)*.5),x=s+(o+c)*.5*M((a+i)*.5);r.bow(f,x,e+8.2,0,_,.36,.83,0,d%3?U:V,d%3?.52:1.75,4),t(f,x-3.5,e,7,7,l)}r.block(n,s+o-2.6,e+8.3,11,13,1.5,N),mt(r,n,s+o+4,e+9.3,5.25),t(n,s+o-2.6,e+8,11,13,3)}function Lt(r,n,p,e,u,t,v=!1){let s=v?50:34,o=v?43:27,l=v?22:14,m=p+9;for(let i=0;i<5;i++){let h=6-i*1.5,c=i===0?-12:p+1+i*1.6,f=p+2.6+i*1.6;r.block(n,c,e,s+h*2,f-c,o+h*2,i%2?W:N),t(n,c,e,s+h*2,f-c,o+h*2)}let d=u()<.4&&!v,a=v?6:5;for(let i=0;i<a;i++){let h=n+(i/(a-1)-.5)*(s-5),c=d&&i<2?l*(.36+.5*u()):l;et(r,h,m,e+o*.44,c,v?1.95:1.56,u,c<l),t(h,m,e+o*.44,3.8,c+1,3.8)}r.block(n,m,e,s-1,l+1,o*.54,N),t(n,m,e,s-1,l+1,o*.54);for(let i=0;i<5;i++){let h=n+(i-2)*s*.17;r.block(h,m,e+o*.27+.15,s*.11,l*.81,.4,Vt),r.block(h,m+l*.15,e+o*.27+.42,s*.019,l*.54,.2,V,.88)}if(!d){let i=m+l+1.5;r.block(n,i,e,s+2,1.5,o+2,O),r.block(n,i+1.5,e,s+1,.37,o+1,U,.45),r.block(n,i+1.87,e,s+4,1.6,o+5,W),r.block(n,i+3.46,e,s+1,l*.31,o+1,Wt,0,.53),t(n,i,e,s+3,3.46+l*.31,o+3),v&&(r.block(n,i+10,e,12,23,12,W,0,.55),r.block(n,i+33,e,7,7,7,U,0,.02),t(n,i+10,e,10,30,10),mt(r,n,i+2,e+o*.5+3,4.2))}}function Qt(r,n,p,e,u,t){let s=t()*_,o;for(let l=0;l<4;l++){let m=[];for(let d=0;d<6;d++){let a=s+d*_/6,i=[1.29,.88,.57,.03][l]*u*(.8+t()*.36);m.push(r.point(n+i*M(a)+u*.14*l,p+u*([-1.79,.12,.58,.69][l]+t()*.13),e+i*j(a),6517862,0,0,.62+l*.14))}if(o)for(let d=0;d<6;d++)r.grid(o[d],o[(d+1)%6],m[(d+1)%6],m[d]);o=m}}function pt(r,n,p,e,u,t){let v=[4352066,3176272,2329453,6532201],s=3+Math.floor(t()*5);for(let o=0;o<s;o++){let l=t()*_,m=u*(.62+t()*.42),d=t()*_,a=v[Math.floor(t()*4)];for(let i=0;i<=7;i++){let h=i/7,c=l+h*2.4,f=m*.07*(M(d+h*8)*.7+2.8*h),x=m*.047*(1-h*h+.03),b=n+M(l)*f,k=e+j(l)*f,w=r.point(b-M(c)*x,p+h*m,k-j(c)*x,a,2+h,0,.4+h*.6);r.point(b+M(c)*x,p+h*m,k+j(c)*x,a,2+h,.04,.5+h),i&&r.grid(w-2,w-1,w+1,w)}}}function Bt(r,n,p,e,u,t){let v=t()>.5?16743529:11110128;for(let s=0;s<5;s++){let o=u*(.042+t()*.12),l=u*(.32+t()*.69),m=u*(t()-.5)*1.1,d=u*(t()-.5);r.tower(n+m,p,e+d,[[-.76*u,o*.63],[l*.75,o*.8,5650009,.18],[l,o,v,.54],[l+.03,o*.63,dt,.92],[l-o,.1*o,3677756]],6)}}function tt(r,n,p,e,u,t){let v=t()>.64?1369057:t()>.5?16745579:10194175,s=t()*_,o=j(s),l=M(s);function m(d,a,i,h,c,f){let x=d+M(i)*c,b=a+j(i)*c,k=h*.62,w=.11+f*f*.075;if(r.face([n+(d-h)*o,p+a,e+(d-h)*l],[n+(d+h)*o,p+a,e+(d+h)*l],[n+(x+k)*o,p+b,e+(x+k)*l],[n+(x-k)*o,p+b,e+(x-k)*l],v,2.1,w),f<4)for(let g of[-1,1])m(x,b,i*.82+g*(.32+t()*.69),k,c*(.54+t()*.32),f+1)}m(0,0,0,u*.062,u*.35,0)}function te(){let r=new R,n=36,p=12;for(let e=0;e<=n;e++){let u=e*2/n-1,t=C(u),v=-.39+.65*t*t-.04*M(t*_),s=.42+.14*t-.26*t*t;for(let o=0;o<=p;o++){let l=o/p,m=q(v,s,l),d=(.105*Math.exp(-14*u*u)+.04)*M(l*Math.PI)**.72-.14*t+.18*t**3,a=o===1?5025466:o===0||o===p?11132901:1522520,i=r.point(u,d,m,a,5,o===0?.37:0);e&&o&&r.grid(i-p-2,i-1,i,i-p-1)}}for(let e of[-1,1]){r.face([e*.14,.009,-.39],[e*.23,.01,-.39],[e*.17,.086,-.56],[e*.12,.07,-.54],5275792,5),r.face([e*.081,.05,.22],[e*.018,.14,.42],[e*.069,.013,.46],[e*.041,.013,.31],1324102,5);for(let u=0;u<32;u++){let t=.14+u%16*.04,v=e*t,s=-.12+t*t*.51+.018*M(u*1.4)+(u>=16?.14:0),o=(.105*Math.exp(-14*t*t)+.04)*M((s+.39-.65*t*t+.04*M(t*_))/(.81+.14*t-.91*t*t+.04*M(t*_))*Math.PI)**.72-.14*t+.18*t**3+.015;r.face([v-.012,o,s],[v,o+.008,s-.012],[v+.012,o,s],[v,o,s+.012],V,5,1.08)}}for(let e=0;e<12;e++){let u=e/12,t=.35+u*.83,v=.018*(1-u);r.face([-v,.015,t],[v,.015,t],[v*.84,.015,t+.07],[-v*.84,.015,t+.07],4166045,5,.3)}return r.geometry()}function ee(){let r=new R,n=[[-.57,.01],[-.32,.19],[.07,.23],[.41,.054]];for(let p=0;p<n.length;p++){let[e,u]=n[p];for(let t=0;t<=6;t++){let v=t*_/6,s=r.point(u*.49*M(v),u*j(v),e,t===0||t===6?1329492:t===3?16768669:p===1?16752448:9294797,4,t===3?.25:.14);p&&t&&r.grid(s-8,s-1,s,s-7)}}for(let p of[-1,1])r.face([0,0,.32],[0,p*.052,.4],[0,p*.24,.65],[0,p*.026,.57],16757061,4,.32),r.face([0,0,.02],[0,p*.15,-.08],[0,p*.28,.14],[0,p*.13,.18],3698552,4);return r.geometry()}function oe(r,n,p){let e=new Q(te(),n,6),u=34,t=5,v=new Q(ee(),n,u*t),s=Array.from({length:v.count},()=>[(p()-.5)*17,(p()-.5)*6.7,(p()-.5)*11,p()*1.35+.59]),o=new Dt;for(let m of[e,v])m.frustumCulled=!1,m.instanceMatrix.setUsage(St),r.add(m);let l=(m,d,a,i,h,c,f,x)=>{o.position.set(a,i,h),o.rotation.set(.022,c,f,"YXZ"),o.scale.setScalar(x),o.updateMatrix(),m.setMatrixAt(d,o.matrix)};return(m,d)=>{for(let a=0;a<e.count;a++){let i=-82-Math.floor(a/2)*174-a%2*18,h=i+Math.round((m.z-i)/522)*522,c=d*.193-1.08+a*3.1,f=G(h)+34*M(c);l(e,a,f,45+9*M(a*1.3)+2*j(c*3),h+30*j(c),Math.atan2(-34*j(c),30*M(c)),.26+.22*j(c),a%2===0?14.1:7.6)}for(let a=0;a<t;a++){let i=-33-a*82,h=i+Math.round((m.z-i)/410)*410,c=d*.34+1.1+a*3.8,f=G(h)+25*M(c),x=19+6*M(3.21*a)+a*4.6,b=Math.atan2(-25*j(c),18*M(c));for(let k=0;k<u;k++){let w=a*u+k,[g,S,y,T]=s[w];l(v,w,f+g+M(d*.72+k),x+S+j(c*3+g*.36),h+y+18*j(c),b+.19*M(d*1.1+w),.22*M(c+k),T)}}e.instanceMatrix.needsUpdate=v.instanceMatrix.needsUpdate=!0}}function se(r,n,p){let e=new R,u=18,t=0;for(let[l,m,d]of[[.66,.018,.54],[.58,.44,.19],[.32,.81,.14],[.07,.98,.12],[0,1,.55],[-.049,.94,.33]]){for(let a=0;a<=u;a++){let i=a*_/u,h=e.point(m*M(i),l+m*.046*j(6*i),m*j(i),7077375,1,d);a&&t&&e.grid(h-u-2,h-u-1,h,h-1)}t++}for(let l=0;l<13;l++){let m=l*_/13,d=l%3?1+p():2.3+p()*1.25;for(let a=0;a<10;a++){let i=a/9,h=(l%3?.86:.33)*(1-i*.34),c=(l%3?.012:.073)*(1.04-i),f=M(m)*h+.168*i*M(i*8+m),x=j(m)*h+.21*i*j(i*5+m),b=l%3?6290174:13344511,k=e.point(f-c,-d*i,x,b,0,.51);e.point(f+c,-d*i,x,b,0,.45),a&&e.grid(k-2,k-1,k+1,k)}}let v=new Z({uniforms:n,side:ot,transparent:!0,blending:st,depthWrite:!1,vertexShader:`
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
     }`}),s=new Q(e.geometry(),v,24);s.frustumCulled=!1,r.add(s);let o=new At;return(l,m)=>{for(let d=0;d<s.count;d++){let a=Math.floor(d/6),i=d%6,h=a%2?1:-1,c=-21-a*91-i*5,f=c+Math.round((l.z-c)/364)*364,x=i===0?2.59:.65+1.12*C(j(d*1.74)),b=G(f)+h*(19+8*M(i*.95)+3*j(m*.27+d)),k=29+9*j(i*2.2+a)+2.42*M(m*.71-i);o.makeScale(x,x,x).setPosition(b,k,f),s.setMatrixAt(d,o)}s.instanceMatrix.needsUpdate=!0}}function ne(r,n){let p=new rt,e=[];for(let v=0;v<1700;v++)e.push(n()*116,n()*116,n()*116);p.setAttribute("position",new Y(e,3));let u=new Z({uniforms:r,transparent:!0,depthWrite:!1,blending:st,vertexShader:`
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
     }`}),t=new Ct(p,u);return t.frustumCulled=!1,t}function ce(r,n,p,e,u){let t=r*F-F/2,v=n*F-F/2,s=new R,o=vt(Gt([p,r,n])),l=[],m=(c,f,x,b,k,w)=>l.push([c,f,x,b*.5,f+k,w*.5]),d=(c,f)=>c>=t&&c<t+F&&f>=v&&f<v+F;$t(s,t,v,e);let a=0;for(let c of[1,4,8,12]){let[f,x,b]=H[c];d(f,b)&&Jt(s,f,x,b,o,m,a),a++}for(let c=0;c<8;c++){let f=-529-c*21,x=G(f);if(!d(x,f))continue;let b=78-3.1*c;for(let w of[-1,1]){let g=x+w*28;et(s,g,-12,f,b+8,3.8,o),m(g,-12,f,7.8,b+12,7.8),s.block(g,b,f,17,5,21,N),s.block(g,b-.6,f,14,.7,21,U,.17),m(g,b,f,17,5,21),c%2===0&&pt(s,g,b,f+4,-13,o)}let k=c%3===0?19:5;s.block(x,b,f,58,4.7,k,W),s.block(x,b-.63,f,58,.81,4,N),s.block(x,b-.83,f,58,.25,1.5,V,1.36),m(x,b-1,f,58,6,k)}for(let c=0;c<H.length-1;c++){let f=H[c][2],x=c%2?1:-1,b=G(f-57)+x*82,k=f-57;d(b,k)&&Lt(s,b,e(b,k)-3,k,o,m,c%3===0);for(let w=0;w<4;w++){let g=f-14-w*24,S=G(g)-x*41;if(g<-505&&g>-700||!d(S,g))continue;let y=(c%3===1?13:28)+o()*13,T=2.24+o(),z=e(S,g)-5,A=o()<.52;s.block(S,-15,g,T*3.9,z+21,T*3.9,W,0,.91),m(S,-15,g,T*3.75,z+21,T*3.75),et(s,S,z+6,g,y,T,o,A),m(S,z,g,T*2.3,y+8,T*2.3),tt(s,S,z+y+6,g,4+o()*5,o)}}let i=C(r*F-G(n*F))<205;if(!i){let c=t+F*(.22+o()*.56),f=v+F*(.22+o()*.56);o()<.38&&Lt(s,c,e(c,f)-4,f,o,m)}for(let c=0;c<(i?47:15);c++){let f=t+F*o(),x=v+F*o(),b=e(f,x),k=C(f-G(x));if(k<19||Math.hypot(f-45,x+1750)<27||b>109)continue;let w=.97+o()**2*(k>43?11:5);C(e(f+w*.71,x)-e(f-w*.71,x))>w*1.52||C(e(f,x+w*.71)-e(f,x-w*.71))>w*1.52||(Qt(s,f,b,x,w,o),w>2.25&&m(f,b-w*.68,x,w*1.5,w*1.37,w*1.52),c%2===0&&pt(s,f+w*.23,b+w*.48,x,4+o()*13,o),c%3!==0&&tt(s,f+w*.3,b+w*.5,x,4+o()*7.8,o),c%4===0&&Bt(s,f,b+w*.45,x,3+o()*6,o))}if(i)for(let c=0;c<32;c++){let f=v+F*o(),x=G(f)+(14+o()*23)*(o()>.5?1:-1);if(d(x,f)&&Math.hypot(x-45,f+1750)>29){let b=e(x,f)-.39;pt(s,x,b-.8,f,5+o()*10,o),tt(s,x+1,b,f,5+o()*9,o),c%2&&(Bt(s,x-1,b,f,3+o()*4,o),tt(s,x-2,b,f+1,3+o()*8,o))}}let h=new lt(s.geometry(),u);return{ix:r,iz:n,mesh:h,solids:l}}function ie(r){let p=new Uint8Array(1179648),e=new ft(p,768,768,zt);e.magFilter=nt,e.minFilter=ct,e.generateMipmaps=!0;let u=new jt,t=-r.x/r.y,v=-r.z/r.y;function s(o,l,m){u.set(l,m),p.fill(0);let d=768/2-l,a=768/2-m;function i(h,c,f,x,b,k){if(!(C(h-768/2)>768/2+f+142||C(c-768/2)>768/2+x+142))for(let w=k;w>=b;w-=B(.9,$(f,x)*.74)){let g=h+w*t,S=c+w*v,y=B(0,Math.floor(g-f)),T=$(767,Math.floor(g+f)),z=B(0,Math.floor(S-x)),A=$(767,Math.floor(S+x)),P=Math.round(w+22);for(let D=z;D<=A;D++)for(let I=(D*768+y)*2;I<=(D*768+T)*2;I+=2)P>p[I]&&(p[I]=P)}}for(let h of o.values()){if(C(h.ix*F-l)>F||C(h.iz*F-m)>F)continue;for(let[f,x,b,k,w,g]of h.solids){if(i(f+d,b+a,k,g,x,w),x>26)continue;let S=Math.max(2.2,Math.min(k,g)*.38);for(let y=Math.floor(b+a-g-S);y<b+a+g+S;y++){let T=B(0,C(y-b-a)-g);for(let z=Math.floor(f+d-k-S);z<f+d+k+S;z++){let A=B(0,C(z-f-d)-k),P=(y*768+z)*2+1;p[P]=B(p[P],255*Et(1-(A*A+T*T)/(S*S)))}}}let c=h.mesh.geometry.attributes.position.array;for(let f=0;f<(ht+1)**2;f++){let x=f*3,b=c[x+1];b>15&&i(c[x]+d,c[x+2]+a,3.8,3.8,b-1,b-1)}}e.needsUpdate=!0}return{map:e,center:u,refresh:s}}function re(r,n=0){let p=vt(Gt(n)),e=p()*_;function u(y,T){let z=K(31,60,Math.hypot(y-45,T+1750));if(!z)return 0;let A=K(27,128,C(y-G(T))),P=M(y*.034+.8*M(T*.024))+j(T*.052-y*.017+e),D=M(y*.066-T*.022+e)+.65*j(y*.053+T*.074)+.29*M((y-T)*.23),E=17+56*K(-.93,1.32,D*.64+P*.49)+9*D+9*M(T*.031);return z*(1.97*P+.99*D+A*E)}function t(y,T){let z=Math.floor(y/L)*L,A=Math.floor(T/L)*L,P=(y-z)/L,D=(T-A)/L,I=u(z,A);if(!P&&!D)return I;let E=P>D?u(z+L,A):u(z,A+L);return I*(1-B(P,D))+C(P-D)*E+$(P,D)*u(z+L,A+L)}let v=new Pt;r.add(v),r.fog=new Ft(549509,.0052),r.background=new at(484739);let s=new Nt(12255231,2.52),o=new it(-.44,.69,-.61).normalize();s.position.copy(o);let l=new It(9697023,2374489,1.82);v.add(s,l);let m=ie(o),d={sun:{value:o},clock:{value:0},flecks:{value:Ot()},occlusion:{value:m.map},tileCenter:{value:m.center}},a=new Z({uniforms:d,vertexShader:Yt,fragmentShader:Zt,side:ot}),i=new lt(new _t(80,24,16),new Z({uniforms:d,vertexShader:Rt,fragmentShader:Xt,side:Mt,depthWrite:!1}));i.frustumCulled=!1,i.renderOrder=8,v.add(i);let h=oe(v,a,p),c=se(v,d,p),f=ne(d,p);v.add(f);let x=new Map,b,k;function w(y,T){d.clock.value=T,h(y,T),c(y,T);let z=Math.round(y.x/F),A=Math.round(y.z/F);if(!(z===b&&A===k)){b=z,k=A;for(let[P,D]of x)C(z-D.ix)<=2&&C(A-D.iz)<=2||(v.remove(D.mesh),D.mesh.geometry.dispose(),x.delete(P));for(let P=z-2;P<=z+2;P++)for(let D=A-2;D<=A+2;D++){let I=P+"/"+D;if(x.has(I))continue;let E=ce(P,D,n,t,a);x.set(I,E),v.add(E.mesh)}m.refresh(x,z*F,A*F)}}function g(y,T=0){let{x:z,y:A,z:P}=y,D=Math.round(z/F),I=Math.round(P/F);for(let E of x.values())if(!(C(E.ix-D)>1||C(E.iz-I)>1)){for(let[xt,bt,wt,kt,gt,yt]of E.solids)if(!(bt>A+T||gt<A-T||C(z-xt)>kt+T||C(P-wt)>yt+T)&&B(C(z-xt)-kt,0)**2+B(C(P-wt)-yt,0)**2+B(bt-A,A-gt,0)**2<=T*T)return!0}return!1}function S(){v.traverse(y=>{y.geometry?.dispose(),y.isInstancedMesh&&(y.material!==a&&y.material.dispose(),y.dispose())}),i.material.dispose(),d.flecks.value.dispose(),m.map.dispose(),f.material.dispose(),a.dispose(),r.remove(v),x.clear()}return w(new it(0,24,0),0),{update:w,height:t,collide:g,points:H.slice(1).map(y=>y.slice()),ceiling:140,dispose:S}}export{re as buildSurface};
