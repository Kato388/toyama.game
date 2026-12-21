import * as T from 'three'
import {makeFoliage} from './foliage.js'
import { canvasMap, drawing, random } from './world.js'

// Castle Park lies diagonally against the old moat. Local +X follows the
// long wing of the museum and the bailey opens to local -Z.
export function buildCastle(w) {
  const angle=.606, c=Math.cos(angle), s=Math.sin(angle)
  const stone=0x716d64, wall=0xf5efdf, tile=0x26313f, ridge=0x394857
  const timber=0x503e32, window=0x202733
  const pos=(x,z)=>[302+x*c+z*s,911-x*s+z*c]
  const box=(x,y,z,a,b,d,color,cast=true)=>{
    const [u,v]=pos(x,z)
    w.box(u,y,v,a,b,d,color,angle,cast)
  }
  const block=(x,z,a,d)=>{
    w.obstacle([pos(x-a/2,z-d/2),pos(x+a/2,z-d/2),pos(x+a/2,z+d/2),pos(x-a/2,z+d/2)])
  }
  const rnd=random(1932)
  const vertices=[],colors=[]
  const rgb=new T.Color()
  function quad(a,b,c,d,color) {
    rgb.set(color)
    for(const p of [a,b,c,c,d,a]) {
      vertices.push(...p)
      colors.push(rgb.r,rgb.g,rgb.b)
    }
  }

  // Irregular octagonal courses on tapered stone ramparts.
  function rampart(x,z,width,depth,h) {
    block(x,z,width+1.6,depth+1.6)
    for(let side=0;side<4;side++) {
      const dir=side<2 ? 1:-1
      const span=side%2 ? depth:width
      const out=side%2 ? width:depth
      function point(u,y,bump=0) {
        const a=(1-y/h)**2*.78
        const far=dir*(out/2+a+bump)
        const along=u*(1+2*a/span)
        return side%2 ? [x+far,y,z+along]:[x+along,y,z+far]
      }
      for(let i=0;i<7;i++){
        const y=h*i/7
        const H=h/7
        quad(point(-span/2,y),point(span/2,y),point(span/2,y+H),point(-span/2,y+H),0x403f3c)
        for(let start=-span/2;start<span/2-.03;) {
          const end=Math.min(span/2,start+.67+rnd()*1.2)
          const radius=Math.min(.14,(end-start)*.3)
          const bump=.06+rnd()*.13
          const l=start+.012,r=end-.012
          const col=[0x89857e,0x9d9589,0x716e67,0x797b7c,0x9d9480,0x999991,0x82796d][Math.floor(rnd()*7)]
          const a=point(l+radius,y+.03,bump), b=point(r-radius,y+.03,bump)
          const c=point(r,y+.22,bump), d=point(r,y+H-.19,bump)
          const e=point(r-radius,y+H-.02,bump), f=point(l+radius,y+H-.02,bump)
          const g=point(l,y+H-.16,bump), j=point(l,y+.19,bump)
          quad(a,b,c,j,col)
          quad(j,c,d,g,col)
          quad(g,d,e,f,col)
          quad(e,f,point(l+radius,y+H),point(r-radius,y+H),0xb3ada1)
          start=end
        }
      }
    }
    box(x,h-.075,z,width+.4,.27,depth+.4,stone)
  }

  // Curved tiled hipped eaves. Raising the corners in both axes gives
  // the characteristic swept silhouette even viewed from below.
  function roof(x,y,z,width,depth,height,finials=false) {
    const wide=width>depth
    const half=Math.abs(width-depth)*.5+1
    const eave=(u,v)=>y+.61*(u*v)**6
    const pt=(u,v,t)=>{
      const fx=u*width*.5,fz=v*depth*.5
      return [
        x+fx*(1-t)+(wide?u*half*t:0),
        eave(u,v)*(1-t)+y*t+height*t*(.48+.52*t),
        z+fz*(1-t)+(wide?0:v*half*t)
      ]
    }
    for(const side of [-1,1]) for(const front of [true,false]) {
      const p=(u,t)=>front?pt(u,side,t):pt(side,u,t)
      const count=Math.ceil((front?width:depth)*2.1)
      for(let i=0;i<count;i++) {
        const l=2*i/count-1,r=2*(i+1)/count-1
        for(let j=0;j<4;j++) {
          const a=j*.25,b=(j+1)*.25
          quad(p(l,a),p(r,a),p(r,b),p(l,b),i%2===0?tile:0x2c3847)
        }
        const a=p(l,0),b=p(r,0)
        quad(a,b,[b[0],b[1]-.22,b[2]],[a[0],a[1]-.22,a[2]],ridge)
        if(i%2===0) box(a[0],a[1]-.25,a[2],front?.16:.4,.18,front?.4:.16,wall,false)
      }
    }
    box(x,y-.19,z,width-.55,.16,depth-.55,timber)
    const rx=wide?2*half+.5:.4,rz=wide?.4:2*half+.5
    box(x,y+height+.1,z,rx,.34,rz,tile)
    box(x,y+height+.29,z,rx+.17,.11,rz+.17,ridge)
    if(finials) for(const d of [-1,1]) {
      const u=x+(wide?d*half:0),v=z+(wide?0:d*half)
      box(u,y+height+.52,v,.37,.54,.37,0xb59458)
      box(u+(wide?d*.1:0),y+height+.89,v+(wide?0:d*.1),.2,.39,.2,tile)
    }
  }

  function storey(x,y,z,width,depth,h,top=false) {
    box(x,y+h/2,z,width,h,depth,wall)
    box(x,y+.11,z,width+.15,.22,depth+.15,0xd3cbb7)
    for(const d of [-1,1]) for(const front of [true,false]) {
      const span=front?width:depth
      const count=Math.ceil(span/4.5)
      const piece=(a,b,wid,hei,color,offset)=>{
        const u=front?a:d*(width*.5+offset),v=front?d*(depth*.5+offset):a
        box(x+u,y+b,z+v,front?wid:.09,hei,front?.09:wid,color,false)
      }
      for(let j=0;j<count;j++) {
        const u=span*((j+.5)/count-.5)
        piece(u,h*.53,1.54,h*(top?.58:.34),window,.02)
        for(let i=-2;i<=2;i++)piece(u+.29*i,h*.53,.113,h*(top?.61:.37),top?timber:wall,.073)
      }
      if(top) {
        for(let i=0;i<=span;i++)piece(i-span/2,.63,.113,1.33,timber,.69)
        for(const dy of [.42,.77,1.18])piece(0,dy,span+1.53,.11,timber,.69)
      }
    }
    if(top) box(x,y,z,width+1.6,.26,depth+1.6,timber)
  }

  // White plaster gables with a layered black edge, facing the park.
  function gable(x,y,z,width,height) {
    for(const d of [-1,1]) {
      const p=(t,dy=0)=>[x+t*d*width/2,y+height*(1-t)**1.55+dy,z]
      for(let i=0;i<9;i++) {
        const a=i/9,b=(i+1)/9
        const p1=p(a),p2=p(b)
        quad([p1[0],y-.28,z],p1,p2,[p2[0],y-.28,z],wall)
        quad(p1,p(a,.24),p(b,.24),p2,tile)
        quad(p(a,.24),p(b,.24),[p2[0],p2[1]+.24,z+2.8],[p1[0],p1[1]+.24,z+2.8],ridge)
      }
    }
    box(x,y+.27,z-.06,.21,.32,.16,stone)
    box(x,y+height+.18,z,.43,.45,.56,tile)
  }

  rampart(-14.25,5,17.5,9,5.5)
  rampart(1,4,13,12,5.5)
  rampart(15.75,5,16.5,9,5.5)
  storey(-14.25,5.5,5,17.5,9,3.94)
  roof(-14.25,9.44,5,21.2,12.7,2.1)
  storey(15.75,5.5,5,16.5,9,3.94)
  roof(16,9.44,5,19,12.7,2.1)
  storey(-18,10.1,5,8,7,3.4)
  roof(-18,13.5,5,11.3,10,2)
  gable(-18,13.6,.12,7.7,1.56)

  storey(1,5.5,4,13,12,5.51)
  roof(1,11.01,4,16.7,14.45,2.78)
  storey(1,12.12,4,10.8,9.35,4.31)
  roof(1,16.43,4,14.2,12.86,2.4)
  gable(1,16.48,-2.37,9.4,2.11)
  storey(1,17.85,4,8,7,4.04,true)
  roof(1,21.89,4,11.5,10.7,2.41,true)
  gable(1,21.97,-1.29,7.7,2.12)

  // Museum entrance on the bailey side.
  block(2,-5,11,7)
  storey(2,0,-5,11,7,7.25)
  roof(2,7.25,-5,14.2,10.4,2.21)
  gable(2,7.33,-10.12,8.93,1.92)
  box(2,1.57,-8.61,5.5,3.14,.26,timber)
  box(2,1.39,-8.78,4.7,2.78,.12,window)
  for(let i=-5;i<=5;i++)box(2+.43*i,1.42,-8.86,.079,2.81,.1,timber)
  roof(2,3.1,-9.15,6.47,2.12,.62)
  const [mx,mz]=pos(2,-8.89)
  w.label('富山市郷土博物館',mx,2.53,mz,3.8,.57,{rotationY:angle+Math.PI,fg:'#e7dcb7',bg:'#40322b'})

  // Stone monument marking the castle from the inner courtyard.
  const [px,pz]=pos(-9,-11.64)
  box(-9,.14,-11,2.55,.28,1.8,stone)
  box(-9,.39,-11,2.18,.23,1.5,0x655e54)
  box(-9,1.89,-11,1.56,2.9,1.24,0x625e58)
  box(-9,3.345,-11,1.48,.098,1.17,stone)
  for (const [i,str] of [...'富山城'].entries()) {
    w.label(str,px,2.71-i*.84,pz,.93,.96,{rotationY:angle+Math.PI,fg:'#f7e7bc',font:'serif'})
  }
  block(-9,-11,2.55,1.8)

  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.computeVertexNormals()
  const castle=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  castle.position.set(302,0,911)
  castle.rotation.y=angle
  castle.castShadow=castle.receiveShadow=true
  w.add(castle)

  // Gravel court runs beneath the camera and ends above the moat.
  const gravel=drawing(512,512)
  gravel.fillStyle='#b4ab97'
  gravel.fillRect(0,0,512,512)
  for(let i=0;i<39000;i++) {
    gravel.fillStyle=rnd()>.5?'#524c4833':'#fffbef44'
    gravel.fillRect(rnd()*512,rnd()*512,1+rnd()*3,1+rnd()*2)
  }
  const map=canvasMap(gravel,true)
  map.repeat.set(11,8)
  box(0,-.022,-15,75,.068,56,new T.MeshStandardMaterial({map}),false)
  const trees=makeFoliage(w)
  for (const x of [-30.5,30.5]) {
    for (const z of [-30,-18,-5,9])trees.tree(...pos(x,z),7.6+rnd()*3)
  }
  trees.finish()
  for(const x of [-28,28]){
    box(x,.096,-18,9,.18,34,0x738548,false)
    for(let i=-3;i<=3;i++){
      const z=-18+i*4.7
      block(x,z,.61,.6)
      box(x,1,z,.45,2,.45,stone)
      box(x,1.93,z,.81,.11,.8,stone)
      box(x,2.22,z,.62,.52,.62,0xe5d3ae)
      for (const dx of [-.3,.3]) for (const dz of [-.3,.3]) box(x+dx,2.22,z+dz,.104,.52,.104,timber)
      box(x,2.55,z,.94,.16,.94,stone)
      box(x,2.72,z,.55,.21,.55,stone)
    }
  }
}
