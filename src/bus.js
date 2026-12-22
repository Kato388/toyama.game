import * as T from 'three'
import transit from './transit.json' with {type:'json'}

const steel=0x374249,white=0xe9e8de
const light=new T.MeshBasicMaterial({color:0xfff9de})
const glass=new T.MeshStandardMaterial({color:0x87b6bf,roughness:.14,transparent:true,opacity:.3})
const pole=new T.CylinderGeometry(.5,.5,1,12)

// Sweep the soffit, fascia and roof as one continuous ribbon along the bays.
// A single curve drives the panel joints and the columns under them.
function canopy(w,path,width) {
  const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)))
  const count=Math.ceil(curve.getLength()/7.8)*4, half=width/2
  const profile=[[-half,3.86],[-half,4.08],[half,4.08],[half,3.86]]
  const vertices=[],indices=[]
  for(let i=0;i<=count;i++) {
    const {x,z}=curve.getPointAt(i/count)
    const offset=curve.getTangentAt(i/count),ry=Math.atan2(offset.x,offset.z)
    for(let j=0;j<4;j++) {
      const base=vertices.length/3
      for(const [t,y] of [profile[j],profile[(j+1)%4]])vertices.push(x+t*offset.z,y+w.heightAt(x,z),z-t*offset.x)
      if(i)indices.push(base-8,base-7,base,base,base-7,base+1)
    }
    w.box(x,3.85,z,width,.022,.025,0x81868a,ry,false)
    if(i%4===0) {
      w.instance(pole,steel,x,1.925,z,.27,3.85,.27)
      w.instance(pole,0x7a8483,x,.17,z,.34,.34,.34)
      w.box(x,3.75,z,width*.83,.18,.12,steel,ry)
      w.solid(x,z,.3,.3)
      w.shade(x,z,1.35,1.35,.42)
    } else if(i%2) {
      for(const d of [-1,1])w.box(x+d*offset.z,3.84,z-d*offset.x,.12,.035,1.2,light,ry,false)
    }
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  const roof=new T.Mesh(geom,new T.MeshStandardMaterial({color:white,side:T.DoubleSide}))
  roof.castShadow=roof.receiveShadow=true
  w.add(roof)
}

export function busStops(w) {
  canopy(w,[[5.6,3],[5.5,19],[5.6,36],[5.7,47],[8.2,56],[14,66],[23,74.3],[34,78],[50,79.4]],5.4)
  canopy(w,[[6,20],[20,17.2],[34,16.4],[47,18.4],[59,23.3],[69,32],[75,44],[78,56],[78.5,81]],5.1)
  canopy(w,[[15,-70],[31,-73],[47,-84],[54,-101],[55,-119],[52,-134],[41,-151]],4.6)
  w.solid(11.7,40.6,2.33,8.8).angle=-.09

  for(const {x,z,n,kind,feed,id} of transit.stops) {
    if(kind!=='bus')continue
    const terminal=n==='富山駅前'&&z<90 || n==='富山駅北口'
    const maido=feed==='maido'
    const color=maido?0x008773:0x175777
    const bg=maido?'#007362':'#124966'
    const ry=terminal ? (z>60?0:x<12?-Math.PI/2:x>65?Math.PI/2:Math.PI) : 0
    const dx=Math.sin(ry),dz=Math.cos(ry)
    const box=(h,width,height,depth,paint,d=0)=>
      w.box(x+dx*d,h,z+dz*d,width,height,depth,paint,ry)
    const label=(text,y,d,width,h,bg,fg,dir=1)=>w.label(text,x+dx*d*dir,y,z+dz*d*dir,width,h,
      {rotationY:ry+(dir<0?Math.PI:0),bg,fg,pixelsPerMeter:terminal?190:118})
    w.instance(pole,steel,x,1.25,z,.093,2.5,.093)
    box(.09,.53,.18,.45,0x84827b)
    box(1.36,.55,1.1,.09,white)
    box(2.21,.77,.52,.115,color)
    for(const dir of [-1,1]) {
      label(n,2.21,.064,.74,.32,bg,'#ffffff',dir)
      label(maido?'まいどはやバス':'富山地方鉄道',1.826,.052,.54,.15,bg,'#ffffff',dir)
    }
    w.solid(x,z,.53,.45)
    if(terminal) {
      for(let i=0;i<15;i++)box(.9+i*.055,.46,.019,.1,i%5?0x8d9aa3:0xb95836)
      // Only station-front bays with a documented boarding number.
      const heading=id.startsWith('101_') ? Number(id.slice(-2))+'　富山駅前' : '富山駅北口'
      box(3.19,2.53,.87,.15,steel)
      box(3.67,.065,.33,.09,steel)
      for(const dir of [-1,1]) {
        label(heading,3.31,.081,2.45,.55,'#122d41','#fff',dir)
        label('バスのりば   BUS STOP',2.915,.082,2.45,.24,'#17766f','#fff',dir)
      }
      if(z>0 && z<60) {
        const a=x+dz*2.26,b=z-dx*2.26
        w.box(a,1.46,b,3.6,2.7,.055,glass,ry)
        w.box(a,1.24,b,3.6,.09,.066,white,ry)
        for(const s of [-1,1])w.box(a+dz*s*1.8,1.41,b-dx*s*1.8,.07,2.82,.07,steel,ry)
        w.solid(a,b,3.6,.07).angle=ry
      }
    }
  }
}
