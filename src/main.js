import * as T from 'three'
import {makeWorld} from './world.js'
import {arrange,paving,materials,cityBuildings,extent} from './city.js'
import {buildLandmarks} from './landmarks.js'
import {buildCivic} from './civic.js'
import {buildKansui} from './kansui.js'
import {buildLanduse} from './landuse.js'
import {buildShops} from './shops.js'
import {buildStation} from './station.js'
import {buildTram} from './tram.js'
import {buildLife} from './life.js'
import {plaza} from './plaza.js'
import {buildCastle} from './castle.js'
import {buildMountains} from './mountains.js'
import {controls} from './controls.js'
import {places} from './navigation.js'
import {daylight,simplify} from './lighting.js'
import {makeSurface} from './surface.js'
import {buildDriving} from './driving.js'
import {makeFlightFloor} from './flight.js'

async function run(){
  const view=document.querySelector('#view')
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.115,2000)
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const cpu=info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const low=cpu || navigator.deviceMemory<=3
  if(cpu) document.body.classList.add('software')
  // The portable HTML embeds the same WebGL textures and geographic data.
  const embedded=document.getElementById('assets')
  const pack=embedded && JSON.parse(embedded.textContent)
  if(pack) {
    T.DefaultLoadingManager.setURLModifier(url=>pack.textures[url.split('/').pop()] || url)
    embedded.remove()
  }
  const data=pack ? pack.map : fetch('./toyama.json').then(r=>r.json())
  const [{sky,...surfaces},map]=await Promise.all([materials(low),Promise.resolve(data).then(arrange)])
  const surface=makeSurface(map)
  const w=makeWorld(scene,surface.ground)
  const flyGround=(x,z)=>Math.max(surface.walkHeight(x,z),surface.waterAt(x,z)??-Infinity)
  const clearance=makeFlightFloor(map,flyGround)
  const deckHeight=(surface.buildingBases.get('富山市役所')??surface.ground(313,517))+70
  const driving=buildDriving({
    add:w.add,flightFloor:clearance,
    blocked:(x,z,r)=>surface.onFootbridge(x,z,r) || w.blocked(x,z,r)
  },surface.roadHeight,extent)
  paving(w,map,surfaces,surface)
  const cull=cityBuildings(w,map)
  buildLandmarks(w,map.buildings,surface.buildingBases)
  buildCivic(w,map.buildings,surface.buildingBases)
  buildKansui(w,surface)
  buildCastle(w.onBase(surface.castleBase))
  const lightMountains=buildMountains(w)
  buildStation(w.onBase(surface.stationBase))
  buildShops(w,surface.shops)
  const glow=plaza(w)
  const tram=buildTram(w),life=buildLife(w,surface)
  const cullLanduse=buildLanduse(w,map)
  const cullDetails=w.finish()
  if(low)simplify(scene)
  const lights=daylight(renderer,scene,sky,lightMountains,low,glow,surface.ground)
  const [,,x,z,yaw,pitch]=places[0]
  const player={x,z,yaw:innerWidth<innerHeight?-.34:yaw,pitch,mode:'walk'}
  const ui=controls(w,player,map,lights.set,capture,{
    driving,flyGround,clearance,walkHeight:surface.walkHeight,deckHeight
  })
  let resolution=1,elapsed=0,prior=0,activeUntil=0
  function resize(){
    const maxPixels=cpu?1040000:2850000
    const ratio=Math.min(Math.sqrt(maxPixels/(innerWidth*innerHeight)),devicePixelRatio,1.75)
    renderer.setPixelRatio(ratio*resolution)
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=camera.aspect>=1.35?55:Math.min(80,55+(1.35-camera.aspect)*33)
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  function render(bob=0) {
    const flight=player.mode==='flight'
    const ground=surface.walkHeight(player.x,player.z)
    const height=flight?player.y:player.deck?deckHeight:ground
    const overhead=player.deck?70:flight?Math.max(0,height-ground):0
    const far=Math.min(1,overhead/100)
    scene.fog.density=.0048-.00302*far
    const radius=470+680*far
    cull(player.x,player.z,radius)
    cullDetails(player.x,player.z,radius)
    cullLanduse(player.x,player.z)
    driving.update(player)
    if(player.mode==='drive')driving.camera(player,camera)
    else {
      camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
      camera.position.set(player.x,1.67+height+bob,player.z)
    }
    lights.update(camera)
    renderer.render(scene,camera)
  }
  function capture() {
    render()
    view.toBlob(blob=>{
      if(!blob)return
      const link=document.createElement('a')
      link.download='Toyama-'+Date.now()+'.png'
      link.href=URL.createObjectURL(blob)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),10000)
    })
  }
  function tick(now) {
    requestAnimationFrame(tick)
    if(document.hidden || ui.paused()){prior=now;return}
    const interval=now-prior
    if(ui.active())activeUntil=now+400
    const active=now<activeUntil
    if(interval < (active?8:cpu?190:31))return
    const dt=prior ? Math.min(interval*.001,.22) : 0
    elapsed+=dt
    prior=now
    const ratio=cpu && active ? .56 : 1
    if(ratio!==resolution) {resolution=ratio;resize()}
    tram(elapsed,player.mode==='walk'&&!player.deck?player:null)
    const bob=ui.move(dt,elapsed,tram.z,tram.x)
    life(elapsed,Math.abs(player.x)<390 && Math.abs(player.z)<350)
    render(bob)
  }
  tram(0,player)
  render()
  requestAnimationFrame(()=>{
    document.body.dataset.ready='true'
    setTimeout(()=>document.getElementById('load')?.remove(),550)
    requestAnimationFrame(tick)
  })
}
run().catch(error=>{
  console.error(error)
  document.querySelector('#load p').textContent='読み込みに失敗しました。WebGL 2 対応のブラウザで再読み込みしてください。'
})
