// usage: node scripts/snap.mjs <slide> [clickSelector] [frames] [intervalMs] [clicks]
import { chromium } from 'playwright-chromium'
import { mkdirSync } from 'node:fs'

const [slide = '1', sel, frames = '1', interval = '250', clicks = '1'] = process.argv.slice(2)
const out = '/tmp/slidev-snaps'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('console', m => m.type() === 'error' && console.log('console error:', m.text()))
await page.goto(`http://localhost:3030/${slide}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
await page.screenshot({ path: `${out}/s${slide}-0.png` })
if (sel) {
  const target = page.locator(`.slidev-page:visible ${sel}`).first()
  for (let c = 0; c < Number(clicks); c++) await target.click({ timeout: 3000 }).catch(e => console.log('click failed', e.message))
}
for (let i = 1; i <= Number(frames); i++) {
  await page.waitForTimeout(Number(interval))
  await page.screenshot({ path: `${out}/s${slide}-${i}.png` })
}
await browser.close()
console.log(`saved to ${out}`)
