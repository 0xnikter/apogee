// Exercise the real page, recorder, audio/video encoding and download. Only the
// Epic frontend and pilot socket are replaced. No Unreal process or share target.
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { makeBridge } from '../bridge.mjs'

const mock = `
export class Config {}
export const Logger = { InitLogging() {} }, LogLevel = {}
export class PixelStreaming extends EventTarget {
  constructor() {
    super()
    this.el = document.createElement('video')
    document.querySelector('#view').append(this.el)
    this.el.muted = true
    this.el.playsInline = true
  }
  async connect() {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 180
    const ctx = canvas.getContext('2d')
    this.timer = setInterval(() => {
      ctx.fillStyle = '#122742'
      ctx.fillRect(0,0,320,180)
      ctx.fillStyle = '#8ff4ed'
      ctx.fillRect(performance.now() / 10 % 320, 86, 20, 8)
    }, 70)
    this.el.srcObject = canvas.captureStream(12)
    this.audio = new AudioContext()
    const out = this.audio.createMediaStreamDestination()
    const osc = this.audio.createOscillator()
    osc.connect(out)
    osc.start()
    await this.audio.resume()
    this._webRtcController = {peerConnectionController: { audioTrack: out.stream.getAudioTracks()[0] }}
    await this.el.play()
    this.dispatchEvent(new Event('dataChannelOpen'))
  }
  disconnect() {
    clearInterval(this.timer)
    this.el.srcObject.getTracks().forEach((t) => t.stop())
    this.audio.close()
  }
}
`
const script = await build({
  entryPoints: ['stream.js'],
  bundle: true,
  write: false,
  plugins: [{
    name: 'synthetic-stream',
    setup(plugin) {
      plugin.onResolve({ filter: /^@epicgames-ps/ }, () => ({ path: 'mock', namespace: 'stub' }))
      plugin.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: mock }))
    },
  }],
})
async function port() {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const number = socket.address().port
  socket.close()
  await once(socket, 'close')
  return number
}
const http = await port()
const bridge = await makeBridge({ port: http, first: await port() })
const tmp = await mkdtemp(resolve('.test-media-'))
process.env.TMPDIR = tmp
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, downloadsPath: tmp })
  const page = await browser.newPage({ viewport: {width: 1000, height: 720} })
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    window.WebSocket = class {
      static OPEN = 1
      readyState = 1
      constructor() {
        setTimeout(() => this.onmessage({data: JSON.stringify({type:'assigned',index:1})}), 20)
      }
      send(msg) { if (msg === 'leave') window.left = true }
      close() {}
    }
    Object.defineProperty(navigator, 'canShare', { value: ({files}) => !!files[0].size })
    Object.defineProperty(navigator, 'share', { value: async ({files}) => { window.shared = files[0].size } })
  })
  await page.route('**/stream.js', (route) => route.fulfill({
    contentType: 'text/javascript', body: script.outputFiles[0].text,
  }))
  const url = 'http://127.0.0.1:' + http + '/'
  await page.goto(url)
  assert(await page.locator('#record').isHidden())
  await page.click('#pilot')
  await page.click('#record')
  await page.waitForTimeout(1800)
  await page.click('#record')
  await page.waitForSelector('#highlight[open]')
  const info = await page.textContent('#clipInfo')
  console.log('Recorded', info)
  assert.match(info, /Game audio/)
  const player = page.locator('#clipPlayer video')
  await player.evaluate((el) => el.play())
  await page.waitForFunction(() => document.querySelector('#clipPlayer video').currentTime > .15)
  const result = await player.evaluate((el) => [el.videoWidth, el.videoHeight, el.webkitAudioDecodedByteCount])
  console.log('Decoded video dimensions and audio bytes', result)
  assert.equal(result[0],320)
  assert.equal(result[1],180)
  assert(result[2] > 0)
  const intent = new URL(await page.getAttribute('#draft','href'))
  assert.equal(intent.hostname, 'x.com')
  assert.equal(intent.searchParams.get('url'), 'https://apogee-sim.vercel.app/?live=1')
  assert(!intent.href.includes('127.0.0.1'))
  assert.equal(await page.evaluate(() => window.shared), undefined)
  const downloading = page.waitForEvent('download')
  await page.click('#download')
  const download = await downloading
  assert.match(download.suggestedFilename(), /^Apogee-.+\.(mp4|webm)$/)
  const {size} = await stat(await download.path())
  assert(size > 1000)
  await page.click('#shareClip')
  assert.equal(await page.evaluate(() => window.shared), size)
  await page.click('#discard')
  await page.setViewportSize({width: 375, height: 720})
  await page.click('#record')
  await page.waitForTimeout(1400)
  await page.click('#leave')
  await page.waitForSelector('#highlight[open]')
  assert.equal(await page.evaluate(() => window.left), true)
  assert.equal(await page.textContent('#clipState'), 'Flight ended')
  assert(await page.locator('#highlight').evaluate((el) => el.scrollWidth <= el.clientWidth))
  bridge.close()
  await player.evaluate((el) => el.play())
  await page.waitForFunction(() => document.querySelector('#clipPlayer video').currentTime > .1)
  await page.click('#closeClip')
  await page.click('#replay')
  await page.waitForSelector('#highlight[open]')
  assert.deepEqual(errors, [])
  console.log('PASS Download, simulated file share, mobile Leave and playback after local shutdown.')
} finally {
  await browser?.close()
  bridge.close()
  await rm(tmp, {recursive:true,force:true})
}
