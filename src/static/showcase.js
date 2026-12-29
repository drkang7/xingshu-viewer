// Static stage directions for the seven sample scenes. This module has
// no login, game connector, world state, message bus or history writer.
import {prepareMovie} from './theatreMovie.js'
import {sampleCostumes} from './theatreWardrobe.js'

const lead={id:'sample_a',kind:'player'},partner={id:'sample_f',kind:'player'}
const tiger={id:'sample_w',type:'beast',beast:true,name:'啸风白虎'}
const performers=new Map([lead,partner,tiger].map(p=>[p.id,p]))
const cast={self:lead.id,drill:true,get:id=>performers.get(id)}
const costume=p=>p.id===tiger.id?'beasts6':sampleCostumes[p.id===partner.id?1:0]
const first={id:lead.id,mode:'spar',weapon:{key:'fire_sword'},targets:[partner.id],
  manuals:['清风剑诀'],dice:[true,false,true],successes:2,ward:.91,hits:[{target:partner.id,blocked:true,impact:0}]}
const second={id:partner.id,mode:'spar',weapon:{key:'ice_sword'},targets:[lead.id],
  hits:[{target:lead.id,blocked:false,impact:.23}]}
const pounce={id:tiger.id,mode:'pounce',targets:[lead.id],ward:.67,
  hits:[{target:lead.id,blocked:true,impact:0,intercepted:{[partner.id]:.18}}]}
const battle=(actions,range='near')=>({kind:'combat_round',
  result:{round_report:{round:2,range,actions,drill:true}}})
const item=(key,name)=>({item:{key,name}})
const forging=(mode,mats,result,fire)=>({kind:'make_'+mode,body:{mode,mats,fire},result})
function scene(id,title,place,plate,sky,action){
  return {id,title,place,plate,sky_phase:sky,actor_id:lead.id,drill:true,...action}
}

export function sevenScenes(){
  return [
    scene('clash','双剑问道','星枢坊市','spirit_market','day',battle([first,second])),
    scene('guard','白虎截道','雪松冰洼','snow_pine_hollow','day',battle([pounce])),
    scene('brew','送火收丹','坊市洞府','room_market_jade','day',
      forging('brew',{spirit_herb:2},item('recovery_pill','温养丹'),'high')),
    scene('hammer','开炉锻器','天工矿壑','craft_valley','day',
      forging('forge',{fine_iron:2},item('fire_sword','赤焰剑'))),
    scene('fireDuel','丹凤朝阳','星枢广场','central_plaza','dusk',battle([
      {...first,element:'fire',manuals:['丹凤朝阳']},{...second,element:'ice',manuals:['寒霜回流']}],'far')),
    scene('rise','引雷破境','坠星地炉','star_kiln','night',{kind:'breakthrough',result:{succeeded:true}}),
    scene('gift','一莲相赠','青岚药谷','herb_garden','dawn',{kind:'face_give',target_id:partner.id,result:item('moon_lotus','月莲')})
  ]
}
export function takeSample(e,frame){
  const backdrop={base:e.plate,picture:e.plate,sky:e.sky_phase,petals:false}
  return prepareMovie(e,costume,{...frame,cast,backdrop})
}
