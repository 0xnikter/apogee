import http from 'node:http'
import { spawn } from 'node:child_process'
import { randomInt } from 'node:crypto'
import Common from '@epicgames-ps/lib-pixelstreamingcommon-ue5.8'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { WebSocket, WebSocketServer } from 'ws'
import { build } from 'esbuild'
import Epic from '@epicgames-ps/lib-pixelstreamingsignalling-ue5.8'
import { launchClients, readOptions } from './client.mjs'
import { quickSession } from './quick.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const host = '127.0.0.1'
// Epic's default debug logger prints every signalling packet and stack.
Common.Logger.InitLogging(Common.LogLevel.Warning, false)
Epic.Logger.level = 'warn'

function listen(server, port) {
  return new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(port, host, () => {
      server.off('error', fail)
      ok()
    })
  })
}

function allowPage(req, port) {
  const local = [host, 'localhost'].some((h) => req.headers.host === h + ':' + port)
  return local && req.socket.remoteAddress === host
}

function reject(socket) {
  socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
}

function send(client, msg) {
  if (client.ws.readyState === WebSocket.OPEN) client.ws.send(JSON.stringify(msg))
}

// Every UE process has its own registry and signal endpoint. The browser only
// reaches its assigned registry, even when it asks Epic for a list of streams.
function makeSlot(index, gatewayPort, changed) {
  const slot = {
    index,
    gatewayPort,
    pilot: null,
    viewers: new Set(),
    cooldown: 0,
    players: http.createServer(), // upgrade dispatcher only, never listens
    streamers: http.createServer((_req, res) => res.writeHead(404).end()),
  }
  slot.server = new Epic.SignallingServer({
    httpServer: slot.players,
    streamerPort: gatewayPort,
    streamerWsOptions: {
      port: undefined,
      server: slot.streamers,
      verifyClient: ({ req, origin }) => {
        return (
          allowPage(req, gatewayPort) &&
          (!origin ||
            origin === 'http://127.0.0.1' ||
            origin === 'http://' + req.headers.host ||
            origin === 'ws://' + req.headers.host) &&
          slot.server.streamerRegistry.empty()
        )
      },
    },
    playerWsOptions: { maxPayload: 262144 },
    maxSubscribers: 1,
    playerKeepaliveTimeout: 45000,
    peerOptions: { iceServers: [] },
  })
  const registry = slot.server.streamerRegistry
  slot.ready = () => registry.streamers.some((s) => s.streaming)
  registry.on('added', (id) =>
    registry.find(id)?.on('id_changed', () => {
      console.log('UE client ' + index + ' connected')
      changed()
    }),
  )
  registry.on('removed', () => {
    console.log('UE client ' + index + ' disconnected')
    if (slot.pilot) slot.pilot.ws.close(1011, 'Unreal client disconnected')
    changed()
  })
  return slot
}

export async function makeBridge({
  port = 8787, first = 8898, count = 1, quick = false, onLaunch, onIdle, timers,
} = {}) {
  const asset = (name) => readFile(join(root, name))
  const [html, css, backdrop, bundle] = await Promise.all([
    asset('index.html'),
    asset('stream.css'),
    asset('orbit.jpg').catch((e) => {
      if (e.code !== 'ENOENT') throw e
    }),
    build({
      entryPoints: [join(root, 'stream.js')],
      platform: 'browser',
      bundle: true,
      minify: true,
      legalComments: 'inline',
      target: 'es2022',
      write: false,
    }),
  ])
  const files = new Map([
    ['/', ['text/html', html]],
    ['/stream.css', ['text/css', css]],
    ['/stream.js', ['text/javascript', bundle.outputFiles[0].contents]],
  ])
  if (backdrop) files.set('/orbit.jpg', ['image/jpeg', backdrop])
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 65536 })
  const users = new Map()
  const slots = []
  let closed = false,
    heartbeat,
    refresh,
    session
  const report = () => ({
    ...(quick ? { quick: true, closingIn: session?.remaining() } : {}),
    clients: slots.length,
    ready: slots.filter((s) => s.ready()).length,
    pilots: slots.filter((s) => s.pilot).length,
    watchers: slots.reduce((n, s) => n + s.viewers.size, 0),
    waiting: [...users.values()].filter((c) => c.role === 'pilot' && !c.slot).length,
  })
  const page = http.createServer((req, res) => {
    if (!allowPage(req, port) || req.method !== 'GET') return res.writeHead(403).end()
    const path = req.url.split('?')[0]
    const entry = path === '/status' ? ['application/json', JSON.stringify(report())] : files.get(path)
    if (!entry) return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': entry[0] === 'image/jpeg' ? entry[0] : entry[0] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
        "media-src 'self' blob:; connect-src 'self' ws://" +
        host +
        ':' +
        port +
        ' ws://localhost:' +
        port +
        "; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    })
    res.end(entry[1])
  })

  function release(client) {
    if (!users.delete(client.id)) return
    clearTimeout(client.expire)
    const slot = client.slot
    if (slot?.pilot === client) {
      // A spectator can never be promoted into an existing UE session.
      // Let the previous peer drain before handing off to another pilot.
      slot.pilot = null
      slot.cooldown = Date.now() + 800
      for (const watcher of [...slot.viewers]) {
        send(watcher, { type: 'end', reason: 'The pilot left this feed.' })
        release(watcher)
      }
    }
    if (slot?.viewers.delete(client) && slot.pilot) send(slot.pilot, { type: 'drop', peer: client.id })
    client.media?.destroy()
    client.ws.close()
    schedule()
  }

  function admit(client, slot) {
    client.slot = slot
    if (client.role === 'pilot') slot.pilot = client
    else slot.viewers.add(client)
    client.expire = setTimeout(() => {
      send(client, { type: 'end', reason: 'Video did not start in time. Retry when Unreal is ready.' })
      release(client)
    }, 35000)
    if (client.role === 'pilot') {
      send(client, { type: 'assigned', role: 'pilot', index: slot.index, path: '/stream/' + client.id })
    } else {
      send(client, { type: 'assigned', role: 'watch', index: slot.index })
      send(slot.pilot, { type: 'mirror', peer: client.id })
    }
  }

  // Map iteration preserves connection order. A waiting viewer cannot take
  // a pilot seat. No viewer is admitted before the pilot has an input channel.
  function schedule() {
    if (closed) return
    // Both queued and assigned pilots keep the same session alive.
    session?.update(
      [...users.values()].some((c) => c.role === 'pilot' && c.ws.readyState === WebSocket.OPEN),
    )
    let position = 0
    for (const client of users.values()) {
      if (client.slot || client.ws.readyState !== WebSocket.OPEN) continue
      const slot =
        client.role === 'pilot'
          ? slots.find(
              (s) =>
                !s.pilot && s.ready() && s.cooldown <= Date.now() && s.server.playerRegistry.empty(),
            )
          : slots
              .filter((s) => s.ready() && s.pilot?.live)
              .sort((a, b) => a.viewers.size - b.viewers.size)[0]
      if (slot && (client.role === 'pilot' || report().watchers < 4)) admit(client, slot)
      else {
        const pos = client.role === 'pilot' ? ++position : 0
        const msg = { type: 'wait', position: pos, ...report() }
        const state = JSON.stringify(msg)
        if (state !== client.last) send(client, msg)
        client.last = state
      }
    }
  }

  page.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    if (!allowPage(req, port) || req.headers.origin !== 'http://' + req.headers.host)
      return reject(socket)
    if (req.url === '/pilot' || req.url === '/watch') {
      if (users.size >= 32) return reject(socket)
      return sockets.handleUpgrade(req, socket, head, (ws) => {
        // Routes are single-use, in-memory and independent of queue order.
        let id
        do {
          id = randomInt(1, 2 ** 47)
        } while (users.has(id))
        const client = { id, role: req.url.slice(1), ws, alive: true }
        users.set(client.id, client)
        ws.on('pong', () => {
          client.alive = true
        })
        ws.on('error', () => release(client))
        ws.on('close', () => release(client))
        ws.on('message', (data) => {
          if (data.toString() === 'leave') return release(client)
          if (!client.slot) return
          if (data.toString() === 'live') {
            if (client.live || (client.role === 'pilot' && !client.media)) return
            clearTimeout(client.expire)
            client.live = true
            schedule()
            return
          }
          // Viewers only negotiate a separate, one-way browser-to-browser
          // video connection. Their messages cannot enter Epic's signalling
          // dispatcher or its data channel, even after the pilot disconnects.
          let msg
          try {
            msg = JSON.parse(data)
          } catch {
            return
          }
          if (typeof msg?.sdp !== 'string' || /(^|\n)m=application/i.test(msg.sdp)) return
          if (client.role === 'pilot' && msg.type === 'offer') {
            const peer = users.get(msg.peer)
            if (client.slot.viewers.has(peer)) send(peer, { type: 'offer', sdp: msg.sdp })
          } else if (client.role === 'watch' && msg.type === 'answer' && client.slot.pilot) {
            send(client.slot.pilot, { type: 'answer', peer: client.id, sdp: msg.sdp })
          }
        })
        schedule()
      })
    }
    const route = /^\/stream\/(\d+)$/.exec(req.url)
    const client = route && users.get(Number(route[1]))
    if (
      client?.role !== 'pilot' ||
      client.slot?.pilot !== client ||
      !client.slot?.ready() ||
      client.media
    )
      return reject(socket)
    client.media = socket
    socket.on('close', () => release(client))
    client.slot.players.emit('upgrade', req, socket, head)
  })

  const close = () => {
    if (closed) return
    closed = true
    session?.close()
    clearInterval(heartbeat)
    clearInterval(refresh)
    for (const client of users.values()) release(client)
    for (const socket of sockets.clients) socket.terminate()
    sockets.close()
    page.close()
    page.closeAllConnections()
    for (const slot of slots) {
      for (const s of slot.server.streamerRegistry.streamers)
        s.protocol.disconnect(1001, 'Bridge stopped')
      slot.streamers.close()
      slot.streamers.closeAllConnections()
    }
  }

  try {
    for (let i = 0; i < count; i++) {
      const slot = makeSlot(i + 1, first + i, schedule)
      slots.push(slot)
      await listen(slot.streamers, first + i)
    }
    await listen(page, port)
    if (quick) session = quickSession(onLaunch, onIdle, timers)
    heartbeat = setInterval(() => {
      for (const c of users.values()) {
        if (!c.alive) c.ws.terminate()
        else {
          c.alive = false
          c.ws.ping()
        }
      }
    }, 12000)
    refresh = setInterval(schedule, 300)
    return { close, report, slots }
  } catch (error) {
    close()
    throw error
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = readOptions(process.argv.slice(2), process.env.APOGEE_QUICK_START === '1')
  const bridge = await makeBridge({ ...options, onLaunch: launch, onIdle: stop })
  const url = 'http://' + host + ':' + options.port + '/'
  console.log('Open ' + url + '   •   Press Ctrl+C here to stop.')
  let stopClients = () => {}
  let stopping = false
  function stop() {
    if (stopping) return
    stopping = true
    bridge.close()
    stopClients()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  process.once('SIGHUP', stop)
  async function launch() {
    try {
      stopClients = await launchClients(options, bridge.slots, stop)
      if (stopping) stopClients()
    } catch (e) {
      console.error(e.message)
      process.exitCode = 1
      stop()
    }
  }
  if (options.quick) {
    console.log('Select Fly now within 2 minutes to start Unreal. Exit your flight to release the Mac in 60 seconds.')
    const browser = spawn('/usr/bin/open', [url], { stdio: 'ignore' })
    browser.once('error', () => console.warn('Please open ' + url + ' in your browser.'))
    browser.unref()
  } else if (options.manual) console.log('Waiting for Unreal on ws://' + host + ':' + options.first)
  else await launch()
}
