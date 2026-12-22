import * as THREE from 'three'

// Local coordinates are metres from the front door, looking into each shop.
export const shopFront=124
export const properties = [
  { x: -61, width: 26.7, h: 4.35, floors: 5, name: '立山珈琲', sub: 'TATEYAMA COFFEE', ink: '#f4dcab', bg: '#16413b', frame: 0x25372d, wall: 0xdcb993 },
  { x: -35.5, width: 23.65, h: 4.35, floors: 7, name: 'まちなか書店', sub: 'MACHINAKA BOOKS', ink: '#fff6df', bg: '#b83726', frame: 0x5a4540, wall: 0xe6d7b9 },
  { x: 16, width: 29.55, h: 6.35, floors: 9, name: 'ホテル水鏡', sub: 'HOTEL MIZUKAGAMI', ink: '#f2d698', bg: '#1d343d', frame: 0x3b3a36, wall: 0xc9bca2 }
]

function surface(width, height, draw, transparent = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d',{willReadFrequently:true}), width, height)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.MeshBasicMaterial({map, transparent, depthWrite: !transparent})
}

function glow(c, x, y, w, h, color, outer) {
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const light = c.createRadialGradient(0,0,0,0,0,1)
  light.addColorStop(0,color)
  light.addColorStop(1,outer)
  c.fillStyle = light
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function marque(p, k, vertical) {
  return surface(vertical ? 120 : 1056,vertical ? 940 : 192,(c,w,h)=>{
    c.fillStyle = p.bg
    c.fillRect(0,0,w,h)
    c.strokeStyle = c.fillStyle = p.ink
    c.lineWidth = 3
    c.strokeRect(7,7,w-14,h-14)
    c.textAlign = 'center'
    if (vertical) {
      c.font = 'bold 77px serif'
      ;[...p.name].forEach((t,i)=>c.fillText(t,w/2,(i+1)*h/(p.name.length+1)+25))
      return
    }
    c.save()
    c.translate(134,96)
    if (k===0) {
      c.beginPath()
      c.moveTo(-58,20)
      for (const [x,y] of [[-30,-19],[-18,-8],[5,-46],[34,-3],[39,-9],[58,20],[-58,20]]) c.lineTo(x,y)
      c.stroke()
      c.fillRect(-33,29,66,4)
      c.fillRect(-20,39,40,3)
    } else if (k===1) {
      for (const side of [-1,1]) {
        c.beginPath()
        c.moveTo(side*3,36)
        c.quadraticCurveTo(side*24,16,side*55,22)
        c.lineTo(side*55,-32)
        c.quadraticCurveTo(side*24,-44,side*3,-12)
        c.fill()
      }
    } else {
      for(let i=0;i<8;i++) {
        c.beginPath()
        c.ellipse(0,-26,13,32,0,0,2*Math.PI)
        c.stroke()
        c.rotate(Math.PI/4)
      }
    }
    c.restore()
    c.font = 'bold 93px ' + (k===1 ? 'sans-serif' : 'serif')
    c.fillText([...p.name].join(' '),598,107)
    c.font = '500 30px sans-serif'
    c.fillText([...p.sub].join(' '),598,158)
  })
}

// Use a single texture per upper building, with individual shades, blinds and reflections.
function elevation(k, rows, random) {
  const cols = [8,7,10][k], u = 128, v = 144
  return surface(cols*u,rows*v,(c,w,h)=>{
    c.fillStyle = ['#986854','#d1cbc0','#355060'][k]
    c.fillRect(0,0,w,h)
    if (k!==2) {
      const tw = k ? 13 : 12, th = k ? 13 : 5
      for(let y=0;y<h;y+=th) for(let x=-tw;x<w;x+=tw){
        c.fillStyle = 'rgba(29,16,9,' + random()*.14 + ')'
        c.fillRect(x+(y/th%2)*tw/2,y,tw-.8,th-.7)
      }
    }
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
      const dx = [17,4,1][k], dy = [18,25,2][k]
      const x=i*u+dx, y=j*v+dy, a=u-2*dx, b=v-2*dy
      c.fillStyle='#3b3b36'
      c.fillRect(x-4,y-4,a+8,b+8)
      const glass = c.createLinearGradient(x,y,x+30,y+b)
      const lit=random() < .22
      glass.addColorStop(0,lit?'#885c3f':k===2?'#436278':'#304454')
      glass.addColorStop(.18,lit?'#fbe9bd':k===2?'#91bac9':'#79989f')
      glass.addColorStop(1,lit?'#b68757':k===2?'#486b7c':'#202d39')
      c.fillStyle=glass
      c.fillRect(x,y,a,b)
      c.fillStyle='rgba(23,27,37,.34)'
      for(let q=0;q<4;q++) {
        const depth=b*random()*.34
        c.fillRect(x+q*a/4,y+b-depth,a/4,depth)
      }
      if(random()<.58) {
        c.fillStyle='rgba(229,221,202,.34)'
        const length = random()*b*.95
        for(let line=0;line<length;line+=4) c.fillRect(x,y+line,a,3.3)
      }
      c.fillStyle= k===1 ? '#b6b4ad' : '#2b3940'
      c.fillRect(x+a/2-1.6,y,3.2,b)
      c.fillRect(x,y+b*.25,a,3)
      c.fillStyle='rgba(0,0,0,.23)'
      c.fillRect(x,y,a,5)
    }
  })
}

function flooring(k, random, width, lamps) {
  return surface(1024,768,(c,w,h)=>{
    c.fillStyle='#553e32'
    c.fillRect(0,0,w,h)
    const a=[96,39,61][k], b=[10,44,64][k]
    for(let row=0;row<h/b;row++) for(let col=-1;col<w/a;col++) {
      const x=col*a + (k===0 ? (row%3)*32 : 0), y=row*b
      c.fillStyle=['#ad7954','#c7ac8a','#baafa1'][k]
      c.fillRect(x,y,a-.5,b-.5)
      c.fillStyle='rgba(48,24,14,'+random()*.21+')'
      c.fillRect(x,y,a,b)
      if(k===0) for(let g=0;g<9;g++){
        c.fillStyle='rgba(48,19,12,.09)'
        c.fillRect(x+random()*34,y+b*random(),random()*56,1)
      }
      if(k===2) {
        c.strokeStyle='rgba(255,236,210,.17)'
        c.beginPath()
        c.moveTo(x,y+b*random())
        c.bezierCurveTo(x+22,y+60*random(),x+30,y+60*random(),x+a,y+60*random())
        c.stroke()
      }
    }
    c.fillStyle='rgba(53,25,16,.39)'
    c.fillRect(0,0,w,h)
    for(const [x,z] of lamps) glow(c,w*(.5-x/width),h*z/17.5,120,146,'#ffe4ab84','#ffc45600')
    for(let j=0;j<7;j++) glow(c,w*(j+.5)/7,0,126,186,'#f6f5eadd','#fff5d200')
    const dark=c.createLinearGradient(0,0,0,h)
    dark.addColorStop(0,'#1e110a73')
    dark.addColorStop(.04,'#1e110a00')
    dark.addColorStop(.92,'#1e110a00')
    dark.addColorStop(1,'#1e110a80')
    c.fillStyle=dark
    c.fillRect(0,0,w,h)
  })
}

function ceiling(k) {
  return surface(768,512,(c,w,h)=>{
    c.fillStyle=['#553829','#99897b','#615049'][k]
    c.fillRect(0,0,w,h)
    for(let j=0;j<5;j++) for(let i=-3;i<=3;i++) {
      glow(c,w/2+i*w*.15,(j+.5)*h/5,105,95,'#ffda9e59','#ffeac000')
    }
    c.fillStyle='#1e191636'
    for(let x=0;x<w;x+=k===0?7:32) c.fillRect(x,0,.85,h)
    for(let y=0;y<h;y+=k===0?128:32) c.fillRect(0,y,w,.7)
    const vignette=c.createLinearGradient(0,0,0,h)
    vignette.addColorStop(0,'#28150883')
    vignette.addColorStop(.13,'#28150800')
    vignette.addColorStop(.89,'#28150800')
    vignette.addColorStop(1,'#28150883')
    c.fillStyle=vignette
    c.fillRect(0,0,w,h)
  })
}

function panelling(k) {
  return surface(1024,256,(c,w,h)=>{
    c.fillStyle=['#927356','#a79687','#72604b'][k]
    c.fillRect(0,0,w,h)
    c.fillStyle=['#563524','#643e2b','#463829'][k]
    c.fillRect(0,191,w,65)
    c.fillStyle='#bf985e'
    c.fillRect(0,189,w,3)
    for(let x=0;x<w;x+=8) {
      c.fillStyle='#22140b4c'
      c.fillRect(x,194,2,62)
    }
    for(let j=0;j<5;j++) {
      const x=(j+.5)*w/5
      glow(c,x,74,148,165,'#ffe9bfe5','#fcbb6e00')
      glow(c,x,10,64,76,'#fff6dc92','#ffa51000')
    }
    c.fillStyle='#38251852'
    c.fillRect(0,0,w,9)
    for(let x=0;x<w;x+=w/5) c.fillRect(x,0,2,190)
  })
}

function rug() {
  return surface(256,320,(c,w,h)=>{
    c.fillStyle='#4d4343'
    c.fillRect(0,0,w,h)
    c.lineWidth=1.5
    c.strokeStyle='#887967'
    for (const inset of [4,8,11]) c.strokeRect(inset,inset,w-2*inset,h-2*inset)
    c.beginPath()
    c.rect(12,12,w-24,h-24)
    c.clip()
    c.strokeStyle='#61595a'
    for(let j=0;j<21;j++) for(let i=0;i<8;i++) {
      c.beginPath()
      c.arc(i*40+(j%2)*20,j*16,21,Math.PI,Math.PI*2)
      c.stroke()
    }
    for(const y of [81,239]) glow(c,128,y,110,57,'#130c08fa','#110a0400')
    glow(c,128,160,55,49,'#160d09ca','#10060300')
  })
}

function peaks(random) {
  return surface(1024,384,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#214764')
    sky.addColorStop(.47,'#f1c391')
    sky.addColorStop(1,'#40637c')
    c.fillStyle=sky
    c.fillRect(0,0,w,h)
    c.beginPath()
    c.fillStyle='#fff5c1'
    c.arc(720,121,58,0,Math.PI*2)
    c.fill()
    for (let layer=0;layer<4;layer++) {
      let noise=0
      for(let x=0;x<w;x++) {
        noise=noise*.965+random()*7-3.5
        const y=146+layer*55+42*Math.sin(x*.013+layer*2)+21*Math.cos(x*.043)+noise
        c.fillStyle=['#8691a2','#476c83','#26485f','#16394b'][layer]
        c.fillRect(x,y,1,h-y)
        if(layer<2 && y<165) {
          c.fillStyle=layer?'#d5d9da':'#ffe9c8'
          c.fillRect(x,y,1,(165-y)*.43+noise*.65+random()*5)
        }
      }
    }
  })
}

function bookSpines(random) {
  return surface(1024,128,(c,w,h)=>{
    c.fillStyle='#392a24'
    c.fillRect(0,0,w,h)
    const colors=['#bb5134','#2a525d','#e2bf68','#eedcc0','#b05843','#faf2dc','#e1d3bd','#3c424c','#7b977b','#a9b9cd']
    let x=0
    while (x<w) {
      const spine=colors[Math.floor(random()*colors.length)]
      const height=78+random()*47
      const series=Math.floor(1+random()**2*6)
      for(let i=0;i<series;i++){
        const a=7+random()*12
        c.fillStyle=spine
        c.fillRect(x,h-height,a-1,height)
        c.fillStyle='rgba(11,9,8,.24)'
        c.fillRect(x,h-height,1.8,height)
        c.fillStyle=random()<.7?'#362e2a':'#f6eddc'
        for(let j=0;j<6;j++) c.fillRect(x+a*.3,h-height+9+j*6,a*.39,random()*5)
        c.fillRect(x,h-17,a-1,4)
        c.fillRect(x,h-10,a-1,1)
        x+=a
      }
    }
  })
}

function chalkboard() {
  return surface(960,320,(c,w,h)=>{
    c.fillStyle='#273530'
    c.fillRect(0,0,w,h)
    c.strokeStyle='#d6c5a3'
    c.strokeRect(9,9,w-18,h-18)
    const menu=[
      ['COFFEE','立山ブレンド    500','水出し珈琲       540','カフェラテ       580'],
      ['TEA','加賀棒茶         480','ダージリン      530','アールグレイ    520'],
      ['SWEETS','チーズケーキ    540','自家製プリン    460','白えびサンド    650']
    ]
    menu.forEach((lines,i)=>lines.forEach((line,j)=>{
      c.font=j?'25px serif':'bold 34px serif'
      c.fillStyle=j?'#efe5c8':'#ecbb6d'
      c.fillText(line,i*317+46,70+j*63)
    }))
  })
}

export function buildShops(world,bases=[]) {
  let seed=501
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const warm = new THREE.MeshBasicMaterial({color:0xffedbd})
  const glazing=surface(128,256,(c,a,b)=>{
    const g=c.createLinearGradient(0,0,22,b)
    g.addColorStop(0,'#bbecff72')
    g.addColorStop(.37,'#aaceda42')
    g.addColorStop(.7,'#84b4c027')
    g.addColorStop(1,'#4263734f')
    c.fillStyle=g
    c.fillRect(0,0,a,b)
  },true)
  const art=peaks(random)
  const spines=bookSpines(random)
  const menu=chalkboard()
  const brass=0xc19352, oak=0xa06a42, walnut=0x5d3725, black=0x2d2926

  properties.forEach((p,k)=>{
    const w=bases[k]===undefined ? world : world.onBase(bases[k])
    const {x:origin,width,h,frame,wall,floors}=p
    const half=width/2, back=17.5, hotel=k===2, cafe=k===0
    const lampPoints=[]
    const shapes=new Map()
    function box(x,y,z,a,b,d,color,cast=false) {
      w.box(origin-x,y,shopFront+z,a,b,d,color,0,cast)
    }
    function solid(x,z,a,d,shade=true) {
      w.solid(origin-x,shopFront+z,a,d)
      if(shade) w.shade(origin-x,shopFront+z,a+.6,d+.6,.6)
    }
    function text(value,x,y,z,a,b,bg,fg='#ffefc7') {
      w.label(value,origin-x,y,shopFront+z,a,b,{bg,fg,rotationY:Math.PI,lit:true})
    }
    // Decorative curved forms share a handful of instanced meshes per building.
    function shape(type,x,y,z,a,b,d,color,rx=0,ry=0,rz=0) {
      if(!shapes.has(type)) shapes.set(type,[])
      const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'))
      const m=new THREE.Matrix4().compose(new THREE.Vector3(origin-x,y,shopFront+z),q,new THREE.Vector3(a,b,d))
      shapes.get(type).push([m,color])
    }
    function round(x,y,z,r,b,color) {
      shape('cylinder',x,y,z,r,b,r,color)
    }
    function plant(x,z,size=1,external=false) {
      const y=.54*size
      shape('pot',x,y/2,z,.34*size,y,.34*size,external?frame:0xd5c7aa)
      round(x,y,z,.305*size,.03,walnut)
      round(x,y+size*.37,z,.027*size,.8*size,0x705331)
      for(let i=0;i<18;i++){
        const angle=i*2.4
        const offset=(.17+random()*.16)*size
        const lean=.4+random()*.97
        shape('leaf',x-Math.sin(angle)*offset,y+(.37+i*.056)*size,z+Math.cos(angle)*offset,
          size*(.08+random()*.06),(.3+random()*.22)*size,.027*size,
          [0x335a32,0x5a7c36,0x6c894a,0x487045][i%4],lean,angle)
      }
      solid(x,z,.57*size,.57*size)
    }
    function pendant(x,z,y,r) {
      lampPoints.push([x,z])
      round(x,(y+h)/2,z,.015,h-y,black)
      round(x,y+.16,z,.038,.21,brass)
      shape('shade',x,y,z,r,.26,r,cafe?0xbe854a:0x413623)
      shape('glow',x,y-.12,z,.89*r,.095,.89*r,0xfff1c8)
    }
    function lowTable(x,z,r,height=.73) {
      round(x,height,z,r,.061,oak)
      round(x,height-.04,z,r*.96,.035,brass)
      round(x,height/2,z,.058,height,black)
      round(x,.067,z,r*.47,.05,black)
      solid(x,z,r*1.75,r*1.75)
    }
    function books(x,z,numRows,count) {
      const length=count*1.8, top=.14+numRows*.365
      solid(x,z,length,.64)
      box(x,top/2,z,length,top,.26,walnut)
      for(let i=0;i<=count;i++) box(x-length/2+1.8*i,top/2,z,.066,top,.66,oak)
      for(let j=0;j<=numRows;j++) box(x,.119+j*.365,z,length,.045,.65,oak)
      for(let i=0;i<count;i++) for(let j=0;j<numRows;j++){
        const a=x-length/2+.9+i*1.8
        const thick=.42+random()*.17
        box(a,.30+j*.365,z,1.75,.327,thick,spines)
      }
    }

    const sign=marque(p,k,false)
    const high=floors*3.45
    const upper=h+1.18
    box(0,upper+high/2,11,width,high,22,elevation(k,floors,random),true)
    for(let i=0;i<=floors;i++){
      box(0,upper+i*3.45,11,width+.19,hotel?.41:.22,22.48,hotel?0x565856:wall,true)
    }
    const divisions = hotel ? 10 : 8
    for(let i=0;i<=divisions;i++){
      if(i%2 && !hotel) continue
      box(-half+i*width/divisions,upper+high/2,-.16,hotel?.31:.24,high,.41,hotel?0xd7cebd:wall,true)
    }
    box(0,upper+high+.38,11,width,.71,22,frame,true)
    box(-3,upper+high+1.42,13,6,2.3,6,wall,true)
    for(let i=0;i<4;i++) box(3+i*1.55,upper+high+1.1,7,1.25,1,2.6,0xa29b8b)
    if(hotel){
      box(0,upper+high+1.55,2,15,2.6,.42,frame,true)
      box(0,upper+high+1.55,1.77,14.85,2.55,.06,sign)
    } else {
      const side=cafe?-1:1
      box(side*(half-.85),upper+5,-.42,1.35,9,.8,frame,true)
      box(side*(half-.85),upper+5,-.845,1.27,8.93,.08,marque(p,k,true))
    }

    // Shell, service core and a glazed shopfront with a permanently open centre bay.
    solid(0,(22+back)/2,width,22-back,false)
    box(0,h/2,(22+back)/2,width,h,22-back,wall,true)
    const woodwork=panelling(k)
    box(0,h/2,back-.025,width-.4,h,.044,woodwork)
    box(0,h+.58,11,width,1.2,22,frame,true)
    box(0,h-.025,8.7,width-.2,.04,17.5,ceiling(k))
    box(0,h+.54,-.24,width+.2,1.3,.58,frame,true)
    box(0,h+.02,-.45,width+.24,.13,.95,brass,true)
    box(0,h+1.17,-.38,width+.24,.08,.82,brass)
    box(0,h+.59,-.586,6.27,1.14,.14,sign)
    const opening=1.77
    for(const side of [-1,1]){
      const edge=side*(half-.21)
      solid(edge,back/2,.42,back,false)
      box(edge,h/2,back/2,.42,h,back,wall,true)
      box(edge-side*.23,h/2,back/2,.038,h,back,woodwork)
      box(edge-side*.22,.14,back/2,.08,.25,back,frame)
      const a=(half-opening)/4
      solid(side*(opening+half)/2,0,half-opening,.27,false)
      box(side*(opening+half)/2,h/2,0,half-opening,h,.035,glazing)
      box(side*(opening+half)/2,.18,0,half-opening,.33,.36,frame)
      for(let i=0;i<=4;i++){
        const sx=side*(opening+i*a-.08)
        const thick=(i===0||i===4||i===2)
        box(sx,h/2,0,thick?.34:.09,h,thick?.48:.17,frame,true)
        if(thick) box(sx,h/2,-.245,.059,h,.025,brass)
      }
      plant(side*2.58,1,hotel?1.47:1.07,true)
      plant(side*(half-1.55),1.85,1.32)
      plant(side*(half-1.8),back-1.8,1.36)
      box(side*(half-.47),2.55,7,.15,2.46,5.66,brass)
      box(side*(half-.57),2.55,7,.06,2.32,5.5,art)
    }
    box(0,3.18,0,width,.15,.24,frame)
    box(0,(3.23+h)/2,0,opening*2,h-3.23,.035,glazing)
    for(let i=-3;i<=3;i++) {
      const x=i*(width-2.6)/6
      box(x,h-.11,8.7,.11,.14,17.4,frame)
      for(let j=0;j<5;j++) {
        round(x,h-.22,1.82+j*3.43,.15,.12,black)
        shape('glow',x,h-.29,1.82+j*3.43,.124,.025,.124,0xffedcc)
      }
    }
    if(cafe){
      // Paneled counter, espresso station, stock shelves and pastry display.
      box(0,1.94,back-.2,18,3.88,.38,frame)
      box(0,2.64,back-.431,5.56,1.87,.1,menu)
      solid(0,back-.43,18,.93)
      box(0,.54,back-.56,18,1.02,1.1,walnut)
      box(0,1.07,back-.56,18,.08,1.12,oak)
      for(const side of [-1,1]){
        for(let i=0;i<3;i++) {
          const y=1.56+i*.72
          box(side*5.96,y,back-.63,5.19,.075,.62,oak)
          box(side*5.96,y-.044,back-.74,4.95,.017,.055,warm)
          for(let j=0;j<13;j++){
            const x=side*5.96+(j-6)*.35
            const a=.24+random()*.18
            round(x,y+a/2+.04,back-.66,.115,a,[0xb37943,0xe9d9b0,0x633e22][j%3])
            round(x,y+a+.05,back-.66,.118,.047,brass)
          }
        }
      }
      solid(0,13.53,15,1.26)
      box(0,.53,13.53,14.86,1,1.12,walnut)
      for(let i=-58;i<=58;i++) box(i*.125,.54,12.95,.086,.88,.065,oak)
      box(0,1.08,13.53,15,.12,1.28,0xdcb880)
      box(0,.21,12.82,14.8,.044,.06,brass)
      box(2.4,1.45,13.52,1.36,.66,.84,0x536b64)
      box(2.4,1.77,13.52,1.39,.076,.86,brass)
      box(2.4,1.39,13.086,1.32,.036,.06,brass)
      text('T A T E Y A M A',2.4,1.58,13.088,.92,.14,p.bg)
      for(let i=0;i<9;i++) round(1.9+i*.125,1.86,13.32,.054,.1,0xf0e7c8)
      box(-4.48,1.56,13.52,3.42,.84,.89,glazing)
      for(let i=0;i<3;i++) {
        box(-4.48,1.16+i*.34,13.52,3.43,.036,.91,brass)
        if(i<2) for(let j=0;j<11;j++){
          const x=-5.83+j*.273
          round(x,1.26+i*.34,13.34,.114,.145,j%2?0xd29d60:0xe7cca6)
          round(x,1.345+i*.34,13.34,.11,.036,j%3?0xded1a4:0x733323)
        }
      }
      for(let i=-3;i<=3;i++) pendant(i*2.08,12.91,2.64,.31)
      for(const side of [-1,1]) {
        const x=side*(half-1.09)
        box(x,.32,7.51,1.36,.58,10.16,frame)
        box(x+side*.46,.91,7.51,.33,.72,10.16,frame)
        solid(x,7.51,1.36,10.16)
        for(let i=0;i<4;i++) {
          const z=3.7+i*2.49
          for(const a of [side*4.55,x-side*1.22]){
            pendant(a,z,2.31,.3)
            lowTable(a,z,.66)
            for(const dir of [-1,1]){
              const b=a===side*4.55 ? a+dir*1.04 : a-side*1.02
              if(dir===1 && a!==side*4.55) continue
              const face=a===side*4.55?dir:-side
              solid(b,z,.53,.56)
              box(b,.5,z,.58,.11,.57,0x506557)
              box(b+face*.254,.78,z,.076,.54,.58,walnut)
              for(const dx of [-.21,.21]) for(const dz of [-.202,.202]) box(b+dx,.24,z+dz,.048,.47,.048,walnut)
              round(a+face*.32,.78,z,.116,.019,0xf1e1bb)
              round(a+face*.32,.84,z,.067,.112,0xf1e1bb)
              round(a+face*.32,.895,z,.06,.01,0x512718)
            }
          }
        }
        plant(side*8.15,8.9,1.1)
      }
    } else if(k===1) {
      const categories=['文 芸','郷 土','旅 行','暮らし','美 術','絵 本']
      for(let i=0;i<6;i++){
        const x=(i-2.5)*3.56
        books(x,back-.42,7,2)
        text(categories[i],x,3.29,back-.58,2.56,.64,p.bg)
      }
      for (const side of [-1,1]) {
        for(let j=0;j<3;j++) {
          const z=5.6+j*3.62
          books(side*6.07,z,4,4)
          box(side*6.07,1.67,z,7.31,.12,.78,walnut)
          const x=side*6.07
          text(categories[j+(side>0?3:0)],x,2.96,z-.21,1.83,.48,'#393e47')
          for(const dir of [-1,1]) box(x+dir*.7,3.77,z-.2,.021,1.17,.021,black)
          lampPoints.push([x,z-1.6])
        }
        if(side===1){
          solid(6,2.58,5.97,1.3)
          box(6,.56,2.58,5.79,1.08,1.15,walnut)
          box(6,1.1,2.58,5.97,.12,1.3,oak)
          box(6,1.39,2.58,.54,.44,.21,black)
          text('お会計   CASHIER',6,.68,1.988,2.2,.47,p.bg)
          plant(9.53,2.61,.85)
        } else {
          solid(-6,2.65,5.6,1.28)
          box(-6,.43,2.65,5.49,.83,1.2,walnut)
          box(-6,.88,2.65,5.6,.08,1.28,oak)
          for(let i=0;i<12;i++) {
            const a=1+Math.floor(random()*6)
            for(let j=0;j<a;j++) {
              box(-8.4+i*.43,.95+j*.047,2.46,.316,.04,.45,0xede6ce)
              box(-8.4+i*.43,.975+j*.047,2.46,.32,.012,.46,[frame,0xb64321,0x3a646c][i%3])
            }
          }
          text('今月のおすすめ',-6,.52,2.026,2.54,.4,p.bg)
        }
        for(let i=0;i<4;i++){
          const z=2.5+i*3.8
          box(side*5.8,3.77,z,7.46,.08,.26,warm)
          for(const x of [-3,3]) box(side*5.8+x,4.04,z,.027,.54,.027,black)
        }
      }
    } else {
      // Double-height hotel lobby, panoramic mountain mural and two lift banks.
      box(0,3,back-.14,16,6,.26,walnut)
      for(let i=-43;i<=43;i++) box(i*.18,3,back-.32,.085,6,.13,oak)
      box(0,3.24,back-.39,12.3,4.64,.12,brass)
      box(0,3.24,back-.47,12.12,4.52,.07,art)
      box(0,2.77,back-.54,4.5,.82,.16,sign)
      solid(0,back-.29,16,.58)
      for(const side of [-1,1]){
        const x=side*10.34
        box(x,1.8,back-.21,3.56,3.61,.37,frame)
        for(const d of [-1,1]) box(x+d*.671,1.5,back-.41,1.31,2.97,.12,0xac9771)
        text('1    ▲',x,3.26,back-.43,.85,.34,'#1e1d1b')
        solid(x,back-.21,3.56,.4)
        plant(side*7.26,14.68,1.72)
      }
      solid(0,13.54,11.48,1.24)
      box(0,.55,13.54,11.28,1.07,1.1,frame)
      box(0,.165,13.54,11.32,.087,1.15,brass)
      box(0,1.13,13.54,11.48,.14,1.24,0xeee0c9)
      box(0,1.025,12.965,11.24,.052,.048,warm)
      text('フロント     RECEPTION',0,.65,12.97,2.74,.38,p.bg)
      for(const x of [-3.5,0,3.5]){
        box(x,1.44,13.57,.058,.49,.047,black)
        box(x,1.6,13.57,.66,.38,.105,black)
        pendant(x,13.54,3.16,.55)
      }
      const carpet=rug()
      for(const side of [-1,1]) {
        for(let i=0;i<2;i++) {
          const x=side*(i?10.68:4.71),z=7.27
          box(x,.053,z,5.36,.032,6.67,carpet)
          for(const dir of [-1,1]){
            solid(x,z+dir*1.65,3.33,1.03)
            box(x,.24,z+dir*1.65,3.31,.41,1.01,walnut)
            for(let j=-1;j<=1;j++){
              box(x+j*.988,.51,z+dir*1.65,.974,.213,.98,0xc0976e)
              box(x+j*.988,.81,z+dir*2.04,.975,.72,.26,0xad7e5b)
            }
            for(const dx of [-1.56,1.56]) box(x+dx,.62,z+dir*1.65,.23,.46,1.08,0xb68360)
          }
          lowTable(x,z,.85,.53)
          round(x,.713,z,.137,.3,0xb5a589)
          for(let n=0;n<6;n++){
            const a=Math.PI*2*n/6
            shape('leaf',x-Math.sin(a)*.13,.96,z+Math.cos(a)*.13,.07,.2,.03,0x648146,.86,a)
          }
          lampPoints.push([x,z])
          for(let j=0;j<9;j++) {
            const ang=j*Math.PI*2/9
            const u=x+Math.cos(ang)*1.2,v=z+Math.sin(ang)*1.2,y=3.21+.77*Math.sin(ang*2)
            round(u,(h+y)/2,v,.013,h-y,brass)
            round(u,y+.31,v,.068,.44,brass)
            shape('glow',u,y,v,.21,.24,.21,0xffefd6)
          }
        }
        plant(side*8,3.4,1.22)
        plant(side*8,10.39,1.06)
      }
    }

    box(0,.012,back/2,width-.39,.017,back,flooring(k,random,width,lampPoints))
    for(const [kind,items] of shapes) {
      const geometry = kind==='leaf' || kind==='glow'
        ? new THREE.SphereGeometry(1,kind==='leaf'?5:8,4)
        : new THREE.CylinderGeometry(kind==='shade'?.33:1,kind==='pot'?.71:1,1,12)
      const material=kind==='glow' ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial()
      const group=new THREE.InstancedMesh(geometry,material,items.length)
      items.forEach(([matrix,color],i)=>{
        group.setMatrixAt(i,matrix)
        group.setColorAt(i,new THREE.Color(color))
      })
      w.add(group)
    }
  })
}
