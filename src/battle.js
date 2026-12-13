import { direction, predict } from "../lib/matchPhysics.js";
import { credentials, apiURL } from "./network.js";
const zero = { yaw: 0, pitch: 0, throttle: 0.48, boost: false, fire: false };
const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
export function battle({ first, practice, score, fail, post, visit }, onEvent) {
  let snapshot = first,
    control = zero,
    stopped = false,
    pulse = false,
    timer,
    received = performance.now(),
    latency = 0,
    request = 0,
    correction,
    botTime = first.clock,
    online = true,
    loss = 0;
  let tracked = null;
  const watching = () => !!snapshot.live && !snapshot.self;
  const pilots = () => snapshot.players.filter((p) => !p.bot);
  const findSelf = () =>
    watching()
      ? pilots().find((p) => p.id === tracked) || pilots()[0]
      : snapshot.players.find((p) => p.id === snapshot.self);
  function cycle(step) {
    if (!watching()) return;
    const lineup = pilots();
    if (!lineup.length) return;
    const index = lineup.findIndex((p) => p.id === local.id);
    tracked = lineup[(index + step + lineup.length) % lineup.length].id;
    local = { ...findSelf() };
  }
  let yaw = 0,
    pitch = 0,
    span = 0,
    boost = false;
  let local = { ...findSelf() },
    previousId = first.events.at(-1)?.id || 0;
  function accept(packet) {
    if (stopped) return;
    const now = performance.now(),
      delay = practice ? 0 : now - request;
    latency = delay;
    if (packet.round !== snapshot.round) previousId = 0;
    const oldRole = snapshot.live?.role;
    snapshot = packet;
    received = now;
    if (!snapshot.live) score(snapshot.xp);
    const p = findSelf();
    if (!p) {
      fail("Rejoin the room");
      return;
    }
    for (const event of snapshot.events) {
      if (event.id <= previousId) continue;
      previousId = event.id;
      if (snapshot.clock - event.t < 980) onEvent(event, snapshot);
    }
    if (watching()) {
      tracked = p.id;
      if (
        p.id !== local.id ||
        p.respawn ||
        local.respawn ||
        snapshot.restart ||
        oldRole === "pilot"
      )
        local = { ...p };
      else {
        const { x, y, z, yaw, pitch } = local;
        local = { ...p, x, y, z, yaw, pitch };
      }
      correction = null;
      return;
    }
    if (
      practice ||
      oldRole !== snapshot.live?.role ||
      p.respawn ||
      local.respawn ||
      snapshot.restart
    ) {
      local = { ...p };
      correction = null;
    } else {
      // Match the server time before computing drift. Apply corrections over
      // several frames so input always feels local, even on a long route.
      const dest = predict({ ...p }, control, Math.min(0.22, delay * 0.0005));
      const dx = dest.x - local.x,
        dy = dest.y - local.y,
        dz = dest.z - local.z;
      if (
        Math.hypot(dx, dy, dz) > 28 ||
        Math.abs(wrap(dest.yaw - local.yaw)) > 1.3
      ) {
        local = dest;
        correction = null;
      } else {
        correction = {
          x: dx,
          y: dy,
          z: dz,
          yaw: wrap(dest.yaw - local.yaw),
          pitch: dest.pitch - local.pitch,
          yawRate: (dest.yawRate || 0) - (local.yawRate || 0),
          pitchRate: (dest.pitchRate || 0) - (local.pitchRate || 0),
        };
        local = {
          ...dest,
          x: local.x,
          y: local.y,
          z: local.z,
          yaw: local.yaw,
          pitch: local.pitch,
          yawRate: local.yawRate || 0,
          pitchRate: local.pitchRate || 0,
        };
      }
    }
  }
  async function tick() {
    if (stopped || practice) return;
    if (document.hidden) {
      timer = setTimeout(tick, 600);
      return;
    }
    request = performance.now();
    const sent = {
      ...control,
      yaw: span ? yaw / span : control.yaw,
      pitch: span ? pitch / span : control.pitch,
      boost: boost || control.boost,
      fire: control.fire || pulse,
    };
    pulse = boost = false;
    span = yaw = pitch = 0;
    try {
      const packet = await post(
        "match",
        first.live
          ? {
              op: first.live.role === "viewer" ? "live_watch" : "live_tick",
              visit,
              round: snapshot.round,
              control: watching() ? undefined : sent,
            }
          : { op: "tick", room: first.room, control: sent },
        3600,
      );
      if (stopped) return;
      online = true;
      loss = 0;
      accept(packet);
    } catch (e) {
      if (stopped) return;
      online = false;
      if ([401, 403, 404, 409].includes(e.status) || ++loss >= 5) {
        fail(e.status ? e.message : "Connection lost. Join again.");
        return;
      }
    }
    if (!stopped)
      timer = setTimeout(
        tick,
        Math.max(
          20,
          (online ? (watching() ? 415 : 190) : 650) -
            (performance.now() - request),
        ),
      );
  }
  if (!practice) timer = setTimeout(tick, 75);
  function step(input, dt) {
    control = input;
    if (!practice) {
      yaw += input.yaw * dt;
      pitch += input.pitch * dt;
      span += dt;
      boost ||= input.boost;
    }
    if (practice) {
      botTime += dt * 1000;
      accept(
        practice({ ...input, fire: input.fire || pulse }, Math.floor(botTime)),
      );
      pulse = false;
    } else if (!snapshot.restart && !watching()) {
      predict(local, input, dt);
      if (correction) {
        const a = 1 - Math.exp(-dt * 6);
        for (const k in correction) {
          local[k] += correction[k] * a;
          correction[k] *= 1 - a;
        }
      }
    }
    const lead = practice
      ? 0
      : Math.min(0.36, (performance.now() - received + latency * 0.44) / 1000);
    if (watching() && !local.respawn && !snapshot.restart) {
      const target = findSelf(),
        dir = direction(target);
      const alpha = 1 - Math.exp(-dt * 9);
      const t = Math.min(
        0.57,
        (performance.now() - received + latency * 0.4) * 0.001,
      );
      for (const k of ["x", "y", "z"])
        local[k] += (target[k] + dir[k] * target.speed * t - local[k]) * alpha;
      local.yaw += wrap(target.yaw + target.yawRate * t - local.yaw) * alpha;
      local.pitch +=
        (target.pitch + target.pitchRate * t - local.pitch) * alpha;
    }
    const display =
      practice && !snapshot.restart
        ? predict(
            { ...local },
            input,
            Math.max(0, botTime - snapshot.clock) * 0.001,
          )
        : local;
    const players = snapshot.players.map((p) => {
      if (p.id === local.id) return display;
      if (!lead || p.respawn || snapshot.restart) return p;
      const d = direction(p);
      return {
        ...p,
        x: p.x + d.x * p.speed * lead,
        y: p.y + d.y * p.speed * lead,
        z: p.z + d.z * p.speed * lead,
      };
    });
    return {
      p: display,
      players,
      snap: snapshot,
      online,
      latency,
      now: snapshot.clock + lead * 1000,
    };
  }
  function leave() {
    if (!stopped && !practice && first.live?.role !== "viewer") {
      const body = first.live
        ? { op: "live_leave", visit }
        : { op: "leave", room: first.room };
      if (
        !navigator.sendBeacon?.(
          apiURL("match"),
          JSON.stringify({ ...credentials(), ...body }),
        )
      )
        post("match", body).catch(() => {});
    }
    stopped = true;
    clearTimeout(timer);
  }
  return {
    step,
    cycle,
    watching,
    leave,
    tap() {
      pulse = true;
    },
  };
}
