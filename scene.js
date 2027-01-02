// One dark room. A B cut through the far wall, and a light behind it that follows the cursor.
import {boot,loop,pointer,mix,smooth,clamp,still} from './gl.js?v=6';
const G=boot(document.getElementById('c'));
if(G){
const{prog,tex,draw,bloom}=G;
const scene=prog(`uniform sampler2D s;uniform vec2 res,off;uniform vec3 ro,ta,L;uniform vec2 jit;uniform float t,fov,open,fr,keep,dim;
const float TH=1.1,R1=2.45,R2=2.85;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);}
float half_(vec2 p,float w,float r){vec2 d=vec2(-p.x-w,abs(p.y)-r);return p.x>0.?length(p)-r:length(max(d,0.))+min(max(d.x,d.y),0.);}
float sdB(vec2 p){return min(half_(p-vec2(.75,R2),3.6,R2),half_(p-vec2(.55,2.*R2+.5+R1),3.4,R1))+(1.-open)*2.9;}
// How much of the light reaches p through the opening. Edges soften with distance, as real shadows do.
float vis(vec3 p){float k=-L.z/(p.z-L.z);vec2 q=mix(L.xy,p.xy,k);float w=.02+.62*p.z/(p.z-L.z);return smoothstep(w,-w,sdB(q));}
vec3 back(vec3 d,vec3 p){vec2 q=p.xy-vec2(L.x*.55,L.y*.40);return vec3(.96,.98,1.)*(.13+3.4*exp(-dot(q,q)*.034)+.35*exp(-p.y*.5));}
void main(){
 vec2 q=((uv+jit/res)*2.-1.)*vec2(res.x/res.y,1.)-off;
 vec3 f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f),d=normalize(f+(q.x*r+q.y*u)*tan(fov*.5));
 float tw=-ro.z/d.z,tf=d.y<0.?-ro.y/d.y:1e5;bool fl=tf<tw;float T=min(tw,tf);vec3 p=ro+d*T,c=vec3(0);
 if(fl){
  vec3 l=L-p;float v=vis(p),nl=max(normalize(l).y,0.);
  float g=noise(vec3(p.xz*vec2(1.1,1.5),0))*.6+noise(vec3(p.xz*5.,3.))*.4;
  c+=v*nl*620./dot(l,l)*(.30+.12*g);
  // Polished floor: the opening mirrored, blurrier further from the wall.
  vec3 rd=vec3(d.x,-d.y,d.z);float k=-p.z/rd.z;vec3 m=p+rd*k;float w=.05+p.z*(.055+.05*g);float fre=.05+.6*pow(1.-abs(d.y),5.);
  c+=smoothstep(w,-w,sdB(m.xy))*fre*1.5*back(d,m);c*=mix(1.,dim,smoothstep(1.,12.,p.z));
  c+=.020*exp(-max(length(p.xz-vec2(0,4.))-4.,0.)*.16)*open;
 }else{
  float s=sdB(p.xy);
  if(s<0.){
   vec3 b=p;float z=0.;bool side=false;
   for(int i=0;i<14;i++){z+=TH/14.;b=p+d*(z/-d.z);if(sdB(b.xy)>0.){side=true;break;}}
   if(side){vec2 e=vec2(.02,0);vec2 n=normalize(vec2(sdB(b.xy+e)-sdB(b.xy-e),sdB(b.xy+e.yx)-sdB(b.xy-e.yx)));vec3 l=normalize(L-b);
    c=vec3(.10+.9*max(dot(vec3(-n,0),l),0.))*(.35+.9*z/TH);}
   else c=back(d,b);
   
  }else{float g=noise(p*vec3(.7,.35,1.))*.5+noise(p*vec3(6.,2.,1.))*.25;c+=(.006+.05*exp(-p.y*.22)*exp(-abs(p.x-.5)*.11)+.045*exp(-s*1.1))*(.6+.6*g)*open;}
 }
 // Light hanging in the air.
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(fr,64.),vec2(.06711056,.00583715))));
 const int N=44;float a=max(T-34.,0.),h=(T-a)/float(N),sc=0.;
 for(int i=0;i<N;i++){vec3 x=ro+d*(a+(float(i)+j)*h);if(x.z<.01)break;float v=vis(x);if(v>.002){vec3 l=L-x;float m=noise(x*.33+vec3(t*.10,-t*.05,t*.07))*.65+noise(x*.95-vec3(t*.12,t*.05,0))*.35;
   sc+=v*(.25+1.5*m*m)*(330./dot(l,l))*h*(.55+.9*pow(max(dot(normalize(l),d),0.),5.));}}
 c+=sc*.062*vec3(.95,.98,1.);
 vec3 o0=texture(s,uv).rgb;o=vec4(mix(c,o0,keep),1);}`);
const post=prog(`uniform sampler2D s,b;uniform float t;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture(s,uv).rgb+texture(b,uv).rgb*.05;c=max(c-.003,0.);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
 c*=smoothstep(0.,.16,uv.y);c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.018;o=vec4(c,1);}`);
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0}return r};
let A,B,n=0,lx=-5,ly=21;const P=pointer(),t0=performance.now();
loop(G,(w,h)=>{A?.free();B?.free();A=tex(w,h);B=tex(w,h);n=0},(t,dt)=>{
  if(scrollY>innerHeight)return;
  P.step(dt,2);const w=A.w,h=A.h,asp=w/h,tall=asp<.9,drift=still?0:Math.sin(t*.22)*2.2;
  lx=-3.5-(P.sx-.5)*17+drift;ly=21+(P.sy-.5)*9;
  const e=still?1:clamp((performance.now()-t0-250)/2800),open=1-Math.pow(1-e,4);
  const z=tall?1.5:1+.3*clamp((1.6-asp)/.6);
  draw(scene,{s:B,res:[w,h],off:tall?[.0,.30]:[Math.min(.40*asp,.75),.06],ro:[-9*(tall?.6:1),4.2,31*z],ta:[0,4.6,0],L:[lx,ly,-13],t,fov:.56,open,fr:n,jit:still?[0,0]:[hal(n%16+1,2)-.5,hal(n%16+1,3)-.5],dim:tall?.22:1,keep:n?(e<1?.6:.88):0},A);
  [A,B]=[B,A];n++;
  draw(post,{s:B,b:bloom(B,1,6),t},null);
});
}
