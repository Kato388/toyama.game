import * as T from 'three'
import skyline from './tateyama.webp'

// The DEM projection is cylindrical. Its horizontal axis spans true bearings
// −5° to 190°. The station's local negative Z is 26.85° east of true north.
export function buildMountains(w) {
  const radius = 1320
  const geometry = new T.PlaneGeometry(1, 1, 195, 1)
  const {position, uv} = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const bearing = T.MathUtils.degToRad(195 * uv.getX(i) - 5 - 26.85)
    const slope = T.MathUtils.lerp(-.031, .34, uv.getY(i))
    position.setXYZ(i, radius * Math.sin(bearing), radius * slope, -radius * Math.cos(bearing))
  }

  const map = new T.TextureLoader().load(skyline)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map, fog: false, depthWrite: false, alphaTest: .45, toneMapped: false
  })
  // Let the last band of foothills fade into the same haze as the
  // distant buildings, including when the player is above the rooftops.
  const haze = {value:new T.Color()}
  material.onBeforeCompile=shader=>{
    shader.uniforms.haze=haze
    shader.fragmentShader='uniform vec3 haze;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      outgoingLight = mix(haze, outgoingLight, smoothstep(.006, .19, vMapUv.y));
      #include <opaque_fragment>`)
  }
  const mountains = new T.Mesh(geometry, material)
  mountains.frustumCulled = false
  mountains.onBeforeRender = (renderer, scene, camera) => {
    haze.value.copy(scene.fog.color)
    mountains.position.copy(camera.position)
    mountains.updateMatrixWorld()
  }
  w.add(mountains)

  const daylight = new T.Color(0xffffff)
  const night = new T.Color(0x374c70)
  return (strength = 1) => material.color.lerpColors(night, daylight, T.MathUtils.clamp(strength, 0, 1))
}
