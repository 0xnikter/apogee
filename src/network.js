// Anonymous browser ID. It is never sent to other players or used in URLs.
const url =
  location.hostname === "0xnikter.github.io"
    ? "https://apogee-sim.vercel.app/api/sync"
    : "/api/sync";
const local = ["127.0.0.1", "localhost", ""].includes(location.hostname);
const idKey = "apogee.pilot";
let pilot;
try {
  pilot = localStorage.getItem(idKey);
} catch {}
if (!pilot) {
  pilot = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  try {
    localStorage.setItem(idKey, pilot);
  } catch {}
}
let session = null;
try {
  session = localStorage.getItem("apogee.session");
} catch {}
export const apiURL = (route) => url.replace("/sync", "/" + route);
export const credentials = () => ({ pilot, ...(session ? { session } : {}) });
export const useRemote = () => !local || window.AP_LOCAL_TEST === true;
export function setSession(v) {
  session = v || null;
  try {
    if (session) localStorage.setItem("apogee.session", session);
    else localStorage.removeItem("apogee.session");
  } catch {}
}
export function network(state, onData, onDisconnect) {
  let seq = 0,
    applied = 0,
    running = false,
    last = 0,
    wasPlaying = false;
  async function sync(op = null) {
    if (!useRemote()) {
      onDisconnect();
      return false;
    }
    if (state()?.arena) return;
    if (!op && (running || document.hidden)) return;
    const serial = ++seq;
    const current = state();
    const msg = op
      ? { ...credentials(), ...op }
      : current
        ? { ...credentials(), ...current, play: true }
        : wasPlaying
          ? { ...credentials(), leave: true }
          : null;
    if (!op) {
      running = true;
      wasPlaying = !!current;
    }
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 12500);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        method: msg ? "POST" : "GET",
        body: msg ? JSON.stringify(msg) : undefined,
      });
      if (!res.ok) throw Error("Network unavailable");
      const data = await res.json();
      if (serial > applied) {
        applied = serial;
        onData(data, current?.target, !!op);
      }
      return op?.publish
        ? data.worlds.some((w) => w.id === op.publish.id)
        : true;
    } catch {
      if (serial > applied) onDisconnect();
      return false;
    } finally {
      clearTimeout(timeout);
      if (!op) {
        running = false;
        last = Date.now();
      }
    }
  }
  function leave() {
    if (useRemote() && wasPlaying && !state()?.arena) {
      navigator.sendBeacon?.(
        url,
        JSON.stringify({ ...credentials(), leave: true }),
      );
      wasPlaying = false;
    }
  }
  addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!state()?.inDuel) leave();
    } else sync();
  });
  setInterval(() => {
    if (
      !document.hidden &&
      !state()?.inDuel &&
      Date.now() - last > (state() ? 2550 : 14000)
    )
      sync();
  }, 500);
  return sync;
}
