// Offline geometry only. No image decoding, browser or live scene.
import test from 'node:test'
import assert from 'node:assert/strict'
import {dancerFrame,clothMotion} from '../src/static/theatreDancer.js'
import {wardrobe} from '../src/static/theatreWardrobe.js'
import {workContact} from '../src/static/theatreRites.js'
import {battleStep,pose} from '../src/static/theatrePoses.js'
import {stations,stance} from '../src/static/theatreBlocking.js'

const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v)
const turn=([x,y],[u,v],[a,b])=>{
  const k=Math.atan2(b-v,a-u)-Math.atan2(v-y,u-x)
  return Math.abs(Math.atan2(Math.sin(k),Math.cos(k)))
}
const close=(value,goal,epsilon=1e-6)=>assert.ok(Math.abs(value-goal)<epsilon,value+' vs '+goal)
const beat=(family,mode,key)=>({family,mode,duration:1450,grip:key?{key}:null})
const hit=key=>({...beat('battle','attack',key),hit:true,weapon:{key}})
const home={x:387,y:536}
function actor(b,u,{h=250,sign=1,x=712,y=-657,s=wardrobe.maple,travel=0,contact}={}){
  const aim=contact||{x:home.x+sign*h*x/1000,y:home.y+h*y/1000}
  return dancerFrame(s,home.x,home.y,h,sign,b,u,'actor',u*b.duration/1000,aim,travel)
}
function bones(p){
  for(const [leg,a,b] of [[p.near,177,155],[p.far,174,155],[p.lf,252,250],[p.tr,249,255],[p.heel?.leg,249,255]]){
    if(!leg)continue
    close(distance(leg[0],leg[1]),a)
    close(distance(leg[1],leg[2]),b)
  }
  close(distance(p.grasp,p.near[2]),18)
  close(distance(p.other,p.far[2]),18)
}

test('the string hand uncurls at release and the elbow clears the shoulder',()=>{
  for(const sign of [1,-1])for(const landed of [true,false])for(const [x,y] of [[1200,-664],[740,-430],[740,-800]]){
    const b={...hit('bow'),hit:landed},cfg={sign,x,y}
    let last=0
    for(let j=0;j<=200;j++){
      const u=j/200,a=actor(b,u,cfg),{p}=a
      bones(p)
      assert.equal(a.kind,'bow')
      assert.equal(p.nocked,u<.37)
      assert.equal(p.twoHands,true)
      assert.ok(p.loose>=last&&p.loose<=1)
      last=p.loose
      assert.ok(turn(...p.far)<2.58)
      if(u<=.37){
        close(p.loose,0)
        close(p.other[0],p.grasp[0]-Math.cos(p.angle)*p.draw)
        close(p.other[1],p.grasp[1]-Math.sin(p.angle)*p.draw)
        close(Math.hypot(a.other.x-a.tip.x,a.other.y-a.tip.y),a.arrow)
      }
      if(u>=.37&&u<=.54){
        const prev=actor(b,u-1/87,cfg).p
        assert.ok(distance(p.far[1],prev.far[1])<(x===1200?19:39))
      }
    }
    close(last,1)
  }
})
test('brewing clears the returning palm and keeps ingredient and catch cues fixed',()=>{
  const b=beat('forge','brew')
  for(const sign of [1,-1]){
    for(let i=0;i<=500;i++){
      const u=i/500,{p}=actor(b,u,{sign})
      bones(p)
      assert.ok(turn(p.far[1],p.far[2],p.other)<.691)
      assert.ok(turn(p.near[1],p.near[2],p.grasp)<.691)
      assert.ok(distance(p.grasp,p.other)>50)
      if(u>.03){
        const prev=actor(b,u-1/87,{sign}).p
        for(const key of ['near','far'])assert.ok(distance(p[key][1],prev[key][1])<44)
      }
    }
    for(const [u,x,y] of [[.4,320,-520],[.426,320,-520],[.7,320,-520],[.731,320,-520],[.855,230,-650],[.89,230,-650]]){
      const a=actor(b,u,{sign})
      close(a.hand.x,home.x+sign*a.scale*x)
      close(a.hand.y,home.y+a.scale*y)
    }
  }
})
test('a loaded rear heel pivots about the planted toe for each registered shoe',()=>{
  for(const s of Object.values(wardrobe)){
    for(const b of [beat('harvest','herb'),beat('forge','forge','hammer'),hit('axe')]){
      let peak=0
      for(let i=0;i<=100;i++){
        const a=actor(b,i/100,{s,travel:b.hit?.31:0})
        const {p,s:{toe}}=a
        bones(p)
        if(!p.heel)continue
        const {leg,roll}=p.heel
        peak=Math.max(peak,roll)
        const [x,y]=leg[2],[fx,fy]=p.tr[2]
        close(x+toe*Math.cos(roll)-42*Math.sin(roll),fx+toe)
        close(y+toe*Math.sin(roll)+42*Math.cos(roll),fy+42)
        assert.ok(y<=fy+1e-6)
        assert.ok(leg[1][1]<0)
      }
      assert.ok(peak>(b.family==='harvest'?.68:.12))
    }
  }
})
test('rigid blade and tool contacts survive mirroring, scale changes and hit holds',()=>{
  for(const sign of [-1,1])for(const h of [163,291,435]){
    for(const key of ['fire_sword','spear','halberd','axe','warhammer']){
      for(const u of [.498,.5,.518]){
        const a=actor(hit(key),u,{h,sign,travel:.31})
        bones(a.p)
        close(a.tip.x,home.x+sign*h*.712)
        close(a.tip.y,home.y-h*.657)
      }
    }
    for(const b of [beat('forge','forge','hammer'),beat('harvest','mine','pickaxe')]){
      for(const u of [.478,.756]){
        const contact=workContact({beat:b,u,h,sign,home})
        const a=actor(b,u,{sign,h,contact})
        close(a.tip.x,contact.x)
        close(a.tip.y,contact.y)
      }
    }
  }
})
test('sleeve lag samples the posed arm, including wrist and grip, in any seek order',()=>{
  const clamp=n=>Math.max(-.91,Math.min(.91,n))
  for(const b of [beat('forge','brew'),hit('spear'),hit('bow'),beat('gift','give')]){
    for(const u of [.86,.33,.54,.25,0,.425,.58]){
      const {s,p}=actor(b,u)
      const lag=clothMotion(s,p)
      const prior=dt=>actor(b,Math.max(0,u-dt/1.45)).p
      const last=prior(.065),old=prior(.128)
      for(const side of ['near','far']){
        const wrist=p[side][2][0]-last[side][2][0]
        const elbow=p[side][1][0]-old[side][1][0]
        close(lag[side+'Drag'],clamp((wrist+.33*elbow)/275))
      }
      assert.deepEqual(clothMotion(s,p),lag)
    }
  }
})

const cut=(b,u,sign,x,y,travel)=>{
  const shift=(battleStep(b,u,'actor',travel).dx-travel)*1000
  return dancerFrame(wardrobe.maple,shift*sign,0,1000,sign,b,u,'actor',u*1.45,{x:x*sign,y},travel)
}
test('the first crossing is the hit, even for a short step and a close parry',()=>{
  for(const sign of [1,-1])for(const key of ['spear','sky_halberd','fire_sword','axe','warhammer']){
    for(const [x,y,step,blocked] of [[510,-560,.255,true],[625,-840,.335,true],[625,-415,.45,false],[712,-657,.31,false]]){
      const b={...hit(key),blocked}
      const at=t=>cut(b,t,sign,x,y,step)
      let gap=Infinity
      for(let j=380;j<=518;j+=2){
        const u=j/1000,a=at(u),dx=sign*a.tip.x-x,dy=a.tip.y-y
        bones(a.p)
        close(Math.hypot(a.hand.x-a.tip.x,a.hand.y-a.tip.y),a.p.reach)
        const now=Math.hypot(dx,dy)
        if(j>=498)close(now,0)
        else{
          if(a.p.action==='spear')assert.ok(dx<0)
          else assert.ok(dy<0)
          if(Math.abs(dy)<75)assert.ok(dx<1)
          if(j>=420)assert.ok(now<=gap+.01)
          gap=now
        }
      }
      for(const u of [at(.5).p.loaded[0],.498,.518,.648,.686,.706,.747]){
        const a=at(u-1e-7),b=at(u+1e-7)
        assert.ok(Math.hypot(a.tip.x-b.tip.x,a.tip.y-b.tip.y)<.02)
      }
      const miss={...b,hit:false,blocked:false,missed:true}
      for(const t of [.405,.471,.5,.579]){
        const free=cut(miss,t,sign,x,y,step)
        const moved=cut(miss,t,sign,x+320,y-160,step)
        assert.deepEqual(free.tip,moved.tip)
        assert.deepEqual(free.p.hip,moved.p.hip)
      }
    }
  }
})
test('a low first-person target is reached from the existing footholds',()=>{
  const self='observer'
  for(const key of ['spear','fire_sword','warhammer']){
    const b={...hit(key),actor:'opponent',target:self}
    const v={x:656,y:494,span:1280,left:0,right:1280,h:254,floor:720,sign:1,first:true,duo:true}
    v.places=stations(b,v,self)
    const contact={x:v.x+.557*v.h,y:v.y-.262*v.h}
    for(const s of Object.values(wardrobe)){
      const h=s.height*v.h
      let last
      for(let i=320;i<=750;i+=2){
        const u=i/1000
        const q=stance({beat:b,u,self},v,true)
        const a=dancerFrame(s,q.x,q.y,h,v.sign,b,u,'actor',1.45*u,contact)
        const raw=pose(b,u,'actor',1.45*u)
        bones(a.p)
        for(const leg of ['tr','lf'])close(distance(a.p[leg][2],raw[leg][2]),0)
        if(last){
          assert.ok(distance(a.p.hip,last.hip)<3.5)
          assert.ok(distance(a.p.neck,last.neck)<6.5)
        }
        if(i>=498&&i<=518)close(Math.hypot(a.tip.x-contact.x,a.tip.y-contact.y),0)
        last=a.p
      }
    }
  }
})

test('at both world handoffs the weapon comes up from the belt and is steady between attacks',()=>{
  for(const wardrobeEntry of Object.values(wardrobe)){
    for(const key of ['fire_sword','iron_knife','spear','sky_halberd','axe','warhammer']){
      const b={...hit(key),replyWeapon:{key},replyGrip:{key}}
      for(const role of ['actor','recipient']){
        const sign=role==='actor'?1:-1
        const at=(u,k)=>dancerFrame(wardrobeEntry,0,0,1000,sign,b,u,role,u*1.45,null,0,k)
        for(const end of [false,true]){
          let visible=0
          const start=at(end?1:0,1)
          assert.equal(start.p.drawn,0)
          assert.ok(start.hand.y>start.chest.y+220)
          for(let i=0;i<=20;i++){
            const a=at(end?1-i*.005:i*.007,1-i/20),p=a.p
            bones(p)
            assert.ok(a.tip.y<0&&p.reach===start.p.reach)
            const k=p.drawn??1
            assert.ok(k>=visible&&k<=1)
            visible=k
            if(p.twoHands){
              const dx=p.other[0]-p.grasp[0],dy=p.other[1]-p.grasp[1]
              close(dx*Math.sin(p.angle)-dy*Math.cos(p.angle),0)
            }
          }
          assert.equal(visible,1)
        }
        for(const time of [0,.5,1]){
          const a=at(time,0),p=a.p
          assert.equal(p.drawn??1,1)
          bones(p)
        }
      }
    }
  }
})
