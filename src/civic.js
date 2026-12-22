import * as T from 'three'
import {drawing, canvasMap, random} from './world.js'

const hall='富山市役所', tower='インテックビル (タワー111)'
const theatre='オーバードホール', annex='オーバードホール 中ホール'
export const civicNames=new Set([hall,tower,theatre,annex])

// One texture row per style. Each row spans eight bays. Variation is painted
// once, so there are no extra draw calls for windows, blinds or panel joints.
function cladding(){
  const c=drawing(1024,1024),rand=random(628)
  const palettes=[
    ['#305e85','#3976a6','#1e486b','#a4c2d3'], // Intec
    ['#435661','#88a6b3','#334451','#526272'], // atrium
    ['#d6c9b3','#64707a','#2f383d','#b7ac9c'], // stone
    ['#cabeae','#899ca5','#445464','#afaba6'], // horizontal strips
    ['#614d58'], ['#bdb8ac'], ['#946443'], ['#54656f']
  ]
  for(let row=0;row<palettes.length;row++){
    const [wall,sky,base,frame]=palettes[row]
    const y=row*128
    const fill=(x,a,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y+a,w,h)}
    fill(0,0,1024,128,wall)
    for(let i=0;i<8;i++){
      const x=i*128
      fill(x,0,128,128,rand()<.5?'#ffedda08':'#0b101609')
      fill(x,0,1,128,'#0003')
      fill(x,0,128,2,'#0003')
      fill(x,126,128,2,'#fff2')
      if(row>=4){
        if(row===6)for(let j=0;j<128;j+=8){
          fill(x+j,0,3,128,'#25150eaa')
          fill(x+j+3,0,5,128,rand()<.4?'#fff3':'#1111')
        }
        continue
      }
      const pad=[2,2,29,1][row],top=[7,3,22,9][row],h=[114,122,71,53][row],w=128-2*pad
      fill(x+pad-2,top-2,w+4,h+5,frame)
      const g=c.createLinearGradient(0,y+top,0,y+top+h)
      g.addColorStop(0,sky)
      g.addColorStop(1,base)
      fill(x+pad,top,w,h,g)
      const dark=rand()
      fill(x+pad,top,w,h,dark<.18?'#111b2d38':dark>.75?'#ddeeff1c':'#0915210d')
      if(dark>.84){
        const length=Math.floor(rand()*h*.8)
        fill(x+pad,top,w,length,row===0?'#d9ddea1a':'#f8dfbf70')
        for(let j=0;j<length;j+=4)fill(x+pad,top+j,w,1,'#1c242323')
      }
      fill(x+pad,top,w,3,'#00122370')
      fill(x+pad,top+h-2,w,2,'#d7e1e653')
      fill(x+63,top,2,h,frame)
      if(row<=1)fill(x+pad,top+h*.5,w,3,frame)
    }
  }
  return new T.MeshStandardMaterial({map:canvasMap(c,true),vertexColors:true,
    side:T.FrontSide,metalness:.18,roughness:.29})
}

// Side walls follow polygon edges, including the diagonal wings and
// chamfered corners. The upper ring can be a non-planar roof line.
function shell(w,material){
  const pos=[],uv=[],color=[],index=[]
  function vertex(x,y,z,u,v,l){
    pos.push(x,y,z)
    uv.push(u,v)
    color.push(l,l,l)
  }
  function volume(p,bottom,top,style,bay=3,floors=1,shade=1){
    const high=typeof top==='number'?p.map(()=>top):top
    // Cast shadows from the back faces of consistently wound walls. OSM
    // rings can be supplied in either direction.
    const reverse=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length,[x,z]=p[i],[a,b]=p[j],dx=a-x,dz=b-z
      const width=Math.max(1,Math.round(Math.hypot(dx,dz)/bay))/8
      const [u,v]=[1-(style+.982)/8,1-(style+.018)/8]
      for(let f=0;f<floors;f++){
        const start=pos.length/3,lo=f/floors,hi=(f+1)/floors
        const lum=h=>shade*(style<2 ? .55+.65*h : .86+.14*h)
        const f0=i/8, f1=f0+width
        vertex(x,bottom+(high[i]-bottom)*lo,z,f0,u,lum(lo))
        vertex(x,bottom+(high[i]-bottom)*hi,z,f0,v,lum(hi))
        vertex(a,bottom+(high[j]-bottom)*hi,b,f1,v,lum(hi))
        vertex(a,bottom+(high[j]-bottom)*lo,b,f1,u,lum(lo))
        if(reverse)index.push(start,start+2,start+1,start+2,start,start+3)
        else index.push(start,start+1,start+2,start+2,start+3,start)
      }
    }
    const start=pos.length/3
    for(let i=0;i<p.length;i++)vertex(p[i][0],high[i],p[i][1],.03,.33,.5)
    const tris=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
    for(const [a,b,c] of tris)index.push(start+a,start+c,start+b)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(color,3))
    g.setIndex(index)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=mesh.receiveShadow=true
    w.add(mesh)
  }
  return {volume,finish}
}

const steel=0xbfc5c8, stone=0xc9bfae, dark=0x343e48
const beamShape=new T.BoxGeometry()
function beam(w,a,b,size,paint=steel){
  const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
  w.instance(beamShape,paint,x+dx/2,y+dy/2,z+dz/2,size,size,Math.hypot(dx,dy,dz),
    Math.atan2(dx,dz),true,-Math.atan2(dy,Math.hypot(dx,dz)))
}
const rect=(x,z,a,b)=>[[x-a,z-b],[x-a,z+b],[x+a,z+b],[x+a,z-b]]
const beacon=new T.MeshBasicMaterial({color:0xff6748})
const lit=new T.MeshBasicMaterial({color:0xfff2d3})
const clear=new T.MeshStandardMaterial({color:0x75b7d8,roughness:.18,transparent:true,opacity:.045,depthWrite:false})

function intec(w,p,volume){
  volume(p,0,5,1,2.4,1,.67)
  volume(p,5,6.8,5,3)
  volume(p,6.8,18.8,0,2.7,3)
  volume(p,18.8,20,5,3)
  // Octagonal high-rise anchored to the east side of the podium.
  const ring=[[151.5,-318],[166.8,-303.7],[174,-303.7],[196.7,-328.9],
    [196.7,-336.2],[183,-349.2],[175.6,-349.2],[151.5,-325.7]]
  volume(ring,19.9,92,0,3.2,17,.94)
  const heights=[94,106,106,94,94,106,106,94]
  volume(ring,92,heights,0,3.2,3)
  for(let i=0;i<8;i++){
    const j=(i+1)%8,[x,z]=ring[i],[a,b]=ring[j]
    beam(w,[x,heights[i],z],[a,heights[j],b],.34)
    w.box(x,(heights[i]+20)/2,z,.19,heights[i]-20,.19,steel)
    if(heights[i]===106)w.box(x,106.3,z,.3,.54,.3,beacon)
  }
  w.box(174,104,-321,6,11.99,6,0x586775)
  w.box(174,111.5,-321,1.9,6,1.9,steel)
  w.box(174,114.6,-321,1,.28,1,beacon)
  for(const [x,z,side] of [[170.4,-303.7,1],[179.3,-349.2,-1]]){
    const r=side>0?0:Math.PI
    const peak=[x,111,z]
    for(const s of [-1,1]){
      beam(w,[x+s*3.62,106,z],peak,.36)
      beam(w,[x+s*3.62,106,z],[174,106,-321],.23)
    }
    beam(w,peak,[174,111,-321],.32)
    w.box(x,111.28,z,.36,.52,.36,beacon)
    w.box(x,102.5,z+side*.17,7.34,2.54,.28,0x163251,r)
    w.label('INTEC',x,102.5,z+side*.37,6.99,2.07,{rotationY:r,spacing:.06})
  }
  const rot=.83
  w.box(161.5,3.96,-288.55,10,.38,4,steel,rot)
  w.label('TOWER 111',162.2,5.86,-289.4,8,1,{rotationY:rot,fg:'#283441',lit:false})
  for(const x of [-4,4])w.box(162.5+x*Math.cos(rot),1.9,-287.7-x*Math.sin(rot),.42,3.8,.42,steel)
}

function observation(w){
  const x=313,z=517
  // Open steel lattice surrounding a square elevator shaft.
  w.box(x,52,z,6.25,36,6.25,0xd8dce0)
  for(const s of [-1,1]){
    for(const t of [-1,1])w.box(x+s*6.1,52,z+t*6.1,.34,38,.34,steel)
    for(let y=36;y<68;y+=8){
      for(const t of [-1,1]){
        beam(w,[x-6.1*t,y,z+s*6.1],[x+6.1*t,y+8,z+s*6.1],.16)
        beam(w,[x+s*6.1,y,z-6.1*t],[x+s*6.1,y+8,z+6.1*t],.16)
      }
      w.box(x,y,z+s*6.1,12.4,.24,.24,steel)
      w.box(x+s*6.1,y,z,.24,.24,12.4,steel)
    }
  }
  w.box(x,69.46,z,13,1.03,13,dark)
  w.box(x,69.95,z,12.42,.1,12.42,0x3e4955)
  w.box(x,73.77,z,13.4,.62,13.4,steel)
  w.box(x,71.72,z,5.38,3.44,5.38,0x8d827b)
  // Interior guardrails and steel window posts. Keep the middle of the
  // east bay clear for sight lines from eye height toward Tateyama.
  for(let i=0;i<4;i++){
    const r=i*Math.PI/2,c=Math.cos(r),s=Math.sin(r)
    const part=(u,y,v,b,h,d,mat)=>w.box(x+c*u+s*v,70+y,z-s*u+c*v,b,h,d,mat,r,false)
    part(0,1.71,6,12.1,3.42,.09,clear)
    // Transparent panes face outside, with a clear view from the gallery.
    for(let n=-6;n<=6;n+=3)part(n,1.73,5.95,.14,3.46,.15,dark)
    for(let n=0;n<10;n++)part(0,.03+n*.058,5.87,12,.022,.035,dark)
    part(0,.99,5.79,12,.065,.078,steel)
    part(0,3.09,5.77,12,.67,.18,0x143648)
    part(0,1.15,2.71,2.24,2.3,.08,0x47484b)
    for(const side of [-1,1]){
      part(side*.491,1.08,2.761,.962,2.16,.04,0x96999e)
      for(const n of [-3,0,3])part(n+side*.69,3.444,4.32,.96,.04,.095,lit)
    }
    const txt=['富山城址公園','立山連峰   TATEYAMA RANGE','富山駅   TOYAMA STATION','神通川'][i]
    w.label(txt,x+s*5.657,73.08,z+c*5.657,4.86,.52,{rotationY:r+Math.PI,spacing:.06})
    w.label('展望塔    Observation Deck',x+s*2.76,72.67,z+c*2.76,3.16,.39,{rotationY:r})
  }
  w.box(x,76.27,z,7.8,5.06,7.8,0xdde0df)
  for(const s of [-1,1]){
    for(const t of [-1,1])beam(w,[x+s*3.6,78.8,z+t*3.6],[x,96.8,z],.18)
    for(let n=0;n<4;n++){
      const h=78.8+n*4.5,a=3.6-n*.9,b=a-.9
      beam(w,[x+s*a,h,z+s*a],[x+s*b,h+4.5,z-s*b],.12)
      beam(w,[x+s*a,h,z-s*a],[x-s*b,h+4.5,z-s*b],.12)
    }
  }
  w.box(x,89.18,z,.25,20.76,.25,steel)
  w.box(x,99.68,z,.28,.24,.28,beacon)
}

function cityHall(w,p,volume){
  volume(p,0,4.8,1,2.55,1,.63)
  volume(p,4.8,30.2,2,3.51,6)
  volume(p,30.2,31.2,5)
  const west=[[281.47,494.71],[310.33,570.35],[329.54,563.48],[300.9,487.45]]
  const east=[[286.5,467.5],[369.97,553.04],[385.14,537.45],[300.2,452.8]]
  for(const wing of [west,east]){
    volume(wing,30.9,35.35,2,3.51,1)
    volume(wing,35.35,36,5)
  }
  // The central curtain wall projects over the low landing on the
  // riverside. Its triangular atrium canopy rises above the office wings.
  const atrium=[[307,484],[331.7,547.2],[355.8,534.81],[314.6,478.2]]
  volume(atrium,11.6,33.85,1,3.2,5,1.18)
  const roof=[[307,484],[331.7,547.2],[343.75,541.01],[355.8,534.81],[314.6,478.2],[310.8,481.1]]
  const roofH=[34,34,50.6,34,34,39]
  volume(roof,33.8,roofH,7,2.4)
  const a=[331.7,34,547.2],b=[343.75,50.6,541.01],c=[355.8,34,534.81]
  beam(w,a,b,.43)
  beam(w,b,c,.43)
  beam(w,c,a,.52)
  beam(w,[343.75,34,541.01],b,.23)
  beam(w,b,[310.8,39,481.1],.36)
  for(const edge of [a,c]){
    const middle=edge.map((e,i)=>(e+b[i])*.5)
    middle[2]+=.23
    beam(w,[343.8,34,541.26],middle,.22)
  }
  for(const [x,z] of [[332,546.9],[355.7,534.7]])w.box(x,6,z,1.45,12,1.45,stone)
  volume([[324.7,549.7],[351.1,534.4],[348.3,528.8],[321.8,542.5]],.02,11.65,1,2.45,3,.76)
  const r=.55
  w.box(339.9,5.2,544.4,22,.52,6.5,0x6d767b,r)
  w.label('富 山 市 役 所',341.69,4.8,547.26,9,1.1,{rotationY:r})
  w.box(341.57,4.75,547.07,15,1.38,.28,dark,r)
  for(const n of [-9,9])w.box(341.2+Math.cos(r)*n,2.6,546.3-Math.sin(r)*n,.41,5.2,.41,steel)
  for(let n=1;n<10;n++)w.box(343.75,11.6+n*2.23,541.04,27.12,.1,.25,0x5a6c78,.475)
  for(let n=-5;n<=5;n++){
    w.box(343.84+Math.cos(.475)*n*2.27,22.7,541.18-Math.sin(.475)*n*2.27,.12,22.2,.18,0x5a6c78,.475)
  }
  // Round council chamber on the eastern office roof.
  const drum=new T.CylinderGeometry(.5,.5,1,32)
  w.instance(drum,stone,359,37.1,516.7,18.4,5,18.4)
  w.instance(drum,steel,359,39.75,516.7,18.85,.4,18.85)
  observation(w)
}

function aubade(w,p,volume){
  volume(p,0,5.6,1,2.5,1,.73)
  volume(p,5.6,7.1,7)
  volume(p,7.1,15.3,1,2.7,2)
  volume(p,15.3,16.3,5)
  // Main auditorium, stage tower and the attached Urban Place office.
  volume(rect(-116,-223,42,32),16,25,4,2.3,4)
  volume(rect(-123.8,-222,13.8,16.3),24.8,44.4,4,2.25,9)
  w.box(-123.8,44.49,-222,27.65,.18,32.7,0x938084)
  w.label('AUBADE HALL',-115.3,40.55,-205.58,9.7,1.24,{fg:'#d3d5d6',lit:false})
  volume(rect(-49.5,-212.8,19.6,29),16,60.5,3,2.85,10)
  volume(rect(-49.5,-212.8,19.6,29),60.5,66.1,5,3.2,2)
  w.box(-36.2,40,-184,10.1,47.8,1.9,0xb8b1a7)
  w.box(-49.5,61.5,-212.8,39.64,.33,58.24,0x716e6c)
  w.box(-49.5,62.12,-212.8,39.64,.16,58.24,0x716e6c)
  for(let j=0;j<10;j++){
    w.box(-35.1,58.34-j*4.44,-182.98,.99,2,.18,0x444e57)
    w.box(-37.8,58.34-j*4.44,-182.98,.99,2,.18,0x444e57)
  }
  volume(rect(-67.4,-210.5,3,26.95),16,63.8,1,2.5,11)
  w.box(-90,15.9,-179.8,128,.78,4.4,0x88827c)
  w.box(-90,16.42,-179.8,128,.29,4.45,steel)
  for(let n=0;n<24;n++){
    const x=-150+n*5.26
    w.box(x,7.94,-179.4,.43,15.74,.49,stone)
    w.box(x,1,-179.4,.6,2,.65,dark)
    w.solid(x,-179.4,.6,.65)
    w.box(x+2.6,5.1,-180.43,5.4,.27,.7,steel)
    w.box(x+2.6,2.4,-180.56,.11,4.87,.16,steel)
  }
  for(const [x,name,en] of [[-97,'オーバード・ホール','A U B A D E   H A L L'],[-48,'アーバンプレイス','URBAN PLACE']]){
    w.box(x,6.82,-178.7,21,2.45,1.28,0x343a40)
    w.label(name,x,7.2,-178,16,1.28,{spacing:.09})
    w.label(en,x,6.08,-178,12,.56,{weight:500})
    w.box(x,4.68,-178.55,22,.46,4.88,steel)
    for(const off of [-5.1,0,5.1]){
      w.box(x+off,1.59,-180.3,4.8,3.18,.4,0x344a56)
      for(const d of [-2.32,0,2.32])w.box(x+off+d,1.59,-180,.09,3.18,.15,steel)
      w.box(x+off,3.19,-180,4.8,.12,.17,steel)
      w.box(x+off,4.43,-177.33,3.8,.06,.16,lit)
    }
  }
}

function middleHall(w,p,volume){
  volume(p,0,5.1,1,2.45,1)
  volume(p,5.1,17,6,3.2,3)
  volume(p,17,17.5,7)
  volume(rect(-128.4,-286,24,12.6),17.4,24.2,5,2,3)
  w.box(-92,4.19,-267.45,18,.53,3.9,dark)
  w.label('オーバード・ホール  中ホール',-92,6.03,-268.12,17,1.25,{rotationY:.02})
}

export function buildCivic(world,buildings,bases=new Map()){
  const material=cladding()
  for(const {n,p} of buildings){
    if(!civicNames.has(n))continue
    const w=bases.has(n)?world.onBase(bases.get(n)):world
    const {volume,finish}=shell(w,material)
    w.obstacle(p)
    if(n===hall)cityHall(w,p,volume)
    if(n===tower)intec(w,p,volume)
    if(n===theatre)aubade(w,p,volume)
    if(n===annex)middleHall(w,p,volume)
    finish()
  }
}
