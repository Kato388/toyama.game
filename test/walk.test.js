import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {collisions,walkDeck} from '../src/collision.js'
import {arrange,extent,heightLookup,cityBuildings} from '../src/city.js'
import {places,area} from '../src/navigation.js'
import {makeWorld} from '../src/world.js'
import {buildLandmarks} from '../src/landmarks.js'
import {buildCivic} from '../src/civic.js'
import {buildKansui,bridgeHeight} from '../src/kansui.js'
import {buildLanduse} from '../src/landuse.js'
import {buildStation} from '../src/station.js'
import {buildShops,properties,shopFront} from '../src/shops.js'
import {buildTram} from '../src/tram.js'
import {buildCastle} from '../src/castle.js'
import {plaza} from '../src/plaza.js'
import {Scene} from 'three'
import {makeSurface} from '../src/surface.js'
import {groundHeight,stationElevation,terrainGrid} from '../src/terrain.js'
import {drapeOnGrid} from '../src/drape.js'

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

test('only use estimated heights on the matched source footprints',()=>{
  const data=JSON.parse(readFileSync(new URL('../public/toyama.json',import.meta.url)))
  const estimates=heightLookup(data.buildings)
  assert.equal(estimates.length,data.buildings.length)
  for(const [i,b] of data.buildings.entries()) {
    if(b.h)assert.equal(estimates[i],0)
    else assert.ok(estimates[i]>0)
  }
  const map=arrange(data)
  assert.ok(map.buildings.every(b=>b.h>0))
  assert.ok(data.roads.every((r,i)=>map.roads[i].p===r.p))
  assert.equal(heightLookup(data.buildings.reverse()).length,0)
})

test('road faces lie on one terrain triangle without cutting through slopes',()=>{
  const {origin,step}=terrainGrid
  const footprint=[[-9,-9],[11,-9],[11,11],[-9,11]]
  let area=0
  drapeOnGrid(footprint,origin,step,face=>{
    const [x,z]=face.reduce(([x,z],[a,b])=>[x+a/face.length,z+b/face.length],[0,0])
    const y=face.reduce((y,[a,b])=>y+groundHeight(a,b)/face.length,0)
    assert.ok(Math.abs(y-groundHeight(x,z))<1e-5)
    area+=Math.abs(face.reduce((sum,[x,z],i)=>{
      const [a,b]=face[(i+1)%face.length]
      return sum+x*b-z*a
    },0))/2
  })
  assert.ok(Math.abs(area-400)<1e-6)
})

test('tram collision rotates with the car',()=>{
  const w=collisions(),vehicle=w.solid(0,0,2,18)
  vehicle.angle=Math.PI/4
  assert.ok(w.blocked(5,5))
  assert.ok(!w.blocked(0,5))
})

test('the observation deck has four walkable sides and a solid core',()=>{
  const p={x:317.6,z:516}
  walkDeck(p,-10,0)
  assert.ok(p.x>=316)
  for(const [dx,dz,x,z] of [[0,-16,316,511.55],[-16,0,307.55,511.55],[0,16,307.55,522.45],[16,0,318.45,522.45],[0,-16,318.45,511.55]]) {
    walkDeck(p,dx,dz)
    assert.ok(Math.hypot(p.x-x,p.z-z)<.2)
  }
})

test('map destinations, station passage, shops and moving tram',()=>{
  // Exercise the production layouts in Node. Texture painting is irrelevant
  // for walking distances, so substitute a canvas without a rasterizer.
  const pixels=()=>({data:new Uint8ClampedArray()})
  const ctx=new Proxy({getImageData:pixels,createImageData:pixels},{get:(obj,k)=>obj[k] || (()=>ctx)})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try {
    const map=arrange(JSON.parse(readFileSync(new URL('../public/toyama.json',import.meta.url))))
    const surface=makeSurface(map)
    const w=makeWorld(new Scene(),surface.ground)
    assert.ok(map.buildings.length>5000)
    w.waterways(map)
    cityBuildings(w,map)
    buildLandmarks(w,map.buildings,surface.buildingBases)
    buildCivic(w,map.buildings,surface.buildingBases)
    buildKansui(w,surface)
    buildStation(w.onBase(surface.stationBase))
    buildShops(w,surface.shops)
    buildCastle(w.onBase(surface.castleBase))
    assert.equal(stationElevation,7.4)
    assert.ok(groundHeight(265,886)>groundHeight(-378.5,-783.5)+4)
    assert.ok(Number.isFinite(surface.roadHeight(-25,46)))
    assert.ok(surface.walkHeight(-457.3,-768)>surface.waterAt(-457.3,-768)+5)
    assert.ok(surface.bridges.some(({len})=>len>40))
    for(const [x,z] of [[-850.8,-390.85],[-852.9,385.5],[-854.57,396.1],[10.85,-437.1]]) {
      assert.ok(surface.roadHeight(x,z)>surface.waterAt(x,z)+.18,'road deck clears water')
      assert.equal(w.blocked(x,z,.98),false,'one car can pass across the bridge')
    }
    const [px,pz]=[-459,-761]
    assert.equal(surface.onFootbridge(-457.3,-768),true)
    assert.ok(Number.isFinite(surface.walkHeight(px,pz)))
    plaza(w)
    const tram=buildTram(w)
    buildLanduse(w,map)
    for(const [i,[name,,x,z,,,deck]] of places.entries()) {
      if(!deck)assert.equal(w.blocked(x,z),false,name)
      assert.equal(area(x,z,deck),i,name+' area label')
    }
    const {p:[[x0,z0],[x1,z1]]}=map.roads.find(r=>r.k==='footbridge')
    const walker={x:x0,z:z0}
    w.walk(walker,x1-x0,z1-z0,extent)
    assert.ok(Math.hypot(x1-walker.x,z1-walker.z)<.01)
    assert.equal(bridgeHeight(-457.3,-768),5.8)
    assert.equal(bridgeHeight(0,0),0)
    // Walk through the cafe from the eastern entrance to the terrace.
    const dx=8*Math.cos(.454),dz=8*Math.sin(.454)
    const guest={x:-358.2+dx,z:-793.8+dz}
    w.walk(guest,-2*dx,-2*dz,extent)
    assert.ok(Math.hypot(guest.x+358.2+dx,guest.z+793.8+dz)<.01)
    const person={x:0,z:60}
    w.walk(person,0,-155,extent)
    assert.equal(person.z,-95)
    for(const {x} of properties) {
      const shopper={x,z:shopFront-3}
      w.walk(shopper,0,32,extent)
      assert.ok(shopper.z>=shopFront+11 && shopper.z<=shopFront+17,x+' reaches the interior, then stops at the furniture')
      w.walk(shopper,0,-23,extent)
      assert.ok(shopper.z<=shopFront-4)
    }
    // Step from the station square into the market, then return.
    const buyer={x:places[7][2],z:places[7][3]}
    w.walk(buyer,-32,0,extent)
    assert.ok(buyer.x>-70.4 && buyer.x<-67.4)
    w.walk(buyer,25,0,extent)
    assert.ok(buyer.x>-50)
    for(const t of [14,134]) {
      tram(t)
      assert.ok(Math.abs(tram.z-103.5)<.1 && Math.abs(tram.x+19.18)<.1)
    }
    const passenger={x:-26.07,z:12}
    for(let t=0;t<=240;t+=.05) {
      tram(t,passenger)
      assert.equal(w.blocked(passenger.x,passenger.z),false)
    }
  } finally {
    delete globalThis.document
  }
})
