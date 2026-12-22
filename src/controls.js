import {walkDeck} from './collision.js'
import {beginFlight,moveFlight,requestLanding} from './flight.js'
import {stationElevation} from './terrain.js'
import {shopFront} from './shops.js'
import {bindPointer} from './pointer.js'
import {extent} from './city.js'
import {places, navigation, area} from './navigation.js'
import {soundscape} from './sound.js'

const $=s=>document.querySelector(s)
export function controls(w,player,map,setLight,capture,mobility) {
  const keys=new Set(),touch=new Map(),view=$('#view'),stick=$('#stick')
  const {driving,flyGround,clearance,walkHeight,deckHeight}=mobility
  const actions=$('#mode-actions'),status=$('#motion-value'),hint=$('#mode-hint')
  const modeButtons=[...document.querySelectorAll('#modes button')]
  let lastStatus
  const feet=()=>player.mode==='flight'?player.y:player.deck?deckHeight:walkHeight(player.x,player.z)
  const sound=soundscape()
  let timer
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function toast(message) {
    clearTimeout(timer)
    $('#toast').textContent=message
    $('#toast').classList.add('on')
    timer=setTimeout(()=>$('#toast').classList.remove('on'),1900)
  }
  const pointer=bindPointer({view,stick,button:$('#lock'),look,clearKeys:()=>{keys.clear();touch.clear()},
    toast,paused:()=>$('#map').open})
  const resetInput=pointer.reset
  function travel(index) {
    const [name,,x,z,yaw,pitch,deck=false]=places[index]
    resetInput()
    Object.assign(player,{x,z,yaw,pitch,deck,mode:'walk',car:null,landing:null})
    bob=0
    displayMode()
    if(index===0 && innerWidth<innerHeight)player.yaw=-.34
    toast(deck?'展望塔からはマップで地上に戻れます':name)
  }
  const nav=navigation(map,player,travel,resetInput)
  function displayMode() {
    const mode=player.mode
    document.body.dataset.mode=mode
    modeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)))
    actions.querySelector('[data-hold="brake"]').hidden=mode!=='drive'
    for(const button of actions.querySelectorAll('[data-hold="up"],[data-hold="down"]'))button.hidden=mode!=='flight'
    actions.hidden=mode==='walk'
    lastStatus=null
    updateStatus()
  }
  function updateStatus() {
    const mode=player.mode
    const speed=Math.round(Math.abs(player.car?.speed||0)*3.6)
    const altitude=(feet()+stationElevation).toFixed(1)
    const agl=Math.max(0,Math.round(feet()-flyGround(player.x,player.z)))
    const message=mode==='drive'?speed+' km/h  ·  標高 '+altitude+' m':
      mode==='flight'?'地上高 '+agl+' m  ·  標高 '+altitude+' m':'標高 '+altitude+' m'
    const instruction=mode==='drive'?'W S 前進・後退 / A D 操舵 / Space ブレーキ':
      mode==='flight'?(player.landing?'着陸中':'Space 上昇 / X 下降 / 1 着陸'):''
    if(lastStatus===message+'|'+instruction)return
    status.textContent=message
    hint.textContent=instruction
    lastStatus=message+'|'+instruction
  }
  function switchMode(mode) {
    if(mode===player.mode)return
    if(mode==='walk' && player.mode==='flight') {
      if(player.landing)return
      if(!requestLanding(player,w,flyGround,clearance,extent)) {
        toast('道路や広場の上に移動して着陸してください')
        return
      }
      resetInput()
      toast('着陸します')
      return
    }
    if(mode==='drive') {
      if(player.mode==='flight') {
        toast('着陸してから車に乗れます')
        return
      }
      if(!driving.start(player)) {
        toast('車に乗るには広い場所に出てください')
        return
      }
    } else if(mode==='walk' && !driving.stop(player)) {
      toast('もう少し広い場所に停めてください')
      return
    }
    resetInput()
    if(mode==='flight') {
      player.car=null
      beginFlight(player,flyGround,clearance)
      player.pitch=Math.min(player.pitch,-.18)
      toast('飛行モード')
    } else {
      player.mode=mode
      toast(mode==='drive'?'運転モード':'徒歩モード')
    }
    bob=0
    displayMode()
  }
  for(const button of modeButtons)button.onclick=()=>{
    switchMode(button.dataset.mode)
    view.focus({preventScroll:true})
  }
  for(const button of actions.querySelectorAll('[data-hold]')) {
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return
      touch.set(event.pointerId,button.dataset.hold)
      try {button.setPointerCapture(event.pointerId)}catch {}
      event.preventDefault()
    })
    button.addEventListener('lostpointercapture',event=>touch.delete(event.pointerId))
  }
  for(const type of ['pointerup','pointercancel'])addEventListener(type,event=>touch.delete(event.pointerId),true)
  const held=name=>[...touch.values()].includes(name)

  function toggleMap(){
    timeMenu(false)
    nav.toggle()
  }
  function look(dx,dy) {
    player.yaw-=dx
    player.pitch=Math.max(-1.38,Math.min(1.38,player.pitch-dy))
  }
  const clock=$('#clock'),times=$('#times')
  function timeMenu(visible) {
    times.hidden=!visible
    clock.setAttribute('aria-expanded',String(visible))
  }
  clock.onclick=()=>timeMenu(times.hidden)
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#clock,#times'))timeMenu(false)
  })
  const presets=[['sun','昼','12:00'],['sun','午後','16:00'],['dusk','夕暮れ','18:15'],['moon','夜','20:00']]
  presets.forEach(([icon,name,time],i)=>{
    const button=document.createElement('button')
    button.innerHTML='<svg><use href="#'+icon+'"/></svg>'+name+'<span>'+time+'</span>'
    button.setAttribute('aria-pressed',String(i===1))
    button.onclick=()=>{
      for(const child of times.children)child.setAttribute('aria-pressed',String(child===button))
      clock.querySelector('use').setAttribute('href','#'+icon)
      clock.querySelector('span').textContent=time
      timeMenu(false)
      setLight(i)
    }
    times.append(button)
  })
  $('#sound').onclick=async()=>{
    try {
      const on=await sound.toggle()
      $('#sound use').setAttribute('href',on?'#loud':'#mute')
      $('#sound').setAttribute('aria-label',on?'音をオフ':'音をオン')
      toast(on?'環境音をオンにしました':'環境音をオフにしました')
    } catch {toast('このブラウザでは音声を再生できません')}
  }
  $('#shot').onclick=()=>capture()
  if(!document.fullscreenEnabled)$('#full').hidden=true
  $('#full').onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{toast('全画面表示を利用できません')}
  }
  document.onfullscreenchange=()=>{
    $('#full use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand')
    $('#full').setAttribute('aria-label',document.fullscreenElement?'全画面を終了':'全画面')
  }
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    if(e.code==='Space' && (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement))return
    if(e.code==='KeyM'&&!e.repeat){toggleMap();return}
    if(nav.dialog.open)return
    if(e.code==='Escape'){resetInput();timeMenu(false);document.body.classList.remove('clean');return}
    if(e.code==='KeyL'&&!e.repeat){timeMenu(false);pointer.toggle();return}
    const modeKey={Digit1:'walk',Digit2:'drive',Digit3:'flight'}
    if(!e.repeat && modeKey[e.code]){switchMode(modeKey[e.code]);return}
    if(!e.repeat && e.code==='KeyC'){switchMode(player.mode==='drive'?'walk':'drive');return}
    if(!e.repeat && e.code==='KeyF'){switchMode(player.mode==='flight'?'walk':'flight');return}
    if(e.code==='KeyH'&&!e.repeat)document.body.classList.toggle('clean')
    if(e.code==='KeyR'&&!e.repeat)travel(0)
    if(e.code.startsWith('Arrow') || e.code==='Space')e.preventDefault()
    if(/^(Key[WASDQEX]|Space|Shift(Left|Right)|Arrow(Left|Right|Up|Down))$/.test(e.code))keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  nav.dialog.addEventListener('close',resetInput)

  const pressed=key=>Number(keys.has(key))
  let pace=0,bob=0,edge=false
  displayMode()
  function move(dt,elapsed,tramZ,tramX) {
    const p=player
    const horizontal=pressed('ArrowRight')-pressed('ArrowLeft')
    look(p.mode==='drive'?0:horizontal*dt*1.8,(pressed('KeyQ')-pressed('KeyE'))*dt*1.4)
    const x=pointer.axis.x+pressed('KeyD')-pressed('KeyA')+(p.mode==='drive'?horizontal:0)
    const z=pointer.axis.z+pressed('KeyW')+pressed('ArrowUp')-pressed('KeyS')-pressed('ArrowDown')
    const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||(Math.hypot(pointer.axis.x,pointer.axis.z)>.96)
    const step=dt*(running?6.9:2.8)/Math.max(1,Math.hypot(x,z))
    const oldX=p.x,oldZ=p.z,C=Math.cos(p.yaw),S=Math.sin(p.yaw)
    if(p.mode==='drive') {
      driving.step(p,dt,{forward:z,right:x,run:running,brake:pressed('Space')||held('brake')})
    } else if(p.mode==='flight') {
      const vertical=Number(pressed('Space')||held('up'))-Number(pressed('KeyX')||held('down'))
      const state=moveFlight(p,dt,{forward:z,right:x,vertical,run:running},flyGround,clearance,extent)
      if(state==='landed') {
        resetInput()
        displayMode()
        toast('着陸しました')
      } else if(state==='landing-blocked')toast('着陸地点がふさがれました')
    } else if(x||z) {
      const dx=(x*C-z*S)*step,dz=(-x*S-z*C)*step
      if(p.deck)walkDeck(p,dx,dz)
      else w.walk(p,dx,dz,extent)
    }
    const distance=Math.hypot(p.x-oldX,p.z-oldZ)
    const limit=Math.max(Math.abs(p.x),Math.abs(p.z))>=extent-1
    if(limit&&!edge)toast('散策エリアの端です')
    edge=limit
    const walking=p.mode==='walk'
    pace+=walking?distance*(running?5:7.8):0
    bob+=((walking && distance>.0001?Math.sin(pace)*.028:0)-bob)*Math.min(1,dt*18)
    nav.update()
    updateStatus()
    const place=area(p.x,p.z,p.deck)
    const inside=p.deck||place===1||(place===7&&p.x<-52)||(Math.hypot(p.x+358.2,p.z+793.8)<6)||(place>=4&&place<=6&&p.z>shopFront)
    sound.update(p,elapsed,walking?distance:0,walking&&inside,tramZ,tramX)
    return reduced?0:bob
  }
  return {move,toast,paused:()=>nav.dialog.open,active:()=>keys.size||touch.size||player.landing||pointer.active()}
}
