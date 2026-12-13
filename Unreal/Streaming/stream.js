import {
  Config,
  PixelStreaming,
  Logger,
  LogLevel,
} from '@epicgames-ps/lib-pixelstreamingfrontend-ue5.8'
import { highlights } from './highlights.js'

Logger.InitLogging(LogLevel.Warning, false)

const $ = (id) => document.getElementById(id)
const base = 'ws://' + location.host
let control,
  stream,
  video,
  role,
  connected = false,
  ended = false,
  hasData = false
const mirrors = new Map()
// The game outlives each browser tab. Release held controls when another
// window takes focus, before a queued pilot can inherit a stuck throttle.
const down = new Map()
document.addEventListener('keydown', (event) => {
  if (!connected || ended || role !== 'pilot') return
  const { code, key, keyCode } = event
  down.set(code, { code, key, keyCode })
})
document.addEventListener('keyup', (event) => down.delete(event.code))
function releaseKeys() {
  const keys = [...down.values()]
  down.clear()
  for (const key of keys) document.dispatchEvent(new KeyboardEvent('keyup', key))
}
window.addEventListener('blur', releaseKeys)
const clips = highlights({ releaseKeys })

function showCount(id, value) {
  const element = $(id)
  if (element) element.textContent = value
}
const status = async () => {
  if (ended) return
  try {
    const reply = await fetch('/status')
    const m = await reply.json()
    showCount('players', m.pilots + ' / ' + m.clients)
    showCount('watchers', m.watchers)
    showCount('waiting', m.waiting)
    showCount(
      'roomInfo',
      m.pilots + '/' + m.clients + ' browser seats · ' + m.watchers + ' watching · ' + m.waiting + ' waiting',
    )
    if (control) return
    $('pilot').disabled = $('watch').disabled = false
    if (m.quick && m.closingIn != null) {
      $('status').textContent = m.ready
        ? 'Return to your flight within ' + m.closingIn + 's before shutdown.'
        : 'Fly now starts the game on this Mac. Lobby closes in ' + m.closingIn + 's.'
      return
    }
    $('status').textContent = m.ready
      ? m.pilots >= m.clients
        ? 'Join the queue or watch a pilot in this room.'
        : 'Choose a seat or watch a pilot in this room.'
      : 'Waiting for Unreal to start. You can join the queue now.'
  } catch {
    if (!control) {
      $('status').textContent = 'Local flight is offline. Reopen Stream.command to start again.'
      $('pilot').disabled = $('watch').disabled = true
    }
  }
}
status()
const refresh = setInterval(() => {
  if (!connected || $('bar').matches(':hover, :focus-within, .visible')) status()
}, 2000)
$('bar').addEventListener('mouseenter', status)
$('bar').addEventListener('focusin', status)
function send(value) {
  if (control?.readyState === WebSocket.OPEN) control.send(JSON.stringify(value))
}
function end(reason) {
  if (ended) return
  clearInterval(refresh)
  releaseKeys()
  ended = true
  const reviewing = clips.leave()
  $('bar').hidden = true
  $('join').hidden = false
  $('title').textContent = 'Flight ended'
  $('status').textContent = reason
  $('cancel').hidden = $('play').hidden = true
  $('retry').hidden = false
  if (control?.readyState === WebSocket.OPEN) control.send('leave')
  control?.close()
  stream?.disconnect()
  for (const pc of mirrors.values()) pc.close()
  $('view').replaceChildren()
  return reviewing
}
function live() {
  if (connected || ended || !video?.videoWidth || video.paused || (!hasData && role === 'pilot')) return
  connected = true
  $('bar').classList.add('visible')
  setTimeout(() => $('bar').classList.remove('visible'), 2600)
  $('join').hidden = true
  $('bar').hidden = false
  $('view').dataset.active = role
  control.send('live')
  status()
  if (role === 'pilot') {
    clips.enable(video, stream)
    video.focus()
  }
}
function initMedia(el) {
  video = el
  video.addEventListener('playing', live)
  video.addEventListener('loadeddata', live)
}
function assigned(message) {
  $('status').textContent = 'Connecting to the video feed…'
  $('role').textContent = (role === 'pilot' ? 'Pilot ' : 'Watching ') + message.index
  if (role === 'watch') {
    $('audio').hidden = true
    initMedia(document.createElement('video'))
    video.autoplay = video.muted = video.playsInline = true
    $('view').append(video)
    return
  }
  const config = new Config({
    useUrlParams: false,
    initialSettings: {
      ss: base + message.path,
      AutoConnect: false,
      AutoPlayVideo: true,
      StartVideoMuted: true,
      TimeoutIfIdle: false,
      HoveringMouse: true,
      MaxReconnectAttempts: 0,
      KeyboardInput: true,
      MouseInput: true,
      TouchInput: true,
      FakeMouseWithTouches: true,
      GamepadInput: true,
      SuppressBrowserKeys: true,
      UseMic: false,
      UseCamera: false,
      MatchViewportRes: false,
      BrowserSendOffer: false,
      WaitForStreamer: false,
    },
  })
  stream = new PixelStreaming(config, { videoElementParent: $('view') })
  initMedia($('view').querySelector('video'))
  stream.addEventListener('dataChannelOpen', () => {
    hasData = true
    live()
  })
  stream.addEventListener('webRtcConnected', () => {
    $('status').textContent = 'Waiting for the first frame…'
  })
  stream.addEventListener('dataChannelClose', () => end('The pilot controls disconnected.'))
  stream.addEventListener('webRtcFailed', () => end('WebRTC could not reach Unreal.'))
  stream.addEventListener('webRtcDisconnected', () => end('The Unreal connection closed.'))
  stream.addEventListener('playStreamRejected', () => {
    $('play').hidden = false
  })
  stream.connect()
}
// Capture only the incoming game track. No screen capture, audio input or
// permission prompts are involved. Complete ICE locally before relaying SDP.
async function describe(pc, description, peer) {
  await pc.setLocalDescription(description)
  if (pc.iceGatheringState !== 'complete')
    await new Promise((resolve) => {
      const timeout = setTimeout(finish, 3400)
      function finish() {
        clearTimeout(timeout)
        pc.onicegatheringstatechange = null
        resolve()
      }
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') finish()
      }
    })
  if (pc.signalingState !== 'closed')
    send({ type: description.type, peer, sdp: pc.localDescription.sdp })
}
async function mirror(m) {
  if (m.type === 'drop') {
    mirrors.get(m.peer)?.close()
    mirrors.delete(m.peer)
    return
  }
  if (m.type === 'answer') return mirrors.get(m.peer)?.setRemoteDescription(m)
  if (m.type !== 'offer' && m.type !== 'mirror') return
  const pc = new RTCPeerConnection({ iceServers: [] })
  mirrors.set(m.peer || 0, pc)
  if (role === 'pilot') {
    const track = video.srcObject.getVideoTracks()[0]
    pc.addTransceiver(track, { direction: 'sendonly', streams: [new MediaStream([track])] })
    return describe(pc, await pc.createOffer(), m.peer)
  }
  pc.ontrack = (event) => {
    if (event.track.kind === 'video') video.srcObject = new MediaStream([event.track])
  }
  await pc.setRemoteDescription(m)
  return describe(pc, await pc.createAnswer())
}

function start(choice) {
  if (control) return
  role = choice
  $('title').textContent = role === 'pilot' ? 'Joining a flight' : 'Joining a live feed'
  $('status').textContent = 'Checking availability…'
  $('choices').hidden = true
  $('cancel').hidden = false
  control = new WebSocket(base + '/' + choice)
  control.onclose = () => end('The local session ended.')
  control.onmessage = (event) => {
    const m = JSON.parse(event.data)
    if (m.type === 'end') return end(m.reason)
    if (m.type === 'assigned') return assigned(m)
    if (m.type !== 'wait')
      return mirror(m).catch(() => {
        if (role === 'watch') end('The live feed could not connect.')
      })
    $('status').textContent =
      role === 'pilot'
        ? m.ready
          ? 'Queue position ' + m.position + '. You will enter automatically.'
          : 'Waiting for Unreal to start…'
        : m.watchers >= 4
          ? 'All viewer seats are occupied.'
          : 'Waiting for a pilot to start flying…'
  }
}
$('pilot').onclick = () => start('pilot')
$('watch').onclick = () => start('watch')
$('cancel').onclick =
  $('leave').onclick =
  $('retry').onclick =
    () => {
      if (!end('Disconnected.')) location.reload()
    }
$('play').onclick = () => (stream ? stream.play() : video?.play())
$('audio').onclick = () => {
  const muted = !video.muted
  if (stream) {
    stream.config.setFlagEnabled('StartVideoMuted', muted)
    stream.play()
  }
  video.muted = muted
  $('audio').textContent = muted ? 'Enable audio' : 'Mute audio'
  $('audio').blur()
}
$('full').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
  $('full').blur()
}
document.addEventListener('fullscreenchange', () => {
  $('full').textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'
})
addEventListener('pagehide', () => end('Disconnected.'))
