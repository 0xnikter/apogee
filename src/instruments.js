import * as T from "three";
import { towers, harborRay } from "../lib/harbor.js";
import { direction, RADIUS, RANGE, ranking } from "../lib/matchPhysics.js";
const V = T.Vector3;
const orange = "#ff9966",
  aqua = "#73f5ff",
  white = "#e4faff",
  red = "#ff7062";
export function instruments(canvas, radar) {
  const c = canvas.getContext("2d"),
    r = radar.getContext("2d");
  let extent = 136,
    blips = [],
    big = false;
  const disk = (context, x, y, size, fill, edge, width = 1) => {
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    if (edge) {
      context.strokeStyle = edge;
      context.lineWidth = width;
      context.stroke();
    }
  };
  function map(p, players, course, lock) {
    extent = radar.clientWidth;
    if (!extent) return;
    const dpi = Math.min(2, devicePixelRatio || 1);
    if (radar.width !== Math.round(extent * dpi)) {
      radar.width = radar.height = Math.round(extent * dpi);
    }
    const a = extent * 0.5;
    r.setTransform(dpi, 0, 0, dpi, 0, 0);
    r.clearRect(0, 0, extent, extent);
    r.save();
    r.translate(a, a);
    r.beginPath();
    r.arc(0, 0, a - 1, 0, Math.PI * 2);
    r.clip();
    const grad = r.createRadialGradient(0, 0, 0, 0, 0, a);
    grad.addColorStop(0, "#112c45bb");
    grad.addColorStop(1, "#040e1eee");
    r.fillStyle = grad;
    r.fill();
    for (let i = 1; i <= 3; i++)
      disk(
        r,
        0,
        0,
        ((a - 2) * i) / 3,
        null,
        i === 3 ? "#8eeeffad" : "#9deaff33",
      );
    r.strokeStyle = "#cfe7ff40";
    r.beginPath();
    r.moveTo(-a, 0);
    r.lineTo(a, 0);
    r.moveTo(0, a);
    r.lineTo(0, -a);
    r.stroke();
    blips = [];
    const k =
      (a - 9) /
      (course
        ? course.racing
          ? 430
          : big
            ? Math.max(
                200,
                ...course.points.map((q) => Math.hypot(q.x - p.x, q.z - p.z)),
              )
            : 130
        : big
          ? RADIUS
          : 223);
    const v = (x, z) => {
      let dx = x - (big && !course ? 0 : p.x),
        dz = z - (big && !course ? 0 : p.z);
      const u = k * (dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw)),
        w = k * (-dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw));
      const cap = Math.min(1, (a - 10) / (Math.hypot(u, w) || 1));
      return [u * cap, w * cap];
    };
    const [mx, my] = v(p.x, p.z);
    r.fillStyle = "#62d9f51f";
    r.beginPath();
    r.moveTo(mx, my);
    r.lineTo(mx - 2 * a, my - 2.85 * a);
    r.lineTo(mx + 2 * a, my - 2.85 * a);
    r.fill();
    if (course) {
      if (course.path?.length) {
        r.beginPath();
        r.moveTo(mx, my);
        for (const q of course.path) {
          r.lineTo(...v(q.x, q.z));
          if (!big && Math.hypot(q.x - p.x, q.z - p.z) > 130) break;
        }
        r.setLineDash([3, 3]);
        r.strokeStyle = "#ffcf96";
        r.lineWidth = 1.65;
        r.stroke();
        r.setLineDash([]);
      }
      const active = course.target;
      for (let i = course.n; i < course.points.length; i++) {
        const g = course.points[i],
          d = Math.hypot(g.x - p.x, g.z - p.z);
        const here = active === g;
        if (!here && !big && d > (course.racing ? 425 : 130)) continue;
        const [x, y] = v(g.x, g.z);
        disk(r, x, y, here ? 5 : 3, null, here ? "#ffc88b" : "#dcecffb0", 1.65);
        if (!course.racing && big) {
          r.font = "11px Mono";
          r.textAlign = x > 0 ? "right" : "left";
          r.fillStyle = here ? "#ffc88b" : white;
          r.fillText(g.name, x + (x > 0 ? -9 : 9), y + 9);
        }
      }
      if (active && !course.points.includes(active)) {
        const [x, y] = v(active.x, active.z);
        disk(r, x, y, 4.7, "#ffbc67", "#352203");
      }
    } else if (p.sector === "metro") {
      r.save();
      r.rotate(-p.yaw);
      r.scale(k, k);
      if (!big) r.translate(-p.x, -p.z);
      disk(r, 0, 0, RADIUS, null, "#6ee9f983", 1 / k);
      for (const tower of towers) {
        r.fillStyle = tower.top >= p.y ? "#95bcce8c" : "#95bcce34";
        r.fillRect(
          tower.x - tower.w,
          tower.z - tower.d,
          2 * tower.w,
          2 * tower.d,
        );
      }
      r.restore();
    } else {
      const [x, y] = v(0, 0);
      disk(r, x, y, k * 30, "#8395ac60", "#acb6bd93");
    }
    for (const q of players) {
      if (q.id === p.id || q.respawn) continue;
      const [x, y] = v(q.x, q.z);
      const color = course ? aqua : q.bot ? orange : red;
      disk(r, x, y, big ? 5 : 3.3, color, "#071d2b");
      blips.push({ id: q.id, x: x + a, y: y + a });
      if (lock === q.id) disk(r, x, y, 8, null, aqua, 1.8);
      if (big) {
        r.font = "11px Mono";
        r.textAlign = x > 0 ? "right" : "left";
        r.fillStyle = white;
        r.fillText(
          q.name + (q.bot ? " · BOT" : ""),
          x + (x > 0 ? -7 : 7),
          y - 6,
        );
      }
      if (Math.abs(q.y - p.y) > 13) {
        r.beginPath();
        r.strokeStyle = color;
        r.moveTo(x, y);
        r.lineTo(x, y + (q.y > p.y ? -8 : 8));
        r.stroke();
      }
    }
    r.beginPath();
    r.moveTo(mx, my - 8);
    r.lineTo(mx - 5, my + 5);
    r.lineTo(mx, my + 2);
    r.lineTo(mx + 5, my + 5);
    r.closePath();
    r.fillStyle = aqua;
    r.fill();
    r.restore();
  }
  function draw({
    p,
    players,
    course,
    camera,
    lock,
    age,
    inside,
    hurt,
    hit,
    boost,
    respawn,
    jump,
  }) {
    const w = innerWidth,
      h = innerHeight,
      mobile = w < 700;
    c.clearRect(0, 0, w, h);
    if (document.body.classList.contains("cinema")) return;
    if (course) {
      if (p.walker)
        p = { ...p, ...p.walker, pitch: 0, yaw: -camera.rotation.y };
      players = players.map((q) => (q.walker ? { ...q, ...q.walker } : q));
    }
    map(p, players, course, lock);
    if (hurt > 0) {
      const shade = c.createRadialGradient(
        w / 2,
        h / 2,
        h * 0.2,
        w / 2,
        h / 2,
        Math.max(h, w) * 0.62,
      );
      shade.addColorStop(0, "#cb341000");
      shade.addColorStop(1, "rgba(255,60,8," + Math.min(0.7, hurt * 2) + ")");
      c.fillStyle = shade;
      c.fillRect(0, 0, w, h);
    }
    if (respawn || course?.cinematic) return;
    const midX = w * 0.5,
      midY = h * 0.5;
    if (boost) {
      c.save();
      c.translate(midX, midY);
      c.strokeStyle = "#dcf7ff65";
      for (let i = 0; i < 80; i++) {
        const angle = i * 2.39,
          l = 0.2 + ((age * 1.35 + i * 0.37) % 1) ** 2 * 0.67;
        const x = Math.cos(angle) * w,
          y = Math.sin(angle) * h;
        c.beginPath();
        c.moveTo(x * l, y * l);
        c.lineTo(x * (l + l * 0.094), y * (l + l * 0.094));
        c.stroke();
      }
      c.restore();
    }
    c.save();
    c.shadowColor = "#020814";
    c.shadowBlur = 4;
    c.textAlign = "center";
    c.font = (mobile ? "11" : "12") + "px Mono";
    const origin = new V(p.x, p.y, p.z),
      f = direction(p);
    const aim = new V(f.x, f.y, f.z);
    let locked = false,
      near = null;
    const items = course ? [...players] : players;
    if (course?.target)
      items.unshift({
        ...course.target,
        id: "gate",
        name: course.target.name || "Gate " + (course.n + 1),
      });
    const labels = [];
    for (const q of items) {
      if (q.id === p.id || q.respawn) continue;
      const diff = new V(q.x, q.y, q.z).sub(origin),
        distance = diff.length();
      if (
        !course &&
        p.sector === "metro" &&
        harborRay(p, diff.clone().normalize(), distance) < distance - 0.1
      )
        continue;
      const angle = aim.angleTo(diff);
      const obj = new V(q.x, q.y, q.z).project(camera);
      const x = (obj.x + 1) * midX,
        y = (1 - obj.y) * midY;
      const isLock = lock === q.id;
      const color =
        q.id === "gate"
          ? "#ffd891"
          : course || isLock
            ? aqua
            : q.bot
              ? orange
              : red;
      const score =
        (isLock ? -50000 : q.id === "gate" ? -15000 : 0) +
        angle * 40 +
        distance;
      const clear =
        obj.z > 0 && obj.z < 1 && x > 30 && x < w - 30 && y > 65 && y < h - 74;
      const el = { x, y, distance, q, isLock, angle, clear, color, score };
      if (!near || score < near.score) near = el;
      if (!clear) continue;
      if (course) {
        const beacon = q.id === "gate";
        if (!beacon && !isLock && distance > 550) continue;
        if (beacon && course.racing && !course.pursuit) {
          if (distance > 80) {
            c.fillStyle = aqua;
            c.fillText(
              Math.round(distance) + " m",
              x,
              Math.min(h - 45, y + 25 + (h * 10) / distance),
            );
          }
          continue;
        }
        if (beacon && distance < 4) continue;
        const u = Math.min(w - 78, Math.max(78, x)),
          v = Math.max(
            88,
            y - Math.min(104, 15 + (h * (q.walker ? 2.45 : 3.3)) / distance),
          );
        if (
          !isLock &&
          labels.some(([a, b]) => Math.abs(u - a) < 102 && Math.abs(v - b) < 25)
        )
          continue;
        labels.push([u, v]);
        c.fillStyle = color;
        c.strokeStyle = color;
        c.fillText(
          q.name + " · " + (q.ping || Math.round(distance) + " m"),
          u,
          v - 6,
        );
        c.beginPath();
        c.moveTo(u - 4, v);
        c.lineTo(u, v + 4);
        c.lineTo(u + 4, v);
        c.stroke();
        continue;
      }
      if (
        angle < 0.205 + Math.atan2(3.5, distance) &&
        distance < RANGE &&
        !q.invuln
      )
        locked = true;
      const s = Math.max(9, Math.min(57, (h * 3.1) / distance));
      const active = isLock || angle < 0.32;
      c.lineWidth = active ? 2 : 1.28;
      c.strokeStyle = color;
      c.beginPath();
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          c.moveTo(x + a * s * 0.53, y + b * s);
          c.lineTo(x + a * s, y + b * s);
          c.lineTo(x + a * s, y + b * s * 0.5);
        }
      c.stroke();
      if (
        !active &&
        labels.some(([u, v]) => Math.abs(u - x) < 104 && Math.abs(v - y) < 49)
      )
        continue;
      labels.push([x, y]);
      if (active || !mobile) {
        c.fillStyle = white;
        c.fillText(q.name + (q.bot ? " · BOT" : ""), x, y - s - 9);
        c.fillStyle = color;
        c.fillRect(x - 18, y + s + 6, (36 * q.shield) / q.maxShield, 2);
        if (active) c.fillText(Math.round(distance) + " m", x, y + s + 23);
      }
    }
    if (near && !near.clear) {
      const to = new V(near.q.x, near.q.y, near.q.z).applyMatrix4(
        camera.matrixWorldInverse,
      );
      const a = Math.atan2(-to.y, to.x),
        rx = Math.cos(a),
        ry = Math.sin(a);
      const d = Math.min((w * 0.38) / Math.abs(rx), (h * 0.29) / Math.abs(ry));
      const x = midX + d * rx,
        y = midY + d * ry;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = near.color;
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-7, -8);
      c.lineTo(-3, 0);
      c.lineTo(-7, 8);
      c.fill();
      c.restore();
      c.fillStyle = white;
      c.fillText(
        near.q.name,
        Math.max(70, Math.min(w - 70, x - 22 * rx)),
        y + 22,
      );
    }
    if (!course) {
      const target = aim.multiplyScalar(81).add(origin).project(camera);
      const x = (target.x + 1) * midX,
        y = (1 - target.y) * midY,
        sz = mobile ? 13 : 19;
      const color = hit > 0 ? "#ffe09b" : locked ? "#ff8557" : white;
      disk(c, x, y, 2, color);
      c.strokeStyle = color;
      c.lineWidth = 1.55;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(
          x,
          y,
          sz,
          (i * Math.PI) / 2 + 0.24,
          ((i + 1) * Math.PI) / 2 - 0.24,
        );
        c.stroke();
        if (hit > 0) {
          const u = Math.cos(0.7854 + i * 1.5708),
            v = Math.sin(0.7854 + i * 1.5708);
          c.beginPath();
          c.moveTo(x + 7 * u, y + 7 * v);
          c.lineTo(x + 14 * u, y + 14 * v);
          c.stroke();
        }
      }
      if (Math.hypot(p.x, p.y, p.z) > 196) {
        c.fillStyle = orange;
        c.fillText("Boundary", x, y - sz - 16);
      }
    }
    c.restore();
  }
  function select(e) {
    const b = radar.getBoundingClientRect();
    if (big) {
      const spot = blips.find(
        (q) =>
          Math.hypot(q.x - e.clientX + b.left, q.y - e.clientY + b.top) < 19,
      );
      if (spot) return spot.id;
    }
  }
  return { draw, select, expand: (v) => (big = v) };
}
