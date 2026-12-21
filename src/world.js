import * as T from 'three'
import {collisions} from './collision.js'

export function drawing(width,height) {
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  return c.getContext('2d',{willReadFrequently:true})
}

export function canvasMap(ctx,repeat=false) {
  const m=new T.CanvasTexture(ctx.canvas)
  m.colorSpace=T.SRGBColorSpace
  if(repeat) m.wrapS=m.wrapT=T.RepeatWrapping
  m.anisotropy=4
  return m
}

export function random(seed=1) {
  return ()=> (seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296
}

// Batch one draw per geometry/material rather than one draw per facade detail.
export function makeWorld(scene) {
  const batches=new Map(), labels=[]
  const standard=new T.MeshStandardMaterial({roughness:.71})
  const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry()
  const pose=new T.Object3D()
  const add=object=>scene.add(object)
  const physics=collisions()
  function instance(geometry,paint,x,y,z,w,h,d,ry=0,cast=true,rx=0) {
    const material=paint?.isMaterial ? paint : standard
    // Separate the station, waterfront and civic district so the renderer
    // can discard distant details before submitting their instance buffers.
    const district=material!==standard ? '' : Math.floor((x+175)/350)+','+Math.floor((z+175)/350)
    const k=geometry.id+':'+material.id+':'+cast+':'+district
    if(!batches.has(k)) batches.set(k,{geometry,material,cast,items:[]})
    pose.position.set(x,y,z)
    pose.rotation.set(rx,ry,0,'YXZ')
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    batches.get(k).items.push([pose.matrix.clone(),material===standard ? paint : null])
  }
  function box(x,y,z,w,h,d,mat,ry=0,cast=true) {
    instance(cube,mat,x,y,z,w,h,d,ry,cast)
  }
  const ctx=drawing(128,128)
  ctx.filter='blur(10px)'
  ctx.fillStyle='#090919'
  ctx.fillRect(23,23,82,82)
  const shadowTex=canvasMap(ctx), shadows=new Map()
  function shade(x,z,w,d,opacity=.5) {
    const alpha=Math.round(opacity*8)/8
    if(!shadows.has(alpha)) shadows.set(alpha,new T.MeshBasicMaterial({
      map:shadowTex,transparent:true,depthWrite:false,opacity:alpha
    }))
    instance(plane,shadows.get(alpha),x,.03,z,w*1.45,d*1.45,1,0,false,-Math.PI/2)
  }
  function label(text,x,y,z,width,height,options={}) {
    const ratio=width/height
    const h=Math.max(18,Math.min(320,Math.round(height*(options.pixelsPerMeter||178)),Math.floor(1536/ratio)))
    const w=Math.max(10,Math.min(1980,Math.round(ratio*h)))
    labels.push({text,x,y,z,width,height,w,h,options})
  }
  function signs() {
    // Pack similarly tall signs onto a few atlases to retain crisp bilingual type.
    for(const lit of [true,false]) {
      const items=labels.filter(v=>(v.options.lit??true)===lit).sort((a,b)=>b.h-a.h)
      while(items.length) {
        let x=4,y=4,row=0
        const c=drawing(2048,2048), vertices=[],uv=[],normals=[],indices=[]
        for(;items.length;) {
          const s=items[0],{w,h,text,options:o}=s
          if(x+w+4>2048) {x=4;y+=row+8;row=0}
          if(y+h+4>2048) break
          row=Math.max(row,h)
          items.shift()
          c.save()
          c.fillStyle=o.bg||'transparent'
          c.fillRect(x-2,y-2,w+4,h+4)
          c.fillStyle=o.fg||'#fff'
          const fs=Math.floor(h*.76)
          c.font=(o.weight||700)+' '+fs+'px '+(o.font||'sans-serif')
          c.textAlign='center'
          c.textBaseline='middle'
          c.letterSpacing=((o.spacing||0)*fs)+'px'
          c.fillText(text,x+w/2,y+h*.53,w*.96)
          c.restore()
          const r=o.rotationY||0,cos=Math.cos(r),sin=Math.sin(r),base=vertices.length/3
          for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]) {
            vertices.push(s.x+(a-.5)*s.width*cos,s.y+(b-.5)*s.height,s.z-(a-.5)*s.width*sin)
            uv.push((x+w*a)/2048,1-(y+h*(1-b))/2048)
            normals.push(sin,0,cos)
          }
          indices.push(base,base+1,base+2,base+1,base+3,base+2)
          x+=w+8
        }
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
        g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        g.setIndex(indices)
        const Mat=lit?T.MeshBasicMaterial:T.MeshLambertMaterial
        const mesh=new T.Mesh(g,new Mat({map:canvasMap(c),alphaTest:.33,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
        mesh.receiveShadow=!lit
        add(mesh)
      }
    }
  }
  function finish() {
    signs()
    const color=new T.Color(),districts=[]
    for(const {items,material,geometry,cast} of batches.values()) {
      const mesh=new T.InstancedMesh(geometry,material,items.length)
      items.forEach(([m,tint],i)=>{
        mesh.setMatrixAt(i,m)
        if(tint!=null)mesh.setColorAt(i,color.set(tint))
      })
      mesh.castShadow=cast && !material.transparent
      mesh.receiveShadow=!material.transparent
      if(material===standard) {
        mesh.computeBoundingSphere()
        districts.push(mesh)
      }
      add(mesh)
    }
    batches.clear()
    labels.length=0
    return (x,z,radius)=>{
      for(const mesh of districts) {
        const bound=mesh.boundingSphere
        mesh.visible=(bound.center.x-x)**2+(bound.center.z-z)**2 < (radius+bound.radius)**2
      }
    }
  }
  return {add,box,shade,label,finish,instance,...physics}
}
