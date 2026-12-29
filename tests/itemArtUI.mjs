// Optional offline render QA. npm install --no-save playwright-core
// CHROME_BIN selects a locally installed browser. ART_SNAPSHOT requests a PNG.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import cp from 'node:child_process'
import {itemCatalog} from '../src/static/itemArt.js'

if(process.platform==='win32')for(const method of ['spawn','spawnSync']){
  const run=cp[method]
  cp[method]=(command,args,options)=>run(command,args,{...options,windowsHide:true})
}
const {chromium}=createRequire(import.meta.url)('playwright-core')
const executablePath=process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)
const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking']})
try{
  const errors=[],loaded=new Set(),base='http://127.0.0.1:28519'
  const page=await browser.newPage({viewport:{width:1440,height:1720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    const p=url.pathname
    if(url.origin===base){
      if(p==='/')return route.fulfill({contentType:'text/html',body:[
        '<!doctype html><html lang="zh-Hans"><head><meta charset=utf-8>',
        '<link rel="stylesheet" href="/static/styles.css"><link rel="stylesheet" href="/static/panels.css">',
        '<link rel="stylesheet" href="/static/itemArt.css"><title>物品图样校验</title>',
        '<style>body{height:auto;overflow:visible;padding:14px;background:#0a222b}',
        'body>main{display:grid;grid-template-columns:repeat(16,minmax(0,1fr));gap:5px}',
        '.probes{display:flex;column-gap:8px;width:430px}</style></head>',
        '<body><main></main><div class="probes"></div></body></html>'
      ].join('')} )
      if(/^\/static\/(itemArt[A-Za-z]*\.js|(styles|panels|itemArt)\.css|art\/items\/[a-z_]+\.webp)$/.test(p)){
        if(p.endsWith('.webp'))loaded.add(p)
        return route.fulfill({path:fileURLToPath(new URL('../src'+p,import.meta.url))})
      }
      if(/\.(woff2|ico)$/.test(p))return route.fulfill({status:204})
    }
    errors.push('unlisted request '+p)
    return route.abort()
  })
  await page.goto(base)
  const summary=await page.evaluate(async()=>{
    const {itemCatalog,itemPic,warmItem,drawItem,indexManualArt}=await import('/static/itemArt.js')
    const cards=document.querySelector('main'),probes=document.querySelector('.probes'),sizes=[]
    const c=document.createElement('canvas')
    c.width=c.height=112
    const ctx=c.getContext('2d',{willReadFrequently:true})
    let last=''
    const check=(v,msg)=>{if(!v)throw Error(msg)}
    const hashes=new Set()
    for(const e of itemCatalog){
      const obj={key:e.key}
      const box=document.createElement('button'),label=document.createElement('small')
      box.className='slot'
      label.textContent=e.label
      const art=itemPic(obj)
      box.append(art,label)
      cards.append(box)
      if(e.sheet!==last){
        check(await warmItem(obj),'failed to decode '+e.sheet)
        last=e.sheet
      }
      ctx.clearRect(0,0,112,112)
      check(drawItem(ctx,obj,4,4,104,104),'missing painting '+e.key)
      const bytes=ctx.getImageData(0,0,112,112).data
      let count=0,hash=0
      for(let n=0;n<bytes.length;n+=4){
        if(bytes[n+3]>64)count++
        if(bytes[n+3]>64)hash=Math.imul(hash^bytes[n]^bytes[n+1]<<8^bytes[n+2]<<16,16777619)
      }
      check(count>330,'too little ink '+e.key)
      hashes.add(hash)
    }
    for(const card of cards.querySelectorAll('.slot')){
      const img=card.querySelector('.item-paint')
      const b=img.getBoundingClientRect()
      check(b.height>16&&b.width>16,'collapsed image '+card.textContent)
      check(getComputedStyle(img).backgroundImage.includes('art/items/'),'missing CSS resource')
      sizes.push(Math.max(b.width,b.height))
    }
    const pedestal=document.createElement('div')
    pedestal.className='pedestal'
    pedestal.append(itemPic({name:'青龙偃月戟'}))
    probes.append(pedestal,c,itemPic({key:'qi_pill'},'thumb'))
    const probe=pedestal.querySelector('.item-paint').getBoundingClientRect()
    check(probe.width>90&&probe.height>90,'collapsed pedestal')
    const hostile=itemPic({name:'<img src="https://example.invalid/foo">',key:'../../file','__proto__':'#/x'})
    cards.append(hostile)
    check(!hostile.querySelector('img,svg,script'),'injected DOM')
    hostile.remove()
    const manuals=Array.from({length:8},(_,i)=>({name:'火行第'+(i+1)+'式',slot:'gongfa',element:'fire'}))
    indexManualArt(manuals)
    const paintings=new Set()
    for(let i=0;i<16;i++){
      const row=i<8 ? {name:'待鉴灵符·'+(i+1),key:'mystery_talisman'} : manuals[i-8]
      const tile=document.createElement('button'),label=document.createElement('small')
      tile.className='slot'
      label.textContent=row.name
      const image=itemPic(row)
      check(await warmItem(row),'missing layered illustration')
      ctx.clearRect(0,0,c.width,c.height)
      check(drawItem(ctx,row,0,0,112,112),'missing layered canvas')
      tile.append(image,label)
      cards.append(tile)
      if(i>=8){
        check(!image.querySelector('.item-knot'),'generic book decoration')
        paintings.add(image.dataset.itemArt)
        continue
      }
      const knot=image.querySelector('.item-knot').getBoundingClientRect()
      const bounds=image.getBoundingClientRect()
      check(knot.height>20&&knot.width>8,'collapsed ornament')
      check(knot.y>=bounds.y&&knot.x>=bounds.x&&knot.right<=bounds.right&&knot.bottom<=bounds.bottom,'ornament outside parent')
    }
    check(paintings.size===8,'same-element manuals reused a cover')
    return {distinct:hashes.size,count:sizes.length,min:Math.floor(Math.min(...sizes)),max:Math.floor(Math.max(...sizes))}
  })
  await page.waitForLoadState('networkidle')
  assert.equal(summary.distinct,itemCatalog.length)
  assert.equal(loaded.size,itemCatalog.length/16)
  if(process.env.ART_SNAPSHOT)await page.screenshot({path:process.env.ART_SNAPSHOT,fullPage:true})
  for(const width of [320,390,720]){
    await page.setViewportSize({width,height:760})
    const result=await page.evaluate(()=>{
      const cards=document.querySelector('main')
      cards.className='inventory'
      cards.style.gridTemplateColumns='repeat(5,minmax(0,1fr))'
      const rects=[...cards.querySelectorAll('.item-paint')].map(p=>p.getBoundingClientRect())
      return rects.every(r=>r.width>11&&r.height>11&&r.x>=0&&r.right<=innerWidth)
    })
    assert.ok(result,'mobile grid at '+width)
  }
  assert.deepEqual(errors,[])
  console.log('item UI OK',summary,'assets',loaded.size)
}finally{
  await browser.close()
}
