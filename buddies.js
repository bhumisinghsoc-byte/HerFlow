// HerFlow studio. Shared parametric meshes, per-instance transforms and materials.
function buddyStudio(){
 const canvas=document.createElement('canvas'),size=384
 canvas.width=canvas.height=size
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL2 unavailable')
 const vert=`#version 300 es
 layout(location=0) in vec3 pos;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 center;
 layout(location=3) in vec3 scale;
 layout(location=4) in vec3 angles;
 layout(location=5) in vec3 color;
 layout(location=6) in vec3 surface;
 out vec3 P,N,C,S;
 uniform bool depthPass; uniform float yaw;
 vec3 lightSpace(vec3 p){return vec3((p.xy-vec2(-.64,.88)*p.z)*.43,-p.z*.45);}
 void main(){
 vec3 c=cos(angles),s=sin(angles);
 mat3 r=mat3(c.z,s.z,0,-s.z,c.z,0,0,0,1)*mat3(c.y,0,-s.y,0,1,0,s.y,0,c.y)*mat3(1,0,0,0,c.x,s.x,0,-s.x,c.x);
 float bump=surface.z*sin(9.*pos.x+3.*pos.y)*cos(7.*pos.z-4.*pos.y);
 P=center+r*((pos+normal*bump)*scale);
 mat3 spin=mat3(cos(yaw),0,-sin(yaw),0,1,0,sin(yaw),0,cos(yaw));P=spin*P;N=normalize(spin*r*(normal/scale));C=pow(color,vec3(2.2));S=surface;
 gl_Position=vec4(depthPass?lightSpace(P):vec3(P.xy*.82,-.45*P.z),1);
 }`
 const frag=`#version 300 es
 precision highp float;
 in vec3 P,N,C,S;
 uniform sampler2D studio,shadowMap;
 uniform bool depthPass; uniform float yaw;
 out vec4 pixel;
 const float PI=3.14159265;
 vec3 env(vec3 v,float level){
 return textureLod(studio,vec2(.5+atan(v.z,v.x)/(2.*PI),.5+asin(clamp(v.y,-1.,1.))/PI),level).rgb*4.;
 }
 void main(){
 if(depthPass){pixel=vec4(1);return;}
 vec3 n=normalize(N),l=normalize(vec3(-.64,.88,1)),v=vec3(0,0,1),h=normalize(l+v);
 if(S.z<0.)n=normalize(cross(dFdx(P),dFdy(P)));
 if(n.z<0.)n=-n;
 vec3 q=.5+.5*vec3((P.xy-vec2(-.64,.88)*P.z)*.43,-P.z*.45);
 float vis=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
 vis+=step(q.z-.0045,texture(shadowMap,q.xy+vec2(x,y)/768.).r)/9.;
 float rough=S.x,metal=S.y,a2=pow(rough,4.),nl=max(dot(n,l),0.),nv=max(n.z,.001),nh=max(dot(n,h),0.);
 float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.));
 float k=pow(rough+1.,2.)/8.;
 float G=1./(4.*mix(nv,1.,k)*mix(nl,1.,k));
 vec3 f0=mix(vec3(.04),C,metal),F=f0+(1.-f0)*pow(1.-h.z,5.);
 vec3 diffuse=(1.-metal)*C;
 vec3 lit=3.1*nl*vis*((1.-F)*diffuse/PI+D*G*F);
 vec3 fres=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
 lit+=diffuse*(.12+.46*env(n,5.))*(.63+.37*vis)+env(reflect(-v,n),rough*6.)*fres;
 pixel=vec4(pow(lit/(.78+lit)*1.28,vec3(1./2.2)),1);
 }`
 const program=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
 const uniform=n=>gl.getUniformLocation(program,n)
 // Bake a panoramic studio image with two softboxes and a warm floor.
 const pixels=new Uint8Array(256*128*4),{sin,cos,PI,exp}=Math
 for(let j=0;j<128;j++)for(let i=0;i<256;i++){
  const a=(i/256-.5)*2*PI,b=(j/128-.5)*PI,x=cos(a)*cos(b),y=sin(b),z=sin(a)*cos(b)
  const panel=3*exp(-30*((x+.55)**2+(y-.65)**2+(z-.52)**2))+2.7*exp(-50*(x-.86)**2-4*y*y-12*(z+.45)**2)
  pixels.set([.82+.35*y,.63+.43*y,.68+.48*y,4].map(v=>Math.min(255,(v+panel)*63)),4*(j*256+i))
 }
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,128,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.generateMipmap(gl.TEXTURE_2D)
 gl.activeTexture(gl.TEXTURE1)
 const depth=gl.createTexture(),fb=gl.createFramebuffer()
 gl.bindTexture(gl.TEXTURE_2D,depth)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,768,768,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
 for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST)
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth unavailable')
 gl.uniform1i(uniform('shadowMap'),1)
 const meshes=new Map()
 function mesh(type){
  if(meshes.has(type))return meshes.get(type)
  const gem=type==='gem',nx=gem?9:56,ny=gem?3:32,data=[],indices=[]
  function point(u,v){
   const a=u*PI*2,b=(v-.5)*PI
   if(gem){const r=[.03,1,.95,.53][Math.round(v*3)];return [r*cos(a),[-1,.22,.43,.83][Math.round(v*3)],r*sin(a)]}
   if(type==='ring')return [(1+.105*cos(a))*cos(2*PI*v),(1+.105*cos(a))*sin(2*PI*v),.105*sin(a)]
   if(type==='moon'||type==='smile'){
    const moon=type==='moon',t=moon?1.05+4.22*v:3.55+2.32*v,r=moon?.51*sin(PI*v):.13
    return [(1+r*cos(a))*cos(t),(1+r*cos(a))*sin(t),r*sin(a)]
   }
   const y=sin(b),r=cos(b)*(type==='drop'?(1-.66*y)*(1-.18*y):1)
   return [r*cos(a),y,r*sin(a)]
  }
  const diff=(a,b)=>a.map((x,i)=>x-b[i])
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,v=j/ny,w=Math.min(.9999,Math.max(.0001,v)),p=point(u,v)
   const [a,b,c]=diff(point(u+.0001,w),point(u-.0001,w)),[d,e,f]=diff(point(u,w+.0001),point(u,w-.0001))
   const n=gem?p:[c*e-b*f,a*f-c*d,b*d-a*e],len=Math.hypot(...n)||1
   data.push(...p,...n.map(x=>x/len))
   const k=j*(nx+1)+i
   if(i<nx&&j<ny)indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)
  }
  const vao=gl.createVertexArray();gl.bindVertexArray(vao)
  const buf=(target,array)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);if(array)gl.bufferData(target,array,gl.STATIC_DRAW);return b}
  buf(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));buf(gl.ARRAY_BUFFER,new Float32Array(data))
  let instances
  for(let i=0;i<7;i++){
   if(i===2)instances=buf(gl.ARRAY_BUFFER)
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,i<2?24:60,(i<2?i:i-2)*12)
   if(i>=2)gl.vertexAttribDivisor(i,1)
  }
  const m={vao,instances,count:indices.length};meshes.set(type,m);return m
 }
 function render(index,yaw=0){gl.uniform1f(uniform('yaw'),yaw)
  const groups=new Map()
  const add=(shape,xyz,scale,hex,angles=[0,0,0],rough=.33,metal=.03,amp=0)=>{
   if(!groups.has(shape))groups.set(shape,[])
   groups.get(shape).push(...xyz,...scale,...angles,...hex.match(/../g).map(v=>parseInt(v,16)/255),rough,metal,amp)
  }
  const ball=(...args)=>add('ball',...args)
  const face=(x,y,z,s)=>{
   for(const sign of [-1,1]){
    ball([x+sign*.23*s,y,z],[.052*s,.078*s,.045*s],'371629')
    ball([x+sign*.23*s-.012*s,y+.03*s,z+.042*s],[.015*s,.016*s,.012*s],'ffffff')
    ball([x+sign*.34*s,y-.108*s,z-.047*s],[.084*s,.041*s,.03*s],'ff7892')
   }
   add('smile',[x,y-.04*s,z+.033*s],[.105*s,.11*s,.11*s],'48162b')
  }
  if(index===0){
   add('drop',[0,.08,0],[.59,.93,.58],'66dcd7',[0,0,-.11],.19,.09,.012)
   face(-.025,-.25,.71,1)
   ball([.66,.49,0],[.115,.115,.115],'8be6ea');ball([.49,.76,0],[.06,.06,.06],'8be6ea')
  }else if(index===1){
   for(let i=0;i<7;i++){
    const a=2*PI*i/7
    ball([-.59*sin(a),.59*cos(a),0],[.32,.465,.25],i%2?'ff7193':'ff98ab',[.15,0,a],.41,.01,.015)
   }
   ball([0,0,.24],[.47,.47,.34],'ffbc46');face(0,.05,.565,.91)
  }else if(index===2){
   for(let i=0;i<3;i++){
    const r=.5+i*.24
    add('ring',[0,-.38,-.15*i],[r,r,.74],['ab98fa','7b76e6','5353c6'][i],[-1.10,0,0],.21,.24,.014)
   }
   add('drop',[0,.37,.13],[.31,.53,.31],'afa3ff',[0,0,.1],.22,.09)
   face(0,.19,.519,.59)
  }else if(index===3){
   for(const s of [-1,1]){
    ball([s*.22,.275,-.1],[.043,.565,.043],'486532',[0,0,s*.42])
    ball([s*.44,-.32+s*.08,0],[.51,.52,.51],s<0?'d91647':'ff3956',undefined,.23,.02,.008)
    face(s*.44,-.295+s*.08,.492,.76)
   }
   ball([.34,.79,.04],[.42,.16,.1],'80ab51',[0,0,.32],.45,.01,.025)
  }else if(index===4){
   add('gem',[0,.03,0],[.94,.96,.84],'db083e',[.26,.27,-.09],.21,.38,-.001)
   for(const [x,y,s] of [[-.85,.7,.11],[.68,.9,.07],[.9,-.35,.07]]){
    for(const a of [0,PI/2])ball([x,y,0],[s*.26,s*1.48,s*.25],'ffc154',[0,0,a],.28,.45)
   }
   face(0,.06,.88,1)
  }else{
   add('moon',[.21,.02,0],[.81,.89,.72],'ffd376',[0,0,.22],.36,.14,.012)
   face(-.598,-.07,.364,.74)
   for(let i=0;i<5;i++){
    const a=i*2*PI/5
    ball([.44-.12*sin(a),.05+.12*cos(a),.1],[.103,.21,.105],'b18cf4',[0,0,a])
   }
   ball([.44,.05,.16],[.13,.13,.11],'d3b3ff')
  }
  for(const [type,values] of groups){
   const m=mesh(type);gl.bindBuffer(gl.ARRAY_BUFFER,m.instances);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.DYNAMIC_DRAW)
  }
  for(const pass of [1,0]){
   gl.bindTexture(gl.TEXTURE_2D,pass?null:depth);gl.bindFramebuffer(gl.FRAMEBUFFER,pass?fb:null)
   const w=pass?768:size;gl.viewport(0,0,w,w);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform1i(uniform('depthPass'),pass)
   for(const [type,values] of groups){
    const m=mesh(type);gl.bindVertexArray(m.vao);gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,values.length/15)
   }
  }
  if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Render failed')
  return canvas
 }
 return {render,dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}


// A single studio serves all six cards. Never send a selection to the renderer or network.
const paintBuddies=(()=>{
 const cache=[]
 let studio,failed=false,release
 function draw(i,yaw=0){
  if(!yaw&&cache[i])return cache[i]
  if(failed)return
  try{
   studio??=buddyStudio()
   clearTimeout(release)
   release=setTimeout(()=>{studio?.dispose();studio=null},45000)
   const src=studio.render(i,yaw)
   if(yaw)return src
   const copy=document.createElement('canvas')
   copy.width=copy.height=src.width
   copy.getContext('2d').drawImage(src,0,0)
   return cache[i]=copy
  }catch{
   failed=true;studio?.dispose();studio=null
  }
 }
 return function(grid,only){
  const cards=[...grid.querySelectorAll('button')]
  const surfaces=cards.map((card,index)=>{const i=only??index
   const stage=document.createElement('span')
   stage.className='buddy-stage model-'+i;stage.setAttribute('aria-hidden','true')
   const image=document.createElement('canvas')
   image.width=image.height=384;image.hidden=true
   stage.append(image);card.prepend(stage)
   let raf=0,angle=0
   function update(){
    raf=0
    if(!card.isConnected||!cache[i])return
    const src=draw(i,angle)||cache[i]
    const ctx=image.getContext('2d')
    if(!ctx)return
    ctx.clearRect(0,0,384,384);ctx.drawImage(src,0,0)
    image.hidden=false;stage.classList.add('rendered')
   }
   function turn(v){
    angle=v
    if(!raf)raf=requestAnimationFrame(update)
   }
   card.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const rect=card.getBoundingClientRect()
    turn(((e.clientX-rect.left)/rect.width-.5)*.36)
   })
   card.addEventListener('pointerleave',()=>turn(0))
   return ()=>{if(draw(i))update()}
  })
  function next(){
   if(!grid.isConnected||!surfaces.length||failed)return
   surfaces.shift()()
   requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
 }
})()


