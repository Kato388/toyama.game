import {plazaBlocks} from './city.js'
import {drawing} from './world.js'

export const places=[
  ['富山駅 南口','TOYAMA STATION SOUTH',-10.9,43,-.19,.146],
  ['富山駅 自由通路','STATION CONCOURSE',0,-5,-.18,.018],
  ['富山駅 北口','TOYAMA STATION NORTH',0,-97,Math.PI,.12],
  ['市内電車のりば','TRAM STOP',-24,27,-.68,-.02],
  ['立山珈琲','TATEYAMA COFFEE',-68,79,Math.PI,.045],
  ['まちなか書店','MACHINAKA BOOKS',-42,79,Math.PI,.045],
  ['ホテル水鏡','HOTEL MIZUKAGAMI',15,79,Math.PI,.09],
  ['富山城址公園','TOYAMA CASTLE PARK',265,886,-2.165,.185]
]
export function area(x,z) {
  if(Math.hypot(x-302,z-911)<130)return 7
  if(z>76 && z<105) {
    for(const i of [4,5,6]) if(Math.abs(x-places[i][2])<(i===6?15:12))return i
  }
  if(Math.abs(x+15.5)<10 && z>-58 && z<32)return 3
  if(z>-58 && z<0 && Math.abs(x)<76)return 1
  if(Math.abs(x)<170 && z>=-160 && z<0)return 2
  if(Math.abs(x)<170 && z>=0 && z<120)return 0
  return -1
}

function baseMap(map) {
  const c=drawing(3300,3300)
  c.translate(1650,1650)
  c.scale(1.5,1.5)
  c.fillStyle='#243644'
  c.fillRect(-1100,-1100,2200,2200)
  c.lineJoin=c.lineCap='round'
  function path(p,fill,stroke,width=1) {
    c.beginPath()
    for(const [x,z] of p)c.lineTo(x,z)
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  for(const {p} of map.water)path(p,'#286684')
  for(const {p} of map.buildings)path(p,'#4b6273','#627888',.6)
  for(const p of plazaBlocks)path(p,'#566f7e','#98aeb8',1.3)
  c.fillStyle='#2c574e'
  c.fillRect(238,856,90,72)
  for(const [x,z] of [[-32,10],[-38,52],[10,14],[37,44],[46,-90],[-65,-95]]) {
    c.fillStyle='#33675e'
    c.fillRect(x,z,22,9)
  }
  for(const {p,w} of map.roads)path(p,null,'#82939e',w+1.8)
  for(const {p,w} of map.roads)path(p,null,'#a9b3b9',Math.max(1,w-1))
  path([[-520,-29],[520,-29]],null,'#ccd3d9',4)
  c.setLineDash([5,3])
  path([[-520,-29],[520,-29]],null,'#41536b',2)
  c.setLineDash([])
  path([[0,-121],[0,65]],null,'#bbcad0',6)
  path([[-75,37],[71,37]],null,'#95a4ad',3)
  path([[-15.5,-320],[-15.5,450]],null,'#f7c572',3)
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

export function navigation(map,player,travel) {
  const image=baseMap(map)
  const c=$('#compass').getContext('2d'), dialog=$('#map')
  let last='',zone
  function update() {
    const {x,z,yaw}=player
    const key=[Math.round(x*3),Math.round(z*3),Math.round(yaw*100)].join(',')
    if(key===last)return
    last=key
    const current=area(x,z)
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
    const scale=1.5
    c.drawImage(image,-1650-scale*x,-1650-scale*z)
    c.textBaseline='middle'
    c.textAlign='center'
    for(const [a,b,name] of [[0,-29,'駅'],[-68,90,'珈'],[-42,90,'本'],[15,90,'H'],[302,911,'城']]) {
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
  const pins=[]
  let wide=false
  function drawPlan() {
    const w=chart.clientWidth,h=chart.clientHeight
    if(w<1)return
    board.width=w*2
    board.height=h*2
    const g=board.getContext('2d')
    const m=Math.min((w-75)/(wide?2150:275),(h-100)/(wide?2150:275))
    const cx=w/2,cy=h/2+4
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
      const [, ,x,z]=places[i]
      // At city scale, group the station stops under one zoom control.
      pin.hidden=wide?i>0&&i<7:i===7
      pin.style.left=(cx+(wide&&i===0?0:x)*m)+'px'
      pin.style.top=(cy+(wide&&i===0?0:z)*m)+'px'
      if(i===0) {
        pin.textContent=wide?'＋':'01'
        pin.title=wide?'駅周辺を拡大':places[0][0]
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
    item.onmouseenter=()=>{wide=i===7;drawPlan();pin.classList.add('hot')}
    item.onmouseleave=()=>pin.classList.remove('hot')
    $('#list').append(item)
    pins.push(pin);points.append(pin)
  }
  $('#scale').onclick=()=>{wide=!wide;drawPlan()}
  function toggle() {
    if(dialog.open){dialog.close();return}
    wide=Math.max(Math.abs(player.x),Math.abs(player.z))>145
    dialog.showModal()
    drawPlan()
  }
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  $('#radar').onclick=$('#open-map').onclick=$('#close-map').onclick=toggle
  addEventListener('resize',()=>{if(dialog.open)drawPlan()})
  update()
  return {update,toggle,dialog}
}
