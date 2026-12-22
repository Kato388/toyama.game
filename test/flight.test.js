import test from 'node:test'
import assert from 'node:assert/strict'
import {beginFlight,FLIGHT_CEILING,makeFlightFloor,moveFlight,requestLanding} from '../src/flight.js'

const extent=1030
const ground=(x,z)=>z*.01
const flightFloor=makeFlightFloor({buildings:[
  {p:[[20,50],[30,50],[30,55],[20,55]],h:39},
]},ground)
const move=(player,input,n=1)=>{
  for(let i=0;i<n;i++)moveFlight(player,1/60,input,ground,flightFloor,extent)
}

test('takeoff clears the station roof when starting in the concourse',()=>{
  const player={x:0,z:-10,yaw:0,deck:false}
  beginFlight(player,ground,flightFloor)
  assert.equal(player.mode,'flight')
  assert.ok(player.y>23 && player.y<27)
  assert.ok(flightFloor(0,9)<2)
})

test('flies forward and climbs without passing through a roof at low altitude',()=>{
  const player={x:25,z:70,yaw:0}
  beginFlight(player,ground,flightFloor)
  move(player,{forward:1},120)
  assert.ok(player.z>=55.68 && player.z<56.5)
  assert.ok(player.y<5)
  move(player,{vertical:1,run:true},180)
  assert.ok(player.y>50)
  move(player,{forward:1},120)
  assert.ok(player.z<50)
})

test('flight respects terrain clearance, maximum altitude and map edges',()=>{
  const player={x:500,z:1000,yaw:0}
  beginFlight(player,ground,flightFloor)
  move(player,{vertical:1,forward:-1,run:true},960)
  assert.equal(player.z,extent)
  assert.equal(player.y,ground(player.x,player.z)+FLIGHT_CEILING)
  move(player,{vertical:-1,run:true},960)
  assert.equal(player.y,flightFloor(player.x,player.z))
})

test('landing descends to the terrain and rejects blocked surfaces and roofs',()=>{
  const player={x:500,z:400,yaw:0},world={blocked:()=>false}
  beginFlight(player,ground,flightFloor)
  move(player,{vertical:1,run:true},180)
  const before=player.y
  assert.equal(requestLanding(player,{blocked:()=>true},ground,flightFloor,extent),false)
  player.x=25;player.z=52
  assert.equal(requestLanding(player,world,ground,flightFloor,extent),false)
  player.x=500;player.z=400
  assert.equal(requestLanding(player,world,ground,flightFloor,extent),true)
  assert.equal(moveFlight(player,.2,{},ground,flightFloor,extent),'landing')
  assert.ok(player.y<before && player.y>ground(player.x,player.z))
  let status
  do status=moveFlight(player,.2,{},ground,flightFloor,extent)
  while(status==='landing')
  assert.equal(status,'landed')
  assert.equal(player.mode,'walk')
  assert.equal(player.y,4)
})
