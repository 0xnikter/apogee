import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { newLive, liveUpdate, liveInfo, SLOT } from "../lib/live.js";
import { ABSENT_MS } from "../lib/matchPhysics.js";
function send(g, i, op, at, extra = {}) {
  return liveUpdate(
    g,
    "pilot" + i,
    {
      op: "live_" + op,
      visit: "tab" + i,
      name: "Pilot " + i,
      round: g.round,
      ...extra,
    },
    at,
  );
}
function group(total) {
  const g = newLive(1000);
  for (let i = 0; i < total; i++) send(g, i, "join", 1000);
  return g;
}
test("a fifth pilot can watch, cannot send controls and moves up on exit", () => {
  const g = group(6);
  const before = structuredClone(g.players);
  assert.equal(g.players.length, 4);
  assert.ok(g.players.every((p) => !p.bot));
  const watch = send(g, 9, "watch", 1000, { control: { fire: true } });
  assert.equal(watch.live.role, "viewer");
  assert.equal(watch.self, null);
  const last = send(g, 5, "tick", 1000, {
    control: { fire: true, boost: true },
  });
  assert.equal(last.live.position, 2);
  assert.equal(last.self, null);
  assert.deepEqual(g.players, before);
  assert.equal(g.line.length, 6);
  assert.ok(!JSON.stringify(last).includes("tab5"));
  send(g, 2, "leave", 1000);
  assert.equal(liveInfo(g, "pilot4").role, "pilot");
  assert.equal(liveInfo(g, "pilot5").position, 1);
  assert.equal(send(g, 4, "tick", 1100).self, "pilot4");
  assert.equal(send(g, 2, "tick", 1100).status, 409);
});
test("rejoin in a second tab preserves position, superseded tabs cannot evict the current one", () => {
  const g = group(6);
  const tab = send(g, 4, "join", 1100, { visit: "second" });
  assert.equal(tab.live.position, 1);
  assert.equal(send(g, 4, "tick", 1200).status, 409);
  send(g, 4, "leave", 1200);
  assert.equal(g.line.length, 6);
  send(g, 4, "leave", 1300, { visit: "second" });
  assert.equal(liveInfo(g, "pilot5").position, 1);
});
test("round rotation prioritizes the queue and moves the longest-serving pilot to the back", () => {
  const g = group(6);
  g.restart = g.clock + 250;
  const next = send(g, 0, "tick", 1250, { control: { fire: true } });
  assert.equal(next.live.position, 1);
  assert.equal(next.round, 2);
  assert.deepEqual(
    g.line.map((v) => v.id),
    [2, 3, 4, 5, 0, 1].map((n) => "pilot" + n),
  );
  assert.equal(next.players.length, 4);
  assert.equal(next.self, null);
});
test("expired pilots and absent spectators both give up their positions", () => {
  const g = group(7);
  for (const i of [1, 2, 3, 5, 6]) send(g, i, "tick", 2000);
  const fifth = send(g, 5, "tick", 1000 + ABSENT_MS);
  assert.equal(fifth.self, "pilot5");
  assert.equal(fifth.live.waiting, 1);
  assert.equal(send(g, 6, "tick", 1000 + ABSENT_MS).live.position, 1);
  assert.equal(send(g, 5, "watch", 1000 + ABSENT_MS * 2).status, 404);
});
const url = process.env.APOGEE_TEST_DATABASE;
test(
  "parallel arrivals share four seats and the queue stays isolated from matchmaking",
  { skip: !url },
  async (t) => {
    const local = new URL(url);
    assert.ok(
      ["localhost", "127.0.0.1"].includes(local.hostname) &&
        local.pathname === "/apogee_match_test" &&
        !local.search,
    );
    process.env.DATABASE_URL = url;
    const pg = (await import("pg")).default,
      db = new pg.Client({ connectionString: url });
    await db.connect();
    const clear = () =>
      db.query("DELETE FROM apogee.matches WHERE code=$1", [SLOT]);
    t.after(async () => {
      await clear();
      await db.end();
    });
    await clear();
    const { default: match } = await import("../api/match.js");
    const visitors = Array.from({ length: 10 }, (_, i) => ({
      pilot: randomBytes(24).toString("hex"),
      visit: randomBytes(12).toString("hex"),
      name: "Seat " + i,
    }));
    async function request(i, op) {
      const res = {
        setHeader() {},
        end() {},
        status(code) {
          this.code = code;
          return this;
        },
        json(body) {
          this.body = body;
        },
      };
      await match(
        {
          method: "POST",
          headers: { origin: "https://0xnikter.github.io" },
          body: { ...visitors[i], op },
        },
        res,
      );
      assert.equal(res.code || 200, 200);
      return res.body;
    }
    const result = await Promise.all(
      visitors.map((_, i) => request(i, "live_join")),
    );
    assert.equal(result.filter((v) => v.self).length, 4);
    assert.deepEqual(
      result
        .filter((v) => !v.self)
        .map((v) => v.live.position)
        .sort(),
      [1, 2, 3, 4, 5, 6],
    );
    const first = result.findIndex((v) => v.live.position === 1);
    const pilot = result.findIndex((v) => v.self);
    await request(pilot, "live_leave");
    const next = await request(first, "live_tick");
    assert.ok(next.self);
    assert.equal(next.live.waiting, 5);
    assert.equal((await request(pilot, "live_watch")).live.role, "viewer");
    assert.ok(
      !(await request(pilot, "list")).rooms.some((v) => v.code === SLOT),
    );
  },
);
