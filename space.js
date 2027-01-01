// Pieces the three space options share: noise, stars and the final grade.
export const LIB=`
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 layer(vec3 d,float S,float cut,float px){vec3 i=floor(d*S),h=hash3(i);if(h.x<cut)return vec3(0);vec3 c=normalize((i+.5+(hash3(i+9.)-.5)*.5)/S);float q=length(c-d)/px;
 return exp(-q*q)*pow((h.x-cut)/(1.-cut),5.)*mix(vec3(.72,.83,1.),vec3(1.,.93,.84),h.y);}
vec3 stars(vec3 d,float px){vec3 c=layer(d,34.,.93,px*1.0)*7.+layer(d,120.,.86,px*.72)*1.5;
 float b=exp(-pow(dot(d,normalize(vec3(.35,.8,-.3)))*3.2,2.));float n=fbm(d*3.+4.);c*=.6+1.3*b*n;c+=vec3(.55,.68,1.)*b*n*n*.022;return c;}`;
export const POST=`uniform sampler2D s,b;uniform float t,ex,bl,sh,sw,full;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=(texture(s,uv).rgb+texture(b,uv).rgb*bl)*ex;c*=1.-sh*smoothstep(max(sw,.75),max(sw,.75)-.65,uv.x)*smoothstep(.62,.18,uv.y);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c*=max(full,smoothstep(0.,.14,uv.y));c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.016;o=vec4(c,1);}`;
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=i/b|0}return r};
export const jit=(n,still)=>still?[0,0]:[hal(n%16+1,2)-.5,hal(n%16+1,3)-.5];
export const ease=x=>1-Math.pow(1-Math.min(1,Math.max(0,x)),4);
