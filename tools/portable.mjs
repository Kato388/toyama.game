// Pack Vite's production build into one offline page, including notices.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {basename,extname} from 'node:path'

const read=path=>readFileSync(path,'utf8')
const mime={'.ttf':'font/ttf','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'}
function uri(path) {
  return 'data:'+mime[extname(path)]+';base64,'+readFileSync(path).toString('base64')
}
const files=readdirSync('dist',{recursive:true}).filter(path=>mime[extname(path)])
const textures={}
for(const path of files) {
  if(path!=='arrival.jpg' && /\.(jpg|webp)$/.test(path))textures[basename(path)]=uri('dist/'+path)
}
const font=uri('dist/outfit.ttf')
const mark=uri('dist/mount.svg')
let html=read('dist/index.html')
const script=html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/)
const sheet=html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/)
const css=read('dist/'+sheet[1]).replace('../outfit.ttf',font).replace('../arrival.jpg',uri('dist/arrival.jpg'))
const js=read('dist/'+script[1]).replaceAll(/<\/script/gi,'<\\/script')
const safeJSON=value=>JSON.stringify(value).replaceAll('<','\\u003c')
const assets=safeJSON({textures,map:JSON.parse(read('dist/toyama.json'))})
const notices=['DATA.md',...readdirSync('docs').filter(n=>n.endsWith('.md')).map(n=>'docs/'+n),'public/OFL.txt','node_modules/three/LICENSE'].map(read)
html=html.replace(script[0],'').replace(sheet[0],()=>'<style>'+css+'</style>').replaceAll('./mount.svg',mark)
html=html.replace('</body>',()=>[
  '<script id="notices" type="application/json">'+safeJSON(notices)+'</script>',
  '<script id="assets" type="application/json">'+assets+'</script>',
  '<script type="module">'+js+'</script>','</body>'
].join('\n'))
writeFileSync('dist/Toyama.html',html)
console.log('dist/Toyama.html',Buffer.byteLength(html),'bytes')
