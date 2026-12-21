import * as THREE from 'three'

const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const up = vec(0, 1, 0)
const tau = 2 * Math.PI
const direction = (a, y = 0) => vec(Math.sin(a), y, Math.cos(a))

// A whole grove is drawn in four batches, with no per-tree scene traversal.
class Grove {
  xyz = []
  rgb = []
  normal = []
  uv = []
  indices = []

  point(p, n, color, u, v) {
    this.xyz.push(p.x, p.y, p.z)
    this.normal.push(n.x, n.y, n.z)
    this.rgb.push(color.r, color.g, color.b)
    this.uv.push(u, v)
  }

  draw(w, map, leaves = true) {
    if (!this.xyz.length) return
    const geometry = new THREE.BufferGeometry()
    for (const [name, data, size] of [
      ['position', this.xyz, 3], ['color', this.rgb, 3],
      ['normal', this.normal, 3], ['uv', this.uv, 2],
    ]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    geometry.setIndex(this.indices)
    const material = new THREE.MeshLambertMaterial({
      map, vertexColors: true,
      alphaTest: leaves ? 0.34 : 0,
      side: leaves ? THREE.DoubleSide : THREE.FrontSide,
    })
    // Each tuft has its own rounded normal field. Both sides of the
    // thin leaves transmit sunlight so passing behind one shouldn't pop.
    if (leaves) material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;'
      )
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    w.add(mesh)
    // Typed arrays now own the data, release the temporary JS arrays.
    for (const array of [this.xyz, this.rgb, this.normal, this.uv, this.indices]) array.length = 0
  }
}

function texture(paint) {
  const canvas = document.createElement('canvas')
  canvas.height = canvas.width = 512
  paint(canvas.getContext('2d',{willReadFrequently:true}))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function barkMap(c, rand) {
  c.fillStyle = '#928577'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 6200; i++) {
    const x = rand(0, 512), y = rand(0, 512)
    const h = rand(4, i < 1200 ? 87 : 22)
    const b = rand(0, 1)
    c.fillStyle = b < .25 ? '#332a24a2' : b < .57 ? '#b5aa9366' : '#51453861'
    const a = x + rand(-10, 4), tip = x + rand(-3, 3), d = x + rand(-1, 9)
    c.beginPath()
    for (let v = y; v + h > 0; v -= 512) {
      c.moveTo(x, v)
      c.quadraticCurveTo(a, v + h / 2, tip, v + h)
      c.quadraticCurveTo(d, v + h / 2, x, v)
    }
    c.fill()
  }
}

// A spray of twigs with pairs of pointed leaves. Pale leaf margins and
// a light/dark fold along the midrib stay visible from under the canopy.
function leafMap(c, rand) {
  const leaf = (x, y, a, size, light) => {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(size, size)
    c.fillStyle = 'hsl(' + rand(69, 93) + ', 45%, ' + light + '%)'
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-.35, -.22, -.23, -.58, 0, -1)
    c.bezierCurveTo(.17, -.68, .43, -.22, 0, 0)
    c.fill()
    c.fillStyle = '#293f1438'
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-.35, -.22, -.23, -.58, 0, -1)
    c.lineTo(.04, -.32)
    c.fill()
    c.restore()
  }
  for (let i = 0; i < 16; i++) {
    const angle = (i % 9 - 4) * .42 + rand(-.22, .22)
    const reach = rand(126, 194) * (i > 13 ? .74 : 1)
    const x = 256 + Math.sin(angle) * reach
    const y = 266 - Math.cos(angle) * reach
    const x0 = 256 + rand(-18, 18), y0 = rand(277, 494)
    c.beginPath()
    c.moveTo(256, 505)
    c.lineTo(x0, y0)
    c.lineTo(x, y)
    c.strokeStyle = '#695337'
    c.lineWidth = rand(2, 4)
    c.stroke()
    for (let j = 0; j < 13; j++) {
      const t = .18 + .067 * j
      const u = x0 + (x - x0) * t
      const v = y0 + (y - y0) * t
      leaf(u, v, angle * .82 + (j % 2 === 0 ? 1 : -1) * rand(.49, 1.67),
        rand(30, 60), rand(37, 73) + t * 11)
    }
    leaf(x, y, angle, rand(38, 59), rand(63, 84))
  }
}

function perennialMap(c, rand, flowers) {
  for (let i = 0; i < 120; i++) {
    const x = 256 + rand(-214, 214)
    const y = 450 - (1 - Math.abs(x - 256) / 365) * rand(65, 405)
    const base = 256 + rand(-75, 75), bend = rand(40, 160)
    const width = rand(9, 34)
    c.beginPath()
    c.moveTo(base, 512)
    c.quadraticCurveTo(x, y - bend, x, y)
    c.quadraticCurveTo(x - Math.sign(x - base) * width, y - bend * .7, base - width, 512)
    c.fillStyle = 'hsl(' + rand(69, 106) + ', 47%, ' + rand(24, 58) + '%)'
    c.fill()
  }
  if (!flowers) return
  for (let i = 0; i < 28; i++) {
    const x = rand(58, 454)
    const y = rand(58, 234) + Math.abs(256 - x) * .26
    c.beginPath()
    c.moveTo(x, y + 8)
    c.lineTo(256, 499)
    c.lineWidth = 4
    c.strokeStyle = '#678533'
    c.stroke()
    for (let k = 0; k < 6; k++) {
      const a = k * tau / 6
      c.beginPath()
      c.ellipse(x + 13 * Math.sin(a), y + 13 * Math.cos(a), 13, 18, -a, 0, tau)
      c.fillStyle = k < 2 ? '#fa95a6' : '#ffdfdf'
      c.fill()
    }
    c.beginPath()
    c.arc(x, y, 9, 0, tau)
    c.fillStyle = '#ffc82b'
    c.fill()
  }
}

function grainMap(c, color, deviation, rand) {
  const pixels = c.createImageData(512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = rand(-deviation, deviation)
    for (let j = 0; j < 3; j++) pixels.data[i + j] = color[j] + noise
    pixels.data[i + 3] = 255
  }
  c.putImageData(pixels, 0, 0)
}

export function makeFoliage(w) {
  let seed = 17441
  function rand(min, max) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return min + (max - min) * seed / 4294967296
  }
  const bark = new Grove(), foliage = new Grove()
  const grasses = new Grove(), petals = new Grove()
  const soil = new THREE.MeshLambertMaterial({map: texture(c => grainMap(c, [74, 55, 41], 46, rand))})
  const stone = new THREE.MeshLambertMaterial({map: texture(c => {
    grainMap(c, [184, 177, 165], 19, rand)
    const shade = c.createLinearGradient(0, 0, 0, 512)
    shade.addColorStop(0, '#35211161')
    shade.addColorStop(.18, '#35211104')
    shade.addColorStop(1, '#3521111f')
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 512)
  })})

  function branch(path, radii, sides) {
    const index = bark.xyz.length / 3
    const tangent = vec(), right = vec(1, 0, 0), forward = vec()
    let length = rand(0, 1)
    for (let i = 0; i < path.length; i++) {
      const p = path[i]
      if (i) length += p.distanceTo(path[i - 1])
      tangent.subVectors(path[i + 1] || p, path[i - 1] || p).normalize()
      forward.crossVectors(tangent, right).normalize()
      right.crossVectors(forward, tangent).normalize()
      const r = radii[i]
      const edge = rand(.95, 1.05)
      for (let k = 0; k <= sides; k++) {
        const a = tau * k / sides
        const n = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(forward, Math.sin(a))
        const point = p.clone().addScaledVector(n, r * (k && k !== sides ? rand(.95, 1.05) : edge))
        const tone = point.y < .12 ? .28 : (.61 + Math.min(.18, r)) * rand(.78, 1.12)
        bark.point(point, n, new THREE.Color(tone, tone, tone), k / sides, length * .72)
        if (!i || k === sides) continue
        const v = index + i * (sides + 1) + k, u = v - sides - 1
        bark.indices.push(u, u + 1, v, v, u + 1, v + 1)
      }
    }
  }

  // Curved crossed cards anchored at the growing tip of each branch.
  function spray(batch, base, width, height, angle, tilt, color) {
    if (base.y > 2.2 && Math.cos(tilt) * height < 2.2 - base.y)
      tilt = Math.acos((2.2 - base.y) / height)
    const idx = batch.xyz.length / 3
    const u = direction(angle + Math.PI / 2)
    const v = direction(angle).multiplyScalar(Math.sin(tilt)).addScaledVector(up, Math.cos(tilt))
    const normal = direction(angle, .82).normalize()
    const root = base.clone().addScaledVector(v, -.07 * height)
    const edge = (s, t) => {
      const p = root.clone().addScaledVector(u, (s - .5) * width).addScaledVector(v, height * t)
      const n = normal.clone().addScaledVector(u, s - .5).addScaledVector(up, t - .5).normalize()
      batch.point(p, n, color.clone().multiplyScalar(.47 + t * .78), s, t)
    }
    edge(0, 0); edge(1, 0); edge(1, 1); edge(0, 1)
    const mid = root.addScaledVector(v, height * .5)
    if (batch === foliage) mid.addScaledVector(up, width * .13)
    else mid.addScaledVector(direction(angle), width * .06)
    batch.point(mid, normal, color, .5, .5)
    for (let i = 0; i < 4; i++) batch.indices.push(idx + i, idx + (i + 1) % 4, idx + 4)
  }

  function tree(x, z, height = 7) {
    const radius = rand(.32, .39) * height
    const clearance = Math.max(2.2, height * rand(.30, .375))
    const rise = height - clearance
    const thick = height * rand(.018, .026)
    const crown = vec(x + rand(-.19, .19), clearance, z + rand(-.19, .19))
    branch([
      vec(x, -.04, z), vec(x, .22, z),
      vec(x + rand(-.06, .06), clearance * .53, z + rand(-.07, .07)), crown,
      crown.clone().addScaledVector(up, .17 * rise),
    ], [1.52 * thick, 1.1 * thick, thick, .85 * thick, .62 * thick], 10)
    w.solid(x, z, 2.4 * thick, 2.4 * thick)
    w.shade(x, z, thick * 7, thick * 7, .65)
    w.shade(x, z, radius * 2.08, radius * 2.08, .14)
    const phase = rand(0, tau)
    const tint = new THREE.Color().setHSL(rand(.18, .277), rand(.4, .60), rand(.57, .72), THREE.SRGBColorSpace)

    // Zelkova-like crown with broad, upward forks and secondary side shoots.
    for (let i = 0; i < 7; i++) {
      const az = phase + i * tau / 6 + rand(-.27, .27)
      const reach = radius * (i ? rand(.36, .61) : .08)
      const lift = rise * (i ? rand(.38, .61) : .70)
      const path = [crown.clone().addScaledVector(up, rise * (i ? rand(-.025,.14) : .13))]
      for (let j = 1; j <= 3; j++) {
        const p = crown.clone().addScaledVector(direction(az + rand(-.3, .3)), reach * j / 3)
        p.y += lift * j / 3 + (path[0].y - crown.y) * (1 - j / 3)
        path.push(p)
      }
      branch(path, [thick * .53, thick * .40, thick * .28, thick * .14], 6)
      for (let j = 0; j < 5; j++) {
        const start = path[1 + Math.ceil(j * .5)]
        const a = az + (j % 2 ? -1 : 1) * rand(.32, 1.3)
        const tip = start.clone().addScaledVector(direction(a), rand(.14, .27) * radius)
        tip.y += rise * rand(.045, .16)
        const fork = start.clone().lerp(tip, .61).addScaledVector(direction(a + 1.6), .13)
        branch([start, fork, tip], [thick * .21, thick * .13, .009], 4)
        for (let k = 0; k < 3; k++) {
          const origin = k ? tip : fork
          const dir = a + (k - 1) * rand(1.12, 2)
          const end = origin.clone().addScaledVector(direction(dir), radius * rand(.08, .15))
          end.y += rise * rand(-.04, .085)
          branch([origin, end], [.016, .004], 3)
          const reachUp = (end.y - clearance) / rise
          const color = tint.clone().multiplyScalar((.48 + reachUp * .91) * rand(.65, 1.33))
          for (let l = 0; l < 3; l++) {
            const size = radius * rand(.33, .545)
            spray(foliage, end, size * 1.14, size, dir + l * 2.09 + rand(-.5, .5),
              rand(.15, 2.33), color)
          }
        }
      }
    }
  }

  function bed(x, z, width, depth) {
    const coping = 0xddd6c7
    const rim = Math.min(.12, width * .11, depth * .11)
    w.solid(x, z, width, depth)
    w.shade(x, z, width + .86, depth + .86, .5)
    w.box(x, .055, z, width - .1, .11, depth - .1, 0x746e64)
    w.box(x, .24, z, width - .035, .31, depth - .035, stone)
    w.box(x, .40, z, width - rim, .025, depth - rim, soil)
    for (const s of [-1, 1]) {
      w.box(x + s * (width - rim) / 2, .43, z, rim, .08, depth, coping)
      w.box(x, .43, z + s * (depth - rim) / 2, width - 2 * rim, .08, rim, coping)
    }
    const cols = Math.min(40, Math.ceil(width / .45))
    const rows = Math.min(40, Math.ceil(depth / .45))
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const u = (i + rand(.3, .7)) / cols - .5
        const v = (j + rand(.3, .7)) / rows - .5
        const base = vec(x + u * (width - 2 * rim), .413, z + v * (depth - 2 * rim))
        const edge = !i || !j || i === cols - 1 || j === rows - 1
        const flower = edge && Math.sin((i + j) * .85 + x) > -.24
        const batch = edge ? (flower ? petals : grasses) : foliage
        const color = new THREE.Color(edge ? 0xffffff : 0xb6c483).multiplyScalar(rand(.72, 1.3))
        const size = edge ? rand(.39, .57) : rand(.54, .72)
        const angle = rand(0, tau)
        for (let k = 0; k < (edge ? 3 : 5); k++) {
          spray(batch, base, size * 1.36, size * rand(.78, 1.18), angle + k * 2.4 + rand(-.43, .43),
            edge ? rand(.12, .66) : rand(.09, 1.05), color)
        }
      }
    }
  }

  function finish() {
    seed = 41019
    const wood = texture(c => barkMap(c, rand))
    wood.wrapT = THREE.RepeatWrapping
    bark.draw(w, wood, false)
    foliage.draw(w, texture(c => leafMap(c, rand)))
    grasses.draw(w, texture(c => perennialMap(c, rand, false)))
    petals.draw(w, texture(c => perennialMap(c, rand, true)))
  }
  return { tree, bed, finish }
}
