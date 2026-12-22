// Clip flat overlays to the triangles of the height grid. Roads can then
// occupy the same slope everywhere, including at the crests of embankments.
function clip(polygon,distance) {
  const result=[]
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const a=polygon[j],b=polygon[i],u=distance(...a),v=distance(...b)
    if((u<0)!==(v<0)) {
      const t=u/(u-v)
      result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
    }
    if(v>=0)result.push(b)
  }
  return result
}

export function drapeOnGrid(polygon,origin,step,emit) {
  const cell=v=>Math.floor((v-origin)/step)
  const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1])
  const west=cell(Math.min(...xs)),east=cell(Math.max(...xs))
  const north=cell(Math.min(...zs)),south=cell(Math.max(...zs))
  for(let a=west;a<=east;a++) {
    const x=origin+a*step
    const band=clip(clip(polygon,u=>u-x),u=>x+step-u)
    if(band.length<3)continue
    for(let b=north;b<=south;b++) {
      const z=origin+b*step,k=x+z+step
      const tile=clip(clip(band,(_,v)=>v-z),(_,v)=>z+step-v)
      if(tile.length<3)continue
      for(const sign of [-1,1]) {
        const half=clip(tile,(u,v)=>(u+v-k)*sign)
        if(half.length<3)continue
        const area=half.reduce((sum,[u,v],i)=>{
          const [a,b]=half[(i+1)%half.length]
          return sum+(u-x)*(b-z)-(v-z)*(a-x)
        },0)
        if(Math.abs(area)>1e-7)emit(half)
      }
    }
  }
}
