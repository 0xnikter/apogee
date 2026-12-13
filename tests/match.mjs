import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { digest } from "../lib/identity.js";
import {
  createMatch,
  createPractice,
  addPlayer,
  removePlayer,
  snapshot,
  advance,
  setControl,
  receiveControl,
  direction,
  predict,
  stats,
  controlOf,
  configOf,
  GOAL,
  ROUND_MS,
  CORE,
  HULL,
  RADIUS,
  STEP_MS,
} from "../lib/matchPhysics.js";

const start = 1_800_000_000_000;

function fixture(n = 2) {
  const g = createMatch("ABC123", false, start, 0.123);
  const humans = Array.from({ length: n }, (_, i) =>
    addPlayer(g, "human" + i, { name: "Pilot " + i }),
  );
  return { g, humans };
}
function stage(g, [a, b], offset = 50) {
  for (const p of g.players) {
    Object.assign(p, { respawn: g.clock + 10000 });
  }
  for (const [i, p] of [a, b].entries())
    Object.assign(p, {
      x: 0,
      y: 0,
      z: 165 - i * offset,
      speed: 30,
      pitch: 0,
      yaw: i * Math.PI,
      invuln: 0,
      respawn: 0,
      control: controlOf(),
      damaged: g.clock,
      seen: g.clock,
    });
}

test("prediction and flight controls use right-handed Three.js axes and tune ship tradeoffs", () => {
  const {
    humans: [pilot],
  } = fixture();
  assert.deepEqual(stats(), { speed: 35, turn: 2.05, shield: 100 });
  assert.equal(stats(1, "speed").speed, 47);
  assert.equal(stats(1, "turn").turn, 2.7);
  assert.equal(stats(2, "shield").shield, 155);
  assert.deepEqual(
    controlOf({
      yaw: 100,
      pitch: -50,
      throttle: Infinity,
      fire: 1,
      boost: false,
    }),
    {
      yaw: 1,
      pitch: -1,
      throttle: 0.57,
      fire: false,
      boost: false,
    },
  );
  assert.deepEqual(
    configOf({ ship: "2", name: "<svg>", tune: "__proto__", color: "red" }),
    {
      ship: 0,
      name: "",
      tune: "balanced",
      color: "#ff682f",
    },
  );
  Object.assign(pilot, { x: 60, y: 0, z: 0, pitch: 0, yaw: 0 });
  predict(pilot, { yaw: 0.5, pitch: 0.5, boost: true }, 0.5);
  assert.ok(pilot.x > 60 && pilot.y > 0 && pilot.z < 0 && pilot.energy < 100);
  Object.assign(pilot, { x: 0, y: 0, z: HULL - RADIUS, pitch: 0, yaw: 0 });
  predict(pilot, { throttle: 1 }, 0.05);
  assert.ok(Math.hypot(pilot.x, pilot.y, pilot.z) <= RADIUS - HULL + 1e-6);
  assert.ok(
    Math.abs(pilot.yaw) < 0.2,
    "boundary recovery never flips the view",
  );
  for (let i = 0; i < 100; i++) predict(pilot, { throttle: 0.57 }, 0.025);
  assert.ok(Math.hypot(pilot.x, pilot.y, pilot.z) < RADIUS - 10);
});

test("rooms welcome solo pilots and remove bots as humans join, reclaiming slots after departures", () => {
  const { g } = fixture(1);
  assert.equal(g.players.filter((p) => p.bot).length, 4);
  for (let i = 1; i < 8; i++) {
    addPlayer(g, "human" + i, {});
    assert.equal(g.players.length, Math.max(i + 1, 5));
  }
  assert.equal(addPlayer(g, "ninth", {}), null);
  assert.equal(addPlayer(g, "human0", {}), g.players[0]);
  assert.equal(g.players.filter((p) => p.bot).length, 0);
  for (let i = 7; i > 0; i--) removePlayer(g, "human" + i);
  assert.equal(g.players.length, 5);
  removePlayer(g, "human0");
  assert.equal(g.players.length, 0);
});

test("physical rams explode both ships, score once, and respawn with protection", () => {
  const { g, humans } = fixture();
  stage(g, humans, HULL * 2 + 0.1);
  const awards = advance(g, start + STEP_MS);
  assert.deepEqual(awards, { human0: 20, human1: 20 });
  assert.equal(g.events.filter((e) => e.reason === "ram").length, 2);
  for (const p of humans)
    assert.ok(p.respawn > g.clock && p.shield === 0 && p.deaths === 1);
  assert.deepEqual(advance(g, g.clock + 2400), {});
  for (const p of humans)
    assert.ok(!p.respawn && p.invuln > g.clock && p.shield === p.maxShield);
});

test("pulse protection does not allow pilots to ram through each other", () => {
  const { g, humans } = fixture();
  stage(g, humans, 30);
  for (const p of humans) {
    p.invuln = start + 2000;
    setControl(p, { throttle: 1, fire: true }, start);
  }
  advance(g, start + 250);
  assert.ok(humans.every((p) => !p.respawn && p.shield === p.maxShield));
  advance(g, start + 600);
  assert.equal(g.events.filter((e) => e.reason === "ram").length, 2);
  assert.ok(humans.every((p) => p.respawn && p.invuln > g.clock));
});
test("the fortress blocks pulses and destroys an incoming ship even with spawn protection", () => {
  const { g, humans } = fixture();
  stage(g, humans);
  const [a, b] = humans;
  a.z = 48;
  b.z = -48;
  setControl(a, { fire: true }, g.clock);
  advance(g, g.clock + STEP_MS);
  assert.equal(b.shield, b.maxShield);
  const ray = g.events.at(-1);
  assert.ok(
    ray.type === "pulse" && ray.reason === "fortress" && ray.ez === CORE,
  );
  a.z = CORE + HULL + 0.01;
  a.invuln = g.clock + 1000;
  advance(g, g.clock + STEP_MS);
  assert.equal(g.events.at(-1).reason, "fortress");
  assert.equal(a.deaths, 1);
});

test("pulse elimination wins immediately and awards once, then starts a fresh timed round", () => {
  const { g, humans } = fixture();
  stage(g, humans);
  const [a, b] = humans;
  a.kills = GOAL - 1;
  b.shield = 10;
  setControl(a, { fire: true }, g.clock);
  assert.deepEqual(advance(g, g.clock + STEP_MS), { human0: 70 });
  assert.equal(g.winner, a.id);
  assert.equal(g.events.at(-1).reason, "pulse");
  assert.deepEqual(advance(g, g.restart), {});
  assert.equal(g.round, 2);
  assert.equal(g.ends - g.clock, ROUND_MS);
  assert.equal(g.winner, null);
  assert.equal(a.kills, 0);
  b.kills = 4;
  g.ends = g.clock + STEP_MS;
  assert.deepEqual(advance(g, g.ends), { human1: 50 });
  assert.equal(g.winner, b.id);
});

test("client packets omit server/private data, include expiring events and match bot practice", () => {
  const {
    g,
    humans: [a],
  } = fixture(1);
  a.owner = "secret";
  a.xp = 987;
  const client = snapshot(g, a.id, 987);
  assert.ok(!JSON.stringify(client).includes("secret"));
  assert.ok(client.players.every((p) => !("control" in p) && !("xp" in p)));
  assert.equal(client.xp, 987);
  assert.equal(client.sector, "orbit");
  advance(g, g.clock + 2100);
  assert.ok(g.events.every((e) => e.t > start));
  const play = createPractice({ sector: "mars" }, start);
  const first = play({ fire: true }, start + 50);
  const resumed = play({}, start + 500000);
  assert.ok(first.events.some((e) => e.type === "pulse"));
  assert.equal(resumed.sector, "mars");
  assert.equal(resumed.players.length, 5);
  assert.equal(resumed.round, 1);
});

test("a second human opens in view, clear of the fortress, with no forced ram", () => {
  const {
    g,
    humans: [a, b],
  } = fixture();
  for (const [p, q] of [
    [a, b],
    [b, a],
  ]) {
    const f = direction(p);
    const length = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    assert.ok(length > 130);
    assert.ok(
      (f.x * (q.x - p.x) + f.y * (q.y - p.y) + f.z * (q.z - p.z)) / length >
        0.94,
    );
  }
  for (let step = 0; step < 25; step++) {
    for (const p of [a, b]) setControl(p, { throttle: 0.48 }, g.clock);
    advance(g, g.clock + 190);
  }
  assert.equal(a.deaths + b.deaths, 0);
});
test("same-packet pulses and buffered inputs respect cooldown even under repeated polling", () => {
  const { g, humans } = fixture();
  const [a, b] = humans;
  stage(g, humans, 80);
  const fire = (value) => receiveControl(g, a, { fire: value }, g.clock, {});
  fire(true);
  assert.equal(g.events.at(-1).target, b.id);
  assert.equal(b.shield, 88);
  fire(true);
  assert.equal(b.shield, 88);
  fire(false);
  advance(g, g.clock + 100);
  fire(true);
  fire(false);
  advance(g, g.clock + 200);
  assert.equal(b.shield, 88);
  advance(g, g.clock + 100);
  assert.equal(b.shield, 76);
  advance(g, g.clock + 350);
  assert.equal(b.shield, 76);
});

// Use a disposable local database named apogee_match_test with migrations
// 001–005 and the runtime grants applied. No external URL is accepted.
const url = process.env.APOGEE_TEST_DATABASE;
test(
  "parallel joins, sectors, invitations, XP transactions, guest isolation and validation",
  {
    skip:
      !url &&
      "Set APOGEE_TEST_DATABASE for the local PostgreSQL integration test.",
  },
  async (t) => {
    const local = new URL(url);
    assert.ok(
      ["localhost", "127.0.0.1"].includes(local.hostname) &&
        local.pathname === "/apogee_match_test",
    );
    assert.ok(
      ![...local.searchParams].some(
        ([key, value]) => key !== "host" || value !== "/tmp",
      ),
    );
    process.env.DATABASE_URL = url;
    const pg = (await import("pg")).default;
    const db = new pg.Client({ connectionString: url });
    await db.connect();
    const rooms = new Set();
    t.after(async () => {
      await db.query("DELETE FROM apogee.matches WHERE code=ANY($1)", [
        Array.from(rooms),
      ]);
      await db.end();
    });
    const { default: match } = await import("../api/match.js");
    const ask = async (
      body,
      status = 200,
      origin = "https://0xnikter.github.io",
      handler = match,
    ) => {
      const incoming = {
        method: "POST",
        headers: { origin, host: "example.org" },
        body,
      };
      const outgoing = {
        setHeader() {},
        end() {},
        status(n) {
          this.statusCode = n;
          return this;
        },
        json(data) {
          this.body = data;
        },
      };
      await handler(incoming, outgoing);
      assert.equal(
        outgoing.statusCode,
        status,
        JSON.stringify(outgoing.body?.error),
      );
      if (outgoing.body?.room) rooms.add(outgoing.body.room);
      return outgoing.body;
    };
    const ids = Array.from({ length: 12 }, () =>
      randomBytes(24).toString("hex"),
    );
    const join = (i, extra = {}, status = 200) =>
      ask({ op: "join", pilot: ids[i], ...extra }, status);
    await ask(
      { op: "join", pilot: ids[1] },
      403,
      "https://unauthorized.example.org",
    );
    await ask({ op: "join", pilot: "x" }, 400);
    await join(1, { room: "bad code" }, 400);
    await join(1, { session: "f".repeat(64) }, 401);
    const quay = await join(0, { sector: "metro", ship: 2, skin: 4 });
    const second = await join(1, { sector: "metro", ship: 1, skin: 5 });
    assert.equal(quay.sector, "metro");
    assert.equal(quay.room, second.room);
    assert.ok(second.players.every((q) => q.sector === "metro"));
    assert.deepEqual(
      second.players
        .filter((p) => !p.bot)
        .map((p) => p.skin)
        .sort(),
      [4, 5],
    );
    for (const n of [0, 1])
      await ask({ op: "leave", pilot: ids[n], room: quay.room });
    const publicRoom = await Promise.all(
      ids.slice(0, 8).map((_, i) => join(i, { sector: "mars", ship: 1 })),
    );
    const room = publicRoom[0].room;
    assert.ok(
      publicRoom.every(
        (m) => m.room === room && m.sector === "mars" && !m.private,
      ),
    );
    const full = await join(0, { sector: "mars", ship: 2 });
    assert.equal(full.room, room);
    assert.equal(full.players.length, 8);
    assert.equal(full.players.find((p) => p.id === full.self).ship, 1);
    assert.ok(full.players.every((p) => !p.bot));
    assert.notEqual((await join(8, { sector: "mars" })).room, room);
    await join(8, { room }, 409);
    await ask({ op: "tick", pilot: ids[8], room }, 404);
    await ask({ op: "leave", pilot: ids[0], room });
    assert.equal((await join(9, { sector: "mars" })).room, room);
    const other = await join(0, { sector: "eclipse" });
    assert.notEqual(other.room, room);
    const invite = await join(10, { sector: "eclipse", room: "new" });
    assert.notEqual(invite.room, other.room);
    assert.ok(invite.private);
    const guest = await join(11, {
      room: invite.room.toLowerCase(),
      name: "Rook",
    });
    assert.equal(guest.room, invite.room);
    assert.equal(guest.sector, "eclipse");
    // Stage a real kill one point from victory. Simultaneous retries must commit
    // a single XP delta, regardless of which request obtains the row lock first.
    const state = await db.query(
      "SELECT state FROM apogee.matches WHERE code=$1",
      [invite.room],
    );
    const game = JSON.parse(inflateRawSync(state.rows[0].state));
    const pair = [invite.self, guest.self].map((id) =>
      game.players.find((p) => p.id === id),
    );
    game.clock = Date.now() - 50;
    stage(game, pair);
    pair[0].kills = GOAL - 1;
    pair[0].control.fire = true;
    pair[1].shield = 5;
    await db.query("UPDATE apogee.matches SET state=$2 WHERE code=$1", [
      invite.room,
      deflateRawSync(JSON.stringify(game)),
    ]);
    const results = await Promise.all(
      [0, 1, 2].map(() =>
        ask({ op: "tick", pilot: ids[10], room: invite.room }),
      ),
    );
    assert.ok(results.every((m) => m.winner === invite.self && m.xp === 70));
    const points = await db.query(
      "SELECT xp FROM apogee.pilots WHERE pilot=$1",
      [digest(ids[10])],
    );
    assert.equal(points.rows[0].xp, 70);
    await ask({ op: "leave", pilot: ids[10], room: invite.room });
    await ask({ op: "leave", pilot: ids[10], room: invite.room });
    await ask({ op: "tick", pilot: ids[10], room: invite.room }, 404);
    await t.test(
      "race starts and finishes are bound to course, ship, elapsed time and pilot",
      async () => {
        const { default: sync } = await import("../api/sync.js");
        const lap = (i, body) =>
          ask(
            {
              pilot: ids[i],
              play: true,
              target: "dust",
              ship: 2,
              z: -1698,
              ...body,
            },
            200,
            undefined,
            sync,
          );
        const startLap = async (i, ship = 2) => {
          await lap(i, { race: "start", ship });
          await db.query(
            "UPDATE apogee.race_scores SET started=now()-interval '25 seconds' WHERE pilot=$1 AND target='dust'",
            [digest(ids[i])],
          );
        };
        try {
          const finish = { race: "finish", ms: 24500 };
          assert.equal((await lap(0, finish)).accepted, false);
          const first = await lap(0, { race: "start" });
          assert.equal(first.personal, null);
          assert.equal((await lap(0, finish)).accepted, false);
          await startLap(0);
          assert.equal(
            (await lap(0, { ...finish, ms: 17000 })).accepted,
            false,
          );
          assert.equal(
            (await lap(0, { ...finish, target: "tide" })).accepted,
            false,
          );
          assert.equal(
            (await lap(0, { ...finish, target: "moon" })).best,
            undefined,
          );
          assert.equal((await lap(0, { ...finish, ship: 1 })).accepted, false);
          const done = await lap(0, finish);
          assert.equal(done.accepted, true);
          assert.equal(done.personal, 24500);
          assert.equal((await lap(0, finish)).accepted, false);
          await startLap(0, 1);
          assert.equal(
            (await lap(0, { ...finish, ms: 28600, ship: 1 })).personal,
            24500,
          );
          for (let i = 1; i <= 5; i++) {
            await startLap(i);
            await lap(i, { ...finish, ms: 25000 + i * 500 });
          }
          const board = await lap(0, {});
          assert.equal(board.best.length, 5);
          assert.deepEqual(board.best[0], {
            name: "Pilot-" + digest(ids[0]).slice(0, 4),
            ms: 24500,
            ship: 2,
          });
          assert.ok(board.peers.some((p) => p.z === -1698));
        } finally {
          await db.query(
            "UPDATE apogee.race_scores SET best_ms=null WHERE pilot=ANY($1)",
            [ids.map(digest)],
          );
        }
      },
    );
  },
);

test("every pilot sees the same flight skins, without changing the class", () => {
  const match = createMatch("ABC123", false, start, 0.13);
  const ships = [0, 2, 1, 1];
  for (const [i, ship] of ships.entries())
    addPlayer(match, "flier" + i, { name: "Ace" + i, ship, skin: 3 + i });
  for (const i of ships.keys()) {
    const frame = snapshot(match, "flier" + i, 0);
    for (const [j, ship] of ships.entries()) {
      const other = frame.players.find((p) => p.id === "flier" + j);
      assert.equal(other.ship, ship);
      assert.equal(other.skin, 3 + j);
      assert.equal(other.maxShield, stats(ship).shield);
    }
  }
  for (const skin of [3, 4, 5, 6, "3", 0, -1, 50, null, {}]) {
    const ship = skin === 3 ? 1 : 0;
    assert.equal(configOf({ ship, skin }).skin, undefined);
  }
});
