// Dragging and browser Pointer Lock are separate inputs. Pointer Lock can only
// start from an explicit command. Never re-acquire it on focus or map close.
export function bindPointer({view,stick,button,look,clearKeys,toast,paused}) {
  const doc=view.ownerDocument, win=doc.defaultView
  const knob=stick.firstElementChild
  const axis={x:0,z:0}
  let drag=null, joystick=null, pending=null, accepted=false, moved=false
  const locked=()=>doc.pointerLockElement===view
  function release(el,id) {
    if(id===null)return
    try {
      if(el.hasPointerCapture?.(id))el.releasePointerCapture(id)
    } catch { /* The pointer may already have been cancelled by the OS. */ }
  }
  function endDrag() {
    const held=drag
    drag=null
    if(held)release(view,held.id)
  }
  function endStick() {
    const held=joystick
    joystick=null
    axis.x=axis.z=0
    knob.style.transform=''
    release(stick,held)
  }
  function clear() {
    endDrag()
    endStick()
    clearKeys()
  }
  function indicate(on) {
    button.setAttribute('aria-pressed',String(on))
    button.title=on?'マウス固定を解除（Esc）':'マウスを固定して視点移動（L）'
    button.setAttribute('aria-label',button.title)
    button.querySelector('kbd').textContent=on?'Esc':'L'
    button.querySelector('span').textContent=on?'解除':'マウス固定'
  }
  function reset() {
    if(accepted)toast('マウス固定を解除しました')
    accepted=moved=false
    pending=null
    clear()
    if(locked())doc.exitPointerLock?.()
    indicate(false)
  }
  function failed(token) {
    if(!token || token!==pending)return
    reset()
    toast('マウスを固定できません。ドラッグで視点を動かせます')
  }
  function toggle() {
    if(locked()||pending){reset();return}
    if(paused()||doc.hidden)return
    clear()
    const token={}
    pending=token
    try {
      // Legacy browsers return void. The change event is authoritative.
      const request=view.requestPointerLock()
      request?.catch(()=>failed(token))
    } catch {failed(token)}
  }
  doc.addEventListener('pointerlockchange',()=>{
    if(!locked()){
      if(accepted)reset()
      return
    }
    // A browser permission prompt may resolve after Esc, blur, or map open.
    if(!pending||paused()||doc.hidden){reset();return}
    pending=null
    accepted=true
    indicate(true)
    toast('マウス固定中　Esc で解除')
  })
  doc.addEventListener('pointerlockerror',()=>failed(pending))
  doc.addEventListener('mousemove',e=>{
    if(accepted&&locked()&&!paused()&&!doc.hidden) {
      moved=true
      look(e.movementX*.0021,e.movementY*.0021)
    }
  })
  button.hidden=!view.requestPointerLock
  button.onclick=toggle
  indicate(false)
  function capture(el,id) {
    try {el.setPointerCapture(id)}catch { /* window listeners still handle input */ }
  }
  view.addEventListener('pointerdown',e=>{
    if(e.button!==0||paused()||locked())return
    // A browser that never resolves its lock prompt must not disable dragging.
    if(pending)reset()
    if(drag&&e.pointerType!=='mouse')return
    endDrag()
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    capture(view,e.pointerId)
    doc.activeElement?.blur()
  })
  function steer(e) {
    const bounds=stick.getBoundingClientRect(),r=bounds.width/2
    if(!r)return
    const x=(e.clientX-bounds.left-r)/(.76*r),z=(e.clientY-bounds.top-r)/(.76*r)
    const d=Math.max(1,Math.hypot(x,z))
    axis.x=x/d
    axis.z=-z/d
    knob.style.transform='translate('+axis.x*32+'px,'+(-axis.z*32)+'px)'
  }
  stick.addEventListener('pointerdown',e=>{
    if(joystick!==null||e.button!==0||paused()||locked())return
    joystick=e.pointerId
    capture(stick,joystick)
    steer(e)
  })
  function finish(e) {
    if(e.pointerId===drag?.id)endDrag()
    if(e.pointerId===joystick)endStick()
  }
  win.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'&&!(e.buttons&1)){finish(e);return}
    if(paused()||locked())return
    if(e.pointerId===joystick)steer(e)
    if(e.pointerId!==drag?.id)return
    const scale=(e.pointerType==='touch'?2.2:1.75)/win.innerHeight
    look((e.clientX-drag.x)*scale,(e.clientY-drag.y)*scale)
    drag.x=e.clientX
    drag.y=e.clientY
  },true)
  for(const event of ['pointerup','pointercancel','lostpointercapture'])win.addEventListener(event,finish,true)
  win.addEventListener('blur',reset)
  win.addEventListener('pagehide',reset)
  doc.addEventListener('visibilitychange',reset)
  doc.addEventListener('fullscreenchange',reset)
  // Restore full resolution when the mouse stops, even with lock enabled.
  function active() {
    const input=!!drag||joystick!==null||moved
    moved=false
    return input
  }
  return {axis,reset,toggle,active}
}
