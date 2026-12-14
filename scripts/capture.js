import { readFileSync } from 'node:fs'
import { launch,url } from './browser.js'
const browser = await launch()
try {
  const p = await browser.newPage({viewport:{width:1320,height:955}, offline:true})
  await p.goto(url)
  const click = id => p.click('#'+id)
  await click('sample')
  await p.waitForSelector('#summary strong')
  await p.evaluate(()=>scrollTo(0,0))
  await p.screenshot({path:'assets/workspace.png'})
  for (const rule of ['trim','case']) {
    await click(rule)
    await p.waitForSelector('#'+rule+'[aria-pressed=true]')
  }
  await p.evaluate(()=>document.querySelector('#results').scrollIntoView())
  await p.screenshot({path:'assets/results.png'})
  await click('adjustedFilter')
  await p.locator('tbody button').first().click()
  await p.screenshot({path:'assets/trace.png'})
  await p.keyboard.press('Escape')
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>document.querySelector('#results').scrollIntoView())
  await p.screenshot({path:'assets/mobile.png'})
  await p.setViewportSize({width:1280,height:640})
  const logo = readFileSync('assets/mark.svg','utf8')
  await p.goto('about:blank')
  await p.setContent('<style>body{background:#252239;color:white;font:600 32px Segoe UI,system-ui;margin:78px 82px}div{display:flex;align-items:center;gap:20px;font-size:46px;letter-spacing:-2px}svg{width:84px;height:84px}h1{font-size:86px;line-height:1.1;letter-spacing:-4px;margin:60px 0 46px}b{color:#ffac76}span{color:#c3baff}aside{position:absolute;right:90px;top:172px;display:grid;gap:16px}i{display:block;width:260px;height:46px;border-radius:13px;transform:skew(-24deg);background:#ab99ff}i:nth-child(even){background:#ffa974;transform:translateX(-50px) skew(-24deg)}i:nth-child(4){width:150px}</style><div>'+logo+'Rowglint</div><h1>Compare lists.<br>Count <b>every</b> copy.</h1><span>One offline file &nbsp; · &nbsp; No uploads &nbsp; · &nbsp; Open source</span><aside><i></i><i></i><i></i><i></i><i></i></aside>')
  await p.screenshot({path:'assets/social.png'})
} finally { await browser.close() }
