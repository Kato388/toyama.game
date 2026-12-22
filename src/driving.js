import * as T from 'three'
import {car,trafficPaint,wheel} from './life.js'

const FULL_SPEED=19.4, CITY_SPEED=12.5, REVERSE_SPEED=4.2
const WHEELBASE=2.77
const BODY_RADIUS=.99
// Overlapping circles cover the sedan's bumper-to-bumper length and mirrors.
const HULL=[-1.42,-.71,0,.71,1.42]
const clamp=T.MathUtils.clamp
const approach=(current,target,delta)=>current+clamp(target-current,-delta,delta)

function hullClear(x,z,yaw,blocked,limit) {
  const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw)
  return HULL.every(distance=>{
    const cx=x+distance*forwardX,cz=z+distance*forwardZ
    return Math.max(Math.abs(cx),Math.abs(cz))+BODY_RADIUS<=limit && !blocked(cx,cz,BODY_RADIUS)
  })
}

function clearPath(x,z,dx,dz,blocked) {
  const steps=Math.ceil(Math.hypot(dx,dz)/.33)
  for(let i=1;i<=steps;i++) {
    if(blocked(x+dx*i/steps,z+dz*i/steps,.34))return false
  }
  return true
}

export function startDriving(player,blocked,limit) {
  if(player.deck)return false
  if(player.car)return true
  const {x,z,yaw}=player
  function findPose(dx,dz) {
    if(!clearPath(x,z,dx,dz,blocked))return false
    for(const turn of [0,Math.PI/2,-Math.PI/2]) {
      const heading=yaw+turn
      if(!hullClear(x+dx,z+dz,heading,blocked,limit))continue
      player.x=x+dx
      player.z=z+dz
      player.car={yaw:heading,speed:0,steer:0,distance:0,braking:false}
      player.yaw=heading
      player.pitch=0
      return true
    }
    return false
  }
  if(findPose(0,0))return true
  // Give the car room at a nearby curb if the player's own space is narrow.
  for(const radius of [2.3,4.7,7.1,10.5]) {
    for(let i=0;i<16;i++) {
      const angle=yaw+i*Math.PI/8
      if(findPose(-radius*Math.sin(angle),-radius*Math.cos(angle)))return true
    }
  }
  return false
}

export function stopDriving(player,blocked,limit) {
  const vehicle=player.car
  if(!vehicle)return true
  const c=Math.cos(vehicle.yaw),s=Math.sin(vehicle.yaw)
  // Try the driver's side of a right-hand-drive car first.
  for(const [side,back] of [[1.64,0],[-1.64,0],[1.64,1.4],[-1.64,1.4],[0,2.64],[0,0]]) {
    const dx=side*c+back*s,dz=-side*s+back*c
    const x=player.x+dx,z=player.z+dz
    if(Math.max(Math.abs(x),Math.abs(z))>limit || blocked(x,z,.34)
        || !clearPath(player.x,player.z,dx,dz,blocked))continue
    player.x=x
    player.z=z
    player.car=null
    player.pitch=0
    return true
  }
  return false
}

export function stepDriving(player,dt,input,blocked,limit) {
  const vehicle=player.car
  if(!vehicle || dt<=0)return
  const forward=clamp(input.forward||0,-1,1),right=clamp(input.right||0,-1,1)
  // Frame-rate independent controls, with substeps short enough to hit thin walls.
  const elapsed=Math.min(.25,dt),steps=Math.ceil(elapsed/.027),h=elapsed/steps
  const cruise=input.run?FULL_SPEED:CITY_SPEED
  const goal=forward>0?forward*cruise:forward*REVERSE_SPEED
  for(let i=0;i<steps;i++) {
    const {speed,steer,yaw}=vehicle
    const changingDirection=(speed*goal<0)
    vehicle.braking=Boolean(input.brake || changingDirection)
    const target=vehicle.braking?0:goal
    const rate=vehicle.braking?13.5:Math.abs(target)<Math.abs(speed)?3:input.run?7.2:4.7
    // Turn less sharply at speed. Stationary steering still animates the wheels.
    const lock=.59/(1+Math.abs(speed)/18)
    vehicle.steer=approach(steer,right*lock,2.6*h)
    vehicle.speed=approach(speed,target,rate*h)
    if(!vehicle.speed)continue
    const distance=vehicle.speed*h
    const turn=-distance*Math.tan(vehicle.steer)/WHEELBASE
    const heading=yaw+turn,midpoint=yaw+turn*.5
    const x=player.x-Math.sin(midpoint)*distance,z=player.z-Math.cos(midpoint)*distance
    if(!hullClear(x,z,heading,blocked,limit)) {
      vehicle.speed=0
      vehicle.braking=true
      break
    }
    player.x=x
    player.z=z
    vehicle.yaw=heading
    // The follow camera steers with the car without erasing a mouse-look offset.
    player.yaw+=turn
    vehicle.distance+=distance
  }
}

function softShadow() {
  const size=32, pixels=new Uint8Array(size*size*4)
  for(let x=0;x<size;x++)for(let y=0;y<size;y++) {
    const dx=(x+.5-size/2)/(size/2),dy=(y+.5-size/2)/(size/2)
    pixels[(x+size*y)*4+3]=Math.round(255*Math.max(0,1-dx*dx-dy*dy)**1.9)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const geometry=new T.PlaneGeometry(3.2,6,4,8)
  geometry.rotateX(-Math.PI/2)
  const shade=new T.Mesh(geometry,new T.MeshBasicMaterial({
    map,transparent:true,opacity:.48,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }))
  shade.frustumCulled=false
  return shade
}

export function buildDriving(world,groundAt,limit) {
  const chassis=new T.Group()
  chassis.rotation.order='YXZ'
  const body=new T.Group()
  const model=car(0xab3222)
  const finish=trafficPaint()
  const shell=new T.Mesh(model.geometry,finish)
  // The city caches its sun shadow map. Moving parts receive that shadow,
  // while the ground patch beneath the sedan moves every frame.
  shell.receiveShadow=true
  body.add(shell)
  chassis.add(body)
  const headlight=new T.MeshBasicMaterial({color:0xfff5d1})
  const brakeLamp=new T.MeshBasicMaterial({color:0xd32c12})
  function lens(x,y,z,width,height,material) {
    const mesh=new T.Mesh(new T.BoxGeometry(width,height,.018),material)
    mesh.position.set(x,y,z)
    body.add(mesh)
  }
  const geometry=wheel()
  const wheels=[]
  const track=model.w-model.radius*.18
  for(const side of [-1,1]) {
    lens(side*model.w*.647,.687,model.l-.005,.22,.048,headlight)
    lens(side*model.w*.739,.741,-model.l-.009,.236,.047,brakeLamp)
    for(const axle of model.axles) {
      const arm=new T.Group()
      arm.position.set(track*side,model.radius,axle)
      const tire=new T.Mesh(geometry,finish)
      tire.scale.setScalar(model.radius)
      tire.receiveShadow=true
      arm.add(tire)
      chassis.add(arm)
      wheels.push({arm,tire,front:axle>0})
    }
  }
  const shadow=softShadow()
  const shadowPosition=shadow.geometry.attributes.position
  const shadowXZ=Array.from({length:shadowPosition.count},(_,i)=>[shadowPosition.getX(i),shadowPosition.getZ(i)])
  chassis.visible=shadow.visible=false
  world.add(chassis)
  world.add(shadow)

  function update(player) {
    const {x,z,car:vehicle}=player
    chassis.visible=shadow.visible=Boolean(player.mode==='drive' && vehicle)
    if(!chassis.visible)return
    const yaw=vehicle.yaw+Math.PI,sin=Math.sin(yaw),cos=Math.cos(yaw)
    const height=(a,b)=>groundAt(x+a*cos+b*sin,z-a*sin+b*cos)
    const [rear,front]=model.axles
    const rl=height(-track,rear),rr=height(track,rear),fl=height(-track,front),fr=height(track,front)
    const base=(fl+fr+rl+rr)/4
    chassis.position.set(x,base+.033,z)
    chassis.rotation.set(-Math.atan2((fl+fr-rl-rr)/2,front-rear),
      yaw,Math.atan2((fr+rr-fl-rl)/2,2*track),'YXZ')
    body.rotation.set(vehicle.braking?.029:0,0,vehicle.steer*Math.min(.067,Math.abs(vehicle.speed)*.008))
    for(const {arm,tire,front} of wheels) {
      arm.rotation.y=front?-vehicle.steer:0
      tire.rotation.x=(vehicle.distance/model.radius)%(Math.PI*2)
    }
    brakeLamp.color.setHex(vehicle.braking?0xff673e:0xcb251b)
    for(const [i,[a,b]] of shadowXZ.entries()) {
      shadowPosition.setXYZ(i,x+a*cos+b*sin,height(a,b)+.036,z-a*sin+b*cos)
    }
    shadowPosition.needsUpdate=true
  }

  function camera(player,view) {
    const {x,z,yaw,pitch}=player
    const target=groundAt(x,z)+1.24
    const orbit=clamp(.34-pitch,.085,1.24)
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const horizontal=Math.cos(orbit),vertical=Math.sin(orbit)
    let distance=6.35
    // Pull the chase view inward if a wall would come between it and the car.
    for(let d=1.15;d<distance;d+=.42) {
      const bx=x+sin*horizontal*d,bz=z+cos*horizontal*d
      const eye=target+vertical*d
      const obstruction=world.flightFloor ?
        eye<world.flightFloor(bx,bz,.23)+.2 : world.blocked(bx,bz,.23)
      if(eye<groundAt(bx,bz)+.35 || obstruction) {
        distance=Math.max(1,d-.45)
        break
      }
    }
    view.position.set(x+sin*horizontal*distance,target+vertical*distance,z+cos*horizontal*distance)
    view.lookAt(x,target,z)
  }

  return {
    start:player=>startDriving(player,world.blocked,limit),
    step:(player,dt,input)=>stepDriving(player,dt,input,world.blocked,limit),
    stop:player=>stopDriving(player,world.blocked,limit),
    update,camera
  }
}
