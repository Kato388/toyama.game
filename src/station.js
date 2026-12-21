import * as THREE from 'three'

// The Shinkansen behind the upper windows, the light across the concourse
// floor and the departure displays are drawn locally at native texture sizes.
function artwork(width, height, paint, repeat = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const text = (str, x, y, size, color, weight = 600) => {
    ctx.font = weight + ' ' + size + 'px "Noto Sans JP","Yu Gothic",sans-serif'
    ctx.fillStyle = color
    ctx.fillText(str, x, y)
  }
  const gradient = (x, y, w, h, ...colors) => {
    const fill = ctx.createLinearGradient(x, y, x, y+h)
    colors.forEach((color, i) => fill.addColorStop(i/(colors.length-1), color))
    rect(x, y, w, h, fill)
  }
  let seed = 2003
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  paint({ctx, rect, text, gradient, rnd})
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = THREE.RepeatWrapping
  map.repeat.x = repeat
  map.anisotropy = 4
  return map
}

function carriage() {
  return artwork(1792, 256, ({ctx, rect, gradient, text}) => {
    gradient(0, 0, 1792, 256, '#36506b','#8da4aa','#cad5d0','#b0bdbe','#58727d')
    rect(0, 24, 1792, 24, '#225186')
    rect(0, 48, 1792, 7, '#d19a62')
    rect(0, 140, 1792, 12, '#b27956')
    rect(0, 152, 1792, 4, '#15507d')
    for (let i = 0; i < 18; i++) {
      const x = 191 + i * 80
      ctx.beginPath()
      ctx.roundRect(x, 78, 55, 48, 10)
      ctx.fillStyle = '#344652'
      ctx.fill()
      gradient(x + 6, 83, 43, 37, '#17202b','#294452','#192938')
      rect(x+9, 116, 38, 3, '#857e68')
    }
    for (const x of [40,1660]) {
      ctx.strokeStyle = '#536875'
      ctx.lineWidth = 3
      ctx.strokeRect(x, 65, 83, 177)
      rect(x+26, 79, 34, 59, '#1e2e3e')
      rect(x+7, 224, 70, 8, '#c3ad7a')
    }
    rect(0, 0, 16, 256, '#112026')
    rect(126, 70, 25, 24, '#24598b')
    text('7', 133, 89, 18, '#eee')
  }, 4)
}

// Angle-dependent skyline reflections. Keeping the glazing separate from
// the beams and train gives a real parallax effect from the plaza.
function glazing() {
  const skyline = artwork(2048, 512, ({rect, gradient, rnd}) => {
    gradient(0,0,2048,512,'#336ca2','#8abbd6','#c3d8df','#fff1d0')
    for (let i=0; i<40; i++) {
      const x = 52*i
      const y = 335 + Math.floor(rnd()*126)
      const w = 20 + rnd()*69
      rect(x+6, y-10, w/2, 12, '#425563')
      rect(x, y, w, 512-y, rnd()>.5 ? '#3b5563' : '#405262')
      for (let j=y+4; j<512; j+=8) {
        rect(x+1, j, w-3, 4, rnd()<.9 ? '#2c4350' : '#848885')
        for (let k=1; k<w-6; k+=9) rect(x+k, j, 1, 4, '#6a7d82')
      }
    }
  })
  return new THREE.ShaderMaterial({
    uniforms: {skyline: {value:skyline}},
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vPosition;
      varying vec3 vNormal;
      void main() {
        vec4 pos = modelMatrix * vec4(position,1.);
        vPosition = pos.xyz;
        vNormal = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * pos;
      }`,
    fragmentShader: `
      uniform sampler2D skyline;
      varying vec3 vPosition;
      varying vec3 vNormal;
      void main() {
        vec3 V = normalize(vPosition-cameraPosition);
        float pane = fract(sin(floor(vPosition.x/1.6)*75.62)*824.5);
        float u = V.x*.38 + .5 + pane*.003;
        float v = clamp(V.y*1.26 + .05, .01, .99);
        vec3 reflected = texture2D(skyline, vec2(u,v)).rgb;
        float fresnel = pow(1.-abs(dot(V, normalize(vNormal))), 2.);
        gl_FragColor = vec4(reflected*.63 + vec3(.017,.036,.052), .36+.4*fresnel + pane*.06);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

function floorTiles() {
  return artwork(768, 2048, ({ctx, rect, gradient, rnd}) => {
    rect(0,0,768,2048,'#433f3a')
    for (let i = 0; i <= 768; i += 32) {
      for (let j = 0; j <= 2048; j += 32) {
        const t = Math.floor(80+rnd()*18) + (i%224 === 0 ? 16 : 0)
        rect(i,j,31.45,31.45,'rgb('+t+','+(t-4)+','+(t-9)+')')
        rect(i,j,31,0.45,'#cfbda522')
      }
    }
    for (let i=0; i<45000; i++) rect(rnd()*768,rnd()*2048,1,1,rnd()>.5 ? '#00000022' : '#ffffff22')
    const spot = (x,y,w,h,color) => {
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(w,h)
      const g = ctx.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0, color)
      g.addColorStop(1, 'transparent')
      rect(-1,-1,2,2,g)
      ctx.restore()
    }
    for (let y=95; y<2048; y+=172) {
      for (const x of [30, 180, 280, 476, 580, 730]) {
        spot(x,y,103,158,'#ffc47824')
        spot(x,y,8,97,'#fff3d222')
      }
    }
    gradient(0,0,768,2048,'#fff5d990','#fff5d900','#fff5d900','#fff5d900','#deecff85')
    for (let y=0; y<2048; y+=8) rect(0,y,768,2,'#fffbf50a')
    spot(380,1940,170,600,'#fffaed1e')
  })
}

function services() {
  return artwork(1024, 352, ({text,rect}) => {
    rect(0,0,1024,352,'#101920')
    rect(0,0,1024,70,'#263947')
    rect(0,0,18,70,'#3189bd')
    text('新幹線 のりば',38,48,39,'#fff')
    text('Shinkansen',345,48,26,'#ebefee')
    text('発車ご案内   Departures',657,45,26,'#fff')
    const services = [
      ['16:07','はくたか    570','東京','Tokyo','12'],
      ['16:18','つるぎ        25','敦賀','Tsuruga','13'],
      ['16:24','かがやき  510','東京','Tokyo','11'],
      ['16:32','はくたか    563','金沢','Kanazawa','14'],
    ]
    services.forEach(([time,name,ja,en,track],i) => {
      const y = 121+i*66
      rect(0,y+13,1024,1,'#42545a')
      rect(186,y-44,300,55,['#873a3d','#126452','#254c99','#873a3d'][i])
      text(time,24,y,42,'#ffe6af')
      text(name,197,y,36,'white')
      text(ja,530,y,40,'#ffb34f')
      text(en,655,y,28,'#ffb34f')
      text(track,921,y,42,'#7ffebb')
    })
    for (let i=76; i<352; i+=4) rect(0,i,1024,1,'#0e151823')
  })
}

function storeGlass() {
  return artwork(1024, 512, ({rect,rnd,gradient,text}) => {
    gradient(0,0,1024,512,'#2e3338','#765d49','#d29655','#80574a','#11212d')
    for (let j=0; j<5; j++) {
      const y = 12+j*29
      for (let i=0; i<5; i++) rect(i*220+60,y,120-j*10,7-j*.68,'#fff4c4')
    }
    for (let i=0; i<6; i++) {
      const x = i*186
      gradient(x,156,165,245,'#5e4230','#806650','#3b281f')
      rect(x+12,169,146,29,'#e8d599')
      for (let j=0; j<4; j++) {
        const y = 242+j*49
        for(let k=0;k<10;k++) {
          const h = 19+rnd()*20
          rect(x+5+k*16,y-h,14,h,['#e5c371','#c6754e','#d8d3c3','#8d3432','#89a394'][Math.floor(rnd()*5)])
          rect(x+6+k*16,y-15,12,5,'#efe6bc')
        }
        rect(x,y,165,9,'#4a322a')
        rect(x,y,165,3,'#e9c384')
      }
    }
    for(let j=0;j<4;j++){
      const x=36+j*245
      gradient(x,91,179,89,j%2===0 ? '#b93b2e' : '#363e3d', '#463833')
      text(['ますの寿し','白えび','銘菓','北陸'][j],x+18,147,30,'#faeadb')
    }
    gradient(0,0,1024,512,'#22547099','#36516255','#162e3b55')
    for(let x=0;x<1024;x+=64) rect(x,0,9+32*rnd(),512,'#8bc9e311')
  })
}

export function buildStation(w) {
  const b = (...args) => w.box(...args)
  const sign = (...args) => w.label(...args)
  const plane = new THREE.PlaneGeometry()
  const braces = [-1,1].map(s => new THREE.BoxGeometry(.19,4.83,.15).rotateZ(-s*.87))
  function panel(x,y,z,width,height,material,angle=0,flat=false) {
    if (!material.isShaderMaterial) {
      w.instance(plane,material,x,y,z,width,height,1,angle,false,flat ? -Math.PI/2 : 0)
      return
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height),material)
    mesh.position.set(x,y,z)
    mesh.rotation.y=angle
    if(flat) mesh.rotation.x=-Math.PI/2
    w.add(mesh)
  }
  function solid(x,z,width,depth,height,color) {
    w.solid(x,z,width,depth)
    b(x,height/2,z,width,height,depth,color)
    w.shade(x,z,width+.55,depth+.55,.42)
  }
  const ivory = 0xd8d7d1, frame=0xa7afb0, iron=0x384650, shadow=0x182734
  const brass = 0xc6a577, wood = 0x775343, gold = 0xe8ae35
  const emissive = color => new THREE.MeshBasicMaterial({color})
  const lamp = emissive(0xffefbf), whiteLamp = emissive(0xfffcf1)
  const blue = emissive(0x30c6fd), ok = emissive(0x42f6a6)
  const glass = glazing()
  const train = new THREE.MeshBasicMaterial({map: carriage()})
  const display = new THREE.MeshBasicMaterial({map: services()})
  const storefront = new THREE.MeshBasicMaterial({map: storeGlass()})
  const floor = new THREE.MeshBasicMaterial({map: floorTiles()})

  // Track deck, elevated platforms, narrow service wings and main roof.
  b(0,8.55,-29,152,4.3,58,0xb9b8b2)
  b(0,15.05,-29,152,9.2,48,0x1b2731)
  b(0,20.25,-29,152,2.1,58.3,ivory)
  b(0,21.42,-29,152.4,.24,58.55,frame)
  for (const x of [-62,62]) b(x,15,-29,28,9,58,ivory)
  for (const x of [-38,-15,8,31]) {
    b(x,22,-6,3.5,1.2,3,0xb3b4b3)
    b(x,22,-4.49,3,.69,.04,iron)
    b(x,22.67,-6,3.58,.14,3.2,ivory)
    for(let i=-5;i<=5;i++) b(x+i*.27,22,-4.4,.05,.7,.05,frame)
  }

  // South and north glazed elevations. Local positive z goes outdoors.
  for (const dir of [1,-1]) {
    const face = dir===1 ? 0 : -58
    const angle = dir===1 ? 0 : Math.PI
    const z = n => face+dir*n
    const trim = (x,y,d,width,height,depth,color,cast=true) => b(x,y,z(d),width,height,depth,color,0,cast)
    const name = (text,x,y,d,width,height,fg,opts={}) => sign(text,x,y,z(d),width,height,{rotationY:angle,bg:'transparent',fg, ...opts})

    // Structural depth behind the curtain wall
    trim(0,12.36,-3.69,96,3.65,2.45,0x708895)
    panel(0,12.66,z(-2.44),96,3.15,train,angle)
    trim(0,10.97,-2.42,96,.25,.17,iron)
    trim(0,10.92,-.35,96,.46,.44,0x627682)
    for (let i=-5; i<=5; i++) {
      const x = i*8
      trim(x,14.95,-1.6,.37,8.52,.48,0x84969c)
      for (const [index,s] of [-1,1].entries()) {
        w.instance(braces[index],0x687b81,x+s*1.83,17.43,z(-1.6),1,1,1,0,false)
      }
    }
    for (let i=-14;i<=14;i++) {
      trim(i*3.2,18.65,-2.4,.7,.1,1.5,lamp,false)
      trim(i*3.2,17.55,-4.25,.54,.1,.45,whiteLamp,false)
    }
    panel(0,14.95,z(.01),96,8.5,glass,angle)
    for (let i=-30; i<=30; i++) {
      trim(i*1.6,14.96,.12,i%5===0 ? .145 : .09,8.56,.22,frame)
      trim(i*1.6,14.96,.236,.046,8.56,.018,ivory,false)
    }
    for (const y of [10.7,14.27,19.15]) trim(0,y,.11,96,.105,.27,frame)
    for (const x of [-71,-66,-61,-56,-51,51,56,61,66,71]) {
      trim(x,14.75,.033,1.45,6.93,.08,iron)
      trim(x,14.75,.125,.058,6.92,.07,ivory,false)
      for (let i=-2; i<=2; i++) trim(x,14.75+i*1.26,.124,1.45,.06,.08,frame,false)
    }
    for(let i=-47;i<=47;i++) {
      trim(i*1.6,8.5,.015,.018,4.16,.03,0x9c9f9a,false)
      trim(i*1.6,20.25,.164,.018,2.05,.03,0xacaca7,false)
      if(i%2===0) trim(i*1.6,10.12,.25,.047,.55,.42,frame)
    }
    for (const y of [6.52,7.91,9.33,10.6]) trim(0,y,.017,152,.018,.04,0xa7a7a5,false)
    trim(0,10.53,.36,152,.15,1.28,frame)
    trim(0,10.55,.97,152,.12,.16,ivory)
    trim(0,19.34,.4,152,.11,1.1,frame)
    trim(0,19.86,.18,152,.072,.43,ivory)
    trim(0,6.43,.14,152,.14,.49,frame)
    trim(0,6.35,.14,152,.05,.46,iron)

    // Double signage with a cast-offset dark return for the raised letters.
    const raised = (str,x,y,width,height,fg,opts) => {
      name(str,x+.07,y-.07,.16,width,height,'#686965',opts)
      name(str,x,y,.25,width,height,fg,opts)
    }
    raised('JR',-10.1*dir,8.55,3.15,2.57,'#0073b9',{weight:900,font:'Arial, sans-serif'})
    raised('富 山 駅',-4.45*dir,8.55,7.94,2.43,'#1a2630',{weight:900,spacing:.11})
    raised('TOYAMA STATION',4.8*dir,8.35,9.66,1.47,'#202d34',{weight:800,font:'Arial, sans-serif'})
    name('あいの風',11.82*dir,8.93,.22,3.12,.79,'#187ec2',{weight:800})
    name('とやま鉄道',11.82*dir,8.14,.22,3.12,.79,'#167a5f',{weight:800})

    // Laminated canopy. The underside stays above the tram's loading gauge.
    trim(0,6.88,1.92,39,.16,4,0x637279)
    trim(0,6.83,3.87,39.18,.36,.21,0x48535b)
    trim(0,6.98,3.95,39.2,.07,.13,frame)
    trim(0,6.71,2.01,39,.047,3.76,0xbbc4bd)
    for (let i=-11; i<=11; i++) {
      trim(i*1.7,6.66,1.95,.084,.24,3.84,iron)
      trim(i*1.7,7.045,1.95,.084,.08,3.84,iron)
      if(i%2===0) trim(i*1.7+.85,6.65,2.9,.43,.046,.32,lamp,false)
    }

    // Glazed transom and fully open concourse entrance.
    trim(.15,5.55,-.49,20.45,1.6,.3,0x2d4450)
    trim(.15,4.77,-.45,20.57,.21,.47,frame)
    for(let i=-7; i<=7; i++) trim(.12+i*1.35,5.56,-.3,.059,1.58,.12,frame)
    for (const x of [-9.75,-4.95,4.95,9.75]) {
      solid(x,z(-.52),.39,.46,4.77,frame)
      trim(x,.18,-.53,.41,.38,.48,iron)
    }
    for (const x of [-7.35,7.35]) {
      trim(x,4,-.52,4.56,1.34,.13,0x354956)
      trim(x,3.34,-.52,4.6,.11,.32,frame)
      trim(x,3.24,-.52,3.1,.053,.14,lamp,false)
      trim(x,4,-.445,.062,1.3,.04,frame,false)
    }

    // Recessed ground-level shops and tiled service piers.
    const rows = [[-55,42,6],[43.5,65,7]]
    for (const [center,width,count] of rows) {
      const bay = width/count
      const names = dir===1 ? ['駅弁','とやま銘菓','おみやげ処','きときと市場','TOYAMA  MARCHE','とやマルシェ','Clarté','珈琲とパン','白えび亭','富山湾鮨','菓子舗','TRAVEL','駅レンタカー']
                             : ['手みやげ','北陸銘菓','とやまの器','TOYAMA  MARCHE','駅のおみやげ','お弁当','Clarté','Café','越中料理','富山みやげ','ほたるいか','JR  WEST','観光案内']
      for(let i=0;i<count;i++) {
        const x = center-width/2+bay*(i+.5)
        const key = i+(center<0?0:6)
        panel(x,1.87,z(-1.765),bay-.1,3.53,storefront,angle)
        trim(x,4.29,-1.43,bay-.07,1.28,.8,[wood,iron,0x855737,0x83513a][key%4])
        trim(x,3.63,-1.06,bay-.08,.052,.093,lamp,false)
        name(names[key],x,4.31,-.98,Math.min(names[key].length*.65,bay-.9),.75,'#fff4dc',{weight:600})
        trim(x,5.67,-1.67,bay,1.44,.19,0x253847)
        trim(x,.14,-1.62,bay,.26,.25,iron)
        trim(x,.94,-1.65,bay,.076,.17,frame,false)
        for(let j=-3;j<=3;j++){
          trim(x+j*bay/7,1.97,-1.66,.076,3.36,.12,iron,false)
          trim(x+j*bay/7,5.67,-1.55,.076,1.44,.12,frame,false)
        }
        const px=x-bay/2
        solid(px,z(-.87),.72,.85,6.35,ivory)
        trim(px,.21,-.86,.76,.42,.9,0x82858a)
      }
    }
  }

  // Concourse plan. The eastern side has a recessed paid-area vestibule.
  solid(-55,-29,42,54.4,6.45,0x404951)
  solid(50,-29,52,54.4,6.45,0x675548)
  solid(17.5,-7.9,13,12.2,6.45,wood)
  solid(17.5,-41.1,13,30.2,6.45,wood)
  panel(.25,.0175,-29,21.5,58,floor,0,true)
  panel(-16.75,.0175,-29,12.5,58,floor,0,true)
  b(-16.75,6.35,-29,12.5,.13,58,0x55463e)
  for(let i=0;i<30;i++) b(-22.4+i*.4,6.23,-29,.087,.13,57.8,0x977453,0,false)
  for(const z of [-5,-16,-27,-38,-49]) {
    for(const x of [-20,-16,-12]) b(x,6.06,z,.16,.085,8,lamp,0,false)
    for(const x of [-21.8,-11.1]) {
      solid(x,z,.58,.63,6.39,frame)
      b(x,1.45,z,.6,.19,.66,0x318588)
      b(x,.18,z,.63,.36,.68,iron)
    }
    b(-16.4,5.3,z,9.9,.64,.22,iron)
    for(const s of [1,-1]) sign(s===1?'← 市内電車   Tram':'新幹線   JR  →',-16.4,5.3,z+.12*s,5,.56,{rotationY:s>0?0:Math.PI,bg:'#186271'})
  }
  panel(17.5,.0175,-20,13,12,floor,0,true)
  b(.25,6.35,-29,21.5,.13,58,0x55463e)
  b(17.5,6.35,-20,13,.13,12,0x4e5150)
  for(let x=-10;x<=10;x+=.4) b(x,6.23,-29,.087,.13,57.8,0x977453,0,false)
  for (let i=0;i<11;i++) {
    const z=-4-i*5
    b(.25,6.11,z,21.5,.15,.15,iron,0,false)
    for(const x of [-8,-4,-1.7,1.7,4,8]) {
      b(x,6.04,z,.19,.1,3.7,lamp,0,false)
      b(x,6.016,z,.086,.079,3.64,whiteLamp,0,false)
    }
  }
  for(const z of [-7,-17,-27,-37,-47,-54]) {
    for(const x of [-8.4,8.4]) {
      solid(x,z,.87,.87,6.43,0xafa89e)
      b(x,.32,z,.94,.64,.94,0x565452)
      b(x,4.76,z,.95,2.94,.95,wood)
      b(x,3.31,z,1.01,.072,1.01,lamp,0,false)
      b(x,2.56,z,.92,.18,.92,x<0?0x3ca997:0x3b89b9)
    }
  }

  // Guidance paving includes longitudinal bars and junction dots.
  const paving = (x,z,length,across=false) => {
    b(x,.024,z,across?length:.36,.01,across?.36:length,gold,0,false)
    for(const d of [-.12,-.04,.04,.12]) b(x+(across?0:d),.031,z+(across?d:0),across?length:.027,.005,across?.027:length,0xffca52,0,false)
  }
  paving(0,-29,58)
  for(const [x,z,length] of [[4.76,-20,9.16],[-11.6,-31,22.84],[4.65,-9,8.94]]) {
    paving(x,z,length,true)
    b(0,.035,z,.59,.006,.59,gold,0,false)
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) b(i*.11,.04,z+j*.11,.049,.006,.049,0xffcc58,0,false)
  }

  // Bilingual overhead wayfinding in both directions.
  for (const z of [-5.6,-29,-52.4]) {
    for (const x of [-3.1,3.1]) b(x,5.1,z,.034,1.97,.034,iron)
    b(0,3.74,z,9.24,1.02,.29,shadow)
    for (const s of [1,-1]) {
      const opts={rotationY:s===1 ? 0 : Math.PI, bg:'#172733',fg:'#fff7df'}
      sign(s===1 ? '↑  北口   North Exit' : '↑  南口   South Exit',0,3.75,z+s*.153,2.96,.91,{...opts,bg:'#f4be4a',fg:'#1d2530'})
      sign(s===1 ? '←  市内電車   Tram' : '市内電車   Tram  →',-3.04,3.75,z+s*.153,2.98,.91,opts)
      sign(s===1 ? '新幹線   JR  →' : '←  新幹線   JR',3.04,3.75,z+s*.153,2.98,.91,{...opts,bg:'#134970'})
    }
    b(0,3.2,z,8.82,.063,.15,whiteLamp,0,false)
  }

  // Ticket hall with a recessed platform entrance, illuminated gates,
  // tactile paving and a split-flap-style electronic departures display.
  const west = -Math.PI/2
  const railSign = (str,x,y,z,width,height,bg='#172636',fg='#fffaee') =>
    sign(str,x,y,z,width,height,{bg,fg,rotationY:west})
  for(let i=0;i<=7;i++){
    const z=-24.76+i*1.36
    solid(12.87,z,2.52,.37,.91,0x929b9e)
    b(12.87,.19,z,2.55,.09,.39,iron)
    b(12.87,.96,z,2.6,.12,.39,shadow)
    b(11.54,.6,z,.17,.83,.38,iron)
    b(11.445,.79,z,.03,.065,.29,ok,0,false)
    b(11.445,.39,z,.028,.13,.13,ok,0,false)
    b(11.95,1.048,z,.3,.057,.28,blue,0,false)
    b(12.35,1.05,z,.31,.064,.3,iron,0,false)
    b(12.34,1.095,z,.24,.03,.22,ok,0,false)
    b(13.72,1.055,z,.39,.085,.35,iron,0,false)
    b(13.7,1.1,z,.22,.04,.26,brass,0,false)
  }
  for(const z of [-25.35,-14.65]) solid(12.9,z,.46,1.13,2.85,iron)
  b(11.25,3.14,-20,.6,.91,12,iron)
  railSign('新幹線 のりば    Shinkansen',10.91,3.14,-20,8.2,.85,'#104278')
  for(const [z,n] of [[-25, '11・12'],[-15,'13・14']]) railSign(n,10.91,3.14,z,1.69,.84)
  b(11.25,2.65,-20,.53,.07,11.8,lamp,0,false)
  b(11.25,4.97,-20,.6,2.75,12,wood)
  for(let i=0;i<12;i++) b(10.94,3.68+i*.227,-20,.049,.05,12,iron,0,false)
  for (const z of [-22.87,-17.13]) {
    b(10.76,4.84,z,.37,1.94,5.53,iron)
    panel(10.561,4.84,z,5.31,1.83,display,west)
  }
  for(const x of [14,17,20,23]) b(x,6.12,-20,.27,.12,11,whiteLamp,0,false)
  for(let i=0;i<15;i++){
    const h=.2*(i+1)
    b(18.28+.39*i,h*.5,-20,.39,h,8,i%2===0?frame:0x8d9193)
    b(18.06+.39*i,h,-20,.055,.055,8,0xb8ad74)
  }
  w.solid(21,-20,6,8)
  b(23.96,4.73,-20,.15,3.31,8,shadow)
  railSign('↑    11   12   |    13   14    ↑',23.84,4.87,-20,6.1,.73,'#105b86')

  const menu = new THREE.MeshBasicMaterial({map:artwork(384,240,({rect,text})=>{
    rect(0,0,384,240,'#effafb')
    rect(0,0,384,48,'#03626f')
    text('きっぷをお選びください',13,36,25,'#fff')
    const lines = ['新幹線','乗車券','金沢','東京','新高岡','長野']
    for(let i=0;i<6;i++) {
      const x=i%3*124+6, y=54+Math.floor(i/3)*83
      rect(x,y,118,76,i%2===0?'#9cd2cb':'#65bae9')
      text(lines[i],x+15,y+47,26,'#123e42')
    }
  })})
  b(10.83,2.58,-8.7,.59,.77,8.72,iron)
  railSign('きっぷうりば     Tickets',10.515,2.58,-8.7,8.69,.75,'#17614c')
  b(10.62,2.15,-8.7,.5,.077,8.65,whiteLamp,0,false)
  for(let i=0;i<5;i++) {
    const z=-11.84+i*1.57
    solid(10.49,z,.98,1.54,2.1,0xbbbbb1)
    b(9.95,.43,z,.17,1.07,1.48,0x176658)
    b(9.94,1.51,z,.15,.96,1.4,0x25313a)
    panel(9.85,1.54,z,.95,.59,menu,west)
    b(9.84,1.01,z,.41,.09,1.49,frame)
    b(9.845,.78,z-.32,.084,.23,.51,shadow)
    b(9.794,.77,z-.32,.025,.05,.43,ok,0,false)
    b(9.83,.79,z+.37,.085,.22,.43,iron)
    b(9.77,.77,z+.37,.044,.052,.36,blue,0,false)
  }

  // Small station retail bays along the edge of the platforms.
  const retail = (x,z,width,name,direction) => {
    const depth = offset => x+offset*direction
    const angle = Math.PI/2*direction
    panel(depth(.03),1.69,z,width-.08,3.31,storefront,angle)
    b(depth(.2),3.87,z,.46,1.04,width,iron)
    b(depth(.38),3.32,z,.19,.067,width-.17,lamp,0,false)
    sign(name,depth(.455),3.86,z,width*.8,.79,{rotationY:angle,bg:'#374047',fg:'#fff3d1'})
    b(depth(.1),.14,z,.21,.3,width,frame)
    b(depth(.1),.92,z,.13,.084,width,frame)
    for(let j=-3;j<=3;j++) {
      b(depth(.11),1.7,z+j*width/7,.18,3.35,.069,iron,0,false)
      b(depth(.08),5.41,z+j*width/7,.07,1.97,.13,wood,0,false)
    }
    b(depth(.14),3.19,z+width*.5,.3,6.38,.23,frame)
    w.shade(depth(.11),z,.93,width,.4)
  }
  const shops = ['富山みやげ','白えび亭','甘味処','ますの寿し','北陸銘菓','とやま市場']
  shops.forEach((name,i) => retail(-34,-51.5+9*i,9,name,1))
  ;['観光案内所   Information','駅弁   Bento','富山の銘菓','越中料理'].forEach(
    (name,i) => retail(11,-52.4+7.4*i,7.4,name,-1)
  )

  // Timber benches and side tables near the tram interchange.
  for(const x of [-5.9,5.9]) {
    for (const z of [-12,-36,-46]) {
      w.solid(x,z,1.22,3.4)
      w.shade(x,z,2.05,4.13,.7)
      for(const d of [-1.25,1.25]) b(x,.22,z+d,1.09,.44,.093,iron)
      for(let i=-4;i<=4;i++) b(x+i*.14,.46,z,.123,.086,3.4,0xb78450)
      for(let i=0;i<4;i++) b(x,.55+i*.127,z,.11,.11,3.4,0xc08e5b)
      for(const d of [-1.57,0,1.57]){
        b(x,.72,z+d,.061,.53,.058,iron)
        b(x,.67,z+d,1.06,.059,.04,iron)
      }
    }
  }
}
