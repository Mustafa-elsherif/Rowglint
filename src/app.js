import { source, decode, LIMIT, RULES, normalize } from './core.js'

const $ = id => document.getElementById(id)
function element(tag, text, className) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (className) el.className = className
  return el
}
const names = { exact:'Exact', adjusted:'Adjusted', a:'Only A', b:'Only B', empty:'Blank key' }
const options = { trim:'Trim edges', case:'Ignore case', invisible:'Strip hidden', unicode:'Unicode NFC' }
const formats = { csv:'csv', tsv:'tsv', txt:'lines' }
const sample = @EXAMPLE@
const workerUrl = URL.createObjectURL(new Blob([@WORKER@], { type:'text/javascript' }))
const hint = $('hint').textContent
const pageSize = 40
let worker, report, busy = false, page = 0, filter = 'all', rules = []
let visible = []
function message(text = '') {
  $('error').textContent = text
  $('error').hidden = !text
}
function loading(state, label = 'Comparing…') {
  busy = state
  for (const id of ['compare','xlsx','json']) $(id).disabled = state
  $('hint').textContent = state ? label : hint
  $('results').setAttribute('aria-busy', String(state))
  if (state) $('status').textContent = label
}
function invalidate(reset = true) {
  worker?.terminate()
  report = null
  visible = []
  loading(false)
  message()
  $('results').hidden = true
  $('body').replaceChildren()
  $('details').replaceChildren()
  $('status').textContent = ''
  if (reset) { rules = []; filter = 'all'; $('search').value = '' }
}

function panel(id) {
  const root = $('panel').content.firstElementChild.cloneNode(true)
  const get = selector => root.querySelector(selector)
  const area = get('textarea'), file = get('[type=file]'), column = get('.column')
  const format = get('.format'), header = get('.header'), gutter = get('.gutter')
  const letter = id.toUpperCase(), title = 'List ' + letter
  let revision = 0
  get('.letter').textContent = letter
  get('h2').textContent = title
  for (const [el, suffix] of [[area,''],[column,' key'],[header,' header'],[format,' format'],[get('.fileBtn'),' open file']])
    el.setAttribute('aria-label', title + suffix)
  $('sources').append(root)
  function input() {
    return { text:area.value, column:Number(column.value), format:format.value, header:header.checked }
  }
  function numbers() {
    const start = Math.floor(area.scrollTop / 25)
    const total = Number(gutter.dataset.total || 1)
    gutter.textContent = Array.from({length: Math.min(12, Math.max(0,total-start))}, (_,i) => start+i+1).join('\n')
    gutter.scrollTop = 0
    gutter.style.transform = 'translateY(-' + area.scrollTop % 25 + 'px)'
  }
  function refresh(resetCol = false) {
    revision++
    invalidate()
    const value = area.value
    gutter.dataset.total = 1 + (value.match(/\n/g)?.length ?? 0)
    numbers()
    let width = 1, names = []
    if (format.value !== 'lines') {
      try {
        const parsed = source({ ...input(), column:0 })
        width = parsed.width
        names = parsed.names
      } catch (error) { message(title + ' · ' + error.message) }
    }
    const previous = resetCol ? 0 : Number(column.value)
    column.replaceChildren()
    for (let i = 0; i < width; i++) {
      const label = String(i+1) + (names[i] ? ' · ' + names[i].slice(0,50) : '')
      column.add(new Option(label,String(i)))
    }
    column.value = String(previous < width ? previous : 0)
    column.closest('label').hidden = width === 1
  }
  function fill(text, type = 'lines', hasHeader = false, key = 0, filename = '') {
    area.value = text
    area.scrollTop = area.scrollLeft = 0
    format.value = type
    header.checked = hasHeader
    get('.filename').textContent = filename
    refresh(true)
    if (key < column.length) column.value = String(key)
  }
  async function load(file) {
    if (!file) return
    const type = file.name.split('.').pop().toLowerCase()
    const stamp = ++revision
    try {
      if (!Object.hasOwn(formats,type)) throw Error('Open a .txt, .csv or .tsv file.')
      if (file.size > LIMIT) throw Error('Use a file up to 4 MiB.')
      const text = decode(await file.arrayBuffer())
      if (stamp !== revision) return
      if (!text || text.includes('\0')) throw Error('Choose a nonempty UTF-8 text file.')
      if (area.value && !confirm('Replace the contents of ' + title + '?')) return
      fill(text,formats[type],false,0,file.name)
    } catch (error) { if (stamp === revision) message(title + ' · ' + error.message) }
  }
  area.onpaste = event => {
    const text = event.clipboardData?.getData('text/plain')
    if (!text || text.length < 4096) return
    event.preventDefault()
    const next = area.value.slice(0,area.selectionStart) + text + area.value.slice(area.selectionEnd)
    if (next.length > LIMIT || new TextEncoder().encode(next).length > LIMIT)
      return message(title + ' · Paste at most 4 MiB.')
    // Avoid the per-line insertion cost of the browser editing pipeline.
    area.setRangeText(text,area.selectionStart,area.selectionEnd,'end')
    area.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste'}))
  }
  area.oninput = event => {
    get('.filename').textContent = ''
    if (event.inputType === 'insertFromPaste' && format.value === 'lines' && area.value.includes('\t'))
      format.value = 'tsv'
    refresh()
  }
  area.onscroll = numbers
  format.onchange = () => refresh(true)
  header.onchange = () => refresh()
  column.onchange = () => invalidate()
  get('.fileBtn').onclick = () => file.click()
  file.onchange = () => { load(file.files[0]); file.value = '' }
  root.ondragover = event => { event.preventDefault(); root.classList.add('drag') }
  root.ondragleave = () => root.classList.remove('drag')
  root.ondrop = event => {
    event.preventDefault()
    root.classList.remove('drag')
    if (event.dataTransfer.files.length !== 1) return message('Drop one file into each list.')
    load(event.dataTransfer.files[0])
  }
  fill('')
  return { input, fill, area }
}
const panels = { a:panel('a'), b:panel('b') }
document.ondragover = document.ondrop = event => event.preventDefault()

function run(changedRule) {
  if (busy) return
  const inputs = {a:panels.a.input(), b:panels.b.input()}
  if (!inputs.a.text && !inputs.b.text) {
    panels.a.area.focus()
    return message('Paste a list or choose Try example to get started.')
  }
  worker?.terminate()
  message()
  loading(true)
  function failure(reason) {
    invalidate()
    message(reason)
  }
  try { worker = new Worker(workerUrl) }
  catch { return failure('Workers are unavailable. Open the downloaded HTML in a current browser.') }
  worker.onerror = () => failure('Processing stopped. Try smaller lists or reopen this file.')
  worker.onmessage = ({ data }) => {
    loading(false)
    if (data.error) {
      if (data.exportFailed) { message(data.error); $('error').scrollIntoView({block:'center'}) }
      else failure(data.error)
      return
    }
    if (data.file) {
      const url = URL.createObjectURL(data.file)
      const link = element('a')
      link.download = 'Rowglint.' + (data.file.type === 'application/json' ? 'json' : 'xlsx')
      link.href = url
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      $('status').textContent = 'Download requested.'
      return
    }
    report = data.report
    page = 0
    render()
    if (changedRule) $(changedRule).focus({preventScroll:true})
    else $('results').focus()
  }
  worker.postMessage({inputs,rules})
}

function toggle(text, selected, handler) {
  const button = element('button',text)
  button.setAttribute('aria-pressed', String(selected))
  button.onclick = handler
  return button
}
function render() {
  $('results').hidden = false
  const {stats:s,gains,a,b} = report
  $('summary').replaceChildren()
  for (const key of ['exact','adjusted','a','b','empty']) {
    if (key === 'empty' && !s.empty) continue
    const box = element('div', names[key], 'metric ' + key)
    box.append(element('strong', s[key].toLocaleString()))
    $('summary').append(box)
  }
  $('status').textContent = [a.total + ' in A', b.total + ' in B', ...Array.from($('summary').children, el=>el.innerText)].join(', ')
  $('gain').textContent = gains.all < 0 ? 'All options together would lose ' + -gains.all + ' pairs' :
    gains.all ? 'All options together could add ' + gains.all + ' more pair' + (gains.all===1?'':'s') :
    'No additional pairs from the remaining options'
  $('rules').replaceChildren()
  for (const rule of RULES) {
    const active = rules.includes(rule)
    const button = toggle(options[rule],active, () => {
      if (busy) return
      rules = active ? rules.filter(r=>r!==rule) : [...rules,rule]
      run(rule)
    })
    button.id = rule
    button.append(element('b',active ? '✓' : (gains[rule] < 0 ? '' : '+') + (gains[rule] || 0)))
    $('rules').append(button)
  }
  const notes = []
  if (s.repeats) notes.push('Repeated keys affect ' + s.repeats + ' result rows. Exact pairs go first, then source order. Check View for context.')
  if (s.empty) notes.push('Blank keys stay unpaired.')
  if (a.uneven || b.uneven) notes.push('Uneven records: ' + a.uneven + ' in A, ' + b.uneven + ' in B. Check separators.')
  if (!a.total || !b.total) notes.push('List ' + (!a.total?'A':'B') + ' has no data rows.')
  $('warning').textContent = notes.join(' ')
  filters()
}
function repeated(item) { return item.countA > 1 || item.countB > 1 }
function leftover(item) { return item.status === 'a' || item.status === 'b' }
function filters() {
  $('filters').replaceChildren()
  for (const [key,title] of Object.entries({all:'All',a:'Only A',b:'Only B',adjusted:'Adjusted',repeat:'Repeats',empty:'Blank'})) {
    const button = toggle(title, key === filter, () => {
      filter = key
      filters()
      $(key+'Filter').focus({preventScroll:true})
    })
    button.id = key+'Filter'
    $('filters').append(button)
  }
  search()
}
function search() {
  const q = $('search').value.toLowerCase()
  visible = report.items.filter(item => (filter === 'all' || item.status === filter || (filter === 'repeat' && repeated(item)))
    && (!q || [item.a,item.b].some(x => x?.key.toLowerCase().includes(q))))
  page = 0
  draw()
}
function draw() {
  const start = page * pageSize
  $('body').replaceChildren()
  for (const item of visible.slice(start,start+pageSize)) {
    const tr = element('tr')
    const outcome = tr.insertCell()
    outcome.append(element('span',names[item.status],'badge '+item.status))
    if (repeated(item)) outcome.append(element('small','A ×'+item.countA+' · B ×'+item.countB))
    for (const record of [item.a,item.b]) {
      const cell = tr.insertCell()
      if (!record) { cell.textContent = '—'; continue }
      const display = record.key.slice(0,256).replace(/[\u200B\u2060\uFEFF]/gu,'⟦·⟧')
        .replace(/\t/g,'⇥').replace(/\n/g,'↵').replace(/^\s+|\s+$/gu, s=>'␣'.repeat(s.length))
      const key = element('span',display || '(empty)','clip')
      key.dir = 'auto'
      cell.append(key,element('small','Record ' + record.row))
    }
    const button = element('button','View')
    button.onclick = () => trace(item)
    tr.insertCell().append(button)
    $('body').append(tr)
  }
  if (!visible.length) {
    const td = $('body').insertRow().insertCell()
    td.colSpan = 4
    td.textContent = 'No rows in this view. Check the search or select All.'
  }
  $('range').textContent = visible.length ? (start+1) + '–' + Math.min(start+pageSize,visible.length) + ' of ' + visible.length : '0 results'
  $('prev').disabled = page === 0
  $('next').disabled = start + pageSize >= visible.length
  $('copyKeys').disabled = !visible.some(leftover)
}
function modal(title, content) {
  $('dialogTitle').textContent = title
  $('details').replaceChildren(content)
  $('modal').showModal()
  $('modal').scrollTop = 0
}
function trace(item) {
  const content = document.createDocumentFragment()
  if (item.status === 'adjusted')
    content.append(element('p','Matched after applying ' + rules.map(r=>options[r]).join(', ') + '.'))
  if (repeated(item)) content.append(element('p','This key occurs ' + item.countA + ' times in A and ' + item.countB + ' times in B. Only the selected key was compared.'))
  for (const id of ['a','b']) {
    const record = item[id]
    if (!record) continue
    const {key,cells,row} = record
    const codes = []
    for (const c of key) {
      if (codes.length === 100) { codes.push('…'); break }
      codes.push('U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0'))
    }
    content.append(element('h3','List ' + id.toUpperCase() + ' · Record ' + row),
      element('pre',cells.map((v,i) => (report[id].names[i] || 'Column ' + (i+1)) + ' = ' + JSON.stringify(v)).join('\n')),
      element('small','Original key · First 100 code points'),element('pre',codes.join(' ') || '(empty)'))
    if (normalize(key,rules) !== key) content.append(element('pre','After rules: '+JSON.stringify(normalize(key,rules))))
  }
  modal(names[item.status],content)
}
$('compare').onclick = () => run()
$('sample').onclick = () => {
  if (hasData() && !confirm('Replace both lists with the example?')) return
  panels.a.fill(sample[0],'csv',true,0,'expected.csv')
  panels.b.fill(sample[1],'csv',true,1,'received.csv')
  run()
}
function hasData() { return panels.a.area.value || panels.b.area.value }
$('resetBtn').onclick = () => {
  if (hasData() && !confirm('Clear both lists and the current comparison?')) return
  panels.a.fill('')
  panels.b.fill('')
  panels.a.area.focus()
}
$('helpBtn').onclick = () => modal('How it works',$('instructions').content.cloneNode(true))
$('close').onclick = () => $('modal').close()
$('prev').onclick = () => { page--; draw() }
$('next').onclick = () => { page++; draw() }
$('search').oninput = search
for (const format of ['xlsx','json']) $(format).onclick = () => {
  message()
  loading(true,'Preparing download…')
  worker.postMessage({format})
}
$('copyKeys').onclick = async () => {
  const keys = visible.filter(leftover).map(item=>(item.a ?? item.b).key)
  if (keys.some(k => /[\r\n\t]|^[\s\u200B\u2060]*[=+@\-＝＋＠－]/u.test(k)))
    return modal('Use Save XLSX',element('p','A key contains a tab, line break or possible formula. Use XLSX to keep keys in separate text cells.'))
  try {
    await navigator.clipboard.writeText(keys.join('\n'))
    $('copyKeys').textContent = 'Copied ' + keys.length + ' keys'
    setTimeout(() => { $('copyKeys').textContent = 'Copy leftovers' },1800)
  } catch { modal('Clipboard unavailable',element('p','Your browser blocked clipboard access. Save the result as XLSX or JSON.')) }
}
document.onkeydown = event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !$('modal').open) {
    event.preventDefault()
    run()
  }
}
if (location.hash === '#example' && !hasData()) $('sample').click()
