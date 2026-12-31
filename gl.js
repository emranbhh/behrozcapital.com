// Small WebGL2 helper. No libraries.
export const VS=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const H=`#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 o;
`;
export const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function boot(canvas){
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
  if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))){document.documentElement.classList.add('nogl');return null}
  const fl=gl.getExtension('OES_texture_float_linear')&&gl.getExtension('EXT_color_buffer_float');
  gl.bindVertexArray(gl.createVertexArray());
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error('SHADER '+gl.getShaderInfoLog(x));return x};
  const prog=fs=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,H+fs));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error('LINK '+gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]=[gl.getUniformLocation(p,a.name),a.type,a.size]}return{p,u}};
  const tex=(w,h,full,filter=gl.LINEAR)=>{w=Math.max(1,w|0);h=Math.max(1,h|0);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,full&&fl?gl.RGBA32F:gl.RGBA16F,w,h,0,gl.RGBA,full&&fl?gl.FLOAT:gl.HALF_FLOAT,null);
    for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);
    for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
    return{t,f,w,h,free(){gl.deleteTexture(t);gl.deleteFramebuffer(f)}}};
  const draw=(g,u,to,add)=>{gl.useProgram(g.p);let n=0;
    for(const k in u){const l=g.u[k];if(!l)continue;const v=u[k];
      if(l[1]===gl.SAMPLER_2D){gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,v.t||v);gl.uniform1i(l[0],n++)}
      else if(l[2]>1)gl['uniform'+({[gl.FLOAT]:1,[gl.FLOAT_VEC2]:2,[gl.FLOAT_VEC3]:3,[gl.FLOAT_VEC4]:4})[l[1]]+'fv'](l[0],v);
      else if(typeof v==='number')gl.uniform1f(l[0],v);else gl['uniform'+v.length+'fv'](l[0],v)}
    gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:canvas.width,to?to.h:canvas.height);
    if(add){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)}else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,0,3)};
  const down=prog(`uniform sampler2D s;uniform vec2 px;uniform float th;void main(){vec3 c=texture(s,uv).rgb*4.;c+=texture(s,uv+px*vec2(1,1)).rgb+texture(s,uv+px*vec2(-1,1)).rgb+texture(s,uv+px*vec2(1,-1)).rgb+texture(s,uv+px*vec2(-1,-1)).rgb;c/=8.;c=min(c,vec3(30));float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,1e-4);o=vec4(c,1);}`);
  const up=prog(`uniform sampler2D s;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture(s,uv+px*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.*k,1);}`);
  let B=[];
  const bloom=(src,th=1,n=6)=>{const w=src.w>>1,h=src.h>>1;if(!B[0]||B[0].w!==w||B[0].h!==h||B.length!==n){B.forEach(b=>b.free());B=[...Array(n)].map((_,i)=>tex(w>>i,h>>i))}
    B.forEach((b,i)=>{const s=i?B[i-1]:src;draw(down,{s,px:[1/s.w,1/s.h],th:i?0:th},b)});
    for(let i=n-1;i>0;i--)draw(up,{s:B[i],px:[1/B[i].w,1/B[i].h],k:.85},B[i-1],true);return B[0]};
  return{gl,prog,tex,draw,bloom,canvas};
}
// Runs frame(t,dt,scale) and lowers or raises the internal resolution so weak devices stay smooth.
export function loop(G,resize,frame,{max=1.5,min=.45,budget=19}={}){
  let q=Math.min(devicePixelRatio||1,max),last=0,acc=0,n=0,T=0,cw=0,ch=0,rq=0,cool=0;
  const c=G.canvas,fit=()=>{const w=Math.round(c.clientWidth*q),h=Math.round(c.clientHeight*q);if(w!==cw||h!==ch){cw=w;ch=h;c.width=w;c.height=h;resize(w,h,q)}};
  const tick=ms=>{rq=requestAnimationFrame(tick);const d=last?ms-last:16;last=ms;const dt=Math.min(d,50)/1e3;T+=still?0:dt;
    if(d<200){acc+=d;n++}if(n>=40){const a=acc/n;acc=n=0;cool--;if(a>budget*1.25&&q>min){q=Math.max(min,q*.82);cool=12}else if(a<budget*.93&&cool<0&&q<Math.min(devicePixelRatio||1,max)){q=Math.min(devicePixelRatio||1,max,q*1.1);cool=6}}
    fit();frame(T,dt,q)};
  document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(rq);last=0;if(!document.hidden)rq=requestAnimationFrame(tick)});
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(rq);document.documentElement.classList.add('nogl')});
  rq=requestAnimationFrame(tick);
}
export function pointer(){const p={x:.5,y:.5,sx:.5,sy:.5,vx:0,vy:0,on:false,down:false};
  addEventListener('pointermove',e=>{p.x=e.clientX/innerWidth;p.y=1-e.clientY/innerHeight;p.on=true},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>p.on=false);
  p.step=(dt,k=5)=>{const a=1-Math.exp(-k*dt),ox=p.sx,oy=p.sy;p.sx+=(p.x-p.sx)*a;p.sy+=(p.y-p.sy)*a;p.vx=(p.sx-ox)/Math.max(dt,.001);p.vy=(p.sy-oy)/Math.max(dt,.001)};return p}
