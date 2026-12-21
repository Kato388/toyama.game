import * as T from 'three'
import {canvasMap, drawing, random} from './world.js'

const rect=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
export const plazaBlocks=[
  rect(-76,-58,152,58),rect(-81.35,82,26.7,22),rect(-53.8,82,23.65,22),rect(.2,82,29.6,22)
]
export const extent=1030

function range(p) {
  const xs=p.map(v=>v[0]),zs=p.map(v=>v[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  return {x:(x1+x0)/2,z:(z1+z0)/2,width:x1-x0,depth:z1-z0,x0,x1,z0,z1}
}

export function arrange(data) {
  const buildings=data.buildings.filter(({p,n})=>{
    const {x0,x1,z0,z1,x,z}=range(p)
    if(z1>-59 && z0<85 && x1>-84 && x0<84) return false
    if(n==='マルート' || (x>=-162 && x<=-85 && z>10 && z<85))return false
    if(x0 < -10.6 && x1 > -20.4 && z0<450 && z1>-320) return false
    if(Math.abs(x-302)<23 && Math.abs(z-911)<23)return false
    return true
  })
  buildings.push({p:rect(-157,12,70,65),n:'マルート',h:42})
  // Replace station loop roads with a pedestrian square and adapt the
  // east-west approach to the three modeled shop entrances.
  const roads=[]
  for(const road of data.roads) {
    let last=null
    for(let i=1;i<road.p.length;i++) {
      const a=road.p[i-1],b=road.p[i],x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5
      if(Math.abs(x)<128 && z>-89 && z<113) {last=null;continue}
      if(!last) {last={...road,p:[a]};roads.push(last)}
      last.p.push(b)
    }
  }
  roads.push({w:10,p:[[-180,102],[-150,102],[-90,72],[90,72],[150,102],[180,102]]},
    {w:17,p:[[-15.5,77],[-15.5,448]]},{w:17,p:[[-15.5,-98],[-15.5,-320]]},
    {w:6,p:[[69,72],[69,115],[79,141]]})
  // Water is treated as an obstacle except along road bridges.
  return {roads,buildings,water:data.water}
}

function verticals() {
  const ctx=drawing(2048,1024), rng=random(830)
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
  function top(p,y,light=1) {
    const i=pos.length/3
    const tris=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
    for(const [x,z] of p)vertex(x,y,z,.001,.996,light)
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
  return {quad,top,build}
}

// Use one UV strip for each floor, wrapping horizontally on long walls.
// Chunks let Three cull whole neighbourhoods outside the camera.
export function cityBuildings(w,map) {
  const rnd=random(819),chunks=new Map()
  const material=new T.MeshLambertMaterial({map:verticals(),vertexColors:true,side:T.DoubleSide})
  for(const {p,h,n} of map.buildings) {
    const {x,z,width,depth}=range(p)
    const id=Math.floor(x/175)+100*Math.floor(z/175)
    if(!chunks.has(id))chunks.set(id,geometry())
    const g=chunks.get(id)
    const big=width*depth>380
    const height=h||({'マリエ とやま':31,'エスタ':35,'富山市役所':65}[n])||
      (big ? (2+Math.floor(rnd()*(Math.hypot(x,z)<450 ? 8:4)))*3.55 : 5.8+rnd()*4.4)
    const floors=Math.max(1,Math.round(height/3.58))
    const style=n==='マルート'?4:Math.floor(rnd()*8)
    const val=.79+rnd()*.31, u=rnd()
    w.obstacle(p)
    g.top(p,height,.82)
    for(let i=0;i<p.length;i++) {
      const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length]
      const len=Math.hypot(ax-bx,az-bz)
      const u1=u+Math.max(1,Math.round(len/3.5))/16
      for(let f=0;f<floors;f++) {
        const y0=f*height/floors,y1=(f+1)*height/floors
        const v0=1-(style+.996)/8,v1=1-(style+.004)/8,L=f===0?.46*val:val
        g.quad([ax,y0,az,u,v0,L],[ax,y1,az,u,v1,val],[bx,y1,bz,u1,v1,val],[bx,y0,bz,u1,v0,L])
      }
    }
    if(Math.abs(x)<230 && Math.abs(z)<230 && big) {
      w.box(x,height+1.1,z,width*.3,2.2,depth*.39,0x8e9293)
      w.box(x,height+2.22,z,width*.31,.15,depth*.4,0x747a7a)
      if(n) {
        const face=z<0?1:-1
        const widthSign=Math.min(width*.86,Math.max(7,n.length*1.5))
        w.box(x,height+2,z+face*depth*.17,widthSign,2.8,.24,0x273846)
        w.label(n,x,height+2,z+face*(depth*.17+.15),widthSign-.3,1.9,{rotationY:face>0?0:Math.PI})
      }
    }
  }
  const blocks=[...chunks.values()].map(g=>g.build(w,material,true))
  for (const mesh of blocks) mesh.geometry.computeBoundingSphere()
  return (x,z)=>{
    for(const mesh of blocks) {
      const s=mesh.geometry.boundingSphere
      mesh.visible = (s.center.x-x)**2+(s.center.z-z)**2 < (470+s.radius)**2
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

export function paving(w,map,{tiles,asphalt}) {
  w.waterways(map)
  const ground=new T.PlaneGeometry(2700,2700,84,84)
  ground.rotateX(-Math.PI/2)
  const uv=ground.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2700,uv.getY(i)*2700)
  tiles.color.setRGB(1.55,1.65,1.75)
  const surface=new T.Mesh(ground,tiles)
  surface.receiveShadow=true
  w.add(surface)
  const pavement=geometry(),stripe=geometry(),water=geometry()
  for(const {p} of map.water)water.top(p,.008)
  water.build(w,new T.MeshStandardMaterial({color:0x438992,roughness:.22,metalness:.28,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.5}))
  function ribbon(g,ax,az,bx,bz,width,y,off=0,cap=0) {
    const len=Math.hypot(bx-ax,bz-az)
    if(len<.01)return
    const dx=(bx-ax)/len,dz=(bz-az)/len
    const point=(t,r)=>{
      const x=ax+t*dx-dz*(off+r),z=az+t*dz+dx*(off+r)
      return [x,y,z,x,-z,1]
    }
    const r=width/2
    g.quad(point(-cap,-r),point(-cap,r),point(len+cap,r),point(len+cap,-r))
  }
  for(const {p,w:width} of map.roads) {
    for(let i=1;i<p.length;i++) {
      const [a,b]=p[i-1],[c,d]=p[i]
      ribbon(pavement,a,b,c,d,width,.012,0,.14*width)
      if(width>5.5) {
        for(const side of [-1,1])ribbon(stripe,a,b,c,d,.105,.016,side*(width/2-.38))
        if(width>8 && width<16 && (Math.abs(a)>128||Math.abs(b)>100))ribbon(stripe,a,b,c,d,.13,.016)
      }
    }
  }
  asphalt.polygonOffset=true
  asphalt.polygonOffsetFactor=0
  asphalt.polygonOffsetUnits=-.35
  pavement.build(w,asphalt)
  stripe.build(w,new T.MeshLambertMaterial({color:0xe2dfd3,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
}
