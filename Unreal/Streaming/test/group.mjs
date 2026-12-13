// Run while a bridge has all requested clients online and its lobby empty.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:' + (process.env.PORT || 8787)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
  ],
})
const stats = async () => (await fetch(url + '/status')).json()
const getVideo = (p) =>
  p.locator('video').evaluate((v) => ({
    width: v.videoWidth,
    height: v.videoHeight,
    frames: v.getVideoPlaybackQuality().totalVideoFrames,
  }))
const pages = []
const errors = []
await mkdir('.runtime', { recursive: true })
try {
  const { clients, ready, pilots } = await stats()
  assert.equal(clients, ready)
  assert.equal(pilots, 0)
  async function join(role, index) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200))
    })
    p.on('pageerror', (e) => errors.push(e.message))
    const wires = []
    p.on('websocket', (ws) => wires.push(new URL(ws.url()).pathname))
    await p.goto(url)
    await p.locator('#' + role).click()
    if (index) {
      await p.waitForSelector('#view[data-active="' + role + '"]', { timeout: 35000 })
      if (role === 'watch') assert.deepEqual(wires, ['/watch'])
      console.log(index, role, await getVideo(p), 'connections', wires)
    }
    return p
  }
  for (let i = 1; i <= clients; i++) pages.push(await join('pilot', i))
  const viewer = await join('watch', clients + 1)
  await viewer.keyboard.press('c', { delay: 120 })
  const waiting = await join('pilot', 0)
  await waiting.waitForFunction(() =>
    document.querySelector('#status').textContent.includes('Queue position 1'),
  )
  const status = await stats()
  assert.deepEqual(status, { clients, ready, pilots: clients, watchers: 1, waiting: 1 })
  console.log('Concurrent sessions', status)
  const before = await Promise.all([...pages, viewer].map(getVideo))
  await pages[0].keyboard.down('w')
  await pages[0].waitForTimeout(1400)
  await pages[0].keyboard.up('w')
  await pages[0].waitForTimeout(800)
  const after = await Promise.all([...pages, viewer].map(getVideo))
  for (let i = 0; i < after.length; i++) {
    console.log('Player', i + 1, 'received', after[i].frames - before[i].frames, 'frames')
    assert(after[i].frames > before[i].frames)
  }
  await pages[0].screenshot({ path: '.runtime/pilot-a.jpg' })
  if (clients > 1) await pages[1].screenshot({ path: '.runtime/pilot-b.jpg' })
  await viewer.screenshot({ path: '.runtime/viewer.jpg' })
  await pages[0].close()
  await waiting.waitForSelector('#view[data-active="pilot"]', { timeout: 35000 })
  await viewer.waitForFunction(() => document.querySelector('#title').textContent === 'Flight ended')
  console.log('New pilot took the vacant seat', await getVideo(waiting))
  assert.equal((await stats()).watchers, 0)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.log(errors)
  await browser.close()
}
