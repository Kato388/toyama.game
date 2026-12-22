import * as T from 'three'

export function daylight(renderer,scene,sky,lightMountains,low,glow,groundAt=()=>0) {
  scene.fog=new T.FogExp2(0xc4d5de,.0048)
  sky.mapping=T.UVMapping
  const dome=new T.Mesh(new T.SphereGeometry(1660,64,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}))
  dome.material.onBeforeCompile=shader=>{
    shader.uniforms.haze={value:scene.fog.color}
    shader.fragmentShader='uniform vec3 haze;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      outgoingLight=mix(haze,outgoingLight,smoothstep(.498,.537,vMapUv.y));
      #include <opaque_fragment>`)
  }
  dome.rotation.y=2.9
  dome.renderOrder=-999
  scene.add(dome)
  if(!low) {
    const env=document.createElement('canvas')
    env.width=512
    env.height=256
    env.getContext('2d').drawImage(sky.image,0,0,512,256)
    scene.environment=new T.CanvasTexture(env)
    scene.environment.mapping=T.EquirectangularReflectionMapping
    scene.environment.colorSpace=T.SRGBColorSpace
    scene.environmentRotation.y=2.9
  }
  const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight()
  sun.castShadow=true
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=low?T.BasicShadowMap:T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:.5,far:218})
  sun.shadow.camera.updateProjectionMatrix()
  const res=low?1536:Math.min(4096,renderer.capabilities.maxTextureSize)
  sun.shadow.mapSize.set(res,res)
  sun.shadow.bias=-.000105
  sun.shadow.normalBias=.036
  sun.shadow.radius=1.6
  scene.add(hemi,sun,sun.target)
  const angles=[
    {at:[-20,89,41],sky:[1.36,1.57,1.72],fog:0xd5e5ed,top:0xd6eaff,bottom:0xe0d3c3,ambient:1.42,color:0xfff4e2,power:2.55,light:1},
    {at:[-70,50,39],sky:[1.16,1.37,1.51],fog:0xc4d5de,top:0xc1deff,bottom:0xd9ba9d,ambient:1.48,color:0xffe7c9,power:3.17,light:1},
    {at:[-87,24,19],sky:[1.96,.78,.44],fog:0xf0b498,top:0xe5cced,bottom:0xe29a87,ambient:1.2,color:0xff965e,power:4.1,light:.53},
    {at:[30,65,-40],sky:[.034,.053,.14],fog:0x273659,top:0x84a7e1,bottom:0xbfa7b5,ambient:1.04,color:0x82abff,power:.31,light:.06}
  ]
  const offset=new T.Vector3()
  function set(i) {
    const p=angles[i]
    glow.visible=i>=2
    glow.opacity=i===3?.38:.15
    dome.material.color.setRGB(...p.sky)
    scene.fog.color.set(p.fog)
    scene.environmentIntensity=.21*p.light
    lightMountains(p.light)
    hemi.color.set(p.top)
    hemi.groundColor.set(p.bottom)
    hemi.intensity=p.ambient
    sun.color.set(p.color)
    sun.intensity=p.power
    offset.set(...p.at)
    sun.position.copy(sun.target.position).add(offset)
    renderer.shadowMap.needsUpdate=true
  }
  function update(camera) {
    const {x,y,z}=camera.position
    const floor=groundAt(x,z)
    const targetY=floor+(y-floor>60 && y-floor<100?55:0)
    dome.position.copy(camera.position)
    if(Math.abs(sun.target.position.y-targetY)>18 || (sun.target.position.x-x)**2+(sun.target.position.z-z)**2>48*48) {
      sun.target.position.set(x,targetY,z)
      sun.position.copy(sun.target.position).add(offset)
      renderer.shadowMap.needsUpdate=true
    }
  }
  set(1)
  return {set,update}
}

// Software WebGL exposes the same walkable city on computers without a GPU.
// Avoid the environment convolution and per-pixel PBR work on those devices.
export function simplify(scene) {
  const cache=new Map()
  scene.traverse(o=>{
    if(o.material?.isMeshStandardMaterial) {
      const m=o.material
      if(!cache.has(m))cache.set(m,new T.MeshLambertMaterial({
        color:m.color,map:m.map,vertexColors:m.vertexColors,side:m.side,alphaTest:m.alphaTest,
        emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,
        transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,
        polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits
      }))
      o.material=cache.get(m)
    }
    if(o.material?.map)o.material.map.anisotropy=Math.min(2,o.material.map.anisotropy)
  })
}
