import * as T from 'three'
import {busStops} from './bus.js'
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
  path(0,45.2,90.4);path(0,-87,58)
  path(-11.26,30.6,22.15,true);path(-42.62,30.6,18.4,true)
  path(-42,60.6,60)
  const walkLight=new T.MeshBasicMaterial({color:0x4af1ae})
  for(const [x,start,end] of [[-42,90.75,113.35],[0,90.5,117.35]]) {
    const steps=Math.round((end-start)/.94)
    for(let i=1;i<steps;i++)b(x,.036,start+(end-start)*i/steps,4.3,.006,.46,white,0,false)
    for(const z of [start,end])b(x,.026,z,3.96,.019,.42,gold,0,false)
    for(const s of [-1,1]) {
      const a=x+s*2.85,z=s>0?start-.3:end+.3
      post(a,z,4.47,.125,metal)
      w.solid(a,z,.17,.17)
      b(a,3.38,z,.4,.79,.23,dark)
      for(const dz of [-1,1]) {
        b(a,3.58,z+dz*.121,.28,.28,.03,0x673128)
        b(a,3.18,z+dz*.121,.28,.28,.03,walkLight)
      }
    }
  }
  for(const x of [-76,-56,-33,-8,9,26,44,82]) {
    lamp(x,88,x%2?1:-1)
    for(const z of [90,117.5]) {
      post(x,z,.92,.136,metal)
      b(x,.81,z,.14,.049,.14,0xf1ce6d)
      w.solid(x,z,.15,.15)
    }
  }
  for(const [x,z,h,width] of [
    [-44,21,8.6,8],[-38,45,8,7],[-46,62,9.3,7],[-36,80,7,6],
    [-44,10,7.1,7],[-7,57,8.1,9],[-10,74,8,8],
    [38,34,7,8],[52,56,7.5,9],[46,47,6.8,8],[83,66,7.3,7],
    [-42,-76,8,7],[14,-75,8,8],[34,-84,9,9]
  ]) {
    plants.bed(x,z,width,2.6)
    plants.tree(x,z,h)
    bench(x+1.03,z+1.86)
    if(width>=8)bench(x-1.7,z+1.86)
  }
  for(const [x,z,dir] of [[2,17,1],[-37,28,-1],[-48,10,1],[-16,55,-1],[32,7,1],[51,6,-1],[-8,-72,1],[7,-72,-1],[-34,-85,-1]])lamp(x,z,dir)
  for(const z of [-94,-79,-69]) {
    for(const x of [-61,-46,61,73])if(!w.blocked(x,z,1))plants.tree(x,z,6+Math.cos(z))
  }
  for(const z of [127,154,182,208,246,275]) {
    if(!w.blocked(-4,z,1))lamp(-4,z,0)
    if(!w.blocked(-26,z,1.1)) plants.tree(-26,z,7.4)
  }
  busStops(w)
  for(const side of [-1,1]) {
    for(let j=0;j<22;j++) {
      const x=side*(84+16*j)
      b(x,7.36,-29,16,2.16,14,0xb2b0a5)
      b(x,8.6,-29,16,.5,14.23,0x8f9394)
      b(x,3.4,-29,2.1,6.8,9.9,0xb0afa9)
      w.solid(x,-29,2.1,9.9)
    }
  }
  plants.bed(-11.6,35.5,5.3,2.3)
  plants.tree(-11.1,35.5,8.7)
  plants.tree(-37.5,54,10.2)
  plants.tree(-36.5,50,8.4)
  bench(-12.07,37.03)
  for(const [x,z,width,depth] of [[-61,123,24,9],[-35.5,123,22,8],[16,123,22,10],[0,1,27,17],[0,-59,27,17],[-30,27,6,7]]) {
    w.instance(plane,glow,x,.045,z,width,depth,1,0,false,-Math.PI/2)
  }
  plants.finish()
  return glow
}
