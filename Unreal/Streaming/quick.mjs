// Only pilot requests reserve a game. Lobby polls, viewer tabs, status checks
// and Unreal registrations cannot launch a client or extend its lifetime.
export function quickSession(start, stop, timers = globalThis) {
  let started = false
  let closed = false
  let occupied = false
  let timer
  let deadline
  const now = () => timers.performance.now()
  function arm(delay) {
    deadline = now() + delay
    timer = timers.setTimeout(() => {
      if (closed || occupied) return
      closed = true
      stop()
    }, delay)
  }
  arm(120000)
  return {
    remaining() {
      return occupied || closed ? null : Math.max(0, Math.ceil((deadline - now()) / 1000))
    },
    update(hasPilots) {
      if (closed || occupied === hasPilots) return
      occupied = hasPilots
      timers.clearTimeout(timer)
      if (!occupied) arm(60000)
      else if (!started) {
        started = true
        start()
      }
    },
    close() {
      closed = true
      timers.clearTimeout(timer)
    },
  }
}
