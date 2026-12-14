# Security

Use the newest stable release. For a vulnerability, use [private reporting](https://github.com/Mustafa-elsherif/Rowglint/security/advisories/new). If unavailable, open a public issue requesting a private channel with no technical details. Include version, browser and a minimal synthetic example privately. Never send personal records or credentials. Maintainers should reproduce privately, prepare a regression test, coordinate a fix and publish guidance.

## Trust boundaries

| Risk | Controls and residual exposure |
| --- | --- |
| Untrusted file or clipboard content | Text-only DOM insertion, strict UTF-8 file decoding, quoted-field validation, format and size bounds. Review visually similar Unicode with View. The visible preview may abbreviate long keys. |
| Spreadsheet formulas | XLSX uses inline text for every cell. Copy blocks common formula prefixes and tabs/newlines. Clipboard handling varies across consumers, so use XLSX instead of pasting into spreadsheets. [CSV injection background](https://community.owasp.org/attacks/CSV_Injection) |
| Accidental disclosure | No app telemetry, storage, remote libraries or clipboard reads in the background. Clipboard writes require a click. Opening the website requests the document from GitHub. Browser extensions, operating system clipboard history, screen sharing and saved reports are outside app control. JSON includes all columns. |
| Data loss or false matches | No writes to original files. Confirmation before replacing lists via Clear, example or file import. No autosave. Keep originals. Repeats are paired by order after literal priority. Normalization can conflate different identifiers. |
| Resource exhaustion | File, row, cell and column caps, paged result rendering, worker for comparison and export. Very large inputs, long keys and exports can still stress browser memory. Prefer smaller partitions grouped by key. CLI assumes stable local files. |
| Supply chain | Inspect the release and compare checksums, or rebuild the tag. Hashes from the same source detect corruption but cannot prove publisher identity. CSP restricts executable code by hash, allows a blob worker and denies network connections. Keep the browser updated. A compromised host could serve different code. Use the verified offline copy for sensitive work. |

## Change review

Check transitive dependencies with npm audit, scan tracked files and distribution with node scripts/scan.js, and test synthetic hostile-looking values, Unicode and large repeats. The pattern scanner cannot certify absence of secrets. Review generated files and Git changes manually. Workflows pin actions, disable persisted checkout credentials and only grant contents write in the tagged release job.
