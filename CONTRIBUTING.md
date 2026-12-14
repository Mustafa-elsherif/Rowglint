# Contributing

Start with the [roadmap](ROADMAP.md). For a new feature, describe the repeated task and provide tiny invented inputs and expected outputs. Discuss matching semantics, privacy or new dependencies first. Use the security policy for vulnerabilities.

1. Fork, create a branch and use Node.js 24+ with Chrome. Run `npm ci --ignore-scripts`.
2. Run `npm run build` and open `dist/Rowglint.html`. No server is needed.
3. Change source files. Include a failing example as a test, then implement the fix. Keep exact priority, one-use records, opt-in cleanup and offline operation.
4. Run `npm test`, `npm run e2e`, `npm audit`, `node scripts/contrast.js` and `node scripts/site.js`. Include the updated Pages copy when the build changes. Stage intended files, run `node scripts/scan.js` and review the diff.
5. Describe the change and limitations. Use synthetic data in screenshots. Test keyboard controls and narrow screens for UI changes. Contributions are under the MIT license.

## Releases

Maintain version and lockfile together. Update CHANGELOG.md, RELEASE.md and measurements. Build twice and check the digest. Refresh the Pages copy and run checks from a clean checkout. After main passes, push an annotated vX.Y.Z tag matching package.json. The tagged release workflow retests, checks Pages parity and publishes the HTML and checksum. Download them anonymously, verify SHA-256 and rerun the browser suite with APP_PATH pointing at that file. Keep previous tags and assets intact. Use a new patch version for fixes.
