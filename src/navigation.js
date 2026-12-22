import {plazaBlocks} from './city.js'
import {drawing} from './world.js'

import {paintLanduse} from './landuse.js'
import {properties,shopFront} from './shops.js'
import {groundHeight,stationElevation} from './terrain.js'
import transit from './transit.json' with {type:'json'}

export const places=[
  ['富山駅 南口','TOYAMA STATION SOUTH',-24,46,-.29,.127],
  ['富山駅 自由通路','STATION CONCOURSE',0,-5,-.18,.018],
  ['富山駅 北口','TOYAMA STATION NORTH',0,-97,Math.PI,.12],
  ['市内電車のりば','TRAM STOP',-36,27,-.68,-.02],
  ...properties.map(({name,sub,x},i)=>[name,sub,x,shopFront-3,Math.PI,i===2?.09:.045]),
  ['マルート','MAROOT',-43.6,49.2,Math.PI/2,.1],
  ['マリエとやま・エスタ','MARIER & ESTA',35,42,-1.55,.36],
  ['駅前バスターミナル','BUS TERMINAL',-2,28,-2.30,.04],
  ['富山城址公園','TOYAMA CASTLE PARK',265,886,-2.165,.185],
  ['富岩運河環水公園','FUGAN CANAL KANSUI PARK',-378.5,-783.5,1.74,.089],
  ['天門橋','TENMON BRIDGE',-457.3,-768,-2.01,.015],
  ['富山市役所','TOYAMA CITY HALL',333,612,.19,.37],
  ['市役所 展望塔','OBSERVATION TOWER',317.6,516,-1.34,-.07,true],
  ['オーバード・ホール','AUBADE HALL',-84,-133,.1,.38],
  ['タワー111','TOWER 111',169,-238,.1,.59]
]
const cityStart=10
export function area(x,z,deck=false) {
  if(deck)return 14
  if(Math.hypot(x-302,z-911)<130)return 10
  if(Math.hypot(x+457.3,z+768)<40)return 12
  if(Math.hypot(x+440,z+760)<200)return 11
  if(Math.hypot(x-313,z-517)<110)return 13
  if(Math.hypot(x+84,z+155)<50)return 15
  if(Math.hypot(x-169,z+268)<58)return 16
  if(z>shopFront-6 && z<shopFront+22) {
    for(const [i,p] of properties.entries())if(Math.abs(x-p.x)<p.width/2)return i+4
  }
  if(Math.abs(x+28)<10 && z>-58 && z<32)return 3
  if(z>-58 && z<0 && Math.abs(x)<76)return 1
  if(Math.abs(x)<170 && z>=-160 && z<0)return 2
  if(z>4 && z<88) {
    if(x>80&&x<175 || Math.hypot(x-35,z-42)<4)return 8
    if(x<-43&&x>-172)return 7
    if(x>1 && x<80 && z>16 || Math.hypot(x+2,z-28)<4)return 9
  }
  if(Math.abs(x)<170 && z>=0 && z<120)return 0
  return -1
}

function baseMap(map) {
  const c=drawing(3300,3300)
  c.translate(1650,1650)
  c.scale(1.5,1.5)
  c.fillStyle='#243644'
  c.fillRect(-1100,-1100,2200,2200)
  // Readable elevation shading under the existing map, roads and landmarks.
  for(let z=-1100;z<1100;z+=20)for(let x=-1100;x<1100;x+=20) {
    const height=groundHeight(x+10,z+10)+stationElevation
    const slope=groundHeight(x+20,z+20)-groundHeight(x,z)
    const shade=Math.max(22,Math.min(53,Math.round(27+height*1.25-slope*3.5)))
    c.fillStyle='rgb('+shade+','+(shade+16)+','+(shade+29)+')'
    c.fillRect(x,z,20,20)
  }
  c.lineJoin=c.lineCap='round'
  function path(p,fill,stroke,width=1) {
    c.beginPath()
    for(const [x,z] of p)c.lineTo(x,z)
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  paintLanduse(c)
  for(const {p} of map.water)path(p,'#286684')
  for(const {p} of map.buildings)path(p,'#4b6273','#627888',.6)
  for(const p of plazaBlocks)path(p,'#566f7e','#98aeb8',1.3)
  for(const {p,w} of map.roads)path(p,null,'#82939e',w+1.8)
  for(const {p,w} of map.roads)path(p,null,'#a9b3b9',Math.max(1,w-1))
  path([[-520,-29],[520,-29]],null,'#ccd3d9',4)
  c.setLineDash([5,3])
  path([[-520,-29],[520,-29]],null,'#41536b',2)
  c.setLineDash([])
  path([[0,-121],[0,65]],null,'#bbcad0',6)
  for(const {p} of transit.tracks)path(p,null,'#f7c572',3)
  for(const {x,z,kind} of transit.stops) {
    disc(c,x,z,kind==='bus'?2.9:4.5,'#142d40')
    disc(c,x,z,kind==='bus'?1.9:3,kind==='bus'?'#91d7ff':'#ffcd67')
  }
  return c.canvas
}
const $=s=>document.querySelector(s)
const north=-26.85*Math.PI/180
function disc(c,x,y,r,color) {
  c.fillStyle=color
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}
function pointer(c,x,y,bearing,scale) {
  c.save()
  c.translate(x,y)
  c.rotate(bearing)
  c.scale(scale,scale)
  const g=c.createRadialGradient(0,0,0,0,0,90)
  g.addColorStop(0,'#71ffdcaa')
  g.addColorStop(1,'#71ffdc00')
  c.fillStyle=g
  c.beginPath()
  c.moveTo(0,0)
  c.arc(0,0,90,-2.13,-1.01)
  c.fill()
  c.beginPath()
  c.moveTo(0,-24)
  c.lineTo(18,18)
  c.lineTo(0,11)
  c.lineTo(-18,18)
  c.closePath()
  c.fillStyle='#67ffdc'
  c.lineWidth=4
  c.lineJoin='round'
  c.strokeStyle='#0c2630'
  c.stroke()
  c.fill()
  c.restore()
}

export function navigation(map,player,travel,resetInput) {
  const image=baseMap(map)
  const c=$('#compass').getContext('2d'), dialog=$('#map')
  let last='',zone
  function update() {
    const {x,z,yaw}=player
    const key=[Math.round(x*3),Math.round(z*3),Math.round(yaw*100),player.mode,player.deck].join(',')
    if(key===last)return
    last=key
    const current=area(x,z,player.deck)
    if(zone!==current) {
      zone=current
      const [ja,en]=places[zone] || ['富山市街','TOYAMA CITY']
      $('#area').textContent=ja
      $('#roman').textContent=en
    }
    c.save()
    c.fillStyle='#233745'
    c.fillRect(0,0,408,408)
    c.translate(204,204)
    c.rotate(yaw)
    const scale=player.mode==='flight'?.52:player.mode==='drive'?.98:1.5
    const size=2200*scale
    c.drawImage(image,-size/2-scale*x,-size/2-scale*z,size,size)
    c.textBaseline='middle'
    c.textAlign='center'
    for(const [a,b,name] of [[0,-29,'駅'],...properties.map(({x},i)=>[x,134,['珈','本','H'][i]]),[302,911,'城'],[313,517,'展'],[-457,-768,'橋'],[169,-265,'塔']]) {
      c.save()
      c.translate((a-x)*scale,(b-z)*scale)
      c.rotate(-yaw)
      disc(c,0,0,18,'#102335')
      disc(c,0,0,15,name==='駅'?'#75baff':'#ebf2f5')
      c.fillStyle='#162936'
      c.font='bold 20px sans-serif'
      c.fillText(name,0,1)
      c.restore()
    }
    c.rotate(north)
    for(let i=0;i<36;i++){
      c.fillStyle=i%9?'#fff6':'#fffe'
      c.fillRect(-1,-201,2,i%9?7:14)
      c.rotate(Math.PI/18)
    }
    c.translate(0,-171)
    c.rotate(-yaw-north)
    disc(c,0,0,20,'#0e2233ed')
    c.font='700 25px Outfit,sans-serif'
    c.fillStyle='white'
    c.fillText('N',0,0)
    c.restore()
    pointer(c,204,204,0,1.1)
  }
  const chart=$('#chart'),board=$('#plan'),points=$('#points')
  const pins=[],rows=[]
  const tabs=[...document.querySelectorAll('#zones button')]
  const markers=[[0,34],[0,-23],[0,-97],[-36,15],[-63,123],[-33,123],[16,123],[-88,51],[101,42],[36,56],
    [302,911],[-310,-866],[-495,-720],[330,656],[313,470],[-126,-168],[169,-248]]
  let wide=false
  function drawPlan() {
    rows.forEach((item,i)=>item.hidden=wide!==(i>=cityStart))
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(wide===!!i)))
    const w=chart.clientWidth,h=chart.clientHeight
    if(w<1)return
    board.width=w*2
    board.height=h*2
    const g=board.getContext('2d')
    const m=Math.min((w-75)/(wide?2150:275),(h-122)/(wide?2150:285))
    const cx=w/2,cy=h/2-8
    g.scale(2,2)
    g.drawImage(image,cx-1100*m,cy-1100*m,2200*m,2200*m)
    g.save()
    g.translate(35,44)
    g.rotate(north)
    g.font='bold 13px Outfit'
    g.fillStyle='#fff'
    g.fillText('N',-5,-10)
    g.beginPath();g.moveTo(0,-5);g.lineTo(6,12);g.lineTo(0,8);g.lineTo(-6,12);g.fill()
    g.restore()
    pointer(g,cx+player.x*m,cy+player.z*m,-player.yaw,.64)
    pins.forEach((pin,i)=>{
      const [x,z]=markers[i]
      // At city scale, group the station stops under one zoom control.
      pin.hidden=wide?i>0&&i<cityStart:i>=cityStart
      pin.style.left=(cx+(wide&&i===0?0:x)*m)+'px'
      pin.style.top=(cy+(wide&&i===0?0:z)*m)+'px'
      if(i===0) {
        pin.textContent=wide?'＋':'01'
        pin.title=wide?'駅周辺を拡大':places[0][0]
        pin.setAttribute('aria-label',pin.title)
      }
    })
    $('#scale').textContent=wide?'駅周辺を拡大':'市街全体を表示'
  }
  function select(i) {
    dialog.close()
    travel(i)
  }
  for(const [i,[name]] of places.entries()) {
    const item=document.createElement('button'),pin=document.createElement('button')
    pin.textContent=String(i+1).padStart(2,'0')
    pin.title=name
    pin.setAttribute('aria-label',name)
    item.innerHTML='<span>'+pin.textContent+'</span>'+name+'<svg><use href="#arrow"/></svg>'
    item.onclick=()=>select(i)
    pin.onclick=()=>{if(i===0&&wide){wide=false;drawPlan()}else select(i)}
    item.onmouseenter=()=>pin.classList.add('hot')
    item.onmouseleave=()=>pin.classList.remove('hot')
    $('#list').append(item)
    rows.push(item);pins.push(pin);points.append(pin)
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>{wide=!!i;drawPlan()})
  $('#scale').onclick=()=>{wide=!wide;drawPlan()}
  function toggle() {
    resetInput()
    if(dialog.open){dialog.close();return}
    wide=zone>=cityStart || (zone<0 && Math.max(Math.abs(player.x),Math.abs(player.z))>145)
    drawPlan()
    dialog.showModal()
    dialog.querySelector('.places').scrollTop=0
    drawPlan()
  }
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  $('#radar').onclick=$('#open-map').onclick=$('#close-map').onclick=toggle
  addEventListener('resize',()=>{if(dialog.open)drawPlan()})
  update()
  return {update,toggle,dialog}
}
