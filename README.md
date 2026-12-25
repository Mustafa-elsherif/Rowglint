<img src="assets/mark.svg" width="60" alt="">

# Rowglint

**Compare two lists and account for every copy.** Paste spreadsheet columns or open two exports. See what's missing, how many rows differ only by spacing or case, and which original records were paired.

[Open the example](https://mustafa-elsherif.github.io/Rowglint/#example) · [Download the offline app](https://github.com/Mustafa-elsherif/Rowglint/releases/latest/download/Rowglint.html) · [Release checksums](https://github.com/Mustafa-elsherif/Rowglint/releases/latest) · [Contribute](CONTRIBUTING.md)

![Rowglint example with two SKU columns in different positions and forecasts for two extra pairs](assets/workspace.png)

## A 30-second check

1. Open **Rowglint.html** in a current desktop browser. There's nothing to install. For sensitive data, verify the download first and work offline.
2. Click **Try example**. Eight items were expected and eight arrived. Only five pair exactly. Three records remain on each side.
3. **Trim edges** and **Ignore case** each predict one more pair. Enable both. The second `K-18` is still missing and `T-19` is unexpected.
4. Choose **Adjusted → View** to inspect the space after `C-04`. Save an XLSX to review the keys, or full JSON to keep all columns.

![Result with five exact and two adjusted pairs, one missing item and one unexpected item](assets/results.png)

[Inspect a record](assets/trace.png) · [Mobile layout](assets/mobile.png) · [Expected CSV](examples/expected.csv) · [Received CSV](examples/received.csv)

## Why count occurrences?

A membership check answers “Did this value appear anywhere?” If you shipped two identical units and received one, you need a different question.

Compare **K, K, X, x** against **K, x**. Each letter represents one row.

| Method | Unpaired on the left | What happened |
| --- | --- | --- |
| Exact membership lookup | X | Both copies of K saw the same match |
| First available match, ignoring case | K, x | X consumed the only lowercase x |
| Rowglint with Ignore case | K, X | One K used, original lowercase pair preserved |

Run `node scripts/contrast.js` to reproduce the three algorithms. These are specific matching policies. Use a unique-key table diff when you need changed fields, or a set comparison when repeated values don't matter.

## Your own files

- **Pasted columns** work one value per line. Tabular pastes with tabs switch to Tabs. Choose CSV or Semicolon manually for delimited text. Drop a UTF-8 TXT, CSV or TSV file on either panel. For Excel workbooks, copy the cells or export a CSV first.
- **Select Header and Key separately on each side.** Match employee IDs against a roster, ticket IDs against a backlog or SKUs against a delivery. The other columns remain available in View. Press Ctrl/⌘ + Enter to compare. An edit clears the results and resets rules.
- **Check assumptions.** Text is exact by default. `001` and `1` differ. Exact pairs always come first, then adjusted pairs in input order. Blank keys stay separate. Counts include repeated occurrences under the enabled rules. A key match alone cannot establish that every other field or person is the same.
- **Read the forecasts.** Each number shows the net change in pairs if you add that rule now. Gains can overlap. Trim uses JavaScript whitespace conventions. Ignore case uses Unicode lowercase without locale tailoring. Strip hidden removes U+200B, U+2060 and U+FEFF. Unicode NFC combines canonically equivalent sequences. Check before merging IDs.
- **Trace and export.** Search the original keys, filter by outcome, or inspect repeated keys. Editor numbers count lines, results count records including headers. Outer whitespace displays as ␣, selected invisible characters as ⟦·⟧. View shows source fields and the first 100 key code points. XLSX and JSON include all results regardless of filters. Copy leftovers combines unpaired A then B keys in the current filter across pages. Choose Only A or Only B first to keep them separate.

## Privacy and limits

The downloaded app runs locally with no external scripts, network requests, account, cookies or saved session. Opening the hosted copy contacts GitHub Pages to fetch the app. The comparison stays in the browser. Treat clipboard contents, JSON (all columns), spreadsheets and browser restoration as sensitive. [Security model](SECURITY.md)

Each side supports up to 50,000 data rows, 4 MiB of UTF-8 text, 256 columns and 250,000 cells. Use a desktop for large inputs. Mobile screenshots show browser emulation. No fuzzy matching, cross-column joins, numeric tolerance, workbook import or sync. One comparison key per list. A leading BOM and CRLF/CR line endings are normalized. Delimited fields use doubled quotes for embedded quotes.

## Install, check and update

Download [Rowglint.html and SHA256SUMS](https://github.com/Mustafa-elsherif/Rowglint/releases/latest) together. Compare the HTML digest with the release checksum.

| Platform | Command in the download folder |
| --- | --- |
| Windows PowerShell | `Get-FileHash .\Rowglint.html -Algorithm SHA256` |
| Linux | `sha256sum -c SHA256SUMS` |
| macOS | `shasum -a 256 -c SHA256SUMS` |

Keep the previous copy while you open the new download in a fresh tab. Save your current report before closing. There is no stored data to migrate. Roll back by opening the earlier file. Use a current browser with JavaScript and Web Workers. See [checks](https://github.com/Mustafa-elsherif/Rowglint/actions/workflows/check.yml) for current platform results.

## Command line

With a source checkout and Node.js 22.14+ you can use the same matcher without installing dependencies.

```sh
node scripts/compare.js examples/expected.csv examples/received.csv --header --b=2 --rules=trim,case
```

Outputs JSON to stdout. The sample returns **1** because leftovers exist. **0** means balanced, **2** means invalid arguments or input. File extensions choose CSV, TSV or lines. `--a=1` and `--b=1` are one-based. `--header` applies to both. Optional rules are `trim,case,invisible,unicode`. CLI skips forecasts. Avoid logging real data on shared runners.

## How it works

![How it works. Two lists: Text, CSV or TSV, read by a strict parser. Exact pass: Rows that match to the letter pair first. Loose pass: Then those that differ only by case or space. Queues: A row that is used cannot be used again. Report: Missing, extra and altered, with line numbers.](docs/diagrams/how-it-works.webp)

A strict parser and two passes over indexed queues pair records without sorting or reusing a row. The browser runs comparisons and exports in a dedicated worker. The UI displays 40 results at a time. A deterministic build embeds the code, style, license, icon and example in one file. [Architecture, methodology and benchmarks](ENGINEERING.md)

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Entire rows appear as keys | Set the separator, then choose a column on each side |
| Unexpected matches or repeats | Check Header and the selected keys. Disable rules and inspect source records |
| Quote error | Escape an embedded quote as two quotes, or choose Lines for literal text |
| Empty or uneven records | Check for missing columns and blank lines before accepting the report |
| Worker blocked or blank app | Open the original HTML directly in a current browser outside any preview pane |
| Clipboard or workbook rejected | Use JSON for long keys and controls. Use XLSX for spreadsheet data |

[Contribution guide](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE) · Mustafa ElSherif
