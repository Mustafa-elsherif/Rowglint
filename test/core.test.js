import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { parse, source, decode, compare, normalize, LIMIT, RULES } from '../src/core.js'
import { workbook } from '../src/workbook.js'

const lists = (a,b) => ({a:{text:a},b:{text:b}})
const run = (a,b,rules) => compare(lists(a,b), rules)
test('quoted CSV with escaped delimiters, newlines, BOM and trailing blanks', () => {
  assert.deepEqual(parse('\uFEFFa,b,c\r\n"x,""y""","one\r\ntwo",\r\n','csv'),
    [['a','b','c'],['x,"y"','one\ntwo','']])
  assert.deepEqual(parse('a\t""\tb\n\n','tsv'),[['a','','b'],['']])
  assert.deepEqual(parse('a;"b;c"','semicolon'),[['a','b;c']])
  assert.deepEqual(parse('hello,"x"\r\n\r\n'),[['hello,"x"'],['']])
  assert.deepEqual(parse(''),[])
})
test('surface errors without skipping broken data', () => {
  for (const s of ['"unterminated','"x"y','n"a']) assert.throws(()=>parse(s,'csv'),/quote/i)
  assert.throws(()=>parse('\0'),/Binary/)
  assert.throws(()=>decode(new Uint8Array([0xff])),/UTF-8/)
  assert.throws(()=>source({text:'a',column:2}),/key/)
  assert.throws(()=>parse('a','constructor'),/format/)
  assert.throws(()=>run('a','b',['unknown']),/rules/)
  assert.throws(()=>compare({a:{text:'a'},b:{text:'"',format:'csv'}}),/List B/)
})
test('guard byte, row, cell and width limits', () => {
  assert.throws(()=>parse('é'.repeat(LIMIT/2+1)),/MiB/)
  assert.throws(()=>parse(','.repeat(256),'csv'),/columns/)
  assert.throws(()=>parse('a,b,c,d,e,f\n'.repeat(42000),'csv'),/cells/)
  assert.throws(()=>source({text:'a\n'.repeat(50001)}),/rows/)
  assert.equal(source({text:'a\n'.repeat(50001),header:true}).rows.length,50000)
})
test('one-to-one repeats and exact priority', () => {
  const {items,stats} = run('K\nK\nX\nx','K\nx',['case'])
  assert.deepEqual(items.map(i=>[i.a.row,i.b?.row]),[[2,undefined],[3,undefined],[1,1],[4,2]])
  assert.deepEqual(stats,{exact:2,adjusted:0,a:2,b:0,empty:0,repeats:4})
})
test('preserve IDs, non-Latin scripts, whitespace and blank exceptions', () => {
  const result = run('001\n \n東京\nمصر\n\u200B\n__proto__','1\n \n東京\nمصر\n__proto__',RULES)
  assert.deepEqual(result.stats,{exact:3,adjusted:0,a:1,b:1,empty:3,repeats:0})
  assert.equal(normalize('a\u200Db',RULES),'a\u200Db')
})
test('project any one column and keep whole original records', () => {
  const result = compare({a:{text:'id,code\n1,003\n2',format:'csv',header:true,column:1},
    b:{text:'code\tp\n003\tj',format:'tsv',header:true}})
  assert.equal(result.a.uneven,1)
  assert.equal(result.stats.empty,1)
  assert.deepEqual(result.items[1].a,{key:'003',row:2,cells:['1','003']})
})
test('combined forecast and provenance', () => {
  const a = '  TEST\u200b\ncafe\u0301\nZ', b = 'test\ncafé\nz'
  assert.deepEqual(run(a,b).gains,{trim:0,case:1,invisible:0,unicode:1,all:3})
  const after = run(a,b,RULES)
  assert.equal(after.stats.adjusted,3)
  assert.equal(after.items[0].a.key,'  TEST\u200b')
})
test('seeded regression: every occurrence conserved and all forecasts equal rerun', () => {
  let seed = 439
  const next = n => (seed = (seed * 16807) % 2147483647) % n
  const keys = ['1','01','A','a',' a ','a\u200b','é','e\u0301',' ','ΟΣ\u200BΑ','οσα','Σ','ς']
  const list = () => Array.from({length:19},()=>keys[next(keys.length)]).join('\n')
  for (let i=0;i<100;i++) {
    const inputs = lists(list(),list())
    const rules = RULES.filter(()=>next(2))
    const {items,stats,gains} = compare(inputs,rules)
    for (const id of ['a','b']) {
      const indices = items.filter(x=>x[id]).map(x=>x[id].row)
      assert.equal(indices.length,19)
      assert.equal(new Set(indices).size,19)
    }
    for (const item of items.filter(x=>x.a && x.b))
      assert.equal(normalize(item.a.key,rules),normalize(item.b.key,rules))
    for (const rule of [...RULES,'all'].filter(r=>!rules.includes(r))) {
      const later = compare(inputs,rule==='all'?RULES:[...rules,rule],false)
      assert.equal(gains[rule] || 0, later.stats.adjusted-stats.adjusted)
    }
  }
})
test('all repeats at row limit', () => {
  const {stats} = run('k\n'.repeat(50000),'k\n'.repeat(49999))
  assert.equal(stats.a,1)
  assert.equal(stats.exact,49999)
})
test('workbook enforces inline strings and XML escaping', async () => {
  const data = workbook(run('=123\n<test>&\n001','+456'))
  const raw = await data.text()
  assert.ok(raw.startsWith('PK'))
  assert.match(raw,/&lt;test&gt;&amp;/)
  assert.match(raw,/inlineStr/)
  assert.doesNotMatch(raw,/<f>/)
  assert.throws(()=>workbook(run('a'.repeat(32768),'b')),/JSON/)
})
test('CLI returns 0 balanced, 1 exceptions, 2 invalid', () => {
  const cli = (...args) => spawnSync(process.execPath,['scripts/compare.js',...args],{encoding:'utf8'})
  const a = 'examples/expected.csv', b = 'examples/received.csv'
  assert.equal(cli(a,a).status,0)
  const r = cli(a,b,'--header','--b=2','--rules=case,trim')
  assert.equal(r.status,1)
  assert.deepEqual(JSON.parse(r.stdout).stats,{exact:5,adjusted:2,a:1,b:1,empty:0,repeats:2})
  assert.equal(cli(a,b,'--b=0').status,2)
  assert.equal(cli(a,'missing').status,2)
})
test('distribution is byte reproducible', () => {
  const build = () => {
    assert.equal(spawnSync(process.execPath,['scripts/build.js']).status,0)
    return readFileSync('dist/Rowglint.html')
  }
  assert.deepEqual(build(),build())
})
