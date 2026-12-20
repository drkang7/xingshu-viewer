// Official bearings, with a small amount of cartographic label displacement.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const terrainLabels=new Map(Object.entries({
  city:'城郭',town:'村镇',mine:'矿区',valley:'山谷',forest:'林海',mountain:'山地',ruins:'古迹',
  reef:'暗礁',gorge:'峡谷',peak:'险峰',marsh:'沼泽',frost:'冰原',abyss:'深渊',thunder:'雷域'
}))
export function roadPath(zones,source,dest){
  if(!zones?.[source]?.id||!zones?.[dest]?.id)return []
  const parent=new Map([[source,null]]),queue=[source]
  for(const from of queue){
    if(from===dest)break
    for(const next of zones[from]?.neighbors||[]){
      if(!zones[next]?.id||parent.has(next))continue
      parent.set(next,from);queue.push(next)
    }
  }
  if(!parent.has(dest))return []
  const route=[]
  for(let v=dest;v;v=parent.get(v))route.push(v)
  return route.reverse()
}

// Resolve measured hit boxes, not just the icon centres. The safety and
// population data are left intact. The road links use these same coordinates.
export function projectMap(list,width,height,boxes){
  const xs=list.map(z=>z.x),ys=list.map(z=>z.y)
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const padX=Math.max(...boxes.map(b=>b.w/2))+10
  const padTop=Math.max(...boxes.map(b=>b.up))+10
  const padBottom=Math.max(...boxes.map(b=>b.down))+10
  const points=list.map((z,i)=>{
    const x=x0===x1?width*.5:padX+(width-2*padX)*(z.x-x0)/(x1-x0)
    const y=y0===y1?height*.5:padTop+(height-padTop-padBottom)*(z.y-y0)/(y1-y0)
    return {id:z.id,x,y,ax:x,ay:y,...boxes[i]}
  })
  for(let t=0;t<144;t++){
    let worst=0
    for(let i=0;i<points.length;i++){
      const a=points[i]
      for(let j=i+1;j<points.length;j++){
        const b=points[j]
        const dx=a.x-b.x,dy=a.y-b.y
        const gapX=(a.w+b.w)/2+6, gapY=(dy<0?a.down+b.up:a.up+b.down)+7
        const x=gapX-Math.abs(dx),y=gapY-Math.abs(dy)
        if(x<=0||y<=0)continue
        if(x<y*1.24){
          const dis=(dx<0?-1:1)*(x*.527+.06)
          a.x+=dis;b.x-=dis
          worst=Math.max(worst,x)
        }else{
          const dis=(dy<0?-1:1)*(y*.527+.06)
          a.y+=dis;b.y-=dis
          worst=Math.max(worst,y)
        }
      }
    }
    const anchor=t<58?.053*(1-t/58):0
    for(const p of points){
      p.x=clamp(p.x+(p.ax-p.x)*anchor,p.w*.5+5,width-p.w*.5-5)
      p.y=clamp(p.y+(p.ay-p.y)*anchor,p.up+5,height-p.down-5)
    }
    if(!anchor&&worst<.24)break
  }
  // A rare dense cluster, usually with the sect overlay, can press a label
  // against an edge. Settle just that plaque into the nearest open patch.
  const fixed=[]
  for(const p of points){
    const free=(x,y)=>x>=p.w/2&&x<=width-p.w/2&&y>=p.up&&y<=height-p.down&&
      fixed.every(q=>Math.abs(x-q.x)>=(p.w+q.w)/2+1||y-p.up>=q.y+q.down+1||q.y-q.up>=y+p.down+1)
    if(!free(p.x,p.y)){
      search:for(let r=3;r<=Math.max(width,height);r+=5){
        for(let j=0;j<32;j++){
          const x=p.x+r*Math.cos(j*Math.PI/16),y=p.y+r*Math.sin(j*Math.PI/16)
          if(free(x,y)){p.x=x;p.y=y;break search}
        }
      }
    }
    fixed.push(p)
  }
  return new Map(points.map(p=>[p.id,{x:p.x,y:p.y}]))
}