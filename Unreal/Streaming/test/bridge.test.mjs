import test from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import WebSocket from 'ws'
import { makeBridge } from '../bridge.mjs'
import { readOptions, clientArgs, findApp } from '../client.mjs'
import { quickSession } from '../quick.mjs'

async function localPort() {
  const socket = net.createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  socket.close()
  await once(socket, 'close')
  return port
}

async function until(fn) {
  for (let i = 0; i < 200; i++) {
    const result = fn()
    if (result) return result
    await sleep(20)
  }
  assert.fail('Timed out waiting for ' + fn)
}

test('loopback UE arguments and alternate layouts', async (t) => {
  const temp = await mkdtemp('.test-client-')
  t.after(() => rm(temp, { recursive: true, force: true }))
  const folder = join(temp, 'Streaming')
  await mkdir(folder)
  const fake = async (subpath, name, app = 'Apogee.app') => {
    const directory = join(temp, subpath, app, 'Contents/MacOS')
    await mkdir(directory, { recursive: true })
    const file = join(directory, name)
    await writeFile(file, '', { mode: 0o700 })
    return file
  }
  await assert.rejects(() => findApp({}, folder))
  const build = await fake('Builds/Mac', 'Apogee')
  assert.equal(await findApp({}, folder), build)
  const release = await fake('Release/Mac', 'Apogee-Mac-Shipping', 'Apogee-Mac-Shipping.app')
  assert.equal(await findApp({}, folder), release)
  const sibling = await fake('', 'Apogee-Mac-Shipping')
  assert.equal(await findApp({}, folder), sibling)
  const override = await findApp({ APOGEE_APP: join(temp, 'Builds/Mac/Apogee.app') }, folder)
  assert(override.endsWith(build))
  const opts = readOptions(['--clients', '2', '--battle'])
  assert(clientArgs(opts, 1).includes('-MULTIHOME=127.0.0.1'))
  assert(clientArgs(opts, 1).includes('-PixelStreamingInputController=Host'))
  assert(clientArgs(opts, 1).includes('-ResX=960'))
  assert(clientArgs(opts, 1)[0].endsWith('?Battle=1'))
  assert(clientArgs(opts, 1).includes('-Fly'))
  assert(clientArgs(opts, 1).includes('-ApogeeHost'))
  assert(clientArgs(opts, 1).includes('-Duel'))
  assert.equal(clientArgs(opts, 2)[0], '127.0.0.1:7798')
  assert(clientArgs(opts, 2).includes('-Fly'))
  assert(clientArgs(opts, 2).includes('-ApogeeJoinPort=7798'))
  assert(!clientArgs(opts, 2).includes('-Duel'))
  assert(!clientArgs(opts, 2).includes('-ApogeeHost'))
  assert(clientArgs(readOptions(['--join', '--game', '7777']), 1).includes('-ApogeeJoinPort=7777'))
  assert(clientArgs(opts, 2).includes('-PixelStreamingConnectionURL=ws://127.0.0.1:8899'))
  for (const bad of [
    ['--clients', '5'],
    ['--first', '8787'],
    ['--port', '0'],
    ['--height', '1100'],
  ])
    assert.throws(() => readOptions(bad))
})

test('one controller per UE instance, separate viewer feeds, FIFO and host checks', async (t) => {
  const port = await localPort(),
    first = await localPort()
  const bridge = await makeBridge({ port, first, count: 1 })
  const base = 'ws://127.0.0.1:' + port
  const origin = 'http://127.0.0.1:' + port
  const peers = []
  t.after(() => {
    for (const ws of peers) ws.terminate()
    bridge.close()
  })
  const attach = (path, options = { origin }) => {
    const ws = new WebSocket(path.startsWith('ws:') ? path : base + path, options)
    ws.messages = []
    ws.on('message', (data) => ws.messages.push(JSON.parse(data)))
    ws.take = (type) => until(() => ws.messages.find((m) => m.type === type))
    peers.push(ws)
    return ws
  }
  const rejected = async (path, options = { origin }) => {
    const socket = new WebSocket(base + path, options)
    const [error] = await once(socket, 'error')
    assert.match(error.message, /403/)
    socket.terminate()
  }
  assert.equal(bridge.slots[0].streamers.address().address, '127.0.0.1')
  assert.equal(bridge.slots[0].players.listening, false)
  assert.equal((await fetch(origin + '/.runtime/client-1.log')).status, 404)
  assert.equal((await fetch(origin + '/stream.js')).status, 200)
  const image = await readFile(new URL('../orbit.jpg', import.meta.url)).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  const backdrop = await fetch(origin + '/orbit.jpg')
  if (image) {
    assert.equal(backdrop.headers.get('content-type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await backdrop.arrayBuffer()), image)
  } else assert.equal(backdrop.status, 404)
  await rejected('/pilot', { origin: 'http://example.test' })
  await rejected('/pilot', { origin, headers: { Host: 'example.test' } })
  await rejected('/stream/9')
  const watcher = attach('/watch')
  await watcher.take('wait')
  const pilot = attach('/pilot')
  const firstWait = await pilot.take('wait')
  assert.equal(firstWait.position, 1)
  const streamer = attach('ws://127.0.0.1:' + first, { origin: 'http://127.0.0.1' })
  await streamer.take('identify')
  streamer.send(JSON.stringify({ type: 'endpointId', id: 'UE1' }))
  const seat = await pilot.take('assigned')
  const game = attach(seat.path)
  await game.take('config')
  await rejected(seat.path)
  pilot.send('live')
  const watch = await watcher.take('assigned')
  assert.equal(watch.role, 'watch')
  assert.equal(watch.path, undefined)
  const mirror = await pilot.take('mirror')
  await rejected('/stream/' + mirror.peer)
  watcher.send(JSON.stringify({ type: 'subscribe', streamerId: 'UE1' }))
  watcher.send(
    JSON.stringify({ type: 'answer', sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel' }),
  )
  await sleep(100)
  assert.equal(pilot.messages.filter((m) => m.type === 'answer').length, 0)
  assert.equal(bridge.slots[0].server.playerRegistry.count(), 1)
  for (let i = 1; i < 4; i++) await attach('/watch').take('assigned')
  const extra = attach('/watch')
  assert.equal((await extra.take('wait')).watchers, 4)
  const second = attach('/pilot')
  assert.equal((await second.take('wait')).position, 1)
  const third = attach('/pilot')
  assert.equal((await third.take('wait')).position, 2)
  assert.equal(bridge.report().waiting, 2)
  pilot.close()
  await watcher.take('end')
  await second.take('assigned')
  assert.equal(bridge.report().watchers, 0)
  assert.equal(bridge.report().waiting, 1)
  assert(!third.messages.find((m) => m.type === 'assigned'))
  second.close()
  await third.take('assigned')
  assert.equal(bridge.report().waiting, 0)
})

function fakeClock() {
  let time = 0
  const timers = new Map()
  return {
    performance: { now: () => time },
    setTimeout(callback, delay) {
      timers.set(callback, time + delay)
      return callback
    },
    clearTimeout(callback) {
      timers.delete(callback)
    },
    tick(ms) {
      time += ms
      for (const [callback, due] of timers) {
        if (time < due) continue
        timers.delete(callback)
        callback()
      }
    },
  }
}

test('only the no-argument launcher selects one offline 720p offscreen flight', () => {
  const quick = readOptions([], true)
  assert.equal(quick.quick, true)
  assert.equal(quick.count, 1)
  const args = clientArgs(quick, 1)
  for (const flag of [
    '-RenderOffscreen',
    '-Fly',
    '-ResX=1280',
    '-ResY=720',
    '-PixelStreamingWebRTCFps=30',
    '-PixelStreamingEncoderCodec=H264',
    '-PixelStreamingConnectionURL=ws://127.0.0.1:8898',
  ]) assert(args.includes(flag))
  assert(!args.some((arg) => /listen|ApogeeHost|ApogeeJoinPort|-port=/.test(arg)))
  for (const options of [readOptions([]), readOptions(['--clients', '1'], true)]) {
    assert.equal(options.quick, false)
    assert.equal(options.height, 720)
    assert(clientArgs(options, 1).includes('-ApogeeHost'))
  }
})

test('the unused launcher expires after two minutes without starting Unreal', () => {
  const clock = fakeClock()
  let stopped = 0
  const session = quickSession(() => assert.fail('Unexpected launch'), () => stopped++, clock)
  assert.equal(session.remaining(), 120)
  clock.tick(119999)
  session.update(false)
  assert.equal(stopped, 0)
  assert.equal(session.remaining(), 1)
  clock.tick(1)
  session.update(true)
  assert.equal(stopped, 1)
  const another = quickSession(() => assert.fail('Unexpected launch'), () => stopped++, clock)
  another.close()
  clock.tick(120000)
  assert.equal(stopped, 1)
})

test('quick launch ignores viewers, starts once and gives pilots 60s to return', { timeout: 10000 }, async (t) => {
  const port = await localPort()
  const origin = 'http://127.0.0.1:' + port
  const timers = fakeClock()
  let launches = 0
  let stops = 0
  const bridge = await makeBridge({
    port,
    first: await localPort(),
    quick: true,
    timers,
    onLaunch: () => launches++,
    onIdle() {
      stops++
      bridge.close()
    },
  })
  const peers = []
  t.after(() => {
    for (const peer of peers) peer.terminate()
    bridge.close()
  })
  async function connect(path) {
    const ws = new WebSocket('ws://127.0.0.1:' + port + path, { origin })
    peers.push(ws)
    await once(ws, 'message')
    return ws
  }
  const status = () => fetch(origin + '/status').then((r) => r.json())
  const watcher = await connect('/watch')
  timers.tick(110000)
  assert.equal((await status()).closingIn, 10)
  assert.equal(launches, 0)
  const pilot = await connect('/pilot')
  const queued = await connect('/pilot')
  assert.equal(launches, 1)
  assert.equal((await status()).waiting, 2)
  timers.tick(150000)
  assert.equal((await status()).closingIn, null)
  pilot.send('leave')
  await once(pilot, 'close')
  timers.tick(60001)
  assert.equal((await status()).waiting, 1)
  assert.equal(stops, 0)
  queued.close()
  await until(() => bridge.report().waiting === 0)
  timers.tick(59999)
  assert.equal((await status()).closingIn, 1)
  const returning = await connect('/pilot')
  // Simulate a registered streamer and a control channel while the clock jumps.
  const streamer = new WebSocket('ws://127.0.0.1:' + bridge.slots[0].gatewayPort, {
    origin: 'http://127.0.0.1',
  })
  peers.push(streamer)
  const identified = new Promise((resolve) => {
    streamer.on('message', (data) => {
      if (JSON.parse(data).type === 'identify') resolve()
    })
  })
  await identified
  const seat = new Promise((resolve) => {
    returning.on('message', (data) => {
      const m = JSON.parse(data)
      if (m.type === 'assigned') resolve(m)
    })
  })
  streamer.send(JSON.stringify({ type: 'endpointId', id: 'UE1' }))
  await connect((await seat).path)
  returning.send('live')
  await until(() => bridge.report().watchers === 1)
  timers.tick(300000)
  assert.equal(stops, 0)
  assert.equal(launches, 1)
  assert.equal((await status()).pilots, 1)
  const disconnected = once(watcher, 'close')
  returning.close()
  await disconnected
  await until(() => bridge.report().pilots === 0)
  assert.equal((await status()).closingIn, 60)
  const lastViewer = await connect('/watch')
  const closed = once(lastViewer, 'close')
  timers.tick(60000)
  await closed
  assert.equal(bridge.slots[0].streamers.listening, false)
  assert.equal(stops, 1)
})
