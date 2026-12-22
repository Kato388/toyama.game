import {createTerrain, groundHeight as dem} from './terrain.js'
import {bridgeHeight} from './kansui.js'
import {civicNames} from './civic.js'
import {landmarkNames} from './landmarks.js'
import {properties,shopFront} from './shops.js'

const blend = t => {
  const n = Math.max(0, Math.min(1, t))
  return n*n*(3-2*n)
}
const edges = p => {
  const xs=p.map(v=>v[0]), zs=p.map(v=>v[1])
  return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
}
const includes = ({left,right,top,bottom},x,z) => x>=left && x<=right && z>=top && z<=bottom
function contains(p,x,z) {
  let inside=false
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [a,b]=p[j],[c,d]=p[i]
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)inside=!inside
  }
  return inside
}
const rect = (left,right,top,bottom) => ({left,right,top,bottom})

function waterLevels(water) {
  return water.map(({p},i)=>{
    const bounds=edges(p)
    const alongX=(bounds.right-bounds.left)>(bounds.bottom-bounds.top)
    const min=alongX?bounds.left:bounds.top
    const span=(alongX?bounds.right:bounds.bottom)-min
    const segments=i===0?1:Math.max(1,Math.ceil(span/140))
    const samples=p.map(([x,z])=>({at:alongX?x:z,y:dem(x,z)}))
    const levels=[]
    for(let j=0;j<=segments;j++) {
      const at=min+j*span/segments
      const nearby=samples.filter(s=>Math.abs(s.at-at)<Math.max(55,1.45*span/segments))
      const ys=(nearby.length?nearby:samples).map(s=>s.y).sort((a,b)=>a-b)
      // Estimate the surface from the lower banks, not the modelled bed.
      levels.push(ys[Math.floor(ys.length*.3)]-.24)
    }
    if(i===0)levels.fill(Math.min(...levels))
    function height(x,z) {
      const f=span?Math.min(segments,Math.max(0,((alongX?x:z)-min)/span*segments)):0
      const a=Math.floor(f)
      return levels[a]+((levels[a+1]??levels[a])-levels[a])*(f-a)
    }
    return {p,bounds,height}
  })
}

function bridgeSpans(roads,wet,ground) {
  const bridges=[]
  for(const {p,w,k} of roads) {
    if(k==='footbridge')continue
    const path=[]
    for(let i=1;i<p.length;i++) {
      const [x,z]=p[i-1],[a,b]=p[i]
      const count=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/2))
      for(let j=0;j<count;j++)path.push([x+(a-x)*j/count,z+(b-z)*j/count])
    }
    path.push(p.at(-1))
    const patches=path.map(([x,z])=>wet(x,z))
    for(let i=1;i<path.length-1;i++) {
      if(!patches[i])continue
      const start=i-1
      while(i<path.length && patches[i])i++
      if(patches[start] || i===path.length)continue
      // Include the approaches to avoid inheriting the abrupt drop where
      // the raster approaches an embankment above the river.
      let from=start,to=i
      for(let j=0;j<3;j++) {
        if(from>0 && !patches[from-1])from--
        if(to<path.length-1 && !patches[to+1])to++
      }
      const a=path[from],b=path[to]
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
      if(len<3.5)continue
      const y0=ground(...a),y1=ground(...b)
      const water=patches[Math.floor((i+start)/2)]??patches[start+1]
      const mid=[(a[0]+b[0])*.5,(a[1]+b[1])*.5]
      // Dry ends level with the approach. Allow for clearance above the water
      // when the DEM doesn't contain the road deck.
      const lift=Math.max(.08,water.height(...mid)+.52-(y0+y1)*.5)
      bridges.push({a,b,dx:dx/len,dz:dz/len,len,w,
        bounds:rect(Math.min(a[0],b[0])-w,Math.max(a[0],b[0])+w,
          Math.min(a[1],b[1])-w,Math.max(a[1],b[1])+w),
        deck:t=>y0+(y1-y0)*t+4*t*(1-t)*lift})
    }
  }
  return bridges
}

export function makeSurface(map) {
  const water=waterLevels(map.water)
  const wet=(x,z)=>water.find(body=>includes(body.bounds,x,z) && contains(body.p,x,z))
  const park=[-457.3,-768]
  const parkWater=water[0]?.height(...park)??dem(...park)-1
  const parkBase=Math.max(parkWater+.7,(dem(-474,-731)+dem(-439,-805))*.5)
  const castleBase=dem(302,911)
  const stationBase=dem(0,0)
  const floors = [
    {bounds:rect(-78,78,-59,2),y:stationBase,blend:15},
    {bounds:rect(-390,-344,-811,-774),y:parkBase,blend:15},
    {bounds:rect(-483,-423,-815,-721),y:parkBase,blend:12},
    {bounds:rect(253,345,865,938),y:castleBase,blend:17}
  ]
  const shops = properties.map(({x,width})=>{
    const y=dem(x,shopFront+3)
    floors.push({bounds:rect(x-width*.5-2,x+width*.5+2,shopFront-2,shopFront+23),y,blend:8})
    return y
  })
  const buildingBases=new Map()
  for(const {p,n} of map.buildings) {
    if(!civicNames.has(n) && !landmarkNames.has(n))continue
    const bounds=edges(p)
    const y=dem((bounds.left+bounds.right)*.5,(bounds.top+bounds.bottom)*.5)
    buildingBases.set(n,y)
    floors.push({bounds,y,blend:10})
  }
  const terrain=createTerrain((height,x,z)=>{
    for(const {bounds,y,blend:edge} of floors) {
      const d=Math.hypot(Math.max(bounds.left-x,0,x-bounds.right),Math.max(bounds.top-z,0,z-bounds.bottom))
      if(d<edge)height+=(y-height)*blend(1-d/edge)
    }
    const body=wet(x,z)
    return body ? Math.min(height,body.height(x,z)-.14) : height
  })
  const ground=terrain.groundHeight
  const bridges=bridgeSpans(map.roads,wet,ground)
  function roadHeight(x,z) {
    let y=ground(x,z)
    for(const {bounds,a,dx,dz,len,w,deck} of bridges) {
      if(!includes(bounds,x,z))continue
      const u=x-a[0],v=z-a[1],along=u*dx+v*dz
      if(along<0 || along>len || Math.abs(v*dx-u*dz)>w*.5)continue
      y=Math.max(y,deck(along/len),(wet(x,z)?.height(x,z)??-Infinity)+.34)
    }
    return y
  }
  function overlapsBridge(x,z,a,b,width) {
    const pad=width*.5+2
    return bridges.some(({bounds})=>bounds.left<=Math.max(x,a)+pad && bounds.right>=Math.min(x,a)-pad &&
      bounds.top<=Math.max(z,b)+pad && bounds.bottom>=Math.min(z,b)-pad)
  }
  function walkHeight(x,z) {
    const height=roadHeight(x,z)
    const raised=bridgeHeight(x,z)
    return raised?Math.max(height,parkBase+raised):height
  }
  function onFootbridge(x,z,r=0) {
    const a=x-park[0],b=z-park[1],c=Math.cos(.454),s=Math.sin(.454)
    return Math.abs(a*c+b*s)<2.74+r && Math.abs(b*c-a*s)<41+r
  }
  return {...terrain,ground,roadHeight,overlapsBridge,walkHeight,onFootbridge,water,bridges,parkBase,
    parkWater,castleBase,stationBase,shops,buildingBases,waterAt:(x,z)=>wet(x,z)?.height(x,z)}
}
