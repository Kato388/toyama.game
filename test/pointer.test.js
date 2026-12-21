import test from 'node:test'
import assert from 'node:assert/strict'
import {bindPointer} from '../src/pointer.js'

function input() {
  const win=new EventTarget(),doc=new EventTarget()
  win.innerHeight=800
  doc.defaultView=win
  function target(){
    const captures=new Set(),el=new EventTarget()
    Object.assign(el,{
      captures, ownerDocument:doc, firstElementChild:{style:{}},
      setPointerCapture:id=>captures.add(id),
      releasePointerCapture:id=>captures.delete(id),
      hasPointerCapture:id=>captures.has(id),
      setAttribute:(k,v)=>{el[k]=v}, querySelector:()=>({}),
      getBoundingClientRect:()=>({left:0,top:0,width:100})
    })
    return el
  }
  const view=target(),stick=target(),button=target(),moves=[],notices=[]
  const send=(el,type,props={})=>el.dispatchEvent(Object.assign(new Event(type),props))
  const mouse={pointerType:'mouse',pointerId:1,button:0,buttons:1,clientX:21,clientY:54}
  let requests=0
  view.requestPointerLock=()=>{requests++}
  function change(el){doc.pointerLockElement=el;send(doc,'pointerlockchange')}
  doc.exitPointerLock=()=>change(null)
  const pointer=bindPointer({view,stick,button,look:(...d)=>moves.push(d),clearKeys:()=>{},toast:v=>notices.push(v),paused:()=>false})
  return {pointer,view,stick,button,send,mouse,win,doc,moves,notices,requests:()=>requests,change}
}

for(const reason of ['pointerup','pointercancel','lostpointercapture','blur','visibilitychange','fullscreenchange','pagehide','buttons']){
  test('drag ends on '+reason,()=>{
    const {view,win,doc,pointer,mouse,send,moves,requests}=input()
    send(view,'pointerdown',mouse)
    assert.equal(view.hasPointerCapture(1),true)
    send(win,'pointermove',{...mouse,clientX:29})
    if(reason==='buttons')send(win,'pointermove',{...mouse,buttons:0})
    else send(reason.endsWith('change')?doc:win,reason,mouse)
    send(win,'pointermove',{...mouse,clientX:120})
    assert.equal(moves.length,1)
    assert.equal(view.captures.size,0)
    assert.equal(pointer.active(),false)
    assert.equal(requests(),0)
  })
}

test('a second finger cannot release the joystick or the view drag',()=>{
  const {win,pointer,view,stick,mouse,send,moves}=input()
  const touch={...mouse,pointerType:'touch',clientY:10}
  send(stick,'pointerdown',touch)
  send(view,'pointerdown',{...touch,pointerId:2})
  send(win,'pointerup',{pointerId:3})
  send(win,'pointermove',{...touch,pointerId:2,clientX:99})
  assert.equal(moves.length,1)
  send(win,'pointercancel',{pointerId:2})
  assert.ok(pointer.axis.z>.7)
  pointer.reset()
  assert.deepEqual(pointer.axis,{x:0,z:0})
  assert.equal(stick.captures.size,0)
})

test('explicit lock uses relative mouse motion only, then releases on map/blur',()=>{
  const {win,doc,pointer,view,button,send,moves,change,requests}=input()
  pointer.toggle()
  change(view)
  send(doc,'mousemove',{movementX:15,movementY:5})
  assert.equal(button['aria-pressed'],'true')
  assert.equal(pointer.active(),true)
  assert.equal(pointer.active(),false)
  assert.equal(moves.length,1)
  send(win,'blur')
  send(win,'focus')
  send(doc,'mousemove',{movementX:15,movementY:5})
  assert.equal(moves.length,1)
  assert.equal(doc.pointerLockElement,null)
  assert.equal(requests(),1)
  pointer.toggle()
  change(view)
  pointer.reset()
  assert.equal(doc.pointerLockElement,null)
  assert.equal(button['aria-pressed'],'false')
})

test('late grants are discarded after cancellation, browser rejection restores drag',async()=>{
  const {win,doc,pointer,view,mouse,send,moves,change,notices}=input()
  pointer.toggle()
  pointer.reset()
  change(view)
  assert.equal(doc.pointerLockElement,null)
  view.requestPointerLock=()=>Promise.reject(new Error('Disabled in iframe'))
  pointer.toggle()
  await Promise.resolve()
  send(doc,'pointerlockerror')
  assert.equal(notices.length,1)
  send(view,'pointerdown',mouse)
  send(win,'pointermove',{...mouse,clientX:93})
  assert.equal(moves.length,1)
})

test('a stalled lock request cannot prevent drag or re-lock later',()=>{
  const {win,pointer,view,mouse,send,moves,change,doc}=input()
  pointer.toggle()
  send(view,'pointerdown',mouse)
  send(win,'pointermove',{...mouse,clientX:42})
  assert.equal(moves.length,1)
  change(view)
  assert.equal(doc.pointerLockElement,null)
  assert.equal(pointer.active(),false)
})
