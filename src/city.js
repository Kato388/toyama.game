import * as T from 'three'
import {canvasMap, drawing, random} from './world.js'

import {properties,shopFront} from './shops.js'
import {landmarkNames} from './landmarks.js'
import {civicNames} from './civic.js'
import {prepareKansui} from './kansui.js'
import {terrainGrid} from './terrain.js'
import {drapeOnGrid} from './drape.js'
import estimates from './heights.json' with {type:'json'}

const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
export const plazaBlocks=[
  rect(-76,-58,152,58),...properties.map(({x,width})=>rect(x-width/2,shopFront,width,22))
]
export const extent=1030

function range(p) {
  const xs=p.map(v=>v[0]),zs=p.map(v=>v[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  return {x:(x1+x0)/2,z:(z1+z0)/2,width:x1-x0,depth:z1-z0,x0,x1,z0,z1}
}

// The estimates are indexed against the source geometry before any filtering.
// Do not apply them to a different extract, even one with the same row count.
export function heightLookup(buildings) {
  let checksum=2166136261
  for(const {p} of buildings)for(const [x,z] of p) {
    checksum=Math.imul(checksum ^ Math.round(x*10),16777619)
    checksum=Math.imul(checksum ^ Math.round(z*10),16777619)
  }
  return (checksum>>>0)===estimates.checksum && estimates.heights.length===buildings.length
    ? estimates.heights : []
}

export function arrange(data) {
  const heights=heightLookup(data.buildings)
  // Keep OSM outlines for the map and for the custom landmark meshes. The
  // concourse and castle replace the original closed building polygons.
  const buildings=[]
  for(const [i,b] of data.buildings.entries()) {
    const {x,z,x0,x1,z0,z1}=range(b.p)
    if(x0<-75 && x1>75 && z0<-55 && Math.abs(z1)<2)continue
    if(Math.abs(x-302)<23 && Math.abs(z-911)<23)continue
    buildings.push(b.h||!heights[i] ? b : {...b,h:heights[i]})
  }
  // A service way's nominal one-car width doesn't include boarding space.
  // Use a wider ribbon, keeping every source centreline vertex.
  const roads=data.roads.map(r=>r.w===3.5 && r.p.some(([x,z])=>
    (x>10 && x<73 && z>20 && z<95)||(x>9 && x<49 && z<-94 && z>-169))
    ? {...r,w:7.4} : r)
  const map={roads,buildings,water:[...data.water]}
  prepareKansui(map)
  return map
}

function verticals() {
  const ctx=drawing(2048,2048), rng=random(830)
  const styles=[
    ['#d2c9b8','#253445',.43],['#788289','#18283a',.85],
    ['#b69a87','#33414c',.5],['#b9b8b4','#2b3a43',.62],
    ['#485360','#153244',.93],['#ddd6ca','#483d36',.46],
    ['#8b8681','#28343c',.49],['#b9aa9a','#324054',.55]
  ]
  for(let j=0;j<8;j++) {
    const [wall,frame,ratio]=styles[j], h=Math.floor(126*ratio)
    for(let i=0;i<16;i++) {
      const x=i*128,y=j*128
      ctx.fillStyle=wall
      ctx.fillRect(x,y,128,128)
      ctx.fillStyle='#211e181c'
      for(let n=0;n<90;n++) ctx.fillRect(x+rng()*127,y+rng()*126,1,rng()*10)
      ctx.fillStyle='#070f1a55'
      ctx.fillRect(x,y,128,6)
      ctx.fillRect(x,y,1,128)
      const pad=j===4||j===1?2:9+(j%3)*4
      ctx.fillStyle=frame
      ctx.fillRect(x+pad,y+9,128-2*pad,h)
      const g=ctx.createLinearGradient(x,y+12,x+23,y+9+h)
      const lit=rng()>.86
      g.addColorStop(0,lit?'#ffd389':'#657d8b')
      g.addColorStop(.63,lit?'#907352':'#3c4e5b')
      g.addColorStop(1,'#182732')
      ctx.fillStyle=g
      ctx.fillRect(x+pad+4,y+13,120-2*pad,h-8)
      if(rng()>.61) {
        ctx.fillStyle='#d9d2b877'
        ctx.fillRect(x+pad+4,y+13,120-2*pad,(h-9)*rng())
      }
      ctx.fillStyle=wall
      ctx.fillRect(x+63,y+11,3,h-3)
      ctx.fillStyle='#dee8ee55'
      ctx.fillRect(x+pad,y+9+h,129-2*pad,3)
      ctx.fillStyle='#0003'
      ctx.fillRect(x+pad,y+12+h,129-2*pad,2)
      if(j===0||j===2||j===6) {
        ctx.fillStyle='#43434a'
        ctx.fillRect(x,y+78,128,3)
        for(let u=0;u<128;u+=10)ctx.fillRect(x+u,y+78,2,34)
        ctx.fillRect(x,y+112,128,7)
      }
    }
  }
  // Storefronts and residential entrances share the same atlas as the
  // windows. Keep door frames aligned with the ends of each wall.
  for(let j=0;j<4;j++)for(let i=0;i<16;i++) {
    const x=i*128,y=1024+j*128,house=j>=2
    const rect=(a,b,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y+b,w,h)}
    rect(0,0,128,128,['#675d51','#565c5e','#9d988c','#c6c1af'][j])
    if(house) {
      for(let k=1;k<126;k+=5)rect(0,k,128,1,'#3a292021')
      rect(0,114,128,14,'#676059')
      const door=i%3===0
      rect(12,30,104,door?88:63,'#333236')
      if(door) {
        rect(16,34,96,82,'#5b4237')
        for(let k=19;k<=111;k+=6)rect(k,35,1,79,'#312321')
        rect(66,34,3,82,'#2b2828')
        rect(58,75,2,20,'#d4c6ac')
      } else {
        rect(15,33,98,57,'#506371')
        for(let k=0;k<2;k++)rect(15+49*k,33,15+rng()*28,57,'#adada6')
        rect(63,32,3,60,'#1c2224')
        rect(10,93,108,4,'#66625c')
      }
      rect(8,25,112,6,'#343133')
      rect(10,31,109,6,'#1e19152f')
      continue
    }
    rect(3,23,122,100,'#203240')
    const pane=ctx.createLinearGradient(0,y+24,0,y+122)
    pane.addColorStop(0,'#304353')
    pane.addColorStop(.43,'#859598')
    pane.addColorStop(1,'#26303a')
    rect(6,26,116,94,pane)
    if(i%3!==0) {
      for(let a=11;a<117;a+=29)rect(a,29,21,3,'#ffefbe')
      for(let row=0;row<3;row++){
        const base=112-row*16
        for(let k=0;k<18;k++)rect(9+k*6,base-12+rng()*5,5,12,['#97685c','#896d4a','#cab787','#485557'][Math.floor(rng()*4)])
        rect(7,base,113,3,'#463732')
        rect(7,base,113,1,'#d2c5a7')
      }
    }
    rect(6,28,115,89,'#31536b4a')
    rect(9,26,23,93,'#a7dbf21c')
    for(let a=4;a<126;a+=30)rect(a,25,3,96,'#202833')
    rect(6,52,116,3,'#202833')
    rect(5,84,116,2,'#c0ced1')
    rect(0,21,128,2,'#ffdf9e')
    if(i%3===0)for(const a of [60,69])rect(a,81,2,13,'#e1ddc7')
  }
  // Textured tile or sheet roofs. Large buildings have a flat service roof.
  for(const [i,paint] of ['#484e58','#7e6055','#535f66','#999c9a'].entries()) {
    const a=i*512
    ctx.fillStyle=paint
    ctx.fillRect(a,1536,512,512)
    for(let k=0;k<512;k+=i===3?64:16) {
      ctx.fillStyle='#0c1c2e55'
      ctx.fillRect(a+k,1536,1,512)
      ctx.fillRect(a,1536+k,512,i===3?1:2)
      ctx.fillStyle='#eaf4ff2a'
      ctx.fillRect(a+k+1,1536,1,512)
      ctx.fillRect(a,1536+k+2,512,1)
    }
    if(i!==3)continue
    for(let j=0;j<7;j++) {
      const x=a+53+Math.floor(j/4)*58,y=1594+(j%4)*53
      ctx.fillStyle='#414950'
      ctx.fillRect(x+7,y-3,44,44)
      ctx.fillStyle='#c9c6bd'
      ctx.fillRect(x,y,45,45)
      ctx.fillStyle='#3f474b'
      ctx.beginPath();ctx.arc(x+22,y+22,17,0,2*Math.PI);ctx.fill()
      ctx.fillStyle='#bcbcb9'
      for(let k=7;k<39;k+=3)ctx.fillRect(x+k,y+3,1,38)
    }
  }
  return canvasMap(ctx,true)
}

function geometry() {
  const pos=[],uv=[],tint=[],idx=[]
  function vertex(x,y,z,u,v,c) {
    pos.push(x,y,z)
    uv.push(u,v)
    tint.push(c,c,c)
  }
  function quad(a,b,c,d) {
    const i=pos.length/3
    for(const v of [a,b,c,d])vertex(...v)
    idx.push(i,i+1,i+2,i+2,i+3,i)
  }
  function roadFace(points,height) {
    const i=pos.length/3
    for(const [x,z] of points)vertex(x,height(x,z),z,x,-z,1)
    for(let j=1;j+1<points.length;j++)idx.push(i,i+j,i+j+1)
  }
  function roof(p,y,h,val,slope) {
    const {x0,z0,width,depth}=range(p)
    const v=([x,z],h,u,t,b)=>[x,h,z,(slope+.015+.97*u)/4,(.015+.97*t)/4,b*val]
    if(slope===3) {
      const i=pos.length/3
      const tris=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
      for(const a of p)vertex(...v(a,y,(a[0]-x0)/(width||1),(a[1]-z0)/(depth||1),.94))
      for(const [a,b,c] of tris)idx.push(i+a,i+c,i+b)
      return
    }
    // Four-sided houses get a pitched roof under their recorded total height.
    const length=([x,z],[a,b])=>Math.hypot(x-a,z-b)
    const mid=([x,z],[a,b])=>[(x+a)/2,(z+b)/2]
    const [a,b,c,d]=length(p[0],p[1])>length(p[1],p[2])?p:[p[1],p[2],p[3],p[0]]
    const e=mid(a,d),f=mid(b,c)
    quad(v(a,y,0,0,1),v(e,h,0,.5,1),v(f,h,1,.5,1),v(b,y,1,0,1))
    quad(v(c,y,1,1,.9),v(f,h,1,.5,.9),v(e,h,0,.5,.9),v(d,y,0,1,.9))
    for(const [left,right,peak] of [[d,a,e],[b,c,f]]) {
      const i=pos.length/3
      vertex(...v(left,y,0,0,.83));vertex(...v(right,y,.7,0,.83));vertex(...v(peak,h,.35,.2,.83))
      idx.push(i,i+1,i+2)
    }
  }
  function top(p,height,light=1) {
    const i=pos.length/3
    const tris=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
    for(const [x,z] of p)vertex(x,height(x,z),z,.001,.996,light)
    for(const [a,b,c] of tris)idx.push(i+a,i+c,i+b)
  }
  function build(w,mat,cast=false) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat)
    mesh.receiveShadow=true
    mesh.castShadow=cast
    w.add(mesh)
    return mesh
  }
  return {quad,top,roof,build,roadFace,hasFaces:()=>idx.length>0}
}

// Use one UV strip for each floor, wrapping horizontally on long walls.
// Chunks let Three cull whole neighbourhoods outside the camera.
export function cityBuildings(w,map) {
  const rnd=random(819),chunks=new Map()
  const material=new T.MeshLambertMaterial({map:verticals(),vertexColors:true,side:T.DoubleSide})
  for(const {p,h,n} of map.buildings) {
    if(landmarkNames.has(n)||civicNames.has(n))continue
    const {x,z,width,depth}=range(p)
    const id=Math.floor(x/175)+100*Math.floor(z/175)
    if(!chunks.has(id))chunks.set(id,geometry())
    const g=chunks.get(id)
    const big=width*depth>380
    const total=h||
      (big ? (2+Math.floor(rnd()*(Math.hypot(x,z)<450 ? 8:4)))*3.55 : 5.8+rnd()*4.4)
    const slope=p.length===4 && total<10 && width>4 && depth>4 && !big ?
      Math.floor(rnd()*3) : 3
    const height=slope===3?total:total-Math.min(1.9,total*.22,.19*Math.min(
      Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])))
    const floors=Math.max(1,Math.round(height/3.42))
    const style=Math.floor(rnd()*8)
    const val=.79+rnd()*.31, u=Math.floor(rnd()*16)/16
    w.obstacle(p)
    const base=w.heightAt(x,z)
    g.roof(p,base+height,base+total,val,slope)
    for(let i=0;i<p.length;i++) {
      const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length]
      const len=Math.hypot(ax-bx,az-bz)
      const u1=u+Math.max(1,Math.round(len/3.5))/16
      for(let f=0;f<floors;f++) {
        const y0=base+f*height/floors,y1=base+(f+1)*height/floors
        const lowerA=f?y0:Math.min(base,w.heightAt(ax,az)-.16)
        const lowerB=f?y0:Math.min(base,w.heightAt(bx,bz)-.16)
        const row=f===0 ? 8+(big||n||height>12?0:2)+style%2:style
        const v0=1-(row+.994)/16,v1=1-(row+.006)/16,L=f===0?.51*val:val
        g.quad([ax,lowerA,az,u,v0,L],[ax,y1,az,u,v1,val],[bx,y1,bz,u1,v1,val],[bx,lowerB,bz,u1,v0,L])
      }
    }
    const central=Math.abs(x)<230 && Math.abs(z)<230
    if(big && (central || (height>18 && width<62 && depth<62))) {
      w.box(x,height+1.1,z,width*.3,2.2,depth*.39,0x8e9293)
      w.box(x,height+2.22,z,width*.31,.15,depth*.4,0x747a7a)
      if(n&&central) {
        const face=z<0?1:-1
        const widthSign=Math.min(width*.86,Math.max(7,n.length*1.5))
        w.box(x,height+2,z+face*depth*.17,widthSign,2.8,.24,0x273846)
        w.label(n,x,height+2,z+face*(depth*.17+.15),widthSign-.3,1.9,{rotationY:face>0?0:Math.PI})
      }
    }
  }
  const blocks=[...chunks.values()].map(g=>g.build(w,material,true))
  for (const mesh of blocks) mesh.geometry.computeBoundingSphere()
  return (x,z,radius=470)=>{
    for(const mesh of blocks) {
      const s=mesh.geometry.boundingSphere
      mesh.visible = (s.center.x-x)**2+(s.center.z-z)**2 < (radius+s.radius)**2
    }
  }
}

export async function materials(low=false) {
  const loader=new T.TextureLoader()
  async function surface(name,size) {
    const [map,normalMap,roughnessMap]=await Promise.all((low ? ['diff'] : ['diff','nor_gl','rough']).map(t=>loader.loadAsync('./'+name+'_'+t+'.jpg')))
    for(const m of [map,normalMap,roughnessMap].filter(Boolean)) {
      m.wrapS=m.wrapT=T.RepeatWrapping
      m.repeat.set(1/size,1/size)
      m.anisotropy=8
    }
    map.colorSpace=T.SRGBColorSpace
    if(low)return new T.MeshLambertMaterial({map,side:T.DoubleSide})
    return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.62,.62),roughnessMap,roughness:.8,side:T.DoubleSide})
  }
  const [tiles,asphalt,sky]=await Promise.all([surface('concrete_tiles_02',3.6),surface('asphalt_02',5.5),loader.loadAsync('./sky.jpg')])
  sky.colorSpace=T.SRGBColorSpace
  sky.mapping=T.EquirectangularReflectionMapping
  return {tiles,asphalt,sky}
}

export function paving(w,map,{tiles,asphalt},terrain) {
  w.waterways(map)
  const ground=terrain.terrainGeometry()
  tiles.color.setRGB(1.55,1.65,1.75)
  const surface=new T.Mesh(ground,tiles)
  surface.receiveShadow=true
  w.add(surface)
  const chunks=new Map(),water=geometry()
  function roadChunk(x,z) {
    const id=Math.floor(x/300)+100*Math.floor(z/300)
    if(!chunks.has(id))chunks.set(id,{pavement:geometry(),stripe:geometry()})
    return chunks.get(id)
  }
  for(const [i,{p,height}] of terrain.water.entries()) {
    // The park's water has a dedicated reflective surface.
    if(i!==0)water.top(p,(x,z)=>height(x,z)+.008)
  }
  water.build(w,new T.MeshStandardMaterial({color:0x438992,roughness:.22,metalness:.28,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.5}))
  function ribbon(g,ax,az,bx,bz,width,y,off=0,cap=0) {
    const len=Math.hypot(bx-ax,bz-az)
    if(len<.01)return
    const dx=(bx-ax)/len,dz=(bz-az)/len
    const point=(t,r)=>[ax+t*dx-dz*(off+r),az+t*dz+dx*(off+r)]
    const r=width/2
    const height=(x,z)=>terrain.roadHeight(x,z)+y
    // Drivable spans can curve in elevation between DEM triangles.
    const bridge=terrain.overlapsBridge(ax,az,bx,bz,width)
    const n=bridge?Math.max(1,Math.ceil(len/2)):1
    for(let i=0;i<n;i++) {
      const a=-cap+(len+2*cap)*i/n,b=-cap+(len+2*cap)*(i+1)/n
      const quad=[point(a,-r),point(a,r),point(b,r),point(b,-r)]
      drapeOnGrid(quad,terrainGrid.origin,terrainGrid.step,p=>g.roadFace(p,height))
    }
  }
  for(const {p,w:width,k} of map.roads) {
    if(k==='footbridge')continue
    for(let i=1;i<p.length;i++) {
      const [a,b]=p[i-1],[c,d]=p[i]
      const {pavement,stripe}=roadChunk(a,b)
      ribbon(pavement,a,b,c,d,width,.038,0,.14*width)
      if(width>5.5) {
        for(const side of [-1,1])ribbon(stripe,a,b,c,d,.105,.059,side*(width/2-.38))
        if(width>8 && width<16 && (Math.abs(a)>128||Math.abs(b)>100))ribbon(stripe,a,b,c,d,.13,.059)
      }
    }
  }
  const structure=w.onBase(0)
  for(const {a,dx,dz,w:width,len} of terrain.bridges) {
    if(len<10 || width<3)continue
    const n=Math.ceil(len/2.6),yaw=Math.atan2(dx,dz)
    for(let i=0;i<n;i++)for(const side of [-1,1]) {
      const edge=(width*.5-.18)*side,t=(i+.5)/n
      const x=a[0]+dx*t*len-dz*edge,z=a[1]+dz*t*len+dx*edge
      const y=terrain.roadHeight(x,z)
      const span=len/n
      structure.box(x,y+.45,z,.09,.9,.095,0x656d6b,yaw,false)
      structure.box(x,y+.89,z,.12,.10,span+.045,0xa3aaa8,yaw,false)
      structure.box(x,y-.16,z,.24,.33,span+.08,0x8e9291,yaw,false)
    }
  }
  asphalt.polygonOffset=true
  asphalt.polygonOffsetFactor=0
  asphalt.polygonOffsetUnits=-.35
  const paint=new T.MeshLambertMaterial({color:0xe2dfd3,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  for(const {pavement,stripe} of chunks.values()) {
    pavement.build(w,asphalt)
    if(stripe.hasFaces())stripe.build(w,paint)
  }
}
