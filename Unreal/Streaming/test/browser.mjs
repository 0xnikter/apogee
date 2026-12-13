import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:' + (process.env.PORT || 8787)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
await mkdir('.runtime', { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => console.log(m.type(), m.text().slice(0, 200)))
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(url)
  await page.screenshot({ path: '.runtime/lobby.jpg' })
  await page.locator('#pilot').click()
  await page.waitForSelector('#view[data-active="pilot"]', { timeout: 40000 })
  const info = await page
    .locator('video')
    .evaluate((v) => [v.videoWidth, v.videoHeight, v.getVideoPlaybackQuality().totalVideoFrames])
  console.log('Incoming raster', info)
  assert(info[0] > 600)
  await page.waitForTimeout(2900)
  await page.screenshot({ path: '.runtime/before.jpg' })
  await page.keyboard.press('Enter', { delay: 160 })
  await page.waitForTimeout(1200)
  await page.keyboard.down('w')
  await page.waitForTimeout(1400)
  await page.keyboard.up('w')
  await page.screenshot({ path: '.runtime/after.jpg' })
  await page.keyboard.press('c', { delay: 160 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: '.runtime/cockpit.jpg' })
  const frames = await page
    .locator('video')
    .evaluate((v) => v.getVideoPlaybackQuality().totalVideoFrames)
  assert(frames > info[2] + 3)
  console.log('Total frames', frames)
} finally {
  await browser.close()
}
