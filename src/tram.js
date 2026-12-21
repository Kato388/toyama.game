import * as THREE from 'three'

// All detail is baked into four draw calls per car. Even the curved glass and
// destination signs share their vertex streams across both articulated halves.
function batch() {
  const pos = [], col = [], uv = [], idx = []
  const c = new THREE.Color()
  function strip(points, color, region = [0, 0, 1, 1]) {
    const base = pos.length / 3
    c.set(color)
    for (let i = 0; i < points.length; i++) {
      pos.push(...points[i])
      col.push(c.r, c.g, c.b)
      uv.push(region[0] + region[2] * Math.floor(i / 2) / (points.length / 2 - 1), 1 - region[1] - region[3] * (1 - i % 2))
      const p = base + i
      if (i % 2 && i > 1) idx.push(p-3, p-1, p-2, p-2, p-1, p)
    }
  }
  function box(x, y, z, width, height, depth, color) {
    const a = x - width / 2, b = x + width / 2, d = y - height / 2
    const e = y + height / 2, f = z - depth / 2, g = z + depth / 2
    strip([[a,d,g],[a,e,g],[b,d,g],[b,e,g]], color)
    strip([[b,d,f],[b,e,f],[a,d,f],[a,e,f]], color)
    strip([[b,d,g],[b,e,g],[b,d,f],[b,e,f]], color)
    strip([[a,d,f],[a,e,f],[a,d,g],[a,e,g]], color)
    strip([[a,e,g],[a,e,f],[b,e,g],[b,e,f]], color)
    strip([[b,d,g],[b,d,f],[a,d,g],[a,d,f]], color)
  }
  function rod(a, b, radius, color, n = 6) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b)
    const direction = end.clone().sub(start).normalize()
    const right = new THREE.Vector3(Math.abs(direction.y) > .95 ? 1 : 0, 1, 0)
      .cross(direction).normalize().multiplyScalar(radius)
    const up = direction.clone().cross(right)
    const p = []
    for (let i = 0; i <= n; i++) {
      const angle = Math.PI * 2 * i / n
      const offset = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle))
      p.push(start.clone().add(offset).toArray(), end.clone().add(offset).toArray())
    }
    strip(p, color)
    if (radius > .05) {
      for (let i = 0; i < n*2; i+=2) {
        strip([a, p[i], p[i+2], p[i+2]], color)
        strip([b, p[i+1], p[i+3], p[i+3]], color)
      }
    }
  }
  function bake(parent, material, shadow = false) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = shadow
    parent.add(mesh)
    return mesh
  }
  return { strip, box, rod, bake }
}

function decals(north, blue = north) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  function label(text, x, y, width, height, color = '#fff', weight = 700) {
    ctx.fillStyle = color
    ctx.font = weight + ' ' + Math.round(height * .77) + 'px "Noto Sans JP", "Noto Sans CJK JP", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + .5 * width, y + height * .45, width * .94)
  }
  ctx.fillStyle = '#0a1012'
  ctx.fillRect(0, 0, 1024, 238)
  ctx.fillStyle = north ? '#247ca6' : '#bc291c'
  ctx.fillRect(16, 14, 188, 210)
  label('6', 16, 14, 188, 210)
  label(north ? '岩 瀬 浜' : '南富山駅前', 219, 3, 794, 169, '#ffb53d')
  label(north ? 'IWASEHAMA' : 'MINAMI-TOYAMA STATION', 219, 168, 794, 67, '#ffbf46')
  ctx.fillStyle = '#0003'
  for (let i = 0; i < 1024; i += 7) ctx.fillRect(i, 0, 1.5, 237)
  for (let i = 0; i < 238; i += 7) ctx.fillRect(0, i, 1024, 1.5)
  label('T O Y A M A   L R T', 0, 250, 1024, 177, '#f3ffff')
  label(blue ? '0605' : '0601', 0, 440, 325, 144)
  label('入口', 335, 440, 310, 144)
  label('出口', 660, 440, 310, 144)
  label('富山地方鉄道', 0, 602, 1024, 159, '#182127')
  label('LIGHT RAIL', 0, 780, 1024, 180, blue ? '#066288' : '#b72022', 800)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return new THREE.MeshBasicMaterial({map: texture, side: THREE.DoubleSide, alphaTest: .25})
}

// The skyline slides in the glazing as you walk past. Fresnel at grazing
// angles lets the poles, upholstered seats and equipment remain visible inside.
function glazing() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog), fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 n, eye;
      void main() {
        n = mat3(modelMatrix) * normal;
        eye = (modelMatrix * vec4(position,1.)).xyz - cameraPosition;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 n, eye;
      void main() {
        vec3 d = normalize(eye);
        vec3 r = reflect(d, normalize(n));
        float u = atan(r.x,r.z) * 4.;
        float h = .10 + .21*fract(sin(floor(u)*397.41)*82.711);
        float light = smoothstep(h-.013, h+.013, r.y);
        float panes = smoothstep(.11,.17,fract(u*14.))*smoothstep(.25,.34,fract(r.y*53.));
        vec3 wall = mix(vec3(.009,.018,.027),vec3(.021,.033,.045),panes);
        wall = mix(wall, vec3(.015,.021,.028), 1.-smoothstep(-.08,.025,r.y));
        vec3 sky = mix(vec3(.24,.38,.43),vec3(.04,.10,.17),smoothstep(.15,.85,r.y));
        float f = pow(1.-abs(dot(d,normalize(n))),3.);
        gl_FragColor = vec4(mix(wall,sky,light) * (.53+f),.677 + f*.25);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
}

function vehicle(north) {
  const car = new THREE.Group()
  const shell = batch(), glass = batch(), lights = batch(), signs = batch()
  const { box, rod, strip } = shell
  const paint = north ? 0x0283b2 : 0xe32724, white = 0xf4f5ef, black = 0x101a20
  const steel = 0x606b6f, trim = 0x232b32, yellow = 0xf4ad25
  const destination = [0,0,1,238/1024], brand = [0,250/1024,1,177/1024]
  const fleet = [0,440/1024,325/1024,144/1024]
  const name = [0,602/1024,1,159/1024], lrt = [0,780/1024,1,180/1024]

  // Corrugated rubber bellows across the articulation.
  box(0,1.67,0,2,2.6,1.03,black)
  for(let j=-5;j<=5;j++) box(0,1.67,j*.086,2.22,2.68,.046,0x414649)
  for(const s of [-1,1]) {
    // Cab profile is a series of elliptical sections with a raked windscreen.
    const body = (x,y,z,w,h,d,c) => box(x*s,y,z*s,w,h,d,c)
    const point = (x,y,z) => [x*s,y,z*s]
    const nose = (angle, y, offset = 0) => {
      const slope = Math.max(0, y-1.02) * .29
      const rad = 1.228 - Math.max(0, .44-y)*.39 - Math.max(0,y-2.96)*.53
      const a = Math.sin(angle), b = Math.max(0,Math.cos(angle))
      return point((rad+offset)*Math.sign(a)*Math.pow(Math.abs(a),.815), y,
        8.06 + (1.44 - slope + offset - Math.max(0,.39-y)*.7)*Math.pow(b,.639))
    }
    function band(y0,y1,color,layer = shell,a = -Math.PI/2,b = Math.PI/2,offset = 0,uv) {
      const p = []
      for (let j = 0; j <= 36; j++) {
        const t = a + (b-a)*j/36
        p.push(nose(t,y0,offset),nose(t,y1,offset))
      }
      layer.strip(p,color,uv)
    }
    band(.135,.228,black)
    band(.228,.385,trim)
    band(.385,.405,steel)
    band(.405,.653,white)
    band(.653,.891,paint)
    band(.891,1.02,black)
    band(1.02,2.45,0xffffff,glass)
    band(2.45,2.861,black)
    band(2.861,3.016,paint)
    band(3.016,3.14,white)
    band(2.488,2.829,0xffffff,signs,-.614,.614,.012,destination)
    band(.697,.854,0xffffff,signs,-.266,.266,.01,brand)
    band(1.02,2.46,black,shell,-.022,.022,.009)
    body(0,.227,9.365,.49,.202,.137,black)
    body(0,.242,9.438,.24,.07,.04,steel)
    body(0,1.005,8.493,1.84,.23,.835,trim)
    body(0,1.17,8.57,.6,.16,.22,black)
    body(.35,.97,7.78,.54,.14,.55,trim)
    body(.35,1.28,7.56,.52,.66,.143,black)

    for(const side of [-1,1]) {
      // Flush headlight pods, chrome trim, twin blades and wing mirrors.
      const lens = (u,v,a,b,c,d,layer) => band(u,v,c,layer,side*a,side*b,d)
      lens(.514,.987,.601,1.105,black,.009,shell)
      lens(.717,.89,.654,1.026,steel,.015,shell)
      lens(.735,.867,.676,1,s===1 ? 0xfffcee : 0xfa3021,.02,lights)
      lens(.567,.624,.686,.981,0xffac19,.019,lights)
      lens(1.007,2.48,1.315,1.472,black,.014,shell)
      rod(nose(.22*side,1.044,.046),nose(.46*side,1.78,.052),.018,black)
      rod(nose(.44*side,1.358,.065),nose(.49*side,2.23,.065),.019,black)
      rod(nose(1.29*side,2.66),point(1.396*side,2.62,8.572),.024,trim)
      body(1.398*side,2.446,8.572,.118,.339,.096,black)
      body(1.398*side,2.446,8.625,.103,.291,.018,steel)
    }
    // Rounded roof and underframe.
    const roof = []
    for(let i = 0; i<=36; i++) {
      const az = (i/36-.5)*Math.PI
      roof.push(point(0,3.14,8.06),nose(az,3.14))
    }
    strip(roof,white)
    body(0,.324,4.29,2.36,.174,7.54,trim)
    body(0,.431,4.29,2.45,.176,7.54,0x505454)
    body(0,.59,4.29,2.32,.26,7.54,0xccc6ae)
    body(0,2.945,4.29,2.457,.154,7.54,paint)
    body(0,3.075,4.29,2.329,.132,7.54,white)
    body(0,2.841,4.29,2.42,.083,7.54,0xc6bdae)
    body(0,3.29,5.47,1.91,.305,3.28,0xc5c9cb)
    body(0,3.453,5.667,1.54,.03,2.29,steel)
    for (let t=0; t<15; t++) body(0,3.47,4.6+t*.149,1.57,.032,.066,0x919599)
    body(0,3.223,2.13,1.79,.144,2.53,steel)
    body(0,3.294,2.13,1.56,.125,1.687,0xb4babb)
    body(0,.26,5.09,1.947,.234,2.747,black)
    body(0,1.606,.481,2.411,2.37,.074,trim)
    body(0,1.503,7.035,2.39,2.12,.08,trim)
    body(0,1.725,6.982,.734,.918,.038,0x49565a)

    for (const side of [-1,1]) {
      const panel = (x,y,z,w,h,d,c) => body(x*side,y,z,w,h,d,c)
      const placard = (y,z,width,height,region,x=1.244) => {
        const p = []
        for (const h of [1,-1]) for(const v of [-1,1]) {
          p.push(point(x*side,y+height*v/2,z+width*side*h/2))
        }
        signs.strip(p,0xffffff,region)
      }
      panel(1.12,3.108,4.29,.063,.079,7.54,white)
      panel(.96,3.296,5.47,.023,.158,2.69,trim)
      for (let i=0;i<26;i++) panel(.981,3.293,4.183+i*.103,.021,.164,.024,0xa5acae)
      panel(1.199,2.81,4.29,.054,.124,7.54,black)
      panel(1.206,2.668,4.29,.045,.196,7.54,black)
      panel(1.207,2.601,4.29,.06,.022,7.54,steel)
      panel(1.205,.997,4.29,.046,.213,7.54,black)
      panel(1.207,.772,4.29,.04,.238,7.54,paint)
      panel(1.202,.5325,4.29,.05,.241,7.54,white)
      panel(1.204,.412,4.29,.046,.042,7.54,steel)

      // Side windows and mullions. Transparent glazing is set behind the
      // rubber seals, letting the high-backed seats and handrails show.
      const glassSide = (a,b,y,h) => glass.strip([
        point(1.198*side,y,a),point(1.198*side,h,a),
        point(1.198*side,y,b),point(1.198*side,h,b)
      ],0xffffff)
      glassSide(.52,8.06,1.103,2.57)
      for(const z of [.567,.924,2.33,3.957,5.64,6.95,8.01]) panel(1.189,1.854,z,.08,1.59,.104,black)
      panel(1.217,2.355,4.29,.036,.038,7.54,trim)
      panel(1.215,2.533,3.163,.045,.389,1.374,black)
      placard(2.53,3.163,1.259,.279,destination)

      for (const z of [1.628,6.295]) {
        const width = z<2 ? 1.36 : 1.227
        panel(1.24,.748,z,.044,.706,width,black)
        panel(1.25,1.509,z,.04,2.316,.082,black)
        panel(1.258,.421,z,.038,.053,width,yellow)
        panel(1.247,.351,z,.092,.082,width,trim)
        panel(1.254,.321,z,.128,.03,width,steel)
        for(const dir of [-1,1]) {
          panel(1.254,1.554,z+dir*(width*.5-.022),.035,2.217,.054,black)
          panel(1.269,.726,z+dir*(width*.24),.014,.423,width*.402,paint)
          panel(1.277,1.603,z+dir*.046,.009,2.257,.018,0xdec522)
          panel(1.265,1.13,z+dir*(width*.234),.012,.117,width*.393,yellow)
        }
        placard(.747,z-.319,.31,.175,[z<2?335/1024:660/1024,440/1024,310/1024,144/1024],1.286)
        panel(1.248,1.433,z+width*.5,.055,.19,.099,yellow)
        panel(1.276,1.44,z+width*.5,.022,.059,.061,0x58956d)
      }
      placard(.535,3.947,1.231,.19,name)
      placard(.535,7.464,.848,.19,lrt)
      placard(.773,7.647,.41,.155,fleet)
      panel(1.235,.668,.711,.019,.098,.219,0xe7b241)
      panel(1.232,.623,5.118,.014,.218,.633,steel)
      for(let i=0;i<4;i++) panel(1.241,.545+i*.049,5.118,.013,.018,.587,trim)
      panel(.885,2.754,4.29,.117,.043,7.2,0xe4ebdb)
      lights.box(s*side*.885,2.724,s*4.29,.086,.028,7.1,0xfff5cd)

      // Brake discs, axle covers, handrails, seats and passengers' straps.
      for(const z of [4.36,5.769]) {
        const axle = (x,r,l,c) => rod(point(x*side,.317,z),point((x+l)*side,.317,z),r,c,18)
        axle(.47,.273,.139,steel)
        axle(.61,.212,.067,black)
        axle(.68,.141,.038,steel)
      }
      for(const z of [2.56,5.39]) {
        rod(point(.829*side,.61,z),point(.829*side,2.811,z),.026,yellow)
      }
      rod(point(.812*side,2.383,2.51),point(.812*side,2.383,5.427),.025,0xcfcac6)
      for(let i=0;i<5;i++) {
        const z = 2.994 + i*.493
        panel(.879,1.021,z,.531,.159,.452,0x274d6b)
        panel(1.058,1.31,z,.118,.569,.441,0x365875)
        panel(1.051,1.597,z,.11,.105,.447,0xc1beb5)
        panel(.815,2.276,z,.024,.197,.029,white)
        panel(.814,2.154,z,.028,.076,.135,yellow)
      }
    }
  }

  // Single-arm pantograph with an insulated base and two contact shoes.
  for (const side of [-1,1]) {
    const x = side * .319
    for (const z of [1.3,2.638]) rod([x,3.297,z],[x,3.562,z],.068,trim)
    box(x,3.56,1.954,.082,.1,1.914,black)
    rod([x,3.597,1.335],[x,4.532,3.483],.037,steel)
    rod([x,4.532,3.483],[x,5.294,1.688],.029,trim)
    rod([x,4.532,3.483],[x,5.294,1.94],.018,trim)
    rod([x,3.561,2.649],[x,4.532,3.483],.022,trim)
    box(0,5.322,1.819 + side*.115,1.642,.043,.052,black)
    rod([side*.81,5.32,1.819],[side*.977,5.165,1.819],.021,steel)
  }
  rod([-.381,4.532,3.483],[.381,4.532,3.483],.071,black)
  const body = shell.bake(car,new THREE.MeshPhongMaterial({
    vertexColors:true, side:THREE.DoubleSide, specular:0x25292a, shininess:42
  }),true)
  glass.bake(car,glazing())
  const lamps = lights.bake(car,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))
  const outbound = decals(north)
  const display = signs.bake(car,outbound)
  if (north) {
    // The city's shadow map is cached. Only the parked tram casts into it.
    body.castShadow = false
    car.rotation.y = Math.PI
    const inbound = decals(false,true)
    car.userData.reverse = returning => {
      lamps.rotation.y = returning ? Math.PI : 0
      display.material = returning ? inbound : outbound
    }
  }
  return car
}

// One repeatable cast concrete slab for the embedded tracks. Rust stains,
// expansion joints and aggregate share the same footprint as the steel rails.
function trackFinish() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle = '#aea99f'
  ctx.fillRect(0,0,1024,1024)
  function stain(x,width,color) {
    const grad = ctx.createLinearGradient(x-width,0,x+width,0)
    grad.addColorStop(0,'#00000000')
    grad.addColorStop(.5,color)
    grad.addColorStop(1,'#00000000')
    ctx.fillStyle = grad
    ctx.fillRect(x-width,0,2*width,1024)
  }
  for (const x of [256,768]) {
    stain(x,175,'#30282152')
    for(const offset of [-71,71]) {
      stain(x+offset,45,'#61433099')
      ctx.fillStyle = '#473c35'
      ctx.fillRect(x+offset-15,0,30,1024)
      ctx.fillStyle = '#211f1e'
      ctx.fillRect(x+offset-9,0,18,1024)
    }
  }
  for(const x of [18,146,366,510,658,878,1002]) {
    ctx.fillStyle = '#5a554d9c'
    ctx.fillRect(x,0,3,1024)
    ctx.fillStyle = '#ffffff35'
    ctx.fillRect(x+3,0,2,1024)
  }
  for(const y of [1,342,684]) {
    ctx.fillStyle = '#33261d9b'
    ctx.fillRect(0,y,1024,3)
    ctx.fillStyle = '#ffffff57'
    ctx.fillRect(0,y+4,1024,2)
  }
  const image = ctx.getImageData(0,0,1024,1024)
  let seed = 73
  for(let i=0; i<image.data.length; i+=4) {
    seed = Math.imul(seed,1664525) + 1013904223 | 0
    const d = seed / 92000000
    for(let j=0;j<3;j++) image.data[i+j] += d
  }
  ctx.putImageData(image,0,0)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapT = THREE.RepeatWrapping
  map.repeat.y = 96
  map.anisotropy = 8
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshLambertMaterial({map})
}

function tracks(w) {
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(8,770),trackFinish())
  slab.rotation.x = -Math.PI/2
  slab.position.set(-15.5,.024,65)
  slab.receiveShadow = true
  w.add(slab)
  const head = new THREE.MeshPhongMaterial({color:0x888889, specular:0xb6c7cd, shininess:28})
  // Short sections avoid depth artifacts on near-horizontal lines as the
  // camera crosses the tracks.
  const line = (x,y,z,b,h,d,c) => {
    const pieces = Math.ceil(d/25)
    for (let i=0;i<pieces;i++) w.box(x,y,z-d*.5+d*(i+.5)/pieces,b,h,d/pieces,c,0,false)
  }
  for(const x of [-17.5,-13.5]) {
    for(const side of [1,-1]) {
      const rx = x + side*.561
      line(rx,.032,65,.059,.019,770,head)
      line(rx-.023,.038,65,.011,.009,770,0xd1cbbb)
    }
    line(x,5.362,65,.023,.023,770,0x383631)
    line(x,5.712,65,.015,.014,770,0x383631)
    for(let z=-318;z<450;z+=7.2) line(x,5.537,z,.011,.35,.012,0x454443)
  }
  // The overhead spans leave the plaza and concourse clear of masts.
  for(let z=-309;z<450;z+=36) {
    if ((z > -60 && z < 47) || (z > 64 && z < 84)) continue
    w.solid(-15.5,z,.25,.25)
    w.box(-15.5,3.237,z,.137,6.475,.137,0x454a4a)
    w.box(-15.5,.351,z,.272,.654,.272,0x6c7071)
    w.box(-15.5,.803,z,.189,.235,.189,0xebad3d)
    w.box(-15.5,5.979,z,4.69,.076,.089,0x44484a)
    for(const x of [-17.5,-13.5]) {
      line(x,5.649,z,.052,.592,.052,0x4b5150)
      line(x,5.812,z,.123,.136,.123,0x313435)
    }
  }
  for (const side of [-1,1]) {
    const x = -15.5 + side*4.03
    const tint = side===1 ? '#08708f' : '#c23423'
    for(const z of [-43,-22]) {
      for(const offset of [-1.58,1.58]) w.box(x,4.807,z+offset,.05,3.28,.05,0x46545b)
      w.box(x,3.013,z,.167,.694,4.42,0x162331)
      const style = {rotationY:side*Math.PI/2,bg:'#1a2531'}
      w.label(side===1?'岩瀬浜方面':'南富山駅前方面',x+side*.09,3.144,z-side*.333,3.59,.383,style)
      w.label(side===1?'For Iwasehama':'For Minami-Toyama',x+side*.09,2.817,z-side*.333,3.59,.236,style)
      w.label('6',x+side*.09,3.013,z+side*1.844,.619,.61,{...style,bg:tint})
      w.label('富山駅    Toyama Sta.',x-side*.09,3.013,z,4.325,.59,{...style,rotationY:-style.rotationY})
    }
    for(const [z,len] of [[-36,31],[16.5,21]]) {
      line(x,.039,z,.461,.063,len,0xa19b8e)
      line(x,.068,z,.249,.016,len,0xeab836)
      line(x-side*.239,.066,z,.047,.013,len,0xf6f1da)
      for (let j=-len*.5; j<len*.5; j+=.5) {
        line(x,.076,z+j,.25,.007,.014,0xab8330)
      }
    }
  }
}

function vehicleShade() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  ctx.filter = 'blur(8px)'
  ctx.fillStyle = '#130f0a'
  ctx.fillRect(18,21,92,470)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.79,20.8),
    new THREE.MeshBasicMaterial({
      map:new THREE.CanvasTexture(canvas),opacity:.72,transparent:true,depthWrite:false
    })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = .047
  return shadow
}

export function buildTram(w) {
  tracks(w)
  const south = vehicle(false), north = vehicle(true)
  south.position.set(-17.5,0,16.5)
  north.position.set(-13.5,0,191)
  const shadow = vehicleShade()
  north.add(shadow)
  south.add(shadow.clone())
  w.add(south)
  w.add(north)
  w.solid(-17.5,16.5,2.56,19)
  const obstacle = w.solid(-13.5,191,2.56,19)

  // Reflect the timetable on the return journey. Stop at each terminus and
  // spend 12 s at Toyama Station, crossing the avenue at t=14 and t=134.
  return function moveTram(elapsed, player) {
    const phase = (elapsed+46)%240
    const t = Math.min(phase,240-phase)
    const speed = 8.5, brake = 83/speed
    const arrival = 67 + brake, departure = arrival + 12
    let z
    if(t<14) z = 412
    else if(t<26) z = 412-speed*(t-14)**2/24
    else if(t<67) z = 72-speed*(t-60)
    else if(t<arrival) z = -29+speed*(arrival-t)**2/(2*brake)
    else if(t<departure) z = -29
    else if(t<departure+10) z = -29-speed*(t-departure)**2/20
    else z = -29-speed*(t-departure-5)+speed*Math.max(t-110,0)**2/20
    north.userData.reverse(phase>120)
    north.position.z = z
    obstacle.z = z
    moveTram.z = z
    // Guide pedestrians clear of the cab before contact so they never get
    // pinned for the whole station stop. Use the open east side near a mast.
    if (!player) return
    const dx = player.x-obstacle.x, dz = (phase>120 ? -1 : 1)*(z-player.z)
    if (Math.abs(dx)<1.58 && dz>-9.79 && dz<13.8) {
      const ease = THREE.MathUtils.smoothstep(13.8-dz,0,4)
      const clearance = ease*1.58
      const left = obstacle.x-1.58
      if (Math.abs(dx)<clearance) {
        player.x = obstacle.x + (dx<0 && !w.blocked(left,player.z) ? -clearance : clearance)
      }
    }
  }
}
