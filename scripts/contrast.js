import { compare } from '../src/core.js'
import assert from 'node:assert/strict'
const a = ['K','K','X','x'], b = ['K','x']
const includes = a.filter(value => !b.includes(value))
const fifo = [...b]
const leftovers = a.filter(value=>{
  const i = fifo.findIndex(x=>x.toLowerCase()===value.toLowerCase())
  if (i < 0) return true
  fifo.splice(i,1)
  return false
})
const report = compare({a:{text:a.join('\n')},b:{text:b.join('\n')}},['case'])
const keys = report.items.filter(item=>item.status==='a').map(item=>item.a.key)
assert.deepEqual(includes,['X'])
assert.deepEqual(leftovers,['K','x'])
assert.deepEqual(keys,['K','X'])
console.table([
  {method:'Exact membership',remaining:includes.join(', ')},
  {method:'Case-insensitive FIFO',remaining:leftovers.join(', ')},
  {method:'Rowglint with Ignore case',remaining:keys.join(', ')}
])
