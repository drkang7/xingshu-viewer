// Rebuild the protocol adapter from a verified checkout, with no upstream UI, app or art.
import {createRequire} from 'node:module'
import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const root=resolve(process.argv[2]||'../build/yunyou-62b869c4/official')
const require=createRequire(join(root,'package.json')),esbuild=require('esbuild')
const licence=readFileSync(join(root,'LICENSE'),'utf8')
const paths=[]
const output=await esbuild.build({
  stdin:{contents:[
    "export {Api, mergeSnapshot, seal, unseal} from './api'",
    "export {follow} from './stream'",
    "export {examples} from './demo'",
    "export {demoRead,demoWrite} from './demoActions'",
    "export {startPractice,endPractice} from './practice'",
    "export {expandVisible} from './catalog'"
  ].join('\n'),resolveDir:join(root,'src'),loader:'ts'},bundle:true,charset:'utf8',
  treeShaking:true,format:'esm',target:'es2022',write:false,legalComments:'none',
  plugins:[{name:'manual-proxy',setup(build){
    build.onLoad({filter:/\.ts$/},({path})=>{
      let s=readFileSync(path,'utf8')
      paths.push([path.replaceAll('\\','/').split('/').pop(),createHash('sha256').update(s).digest('hex').slice(0,12)])
      if(path.endsWith('api.ts')){
        s=s.replace(/export function apiBase\(\) \{[\s\S]*?\n\}/,
          "export function apiBase(){return location.origin+'/manual/'}")
        s=s.replace("if(token)headers.Authorization='Bearer '+token","Object.assign(headers,sessionHeaders(token))")
        s+="\nexport function sessionHeaders(token:string){ const h:any={'X-Game-Intent':'manual'}; if(token?.startsWith('linked:'))h['X-Linked-Spirit']=token.slice(7);else if(token) h.Authorization='Bearer '+token;return h;}\n"
        if(!s.includes('/manual/')||s.includes('headers.Authorization='))throw Error('Update request adapter')
      }
      if(path.endsWith('stream.ts')){
        s=s.replace("import { apiBase }","import { apiBase, sessionHeaders }")
          .replace("if(!stopped){\n        if(Date.now()-start", "if(!stopped){\n        onChange(null);\n        if(Date.now()-start")
          .replace("Authorization:'Bearer '+token","...sessionHeaders(token)")
        if(!s.includes('...sessionHeaders(token)'))throw Error('Update event-stream adapter')
      }
      return {contents:s,loader:'ts'}
    })
  }}]
})
const result=output.outputFiles[0].text.replace(/^\/\/ .*\/(?:official\/)?src\//gm,'// ')
if(/xian\.orzi\.me|https?:\/\/localhost|\.tsx|react-dom|eval\(|\binnerHTML\b/.test(result)) throw Error('Unexpected client dependency')
writeFileSync('src/static/pilotProtocol.js','/*\nProtocol subset adapted from orziz/xian-web 62b869c4\n'+licence.trim()+'\n*/\n'+result)
console.log(paths.sort().map(v=>v[0]).join(' · '))
