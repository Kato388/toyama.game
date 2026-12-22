import test from 'node:test'
import assert from 'node:assert/strict'
import {collisions} from '../src/collision.js'
import {startDriving,stepDriving,stopDriving} from '../src/driving.js'

const limit=1030
const open=()=>false
const player=()=>({x:0,z:0,yaw:0,pitch:0,deck:false})
const drive=(p,input,blocked=open,seconds=1)=>{
  for(let t=0;t<seconds*30;t++)stepDriving(p,1/30,input,blocked,limit)
}

test('car accelerates, turns, brakes and can reverse',()=>{
  const p=player()
  assert.equal(startDriving(p,open,limit),true)
  drive(p,{forward:1},open,2)
  assert.ok(p.z<-8)
  drive(p,{forward:1,right:1},open,1)
  assert.ok(p.x>2 && p.car.yaw<0)
  drive(p,{brake:true},open,1)
  assert.equal(p.car.speed,0)
  drive(p,{forward:-1},open,1)
  assert.ok(p.car.speed<0)
  assert.equal(stopDriving(p,open,limit),true)
  assert.equal(p.car,null)
})

test('car hull respects a thin wall, map edge and narrow doorway',()=>{
  const world=collisions()
  const p=player()
  world.solid(0,-10,20,.12)
  assert.equal(startDriving(p,world.blocked,limit),true)
  drive(p,{forward:1,run:true},world.blocked,4)
  assert.ok(p.z>-7.6 && p.z<-7,'stop with the bumper before the wall')
  assert.equal(p.car.speed,0)
  const border={...player(),z:-1025}
  assert.equal(startDriving(border,open,limit),true)
  drive(border,{forward:1},open,3)
  assert.ok(border.z>-1027.7 && border.z<-1027.3)
  const corridor=(x,z,r)=>Math.abs(x)+r>.76
  assert.equal(startDriving(player(),corridor,limit),false,'cannot summon a vehicle in a narrow aisle')
})
