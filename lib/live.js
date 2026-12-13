import {
  ABSENT_MS,
  createMatch,
  configOf,
  addPlayer,
  removePlayer,
  snapshot,
  advance,
  receiveControl,
} from "./matchPhysics.js";

// One opt-in unranked event, independent of regular public/private matches.
// The first four entries can play. Everyone else is a read-only viewer.
export const CAPACITY = 4;
export const SLOT = "@LIVE";
export function newLive(now) {
  return {
    ...createMatch(SLOT, true, now, undefined, "metro"),
    line: [],
    fieldSize: CAPACITY,
  };
}
export function liveInfo(g, id) {
  const i = g.line.findIndex((v) => v.id === id);
  return {
    capacity: CAPACITY,
    active: Math.min(g.line.length, CAPACITY),
    waiting: Math.max(0, g.line.length - CAPACITY),
    position: i < CAPACITY ? 0 : i - CAPACITY + 1,
    role: i < 0 ? "viewer" : i < CAPACITY ? "pilot" : "queued",
  };
}
export function liveFrame(g, id) {
  const live = liveInfo(g, id);
  const self = live.role === "pilot" ? id : null;
  return { ...snapshot(g, self, 0), live };
}
export function previewLive(g, id, now) {
  return liveInfo({ line: g.line.filter((v) => now - v.seen < ABSENT_MS) }, id);
}
export function liveUpdate(g, id, b, now) {
  now = Math.max(now, g.clock);
  const activeBefore = g.line.slice(0, CAPACITY);
  const round = g.round;
  const prior = g.line.find((v) => v.id === id);
  const joined =
    prior && prior.visit === b.visit && now - prior.seen < ABSENT_MS;
  if (b.op === "live_tick" && !joined)
    return {
      error: "Your spot expired or is active in another tab.",
      status: 409,
    };
  if (b.op === "live_leave" && !joined) return { left: true };
  const viewOnly = b.op === "live_watch";
  // Most audience reads avoid writes and never advance the game for a pilot.
  if (viewOnly) {
    if (!previewLive(g, null, now).active)
      return { error: "No pilots are flying yet.", status: 404 };
    return liveFrame(g, null);
  }
  g.line = g.line.filter((v) => now - v.seen < ABSENT_MS);
  if (!g.line.length) {
    Object.assign(g, newLive(now));
  } else {
    advance(g, now);
    if (!g.players.length) {
      const line = g.line;
      Object.assign(g, newLive(now), { line });
    }
    if (g.round !== round && g.line.length > CAPACITY) {
      // Longest-serving players go to the back as a new round starts.
      const oldest = activeBefore
        .filter((v) => g.line.includes(v))
        .slice(0, Math.min(CAPACITY, g.line.length - CAPACITY));
      g.line = g.line.filter((v) => !oldest.includes(v)).concat(oldest);
    }
  }
  if (b.op === "live_leave") g.line = g.line.filter((v) => v.id !== id);
  else if (g.line.includes(prior)) {
    prior.seen = now;
    if (b.op === "live_join") prior.visit = b.visit;
  } else if (b.op === "live_join") {
    if (g.line.length >= 256)
      return { error: "Queue full. Try again shortly.", status: 429 };
    g.line.push({
      id,
      seen: now,
      visit: b.visit,
      gear: configOf(b),
      registered: !!b.session,
    });
  }
  const front = g.line.slice(0, CAPACITY);
  for (const p of [...g.players])
    if (!p.bot && !front.some((v) => v.id === p.id)) removePlayer(g, p.id);
  for (const seat of front) {
    if (!g.players.some((p) => p.id === seat.id)) {
      const p = addPlayer(g, seat.id, seat.gear, seat.seen);
      p.registered = seat.registered;
    }
  }
  const me = g.players.find((q) => q.id === id && !q.bot);
  if (me) {
    me.seen = now;
    if (
      b.op === "live_tick" &&
      activeBefore.includes(prior) &&
      b.round === g.round
    )
      receiveControl(g, me, b.control, now, {});
  }
  if (!g.line.length) Object.assign(g, newLive(now));
  return b.op === "live_leave" ? { left: true } : liveFrame(g, id);
}
