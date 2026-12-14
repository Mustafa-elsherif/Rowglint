export const LIMIT = 4 * 1024 * 1024
export const RULES = ['trim', 'case', 'invisible', 'unicode']
const hidden = /[\u200B\u2060\uFEFF]/gu
const separators = { csv: ',', tsv: '\t', semicolon: ';' }

export function decode(bytes) {
  if (bytes.byteLength > LIMIT) throw Error('Use a file up to 4 MiB.')
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { throw Error('Save as UTF-8 text and try again.') }
}

// Strict delimited text. A final record terminator does not create a phantom row.
export function parse(text, format = 'lines') {
  if (typeof text !== 'string' || text.length > LIMIT || new TextEncoder().encode(text).length > LIMIT)
    throw Error('Use at most 4 MiB of UTF-8 text per list.')
  if (text.includes('\0')) throw Error('Binary data detected. Use UTF-8 text.')
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (!text) return []
  const records = []
  if (format === 'lines') {
    let start = 0
    while (start < text.length) {
      const end = text.indexOf('\n', start)
      records.push([text.slice(start, end < 0 ? text.length : end)])
      if (records.length > 50001) throw Error('Use up to 50,000 data rows.')
      if (end < 0) break
      start = end + 1
    }
    return records
  }
  if (!Object.hasOwn(separators, format)) throw Error('Unknown input format.')
  const delimiter = separators[format]
  let i = 0, row = [], fields = 0
  while (true) {
    let field = ''
    if (text[i] === '"') {
      let start = ++i
      for (;;) {
        const end = text.indexOf('"', start)
        if (end < 0) throw Error('Unclosed quote in record ' + (records.length + 1) + '.')
        field += text.slice(start, end)
        i = end + 1
        if (text[i] !== '"') break
        field += '"'
        start = ++i
      }
      if (i < text.length && text[i] !== delimiter && text[i] !== '\n')
        throw Error('Unexpected text after a quote in record ' + (records.length + 1) + '.')
    } else {
      const start = i
      while (i < text.length && text[i] !== delimiter && text[i] !== '\n') {
        if (text[i] === '"') throw Error('Escape quotes in record ' + (records.length + 1) + ' or use Lines.')
        i++
      }
      field = text.slice(start, i)
    }
    row.push(field)
    if (++fields > 250000 || row.length > 256) throw Error('Limit each list to 250,000 cells and 256 columns.')
    if (text[i++] === delimiter) continue
    records.push(row)
    if (records.length > 50001) throw Error('Use up to 50,000 data rows.')
    if (i >= text.length) break
    row = []
  }
  return records
}

export function source({ text, format = 'lines', header = false, column = 0 }) {
  const rows = parse(text, format)
  const width = rows.reduce((n, row) => Math.max(n, row.length), 1)
  if (!Number.isInteger(column) || column < 0 || column >= width) throw Error('Choose an available key column.')
  const names = header ? rows.shift() ?? [] : []
  if (rows.length > 50000) throw Error('Use up to 50,000 data rows.')
  return {
    format, header, column, names, width,
    uneven: rows.filter(row => row.length !== width).length,
    rows: rows.map((cells, index) => ({ row: index + (header ? 2 : 1), key: cells[column] ?? '', cells }))
  }
}

export function normalize(key, rules) {
  if (rules.includes('invisible')) key = key.replace(hidden, '')
  if (rules.includes('trim')) key = key.trim()
  if (rules.includes('case')) key = key.toLowerCase()
  if (rules.includes('unicode')) key = key.normalize('NFC')
  return key
}

function usable(key) {
  return key.replace(hidden, '').trim().length > 0
}

// Index queues instead of shifting arrays, even for 50,000 identical keys.
function pair(left, right, rules, preview = false) {
  const queues = new Map()
  const used = new Set()
  const hits = []
  const rest = []
  for (const b of right) {
    const value = normalize(b.key, rules)
    let queue = queues.get(value)
    if (!queue) queues.set(value, queue = { items: [], cursor: 0 })
    queue.items.push(b)
  }
  for (const a of left) {
    const queue = queues.get(normalize(a.key, rules))
    if (!queue || queue.cursor === queue.items.length) {
      if (!preview) rest.push(a)
      continue
    }
    const b = queue.items[queue.cursor++]
    if (!preview) {
      used.add(b)
      hits.push({ a, b, status: rules.length ? 'adjusted' : 'exact' })
    }
  }
  if (preview) {
    let count = 0
    for (const queue of queues.values()) count += queue.cursor
    return count
  }
  return { hits, left: rest, right: right.filter(b => !used.has(b)) }
}

function countKeys(rows, rules) {
  const counts = new Map()
  for (const item of rows) {
    const key = normalize(item.key, rules)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

export function compare(inputs, rules = [], forecasts = true) {
  if (!Array.isArray(rules) || rules.some(rule => !RULES.includes(rule)))
    throw Error('Choose known matching rules.')
  const [a, b] = ['a','b'].map(id => {
    try { return source(inputs[id]) }
    catch (error) { throw Error('List ' + id.toUpperCase() + ' · ' + error.message) }
  })
  const left = a.rows.filter(item => usable(item.key))
  const right = b.rows.filter(item => usable(item.key))
  const exact = pair(left, right, [])
  const { hits, left: onlyA, right: onlyB } = rules.length ? pair(exact.left, exact.right, rules)
    : { hits: [], left: exact.left, right: exact.right }
  const gains = {}
  if (forecasts && exact.left.length && exact.right.length) {
    for (const rule of [...RULES, 'all']) {
      if (!rules.includes(rule))
        gains[rule] = pair(exact.left, exact.right, rule === 'all' ? RULES : [...rules, rule], true) - hits.length
    }
  }
  const countsA = countKeys(left, rules), countsB = countKeys(right, rules)
  const items = [
    ...onlyA.map(a => ({ a, status: 'a' })),
    ...onlyB.map(b => ({ b, status: 'b' })),
    ...a.rows.filter(x => !usable(x.key)).map(a => ({ a, status: 'empty' })),
    ...b.rows.filter(x => !usable(x.key)).map(b => ({ b, status: 'empty' })),
    ...hits, ...exact.hits
  ]
  let repeats = 0
  for (const item of items) {
    if (item.status === 'empty') continue
    const key = normalize((item.a ?? item.b).key, rules)
    item.countA = countsA.get(key) ?? 0
    item.countB = countsB.get(key) ?? 0
    if (item.countA > 1 || item.countB > 1) repeats++
  }
  function metadata({rows, ...meta}) { return { ...meta, total: rows.length } }
  return {
    schema: 1, rules, gains, a: metadata(a), b: metadata(b),
    stats: { exact: exact.hits.length, adjusted: hits.length, a: onlyA.length, b: onlyB.length,
      empty: a.rows.length + b.rows.length - left.length - right.length, repeats },
    items
  }
}
