// Static stage directions for the offline sample scenes. This module has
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
// A separate set of offline studies. Each goes through the ordinary
// receipt interpreter and both cameras. These never enter the live ledger.
export function craftScenes(){
  const sword={id:'work_blade',key:'ice_sword',name:'寒光剑'}
  const lot={id:sword.id,role:'repair',item_key:sword.key}
  const rune={id:'work_rune',key:'talisman',name:'踏风符',kind:'talisman'}
  const box={id:'work_box',key:'coffer',name:'蕴灵匣'}
  const eye={id:'work_eye',key:'array',array:true,name:'春生阵'}
  const stone={id:'work_ore',key:'spirit_ore',name:'灵矿'}
  const leaf={id:'work_leaf',key:'spirit_herb',name:'灵草'}
  const hall={id:'work_hall',kind:'hall',name:'听松堂'}
  const garden={id:'work_garden',kind:'garden',name:'云圃'}
  const book={id:'work_book',key:'jade_slip',name:'观水诀',element:'water'}
  const props=[sword,rune,box,eye,stone,leaf,hall,garden,book]
  const work=(path,body,result={success:true},extra={})=>({kind:path,path,body,result,...extra})
  const connect=link_id=>work('build',{kind:'manage',name:hall.id,link_id})
  const join=(id,title,place,plate,sky,action,lesson)=>
    ({...scene(id,title,place,plate,sky,action),props,source:'practice',lesson})
  return [
    join('bow','引弓试射','雪松冰洼','snow_pine_hollow','dawn',
      battle([{id:lead.id,mode:'hunt',targets:[tiger.id],weapon:{key:'bow'},
        hits:[{target:tiger.id,blocked:false,impact:.21}]}],'far'),'看箭离弦，再看落点'),
    join('spear','枪剑相逢','剑峰雪谷','room_sword_valley','day',
      battle([{...first,manuals:[],weapon:{key:'spear'}},{...second,manuals:[]}]),'长兵先发，短兵还手'),
    join('ore','凿取灵矿','天工矿壑','craft_valley','day',
      work('take',{target_id:stone.id,qty:1},{action:'harvest',pool_name:'灵矿脉',resource:'spirit_ore',item:{...stone,gained_qty:1}},
        {origin:{kind:'pool',id:stone.id,name:'灵矿脉',resource:'spirit_ore'}}),'留意两次落镐'),
    join('matter','察材参悟','玉溪矿厅','room_hall_jade','day',
      work('train',{action:'study',mats:{[stone.id]:1}}),'展掌辨材'),
    join('clarify','水法提纯','北驿清池','room_north_pool','day',
      work('make',{mode:'refine',mats:{[stone.id]:1},separate:'water'},
        {success:true,...item('fine_iron','精铁')}),'水光升起，杂质下沉'),
    join('repair','旧剑修补','铁砧堂','room_hall_iron','day',
      work('make',{mode:'forge',base:sword.id,mats:{fine_iron:1}},{forming:[{...lot,remaining:120}]}),'看砧上的旧器，还要等退火'),
    join('ready','退火开匣','铁砧堂','room_hall_iron','dusk',
      work('make',{mode:'ready'},{lot:{...lot,state:'ready',remaining:0}},{kind:'make_ready'}),'原剑就绪'),
    join('rune','剑上落纹','百工堂','room_hall_smith','dusk',
      work('use',{mode:'inscribe',item_id:rune.id,host_id:sword.id},{inscribed:true}),'符笔沿剑身落下'),
    join('plant','药圃改种','云圃','room_bed_cloud','day',
      work('build',{kind:'manage',name:garden.id,crop:leaf.id}),'换种，立新牌'),
    join('link','连接阵路','听松堂','room_hall_root','day',connect(garden.id),'看阵路亮起的方向'),
    join('off','断开阵路','听松堂','room_hall_root','dusk',connect('off'),'两端灯火分开'),
    join('coil','收回阵眼','听松堂','room_hall_root','dusk',
      work('take',{target_id:eye.id,qty:1},{item:{...eye,gained_qty:1}},{origin:{id:eye.id,kind:'array',item:eye}}),'掌心收阵'),
    join('save','存入真元','荷香静室','room_quiet_lotus','dusk',
      work('use',{mode:'auto',item_id:box.id,qi:10}),'气息从身上流向器物'),
    join('draw','取出真元','荷香静室','room_quiet_lotus','dusk',
      work('use',{mode:'auto',item_id:box.id,qi:-10}),'气息从器物回到身上'),
    join('book','开卷研读','坊市书阁','room_market_library','night',
      work('train',{action:'study',manual_id:book.id},{success:true,manual_name:book.name}),'留意翻页和垂下的书签'),
    join('starlight','夜观星河','观星台','star_observatory','night',
      work('train',{action:'study'}),'同样是参悟，这次抬头观天')
  ]
}

export function takeSample(e,frame){
  const backdrop={base:e.plate,picture:e.plate,sky:e.sky_phase,petals:false}
  const local=e.props?{...cast,get:id=>cast.get(id)||e.props.find(o=>o.id===id)}:cast
  return prepareMovie(e,costume,{...frame,cast:local,backdrop})
}
