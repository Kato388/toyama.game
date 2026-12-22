import * as THREE from 'three'
import transit from './transit.json' with {type:'json'}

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
  label(blue ? '5' : '4', 16, 14, 188, 210)
  label(north ? '岩 瀬 浜' : blue ? '富山大学前' : '南富山駅前', 219, 3, 794, 169, '#ffb53d')
  label(north ? 'IWASEHAMA' : blue ? 'TOYAMA UNIVERSITY' : 'MINAMI-TOYAMA STATION', 219, 168, 794, 67, '#ffbf46')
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
  map.anisotropy = 8
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshLambertMaterial({map})
}

// Fillet the bends in the GTFS line, then use the same distance coordinates
// for the concrete bed, rails, wires, vehicles and platform edges.
function alignment(points) {
  const vertices = [new THREE.Vector2(...points[0])]
  for(let i=1; i<points.length-1; i++) {
    const middle = new THREE.Vector2(...points[i])
    const previous = new THREE.Vector2(...points[i-1]).sub(middle)
    const next = new THREE.Vector2(...points[i+1]).sub(middle)
    const cut = Math.min(24, .45*previous.length(), .45*next.length())
    const from = previous.setLength(cut).add(middle)
    const to = next.setLength(cut).add(middle)
    const curve = new THREE.QuadraticBezierCurve(from,middle,to)
    vertices.push(...curve.getPoints(Math.ceil(cut/2)))
  }
  vertices.push(new THREE.Vector2(...points.at(-1)))
  const nodes = []
  let length = 0
  for(let i=0; i<vertices.length; i++) {
    const p = vertices[i], previous = vertices[i-1] || p, next = vertices[i+1] || p
    const tangent = p.clone().sub(previous).normalize().add(next.clone().sub(p).normalize()).normalize()
    const distance = p.distanceTo(previous)
    const steps = Math.ceil(distance/2.5)
    for(let j=1; j<steps; j++) {
      const {x,y} = previous.clone().lerp(p,j/steps)
      nodes.push({x,z:y,d:length+j*distance/steps,angle:Math.atan2(p.x-previous.x,p.y-previous.y)})
    }
    length += distance
    nodes.push({x:p.x,z:p.y,d:length,angle:Math.atan2(tangent.x,tangent.y)})
  }
  function at(d,offset=0) {
    let lo=0,hi=nodes.length-1
    while(hi-lo>1) {
      const mid=(lo+hi)>>1
      if(d<nodes[mid].d)hi=mid
      else lo=mid
    }
    const a=nodes[lo], b=nodes[hi]
    const t=THREE.MathUtils.clamp((d-a.d)/(b.d-a.d),0,1)
    const da=b.angle-a.angle
    const angle=a.angle+t*Math.atan2(Math.sin(da),Math.cos(da))
    return {x:a.x+t*(b.x-a.x)+offset*Math.cos(angle),
      z:a.z+t*(b.z-a.z)-offset*Math.sin(angle),angle}
  }
  function project(x,z) {
    let best=Infinity,along=0
    for(let i=1;i<nodes.length;i++) {
      const a=nodes[i-1],b=nodes[i],dx=b.x-a.x,dz=b.z-a.z
      const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
      const dist=(a.x+t*dx-x)**2+(a.z+t*dz-z)**2
      if(dist<best) {best=dist;along=a.d+t*(b.d-a.d)}
    }
    return {dist:best,along}
  }
  return {nodes,length,at,project}
}

function railBed(w,path,slab,steel,wire,layer) {
  const vertices=[],uv=[],indices=[]
  for(const {x,z,angle,d} of path.nodes) {
    const base=vertices.length/3
    for(const r of [-4,4]) {
      const a=x+r*Math.cos(angle),b=z-r*Math.sin(angle)
      vertices.push(a,w.heightAt(a,b)+.073+layer*.001,b)
      uv.push(.5+r/8,d/8)
    }
    if(base)indices.push(base-2,base,base-1,base,base+1,base-1)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const bed=new THREE.Mesh(geometry,slab)
  bed.receiveShadow=true
  w.add(bed)
  const strip=(batch,offset,y,width,height,color)=>{
    const pts=[]
    for(const {x,z,angle} of path.nodes) {
      for(const side of [-.5,.5]) {
        const r=offset+side*width
        const a=x+r*Math.cos(angle),b=z-r*Math.sin(angle)
        pts.push([a,w.heightAt(a,b)+y+.048+height*side,b])
      }
    }
    batch.strip(pts,color)
  }
  for(const t of [-2,2]) {
    for(const s of [-.561,.561]) {
      strip(steel,t+s,.041+layer*.001,.06,0,0x969798)
      strip(steel,t+s-.024,.042+layer*.001,.012,0,0xe4ded2)
      strip(steel,t+s+.03,.033,0,.018,0x675449)
    }
    for(const y of [5.362,5.712]) {
      strip(wire,t,y,.019,0,0x383631)
      strip(wire,t,y,0,.019,0x383631)
    }
    for(let d=0;d<path.length;d+=7.2) {
      const {x,z}=path.at(d,t)
      w.box(x,5.537,z,.011,.35,.012,0x454443,0,false)
    }
  }
  for(let d=18;d<path.length;d+=36) {
    const {x,z,angle}=path.at(d)
    if((z>-65 && z<47 && x<0) || (z>80 && z<120 && x<75))continue
    w.solid(x,z,.25,.25)
    w.box(x,3.237,z,.137,6.475,.137,0x454a4a,angle)
    w.box(x,.351,z,.272,.654,.272,0x6c7071,angle)
    w.box(x,.803,z,.189,.235,.189,0xebad3d,angle)
    w.box(x,5.979,z,4.69,.076,.089,0x44484a,angle)
    for(const r of [-2,2]) {
      const p=path.at(d,r)
      w.box(p.x,5.649,p.z,.052,.592,.052,0x4b5150,angle,false)
      w.box(p.x,5.812,p.z,.123,.136,.123,0x313435,angle,false)
    }
  }
}

function stationPlatform(w,path) {
  for(const side of [-1,1]) {
    const tint = side===1 ? '#08708f' : '#c23423'
    for(const z0 of [-43,-22]) {
      const {along}=path.project(-28.4,z0)
      const {x,z,angle}=path.at(along,side*4.03)
      for(const offset of [-1.58,1.58]) {
        const p=path.at(along+offset,side*4.03)
        w.box(p.x,4.807,p.z,.05,3.28,.05,0x46545b)
      }
      w.box(x,3.013,z,.167,.694,4.42,0x162331,angle)
      const style = {rotationY:angle+side*Math.PI/2,bg:'#1a2531'}
      const label=(text,y,width,h,offset,r,options=style)=>{
        const px=x+side*(offset*Math.sin(angle)+r*Math.cos(angle))
        const pz=z+side*(offset*Math.cos(angle)-r*Math.sin(angle))
        w.label(text,px,y,pz,width,h,options)
      }
      label(side===1?'岩瀬浜方面':'南富山駅前方面',3.144,3.59,.383,-.333,.09)
      label(side===1?'For Iwasehama':'For Minami-Toyama',2.817,3.59,.236,-.333,.09)
      label(side===1?'5':'4',3.013,.619,.61,1.844,.09,{...style,bg:tint})
      label('富山駅    Toyama Sta.',3.013,4.325,.59,0,-.09,{...style,rotationY:style.rotationY+Math.PI})
    }
    for(const [z,len] of [[-36,31],[16.5,21]]) {
      const {along}=path.project(-28,z)
      function line(r,y,width,h,length,color,d=0) {
        const p=path.at(along+d,r*side)
        w.box(p.x,y,p.z,width,h,length,color,p.angle,false)
      }
      line(4.03,.039,.461,.063,len,0xa19b8e)
      line(4.03,.068,.249,.016,len,0xeab836)
      line(3.791,.066,.047,.013,len,0xf6f1da)
      for(let j=-len*.5;j<len*.5;j+=.5)line(4.03,.076,.25,.007,.014,0xab8330,j)
    }
  }
}

// The source lists a representative boarding point per stop. Add narrow
// opposing islands following the direction of travel at each site.
function streetPlatform(w,path,along,stop) {
  const {x,z,angle}=path.at(along)
  const cos=Math.cos(angle),sin=Math.sin(angle)
  const number=stop.id.match(/C\d+/)?.[0] || 'LRT'
  const blue=number>='C26'
  // C26 serves only the Iwasehama-bound direction in the GTFS stop times.
  for(const side of number==='C26'?[1]:[-1,1]) {
    const point=(r,d)=>[x+side*(r*cos+d*sin),z+side*(-r*sin+d*cos)]
    const part=(r,y,d,width,h,l,color,solid=false)=>{
      const [a,b]=point(r,d)
      w.box(a,y,b,width,h,l,color,angle)
      if(solid)w.solid(a,b,width,l).angle=angle
    }
    part(4.06,.095,0,1.28,.19,21,0xa49d8f)
    part(3.65,.199,0,.25,.018,20.96,0xf1bb48)
    part(3.45,.198,0,.043,.016,20.96,0xfff9dd)
    part(4.11,3.04,0,1.55,.13,14.3,0xe8eae6)
    part(4.11,2.946,0,1.48,.061,14.3,blue?0x008ab2:0xa33e36)
    for(const d of [-6.8,-2.3,2.3,6.8]) {
      part(4.55,1.56,d,.103,2.88,.11,0x525d63,true)
      part(4.11,2.84,d,1.42,.18,.083,0x72787a)
    }
    for(const d of [-4.6,4.6]) {
      part(4.38,.55,d,.37,.102,2.93,0x996948)
      for(const t of [-1.21,1.21])part(4.38,.34,d+t,.34,.34,.083,0x4a5256)
      part(4.54,1.02,d,.058,.072,4.44,0x72787a)
    }
    part(4.55,2.18,0,.089,.62,4.32,0x172731)
    for(const face of [-1,1]) {
      const [a,b]=point(4.55+face*.052,-face*.31)
      const [c,d]=point(4.55+face*.052,face*1.805)
      const rotationY=angle+side*face*Math.PI/2
      w.label(stop.n,a,2.18,b,3.49,.451,{rotationY,bg:'#182931',pixelsPerMeter:112})
      w.label(number,c,2.18,d,.635,.56,{rotationY,bg:blue?'#08708f':'#b03831',pixelsPerMeter:112})
    }
  }
}

function tracks(w) {
  const {south,east,north,marunouchi}=Object.fromEntries(transit.tracks.map(t=>[t.id,t.p]))
  // The sparse bend north of the station cuts the corner of a small OSM
  // building. Keep the slab east of it and west of the adjacent road.
  const northLine=[...north.slice(0,2),[11.9,-189.2],[11.6,-208],...north.slice(3)]
  const trunk=alignment([...northLine.reverse(),...south.slice(1)])
  const paths=[trunk,alignment([east[0],south[2],...east.slice(1)]),alignment(marunouchi)]
  const slab=trackFinish(),steel=batch(),wire=batch()
  paths.forEach((path,i)=>railBed(w,path,slab,steel,wire,i))
  steel.bake(w,new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular:0xb6c7cd,shininess:28})).receiveShadow=true
  wire.bake(w,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
  stationPlatform(w,trunk)
  for(const stop of transit.stops) {
    if(stop.kind!=='tram'||stop.n==='富山駅')continue
    const nearest=paths.map(path=>({path,...path.project(stop.x,stop.z)})).sort((a,b)=>a.dist-b.dist)[0]
    streetPlatform(w,nearest.path,nearest.along,stop)
  }
  return trunk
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

// Symmetric acceleration and braking over a prescribed distance and duration.
function journey(t,from,to,start,end,ramp) {
  const duration=end-start
  const dt=THREE.MathUtils.clamp(t-start,0,duration)
  const coast=duration-ramp
  const progress=dt<ramp ? dt*dt/(2*ramp) :
    dt>coast ? coast-(duration-dt)**2/(2*ramp) : dt-ramp/2
  return from+(to-from)*progress/coast
}

function pose(path,d,side) {
  // Use both bogies on bends, so a cab doesn't swing off the rails.
  const a=path.at(d-5,side),b=path.at(d+5,side)
  return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,angle:Math.atan2(b.x-a.x,b.z-a.z)}
}

export function buildTram(w) {
  const path=tracks(w)
  const south=vehicle(false),north=vehicle(true)
  const parked=pose(path,path.project(-28,16.5).along,-2)
  south.position.set(parked.x,w.heightAt(parked.x,parked.z)+.052,parked.z)
  south.rotation.y=parked.angle
  const shadow=vehicleShade()
  north.add(shadow)
  south.add(shadow.clone())
  w.add(south)
  w.add(north)
  w.solid(parked.x,parked.z,2.56,19).angle=parked.angle
  const obstacle=w.solid(0,0,2.56,19)

  // Scale the middle leg to meet the avenue at 14 and 134 seconds, in
  // sync with the traffic loop. Dwell at three actual boarding locations.
  const approach=path.project(-11.8,474).along
  const shinTomicho=path.project(-14,306.8).along
  const station=path.project(-28.4,-20.6).along
  const canal=path.project(4.4,-289.9).along
  const crossing=path.project(-19.2,103.5).along
  const speed=(shinTomicho-crossing)/22
  const arrival=34+8+(shinTomicho-station)/speed
  function moveTram(elapsed,player) {
    const phase=(elapsed+46)%240
    const t=Math.min(phase,240-phase)
    const d=t<34 ? journey(t,approach,shinTomicho,0,24,6) :
      t<86 ? journey(t,shinTomicho,station,34,arrival,8) :
      journey(t,station,canal,86,118,6)
    const {x,z,angle}=pose(path,d,2)
    north.userData.reverse(phase>120)
    north.rotation.y=angle+Math.PI
    const dx=Math.sin(angle)*5,dz=Math.cos(angle)*5
    const a=w.heightAt(x-dx,z-dz),b=w.heightAt(x+dx,z+dz)
    north.position.set(x,(a+b)*.5+.052,z)
    north.rotation.x=Math.atan2(b-a,10)
    obstacle.x=moveTram.x=x
    obstacle.z=moveTram.z=z
    obstacle.angle=angle
    if(!player)return
    // Deflect the pedestrian smoothly in the tram's local frame. Check
    // the alternative side if the preferred side abuts a mast or bench.
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const px0=(player.x-x)*cos-(player.z-z)*sin
    const pz0=((player.z-z)*cos+(player.x-x)*sin)*(phase>120?1:-1)
    if(Math.abs(px0)>1.63 || pz0 < -9.8 || pz0>13.8)return
    const clearance=1.63*THREE.MathUtils.smoothstep(13.8-pz0,0,4)
    if(Math.abs(px0)>=clearance)return
    const preferred=px0<0?-1:1
    for(const side of [preferred,-preferred]) {
      const shift=clearance*side-px0
      const px=player.x+cos*shift,pz=player.z-sin*shift
      if(!w.blocked(px,pz)) {
        player.x=px
        player.z=pz
        break
      }
    }
  }
  moveTram(0)
  return moveTram
}
