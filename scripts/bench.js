import { compare } from '../src/core.js'
import { launch,url } from './browser.js'
import { cpus,platform,release } from 'node:os'
import { statSync } from 'node:fs'
function fixture(n) {
  const keys = Array.from({length:n},(_,i)=>'ID-'+i)
  return { a:{text:keys.join('\n')}, b:{text:keys.map((key,i)=> i%10===0 ? 'B-'+i :
    i%10===1 ? key.toLowerCase() : key).reverse().join('\n')} }
}
function median(times) { return +times.sort((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(2) }
const result = {os:platform()+' '+release(),cpu:cpus()[0].model,node:process.version,
  bytes:statSync('dist/Rowglint.html').size}
for (const n of [1000,10000,50000]) {
  const input = fixture(n)
  compare(input)
  const times = []
  for (let i=0;i<9;i++) {
    const start = performance.now()
    const { stats } = compare(input)
    times.push(performance.now()-start)
    if (stats.exact !== n*0.8 || stats.a !== n*0.2) throw Error('Unexpected comparison')
  }
  result['coreMs'+n] = median(times)
}
result.nodePeakRssMiB = +(process.resourceUsage().maxRSS/1024).toFixed(1)
const browser = await launch()
try {
  result.browser = browser.version()
  const startup = [], latency = []
  for (let i=0;i<7;i++) {
    const page = await browser.newPage({offline:true})
    await page.goto(url)
    startup.push(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].loadEventEnd))
    const input = fixture(10000)
    await page.evaluate(input=>{
      document.querySelectorAll('textarea').forEach((el,i)=>{
        const clipboardData = new DataTransfer()
        clipboardData.setData('text/plain',i ? input.b.text : input.a.text)
        el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,cancelable:true}))
        if (el.value.split('\n').length !== 10000) throw Error('Paste failed')
      })
    },input)
    latency.push(await page.evaluate(async()=>{
      const start = performance.now()
      document.querySelector('#compare').click()
      while (document.querySelector('#results').hidden) {
        if (performance.now()-start>10000) throw Error('Comparison timeout')
        await new Promise(requestAnimationFrame)
      }
      await new Promise(requestAnimationFrame)
      return performance.now()-start
    }))
    await page.close()
  }
  result.loadMs = median(startup)
  result.clickToFrameMs10000 = median(latency)
} finally { await browser.close() }
console.log(JSON.stringify(result,null,2))
