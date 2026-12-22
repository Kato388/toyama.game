// Flight height is measured in scene metres. player.y is the altitude of
// the player origin, with the same eye-height offset as walking.
const GROUND_CLEARANCE = 1.35
const ROOF_CLEARANCE = 1.2
const ROOF_MARGIN = .68
const CELL_SIZE = 48
export const FLIGHT_CEILING = 240

const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const cellCoordinate = n => Math.floor(n/CELL_SIZE)
const cell = (x,z) => x*4096+z
const rectangle = (x,z,halfWidth,halfDepth) => [
  [x-halfWidth,z-halfDepth], [x+halfWidth,z-halfDepth],
  [x+halfWidth,z+halfDepth], [x-halfWidth,z+halfDepth]
]
const rotated = (p,x,z,angle) => {
  const c=Math.cos(angle),s=Math.sin(angle)
  return p.map(([u,v])=>[x+u*c+v*s,z-u*s+v*c])
}

// Upper bounds for modeled parts that do not follow the OSM building heights.
const landmarkRoofs = new Map([
  ['マルート',24], ['マリエ とやま',32], ['エスタ',47],
  ['富山市役所',51], ['インテックビル (タワー111)',20],
  ['オーバードホール',45], ['オーバードホール 中ホール',25]
])

function containsWithMargin(p,x,z) {
  let inside=false
  for(let i=0,j=p.length-1;i<p.length;j=i++) {
    const [a,b]=p[j], [c,d]=p[i]
    const dx=c-a,dz=d-b
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1)
    if((a+dx*t-x)**2+(b+dz*t-z)**2<ROOF_MARGIN**2)return true
    if((b>z)!==(d>z) && x<a+(z-b)*dx/dz)inside=!inside
  }
  return inside
}

export function makeFlightFloor(map,groundAt) {
  const cells=new Map()
  function roof(p,height,foundation) {
    const xs=p.map(v=>v[0]),zs=p.map(v=>v[1])
    const west=Math.min(...xs),east=Math.max(...xs)
    const north=Math.min(...zs),south=Math.max(...zs)
    const top=(foundation ?? groundAt((west+east)/2,(north+south)/2))+height
    const span={p,top}
    for(let x=cellCoordinate(west-ROOF_MARGIN);x<=cellCoordinate(east+ROOF_MARGIN);x++) {
      for(let z=cellCoordinate(north-ROOF_MARGIN);z<=cellCoordinate(south+ROOF_MARGIN);z++) {
        const id=cell(x,z)
        if(!cells.has(id))cells.set(id,[])
        cells.get(id).push(span)
      }
    }
  }
  for(const {p,n,h,baseY} of map.buildings) {
    roof(p,landmarkRoofs.get(n) ?? (h>0?h+2.8:33),baseY)
  }
  roof(rectangle(0,-29,76.5,30),23)
  for(const z of [-59,1])roof(rectangle(0,z,20,3.5),7.2)
  roof(rectangle(-96,48,15,28),50)
  roof(rectangle(313,517,7,7),100)
  roof(rectangle(174,-326.5,23,23),115)
  roof(rectangle(-49.5,-212.8,20,30),67)
  const castleBase=groundAt(302,911)
  for(const [x,z,halfWidth,halfDepth,height] of [
    [-14.25,5,10.8,6.5,16], [16,5,9.7,6.5,12],
    [1,4,8.5,7.4,25.3], [2,-5,7.3,5.3,9.7]
  ]) {
    roof(rotated(rectangle(x,z,halfWidth,halfDepth),302,911,.606),height,castleBase)
  }
  roof(rectangle(-358.2,-793.8,10,11),5.2)
  for(const [x,z] of [[-442.6,-798.1],[-472,-737.9]])roof(rectangle(x,z,6,6),20.2)
  for(const [x,halfWidth,height] of [[-61,13.5,24],[-35.5,12,30],[16,15,40]]) {
    roof(rectangle(x,135,halfWidth,11),height)
  }
  // Explicit footprints can override boundaries for additional custom models.
  for(const {p,h,baseY} of map.airObstacles||[])roof(p,h,baseY)
  return (x,z)=>{
    let floor=groundAt(x,z)+GROUND_CLEARANCE
    for(const {p,top} of cells.get(cell(cellCoordinate(x),cellCoordinate(z)))||[]) {
      if(top+ROOF_CLEARANCE>floor && containsWithMargin(p,x,z))floor=top+ROOF_CLEARANCE
    }
    return floor
  }
}

export function beginFlight(player,groundAt,clearance) {
  const startY=player.deck ? groundAt(313,517)+70 : groundAt(player.x,player.z)
  Object.assign(player,{
    mode:'flight',deck:false,y:Math.max(startY,clearance(player.x,player.z))+1,
    vx:0,vy:0,vz:0,landing:null
  })
}

export function requestLanding(player,world,groundAt,clearance,extent) {
  const {x,z}=player
  const isClear=()=>Math.abs(x)<=extent && Math.abs(z)<=extent &&
    clearance(x,z)<=groundAt(x,z)+GROUND_CLEARANCE+.01 && !world.blocked(x,z,.47)
  if(!isClear())return false
  player.landing={isClear}
  player.vx=player.vy=player.vz=0
  return true
}

export function moveFlight(player,dt,input,groundAt,clearance,extent) {
  const forward=clamp(input.forward??0,-1,1),right=clamp(input.right??0,-1,1)
  const vertical=clamp(input.vertical??0,-1,1),run=Boolean(input.run)
  dt=clamp(dt,0,.22)
  if(player.landing && (Math.hypot(forward,right)>.15 || vertical>.15))player.landing=null
  if(player.landing) {
    if(!player.landing.isClear()) {
      player.landing=null
      player.y=Math.max(player.y,clearance(player.x,player.z))
      return 'landing-blocked'
    }
    const ground=groundAt(player.x,player.z)
    const speed=clamp((player.y-ground)*1.65,1.6,29)
    player.y=Math.max(ground,player.y-dt*speed)
    if(player.y>ground)return 'landing'
    player.landing=null
    player.mode='walk'
    return 'landed'
  }
  const c=Math.cos(player.yaw),s=Math.sin(player.yaw)
  const speed=(run?44:22)/Math.max(1,Math.hypot(forward,right))
  const smoothing=1-Math.exp(-dt*6)
  player.vx+=((right*c-forward*s)*speed-player.vx)*smoothing
  player.vz+=((-right*s-forward*c)*speed-player.vz)*smoothing
  player.vy+=(vertical*(run?22:12)-player.vy)*smoothing

  const dx=player.vx*dt,dz=player.vz*dt,dy=player.vy*dt
  // Substep along the path so fast movement cannot tunnel across narrow roofs.
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.85))
  for(let i=0;i<n;i++) {
    const x=clamp(player.x+dx/n,-extent,extent),z=clamp(player.z+dz/n,-extent,extent)
    const y=clamp(player.y+dy/n,clearance(player.x,player.z),
      groundAt(player.x,player.z)+FLIGHT_CEILING)
    if(y>=clearance(x,z)) {
      player.x=x
      player.z=z
    } else {
      if(y>=clearance(x,player.z))player.x=x
      else player.vx=0
      if(y>=clearance(player.x,z))player.z=z
      else player.vz=0
    }
    player.y=Math.min(y,groundAt(player.x,player.z)+FLIGHT_CEILING)
  }
  return 'flying'
}
