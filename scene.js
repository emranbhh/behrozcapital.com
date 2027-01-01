import {boot,loop,pointer,mix,smooth,clamp,still} from './gl.js?v=2';
const G=boot(document.getElementById('c'));
const secs=[...document.querySelectorAll('section')];
// One row per section: camera angle, height, distance, look height, sun height (deg), sun angle (deg from behind the mark),
// sideways framing, upper-half lift, upper-half turn, field of view
const K=[
 [ .00,1.0,30,5.3,  1.1,-7.6, .30, 0,  0,  .78],
 [ .00,1.0,25,5.6,12.7,  0, .27, 0,  0,  .80],
 [-.42,3.2,20,6.2,15.0, 34,-.27, .5,1.57,.80],
 [-.16,1.3,50,13.5, 21.0, 62, .24, 0,6.283, .80],
 [ .38,4.5,31,8.6, 31.0,105,-.26,5.2,6.283, .80],
 [ .10,9.0,58,-1.5,44.0,140, .00,34.,6.283, .80]];
const pose=()=>{const y=scrollY+innerHeight*.5;let i=0;const mid=secs.map(s=>s.offsetTop+s.offsetHeight*.5);mid[0]=innerHeight*.5;mid[5]=document.documentElement.scrollHeight-innerHeight*.5;
  while(i<4&&y>mid[i+1])i++;const f=clamp((y-mid[i])/(mid[i+1]-mid[i]));return[i+f,K[i].map((a,j)=>mix(a,K[i+1][j],smooth(f)))]};
const LIB=`
#define PI 3.14159265
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec2 skyUV(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,sqrt(clamp(asin(clamp(d.y,-1.,1.))/(PI*.5),0.,1.)));}
`;
if(G){
const {prog,tex,draw,bloom}=G;
// Physically based sky (single scattering), baked to a small texture every frame.
const sky=prog(LIB+`uniform vec3 sun;
vec2 rsi(vec3 r0,vec3 rd,float sr){float b=2.*dot(rd,r0),c=dot(r0,r0)-sr*sr,d=b*b-4.*c;if(d<0.)return vec2(1e5,-1e5);d=sqrt(d);return vec2(-b-d,-b+d)*.5;}
void main(){float az=(uv.x-.5)*2.*PI,el=uv.y*uv.y*PI*.5;vec3 r=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
 const float R=6371e3,A=6471e3;vec3 r0=vec3(0,R+300.,0);const vec3 kR=vec3(5.5e-6,13.0e-6,22.4e-6);const float kM=21e-6;
 vec2 p=rsi(r0,r,A);float st=p.y/18.,t=0.,oR=0.,oM=0.;vec3 sR=vec3(0),sM=vec3(0);
 float mu=dot(r,sun),g=.8,pR=3./(16.*PI)*(1.+mu*mu),pM=3./(8.*PI)*((1.-g*g)*(mu*mu+1.))/(pow(1.+g*g-2.*mu*g,1.5)*(2.+g*g));
 for(int i=0;i<18;i++){vec3 q=r0+r*(t+st*.5);float h=length(q)-R,dR=exp(-h/8e3)*st,dM=exp(-h/1.2e3)*st;oR+=dR;oM+=dM;
  float js=rsi(q,sun,A).y/8.,jt=0.,jR=0.,jM=0.;for(int j=0;j<8;j++){float jh=max(length(q+sun*(jt+js*.5))-R,-2e3);jR+=exp(-jh/8e3)*js;jM+=exp(-jh/1.2e3)*js;jt+=js;}
  vec3 at=exp(-(kM*(oM+jM)+kR*(oR+jR)));sR+=dR*at;sM+=dM*at;t+=st;}
 vec3 c=22.*(pR*kR*sR+pM*kM*sM);
 c+=vec3(.0035,.0065,.016)*(1.-.6*uv.y);o=vec4(c,1);}`);
const scene=prog(LIB+`
uniform sampler2D S;uniform vec2 res;uniform float t,lift,turn,fov,shift,day,el;uniform vec3 ro,ta,sun,sunC;
const float R1=3.05,R2=3.4,GAP=.95,DEP=1.05;
float dsh(vec2 p,float w,float r){return p.x>0.?length(p)-r:max(abs(p.y)-r,-p.x-w);}
float ext(vec2 d){return min(max(d.x,d.y),0.)+length(max(d,0.));}
float low(vec3 p){return ext(vec2(dsh(p.xy-vec2(.55,R2-.7),4.4,R2),abs(p.z)-DEP)+.06)-.06;}
float hiY(){return 2.*R2-.7+GAP+R1+lift;}
float high(vec3 p){p.y-=hiY();float c=cos(turn),s=sin(turn);p.x+=.6;p.xz=mat2(c,-s,s,c)*p.xz;p.x-=.6;return ext(vec2(dsh(p.xy-vec2(.2,0),4.05,R1),abs(p.z)-DEP)+.06)-.06;}
float man(vec3 p){p-=vec3(-1.6,0,9.);float sl=ext(vec2(length(p.xz)-1.15,abs(p.y-.04)-.06));
 vec3 q=p;q.y-=.1;float d=length(vec3(q.x,max(abs(q.y-.36)-.12,0.),q.z)*vec3(1,1,1.2))-.052;d=min(d,length(q-vec3(0,.61,0))-.043);
 vec3 l=q;l.x=abs(l.x)-.032;d=min(d,length(vec3(l.x,max(abs(l.y-.13)-.13,0.),l.z))-.026);return min(sl,d);}
float map(vec3 p){return min(min(low(p),high(p)),man(p));}
vec3 nor(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float march(vec3 o,vec3 d,int n){vec3 m=1./d,c=vec3(-.2,8.,3.);vec3 k=abs(m)*vec3(7.5,17.,8.),a=-m*(o-c)-k,b=-m*(o-c)+k;float tn=max(max(a.x,a.y),max(a.z,.01)),tf=min(b.x,min(b.y,b.z));if(tn>tf)return -1.;
 float s=tn;for(int i=0;i<n;i++){float h=map(o+d*s);if(h<.0012*s*.3+.001)return s;s+=h*.95;if(s>tf)break;}return -1.;}
float shadow(vec3 o,vec3 d){float r=1.,s=.12;for(int i=0;i<28;i++){float h=map(o+d*s);r=min(r,14.*h/s);s+=clamp(h,.1,2.);if(r<.01||s>34.)break;}return clamp(r,0.,1.);}
vec3 skyc(vec3 d){d.y=max(d.y,.085*day);return texture(S,skyUV(d)).rgb;}
float cl;
vec3 full(vec3 d){vec3 c=skyc(d);float m=dot(d,sun);
 if(d.y>.0){vec2 q=d.xz/(d.y+.09);vec2 w=q*vec2(.55,1.7)+vec2(t*.006,0);float n=noise(w)*.5+noise(w*2.1+7.)*.27+noise(w*4.3+3.)*.14+noise(w*9.)*.09;
  cl=smoothstep(.52,.9,n)*smoothstep(.0,.1,d.y)*.8;vec3 lit=skyc(normalize(vec3(sun.x,.03+max(sun.y,0.)*.4,sun.z)))*(.45+1.1*pow(max(m,0.),6.))+sunC*.05*day;
  c=mix(c,lit+c*.55,cl*.75);
  vec2 g=skyUV(d)*vec2(900.,420.);vec2 id=floor(g);float h=hash(id);vec2 f=fract(g)-.5;float st=step(.9935,h)*smoothstep(.36,.0,length(f))*(.5+.5*sin(t*(1.+h*3.)+h*90.));
  c+=st*vec3(.75,.85,1.)*.32*smoothstep(.035,.0,max(c.r,c.b)-.018)*(1.-cl);}
 return c;}
vec3 disc(vec3 d){float a=acos(clamp(dot(d,sun),-1.,1.));return sunC*(smoothstep(.0115,.0098,a)*26.+exp(-a*70.)*1.1);}
vec3 stone(vec3 p,vec3 d,float s){vec3 n=nor(p);float g=noise(p.xy*vec2(1.2,9.))*.5+noise(p.zy*vec2(3.,31.))*.5;
 float sh=max(dot(n,sun),0.);if(sh>0.)sh*=shadow(p+n*.02,sun);
 vec3 alb=vec3(.40,.39,.38)*(.82+.3*g);float ao=clamp(map(p+n*.6)/.6,0.,1.)*.6+.4;
 vec3 amb=skyc(normalize(n+vec3(0,.65,0)))*.75+skyc(vec3(0,1,0))*.35;
 vec3 c=alb*(sunC*sh*1.25+amb*ao+sunC*.05*max(-n.y,0.));
 vec3 r=reflect(d,n);float F=.04+.96*pow(1.-max(dot(-d,n),0.),5.);c+=skyc(vec3(r.x,abs(r.y),r.z))*F*.55*ao;
 float wet=smoothstep(.5,.0,p.y+.12*sin(p.x*2.+t));return c*(1.-.55*wet);}
vec3 wave(vec2 p,float dist){vec2 g=vec2(0);float a=.034,f=.42;vec2 dr=normalize(vec2(.3,1.));for(int i=0;i<8;i++){float fade=exp(-dist*f*.012);float ph=dot(p,dr)*f+t*sqrt(f)*1.25+float(i)*1.7;g+=dr*a*cos(ph+.6*sin(ph*.37))*fade;dr=mat2(.63,-.78,.78,.63)*dr;f*=1.72;a*=.86;}
 g+=(vec2(noise(p*2.6+t*.5),noise(p*2.6-t*.45+40.))-.5)*.05*exp(-dist*.03);return normalize(vec3(-g.x,1.,-g.y));}
void main(){vec2 q=(uv*2.-1.)*vec2(res.x/res.y,1.);q.x-=shift*max(res.x/res.y,.0);
 vec3 f=normalize(ta-ro),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);float z=1./tan(fov*.5);if(res.x<res.y)z*=.62+.38*res.x/res.y;vec3 d=normalize(q.x*r+q.y*u+z*f);
 vec3 c;float vis=0.;float s=march(ro,d,110);float tw=d.y<0.?-ro.y/d.y:1e9;
 if(s>0.&&s<tw){c=stone(ro+d*s,d,s);}
 else if(d.y<0.){vec3 p=ro+d*tw;vec3 n=wave(p.xz,tw);vec3 rr=reflect(d,n);rr.y=abs(rr.y)+.002;rr=normalize(rr);float F=.02+.98*pow(1.-max(dot(-d,n),0.),5.);
  float s2=march(p+vec3(0,.01,0),rr,56);vec3 rc;float hit=0.;
  if(s2>0.){vec3 pp=p+rr*s2;rc=stone(pp,rr,s2);hit=1.;}else rc=full(rr);
  vec3 hv=normalize(sun-d);float sp=pow(max(dot(n,hv),0.),mix(900.,160.,smoothstep(5.,120.,tw)));if(hit<.5)rc+=sunC*sp*5.5*smoothstep(-.02,.02,sun.y);
  vec3 deep=skyc(vec3(0,1,0))*vec3(.10,.22,.27)+sunC*vec3(.004,.012,.014)*max(sun.y,0.);
  c=mix(deep,rc,clamp(F,0.,1.));
  vec3 hz=skyc(normalize(vec3(d.x,.012,d.z)));c=mix(c,hz,1.-exp(-tw*.0021));}
 else{c=full(d);vec3 k=disc(d)*(1.-.6*cl);c+=k;vis=1.;}
 float ga=pow(max(dot(d,sun),0.),40.);o=vec4(c,vis*ga);}`);
const rays=prog(`uniform sampler2D s;uniform vec2 c;uniform float n;float h(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}
void main(){vec2 d=(c-uv)/64.*.92,p=uv+d*h(gl_FragCoord.xy);vec3 a=vec3(0);float w=1.;for(int i=0;i<64;i++){vec4 k=texture(s,p);if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.)a+=min(k.rgb,vec3(5))*k.a*w;w*=.968;p+=d;}o=vec4(a/64.,1);}`);
const post=prog(`uniform sampler2D s,b,r;uniform float ex,t,ry;uniform vec2 res;
vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 e=uv-.5;float ca=dot(e,e)*.0022;vec3 c=vec3(texture(s,uv+e*ca).r,texture(s,uv).g,texture(s,uv-e*ca).b);c+=texture(b,uv).rgb*.055+texture(r,uv).rgb*ry;c*=ex;c*=1.-dot(e,e)*.55;
 float lu=dot(c,vec3(.21,.72,.07));c=max(mix(vec3(lu),c,1.28),0.);c=aces(c*1.35);c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.022;o=vec4(c,1);}`);
const L=tex(320,160);let A,Y;const P=pointer();let cur=null,idx=0;
loop(G,(w,h)=>{A?.free();Y?.free();A=tex(w,h);Y=tex(w>>1,h>>1)},(t,dt)=>{
  const[i,k]=pose();const a=still?1:1-Math.exp(-3.6*dt);cur=cur?cur.map((v,j)=>mix(v,k[j],a)):k.slice();idx=mix(idx,i,a);P.step(dt,2.5);
  let[az,hh,R,ly,el,sa,shift,lift,turn,fov]=cur;const w=A.w,h=A.h,tall=w<h;
  // In squarer windows, step back and push the mark further from the text.
  if(!tall){const k=clamp((1.6-w/h)/.6);R*=1+.32*k;shift*=1+.42*k}
  if(tall){shift*=.0;R*=1.22;ly-=R*.13+7*clamp(idx-4)}
  az+=(P.sx-.5)*.13;hh=Math.max(.55,hh+(P.sy-.5)*1.1+(still?0:Math.sin(t*.5)*.05));
  const ro=[Math.sin(az)*R,hh,Math.cos(az)*R],ta=[-.6,ly,0],E=el*Math.PI/180,S=(sa)*Math.PI/180+az*(sa<40?1-sa/40:0);
  // While the sun is behind the mark it follows the camera, so it always shines through the gap.
  const sun=[-Math.sin(S)*Math.cos(E),Math.sin(E),-Math.cos(S)*Math.cos(E)];
  const lo=clamp(el/22),sunC=[1.0*mix(1.5,3.1,lo),mix(.62,2.9,lo),mix(.22,2.65,lo)].map(x=>x*mix(.55,1,clamp(el/6)));
  draw(sky,{sun},L);
  draw(scene,{S:L,res:[w,h],t,lift,turn,fov,shift,day:clamp((el-8)/25),el,ro,ta,sun,sunC},A);
  // Sun position on screen, for the light shafts.
  const n=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},x3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const f=n(ta.map((v,j)=>v-ro[j])),r=n(x3(f,[0,1,0])),u=x3(r,f);let z=1/Math.tan(fov/2);if(tall)z*=.62+.38*w/h;const d=dt3(sun,f),asp=w/h;
  const sx=(dt3(sun,r)/d*z+shift*asp)/asp*.5+.5,sy=dt3(sun,u)/d*z*.5+.5,front=clamp((d-.55)*4);
  draw(rays,{s:A,c:front?[clamp(sx,-1,2),clamp(sy,-1,2)]:[.5,.5]},Y);
  const b=bloom(A,1.1,7);
  draw(post,{s:A,b,r:Y,ry:front*1.5*(1-clamp((el-14)/20)),ex:mix(mix(.52,.27,clamp(el/11)),.62,clamp((el-13)/16)),t:still?0:t,res:[w,h]},null);
},{max:1.5});
}
