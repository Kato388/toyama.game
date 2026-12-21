import * as T from 'three'
import {makeFoliage} from './foliage.js'
import {canvasMap,drawing} from './world.js'

function bannerTexture(teal) {
  const c=drawing(288,768)
  const g=c.createLinearGradient(0,0,230,740)
  g.addColorStop(0,teal?'#014966':'#ac3228')
  g.addColorStop(.72,teal?'#00a69e':'#fa782c')
  g.addColorStop(1,'#173c56')
  c.fillStyle=g;c.fillRect(0,0,288,768)
  c.fillStyle='#ffedbd'
  c.beginPath();c.arc(182,526,66,0,Math.PI*2);c.fill()
  for(let i=0;i<5;i++) {
    c.fillStyle=['#f4ece1','#a5ccc9','#4abba7','#266889','#123c5c'][i]
    c.beginPath()
    c.moveTo(0,573+i*30)
    for(let x=0;x<=306;x+=18)c.lineTo(x,565+i*33+34*Math.sin((x+72*i)/39)+13*Math.cos(x*.2+i))
    c.lineTo(288,768);c.lineTo(0,768);c.fill()
  }
  c.fillStyle='white';c.textAlign='center'
  c.font='900 106px serif'
  c.fillText('富',144,224);c.fillText('山',144,354)
  c.font='700 31px sans-serif';c.fillText('T O Y A M A',144,435)
  c.fillRect(125,76,38,5)
  return new T.MeshBasicMaterial({map:canvasMap(c),side:T.DoubleSide})
}

export function plaza(w) {
  const b=w.box,plants=makeFoliage(w)
  const dark=0x323e44,metal=0x747c7c,white=0xe9e7dc,gold=0xe8ae35
  const bulb=new T.MeshBasicMaterial({color:0xfff3c7})
  const pool=drawing(128,128)
  const light=pool.createRadialGradient(64,64,0,64,64,64)
  light.addColorStop(0,'#ffdda4')
  light.addColorStop(.45,'#ecac5b77')
  light.addColorStop(1,'#ef984400')
  pool.fillStyle=light
  pool.fillRect(0,0,128,128)
  const glow=new T.MeshBasicMaterial({map:canvasMap(pool),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,fog:false,opacity:0})
  const banners=[bannerTexture(true),bannerTexture(false)]
  const cyl=new T.CylinderGeometry(.5,.5,1,12),plane=new T.PlaneGeometry()
  function post(x,z,h,d,c) {w.instance(cyl,c,x,h*.5,z,d,h,d)}
  function lamp(x,z,flag=1) {
    w.instance(plane,glow,x,.045,z,14,12,1,0,false,-Math.PI/2)
    post(x,z,6.15,.113,dark)
    post(x,z,.71,.186,metal)
    w.solid(x,z,.21,.21)
    w.shade(x,z,.83,.83,.5)
    for(const dir of [-1,1]) {
      b(x+dir*.45,6.14,z,1.02,.091,.09,dark)
      b(x+dir*.89,6.14,z,.7,.14,.37,dark)
      b(x+dir*.89,6.062,z,.62,.026,.31,bulb)
    }
    if(flag) {
      for(const y of [3.05,5.53])b(x+flag*.55,y,z,1.14,.041,.042,metal)
      w.instance(plane,banners[flag>0?0:1],x+flag*.555,4.29,z,.91,2.46,1,0,true)
    }
  }
  function bench(x,z) {
    w.solid(x,z,2.46,.64);w.shade(x,z,2.75,.99)
    for(const d of [-.96,.96]) {
      b(x+d,.23,z,.081,.45,.58,dark)
      b(x+d,.55,z-.27,.074,.83,.077,dark)
      b(x+d,.625,z,.068,.055,.58,dark)
    }
    for(let i=-2;i<=2;i++)b(x,.456,z+i*.108,2.44,.068,.099,0x9e6947)
    for(let i=0;i<3;i++)b(x,.67+i*.116,z-.29,2.44,.101,.057,0xb37853)
  }
  // Raised guide bars lead through the station to both pedestrian crossings.
  function path(x,z,length,across=false) {
    const strip=(offset,width,y,color)=>b(x+(across?0:offset),y,z+(across?offset:0),across?length:width,.007,across?width:length,color,0,false)
    strip(0,.36,.015,gold)
    for(const d of [-.12,-.04,.04,.12])strip(d,.032,.021,0xffce55)
    for(let t=-length/2;t<length/2;t+=.36)b(x+(across?t:0),.025,z+(across?0:t),across?.012:.36,.003,across?.36:.012,0x946b3a,0,false)
  }
  path(0,33.4,66.8);path(0,-87,58);path(-5.54,30.6,10.72,true)
  path(-53.84,30.6,68,true);path(-42,48.8,36,true)
  for(const x of [-42,0]) {
    for(let i=0;i<11;i++)b(x,.0185,67.45+.91*i,4.3,.005,.46,white,0,false)
    for(const z of [66.55,77.58])b(x,.026,z,3.96,.019,.42,gold,0,false)
    for(const s of [-1,1]){
      const a=x+s*2.85,z=s>0?66:78
      post(a,z,4.47,.125,metal)
      w.solid(a,z,.17,.17)
      b(a,3.38,z,.4,.79,.23,dark)
      for(const dz of [-1,1]) {
        b(a,3.58,z+dz*.121,.28,.28,.03,0x673128)
        b(a,3.18,z+dz*.121,.28,.28,.03,new T.MeshBasicMaterial({color:0x4af1ae}))
      }
    }
  }
  for(let x=-87;x<=88;x+=6) if(Math.abs(x)>4 && Math.abs(x+42)>4 && Math.abs(x+15)>6)b(x,.018,72,2.6,.007,.128,white,0,false)
  for(const x of [-72,-54,-31,-6,8,25,45,65,81]) {
    lamp(x,63,x%2?1:-1)
    for(const z of [65,78]) {
      if(z===78&&x===-6)continue
      post(x,z,.92,.136,metal)
      b(x,.81,z,.14,.049,.14,0xf1ce6d)
      w.solid(x,z,.15,.15)
    }
  }
  for(const [x,z,h,width] of [
    [13,19,8.4,9],[24,18,6.6,8],[9,33,7.5,8],[22,46,8,10],[38,13,8,11],
    [-28,17,7.4,7],[-27,34,7.2,6],[-45,19,6,8],[-58,24,8.4,7],
    [-62,46,7.6,9],[-33,54,9.3,8],[6,57,7,6],[-31,-76,8,7],[14,-75,8,8],[36,-85,9,9]
  ]) {
    plants.bed(x,z,width,2.6)
    plants.tree(x,z,h)
    bench(x+1.03,z+1.86)
    if(width>=8)bench(x-1.7,z+1.86)
  }
  for(const [x,z,dir] of [[6,17,1],[-23,28,-1],[-38,19,1],[-7,52,-1],[31,18,1],[48,15,-1],[-8,-72,1],[7,-72,-1],[-27,-85,-1]])lamp(x,z,dir)
  for(const z of [-94,-79,-69]) {
    for(const x of [-66,-46,55,73])plants.tree(x,z,6+Math.cos(z))
  }
  for(const x of [-74,-54,19,34,54,77])plants.tree(x,59,6.6)
  for(const z of [10,23,45,57])for(const x of [-76,54,77])plants.tree(x,z,6.3+Math.cos(x*z)*1.6)
  for(const z of [123,148,175,208,246,275]) {
    lamp(-5,z,0)
    if(!w.blocked(-26,z,1.1)) plants.tree(-26,z,7.4)
  }
  // Bus shelters on the east side of the plaza, framed in dark steel.
  const glass=new T.MeshStandardMaterial({color:0x6596a8,transparent:true,opacity:.29,roughness:.14})
  for(const [i,x] of [35,49,63].entries()) {
    b(x,3.35,32,14,.17,4.6,white)
    b(x,3.25,32,13.95,.067,4.6,dark)
    for(const a of [x-5.3,x,x+5.3]) {
      b(a,1.63,31,.17,3.26,.17,dark)
      w.solid(a,31,.19,.18)
    }
    b(x,1.52,31,10.55,2.9,.04,glass)
    w.solid(x,31,10.6,.09)
    b(x,1.24,31,10.62,.09,.051,white)
    bench(x-2.3,31.91);bench(x+2.3,31.91)
    w.label((i+1)+'    バスのりば    BUS STOP',x,2.8,32.62,5,.69,{bg:'#193a52'})
  }
  for(const side of [-1,1]) {
    for(let j=0;j<22;j++) {
      const x=side*(84+16*j)
      b(x,7.36,-29,16,2.16,14,0xb2b0a5)
      b(x,8.6,-29,16,.5,14.23,0x8f9394)
      b(x,3.4,-29,2.1,6.8,9.9,0xb0afa9)
      w.solid(x,-29,2.1,9.9)
    }
  }
  plants.bed(-3.7,34.5,5.3,2.3)
  plants.tree(-3,34.5,8.35)
  plants.tree(-23.5,46,10.2)
  plants.tree(-24.5,41.5,8.4)
  bench(-4.17,36.03)
  for(const [x,z,width,depth] of [[-68,81,24,9],[-42,81,22,8],[15,81,22,10],[0,1,27,17],[0,-59,27,17],[-17.5,27,6,7]]) {
    w.instance(plane,glow,x,.045,z,width,depth,1,0,false,-Math.PI/2)
  }
  plants.finish()
  return glow
}
