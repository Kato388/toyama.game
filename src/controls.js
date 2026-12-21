import {extent} from './city.js'
import {places, navigation, area} from './navigation.js'
import {soundscape} from './sound.js'

const $=s=>document.querySelector(s)
export function controls(w,player,map,setLight,capture) {
  const keys=new Set(), view=$('#view'), stick=$('#stick'), knob=stick.firstElementChild
  const sound=soundscape()
  let joystick=null, drag=null, strafe=0, forward=0, timer
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function toast(message) {
    clearTimeout(timer)
    $('#toast').textContent=message
    $('#toast').classList.add('on')
    timer=setTimeout(()=>$('#toast').classList.remove('on'),1900)
  }
  function resetInput() {
    keys.clear()
    forward=strafe=0
    joystick=drag=null
    knob.style.transform=''
  }
  function travel(index) {
    const [name,,x,z,yaw,pitch]=places[index]
    resetInput()
    Object.assign(player,{x,z,yaw,pitch})
    if(index===0 && innerWidth<innerHeight)player.yaw=-.06
    toast(name)
  }
  const nav=navigation(map,player,travel)
  function toggleMap(){
    resetInput()
    nav.toggle()
  }
  function look(dx,dy) {
    player.yaw-=dx
    player.pitch=Math.max(-1.38,Math.min(1.38,player.pitch-dy))
  }
  view.onpointerdown=e=>{
    if(e.button!==0 || drag)return
    view.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    document.activeElement?.blur()
  }
  view.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return
    const sensitivity=(e.pointerType==='touch'?2.2:1.75)/innerHeight
    look((e.clientX-drag.x)*sensitivity,(e.clientY-drag.y)*sensitivity)
    drag.x=e.clientX
    drag.y=e.clientY
  }
  view.onlostpointercapture=()=>{drag=null}
  stick.onpointerdown=e=>{
    if(joystick!==null)return
    joystick=e.pointerId
    stick.setPointerCapture(joystick)
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(e.pointerId!==joystick)return
    const bounds=stick.getBoundingClientRect(),r=bounds.width/2
    const x=(e.clientX-bounds.left-r)/(.76*r),z=(e.clientY-bounds.top-r)/(.76*r)
    const d=Math.max(1,Math.hypot(x,z))
    strafe=x/d
    forward=-z/d
    knob.style.transform='translate('+strafe*32+'px,'+(-forward*32)+'px)'
  }
  stick.onlostpointercapture=()=>{
    joystick=null
    strafe=forward=0
    knob.style.transform=''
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
    if(e.code==='KeyM'&&!e.repeat){toggleMap();return}
    if(nav.dialog.open)return
    if(e.code==='Escape'){timeMenu(false);document.body.classList.remove('clean')}
    if(e.code==='KeyH'&&!e.repeat)document.body.classList.toggle('clean')
    if(e.code==='KeyR'&&!e.repeat)travel(0)
    if(e.code.startsWith('Arrow'))e.preventDefault()
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',resetInput)
  document.addEventListener('visibilitychange',resetInput)
  nav.dialog.addEventListener('close',resetInput)

  const pressed=key=>Number(keys.has(key))
  let pace=0,bob=0,edge=false
  function move(dt,elapsed,tramZ) {
    const p=player
    look((pressed('ArrowRight')-pressed('ArrowLeft'))*dt*1.8,(pressed('KeyQ')-pressed('KeyE'))*dt*1.4)
    let x=strafe+pressed('KeyD')-pressed('KeyA')
    let z=forward+pressed('KeyW')+pressed('ArrowUp')-pressed('KeyS')-pressed('ArrowDown')
    const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||(joystick!==null&&Math.hypot(x,z)>.96)
    const step=dt*(running?6.9:2.8)/Math.max(1,Math.hypot(x,z))
    const oldX=p.x,oldZ=p.z,C=Math.cos(p.yaw),S=Math.sin(p.yaw)
    if(x||z)w.walk(p,(x*C-z*S)*step,(-x*S-z*C)*step,extent)
    const distance=Math.hypot(p.x-oldX,p.z-oldZ)
    const limit=Math.max(Math.abs(p.x),Math.abs(p.z))>=extent-1
    if(limit&&!edge)toast('散策エリアの端です')
    edge=limit
    pace+=distance*(running?5:7.8)
    bob+=((distance>.0001?Math.sin(pace)*.028:0)-bob)*Math.min(1,dt*18)
    nav.update()
    const place=area(p.x,p.z)
    const inside=place===1||(place>=4&&place<=6&&p.z>82)
    sound.update(p,elapsed,distance,inside,tramZ)
    return reduced?0:bob
  }
  return {move,toast,paused:()=>nav.dialog.open,active:()=>keys.size||drag||joystick!==null}
}
