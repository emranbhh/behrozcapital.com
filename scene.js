// A black hole. Every ray is bent step by step by gravity, so the ring, the halo and the warped stars are real lensing.
import {boot,loop,pointer,clamp,still} from './gl.js?v=4';
import {LIB,POST,jit,ease} from './space.js?v=4';
const G=boot(document.getElementById('c'));
if(G){const{prog,tex,draw,bloom}=G;
const scene=prog(LIB+`uniform sampler2D s;uniform vec2 res,off,jit;uniform vec3 ro;uniform float t,zoom,roll,keep;
// The disc: gas in thin lanes, faster near the centre. Two copies fade in and out so the lanes never wind up.
vec4 disc(vec3 p,vec3 v){float r=length(p.xz);if(r<2.7||r>12.5)return vec4(0);float a=atan(p.z,p.x),w=2.1*pow(r,-1.5),d=0.;
 for(int i=0;i<2;i++){float f=fract(t/26.+float(i)*.5),q=a+w*(f-.5)*26.,k=1.-abs(2.*f-1.);vec3 u=vec3(cos(q)*1.7,sin(q)*1.7,r*1.5+float(i)*19.);
  float n=fbm(u)*.55+noise(u*vec3(2.2,2.2,4.6))*.30+noise(u*vec3(4.,4.,15.))*.15;d+=k*n;}
 d=smoothstep(.28,.80,d);float e=smoothstep(2.7,3.25,r)*smoothstep(12.5,5.,r);
 float b=sqrt(.5/(r-1.));vec3 m=normalize(vec3(p.z,0,-p.x));float D=sqrt(1.-b*b)/(1.-b*dot(m,-normalize(v)));
 float I=pow(3.1/r,2.1)*pow(D,2.7)*sqrt(1.-1./r)*(.10+1.75*d*d)*e;
 vec3 c=mix(vec3(.50,.66,1.),vec3(1.,.985,.96),clamp(I*1.1+.15,0.,1.));return vec4(c*I*4.2,clamp(e*(.20+1.0*d),0.,.94));}
void main(){vec2 q=((uv+jit/res)*2.-1.)*vec2(res.x/res.y,1.)-off;float cr=cos(roll),sr=sin(roll);q=mat2(cr,-sr,sr,cr)*q;
 vec3 f=normalize(-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f),v=normalize(f+(q.x*r+q.y*u)*zoom),p=ro,c=vec3(0);
 vec3 hv=cross(p,v);float h2=dot(hv,hv),T=1.;bool in_=false;
 p+=v*hash(vec3(gl_FragCoord.xy,fract(t)*50.))*.25;
 for(int i=0;i<150;i++){float R=length(p);if(R<1.01){in_=true;break;}if(R>24.&&dot(p,v)>0.)break;
  float dt=clamp(.07*R,.05,1.4);if(abs(p.y)<1.&&R<13.)dt=min(dt,.45);
  v+=-1.5*h2*p/pow(R,5.)*dt;vec3 n=p+v*dt;
  if(p.y*n.y<0.){vec4 g=disc(mix(p,n,p.y/(p.y-n.y)),v);c+=T*g.rgb;T*=1.-g.a;if(T<.02)break;}
  p=n;}
 if(!in_&&T>.02)c+=T*stars(normalize(v),zoom*2.4/res.y);
 c=min(c,vec3(14));o=vec4(mix(c,texture(s,uv).rgb,keep),1);}`);
const post=prog(POST);let A,B,n=0;const P=pointer(),t0=performance.now();
loop(G,(w,h)=>{A?.free();B?.free();A=tex(w,h);B=tex(w,h);n=0},(t,dt)=>{if(scrollY>innerHeight)return;
  P.step(dt,1.8);const w=A.w,h=A.h,asp=w/h,tall=asp<.9,e=still?1:ease((performance.now()-t0-100)/4200);
  const az=.6+(P.sx-.5)*1.1+(still?0:Math.sin(t*.07)*.15),el=.115+(P.sy-.5)*.34+(1-e)*.55,D=19+(1-e)*16;
  draw(scene,{s:B,res:[w,h],off:tall?[.06,.30]:[Math.min(.40*asp,.72),.16],jit:jit(n,still),ro:[Math.sin(az)*Math.cos(el)*D,Math.sin(el)*D,Math.cos(az)*Math.cos(el)*D],t:t+40,zoom:tall?.62:.44+.12*clamp((1.6-asp)/.6),roll:-.30,keep:n?.66:0},A);
  [A,B]=[B,A];n++;draw(post,{s:B,b:bloom(B,.7,7),t,ex:.95*Math.min(1,e*1.3),bl:.085,sh:.72},null)});}
