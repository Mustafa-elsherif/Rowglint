import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const read = path => readFileSync(path,'utf8').replaceAll('\r\n','\n')
const hash = (text, encoding) => createHash('sha256').update(text).digest(encoding)
const code = name => read('src/'+name+'.js').replace(/^import .+$/gm,'').replace(/^export /gm,'')
const version = JSON.parse(read('package.json')).version
const worker = ['core','workbook','worker'].map(code).join('\n')
const sample = ['expected','received'].map(file => read('examples/'+file+'.csv').trimEnd())
const app = "'use strict';\n" + code('core') + '\n' + code('app')
  .replace('@WORKER@', () => JSON.stringify(worker))
  .replace('@EXAMPLE@', () => JSON.stringify(sample))
if (/<\/script/i.test(app)) throw Error('Unsafe embed')
const icon = Buffer.from(read('assets/mark.svg')).toString('base64')
const html = read('src/index.html').replace('<html lang="en">', () =>
  '<!--\n' + read('LICENSE') + '-->\n<html lang="en">')
  .replaceAll('@ICON@','data:image/svg+xml;base64,'+icon)
  .replaceAll('@VERSION@',version)
  .replace(/@i-([a-z]+)@/g,'<svg aria-hidden="true"><use href="#$1"/></svg>')
  .replace('@STYLE@',()=>read('src/style.css'))
  .replace('@HASH@',hash(app,'base64'))
  .replace('@SCRIPT@',()=>app)
const file = 'Rowglint.html'
mkdirSync('dist',{recursive:true})
writeFileSync('dist/'+file,html)
const checksum = hash(html,'hex') + '  ' + file + '\n'
writeFileSync('dist/SHA256SUMS',checksum)
console.log(checksum.trim(),Buffer.byteLength(html),'bytes')
