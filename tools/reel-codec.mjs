// Generate only the writer modules needed for local captures. No CDN or runtime installs.
import {createRequire} from 'node:module'
import {resolve,join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
const deps=resolve(process.argv[2]||'../build/scene3')
const esbuildRoot=resolve(process.argv[3]||'../build/yunyou-62b869c4/official')
const esbuild=createRequire(join(esbuildRoot,'package.json'))('esbuild')
const folder=join(deps,'node_modules/mediabunny')
const info=JSON.parse(readFileSync(join(folder,'package.json'),'utf8'))
if(info.version!=='1.66.8'||info.license!=='MPL-2.0')throw Error('Review updated source and licensing.')
const notice='/*! Mediabunny '+info.version+' by Vanilagy. MPL-2.0. Source with original notices: https://registry.npmjs.org/mediabunny/-/mediabunny-'+info.version+'.tgz\n'+readFileSync(join(folder,'LICENSE'),'utf8')+'\n*/\n'
const built=await esbuild.build({
  stdin:{contents:"export {Output,BufferTarget,CanvasSource,AudioBufferSource,MediaStreamAudioTrackSource,Mp4OutputFormat,WebMOutputFormat,canEncodeAudio,canEncodeVideo} from 'mediabunny'",resolveDir:deps,sourcefile:'reel-writer.js'},
  treeShaking:true,format:'esm',target:'es2022',bundle:true,platform:'browser',legalComments:'inline',minify:true,
  write:false,metafile:true
})
const external=new Set(Object.keys(built.metafile.inputs).filter(s=>s.includes('node_modules')&&!s.includes('node_modules/mediabunny/')))
if(external.size)throw Error('Review transitive runtime licenses: '+[...external].join(','))
const body=built.outputFiles[0].text
if(/\b[A-Z]:\\\\|Users[\\/]/i.test(body))throw Error('Private path')
writeFileSync('src/static/reelWriter.js',notice+body)
console.log(info.name,info.version,body.length,'bytes')
