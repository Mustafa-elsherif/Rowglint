# Engineering notes

## Data flow

- `src/core.js` parses literal lines or quoted records with explicit limits. It stores original fields alongside the comparison key. A missing selected field becomes an empty key. Whitespace and the supported invisible characters alone cannot form a key.
- `src/app.js` owns selection, validation, search, keyboard controls and dialogs. Changes discard previous results. File reads carry a revision so late reads cannot overwrite a later edit. The panel parses delimited text locally for column selection. Large pastes use range replacement to avoid inserting thousands of lines individually.
- `src/worker.js` runs core comparison and file generation in a dedicated worker and holds the last comparison for export. Editing terminates that worker. Reports use schema 1 with input descriptors a and b, statistics, gains, rules and items. Each item holds one or both original records and its outcome. Repeat counts refer to normalized keys.
- `src/workbook.js` emits five OOXML parts in a fixed-path ZIP with CRC32 and inline strings. No formulas, macros, external references or styles. XLSX is a review sheet for keys and record numbers. JSON is the complete report.
- `scripts/build.js` inlines known modules into a single classic script and blob worker, hashes the script for CSP and emits SHA-256. Keep imports on single lines and exports at the start of declarations. Build inputs are project files only. `docs/index.html` is a byte-for-byte copy for Pages.

## Invariants

Each usable B record joins exactly one queue for its literal key. Consume the earliest unused B per A. Apply the same pass to leftovers after optional hidden-character removal, trim, lowercase and NFC in that order. Every source record occurs exactly once in the output. Blank keys bypass both passes. Repeats may have multiple valid pairings. Inspect context before relying on row identity.

Forecasts rerun the second pass from the exact leftovers to capture rule interactions. For a fixed rule count, expected work is linear in text and records using hash maps. Queues advance by index, including on repeated keys. Space is linear, with extra copies for worker transfer and export. Workbooks can be much larger than input text.

## Reproduce

Use Node.js 24 or newer, Chrome and the locked development dependency. Run `npm ci --ignore-scripts`, `npm run build`, `npm test`, `npm run e2e`, `node scripts/contrast.js` and `npm run bench`. An installed Edge can be selected with BROWSER=msedge. Run `node scripts/capture.js` for visual fixtures. Fonts may differ between machines.

### Reference run on 14 December 2026

Windows 10.0.26300, AMD Ryzen 7 7435HS, Node v26.13.1, headless Chrome 158.0.8127.108, local HTML, offline browser context.

| Measurement | Observed |
| --- | ---: |
| HTML disk size | 49,306 bytes |
| Navigation to load event end | 91.9 ms |
| Compare click to results frame, 10k per side | 144.8 ms |
| Core, 1k per side | 2.44 ms |
| Core, 10k per side | 20.8 ms |
| Core, 50k per side | 123.7 ms |
| Node benchmark process peak RSS before browser launch | 344.2 MiB |

The deterministic fixture reverses B, replacing 10% of IDs and lowercasing another 10%. Core timings include parsing, exact matching, repeat counts and forecasts. One warm-up followed by nine runs per size, median reported. Peak RSS includes the Node runtime, Playwright library, all three repeated workloads and garbage collection effects. Browser memory is separate. Seven fresh pages in one browser process yield median local navigation and click latency. Input is loaded with synthetic paste events before timing the click. The test waits for the results and one additional animation frame. Browser launch, typing, file reads, clipboard and export time are excluded. Results depend on hardware, browser and concurrent work.

## Maintenance

The portable file and CLI use only built-ins. Playwright Core is a development tool under Apache-2.0 and is never bundled. Release HTML embeds the MIT notice. Project artwork and sample data are original. Browser UI uses installed fonts.
