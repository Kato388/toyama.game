import * as T from 'three'
import {makeWorld} from './world.js'
import {arrange,paving,materials,cityBuildings} from './city.js'
import {buildLandmarks} from './landmarks.js'
import {buildCivic} from './civic.js'
import {buildKansui,bridgeHeight} from './kansui.js'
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
  const w=makeWorld(scene)
  const data=pack ? pack.map : fetch('./toyama.json').then(r=>r.json())
  const [{sky,...surfaces},map]=await Promise.all([materials(low),Promise.resolve(data).then(arrange)])
  paving(w,map,surfaces)
  const cull=cityBuildings(w,map)
  buildLandmarks(w,map.buildings)
  buildCivic(w,map.buildings)
  buildKansui(w,map)
  buildCastle(w)
  const lightMountains=buildMountains(w)
  buildStation(w)
  buildShops(w)
  const glow=plaza(w)
  const tram=buildTram(w),life=buildLife(w)
  const cullLanduse=buildLanduse(w,map)
  const cullDetails=w.finish()
  if(low)simplify(scene)
  const lights=daylight(renderer,scene,sky,lightMountains,low,glow)
  const [,,x,z,yaw,pitch]=places[0]
  const player={x,z,yaw:innerWidth<innerHeight?-.34:yaw,pitch}
  const ui=controls(w,player,map,lights.set,capture)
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
    const height=player.deck?70:bridgeHeight(player.x,player.z)
    scene.fog.density=player.deck ? .0025 : .0048
    const radius=player.deck?920:470
    cull(player.x,player.z,radius)
    cullDetails(player.x,player.z,radius)
    cullLanduse(player.x,player.z)
    camera.rotation.set(player.pitch,player.yaw,0,'YXZ')
    camera.position.set(player.x,1.67+height+bob,player.z)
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
    tram(elapsed,player)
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
