import * as T from 'three'
import data from './terrain.json' with {type:'json'}

const {origin, step, size, relativeCm} = data
export const stationElevation = data.stationElevation
export const terrainGrid = {origin,step}

const bytes = atob(relativeCm)
const elevation = new Float32Array(size * size)
for (let i = 0; i < elevation.length; i++) {
  const word = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8)
  elevation[i] = (word << 16 >> 16) / 100
}

// Ground surfaces and movement share these exact triangles. A transformed
// grid can provide level floors under the hand-modelled station and shops.
export function createTerrain(transform) {
  const heights = transform ? elevation.map((h, i) => transform(
    h, origin + step * (i % size), origin + step * Math.floor(i / size)
  )) : elevation

  function groundHeight(x, z) {
    const u = Math.max(0, Math.min(size - 1, (x - origin) / step))
    const v = Math.max(0, Math.min(size - 1, (z - origin) / step))
    const column = Math.min(size - 2, Math.floor(u))
    const row = Math.min(size - 2, Math.floor(v))
    const dx = u - column, dz = v - row
    const a = row * size + column, b = a + 1, c = a + size, d = c + 1
    if (dx + dz <= 1) {
      return heights[a] + (heights[b] - heights[a]) * dx + (heights[c] - heights[a]) * dz
    }
    return heights[d] + (heights[c] - heights[d]) * (1 - dx) + (heights[b] - heights[d]) * (1 - dz)
  }

  function terrainGeometry() {
    const count = size * size
    const position = new Float32Array(count * 3)
    const uv = new Float32Array(count * 2)
    const index = new Uint32Array((size - 1) ** 2 * 6)
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const i = row * size + column
        const x = origin + step * column, z = origin + step * row
        position.set([x, heights[i], z], i * 3)
        uv.set([x, -z], i * 2)
        if (row < size - 1 && column < size - 1) {
          const offset = (row * (size - 1) + column) * 6
          index.set([i, i + size, i + 1, i + 1, i + size, i + size + 1], offset)
        }
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(position, 3))
    geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
    geometry.setIndex(new T.BufferAttribute(index, 1))
    geometry.computeVertexNormals()
    return geometry
  }

  return {groundHeight, terrainGeometry}
}

export const {groundHeight, terrainGeometry} = createTerrain()
