// Fingerprints the app so phones know when there's a new version to fetch.
// Run `npm run stamp` after changing any file the app uses. `npm test` fails
// if you forget, because phones would never see the change.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const read=p=>readFileSync(new URL(p,root))
export const files=()=>[...read('sw.js').toString().match(/const assets = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])
export function fingerprint() {
  const hash=createHash('sha256')
  for(const f of files().filter(f=>f!=='./'&&f!=='./version.js').sort())hash.update(f).update(read(f))
  hash.update(read('version.js').toString().match(/VERSION='([^']+)'/)[1])
  hash.update(read('sw.js').toString().replace(/const build = '\w+'/,''))
  return hash.digest('hex').slice(0,8)
}
if(process.argv[1]===new URL(import.meta.url).pathname) {
  const build=fingerprint()
  writeFileSync(new URL('sw.js',root),read('sw.js').toString().replace(/const build = '\w+'/,`const build = '${build}'`))
  writeFileSync(new URL('version.js',root),read('version.js').toString().replace(/BUILD='\w+'/,`BUILD='${build}'`))
  console.log('Stamped build '+build)
}
