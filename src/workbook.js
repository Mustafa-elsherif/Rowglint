// Small, deterministic ZIP writer for five fixed OOXML parts. No user paths.
const encoder = new TextEncoder()
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0)
  return n
})
function crc32(bytes) {
  let crc = -1
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]
  return ~crc
}
function words(...values) {
  const buffer = new DataView(new ArrayBuffer(2 * values.length))
  values.forEach((value, i) => buffer.setUint16(i * 2, value, true))
  return buffer.buffer
}
const uint = n => [n, n >>> 16]
function zip(parts) {
  let offset = 0
  const data = [], index = []
  for (const [path, xml] of Object.entries(parts)) {
    const name = encoder.encode(path), bytes = encoder.encode(xml)
    const fields = [20, 0, 0, 0, 33, ...uint(crc32(bytes)), ...uint(bytes.length),
      ...uint(bytes.length), name.length, 0]
    data.push(words(0x4b50, 0x0403, ...fields), name, bytes)
    index.push(words(0x4b50, 0x0201, 20, ...fields, 0, 0, 0, 0, 0, ...uint(offset)), name)
    offset += 30 + name.length + bytes.length
  }
  const size = index.reduce((sum, part) => sum + part.byteLength, 0)
  const count = index.length / 2
  return new Blob([...data, ...index, words(0x4b50, 0x0605, 0, 0, count, count, ...uint(size), ...uint(offset), 0)],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

function xmlCell(input) {
  const value = String(input ?? '')
  if (value.length > 32767 || /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/u.test(value))
    throw Error('A key exceeds spreadsheet limits or contains controls. Use JSON instead.')
  const escaped = value.replace(/_x(?=[\da-f]{4}_)/gi, '_x005F_x')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return '<c t="inlineStr"><is><t xml:space="preserve">' + escaped + '</t></is></c>'
}

export function workbook(report) {
  const ns = 'http://schemas.openxmlformats.org/'
  const main = ns + 'spreadsheetml/2006/main'
  const rel = ns + 'officeDocument/2006/relationships'
  const edge = (type, path) => '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Target="' +
    path + '" Type="' + rel + '/' + type + '"/></Relationships>'
  const prefix = 'application/vnd.openxmlformats-officedocument.'
  const row = cells => '<row>' + cells.map(xmlCell).join('') + '</row>'
  const title = row(['Status','A record','A key','B record','B key','A count','B count','Enabled rules'])
  const rules = report.rules.join(', ') || 'exact only'
  const rows = report.items.map(({status,a,b,countA,countB}) =>
    row([status === 'a' || status === 'b' ? 'Only ' + status.toUpperCase() : status,
      a?.row, a?.key, b?.row, b?.key, countA, countB, rules]))
  return zip({
    '[Content_Types].xml': '<Types xmlns="' + ns + 'package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + prefix + 'spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + prefix + 'spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': edge('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml': '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><sheets><sheet name="Comparison" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': edge('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + main + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews>' +
      '<cols><col min="1" max="8" width="16" customWidth="1"/><col min="9" max="9" width="20" customWidth="1"/></cols>' +
      '<sheetData>' + title + rows.join('') + '</sheetData><autoFilter ref="A1:H' + (rows.length + 1) + '"/></worksheet>'
  })
}
