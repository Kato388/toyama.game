import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {collisions} from '../src/collision.js'
import {arrange,extent} from '../src/city.js'
import {places} from '../src/navigation.js'
import {makeWorld} from '../src/world.js'
import {buildStation} from '../src/station.js'
import {buildShops} from '../src/shops.js'
import {buildTram} from '../src/tram.js'
import {buildCastle} from '../src/castle.js'
import {plaza} from '../src/plaza.js'
import {Scene} from 'three'

test('handles thin walls, sliding, and the walkable boundary',()=>{
  const w=collisions()
  const pos={x:0,z:0}
  w.solid(2,0,.08,12)
  w.walk(pos,5,1,extent)
  assert.ok(pos.x<1.7 && Math.abs(pos.z-1)<.001)
  w.walk(pos,-9,0,4)
  assert.ok(pos.x>=-4)
})
test('bridges permit river crossings without allowing walking on the water',()=>{
  const w=collisions()
  w.waterways({water:[{p:[[0,0],[10,0],[10,10],[0,10]]}],roads:[{p:[[-5,5],[15,5]],w:3}]})
  assert.ok(w.blocked(5,1))
  assert.equal(w.blocked(5,5),false)
  w.obstacle([[5,4],[6,4],[6,6],[5,6]])
  assert.equal(w.blocked(5,5),true)
})

test('map destinations, station passage, shops and moving tram',()=>{
  // Exercise the production layouts in Node. Texture painting is irrelevant
  // for walking distances, so substitute a canvas without a rasterizer.
  const pixels=()=>({data:new Uint8ClampedArray()})
  const ctx=new Proxy({getImageData:pixels,createImageData:pixels},{get:(obj,k)=>obj[k] || (()=>ctx)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try {
    const w=makeWorld(new Scene())
    const map=arrange(JSON.parse(readFileSync(new URL('../public/toyama.json',import.meta.url))))
    assert.ok(map.buildings.length>5000)
    w.waterways(map)
    for(const {p} of map.buildings)w.obstacle(p)
    buildStation(w)
    buildShops(w)
    buildCastle(w)
    plaza(w)
    const tram=buildTram(w)
    for(const [name,,x,z] of places)assert.equal(w.blocked(x,z),false,name)
    const person={x:0,z:60}
    w.walk(person,0,-155,extent)
    assert.equal(person.z,-95)
    for(const x of [-42,-68,15]) {
      const shopper={x,z:79}
      w.walk(shopper,0,32,extent)
      assert.ok(shopper.z>=93 && shopper.z<=99,x+' reaches the interior, then stops at the furniture')
      w.walk(shopper,0,-23,extent)
      assert.ok(shopper.z<=78)
    }
    const passenger={x:-13.5,z:12}
    for(let t=0;t<=240;t+=.05) {
      tram(t,passenger)
      assert.equal(w.blocked(passenger.x,passenger.z),false)
    }
  } finally {
    delete globalThis.document
  }
})
