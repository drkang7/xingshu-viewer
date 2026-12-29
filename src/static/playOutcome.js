// Adapt the official desk's formatting helpers to the same round and
// perspective as the stage and battle book. No reference to a transport.
import {judgeRound,perspective,stoneLocation} from './battleReport.js'
import {completeActions,orderRound as deskRound,rejectedOrder} from './eventLedger.js'
export {deskRound,rejectedOrder}

const rows=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
const actor=a=>a?.id||a?.actor_id
const details=(round,id,data)=>{
  const owner=data.actor_id||round?.actor_id
  const source=owner&&owner!==id?'event':'action'
  return perspective({source,actor_id:owner},round,id,data)
}
export const roundResult=(round,id)=>judgeRound(round,id,details(round,id,{}))

// The server can put the result beside the round rather than inside it.
// Keep those facts with a local replay, never the rest of a look or order.
const fields=['won','winner','loser','finished','mode','manyParticipants','loot_stones','ground_stones','body_gained','qi_gained',
  'injured_min','stamina_cost','lifespan_gained','demon_taint_added','drops','drop','loot_items']
function facts(d){
  const out={}
  for(const k of fields)if(d[k]!=null)out[k]=d[k]
  return out
}
export const roundFacts=(round,id,data={})=>facts(details(round,id,data))
// A replay is presented as a local action. Strip another actor's loose
// awards first, otherwise replaying would change the owner of their loot.
export function replayFrame(round,id,data={}){
  const shared=round===data||[data,round].some(x=>x.actor_id&&x.actor_id!==id)
  const out=shared?{}:{...stoneLocation(round)}
  if(shared)for(const key of ['id','combat_id','round','range','zone_id','at','members','actions','drill','showcase','summary']){
    if(round[key]!=null)out[key]=round[key]
  }
  const detail=roundFacts(round,id,data)
  if(out.place_id&&out.beast_id&&detail.loot_stones!=null){
    // Keep a personal award outside the place/beast layer on every replay.
    out.receipt={...out.receipt,loot_stones:detail.loot_stones}
    delete detail.loot_stones
  }
  return {...out,...detail}
}

// A reported zero is meaningful for loot. A missing value is not zero.
export function numericRewards(d,fmt){
  const rewards=[]
  if(Number.isFinite(d.ground_stones))rewards.push({label:'地上遗落',value:fmt(d.ground_stones)+' 灵石'})
  for(const [key,label] of [
    ['loot_stones','灵石'],['body_gained','炼体历练'],['qi_gained','修为'],
    ['injured_min','受伤'],['stamina_cost','耗精'],['lifespan_gained','延寿'],['demon_taint_added','魔障']
  ]){
    const n=d[key]
    if(!Number.isFinite(n)||!n&&key!=='loot_stones')continue
    const value=key==='injured_min'?fmt(n)+' 分钟':(n>0&&key!=='stamina_cost'?'+':'')+fmt(n)
    rewards.push({label,value})
  }
  return rewards
}
// A trap can already have an explicit “地上遗落” line in the field report.
export function deskRewards(receipt,lines=[]){
  return (receipt?.rewards||[]).filter(o=>o.label!=='地上遗落'||
    !lines.some(line=>line.endsWith(' · 地上遗落 '+o.value)))
}

function sameRound(a,b,snapshot=false){
  if(a?.round==null||a.round!==b?.round)return false
  const x=a.combat_id||a.id,y=b.combat_id||b.id
  if(x&&y)return x===y
  return snapshot&&a.at===b.at&&Array.isArray(a.actions)&&JSON.stringify(a.actions)===JSON.stringify(b.actions)
}
// A rehearsal stores raw rounds separately from their command receipts.
// Keep the enriched head only for an exact match in the active drill.
export function practiceReports(reports,raw){
  return sameRound(reports[0],raw[0],true)?[reports[0],...raw.slice(1)]:raw
}
function mergeRound(a,b){
  if(!b)return a
  const out={...b,...a,actions:completeActions(a.actions,b.actions)}
  if(a.finished===true||b.finished===true)out.finished=true
  return out
}

// Inject the upstream name ledger and receipt formatter once. Keeping this
// dependency one-way lets playRules be regenerated without a module cycle.
export function createBattleRecorder({captureBattle,rememberMembers,fieldLines,proper,put,lookup,reportNames,withoutSecrets,makeReceipt}){
  return function recordBattle(r,data,cmd){
    const state=captureBattle(r)
    const combat=data.combat||data.beast_ambush?.combat
    rememberMembers(state,combat)
    if(combat?.id&&data.beast_ambush?.intercept)state.opening={id:combat.id,lines:fieldLines(data)}
    if(rejectedOrder(data))return
    const raw=deskRound(data,false,cmd?.path,cmd?.body)
    if(!raw&&(cmd?.path!=='fight'||cmd.body?.mode==='guard'||data.pending||combat?.submitted))return
    if((data.failed||data.success===false)&&!data.round_report&&typeof data.won!=='boolean')return

    let round,prior
    if(raw){
      const battle=raw.combat_id||raw.id||data.combat_id||combat?.id||r.look.combat?.id
      round=replayFrame(raw,r.id,cmd||raw===data?data:{})
      if(battle)round.combat_id=battle
      prior=r.reports?.find(o=>sameRound(round,o))
      if(!prior&&!cmd&&sameRound(round,r.reports?.[0],true))prior=r.reports[0]
      // A snapshot can fill in hits omitted from a receipt. Retain the
      // actual order's result and merge by participant, never slot number.
      if(prior)round=cmd?mergeRound(round,prior):mergeRound(prior,round)
      rememberMembers(state,round)
    }
    const d=details(round,r.id,cmd?{actor_id:raw?.actor_id,...data}:{})
    d.mode??=cmd?.body?.mode
    const result=judgeRound(round,r.id,d)
    const actions=rows(round?.actions)
    const enemies=actions.filter(a=>a.mode==='pounce'||a.beast)
    const beastName=proper(d.beast_name)||proper(typeof d.beast==='string'?d.beast:d.beast?.name)
    const targets=result.own?.targets
    const target=d.beast_id||d.pool_id||d.beast?.id||d.target_id||cmd?.body?.target_id||(Array.isArray(targets)?targets[0]:targets)
    if(target)put(state,target,beastName||d.target_name)
    for(const a of actions){
      const id=actor(a)
      put(state,id,a.name||a.actor_name||a.beast_name)
      if(a.mode==='pounce'||a.beast){
        state.beasts.add(id)
        if(enemies.length===1&&!lookup(state.names,id))put(state,id,beastName||target&&lookup(state.names,target))
      }
      for(const h of rows(a.hits))put(state,h.target||h.target_id,h.target_name)
    }
    if(round?.round!=null&&Array.isArray(round.actions)){
      const report=withoutSecrets({...round,...facts(d)})
      const history=r.reports||[]
      reportNames.set(report,new Map([...(reportNames.get(prior)||[]),...state.names]))
      const index=history.indexOf(prior)
      if(index>=0)history[index]=report
      else r.reports=[report,...history].slice(0,10)
      if(index>0&&!cmd)return
    }
    const paid=d.loot_stones!=null||d.drops?.length||d.drop||d.loot_items?.length
    if(!result.end&&result.tone!=='loss'&&!paid&&!d.winner&&!d.loser)return
    const receipt=makeReceipt(r,d,round,cmd,result)
    receipt.combat_id=round?.combat_id||data.combat_id||combat?.id
    const previous=state.receipt
    if(!cmd&&previous&&sameRound(previous,receipt)){
      if(previous.message===receipt.message)return
      // A new participant can invalidate a previous one-on-one inference.
      // Explicit awards already survive in the merged round above.
      if(!prior&&previous.won!=null&&receipt.won==null&&!result.own?.escape)return
      if(previous.rewards.length&&!receipt.rewards.length&&previous.won===receipt.won)return
      if(previous.title===receipt.title&&previous.note&&!receipt.note&&
        JSON.stringify(previous.rewards)===JSON.stringify(receipt.rewards))return
    }
    state.receipt=receipt
    return receipt
  }
}
