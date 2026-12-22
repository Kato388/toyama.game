// Moving objects have separate, soft contact shadows. They can share the
// station's cached shadow map as receivers without rebaking it every frame.
import * as THREE from 'three'

const { sin, cos, PI } = Math
const walkerScale = new THREE.Vector3()
const both = [-1, 1]

// Join closed horizontal profiles, e.g. a shoulder line and a waist line.
// Each row is [elevation, half-width, half-depth, offset along the travel axis].
function loft(rows, power = 1, n = 10) {
  const points = [], indices = []
  const curve = v => Math.sign(v) * Math.abs(v) ** power
  rows.forEach(([y, x, z, dz = 0], j) => {
    for (let i = 0; i < n; i++) {
      const t = 2 * PI * i / n
      points.push(x * curve(sin(t)), y, dz + z * curve(cos(t)))
      if (j === 0) continue
      const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n
      indices.push(a, b, a+n, b, b+n, a+n)
    }
  })
  const top = points.length / 3 - n
  for (let i = 1; i < n-1; i++) indices.push(0,i+1,i,top,top+i,top+i+1)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function batches(world) {
  const pose = new THREE.Object3D(), matrix = new THREE.Matrix4()
  const draws = []
  const cloth = new THREE.MeshStandardMaterial({ roughness: .82 })
  function batch(geometry, count, material = cloth) {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.receiveShadow = !material.transparent
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    world.add(mesh)
    let cursor = 0, first = true
    draws.push(() => {
      mesh.count = cursor
      mesh.instanceMatrix.needsUpdate = true
      cursor = 0
      first = false
    })
    return (parent, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      pose.position.set(x, y, z)
      pose.scale.set(sx, sy, sz)
      pose.rotation.set(rx, ry, rz)
      pose.updateMatrix()
      matrix.multiplyMatrices(parent, pose.matrix)
      mesh.setMatrixAt(cursor, matrix)
      if (first && color !== null) mesh.setColorAt(cursor, new THREE.Color(color))
      cursor++
    }
  }
  function flush() { for (const update of draws) update() }
  return { batch, flush }
}

function shadowBatch(batch) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  const g = ctx.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0, 'rgba(15, 12, 18, .75)')
  g.addColorStop(.51, 'rgba(22, 22, 30, .5)')
  g.addColorStop(1, 'rgba(30, 32, 38, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0,0,96,96)
  const mat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1
  })
  return batch(new THREE.PlaneGeometry(1,1).rotateX(-PI/2), 180, mat)
}

// Uniform speed on the straight portions, a round U-turn on either end.
// A route's local +Z points toward its second endpoint.
function route(ax, az, bx, bz, r, speed, start) {
  const len = Math.hypot(bx-ax, bz-az), arc = PI*r
  const yaw = Math.atan2(bx-ax, bz-az)
  const turn = new THREE.Matrix4()
  return (t, root, size) => {
    const s = (t*speed + start) % (2*(len+arc))
    const d = s % (len+arc), reverse = s >= len+arc
    const a = Math.max(d-len, 0) / r
    const z = Math.min(d, len) + r*sin(a)
    root.makeRotationY(yaw).setPosition(ax, 0, az)
    root.multiply(turn.makeRotationY(a + (reverse ? PI : 0))
      .setPosition((reverse ? 1 : -1)*r*cos(a), 0, reverse ? len-z : z))
    root.scale(walkerScale.setScalar(size))
  }
}

// [start X/Z, end X/Z, turn radius, m/s, offset, outfit, stature]
const commuters = [
  [0,-60,0,53,.82,1.3,84,0,1.02], [0,-60,0,53,1.52,1.2,124,3,.94],
  [0,-60,0,53,1.57,1.35,67,2,.99], [0,-60,0,53,.8,1.25,174,1,.95],
  [0,-60,0,53,.9,1.42,222,5,1.04], [0,-60,0,53,1.5,1.29,38,4,.96],
  [-7,8,21,8,.65,1.37,18,5,.98], [-7,8,21,8,.66,1.36,58,0,1.04],
  [-7,8,21,8,.55,1.15,5,1,.95], [-7,8,21,8,.6,1.29,78,4,.96],
  [-6,12,47,12,.58,1.22,26,3,.96], [-6,12,47,12,.72,1.35,95,2,1.03],
  [-49,38,-35,38,.74,1.19,15,1,.95], [-49,38,-35,38,.61,1.44,36,5,1.03],
  [-74,119,-25,119,.52,1.15,18,3,.96], [-74,119,-25,119,.72,1.28,77,2,1.04],
  [-3,119,53,119,.59,1.24,111,4,.95], [-3,119,53,119,.66,1.45,40,0,1.01],
  [-8,-64,32,-64,.71,1.36,12,2,1.01], [-8,-64,32,-64,.75,1.22,62,1,.96],
  [-59,-64,-35,-64,.6,1.25,4,0,1.03]
]

// Shirt, trousers, footwear, bag, hair
const outfits = [
  [0xeeeef3,0x273345,0x221f1e,0x412d21,0x201c19],
  [0xc99274,0x424458,0xe6e0ce,0xb97748,0x473026],
  [0x3d655e,0xc1ac90,0x3c322b,0x273340,0x1e1a17],
  [0xfff0dc,0x91623f,0x37271c,0x633e2c,0x241916],
  [0x889cad,0x254052,0xf6f3ec,0xb99a76,0x392920],
  [0xc9dbea,0x394049,0x34231d,0x242933,0x1d1917]
]
const skinTones = [0xe3aa84,0xeab894,0xd49a77,0xe4b594,0xdba37f]

function people(batch, shadow, groundAt) {
  const n = commuters.length
  const ball = batch(new THREE.SphereGeometry(.5, 9, 6), 27*n)
  const box = batch(new THREE.BoxGeometry(), 27*n)
  const torso = batch(loft([
    [.028,.178,.122],[.095,.169,.119],[.23,.15,.108],
    [.389,.18,.124],[.465,.191,.109],[.502,.165,.09],[.542,.065,.071]
  ],.79), n)
  const face = batch(loft([
    [0,.033,.046,.04],[.046,.071,.079,.019],[.113,.086,.096,.004],
    [.158,.085,.097,.001],[.219,.065,.079],[.231,.029,.04]
  ],.85), n)
  const sleeve = batch(loft([[-.326,.048,.048],[-.15,.057,.062],[-.04,.065,.066],
    [.026,.057,.057],[.055,.028,.03]]), 2*n)
  const thigh = batch(loft([[-.462,.066,.067],[-.39,.072,.076],[-.16,.09,.095],
    [.03,.091,.099],[.049,.071,.081]]), 2*n)
  const shin = batch(loft([[-.435,.063,.075],[-.374,.059,.069],[-.178,.069,.081],
    [-.046,.064,.068],[.03,.06,.067]]), 2*n)
  const shoe = batch(loft([[0,.06,.132,.055],[.038,.061,.135,.055],
    [.064,.058,.128,.049],[.105,.051,.074,-.004]],.64), 2*n)
  const root = new THREE.Matrix4(), body = new THREE.Matrix4()
  const arm = new THREE.Matrix4(), head = new THREE.Matrix4(), elbow = new THREE.Matrix4()
  const walk = commuters.map(c => route(...c))

  return t => {
    commuters.forEach((c,i) => {
      const [,,,,,speed,,style,size] = c
      const [shirt,pants,leather,bag,hair] = outfits[style]
      const skin = skinTones[i%skinTones.length]
      const longHair = style === 1 || style === 3 || style === 4
      const backpack = style === 2 || style === 4
      walk[i](t, root, size)
      root.elements[13] = groundAt(root.elements[12],root.elements[14])
      const stride = .63
      const cycle = (t*speed/(2*stride*size) + .27*i) % 1
      const p = PI*2*cycle
      const hip = .909 - .029*cos(2*p)
      const sway = -.026*sin(p)
      const width = longHair ? .9 : 1
      body.makeRotationY(.13*cos(p)).setPosition(sway,hip,0).premultiply(root)
      torso(body, shirt,0,0,0,width,1,1)
      ball(body,pants,0,.002,0,.374*width,.165,.259)
      ball(body,leather,0,.03,0,.381*width,.062,.263)
      ball(body,skin,0,.539,0,.114,.154,.12)
      head.makeRotationY(.15*sin(.7*t+i*3)-.09*cos(p))
        .setPosition(0,.558,.016).premultiply(body)
      face(head,skin)
      ball(head,hair,0,.188,-.012,.196,.145,.216)
      ball(head,hair,0,.12,-.056,.186,.185,.138)
      ball(head,hair,-.029,.167,.064,.152,.068,.079,.05,0,.19)
      ball(head,skin,0,.092,.103,.032,.04,.031)
      box(head,0x9e6150,0,.05,.098,.039,.004,.005)
      if (longHair) {
        ball(head,hair,0,.012,-.088,.206,.406,.137,-.19)
      } else if (style === 2) {
        ball(head,0x303c51,0,.216,.002,.208,.137,.223)
        ball(head,0x343d55,0,.19,.104,.209,.021,.18,.1)
      }
      if (style===0 || style===5) {
        box(body,0x314460,0,.328,.119,.041,.283,.01,.073)
        box(body,0xf7f8f6,0,.493,.093,.116,.053,.028)
        box(body,0x314460,0,.462,.117,.038,.045,.014)
      }
      if (backpack) {
        ball(body,bag,0,.268,-.156,.36,.49,.239)
        box(body,bag,0,.218,-.216,.283,.198,.112)
        box(body,0xb3a598,0,.276,-.274,.239,.01,.008)
      }
      shadow(root,null,0,.033,0,.99,1,1.16)
      for (const side of both) {
        ball(head,skin,side*.084,.091,0,.033,.067,.042)
        ball(head,0x3e2e29,side*.033,.112,.095,.022,.008,.014)
        ball(head,hair,side*.033,.128,.097,.038,.006,.011)
        if (longHair) ball(head,hair,side*.083,.071,.002,.044,.238,.091,.05)
        if (backpack) box(body,bag,side*.109,.325,.089,.041,.361,.022,.02,0,-side*.18)

        // Stance moves exactly against the walking speed. A raised ankle
        // and a two-link leg solve keep the support foot fixed to the paving.
        const f = (cycle + (side===1 ? .5 : 0)) % 1
        const swing = Math.max(0,2*f-1)
        const heel = .078 + .126*sin(PI*swing)
        const z = f < .5 ? stride*(.5-2*f) :
          stride*(swing*swing*(3-2*swing)-.5)
        const dy = hip - heel
        const flex = Math.acos(Math.min(1, Math.hypot(dy,z)/.868))
        const axis = -Math.atan2(z,dy)
        const x = side*.089 + sway
        thigh(root,pants,x,hip,0,width,1,1,axis-flex)
        shin(root,pants,x,hip-.434*cos(axis-flex),-.434*sin(axis-flex),width,1,1,axis+flex)
        shoe(root,leather,x,heel-.066,z,width,1,1,.24*sin(PI*swing),side*.058)
        shadow(root,null,x,.034,z,.33,1,.56)

        const carrying = !backpack && side===1
        const angle = (carrying ? .105 : .36)*cos(f*2*PI) + .086
        arm.makeRotationX(angle).setPosition(side*.201*width,.447,0).premultiply(body)
        sleeve(arm,shirt,0,0,0,width,1,1)
        arm.multiply(elbow.makeRotationX(-.248)
          .setPosition(0,-.287,0))
        ball(arm,style===5 ? shirt : skin,0,-.119,0,.092,.31,.094)
        ball(arm,skin,0,-.294,.014,.078,.147,.091,-.19)
        if (carrying) {
          const y = hip+.447-.287*cos(angle)-.30*cos(angle-.248)
          const hand = -.287*sin(angle)-.3*sin(angle-.248)
          const linen = style===1 || style===3
          const h = linen ? .318 : .253
          box(body,bag,.25,y-hip-.088-h/2,hand,.119,h,linen ? .293 : .396)
          box(body,0x50362c,.25,y-hip,hand,.014,.017,.153)
          for (const sign of both) {
            box(body,0x50362c,.25,y-hip-.044,hand+sign*.067,.012,.104,.013)
          }
        }
      }
    })
  }
}

// One tiny atlas shared by every vehicle. The white swatch doubles as the
// base for the vertex-painted bodywork, wheel rims and trim.
function trafficPaint() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1024, 512)
  function text(y, size, fg, str, x = 512) {
    ctx.font = '700 ' + size + 'px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = fg
    ctx.fillText(str, x, y)
  }
  ctx.fillStyle = '#182126'
  ctx.fillRect(0,0,1024,126)
  text(104, 105, '#ffb544', '  1　  富 山 駅 前  ')
  for (let i=0; i<126; i+=5) {
    ctx.fillStyle = 'rgba(0,0,0,.47)'
    ctx.fillRect(0,i,1024,1)
  }
  ctx.fillStyle = '#fdfbee'
  ctx.fillRect(0,128,256,126)
  text(170, 40, '#254738', '富 山 502', 128)
  text(238, 66, '#254738', 'わ 23-58', 128)
  ctx.fillStyle='#0b4434'
  ctx.fillRect(256,128,256,126)
  text(170,40,'#ffffff','富 山 200',384)
  text(238,66,'#ffffff','あ 10-48',384)
  ctx.fillStyle='#fff6ca'
  ctx.fillRect(512,128,512,126)
  text(235,116,'#273f45','T A X I',768)
  ctx.fillStyle='#f4f3e9'
  ctx.fillRect(0,256,1024,126)
  text(351,94,'#145775','とやま  まちなかバス')
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.MeshStandardMaterial({
    map, vertexColors:true, roughness:.32, metalness:.15, side:THREE.DoubleSide
  })
}

const cube = new THREE.BoxGeometry()
const rounded = new THREE.SphereGeometry(.5,12,8)
const rubber = 0x191d23, nickel = 0xb6c0c2, smoke = 0x243745
const paint = 0xf1f0e9, amber = 0xf69e36, red = 0xcb251b

// Rigid details are baked into one indexed mesh per body style.
function assembly() {
  const xyz = [], normals = [], colors = [], uv = [], index = []
  const pt = new THREE.Vector3(), mat = new THREE.Matrix4()
  const rotation = new THREE.Euler(), rgb = new THREE.Color()
  function part(geo, tint, x,y,z, sx=1,sy=1,sz=1, rx=0, ry=0, rz=0) {
    const start = xyz.length/3
    const {position,normal} = geo.attributes
    mat.makeRotationFromEuler(rotation.set(rx,ry,rz))
    rgb.set(tint)
    for(let i=0; i<position.count; i++) {
      pt.fromBufferAttribute(position,i)
      pt.set(pt.x*sx,pt.y*sy,pt.z*sz).applyMatrix4(mat)
      xyz.push(x+pt.x,y+pt.y,z+pt.z)
      pt.fromBufferAttribute(normal,i)
      pt.set(pt.x/sx,pt.y/sy,pt.z/sz).transformDirection(mat)
      normals.push(pt.x,pt.y,pt.z)
      colors.push(rgb.r, rgb.g, rgb.b)
      uv.push(.5,.09)
    }
    for (const i of geo.index.array) index.push(i+start)
  }
  const box = (...args) => part(cube,...args)
  const oval = (...args) => part(rounded,...args)
  function shell(tint, rows, p = .24) {
    part(loft(rows,p,28),tint,0,0,0)
  }
  function quad(tint, a,b,c,d, label, topTint) {
    const start = xyz.length/3
    const N = new THREE.Triangle(...[a,b,c].map(v=>new THREE.Vector3(...v)))
      .getNormal(new THREE.Vector3())
    const [x,y,w] = label || [512,459,0]
    for (const [i,p] of [a,b,c,d].entries()) {
      rgb.set(i>=2 && topTint ? topTint : tint)
      xyz.push(...p)
      normals.push(N.x,N.y,N.z)
      colors.push(rgb.r,rgb.g,rgb.b)
      uv.push((x+(i%2?w-3:3))/1024, 1-(y+(i<2 && w ? 120:3))/512)
    }
    index.push(start,start+1,start+2,start+1,start+3,start+2)
  }
  function sign(x,y,z,width,height,angle,x0,y0,textWidth) {
    const corners = []
    for (const v of both) for (const u of both)
      corners.push([x+u*width/2*cos(angle),y+v*height/2,z-u*width/2*sin(angle)])
    quad(0xffffff,...corners,[x0,y0,textWidth])
  }
  function finish() {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    g.setIndex(index)
    return g
  }
  return {box, oval, part, quad, shell, sign, finish}
}

function wheel() {
  const {box,part,finish} = assembly()
  const disc = (color,radius,x,width) => {
    const cyl = new THREE.CylinderGeometry(radius,radius,width,20,1)
    part(cyl,color,x,0,0,1,1,1,0,0,PI/2)
  }
  disc(0x191b21,1,0,.626)
  disc(0x282b2f,.924,0,.66)
  disc(nickel,.685,0,.664)
  disc(0x3b4247,.58,0,.684)
  disc(nickel,.29,0,.698)
  for(let i=0;i<5;i++) box(0xd8dcdf,0,0,0,.694,.094,1.276,i*PI/5)
  return finish()
}

function car(color, taxi = false, kei = false) {
  const {shell, box, quad, oval, part, sign, finish} = assembly()
  const w=kei ? .735 : .892, l=kei?1.69:2.28
  const h=kei?1.716:1.462
  const roof = kei ? paint : color
  const axles=kei?[-1.118,1.135]:[-1.378,1.39]
  const radius=kei ? .284 : .327
  shell(rubber,[[.152,w-.12,l-.14],[.251,w-.06,l-.059]])
  shell(color,[[.19,w-.075,l-.068],[.32,w-.013,l-.006],
    [.55,w,l],[.743,w-.004,l-.023],[.9,w-.039,l-.129]],.235)
  const front = kei ? .968 : 1.296, rear = kei?-1.558:-1.689
  const topF = kei ? .634 : .568, topR = kei?-1.501:-1.068
  const low = .878, high = h-.071
  const bottom = w-.031, top = w-(kei ? .067 : .205)
  const row = (y,x,a,b)=>[y,x,(a-b)/2,(a+b)/2]
  shell(color,[row(.85,bottom,front,rear),row(high,top,topF,topR)],.2)
  shell(roof,[row(high-.025,top+.002,topF+.019,topR-.02),
    row(h-.032,top-.018,topF,topR),row(h,top*.859,topF-.06,topR+.076)])
  for (const s of both) {
    const zBottom = s>0?front:rear, zTop=s>0?topF:topR
    const wide=bottom-.119,narrow=top-.085
    const edge=zBottom+.003*s, rim=zTop+.044*s
    quad(smoke,[-wide*s,low,edge],[wide*s,low,edge],
      [-narrow*s,high-.018,rim],[narrow*s,high-.018,rim],null,0x5a798a)
    box(rubber,0,low+.015,edge,wide*2,.029,.018)
    box(nickel,0,.694,s*(l-.016),.908,.026,.013)
    sign(0,.43,s*(l+.018),.33,.162,s===1?0:PI,taxi?256:0,128,256)
    box(0x282b32,0,.421,s*(l+.001),.361,.197,.025)
    // Thin bright sills, contrasting B-pillars and recessed pull handles.
    const edgeX = s*(bottom+.005), rimX = s*(top+.008)
    const split = kei?-.129:-.236
    const windows=[
      [rear+.141,split-.062,topR+.096,split-.062],
      [split+.062,front-.131,split+.062,topF-.073]
    ]
    for(const [a,b,c,d] of windows) {
      const p=[edgeX,low,a], q=[edgeX,low,b]
      const r=[rimX,high-.018,c], t=[rimX,high-.018,d]
      if (s===1) quad(smoke,q,p,t,r,null,0x597383)
      else quad(smoke,p,q,r,t,null,0x597383)
      box(nickel,s*(w+.003),.793,a+.202,.043,.033,.154)
      box(0x4b5258,w*s,.56,a-.05,.009,.54,.012)
    }
    box(nickel,edgeX,low-.005,(front+rear)/2,.018,.032,front-rear-.17)
    box(0x31363b,s*w,.247,0,.032,.062,2.2)
    const mirrorZ=front-.183
    box(rubber,s*(w+.01),.914,mirrorZ,.186,.044,.07)
    oval(color,s*(w+.098),.943,mirrorZ,.25,.139,.177)
    oval(0x637782,s*(w+.108),.945,mirrorZ-.078,.18,.111,.031)
    box(0x1a2127,s*(w*.68),.673,l-.081,w*.427,.167,.118,0,s*.17)
    box(0xf8fae7,s*(w*.647),.687,l-.013,w*.326,.104,.019,0,s*.17)
    box(amber,s*(w*.852),.682,l-.051,.053,.097,.035,0,s*.17)
    box(red,s*(w*.702),.712,-l+.074,w*.443,.198,.126,0,-s*.201)
    box(0xff9251,s*(w*.739),.741,-l+.011,w*.296,.061,.015,0,-s*.201)
    for (const z of axles) {
      // The arch descends to the skirt, leaving the tire proud of the body.
      const lip = new THREE.CylinderGeometry(radius+.031,radius+.031,.067,20)
      part(lip,0x191b20,s*(w-.03),radius,z,1,1,1,0,0,PI/2)
    }
  }
  box(rubber,0,.645,l-.001,.87,.206,.056)
  box(rubber,0,.348,l-.018,1.23,.192,.04)
  for(let i=0;i<4;i++) box(i===3?nickel:0x636a73,0,.575+i*.048,l+.03,.872,.013,.01)
  oval(nickel,0,.666,l+.042,.125,.087,.034)
  if (taxi) {
    for(const s of both) {
      box(0x13786d,w*s,.655,0,.014,.098,3.46)
      box(0xeba132,w*s,.719,0,.014,.019,3.46)
      sign(0,h+.102,.089*s,.426,.139,s===1?0:PI,512,128,512)
    }
    box(0x282624,0,h+.02,0,.49,.043,.164)
    box(0xffffcb,0,h+.092,0,.44,.146,.172)
  }
  return {geometry:finish(),w,l,axles,radius}
}

function bus() {
  const {shell, box, quad, sign, part, finish} = assembly()
  const w=1.148,l=4.385,axles=[-2.18,2.35],radius=.425
  const blue=0x1a6590, teal=0x43afae
  shell(paint,[[.216,w-.08,l-.07],[.365,w,l],[2.865,w,l],
    [2.97,w-.053,l-.062],[3,w-.14,l-.228]],.074)
  box(0xe2e3db,0,3.086,-1.184,1.674,.204,3.2)
  for (let i=0;i<9;i++) box(0x9dabae,0,3.194,-1.98+i*.162,1.4,.025,.045)
  for (const s of both) {
    const x=w*s, z=l*s
    box(blue,0,.464,z,2.192,.352,.051)
    box(blue,0,.653,z,1.914,.056,.053)
    box(teal,0,.734,z,1.972,.062,.047)
    box(0x252832,0,1.958,z-.01*s,2.163,1.708,.071)
    sign(0,.439,z+s*.035,.48,.236,s===1?0:PI,256,128,256)
    sign(0,2.621,z+s*.039,1.925,.275,s===1?0:PI,0,0,1024)
    const a=z+s*.029
    quad(smoke,[-.997*s,1.176,a],[.997*s,1.176,a],
      [-.997*s,2.453,a],[.997*s,2.453,a],null,0x708c9d)
    box(0x28353e,s*.517,1.328,l+.091,.853,.028,.024,0,0,.174)
    box(0x28353e,s*.712,1.237,l+.055,.54,.029,.025,0,0,.495)
    box(0x2b3238,s*.81,.892,l,.472,.212,.063)
    box(0xfffce3,s*.765,.876,l+.037,.329,.144,.026)
    box(amber,s*.995,.881,l+.033,.067,.172,.02)
    box(red,s*.885,.932,-l,.287,.146,.053)
    box(amber,s*.885,.745,-l,.287,.146,.053)
    box(0x262d30,s*1.247,2.65,l-.057,.428,.049,.065)
    box(0x262d30,s*1.416,2.487,l-.057,.052,.326,.05)
    box(0x24282d,s*1.416,2.192,l-.057,.205,.347,.128)
    box(0x90a4ad,s*1.416,2.192,l-.124,.191,.325,.022)
    box(blue,x,.475,0,.026,.409,8.178)
    box(teal,x,.761,0,.027,.089,8.155)
    box(blue,x,.833,0,.026,.027,8.147)
    box(0x1c2328,x,1.979,0,.023,1.495,8.437)
    for (let i=0;i<7;i++) {
      const mid=-3.565+i*1.19
      if (s===1 && (i===3 || i===6)) {
        box(0x1c2328,x+.03,1.405,mid,.033,2.298,1.183)
        box(amber,x+.05,.305,mid,.03,.038,1.153)
        for (const direction of both) {
          box(0x355063,x+.053,1.451,mid+direction*.293,.017,2.004,.491)
          box(0x758383,x+.067,1.428,mid+direction*.039,.025,2.098,.03)
        }
      } else {
        const side=x+s*.025
        quad(smoke,[side,1.313,mid+.562*s],[side,1.313,mid-.562*s],
          [side,2.631,mid+.562*s],[side,2.631,mid-.562*s],null,0x648192)
      }
    }
    box(nickel,x+s*.041,2.297,-.574,.022,.031,7.095)
    sign(x+s*.04,1.052,-1.155,1.76,.244,s*PI/2,0,256,1024)
    for (let k=0;k<6;k++) box(0x4a5761,x+s*.032,.386+.078*k,-3.577,.021,.035,.79)
    for (const axle of axles) {
      const arch = new THREE.CylinderGeometry(radius+.058,radius+.058,.087,20)
      part(arch,rubber,s*(w-.019),radius,axle,1,1,1,0,0,PI/2)
    }
  }
  return {geometry:finish(),w,l,axles,radius}
}

// A sixty-second traffic loop synchronizes with the two-minute tram.
// Reserve seconds 11–17 for the tram to pass the station intersection.
function traffic(batch, shadow, roadHeight) {
  const mat = trafficPaint()
  const models = [
    car(0xf8f6ef,true), car(0x293443), car(0x8a9c8d,false,true),
    car(0xdde0de,false,true), bus()
  ]
  const fleet = [
    // direction, crossing time, model
    [ 1,3,0], [ 1,9,2], [ 1,22,4], [ 1,38,1], [ 1,44,3], [ 1,58,1],
    [-1,5,2], [-1,18,1], [-1,27,0], [-1,47,3], [-1,54,4]
  ]
  const vehicles=models.map(({geometry})=>batch(geometry,3,mat))
  const tire=batch(wheel(),(fleet.length+1)*4,mat)
  const chassis=new THREE.Matrix4()
  const speed=7.5
  // Divided approach road. The two lanes meet west of the bus terminal.
  const east=[[-225,102],[-180.8,99.3],[-97.5,97.4],[-82.9,97.5],[-67.9,95.3],[-16.4,95.7],[1.4,94.8],[43.7,95.2],[59.6,94.7],[89.4,96.1],[139.5,96.4],[172.8,98.2],[254.6,99.2]]
  const west=[[-225,109],[-180.8,106.7],[-97.5,104.8],[-82.9,104.9],[-70.4,107.5],[-32.3,109.2],[-11.1,110.8],[10.2,113.1],[59.1,112.1],[88.8,111.3],[164.9,111.5],[303.8,110.9]]
  function lane(points,x) {
    let i=1
    while(i<points.length-1 && points[i][0]<x)i++
    const [a,b]=points[i-1],[c,d]=points[i]
    return b+(d-b)*(x-a)/(c-a)
  }
  // A bus waiting beside the west edge of the boarding loop.
  fleet.push([0,0,4])
  return t => {
    for (const [direction,crossing,style] of fleet) {
      const {axles,w,l,radius}=models[style]
      const dist = direction*((t%60)-crossing)*speed - 19
      const points=direction>0?east:west
      const x = direction ? THREE.MathUtils.euclideanModulo(dist+225,450)-225 : 11.7
      const z = direction ? lane(points,x) : 40.6
      const yaw = direction ? Math.atan2(direction*6,direction*(lane(points,x+3)-lane(points,x-3))) : -.09
      chassis.makeRotationY(yaw).setPosition(x,roadHeight(x,z)+.043,z)
      vehicles[style](chassis,null)
      for (const axle of axles) {
        for (const s of both) {
          tire(chassis,null,(w-radius*.18)*s,radius,axle,
            radius,radius,radius,direction?speed*t/radius:0)
          shadow(chassis,null,(w-radius*.33)*s,.021,axle,.815,1,1.26)
        }
        shadow(chassis,null,0,.021,axle*.68,w*3.076,1,l*1.884)
      }
    }
  }
}

export function buildLife(world,surface) {
  const group=new THREE.Group()
  world.add(group)
  const {batch,flush}=batches(group)
  const shadow=shadowBatch(batch)
  const walkers=people(batch,shadow,surface.ground)
  const cars=traffic(batch,shadow,surface.roadHeight)
  function update(elapsedSeconds,nearby=true) {
    group.visible=nearby
    if(!nearby)return
    walkers(elapsedSeconds)
    cars(elapsedSeconds)
    flush()
  }
  update(0)
  return update
}

export {car,trafficPaint,wheel}
