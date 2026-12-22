import * as T from 'three'
import {canvasMap,drawing,random} from './world.js'

export const landmarkNames=new Set(['マルート','マリエ とやま','エスタ'])

const iron=0x273039,aluminium=0xb8bec2,stone=0xd5b6a4,cream=0xf0e9dc

// Original textures for the precast joints, reflected skyline and shop displays.
// Night lighting in the shop windows is independent of the sun.
function finishes() {
  const rnd=random(1987)
  const tile=drawing(256,256)
  tile.fillStyle='#d2c9bf'
  tile.fillRect(0,0,256,256)
  for(let x=0;x<256;x+=16)for(let y=0;y<256;y+=8) {
    const v=245+rnd()*10
    tile.fillStyle='rgb('+v+','+v+','+v+')'
    tile.fillRect(x,y,15.6,7.6)
  }
  tile.fillStyle='#908579'
  tile.fillRect(0,0,1,256)
  tile.fillRect(0,0,256,1)
  const map=canvasMap(tile,true)
  map.repeat.set(1/2.8,1/3.8)
  const cladding=color=>new T.MeshLambertMaterial({map,color})

  const ctx=drawing(512,512)
  const sky=ctx.createLinearGradient(0,0,0,512)
  for(const [p,v] of [[0,'#204873'],[.67,'#85abc2'],[.86,'#c5c9b4'],[1,'#305477']])sky.addColorStop(p,v)
  ctx.fillStyle=sky
  ctx.fillRect(0,0,512,512)
  for(let i=0;i<12;i++) {
    const x=i*46,y=355+Math.floor(rnd()*104)
    ctx.fillStyle=rnd()>.55?'#30425a':'#263749'
    ctx.fillRect(x,y,52,175)
    for(let j=y+4;j<512;j+=7) {
      ctx.fillStyle='#526476'
      ctx.fillRect(x,j,50,3)
    }
  }
  const glass=new T.MeshStandardMaterial({map:canvasMap(ctx),roughness:.13,metalness:.46})

  const c=drawing(768,384)
  function fill(x,y,w,h,color) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  const light=c.createLinearGradient(0,0,0,384)
  for(const [p,v] of [[0,'#322b27'],[.27,'#aa8259'],[.61,'#735133'],[1,'#2b2523']])light.addColorStop(p,v)
  fill(0,0,768,384,light)
  for(let i=0;i<4;i++) {
    for(let j=0;j<6;j++)fill(j*136+i*4,18+i*19,96-i*10,6-i,'#ffebc6')
    const x=192*i
    fill(x+3,115,184,225,'#452f24')
    fill(x+6,119,178,29,['#ab6031','#312924','#2c393a','#71442d'][i])
    fill(x+51,129,86,3,'#e7d0b1')
    fill(x+66,137,56,2,'#f5e7c5')
    for(let j=0;j<4;j++) {
      const y=191+j*45
      for(let k=0;k<10;k++) {
        const h=17+rnd()*19
        fill(x+10+k*17,y-h,14,h,['#c5daaa','#b55836','#d49862','#887151','#ead6ad'][Math.floor(rnd()*5)])
        fill(x+11+k*17,y-15,12,6,'#f8e7b8')
      }
      fill(x+7,y,177,4,'#935d32')
      fill(x+10,y+4,171,2,'#ffc86b')
    }
  }
  fill(0,0,768,384,'#223e5666')
  for(let x=0;x<768;x+=48)fill(x,0,12+rnd()*32,384,'#bad9e312')
  const display=canvasMap(c)
  const store=new T.MeshBasicMaterial({map:display})
  return {store,glass,cladding,lamp:new T.MeshBasicMaterial({color:0xffedc7})}
}

// A façade is parameterized by distance along a clockwise OSM edge and
// distance out towards the street. This keeps the slight changes of bearing.
function facade(w,a,b) {
  const len=Math.hypot(b[0]-a[0],b[1]-a[1])
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,ry=Math.atan2(-dz,dx)
  const point=(u,v)=>[a[0]+dx*u-dz*v,a[1]+dz*u+dx*v]
  const box=(u,y,v,width,height,depth,paint,cast=false)=>{
    const [x,z]=point(u,v)
    w.box(x,y,z,width,height,depth,paint,ry,cast)
  }
  const label=(s,u,y,v,width,height,fg,bg,opts={})=>{
    const [x,z]=point(u,v)
    w.label(s,x,y,z,width,height,{rotationY:ry,fg,bg,pixelsPerMeter:74,...opts})
  }
  return {box,point,label,len,ry}
}

function base(w,p,height,material,bottom=0) {
  if(!bottom)w.obstacle(p)
  const shape=new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z)))
  const g=new T.ExtrudeGeometry(shape,{depth:height-bottom,bevelEnabled:false})
  g.rotateX(-Math.PI/2)
  const body=new T.Mesh(g,material)
  body.position.y=bottom
  body.castShadow=body.receiveShadow=true
  w.add(body)
  return i=>facade(w,p[i],p[(i+1)%p.length])
}

function shops(f,m,end,name,opening=false) {
  const {box,label}=f
  const n=Math.round(end/6.6),bay=end/n,entry=Math.floor(n/2)
  if(!opening)box(end/2,2.17,.036,end,4.34,.1,iron)
  box(end/2,4.22,.87,end,.23,1.93,iron,true)
  box(end/2,4.38,1.79,end,.17,.11,aluminium)
  for(let i=0;i<n;i++) {
    const x=bay*(i+.5)
    if(opening && i===entry)continue
    const reflected=i===entry || i%4===0
    box(x,1.87,.115,bay-.23,3.47,.08,reflected?m.glass:m.store)
    if(!reflected && i%3===0) {
      box(x,1.93,.165,bay*.57,3.2,.07,0x775744)
      for(let j=-5;j<=5;j++)box(x+.31*j,1.94,.215,.083,3.18,.085,0xc2966d)
    }
    box(x,3.67,.98,bay-.13,.13,1.92,0x6e5944)
    box(x,3.59,1.3,bay*.71,.035,.14,m.lamp)
    box(x,.19,.19,bay,.24,.18,iron)
    box(x,1.01,.18,bay,.06,.11,aluminium)
    box(x,2.88,.18,bay,.1,.16,iron)
    for(let j=1;j<5;j++)box(i*bay+j*bay/5,1.88,.18,.065,3.47,.1,iron)
    box(i*bay+.14,2.14,.12,.31,4.28,.3,stone,true)
  }
  const x=bay*(entry+.5)
  box(x,3.86,1.78,bay,.79,.16,iron)
  label(opening?'MAROOT   |   食品・おみやげ':name,x,3.89,1.88,bay-.31,.61,'#fceddb')
  if(!opening)for(const dir of [-1,1])box(x+dir*.14,1.35,.26,.04,.58,.04,aluminium)
}

function curtain(f,m,x,y,width,height,cols,rows,v=.28) {
  f.box(x,y,v,width,height,.08,m.glass)
  for(let j=0;j<=cols;j++)f.box(x+width*(j/cols-.5),y,v+.09,.085,height,.125,iron)
  for(let i=0;i<=rows;i++)f.box(x,y+height*(i/rows-.5),v+.09,width,.087,.13,iron)
}

function hotel(w,m) {
  const x=-96,z=48,width=17.5,depth=54
  w.box(x,32.99,z,width,27,depth,0xbcc2c6)
  for(const k of [-1,1]) {
    w.box(x,35,z+k*24,width+.4,28,6,0x515864)
    w.box(x,35,z+k*27.05,1.18,28,.19,iron)
    const f=facade(w,[x+k*width/2,z+k*21],[x+k*width/2,z-k*21])
    f.box(21,35.5,.035,42,23,.09,0xe6e9e8)
    f.box(21,47.92,.16,42,2.16,.39,0x17222c)
    f.label('◇  HOTEL VISCHIO',8.3,47.83,.4,15.8,1.52,'#edf3fd')
    const rnd=random(102+k)
    for(let i=0;i<7;i++) {
      const y=26.46+i*3.12
      f.box(21,y,.13,42,1.43,.13,iron)
      for(let j=0;j<14;j++) {
        const u=1.5+3*j
        f.box(u,y,.221,2.76,1.31,.07,rnd()<.17?0xd0b288:0x506975)
        f.box(u-.18,y,.265,.057,1.38,.05,aluminium)
        const size=.27+rnd()*.87
        f.box(u+1.38-size*.5,y,.27,size,1.31,.046,0x95a8ad)
      }
      f.box(21,y-.79,.19,42,.13,.37,aluminium)
    }
  }
  w.box(x,24,z-13,28,4,24,0xe3e5e1)
  w.box(x,26.51,z-13,28.3,1.02,24.3,iron)
  w.box(x,47.42,z,16,2.1,42,iron)
}

// Use the actual east edge as the entrance baseline. The upper floors keep
// their full outline, while both the mesh and the collider downstairs share
// the same inset lobby. Distances are in metres relative to the doorway.
function gallery(w,p,m) {
  const f=facade(w,p[4],p[5]),mid=f.len/2
  const at=(u,d)=>f.point(mid+u,-d)
  const box=(u,y,d,...args)=>f.box(mid+u,y,-d,...args)
  const label=(s,u,y,d,...args)=>f.label(s,mid+u,y,-d,...args)
  const wall=[...p.slice(0,5),at(-2,0),at(-2,.56),at(-9,.56),at(-9,18),
    at(9,18),at(9,.56),at(2,.56),at(2,0),...p.slice(5)]
  base(w,wall,4.2,m.cladding(0x8d6650))
  const wood=0xb5784a,walnut=0x644032,brass=0xc7a16a
  function counter(u,d,width,depth) {
    const [x,z]=at(u,d)
    w.solid(x,z,width,depth).angle=f.ry
    w.shade(x,z,depth+.45,width+.4,.7)
    box(u,.41,d,width,.8,depth,walnut)
    box(u,.48,d,width+.015,.52,depth+.015,wood)
    box(u,.81,d,width+.12,.095,depth+.12,cream)
    box(u,.714,d,width+.06,.025,depth+.06,m.lamp)
  }

  // Honed stone with a reflected band of light under the timber ceiling.
  const c=drawing(512,512)
  c.fillStyle='#655344'
  c.fillRect(0,0,512,512)
  const rnd=random(316)
  for(let i=0;i<24;i++)for(let j=0;j<24;j++) {
    const tint=112+rnd()*13+23*Math.cos(i*.8)
    c.fillStyle='rgb('+tint+','+(tint-10)+','+(tint-19)+')'
    c.fillRect(i*512/24,j*512/24,21,21)
  }
  const light=c.createLinearGradient(0,0,0,512)
  for(const [t,v] of [[0,'#fff8dc85'],[.3,'#fff3be15'],[.88,'#ffe2ad20'],[1,'#34221f3f']])light.addColorStop(t,v)
  c.fillStyle=light
  c.fillRect(0,0,512,512)
  const [x,z]=at(0,9)
  w.instance(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:canvasMap(c)}),x,.024,z,18,18,1,f.ry,false,-Math.PI/2)
  box(0,.033,1.2,4,.01,2,iron)
  for(const side of [-1,1]) {
    box(2.06*side,1.73,.29,.18,3.46,.76,iron)
    box(2.06*side,1.73,-.11,.05,3.46,.05,brass)
    box(2.59*side,1.69,-.09,1.07,3.38,.12,m.glass)
    box(2.59*side,1.05,-.18,1.07,.09,.04,aluminium)
    box(2.59*side,.13,-.18,1.07,.23,.04,iron)
  }
  box(0,3.82,.12,6.5,.81,.67,iron)
  box(0,4.09,9.21,18,.2,17.56,walnut)
  for(let i=-36;i<=36;i++)box(i*.246,3.93,9.19,.14,.16,17.55,wood)
  for(const u of [-7,-4,-1.5,1.5,4,7])for(let i=0;i<5;i++) {
    box(u,3.81,2.04+i*3.42,.13,.09,2.68,iron)
    box(u,3.749,2.04+i*3.42,.097,.04,2.53,m.lamp)
  }

  // Shop counters face the entrance, with two open cross aisles.
  const drum=new T.CylinderGeometry(1,1,1,16)
  const shops=[
    ['富山湾食堂','白えび・海鮮丼',0x205269],
    ['放生若狭屋','かりんとう饅頭',0x92382c],
    ['鮮魚　魚廣','きときと直送',0x285069],
    ['おこめぢゃや','富山のお米',0x69653d]
  ]
  for(const [i,[name,sub,color]] of shops.entries()) {
    const u=i%2?5.85:-5.85,d=i<2?9.9:17.55
    counter(u,d-1.64,5.27,1.16)
    const [sx,sz]=at(u,d)
    w.solid(sx,sz,5.92,.56).angle=f.ry
    box(u,1.88,d,5.92,3.76,.41,walnut)
    box(u,1.64,d-.24,5.55,2.47,.11,m.store)
    box(u,3.12,d-.86,5.97,1.07,2.19,color)
    box(u,2.54,d-.86,5.96,.095,2.18,brass)
    label(name,u,3.26,d-1.98,4.61,.63,'#fff7df',null,{font:'serif',spacing:.12})
    label(sub,u,2.817,d-1.98,3.68,.31,'#ffdc9e')
    for(const side of [-1,1]) {
      const col=u+side*2.76
      const [cx,cz]=at(col,d-1.6)
      w.solid(cx,cz,.24,.29)
      box(col,1.95,d-1.6,.22,3.9,.28,wood)
      box(col,.28,d-1.6,.24,.56,.3,iron)
    }
    for(let j=-5;j<=5;j++) {
      const t=u+j*.44
      box(t,.884,d-1.71,.39,.05,.58,iron)
      for(const k of [-.13,.13]) {
        const [cx,cz]=at(t,d-1.71+k)
        w.instance(drum,i%2?0xb56435:0xf4d6b0,cx,.962,cz,.11,.109,.11,0,false)
        if(i%2===0)box(t,1.023,d-1.71+k,.16,.03,.14,0xe77a57)
      }
      if(j%2===0)box(t,.955,d-2.21,.26,.11,.035,cream)
    }
  }
  for(const side of [-1,1]) {
    const u=side*3.72
    counter(u,4.6,2.86,1.58)
    for(let j=0;j<3;j++)for(let i=-4;i<=4;i++) {
      const t=u+i*.295,d=4.18+.43*j
      box(t,.962+j*.09,d,.268,.202+j*.18,.39,[0xa73932,cream,0x2f5755,0xe4a444][(i+4+j)%4])
      box(t,1.071+j*.18,d,.056,.02,.4,brass)
    }
    box(u,.49,3.774,1.92,.43,.08,walnut)
    label(side>0?'富山の銘菓':'ますの寿し',u,.5,3.72,1.76,.33,'#fff7ce')
    for(const d of [4.6,12.53]) {
      const [cx,cz]=at(u,d)
      w.instance(drum,iron,cx,3.56,cz,.018,.78,.018)
      w.instance(drum,m.lamp,cx,2.87,cz,.235,.64,.235,0,false)
      for(const y of [2.55,3.2])w.instance(drum,walnut,cx,y,cz,.24,.055,.24,0,false)
    }
  }
  box(0,1.96,17.91,5.76,3.91,.12,iron)
  label('MAROOT',0,2.3,17.79,4.35,.87,'#ffe6ba',null,{font:'serif'})
  label('TOYAMA STATION',0,1.69,17.79,3.49,.36,'#e5ca9c')
  for(const u of [-2,2])box(u,3.46,5.3,.035,.88,.035,iron)
  box(0,2.93,5.3,4.94,.71,.12,iron)
  label('1F   食のフロア  ｜  FOOD MARKET',0,2.94,5.226,4.78,.39,'#fff3da')
  const exit=facade(w,at(2.98,.76),at(-2.98,.76))
  exit.box(2.98,3.24,0,5.92,.56,.18,iron)
  exit.label('↑   富山駅   Toyama Station',2.98,3.25,.11,5.25,.44,'#ffffff')
}

function maroot(w,p,m) {
  gallery(w,p,m)
  const wall=base(w,p,22.2,m.cladding(0xb5bac0),4.2)
  const rnd=random(2022)
  const shades=[0x596269,0x7a828a,0x989da0,0xa2a7aa,0xc0c4c6,0xd1d4d5,0xe9e8e6]
  for(const i of [3,4,5]) {
    const f=wall(i),{box,len,label}=f
    const left=i===4?13:0,right=i===3?len-12:len
    shops(f,m,len,i===5?'HOTEL VISCHIO TOYAMA':'MAROOT',i===4)
    box(len/2,4.95,.32,len,1.38,.7,0x483738)
    const cols=Math.round((right-left)/4.3),pitch=(right-left)/cols
    for(let j=0;j<16;j++)for(let col=0;col<cols;col++) {
      const tone=Math.min(6,Math.floor(j*.25+rnd()*3.92))
      box(left+(col+.5)*pitch,6.14+j*1.035,.093,pitch-.02,1.012,.21,shades[tone])
    }
    box(len/2,22.23,.09,len,.17,.65,iron,true)
    for(let j=0;j<6;j++)box(len/2,22.4+j*.23,-.22,len,.13,.2,iron)
    for(let d=0;d<len;d+=2)box(d,22.96,-.23,.085,1.51,.34,iron)
    if(i===5)continue

    const corner=i===4?6.5:len-6,span=i===4?13:12
    curtain(f,m,corner,13.9,span,16.86,8,6,.42)
    for(let j=0;j<3;j++)box(corner,7+j*5.56,.495,span-.11,2.71,.065,0x708488)
    const dark=i===4?len-5.8:5.8
    box(dark,13.87,.24,11.6,16.64,.33,0x362b2c)
    const title=i===4?len-20.2:len-25.2
    label('MAROOT',title,20.02,.34,11,2.29,'#292d38',null,{font:'serif',weight:500})
    label('TOYAMA STATION',title,18.61,.34,9,.81,'#252d38')
    if(i===4) {
      curtain(f,m,24.4,17.1,22.8,2.04,12,1,.29)
      curtain(f,m,48.4,17.1,10.2,2.04,6,1,.29)
    } else {
      box(40.1,15,.43,10.5,20.8,1,0x676e75,true)
    }
    // Small tenant signs mounted on the end panel.
    const tenants=['BOOKS','木育','DECO','LoFt','TBC','JINS','FOOD','無印良品']
    tenants.forEach((s,k)=>{
      const u=dark+(k%2?1.77:-1.77),y=18.87-3.36*Math.floor(k/2)
      box(u,y,.47,2.91,2.11,.15,[0x8b2539,0xe1b236,0x345170,0xc0573b][k%4])
      label(s,u,y,.57,2.62,.73,'#ffffff')
    })
  }
  hotel(w,m)
}

// Two pitched curtain walls catch the light from both the rotary and the road.
function atrium(w,f,m,u) {
  const {box,point,ry}=f
  const rise=2.54,half=4.65,y=25
  box(u,14.57,.32,10.65,20.86,.63,iron,true)
  curtain(f,m,u,14.69,half*2,20.62,6,12,.72)
  const shape=new T.Shape([new T.Vector2(-half,0),new T.Vector2(half,0),new T.Vector2(0,rise)])
  const roof=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.77,bevelEnabled:false}),m.glass)
  const [x,z]=point(u,0)
  roof.position.set(x,y,z)
  roof.rotation.y=ry
  w.add(roof)
  box(u,25.34,.83,.095,4.42,.13,iron)
  for(const dir of [-1,1]) {
    const angle=-dir*Math.atan2(rise,half)
    for(const [h,thickness] of [[y+.33,.69],[y-2.4,.1]]) {
      const beam=new T.BoxGeometry(1,1,1)
      beam.scale(Math.hypot(half,rise)+.72,thickness,.49)
      beam.rotateZ(angle)
      const [cx,cz]=point(u+dir*half/2,.72)
      w.instance(beam,iron,cx,h+rise/2,cz,1,1,1,ry,false)
    }
  }
}

function marier(w,p,m) {
  const wall=base(w,p,24.94,m.cladding(0xd8b59f))
  const west=wall(11),south=wall(4)
  for(const [f,u,title] of [[west,36,17.6],[south,17,28.7]]) {
    const {box,label,len}=f
    shops(f,m,len,'MARIER    FOO&HOO')
    box(len/2,24.91,.08,len,.34,.44,iron,true)
    box(len/2,22.25,.07,len,2.67,.17,0xa17564)
    box(len/2,22.25,.171,len,2.19,.064,0xb78e81)
    if(f===west) {
      for(const x of [10.55,17.55,24.55,46.3])curtain(f,m,x,22.25,5.71,1.96,3,1)
      for(const x of [5,15,25,48])curtain(f,m,x,5.03,3.1,.85,3,1)
      curtain(f,m,2.53,13,5,17.46,3,9,.39)
      box(2.4,22.07,.39,5.2,1.14,.48,stone)
    } else {
      for(const y of [6.3,11.17,16.04,22.25])curtain(f,m,52.1,y,30.8,y>20?2.12:1.46,16,1)
      curtain(f,m,29.83,6.3,11.7,2.19,5,1)
      box(27.6,5.07,.9,13.3,.36,1.98,cream,true)
      curtain(f,m,4.1,15.17,7.96,21.72,4,13,.46)
    }
    atrium(w,f,m,u)
    label('MARIER',title+.1,14.12,.13,8,2.46,'#514249')
    label('MARIER',title,14.25,.23,8,2.46,'#15285f',null,{weight:900,spacing:.04})
  }
  w.box(128,25.69,55,70,1.48,47,0xc3ab9a)
  w.box(146,27.13,74,33,4.24,13,0xc3b9ad)
  w.box(102,27.21,38,12,4.59,14,0xc5b8aa)
  w.box(95,27.5,74,7,5.12,8,0x9d9489)
  const tube=new T.CylinderGeometry(1,1,1,16)
  const [x,z]=west.point(west.len-1.51,-.69)
  w.instance(tube,0x435564,x,15,z,1.46,22,1.46)
  for(let i=0;i<7;i++)w.instance(tube,aluminium,x,4.8+3.21*i,z,1.5,.14,1.5,0,false)
  w.instance(tube,0x8f8981,x,27,z,1.56,5.8,1.56)
  // The southwestern corner is faceted in the footprint.
  for(const i of [0,1,2,3]) {
    const f=wall(i)
    curtain(f,m,f.len/2,14.65,f.len-.04,20.43,2,12,.08)
    f.box(f.len/2,2.1,.055,f.len,4.2,.12,m.glass)
    f.box(f.len/2,4.28,.48,f.len+1,.29,1.15,iron,true)
  }
  for(const i of [5,7,9]) {
    const f=wall(i)
    for(let j=0;j<6;j++)curtain(f,m,f.len*.5,3.12+j*3.77,f.len*.74,1.75,Math.ceil(f.len/2.15),1,.09)
  }
}

function esta(w,p,m) {
  const wall=base(w,p,15.06,m.cladding(0xc2ada2))
  const front=wall(0),{box,label}=front
  shops(front,m,front.len,'電鉄富山駅    DENTETSU TOYAMA')
  box(10.4,4.8,1.07,19,.42,2.66,0x73766f,true)
  box(5.4,10.02,.08,10.72,10.3,.18,0xd8c7b7)
  label('ESTA',4.8,13.27,.22,5.12,1.87,'#902737')
  label('電鉄富山駅',4.8,11.53,.22,6.72,1.3,'#222f3a')
  box(16.2,24.88,-28,16.15,30.2,55.37,0xd3b8a6,true)
  box(13.55,25.26,-4.68,8.11,41.3,9.76,0xd2b6a0,true)
  for(let i=0;i<23;i++)box(13.55,6.39+1.7*i,.21,8.11,.032,.04,0x988377)
  box(13.55,43.87,-4.68,8.48,5.3,10.04,0xdedbce,true)
  box(13.55,41.15,-4.68,8.54,.15,10.11,0x777575)
  label('富山地鉄',13.54,40.19,.29,6.52,1.37,'#39454e')
  label('TOYAMA',13.54,44.76,.43,6.97,1.39,'#152447')
  label('アルペンルート',13.54,43.23,.43,7.7,1.24,'#152447')
  box(14.55,24.12,.4,1.57,27.06,.59,0xcabcad,true)
  box(14.55,17.16,.7,1.32,12.37,.07,0x28416b)
  Array.from('富山地鉄ホテル').forEach((s,i)=>{
    label(s,14.55,35.22-i*1.72,.75,1.35,1.64,'#1d3861')
  })
  const shaft=new T.CylinderGeometry(1,1,1,20)
  const [x,z]=front.point(19.27,-.41)
  w.instance(shaft,0x254468,x,21.87,z,2.31,34.31,2.31)
  for(let j=0;j<35;j++)w.instance(shaft,iron,x,5.02+j*.99,z,2.34,.067,2.34,0,false)
  for(let j=0;j<10;j++) {
    box(17.56,6.14+3.26*j,1.09,1.6,.31,1.55,cream,true)
    box(17.56,6.69+3.26*j,1.67,1.54,.84,.11,0x5d747a)
    box(17.56,7.13+3.26*j,1.67,1.57,.07,.14,iron)
  }
  curtain(front,m,22.8,13.29,5.17,17.25,4,10,-3.19)
  const doors=wall(2)
  shops(doors,m,doors.len,'立山方面  Tateyama')
  box(21.41,5.33,-.32,10.23,.11,6.92,0x99aca9,true)
  for(let j=0;j<8;j++)box(16.98+j*1.27,5.41,-.32,.083,.16,6.95,cream)
  for(const i of [16.48,26.25]) {
    const [cx,cz]=front.point(i,2.25)
    w.solid(cx,cz,.26,.26)
    box(i,2.64,2.25,.25,5.28,.25,0xbdb6aa,true)
  }
  for(const k of [-1,1]) {
    const a=front.point(16.2+k*8.075,k>0?-8:-55)
    const b=front.point(16.2+k*8.075,k>0?-55:-8)
    const f=facade(w,a,b)
    for(let i=0;i<7;i++) {
      const y=17.23+3.27*i
      f.box(23.5,y,.06,44,1.4,.17,iron)
      for(let j=0;j<16;j++)f.box(2.9+j*2.75,y,.17,2.36,1.25,.07,j%5?0x667882:0xb7ae97)
    }
    f.box(23.5,34.78,.47,44,.29,1.32,cream,true)
  }
  w.box(129,40.29,16,24,2.78,11,0xb6b3ae)
}

export function buildLandmarks(world,buildings,bases=new Map()) {
  const m=finishes()
  for(const {p,n} of buildings) {
    if(!landmarkNames.has(n))continue
    const w=bases.has(n)?world.onBase(bases.get(n)):world
    if(n==='マルート')maroot(w,p,m)
    if(n==='マリエ とやま')marier(w,p,m)
    if(n==='エスタ')esta(w,p,m)
  }
}
