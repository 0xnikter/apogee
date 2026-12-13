import { clamp, wrap } from "../lib/handling.js";

// Interpolate the valley / canal centreline instead of sending the driver
// through the building at the other side of a bend.
export function wayfinding(terrain, places, planet) {
  const stops = [[0, 0], ...terrain.points.map(([x, y, z]) => [x, z])];
  function road(z) {
    for (let i = 1; i < stops.length; i++) {
      const [x0, z0] = stops[i - 1],
        [x1, z1] = stops[i];
      if (z >= z1) return x0 + (x1 - x0) * clamp((z - z0) / (z1 - z0), 0, 1);
    }
    return stops.at(-1)[0];
  }
  function lane(z) {
    let x = road(z);
    for (const pad of places) {
      const f = clamp(1 - Math.abs(pad.z - z) / 98, 0, 1);
      x += (pad.x - x) * f * f * (3 - 2 * f);
    }
    return { x, z };
  }
  function route(p, dest) {
    if (!dest || Math.abs(p.z - dest.z) < 27) return [];
    const s = Math.sign(dest.z - p.z),
      path = [];
    for (
      let z = p.z + s * 14;
      Math.abs(z - dest.z) > 8 && s * (dest.z - z) > 0 && path.length < 128;
      z += s * 14
    )
      path.push(lane(z));
    if (path.length < 128) path.push(dest);
    return path;
  }
  function drive(p, dest) {
    const distance = Math.hypot(dest.x - p.x, dest.z - p.z);
    const length = clamp(21 + Math.abs(p.speed) * 0.72, 21, 45);
    const q =
      Math.abs(dest.z - p.z) < length
        ? dest
        : lane(p.z + Math.sign(dest.z - p.z) * length);
    const diff = wrap(Math.atan2(q.x - p.x, p.z - q.z) - p.yaw);
    const yaw = clamp(diff * 2.35 - (p.yawRate || 0) * 0.21);
    const goal = planet === "dust" ? 0 : planet === "tide" ? 21 : 18;
    const pitch = goal ? clamp((goal - p.y) * 0.27) : 0;
    const drive = Math.abs(diff) > 0.76 ? 0 : Math.min(0.74, distance * 0.032);
    return { drive, yaw, pitch, boost: false, throttle: 0 };
  }
  return { route, drive };
}
