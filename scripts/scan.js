// Narrow preflight checks. Print file names only, never matching lines.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const files = execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
files.push('dist/Rowglint.html')
const signs = [
  /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[\w]{32,}|github_pat_[\w]{40,}|AKIA[A-Z0-9]{16}|sk-[\w-]{28,})/,
  /https?:\/\/[^\s/@]+:[^\s/@]+@/,
  /\b(?:password|api[_-]?key|secret|access_token)\s*[:=]\s*['"][^'"]{8,}/i
]
for (const file of files) {
  if (/\.png$/i.test(file)) continue
  const text = readFileSync(file,'utf8')
  if (/(^|\/)(?:\.env|private\/|.*\.(?:pem|key|pfx)$)/i.test(file) || signs.some(re=>re.test(text))) {
    console.error('Review possible credential in',file)
    process.exitCode = 1
  }
}
if (!process.exitCode) console.log('No known secret patterns in',files.length,'files')
