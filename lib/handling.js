// Time-based response shared by the authoritative simulation and prediction.
// An axis goes through a progressive input stage, then the vehicle's inertia.
// The integral of each first-order response is used for angular displacement.
export const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function ease(current, target, dt, tau) {
  return target + (current - target) * Math.exp(-dt / tau);
}
export function approachAngle(current, target, dt, tau, maximum = Infinity) {
  const gap = wrap(target - current);
  return (
    current +
    clamp(gap * (1 - Math.exp(-dt / tau)), -maximum * dt, maximum * dt)
  );
}
export function controller() {
  const state = { yaw: 0, pitch: 0 };
  return {
    step(x, y, dt) {
      for (const axis of ["yaw", "pitch"]) {
        const demand = axis === "yaw" ? x : y;
        const start = state[axis];
        const tau = demand === 0 || start * demand < 0 ? 0.048 : 0.138;
        state[axis] = ease(start, demand, dt, tau);
        if (Math.abs(state[axis]) < 0.0005) state[axis] = 0;
      }
      const curve = (v) => v * (0.34 + 0.66 * Math.abs(v));
      return { yaw: curve(state.yaw), pitch: curve(state.pitch) };
    },
    reset() {
      state.yaw = state.pitch = 0;
    },
  };
}
export function rotate(p, dt, desiredYaw, desiredPitch, limit = 1.27) {
  const oldYaw = p.yawRate || 0,
    oldPitch = p.pitchRate || 0;
  const ty = 0.148,
    tp = 0.143;
  p.yawRate = ease(oldYaw, desiredYaw, dt, ty);
  p.pitchRate = ease(oldPitch, desiredPitch, dt, tp);
  p.yaw = wrap(p.yaw + desiredYaw * dt + (oldYaw - p.yawRate) * ty);
  p.pitch = clamp(
    p.pitch + desiredPitch * dt + (oldPitch - p.pitchRate) * tp,
    -limit,
    limit,
  );
  if (Math.abs(p.pitch) >= limit && p.pitch * p.pitchRate > 0) p.pitchRate = 0;
}
