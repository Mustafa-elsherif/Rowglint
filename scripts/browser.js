import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
export const url = pathToFileURL(resolve(process.env.APP_PATH || 'dist/Rowglint.html')).href
export async function launch() {
  return chromium.launch({channel: process.env.BROWSER || 'chrome', headless:true,
    args:['--disable-background-networking','--disable-component-update','--no-first-run']})
}
