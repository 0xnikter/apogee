// Meridian's fixed collision volumes. The water is y = 0. Width and depth
// are half-extents. Keep the two shipping lanes clear of solid scenery.
export const towers = [
  { x: -72, z: 147, w: 17, d: 13, top: 57 },
  { x: -132, z: 101, w: 13, d: 17, top: 93 },
  { x: -59, z: 73, w: 13, d: 18, top: 112 },
  { x: -107, z: 44, w: 11, d: 12, top: 49 },
  { x: -158, z: -45, w: 16, d: 19, top: 84 },
  { x: -73, z: -53, w: 18, d: 14, top: 69 },
  { x: -105, z: -136, w: 14, d: 12, top: 123 },
  { x: 98, z: 141, w: 16, d: 15, top: 78 },
  { x: 57, z: 94, w: 12, d: 13, top: 45 },
  { x: 153, z: 64, w: 17, d: 13, top: 107 },
  { x: 84, z: 43, w: 16, d: 17, top: 129 },
  { x: 55, z: -61, w: 12, d: 16, top: 88 },
  { x: 133, z: -94, w: 13, d: 19, top: 55 },
  { x: 71, z: -151, w: 14, d: 12, top: 104 },
];

export const ceiling = 155;

// First crossing of the water plane or a tower. A nonzero pad expands
// each volume for swept hull checks, leaving visual rays exact.
export function harborRay(p, d, limit, pad = 0) {
  let nearest =
    p.y <= pad ? 0 : d.y < 0 ? Math.min(limit, (pad - p.y) / d.y) : limit;
  const ix = d.x ? 1 / d.x : 0,
    iz = d.z ? 1 / d.z : 0;
  for (const t of towers) {
    const top = t.top + pad;
    if (p.y > top && d.y >= 0) continue;
    const dx = t.x - p.x,
      dz = t.z - p.z,
      w = t.w + pad,
      h = t.d + pad;
    if (
      Math.abs(dx) > w + nearest * Math.abs(d.x) ||
      Math.abs(dz) > h + nearest * Math.abs(d.z)
    )
      continue;
    let enter = p.y > top ? (top - p.y) / d.y : 0;
    let leave = d.y > 0 ? Math.min(nearest, (top - p.y) / d.y) : nearest;
    if (ix) {
      const a = (dx - w) * ix,
        b = (dx + w) * ix;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (iz) {
      const a = (dz - h) * iz,
        b = (dz + h) * iz;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter <= leave) nearest = enter;
  }
  return nearest;
}
