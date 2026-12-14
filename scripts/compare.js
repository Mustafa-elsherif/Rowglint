import { open } from 'node:fs/promises'
import { LIMIT, compare, decode } from '../src/core.js'

async function read(path, col) {
  const file = await open(path, 'r')
  try {
    const info = await file.stat()
    if (!info.isFile() || info.size > LIMIT) throw Error('Expected a regular file up to 4 MiB.')
    const text = decode(await file.readFile())
    const format = /\.csv$/i.test(path) ? 'csv' : /\.tsv$/i.test(path) ? 'tsv' : 'lines'
    return { text, format, column: Number(col ?? 1) - 1, header: flags.includes('--header') }
  } finally { await file.close() }
}
const [a, b, ...flags] = process.argv.slice(2)
const option = prefix => flags.find(arg => arg.startsWith(prefix))?.slice(prefix.length)
try {
  if (!a || !b || flags.some(arg => !/^(--header|--[ab]=\d+|--rules=[a-z,]+)$/.test(arg)))
    throw Error('Usage: node scripts/compare.js A B [--header] [--a=1] [--b=1] [--rules=trim,case,invisible,unicode]')
  const report = compare({a: await read(a, option('--a=')), b: await read(b, option('--b='))},
    option('--rules=')?.split(',') ?? [], false)
  process.stdout.write(JSON.stringify(report) + '\n')
  const s = report.stats
  process.exitCode = s.a + s.b + s.empty > 0 ? 1 : 0
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
