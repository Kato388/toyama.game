import * as T from 'three'
import {drawing,canvasMap,random} from './world.js'
import water from './kansui-water.json' with {type:'json'}

// Local +Z runs from the north tower to the south tower, along Tenmon Bridge.
const angle=-.454
const cos=Math.cos(angle),sin=Math.sin(angle)
const center=[-457.3,-768]
const pos=(x,z)=>[center[0]+x*cos+z*sin,center[1]-x*sin+z*cos]
const level=z=>Math.max(0,5.8*(1-(z/42)**2))
const cube=new T.BoxGeometry()

export function bridgeHeight(x,z) {
  x-=center[0]
  z-=center[1]
  return Math.abs(x*cos-z*sin)<=2.76 ? level(z*cos+x*sin) : 0
}

export function prepareKansui(map) {
  // The canal polygon in the source city tile also covers the wooded island.
  // Keep the rendered shoreline, radar and collision surface in agreement.
  map.water=map.water.map(patch=>patch.p.some(([x,z])=>x===-376 && z===-776.3)?{p:water}:patch)
  const centers=[pos(0,33.5),pos(0,-33.5),[-358.2,-793.8]]
  map.buildings=map.buildings.filter(({p})=>!centers.some(([x,z])=>
    p.every(([a,b])=>Math.hypot(a-x,b-z)<10.3)))
  map.roads.push({w:5.42,p:[pos(0,-42),pos(0,42)],k:'footbridge'})
  return map
}

// Project the two towers and arch onto the canal in the reflected view ray.
// This keeps the reflected silhouette aligned as the player moves while
// avoiding a second render of the surrounding city.
function canal(w, waterY, shoreY) {
  const outline=water.map(([x,z])=>new T.Vector2(x,-z))
  const geo=new T.ShapeGeometry(new T.Shape(outline))
  geo.rotateX(-Math.PI/2)
  geo.translate(0,waterY+.024,0)
  const rng=random(208)
  const pixels=Uint8Array.from({length:256*256*4},()=>rng()*255)
  const noise=new T.DataTexture(pixels,256,256)
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.needsUpdate=true
  const material=new T.MeshLambertMaterial({color:0x39858c,polygonOffset:true,polygonOffsetFactor:-1})
  const seconds={value:0}
  material.onBeforeCompile=shader=>{
    shader.uniforms.waterTime=seconds
    shader.uniforms.ripples={value:noise}
    shader.uniforms.waterY={value:waterY}
    shader.uniforms.shoreY={value:shoreY}
    shader.vertexShader='varying vec2 bank;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n bank = position.xz;')
    shader.fragmentShader='varying vec2 bank; uniform sampler2D ripples; uniform float waterTime; uniform float waterY; uniform float shoreY;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec2 u=vec2(.8987,.4386),v=vec2(-u.y,u.x);
      vec2 surface=bank+vec2(457.3,768.);
      vec2 direction=bank-cameraPosition.xz;
      vec2 uv=vec2(dot(surface,v),dot(surface,u));
      vec2 ripple=texture2D(ripples,uv*vec2(.013,.07)+vec2(.003,.010)*waterTime).xy-.5;
      ripple+=.65*(texture2D(ripples,uv*vec2(.036,.121)-vec2(.005,.009)*waterTime).zw-.5);
      float t=-uv.y/dot(direction,u);
      float fresnel=1.-abs(normalize(vec3(direction,cameraPosition.y-waterY)).z);
      vec3 tint=vec3(.33,.59,.68);
      float glow=0.;
      if(t>0. && t<20.){
        float side=abs(uv.x+t*dot(direction,v)+ripple.x*1.3);
        float h=waterY+t*(cameraPosition.y-waterY)-shoreY+ripple.y*2.1;
        float beam=5.8*(1.-side*side/1764.);
        if(side<29. && h>beam-1.65 && h<beam+1.) tint=vec3(.028,.061,.056);
        if(abs(side-33.5)<4.7 && h<20.) {
          tint=vec3(.16,.085,.058);
          glow=1.-smoothstep(1.35,2.9,length(vec2(side-33.5,h-16.1)));
          float dx=abs(mod(side-33.5+1.45,2.9)-1.45);
          glow+=.42*exp(-2.*dx*dx-.31*(h-2.4)*(h-2.4));
        }
      }
      outgoingLight=mix(outgoingLight,tint*(reflectedLight.indirectDiffuse.g*1.42+.061),
        .65*pow(fresnel,3.));
      outgoingLight*=1.+.33*ripple.x+.26*ripple.y;
      outgoingLight+=vec3(1.,.57,.22)*glow*.48;
      #include <opaque_fragment>`)
  }
  const mesh=new T.Mesh(geo,material)
  mesh.receiveShadow=true
  mesh.onBeforeRender=()=>{seconds.value=performance.now()*.001%1000}
  w.add(mesh)
}

function masonry() {
  const ctx=drawing(512,512),rng=random(971)
  ctx.fillStyle='#aa9181'
  ctx.fillRect(0,0,512,512)
  for(let j=0;j<64;j++)for(let i=-1;i<16;i++){
    const x=32*i+16*(j%2),y=8*j
    const light=27+rng()*18
    ctx.fillStyle='hsl('+(10+rng()*14)+' 33% '+light+'%)'
    ctx.fillRect(x,y,31,7)
    ctx.fillStyle='#26170a63'
    ctx.fillRect(x,y,31,1)
  }
  const map=canvasMap(ctx,true)
  map.repeat.set(2,2)
  return new T.MeshLambertMaterial({map})
}

function tenmon(w) {
  const brick=masonry()
  const iron=0x475b56,rail=0x544137, stone=0xb9ad9f
  const lamp=new T.MeshBasicMaterial({color:0xffd18a})
  function box(x,y,z,a,b,d,color,rx=0,cast=true) {
    const [X,Z]=pos(x,z)
    w.instance(cube,color,X,y,Z,a,b,d,angle,cast,rx)
  }
  function block(x,z,width,depth) {
    const a=width/2,b=depth/2
    w.obstacle([pos(x-a,z-b),pos(x+a,z-b),pos(x+a,z+b),pos(x-a,z+b)])
  }
  function beam(x,z0,z1,y0,y1,width,height,color,cast=true) {
    box(x,(y0+y1)/2,(z0+z1)/2,width,height,Math.hypot(z1-z0,y1-y0)+.009,
      color,-Math.atan2(y1-y0,z1-z0),cast)
  }
  // The 58 metre span is flanked by ramps through the base of each tower.
  for(let z=-42;z<42;z+=2) {
    const y=level(z),end=level(z+2)
    const strip=(x,h,a,b,tint,cast)=>beam(x,z,z+2,y+h,end+h,a,b,tint,cast)
    strip(0,-.21,5.82,.37,stone)
    strip(0,-.018,3.06,.04,0x996e49,false)
    for(let i=0;i<10;i++) {
      const t=i*.2
      box(0,y+(end-y)*t/2+.004,z+t,3.05,.009,.012,0x564132,0,false)
    }
    for(const sign of [-1,1]) {
      strip(sign*2.7,1.13,.124,.11,rail)
      strip(sign*2.7,.16,.08,.11,iron)
      box(sign*2.7,y+.59,z,.095,1.12,.085,iron)
      if(z>=-28 && z<28) {
        strip(sign*2.47,-1.52,.32,.24,iron)
        strip(sign*2.78,-.33,.23,.49,rail)
        for(const h of [.39,.62,.85])strip(sign*2.7,h,.035,.033,iron,false)
        beam(sign*2.47,z,z+2,y-1.52,end-.36,.14,.12,iron)
        if(z%4===0)box(sign*2.7,y+1.19,z,.105,.088,.105,lamp)
      }
    }
  }
  for(const side of [-1,1])block(side*2.72,0,.14,84)
  // Diffuse uplights embedded along the brick base of each observation tower.
  const ctx=drawing(256,256)
  const radial=ctx.createRadialGradient(128,183,0,128,183,104)
  radial.addColorStop(0,'#ffe6bd')
  radial.addColorStop(.13,'#ffae65b3')
  radial.addColorStop(.5,'#ff942237')
  radial.addColorStop(1,'#ff7c1500')
  ctx.fillStyle=radial
  ctx.fillRect(0,0,256,256)
  const glow=new T.MeshBasicMaterial({map:canvasMap(ctx),transparent:true,
    depthWrite:false,blending:T.AdditiveBlending})
  const plane=new T.PlaneGeometry()
  const disc=new T.CircleGeometry(1,48)
  for(const side of [-1,1]) {
    const z=33.5*side
    for(const face of [-1,1]) {
      block(face*3.35,z,1.4,9.56)
      box(face*3.35,3.55,z,1.39,7.1,9.56,brick)
      box(face*3.61,.51,z,1.54,1.03,9.84,0x726e67)
      box(face*3.83,7.1,z,.65,.19,9.64,stone)
      for(const [offset,radius,color] of [[.05,2.38,rail],[.09,2.14,lamp]]) {
        const [X,Z]=pos(face*(4.06+offset),z)
        w.instance(disc,color,X,16.07,Z,radius,radius,1,angle+face*Math.PI/2,false)
      }
      for(const dz of [-2.9,0,2.9]){
        const [X,Z]=pos(face*4.09,z+dz)
        w.instance(plane,glow,X,4.17,Z,4,8.42,1,angle+face*Math.PI/2,false)
      }
      box(face*4.19,16.07,z,.054,4.25,.095,iron)
      box(face*4.19,16.07,z,.054,.09,4.25,iron)
      for(const h of [8.4,10.5,12.6])box(face*4.08,h,z+side*1.96,.06,1.21,.28,0x453731)
      box(face*2.8,6.16,z,.12,.5,8.5,stone)
      box(face*2.6,5.4,z,.12,.28,5.5,lamp)
      const front=z+face*4.83
      box(0,12,front,4.6,9.7,.1,0x30444c)
      for(let h=7.28;h<17;h+=1.56)box(0,h,front+face*.1,4.63,.089,.08,iron)
      for(let x=-2.2;x<2.31;x+=1.1)box(x,12,front+face*.1,.09,9.7,.09,iron)
      box(0,15.1,front+face*.84,6.6,.22,1.97,stone)
      box(0,16.24,front+face*1.8,6.6,.085,.08,iron)
      for(let x=-3.2;x<=3.3;x+=.4)box(x,15.67,front+face*1.8,.042,1.1,.046,iron)
      const [X,Z]=pos(0,front+face*.15)
      w.label('天 門 橋   TENMON BRIDGE',X,6.45,Z,4.6,.51,{rotationY:angle+(face<0?Math.PI:0),bg:'#47342b'})
    }
    box(0,13.07,z,8.12,13.74,9.56,brick)
    box(0,19.99,z,8.35,.18,9.76,0x564637)
    for(const k of [-1,0,1])box(k*1.8,6.14,z,.13,.07,8.5,lamp)
  }
  const red=new T.MeshBasicMaterial({color:0xe83f37})
  for(let z=-29;z<29;z+=2)beam(0,z,z+2,15.28+.0017*z*z,15.28+.0017*(z+2)**2,.027,.027,red,false)
}

// OSM outline of the café. Leave the two opposing doors open so that the
// footpath connects to the canal terrace through the seating area.
function cafe(w) {
  const point=(x,z)=>[-358.2+cos*x+sin*z,-793.8-sin*x+cos*z]
  const box=(x,y,z,a,b,d,color,cast=true)=>{
    const [X,Z]=point(x,z)
    w.box(X,y,Z,a,b,d,color,angle,cast)
  }
  const block=(x,z,a,d)=>{
    w.obstacle([point(x-a,z-d),point(x+a,z-d),point(x+a,z+d),point(x-a,z+d)])
  }
  const wood=0x946a45, oak=0xb68e67, steel=0x202726
  const glass=new T.MeshStandardMaterial({color:0x496c65,roughness:.12,metalness:.21,opacity:.38,transparent:true,depthWrite:false})
  const light=new T.MeshBasicMaterial({color:0xffe2ad})
  box(-1.25,.063,.86,16.9,.11,18.6,wood)
  for(let z=-8.36;z<=10.1;z+=.22)box(-1.25,.119,z,16.9,.008,.012,0x58432c,false)
  box(0,.135,0,12.4,.05,14.8,0xb8a891)
  box(0,4.97,0,16.42,.31,17.39,0x424542)
  box(0,4.76,0,16.3,.15,17.25,oak)
  for(const side of [-1,1]) {
    const x=side*6.2,z=side*7.4
    block(0,z,6.23,.066)
    box(0,2.35,z,12.4,4.5,.079,glass)
    for(let j=-3;j<=3;j++)box(2.06*j,2.44,z,.12,4.65,.13,steel)
    for(const h of [.24,3.37,4.56]) {
      box(0,h,z,12.45,.14,.15,steel)
      box(x,h,0,.15,.14,14.89,steel)
    }
    for(const s of [-1,1]) {
      box(x,2.35,s*4.43,.07,4.5,5.9,glass)
      block(x,s*4.45,.06,2.97)
      for(let j=1;j<5;j++)box(x,2.44,s*1.48*j,.134,4.65,.12,steel)
    }
    box(x,3.87,0,.12,.94,14.87,steel)
    const [X,Z]=point(x+side*.078,0)
    w.label('STARBUCKS  COFFEE',X,3.88,Z,7.1,.69,{rotationY:angle+side*Math.PI/2})
    for(let j=-3;j<=3;j++)box(side*3.8,4.66,j*2.18,2.3,.043,.122,light)
  }
  box(1,1.16,-4.17,7.25,1.16,1.15,wood)
  box(1,1.73,-4.17,7.42,.125,1.32,0x41352d)
  block(1,-4.17,3.68,.69)
  box(0,2.32,-7,10.1,4.55,.19,wood)
  box(0,2.9,-6.87,8.68,1.65,.12,steel)
  for(let i=-1;i<=1;i++) {
    const [x,z]=point(i*2.77,-6.77)
    w.label(['ESPRESSO','COFFEE','TEA'][i+1],x,3.38,z,2.2,.36,{rotationY:angle})
    for(let j=0;j<5;j++)box(i*2.77,3.06-j*.163,-6.78,1.94-(i+j)%3*.21,.033,.04,0xe2dece,false)
  }
  for(let i=-1;i<=1;i++){
    box(i*1.8,4.14,-3.91,.033,1.2,.033,steel)
    box(i*1.8,3.6,-3.91,.53,.17,.53,light)
  }
  for(const [x,z] of [[-7.95,-5.5],[-7.95,4.9],[-4,3.7],[0,3.7],[4,3.7],[-4,8.84],[1,8.84],[4,8.84]]) {
    box(x,.57,z,.112,.88,.11,steel)
    box(x,.94,z,1.05,.07,.91,oak)
    block(x,z,.6,1.35)
    for(const s of [-1,1]) {
      box(x,.55,z+s*.88,.58,.08,.59,wood)
      box(x,.38,z+s*.88,.48,.35,.39,steel)
      box(x,.84,z+s*1.14,.59,.58,.06,wood)
    }
  }
  for(const s of [-1,1]){
    box(-9.53,.68,5*s,.083,1.12,6.67,glass)
    box(-9.53,1.26,5*s,.091,.065,6.67,steel)
    block(-9.53,5*s,.047,3.33)
    for(let j=1;j<=5;j++)box(-9.53,.68,s*1.66*j,.065,1.12,.065,steel)
  }
}

function quay(w) {
  const rail=0x585b59, granite=0xc5ae9a
  // The narrow promenades on each bank curve toward the stone fountain.
  for(const j of [35,36,37,55,56,57,58,59,60,61,62]) {
    const [a,b]=water[j],[c,d]=water[j+1]
    const len=Math.hypot(c-a,d-b),ux=(c-a)/len,uz=(d-b)/len,ry=-Math.atan2(uz,ux)
    const item=(t,f,h,width,height,depth,color)=>
      w.box(a+t*ux-f*uz,h,b+t*uz+f*ux,width,height,depth,color,ry,false)
    item(len/2,1.61,.023,len+.37,.022,3.22,granite)
    item(len/2,.05,.11,len+.18,.18,.24,0xbfb9ad)
    for(const h of [.32,.55,.76,.98])item(len/2,.08,h,len+.1,h===.98?.058:.022,.047,rail)
    const count=Math.ceil(len/2)
    for(let i=0;i<count;i++)item(i*len/count,.08,.53,.065,.98,.065,rail)
  }
  const x=-280.9,z=-685.1
  const box=(u,y,t,a,b,d,tint)=>w.box(x+cos*u+sin*t,y,z-sin*u+cos*t,a,b,d,tint,angle)
  for(const side of [-1,1]) {
    box(0,1.86,side*29,5.6,3.7,21.6,0xa97f65)
    for(let i=0;i<11;i++)box(-2.84,1.48,side*(19.75+i*1.72),.11,2.4,.63,0x453933)
    box(0,4.07,side*26,5.7,.46,27.5,0xbc9478)
    box(0,4.67,side*14.1,5.71,1.56,1.19,0xa97b63)
    const [X,Z]=[x+sin*side*29,z+cos*side*29]
    const wall=w.solid(X,Z,5.6,21.6)
    wall.angle=angle
  }
  box(0,4.07,0,5.7,.46,26,0xb78869)
  const foam=new T.MeshBasicMaterial({color:0xcadad6,transparent:true,opacity:.48,depthWrite:false})
  for(let i=-36;i<=36;i++) {
    const h=2.57+.8*Math.cos(.64*i)
    box(-2.67,h/2,i*.294,.07,h,.072,foam)
    box(-2.67,.17,i*.294,.52,.12,.26,0x80bdc1)
  }
}

// Low-profile sightseeing boat on the long arm of the canal.
function boat(w) {
  const [x,z]=pos(87,12)
  const white=0xe1e1da, glass=0x244052, hull=0x28578c
  const vertices=[],colors=[]
  const style=new T.Color()
  // Each section gives longitudinal station, half beam and cabin roof height.
  const sections=[[-8.2,.63,.74],[-7.4,1.37,.8],[-6.18,1.78,1.13],[-4.74,1.92,2.79],
    [3.8,1.92,2.83],[5.24,1.81,2.61],[6.15,1.72,.9],[7.59,1.68,.83]]
  function quad(a,b,c,d,color){
    style.set(color)
    for(const v of [a,b,c,c,d,a]){
      vertices.push(...v)
      colors.push(style.r,style.g,style.b)
    }
  }
  for(let i=1;i<sections.length;i++){
    const [a,u,h]=sections[i-1],[b,v,k]=sections[i]
    for(const side of [-1,1]){
      const pa=(y,s)=>[a,y,side*(u-s)]
      const pb=(y,s)=>[b,y,side*(v-s)]
      const strip=(y,s,t,r,tint)=>quad(pa(y,s),pb(y,s),pb(t,r),pa(t,r),tint)
      strip(0,.23,.34,0,hull)
      strip(.34,0,.51,0,0x373c40)
      strip(.51,0,.83,0,white)
      strip(.83,0,.86,.35,white)
      quad(pa(.86,.35),pb(.86,.35),pb(k-.16,.54),pa(h-.16,.54),glass)
      quad(pa(h-.16,.54),pb(k-.16,.54),pb(k,.61),pa(h,.61),white)
      quad(pa(h,.61),pb(k,.61),pb(k+.07,v),pa(h+.07,u),i===3 || i===6?glass:white)
    }
  }
  for(const j of [0,sections.length-1]){
    const [a,u]=sections[j]
    quad([a,.03,-u+.23],[a,.03,u-.23],[a,.83,u],[a,.83,-u],white)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.43}))
  mesh.rotation.y=angle
  mesh.position.set(x,0,z)
  mesh.castShadow=mesh.receiveShadow=true
  w.add(mesh)
  for(const side of [-1,1]) {
    const [a,b]=pos(87,12+1.57*side)
    w.box(a,1.21,b,8.95,.75,.12,white,angle)
    w.box(a,1.24,b+side*.02,8.98,.23,.14,hull,angle)
    for(let j=-5;j<=4;j++) {
      const [X,Z]=pos(87+j,12+side*1.5)
      w.box(X,2.07,Z,.084,1.27,.12,white,angle)
    }
  }
  w.box(x,2.99,z,6.24,.12,2.39,0x394550,angle)
}

export function buildKansui(w,surface) {
  const bank=surface?w.onBase(surface.parkBase):w
  const water=surface?w.onBase(surface.parkWater):w
  canal(surface?w.onBase(0):w,surface?.parkWater??0,surface?.parkBase??0)
  tenmon(bank)
  cafe(bank)
  quay(bank)
  boat(water)
}
