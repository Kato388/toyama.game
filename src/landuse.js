import * as T from 'three'
import land from './landuse.json' with {type:'json'}
import {canvasMap, drawing, random} from './world.js'
import {makeFoliage} from './foliage.js'
import {car, trafficPaint, wheel} from './life.js'

// Rendering and the map share clipped polygons, including the paths and
// parking aisles that cut holes in city parks.
const layers = [
  ['wood', 0x627a3e, '#26564b'], ['park', 0x8ca651, '#32675b'],
  ['lawn', 0x96a955, '#3a705a'], ['field', 0xbda477, '#686952'],
  ['parking', 0x727374, '#374958'], ['path', 0xcabfaf, '#8b9b99']
]

export function paintLanduse(c) {
  for(const [key,,fill] of layers) {
    c.fillStyle=fill
    for(const polygon of land[key]) {
      c.beginPath()
      for(const ring of polygon) {
        c.moveTo(...ring[0])
        for(let i=1;i<ring.length;i++)c.lineTo(...ring[i])
        c.closePath()
      }
      c.fill('evenodd')
    }
  }
  c.fillStyle='#245347'
  for(const [x,z] of land.trees)c.fillRect(x-2,z-2,4,4)
}

// Neutral tile detail multiplied by vertex colour. Seams wrap at 4 m.
function grain(style) {
  const ctx=drawing(512,512), rnd=random(428)
  const pixels=ctx.createImageData(512,512)
  for(let i=0;i<pixels.data.length;i+=4) {
    let light=255-rnd()*(style==='grass'?112:56)
    if(style==='stone') {
      const u=(i>>2)%512,v=i>>11
      if(v%32<1 || (u+32*Math.floor(v/32))%64<1) light*=.63
    }
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=light
    pixels.data[i+3]=255
  }
  ctx.putImageData(pixels,0,0)
  if(style==='grass') {
    for(let i=0;i<17000;i++) {
      const x=rnd()*512,z=rnd()*512
      ctx.strokeStyle=rnd()>.5?'#979f8345':'#f9f6b170'
      ctx.beginPath()
      ctx.moveTo(x,z)
      ctx.lineTo(x+4*rnd()-2,z-4*rnd()-1)
      ctx.stroke()
    }
  }
  return canvasMap(ctx,true)
}

function ground(w) {
  function surface(style,keys) {
    const xyz=[], uv=[], colors=[], indices=[]
    const rgb=new T.Color()
    function point(x,z,y=.011) {
      xyz.push(x,w.heightAt(x,z)+y,z)
      uv.push(x/4,z/4)
      colors.push(rgb.r,rgb.g,rgb.b)
    }
    function drape(a,b,c) {
      // Subdivide park and parking polygons before projecting onto the DEM.
      const len=(p,q)=>(p.x-q.x)**2+(p.y-q.y)**2
      const ab=len(a,b),bc=len(b,c),ca=len(c,a)
      const length=Math.max(ab,bc,ca)
      if(length>8**2) {
        if(bc>ab && bc>=ca)return drape(b,c,a)
        if(ca>ab && ca>bc)return drape(c,a,b)
        const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
        drape(a,m,c)
        drape(m,b,c)
        return
      }
      const i=xyz.length/3
      for(const p of [a,b,c])point(p.x,p.y,.033)
      indices.push(i,i+2,i+1)
    }
    for(const [key,color] of layers) {
      if(!keys.includes(key))continue
      rgb.set(color)
      for(const rings of land[key]) {
        const [outer,...holes]=rings.map(ring=>ring.map(([x,z])=>new T.Vector2(x,z)))
        const faces=T.ShapeUtils.triangulateShape(outer,holes)
        const vertices=[outer,...holes].flat()
        for(const [i,j,k] of faces)drape(vertices[i],vertices[j],vertices[k])
      }
    }
    if(style==='asphalt') {
      rgb.set(0xf7f5e8)
      for(const [x,z,a,n] of land.bays) {
        const c=Math.cos(a),s=Math.sin(a)
        function stripe(u,v,width,depth) {
          const i=xyz.length/3
          for(const t of [v-depth/2,v+depth/2])for(const b of [u-width/2,u+width/2])
            point(x+b*c+t*s,z-b*s+t*c,.058)
          indices.push(i,i+2,i+1,i+2,i+3,i+1)
        }
        for(let i=0;i<=n;i++)stripe((i-n/2)*2.5,0,.10,4.86)
        stripe(0,2.38,n*2.5,.10)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({
      map:grain(style),vertexColors:true,polygonOffset:true,polygonOffsetFactor:-.8
    }))
    mesh.receiveShadow=true
    w.add(mesh)
  }
  surface('grass',['wood','park','lawn'])
  surface('stone',['path'])
  surface('asphalt',['parking','field'])
}

// Store one copy of each tree and vehicle mesh. Refresh the nearby instance
// matrices only after moving several metres. Collision remains city-wide.
function nearby(w) {
  const batches=[]
  function model(geometry,material,range) {
    const items=[]
    batches.push({geometry,material,range,items})
    return (x,z,matrix)=>items.push({x,z,matrix})
  }
  function finish() {
    for(const batch of batches) {
      const {geometry,material,items}=batch
      const mesh=new T.InstancedMesh(geometry,material,items.length)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      w.add(mesh)
      batch.mesh=mesh
    }
    let lastX=Infinity,lastZ=Infinity
    return (x,z)=>{
      if((lastX-x)**2+(lastZ-z)**2<100)return
      lastX=x
      lastZ=z
      for(const {mesh,range,items} of batches) {
        mesh.count=0
        for(const item of items) {
          if((item.x-x)**2+(item.z-z)**2<range*range)
            mesh.setMatrixAt(mesh.count++,item.matrix)
        }
        mesh.visible=mesh.count>0
        mesh.instanceMatrix.needsUpdate=true
        mesh.boundingSphere=null
      }
    }
  }
  return {model,finish}
}

function trees(w,model,rnd) {
  const parts=[]
  const tree=makeFoliage({
    add:mesh=>parts.push(model(mesh.geometry,mesh.material,275)),
    shade(){},solid(){}
  })
  tree.tree(0,0,8)
  tree.finish()
  for(const [x,z] of land.trees) {
    if(w.blocked(x,z,.95))continue
    const h=.82+rnd()*.56, r=.72+rnd()*.59
    const matrix=new T.Matrix4().makeRotationY(rnd()*2*Math.PI)
      .scale(new T.Vector3(r,h,r)).setPosition(x,w.heightAt(x,z),z)
    for(const part of parts)part(x,z,matrix)
    w.shade(x,z,4*r,4*r,.22)
    w.shade(x,z,1.3*r,1.3*r,.5)
    w.obstacle([[x-.16,z-.16],[x-.16,z+.16],[x+.16,z+.16],[x+.16,z-.16]])
  }
}

function parking(w,model,rnd) {
  const material=trafficPaint()
  const tire=model(wheel(),material,126)
  const fleet=[car(0x303744),car(0xd9dcdf),car(0xf3eee2,false,true),car(0x8a9d96,false,true)]
  for(const body of fleet)body.draw=model(body.geometry,material,126)
  for(const [x,z,angle,n] of land.bays) {
    for(let i=0;i<n;i++) {
      if(rnd()>.12)continue
      const body=fleet[Math.floor(rnd()*fleet.length)]
      const u=2.5*(i+.5-n/2)
      const a=x+Math.cos(angle)*u,b=z-Math.sin(angle)*u
      const ry=angle+(rnd()>.48?Math.PI:0)
      const c=Math.cos(ry),s=Math.sin(ry)
      const {w:half,l,axles,radius}=body
      const pt=(p,q)=>[a+c*p+s*q,b-s*p+c*q]
      const outline=[pt(half,l),pt(half,-l),pt(-half,-l),pt(-half,l)]
      if(w.blocked(a,b) || outline.some(p=>w.blocked(...p)))continue
      w.obstacle(outline)
      const pose=new T.Matrix4().makeRotationY(ry).setPosition(a,w.heightAt(a,b)+.037,b)
      body.draw(a,b,pose)
      for(const axle of axles)for(const side of [-1,1]) {
        const offset=new T.Matrix4().makeScale(radius,radius,radius)
          .setPosition((half-radius*.18)*side,radius,axle)
        tire(a,b,pose.clone().multiply(offset))
      }
      for(const t of [-.52,0,.52]) {
        const [px,pz]=pt(0,t*l)
        w.shade(px,pz,half*2.55,half*2.55,.56)
      }
    }
  }
}

export function buildLanduse(w) {
  const {model,finish}=nearby(w)
  ground(w)
  trees(w,model,random(16201))
  parking(w,model,random(109))
  return finish()
}
