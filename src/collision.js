// City blocks use the actual footprint. Props and vehicles use boxes with optional yaw.
export function collisions() {
  const boxes = [], cells = new Map(), canals = new Map(), bridges = new Map(), size = 24
  const key = (x,z) => 4096 * Math.floor(x / size) + Math.floor(z / size)
  function solid(x,z,width,depth) {
    const rect = {x,z,width,depth}
    boxes.push(rect)
    return rect
  }
  function obstacle(p,grid=cells) {
    const xs = p.map(v=>v[0]), zs = p.map(v=>v[1])
    for (let x=Math.min(...xs)-1; x<Math.max(...xs)+size+1; x+=size)
      for (let z=Math.min(...zs)-1; z<Math.max(...zs)+size+1; z+=size) {
        const id = key(x,z)
        if (!grid.has(id)) grid.set(id,[])
        grid.get(id).push(p)
      }
  }
  function blocked(x,z,r=.28) {
    for(const b of boxes) {
      let dx=x-b.x,dz=z-b.z
      if(b.angle) {
        const c=Math.cos(b.angle),s=Math.sin(b.angle)
        const localX=dx*c-dz*s
        dz=dx*s+dz*c
        dx=localX
      }
      if(Math.abs(dx)<b.width/2+r && Math.abs(dz)<b.depth/2+r) return true
    }
    return hit(cells,x,z,r) || (hit(canals,x,z,r) && !hit(bridges,x,z,0))
  }
  function hit(grid,x,z,r) {
    for(const p of grid.get(key(x,z)) || []) {
      let inside=false
      for(let i=0,j=p.length-1;i<p.length;j=i++) {
        const [a,b] = p[j], [c,d] = p[i], dx = c-a, dz = d-b
        const f = Math.min(1,Math.max(0, ((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)))
        if((a+f*dx-x)**2 + (b+f*dz-z)**2 < r*r) return true
        if((b>z)!==(d>z) && x < (z-b)*dx/dz+a) inside = !inside
      }
      if(inside) return true
    }
    return false
  }
  function walk(pos,dx,dz,limit) {
    const n = Math.ceil(Math.hypot(dx,dz)/.125)
    for(let i=0;i<n;i++) {
      const x=pos.x+dx/n,z=pos.z+dz/n
      if(Math.abs(x)<=limit && !blocked(x,pos.z)) pos.x=x
      if(Math.abs(z)<=limit && !blocked(pos.x,z)) pos.z=z
    }
  }
  function waterways({roads,water}) {
    for (const {p} of water)obstacle(p,canals)
    for (const {p,w} of roads) {
      for(let i=1;i<p.length;i++) {
        const [x,z]=p[i-1],[a,b]=p[i]
        const s=Math.hypot(a-x,b-z)
        if(s<.01)continue
        const dx=(a-x)/s,dz=(b-z)/s,r=w/2-.2
        const pt=(t,u)=>[x+t*dx-u*dz,z+t*dz+u*dx]
        obstacle([pt(-r,r),pt(s+r,r),pt(s+r,-r),pt(-r,-r)],bridges)
      }
    }
  }
  return {solid,obstacle,blocked,walk,waterways}
}

// Separate from street-level collisions, one walkable ring 70 m up.
const deck=collisions()
deck.solid(313,517,5.56,5.56)
export function walkDeck(pos,dx,dz) {
  const x=Math.max(307.55,Math.min(318.45,pos.x+dx))
  const z=Math.max(511.55,Math.min(522.45,pos.z+dz))
  deck.walk(pos,x-pos.x,z-pos.z,Infinity)
}
