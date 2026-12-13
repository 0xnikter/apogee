// The recorder only consumes incoming game tracks. It neither requests
// permissions nor clones or stops the tracks that carry the live flight.
const $ = (id) => document.getElementById(id)
const duration = (ms) => {
  const seconds = Math.round(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
const formats = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/webm;codecs=vp8,opus',
  'video/mp4',
  'video/webm',
]
const guidance = 'To post on X, download the clip and attach it to the draft.'

export function highlights({ releaseKeys }) {
  const dialog = $('highlight')
  const button = $('record')
  const preview = document.createElement('video')
  preview.controls = preview.playsInline = true
  preview.preload = 'metadata'
  const invite = new URL('https://x.com/intent/tweet')
  invite.searchParams.set('text', 'My flight in APOGEE on Mac. Join me in the browser arena.')
  invite.searchParams.set('url', 'https://apogee-sim.vercel.app/?live=1')
  $('draft').href = invite.href

  let stream, video, active, clip, ended = false, toast, pending = false
  let muted = []
  function note(message) {
    clearTimeout(toast)
    $('clipNote').textContent = message
    $('clipNote').hidden = false
    toast = setTimeout(() => { $('clipNote').hidden = true }, 4300)
  }
  function guard(event) {
    if (!active && !pending && (!clip || clip.saved)) return
    event.preventDefault()
    event.returnValue = true
  }
  window.addEventListener('beforeunload', guard)
  // Epic handles keys on document. Keep playback shortcuts inside the dialog.
  for (const event of ['keydown', 'keyup']) {
    window.addEventListener(event, (e) => {
      if (dialog.open) e.stopPropagation()
    }, true)
  }
  function resumeSound() {
    for (const el of muted) el.muted = false
    muted = []
  }
  preview.onplay = () => {
    if (ended) return
    muted = [video, stream?._webRtcController?.streamController?.audioElement]
      .filter((el) => el && !el.muted)
    for (const el of muted) el.muted = true
  }
  preview.onpause = resumeSound
  preview.onerror = () => {
    if (clip) $('clipMessage').textContent = 'Preview unavailable. Download to play this clip.'
  }
  function open() {
    if (!clip) return
    $('clipNote').hidden = true
    $('clipState').textContent = ended ? 'Flight ended' : 'Flight is still live'
    $('clipMessage').textContent = guidance
    $('discard').textContent = 'Discard'
    if (dialog.open) return
    releaseKeys()
    dialog.showModal()
  }
  $('replay').onclick = open
  $('closeClip').onclick = () => dialog.close()
  dialog.onclose = () => {
    preview.pause()
    resumeSound()
    if (!ended) video?.focus()
  }
  $('discard').onclick = () => {
    if (!clip.saved && $('discard').textContent === 'Discard') {
      $('discard').textContent = 'Confirm discard'
      return
    }
    dialog.close()
    URL.revokeObjectURL(clip.url)
    clip = null
    preview.removeAttribute('src')
    preview.load()
    preview.remove()
    $('download').removeAttribute('href')
    $('replay').hidden = true
    resetButton()
  }
  $('download').onclick = () => {
    clip.saved = true
    $('clipMessage').textContent = 'Download requested. Attach the saved video to the X draft yourself.'
  }
  $('shareClip').onclick = async () => {
    try {
      await navigator.share({ files: [clip.file], title: 'APOGEE flight highlight' })
    } catch (error) {
      if (error.name !== 'AbortError') $('clipMessage').textContent = 'Sharing unavailable. Download the file instead.'
    }
  }

  function resetButton() {
    button.disabled = false
    button.textContent = clip ? 'View clip' : 'Record'
    button.title = clip ? 'Preview, save or discard your highlight' : 'Record up to 60 seconds with game audio'
    button.removeAttribute('aria-pressed')
    button.classList.toggle('ready', !!clip)
    $('bar').classList.remove('recording')
  }
  function stop(show = true) {
    if (!active) return
    active.show = show
    if (active.recorder.state !== 'inactive') active.recorder.stop()
    clearInterval(active.timer)
    pending = true
    button.disabled = true
    button.textContent = 'Finishing…'
  }
  function finish(state) {
    clearInterval(state.timer)
    active = null
    pending = false
    if (!state.chunks.length) {
      resetButton()
      note('No video received. Try a longer recording.')
      return
    }
    const type = (state.recorder.mimeType || state.chunks[0].type).split(';')[0]
    const ext = type.includes('mp4') ? 'mp4' : 'webm'
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
    const file = new File(state.chunks, 'Apogee-' + stamp + '.' + ext, { type })
    clip = { file, url: URL.createObjectURL(file), saved: false }
    preview.src = clip.url
    $('clipPlayer').replaceChildren(preview)
    $('download').href = clip.url
    $('download').download = file.name
    $('shareClip').hidden = !(navigator.share && navigator.canShare?.({ files: [file] }))
    $('clipInfo').textContent = [
      duration(performance.now() - state.start),
      ext.toUpperCase(),
      Math.max(0.1, file.size / 1e6).toFixed(1) + ' MB',
      state.audio ? 'Game audio' : 'Video only',
    ].join(' · ')
    $('replay').hidden = !ended
    resetButton()
    if (ended || state.show) open()
    else note('Highlight ready. Select View clip to save it.')
  }
  function begin() {
    const source = video?.srcObject
    const picture = source?.getVideoTracks().find((t) => t.readyState === 'live')
    if (!picture) return note('Waiting for live video. Try again in a moment.')
    // Some Epic builds attach game audio to a distinct, detached audio element.
    const peer = stream?._webRtcController
    const audio = [
      ...source.getAudioTracks(),
      peer?.peerConnectionController?.audioTrack,
      peer?.streamController?.audioElement?.srcObject?.getAudioTracks()[0],
    ].find((t) => t?.readyState === 'live')
    const input = new MediaStream(audio ? [picture, audio] : [picture])
    for (const mimeType of formats) {
      if (!MediaRecorder.isTypeSupported(mimeType)) continue
      try {
        const recorder = new MediaRecorder(input, { mimeType, videoBitsPerSecond: 3200000 })
        const state = { recorder, audio: !!audio, chunks: [], bytes: 0, start: performance.now() }
        recorder.ondataavailable = ({ data }) => {
          if (!data.size) return
          state.chunks.push(data)
          state.bytes += data.size
          if (state.bytes > 32 * 1024 * 1024 && recorder.state === 'recording') stop(false)
        }
        recorder.onstop = () => finish(state)
        recorder.start(1000)
        active = state
        button.setAttribute('aria-pressed', 'true')
        $('bar').classList.add('recording')
        const tick = () => {
          const ms = performance.now() - state.start
          button.textContent = 'Stop ' + duration(ms)
          if (ms >= 60000) stop(false)
        }
        state.timer = setInterval(tick, 250)
        tick()
        note(audio ? 'Recording game audio and video · 60s max' : 'No game audio available · Recording video only')
        return
      } catch {
        // Try the next container when the device cannot start this encoder.
      }
    }
    note('This browser cannot record this stream.')
  }
  button.onclick = () => {
    button.blur()
    if (clip) open()
    else if (active) stop()
    else begin()
  }
  return {
    enable(el, player) {
      video = el
      stream = player
      if (window.MediaRecorder?.isTypeSupported && formats.some((m) => MediaRecorder.isTypeSupported(m)))
        button.hidden = false
    },
    leave() {
      ended = true
      if (active) stop()
      if (clip) {
        $('replay').hidden = false
        open()
      }
      return !!(active || clip || pending)
    },
  }
}
