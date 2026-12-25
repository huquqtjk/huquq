// Аниматсияи 2D-и муаллим: ҳамон расми аслӣ, ки ба қабатҳо (сар, бадан, дастҳо) ҷудо шудааст ва дар WebGL ҳаракат мекунад.
type V2=[number,number];
type Pose={w:number,h:number,M:number[],sc:number,r:{p:V2,x0:number,x1:number,a:number},l:{p:V2,c:V2,r:V2,a:number,box?:boolean}};
const POSE:Record<string,Pose>={
 point:{w:1364,h:648,sc:1,M:[.66592,-.00098,-56.856,.00098,.66592,-62.646],r:{p:[640,330],x0:660,x1:980,a:.05},l:{p:[0,0],c:[-999,0],r:[1,1],a:0}},
 explain:{w:1332,h:648,sc:1,M:[.6427,.06521,-71.835,-.06521,.6427,-5.278],r:{p:[800,650],x0:790,x1:990,a:.09},l:{p:[330,720],c:[462,570],r:[150,140],a:.035}},
 stress:{w:1324,h:648,sc:1,M:[.6503,.05526,42.592,-.05526,.6503,-18.889],r:{p:[0,0],x0:9998,x1:9999,a:0},l:{p:[165,610],c:[0,0],r:[1,1],a:.09,box:true}},
 sum:{w:1476,h:648,sc:1,M:[.62981,.08294,11.96,-.08294,.62981,-1.596],r:{p:[860,650],x0:840,x1:1030,a:.09},l:{p:[200,700],c:[280,570],r:[150,130],a:.07}},
 main:{w:1128,h:993,sc:.6,M:[.6,0,0,0,.6,0],r:{p:[715,770],x0:700,x1:900,a:.08},l:{p:[0,0],c:[-999,0],r:[1,1],a:0}}};
const HEAD={w:470,h:550,x:380,y:40},NECK:V2=[655,548],REF:V2=[600,300];
const VS=`attribute vec2 a;uniform vec4 q[2];varying vec2 v;void main(){v=a;vec2 t=mix(q[0].xy,q[0].zw,a.x),b=mix(q[1].xy,q[1].zw,a.x);gl_Position=vec4(mix(t,b,a.y),0.,1.);}`;
const FB=`precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 s;uniform float al,br;uniform vec4 R,L,LC;uniform vec2 ang;uniform float box;
vec2 rot(vec2 p,vec2 c,float a){float k=cos(a),n=sin(a);p-=c;return c+vec2(k*p.x+n*p.y,-n*p.x+k*p.y);}
void main(){vec2 p=v*s;p.y+=br*(1.-p.y/s.y);
float w=smoothstep(R.z,R.w,p.x);p=rot(p,R.xy,ang.x*w);
float e=box>.5?smoothstep(378.,336.,p.x)*smoothstep(590.,430.,p.y):smoothstep(1.,.45,length((p-LC.xy)/LC.zw));p=rot(p,L.xy,ang.y*e);
vec2 u=p/s;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;gl_FragColor=texture2D(t,u)*al;}`;
const FH=`precision highp float;varying vec2 v;uniform sampler2D t;uniform float o,b,bw;uniform vec2 gz;
float P3(vec4 c,float x){return ((c.x*x+c.y)*x+c.z)*x+c.w;}
void main(){vec2 p=v*vec2(470.,550.);float x=p.x/470.,dark=0.,lash=0.,tong=0.;vec2 q=p;
float yb=P3(vec4(-802.406,756.165,85.529,239.41),clamp(x,.61,.86));float u=(p.x-346.)/60.;float h=sqrt(max(0.,1.-u*u));float g=exp(-pow((p.x-342.)/78.,2.));float dy=p.y-yb;
float k=mix(h,g,smoothstep(0.,34.,dy));float d=o*k*(1.-smoothstep(50.,118.,dy));
if(o>0.){float lip=yb+o*h;if(p.y>lip)q.y=p.y-d;else if(p.y>yb-2.&&h>0.){dark=smoothstep(yb-2.,yb+1.,p.y)*smoothstep(lip+.8,lip-.8,p.y);tong=smoothstep(lip-o*h*.5,lip,p.y)*step(9.,o);}else if(p.y>yb-2.)q.y=p.y-d;}
else{float lip=yb+o*h;if(p.y>lip)q.y=p.y-d;}
for(int i=0;i<2;i++){float a=i==0?218.:351.,c=i==0?288.:398.;float e=smoothstep(a-3.,a+5.,p.x)*smoothstep(c+3.,c-5.,p.x);if(e>0.){float xx=clamp(x,(a+1.)/470.,(c-1.)/470.);
float T,B;if(i==0){T=P3(vec4(15697.686,-22305.013,10174.057,-1195.849),xx);B=P3(vec4(0.,-117.606,16.865,309.375),xx);}else{T=P3(vec4(10315.553,-19120.662,10776.572,-1428.658),xx);B=P3(vec4(0.,-595.138,875.858,-65.177),xx);}
T=min(T,B-1.);float l=mix(T,B,b*e),top=T-15.;if(p.y>top&&p.y<l){q.y=top+(p.y-top)*(14./max(1.,l-top));lash=max(lash,b*e*smoothstep(2.6,.6,abs(p.y-l)));}
else if(p.y>=l&&p.y<B){q.x-=gz.x*e*smoothstep(a,a+18.,p.x)*smoothstep(c,c-18.,p.x);}
float bt=smoothstep(T-60.,T-34.,p.y)*smoothstep(T-6.,T-20.,p.y);q.y+=bw*bt*e;}}
vec4 c=texture2D(t,q/vec2(470.,550.));c.rgb=mix(c.rgb,mix(vec3(.10,.025,.03),vec3(.55,.2,.2),tong*.75)*c.a,dark);c.rgb=mix(c.rgb,vec3(.06,.03,.03)*c.a,lash*.85);gl_FragColor=c;}`;
export type Mode='idle'|'talk'|'listen';
export class Teacher{
 cv:HTMLCanvasElement;gl:WebGLRenderingContext|null;pb:any;ph:any;tx:Record<string,WebGLTexture>={};cur='explain';prev='explain';mixT=1;tgt='explain';mode:Mode='idle';level:()=>number=()=>0;
 home:boolean;o=-6;raf=0;t0=performance.now();last=0;blink=0;nb=1.5;gx=0;gt=0;ng=1;dead=false;ready=false;reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;nod=0;ro:ResizeObserver;point=0;
 constructor(cv:HTMLCanvasElement,home:boolean,onReady?:()=>void){this.cv=cv;this.home=home;if(home)this.cur=this.prev=this.tgt='main';
  const gl=this.gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:true,preserveDrawingBuffer:!!(window as any).__shot});
  this.ro=new ResizeObserver(()=>this.size());this.ro.observe(cv);this.size();
  if(!gl)return;const mk=(f:string)=>{const p=gl.createProgram()!;for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,f]]as[number,string][]){const h=gl.createShader(t)!;gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);const u:any={p};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i)!;u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}return u};
  this.pb=mk(FB);this.ph=mk(FH);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);
  for(const p of[this.pb,this.ph]){gl.bindAttribLocation(p.p,0,'a');gl.linkProgram(p.p);const n=gl.getProgramParameter(p.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p.p,i)!;p[a.name.replace('[0]','')]=gl.getUniformLocation(p.p,a.name)}}
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const need=home?['head','main']:['head','explain','point','stress','sum'];
  Promise.all(need.map(n=>new Promise<void>((ok,no)=>{const im=new Image();im.onload=()=>{if(this.dead)return;const t=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);for(const[a,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,v);this.tx[n]=t;ok()};im.onerror=()=>no(n);im.src=`art/${n}.webp`}))).then(()=>{this.ready=true;onReady?.()}).catch(e=>console.error('art',e));
  const loop=()=>{if(this.dead)return;this.raf=requestAnimationFrame(loop);if(!document.hidden)this.draw(performance.now())};loop();}
 size(){const d=Math.min(2,devicePixelRatio||1),w=Math.round(this.cv.offsetWidth*d),h=Math.round(this.cv.offsetHeight*d);if(w&&h&&(this.cv.width!==w||this.cv.height!==h)){this.cv.width=w;this.cv.height=h}}
 pose(n:string){if(!this.home)this.tgt=n}
 off(n:string):V2{const M=POSE[n].M,x=M[0]*REF[0]+M[1]*REF[1]+M[2],y=M[3]*REF[0]+M[4]*REF[1]+M[5];return this.home?[0,0]:[330-x+(n==='stress'?48:0),149-y]}
 draw(now:number){const gl=this.gl;if(!gl||!this.ready||!this.cv.width)return;const t=(now-this.t0)/1000,dt=Math.min(.05,t-this.last);this.last=t;const W=this.cv.width,H=this.cv.height,m=this.reduce?.25:1;
  if(this.mixT>=1&&this.tgt!==this.cur){this.prev=this.cur;this.cur=this.tgt;this.mixT=0}this.mixT=Math.min(1,this.mixT+dt/.3);const e=this.mixT*this.mixT*(3-2*this.mixT);
  const lv=this.mode==='talk'?this.level():0,rest=this.mode==='talk'?-8:-5;const tg=this.mode==='talk'?rest+lv*(24+4*Math.sin(t*9)):rest;this.o+=(tg-this.o)*Math.min(1,dt*22);
  this.nb-=dt;if(this.nb<0){this.blink=1;this.nb=Math.random()<.2?.25:2+Math.random()*3.4}this.blink=Math.max(0,this.blink-dt/.17);const bl=Math.sin(Math.PI*Math.min(1,this.blink));
  this.ng-=dt;if(this.ng<0){this.gt=this.mode==='listen'?-3+Math.random()*2:Math.random()*5-2.5;this.ng=.8+Math.random()*2}this.gx+=(this.gt-this.gx)*Math.min(1,dt*14);
  const talk=this.mode==='talk'?1:0;const hr=m*(.012*Math.sin(t*.9)+talk*(.014*Math.sin(t*2.3)+.01*Math.sin(t*3.7+1)+lv*.008)+(this.mode==='listen'?.02:0)),hy=m*(1.2*Math.sin(t*1.7)+talk*2.2*Math.sin(t*4.1)*lv),br=m*2.2*Math.sin(t*1.7);
  const sH=this.home?993:695,top=this.home?0:-46,xl=this.home?30:58,span=this.home?1110:1240;const S=Math.min(H/sH,W/span),ox=this.home?(W-span*S)/2:0;
  const X=(x:number)=>((x-xl)*S+ox)/W*2-1,Y=(y:number)=>1-((y-top)*S+(H-sH*S))/H*2;
  gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  const body=(n:string,al:number)=>{const P=POSE[n],o=this.off(n),b=this.pb;gl.useProgram(b.p);gl.bindTexture(gl.TEXTURE_2D,this.tx[n]);const x0=X(o[0]),x1=X(o[0]+P.w),y0=Y(o[1]),y1=Y(o[1]+P.h);gl.uniform4fv(b.q,[x0,y0,x1,y0,x0,y1,x1,y1]);gl.uniform2f(b.s,P.w,P.h);gl.uniform1f(b.al,al);gl.uniform1f(b.br,br);gl.uniform4f(b.R,...P.r.p,P.r.x0,P.r.x1);gl.uniform4f(b.L,...P.l.p,0,0);gl.uniform4f(b.LC,...P.l.c,...P.l.r);gl.uniform1f(b.box,P.l.box?1:0);
   const am=m*(.3+.7*talk);gl.uniform2f(b.ang,P.r.a*am*(Math.sin(t*1.9)+.5*Math.sin(t*3.3)),P.l.a*am*(Math.sin(t*2.2+1)+.5*Math.sin(t*3.9)));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
  if(e<1){body(this.prev,1);body(this.cur,e)}else body(this.cur,1);
  const A=POSE[this.prev].M,B=POSE[this.cur].M,oa=this.off(this.prev),ob=this.off(this.cur),c=Math.cos(hr),s=Math.sin(hr);
  const f=(x:number,y:number):V2=>{x+=HEAD.x-NECK[0];y+=HEAD.y-NECK[1];const xx=NECK[0]+c*x-s*y,yy=NECK[1]+s*x+c*y;const g=(M:number[],o:V2):V2=>[M[0]*xx+M[1]*yy+M[2]+o[0],M[3]*xx+M[4]*yy+M[5]+o[1]];const a=g(A,oa),b=g(B,ob);return[X(a[0]+(b[0]-a[0])*e),Y(a[1]+(b[1]-a[1])*e+hy*.6-br*.75)]};
  const h=this.ph;gl.useProgram(h.p);gl.bindTexture(gl.TEXTURE_2D,this.tx.head);gl.uniform4fv(h.q,[...f(0,0),...f(HEAD.w,0),...f(0,HEAD.h),...f(HEAD.w,HEAD.h)]);gl.uniform1f(h.o,this.o);gl.uniform1f(h.b,bl);gl.uniform2f(h.gz,this.gx,0);gl.uniform1f(h.bw,m*(lv>.6?3:0)+(this.mode==='listen'?3:0));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 destroy(){this.dead=true;cancelAnimationFrame(this.raf);this.ro.disconnect();this.gl?.getExtension('WEBGL_lose_context')?.loseContext()}
}
