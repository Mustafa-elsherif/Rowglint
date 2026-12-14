import { compare } from './core.js'
import { workbook } from './workbook.js'

let report
self.onmessage = ({data}) => {
  try {
    if (data.format === 'xlsx') self.postMessage({ file: workbook(report) })
    else if (data.format === 'json') self.postMessage({ file: new Blob([JSON.stringify(report)], {type:'application/json'}) })
    else {
      report = compare(data.inputs, data.rules)
      self.postMessage({ report })
    }
  } catch (error) { self.postMessage({ error: error.message, exportFailed: Boolean(data.format) }) }
}
