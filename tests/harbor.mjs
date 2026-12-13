import test from "node:test";
import assert from "node:assert/strict";
import {
  createMatch,
  sectorOf,
  addPlayer,
  setControl,
  receiveControl,
  snapshot,
  advance,
  direction,
  predict,
  RADIUS,
  HULL,
  STEP_MS,
  createPractice,
} from "../lib/matchPhysics.js";
import { towers, ceiling, harborRay } from "../lib/harbor.js";

const start = 1700000000000;
function match(n = 1, seed = 0.2) {
  const g = createMatch("DOCK", false, start, seed, "metro");
  const crew = Array.from({ length: n }, (_, i) =>
    addPlayer(g, "guest" + i, { ship: i % 3 }),
  );
  return { g, crew };
}
const close = (x, y) =>
  assert.ok(Math.abs(x - y) < 1e-6, `${x} differs from ${y}`);

test("Meridian uses the shared harbor map without changing legacy room defaults", () => {
  assert.equal(createMatch("BASE", true).sector, "orbit");
  assert.equal(sectorOf("unknown"), "orbit");
  assert.equal(sectorOf("metro"), "metro");
  const s = createPractice({ sector: "metro" }, start)({}, start);
  assert.equal(s.sector, "metro");
  assert(s.players.every((q) => q.sector === "metro"));
  const pilot = s.players[0];
  assert(Math.abs(pilot.x) < 10 && pilot.z >= 140 && pilot.z <= 160);
  assert(
    pilot.y >= 24 && pilot.y <= 36 && pilot.yaw === 0 && pilot.pitch === 0,
  );
  assert(towers.length >= 10 && towers.length <= 14);
  for (const t of towers) {
    assert(Math.abs(t.x) - t.w > 34 && t.top < ceiling);
    assert(Math.hypot(Math.abs(t.x) + t.w, Math.abs(t.z) + t.d) < RADIUS);
    close(
      harborRay({ x: t.x, y: 150, z: t.z }, { x: 0, y: -1, z: 0 }, 160),
      150 - t.top,
    );
  }
  close(
    harborRay({ x: 0, y: 8, z: 173 }, { x: 0, y: 0, z: -1 }, 340, HULL),
    340,
  );
});

test("one to eight pilots have safe opening passes and an oncoming rival", () => {
  for (let n = 1; n <= 8; n++) {
    const { g, crew } = match(n, n / 9);
    const rival = n === 1 ? g.players.find((q) => q.id === "bot0") : crew[1];
    assert(rival.z < crew[0].z && direction(rival).z > 0.99);
    for (const q of g.players)
      close(harborRay(q, direction(q), 100, HULL), 100);
    for (let i = 0; i < 50; i++) {
      for (const p of crew) setControl(p, { throttle: 0.57 }, g.clock);
      advance(g, g.clock + 100);
      assert(crew.every((q) => !q.respawn));
    }
    assert(crew[0].z < 65);
    close(crew[0].y, 29);
  }
});

test("assisted shots cannot reach through towers and can pass above a roof", () => {
  const shoot = (x1, x2, y, pitch = 0) => {
    const {
      g,
      crew: [a, b],
    } = match(2);
    g.players = [a, b];
    Object.assign(a, { x: x1, y, z: 138, pitch, yaw: 0, invuln: 0 });
    Object.assign(b, { x: x2, y, z: 58, invuln: 0 });
    receiveControl(g, a, { fire: true }, g.clock, {});
    return g.events.at(-1);
  };
  const wall = shoot(57, 57, 20);
  assert.equal(wall.reason, "tower");
  assert.equal(wall.ez, 107);
  assert.equal(wall.target, null);
  assert.equal(shoot(38, 55, 20).target, null);
  assert.equal(shoot(57, 57, 49).target, "guest1");
  assert.equal(shoot(0, 0, 20).target, "guest1");
  const water = shoot(0, 0, 20, -0.7);
  assert.equal(water.reason, "water");
  close(water.ey, 0);
});

test("prediction stops at the same facade or water surface as the server, even on boost", () => {
  for (const [reason, x, y, z, pitch] of [
    ["tower", 57, 27, 111, 0],
    ["water", 0, 4, 91, -1],
    ["tower", 57, 49, 94, -1],
  ]) {
    const {
      g,
      crew: [p],
    } = match();
    g.players = [p];
    Object.assign(p, { x, y, z, pitch, speed: 70 });
    const client = snapshot(g, p.id, 0).players[0];
    const control = { throttle: 1, boost: true, pitch: pitch < 0 ? -1 : 0 };
    predict(client, control, 0.25);
    setControl(p, control, g.clock);
    advance(g, g.clock + STEP_MS);
    assert.equal(g.events.at(-1).reason, reason);
    assert(p.respawn > g.clock);
    for (const axis of ["x", "y", "z"]) close(client[axis], p[axis]);
    advance(g, p.respawn);
    assert(!p.respawn && p.shield === p.maxShield && p.invuln > g.clock);
    close(harborRay(p, direction(p), 95, HULL), 95);
  }
});

test("a high horizontal turn preserves altitude and the cylindrical boundary turns gradually", () => {
  const {
    g,
    crew: [p],
  } = match();
  Object.assign(p, { x: 0, y: 139, z: -193, yaw: 0, pitch: 0 });
  const q = snapshot(g, p.id, 0).players[0];
  for (let i = 0; i < 30; i++) {
    const prev = q.yaw;
    predict(q, { yaw: 0.25, throttle: 0.76 }, 0.1);
    const diff = Math.atan2(Math.sin(q.yaw - prev), Math.cos(q.yaw - prev));
    assert(diff >= 0 && diff < 0.3);
    close(q.y, 139);
    assert(Math.hypot(q.x, q.z) <= RADIUS - HULL + 1e-6);
  }
  Object.assign(q, { x: 0, y: 149, z: 60, pitch: 1.2, yaw: 0 });
  predict(q, { pitch: 1, boost: true }, 0.5);
  assert(q.y <= ceiling - HULL);
});

test("bots break off a close pass, avoid terrain and engage rivals throughout a round", () => {
  const {
    g,
    crew: [p],
  } = match(1, 0);
  const last = new Map();
  let after = 0,
    hits = 0,
    crashes = 0,
    slow = 0;
  for (let i = 0; i < 1800 && !g.restart; i++) {
    setControl(p, { fire: true, throttle: 0.57 }, g.clock);
    advance(g, g.clock + 100);
    for (const e of g.events) {
      if (e.id <= after) continue;
      after = e.id;
      if (e.reason === "hit" && e.source.startsWith("bot")) hits++;
      if (
        e.type === "boom" &&
        ["tower", "water"].includes(e.reason) &&
        e.target.startsWith("bot")
      )
        crashes++;
    }
    if (i % 50) continue;
    for (const q of g.players) {
      if (!q.bot || q.respawn) continue;
      const prev = last.get(q.id);
      if (
        prev &&
        prev.deaths === q.deaths &&
        Math.hypot(prev.x - q.x, prev.y - q.y, prev.z - q.z) < 5
      )
        slow++;
      last.set(q.id, { ...q });
    }
  }
  assert(hits > 40);
  assert(crashes <= 4);
  assert(slow <= 4);
});
