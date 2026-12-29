// Usage after pnpm install --frozen-lockfile and pnpm build in xian-web:
// node tools/import-yunyou.mjs path/to/xian-web
// Only the browser client is imported. No Node runtime or game server is shipped.
import {createRequire} from 'node:module'
import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const pin = '62b869c4058b3953bc033bf59cc155628f19b6e6'
const tools = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.argv[2] || '.')
const out = join(tools,'../src/yunyou')
const read = (path) => readFile(join(root,path),'utf8')
const pkg = JSON.parse(await read('package.json'))
assert.equal(pkg.name,'xian-web')
assert.equal(pkg.version,'1.2.1')
assert.equal(pkg.license,'MIT')
const bridge = await readFile(join(tools,'viewer-bridge.ts.inc'),'utf8')
const {build} = createRequire(join(root,'package.json'))('esbuild')
function edit(s, match, replacement) {
  assert.equal(s.split(match).length,2,'Review upstream changes at '+match)
  return s.replace(match, () => replacement)
}
const {outputFiles:[bundle]} = await build({
  absWorkingDir:root, entryPoints:['src/main.tsx'], bundle:true, platform:'browser', format:'iife',
  target:['chrome103','safari15.4','firefox103'], minify:true, legalComments:'inline', write:false,
  charset:'utf8', define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{name:'viewer-bridge',setup(ctx){
    ctx.onLoad({filter:/[\\/]src[\\/](?:App|pages[\\/]Battle)\.tsx$/}, async ({path})=>{
      let code = (await readFile(path,'utf8')).replaceAll('\r\n','\n')
      if(path.endsWith('App.tsx')) {
        const at = '  const refresh = async () => {'
        code=edit(code,at,bridge+'\n'+at)
        // Closing an iframe dialog does not trigger document.hidden.
        code=edit(code,'if (r.demo || r.invalid) return','if (!visibleInViewer || r.demo || r.invalid) return')
        code=edit(code,'if (r.demo || r.invalid || !game.auto) return','if (!visibleInViewer || r.demo || r.invalid || !game.auto) return')
        code=edit(code,'[key, panel, !!r.look.combat,','[visibleInViewer, key, panel, !!r.look.combat,')
        code=edit(code,'[key, game.auto, !!r.invalid]','[visibleInViewer, key, game.auto, !!r.invalid]')
      } else {
        code=edit(code,'!document.hidden && Date.now()', "!document.hidden && !document.documentElement.hasAttribute('data-suspended') && Date.now()")
      }
      return {contents:code,loader:'tsx'}
    })
  }}]
})
assert.ok(bundle.text.includes('yunyou:ready'))
await mkdir(out,{recursive:true})
// The observer owns the parent and supplies only its loopback origin at runtime.
// In an embedded viewer, an inherited PWA scope could serve a stale parent policy.
let html=(await read('index.html')).replaceAll('\r\n','\n')
html=edit(html,'<link rel="manifest" href="./manifest.webmanifest">',
  '<meta name="spectator" content="__VIEWER_ORIGIN__">\n<meta name="xian-preview" content="same-origin">')
html=edit(html,'星枢仙界 · 云游录｜官方开源网页客户端','星枢观景台 · 云游录 · 亲游')
await writeFile(join(out,'index.html'),html)
await writeFile(join(out,'app.js'),bundle.text)
for (const f of ['app.css','mark.svg','icon192.png','brush.woff2','THIRD-PARTY.txt','avatars.webp',
  'battle.webp','icons.webp','jade.webp','land.webp','map.webp','scene.webp']) {
  if (f.endsWith('.txt') || f.endsWith('.svg') || f.endsWith('.css')) {
    await writeFile(join(out,f),(await read('dist/'+f)).replaceAll('\r\n','\n').replace(/[ \t]+$/gm,''))
  } else await copyFile(join(root,'dist',f),join(out,f))
}
await writeFile(join(out,'LICENSE.txt'), (await read('LICENSE')).replaceAll('\r\n','\n'))
await writeFile(join(out,'UPSTREAM.txt'), [
  '云游录 · xian-web v'+pkg.version+' / game v0.10.2612.2904',
  'https://github.com/orziz/xian-web/tree/'+pin,
  'App.tsx: isolated navigation, visibility and return to viewer.',
  'Battle.tsx: suspend idle refresh while hidden. No service worker in the frame.',
  'See LICENSE.txt and THIRD-PARTY.txt. The wrapper is maintained by the viewer.',
  'app.js SHA256 '+createHash('sha256').update(bundle.text).digest('hex'),''
].join('\n'))
console.log('Bundled xian-web '+pkg.version+' for the viewer.')
