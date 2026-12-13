import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setImmediate as flush } from "node:timers/promises";
import { digest } from "../lib/identity.js";

// The integration suite is opt-in and accepts a local disposable database
// with migrations 001–004 and runtime role grants already applied.
const url = process.env.APOGEE_TEST_DATABASE;
if (url) {
  const local = new URL(url);
  assert.ok(
    ["localhost", "127.0.0.1"].includes(local.hostname) &&
      local.pathname === "/apogee_match_test",
  );
  assert.ok(
    ![...local.searchParams].some(([k, v]) => k !== "host" || v !== "/tmp"),
  );
}
process.env.DATABASE_URL = url || "postgres://localhost:1/apogee_match_test";
const { default: roam } = await import("../api/roam.js");
const origin = "https://0xnikter.github.io";

function pilot() {
  return {
    pilot: randomBytes(24).toString("hex"),
    flight: randomBytes(8).toString("hex"),
    seq: 1,
    planet: "metro",
    ship: 1,
    color: "#16ace1",
    name: "Otter",
    x: 11.84,
    y: 32,
    z: -38012.32,
    yaw: 0.13,
    pitch: -0.3,
    bank: 0.2,
    speed: 41,
    boosting: true,
  };
}
async function send(body, status = 200, from = origin, handler = roam) {
  const response = {
    code: 200,
    setHeader() {},
    end() {},
    status(s) {
      this.code = s;
      return this;
    },
    json(v) {
      this.value = v;
    },
  };
  await handler(
    { method: "POST", headers: { origin: from, host: "example.org" }, body },
    response,
  );
  assert.equal(response.code, status, response.value?.error);
  return response.value;
}

test("CORS, world, identity, sequence and positions validated before storing a presence", async () => {
  const p = pilot();
  await send(p, 403, "https://wrong.example.org");
  await send({ ...p, planet: "@dust" }, 400);
  await send({ ...p, pilot: "guest" }, 400);
  await send({ ...p, seq: 0 }, 400);
  await send({ ...p, x: 1e84 }, 400);
  await send({ ...p, landed: true, walker: { x: 1 } }, 400);
  await send({ ...p, session: "wrong" }, 401);
  await send('{"bad JSON"', 400);
  await send("x".repeat(1601), 413);
});

test("browser sampling, angle wrap, bounded flight prediction, walking, expiry and leave", async (t) => {
  const old = {};
  for (const [k, v] of Object.entries({
    location: { hostname: "localhost" },
    window: { AP_LOCAL_TEST: true },
    document: { hidden: false },
    localStorage: {
      getItem: (key) => (key === "apogee.pilot" ? "f".repeat(48) : null),
    },
  })) {
    old[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { configurable: true, value: v });
  }
  t.after(() => {
    for (const [k, v] of Object.entries(old))
      if (v) Object.defineProperty(globalThis, k, v);
      else delete globalThis[k];
  });
  const { createRoam } = await import("../src/roam.js");
  let now = 1000,
    task = 0,
    packet;
  const timers = new Map(),
    posts = [];
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (fn, ms) => {
    timers.set(++task, { fn, ms });
    return task;
  });
  t.mock.method(globalThis, "clearTimeout", (id) => timers.delete(id));
  t.mock.method(globalThis, "fetch", async (url, request) => {
    assert.equal(url, "/api/roam");
    posts.push(JSON.parse(request.body));
    return { ok: !!packet, json: async () => packet };
  });
  const next = async (delay = 320) => {
    const [id, { fn, ms }] = [...timers][0];
    assert.ok(ms >= 260 && ms <= 360);
    timers.delete(id);
    now += delay;
    await fn();
  };
  const local = { x: 0, y: 25, z: 15, yaw: 0.1, speed: 15 };
  const peer = {
    ...local,
    id: "other",
    name: "Gull",
    yaw: 3.13,
    bank: 0,
    pitch: 0,
    speed: 30,
    t: 1000,
    landed: false,
  };
  packet = { clock: 1100, peers: [peer] };
  const session = createRoam("tide", {
    name: "Pilot",
    color: "#205fac",
    ship: 1,
  });
  assert.equal(session.status(), "connecting");
  assert.deepEqual(session.update(local, 0.016), []);
  await flush();
  assert.equal(session.status(), "connected");
  assert.equal(posts[0].name, "Pilot");
  assert.equal(posts[0].planet, "tide");
  const [first] = session.update(local, 0.016);
  assert.ok(first.z > 17.9 && first.z < 18.1);
  packet = { clock: 1420, peers: [{ ...peer, yaw: -3.13, t: 1320, z: 24 }] };
  await next();
  const [second] = session.update(local, 0.016);
  assert.ok(Math.abs(second.yaw) > 3.1 && second.z > first.z);
  packet = {
    clock: 1740,
    peers: [
      {
        ...peer,
        t: 1640,
        landed: true,
        activeJob: "cargo",
        x: -2310,
        walker: { x: -2300, y: 1, z: 0, yaw: 0.7, speed: 3 },
      },
    ],
  };
  await next();
  const [landed] = session.update(
    {
      ...local,
      landed: true,
      walker: { x: 0, y: 0, z: 4, yaw: 1, speed: 2 },
      activeJob: "rescue",
    },
    0.016,
  );
  assert.equal(landed.x, -2310);
  assert.equal(landed.walker.x, -2300);
  assert.equal(landed.activeJob, "cargo");
  packet = null;
  await next();
  assert.equal(posts.at(-1).walker.speed, 2);
  assert.equal(posts.at(-1).activeJob, "rescue");
  assert.equal(session.status(), "offline");
  now += 4600;
  assert.deepEqual(session.update(local, 0.016), []);
  session.leave();
  session.leave();
  assert.equal(timers.size, 0);
  assert.equal(posts.filter((p) => p.leave).length, 1);
  assert.equal(posts.at(-1).seq, 5);
});

test(
  "shared world packets remain private, isolated and ordered across concurrent clients",
  {
    skip:
      !url &&
      "Set APOGEE_TEST_DATABASE to run local PostgreSQL integration checks.",
  },
  async (t) => {
    const pg = (await import("pg")).default,
      db = new pg.Client({ connectionString: url });
    await db.connect();
    const visitors = Array.from({ length: 40 }, pilot);
    const [a, b, c] = visitors,
      keys = visitors.map((v) => digest(v.pilot).slice(0, 16) + ":" + v.flight);
    const codes = ["@metro", "@dust", "@tide", "@night"];
    t.after(async () => {
      await db.query(
        "UPDATE apogee.matches SET state=convert_to((convert_from(state,'UTF8')::jsonb-$1::text[])::text,'UTF8') WHERE code=ANY($2) AND private AND cardinality(members)=0",
        [keys, codes],
      );
      await db.end();
    });
    await send({ ...a, session: "f".repeat(64) }, 401);
    const idA = digest(a.pilot).slice(0, 16);
    await send(a);
    const bFirst = await send(JSON.stringify(b));
    const peer = bFirst.peers.find((p) => p.id === idA);
    assert.equal(peer.name, a.name);
    for (const key of ["x", "z", "pitch", "speed", "bank", "color", "boosting"])
      assert.equal(peer[key], a[key]);
    for (const key of ["seq", "pilot", "session", "flight"])
      assert.ok(!(key in peer));
    assert.ok(
      !(await send({ ...c, planet: "dust" })).peers.some((v) => v.id === idA),
    );
    const atNight = await send({ ...c, planet: "night" });
    assert.ok(!atNight.peers.some((q) => q.id === idA));
    await send({ ...a, planet: "night" });
    assert.ok(
      (await send({ ...c, planet: "night", seq: 2 })).peers.some(
        (q) => q.id === idA,
      ),
    );
    const walker = { x: 4, y: 3, z: -39012, yaw: 0.4, speed: 2 };
    await send({
      ...a,
      seq: 3,
      landed: true,
      walker,
      activeJob: "rescue",
      channel: 1,
      signal: 5,
      ping: "Ready",
    });
    await send({ ...a, seq: 2, x: -11 });
    const viewer = async (seq) =>
      (await send({ ...b, seq })).peers.find((v) => v.id === idA);
    const landed = await viewer(2);
    assert.equal(landed.x, a.x);
    assert.equal(landed.speed, 0);
    assert.equal(landed.boosting, false);
    assert.equal(landed.activeJob, "rescue");
    assert.deepEqual(landed.walker, walker);
    assert.equal(landed.channel, 1);
    assert.equal(landed.signal, 5);
    assert.equal(landed.ping, "Ready");
    await send({ ...a, leave: true, seq: 5 });
    await send({ ...a, seq: 4 });
    assert.equal(await viewer(3), undefined);
    await send({ ...a, seq: 6, walker, activeJob: "invalid", name: "<svg>" });
    const airborne = await viewer(4);
    assert.equal(airborne.walker, undefined);
    assert.equal(airborne.activeJob, null);
    assert.equal(airborne.name, "Pilot-" + idA.slice(0, 4));
    await db.query(
      "UPDATE apogee.matches SET state=convert_to(jsonb_set(convert_from(state,'UTF8')::jsonb,ARRAY[$1::text,'t'],'0')::text,'UTF8') WHERE code='@metro'",
      [keys[0]],
    );
    assert.equal(await viewer(5), undefined);
    await Promise.all(
      visitors.map((v, i) => send({ ...v, planet: "tide", x: i })),
    );
    const fleet = await send({ ...a, planet: "tide", seq: 2, x: 0 });
    assert.equal(fleet.peers.length, 32);
    assert.deepEqual(
      fleet.peers.map((p) => p.x),
      Array.from({ length: 32 }, (_, i) => i + 1),
    );
    const { rows } = await db.query(
      "SELECT code,private,members,convert_from(state,'UTF8')::jsonb AS records FROM apogee.matches WHERE code=ANY($1)",
      [codes],
    );
    assert.equal(rows.length, codes.length);
    assert.ok(rows.every((r) => r.private && r.members.length === 0));
    const tide = rows.find((r) => r.code === "@tide");
    assert.ok(keys.every((k) => k in tide.records));
    const { default: match } = await import("../api/match.js");
    const listing = await send(
      { pilot: a.pilot, op: "list" },
      200,
      origin,
      match,
    );
    assert.ok(listing.rooms.every((room) => !codes.includes(room.code)));
    for (const room of codes)
      await send({ pilot: a.pilot, op: "join", room }, 400, origin, match);
    // /sync alone maintains player counts. New /roam sessions must never
    // register ghost pilots or update unrelated arena presence.
    const counts = await db.query(
      "SELECT pilot FROM apogee.pilots WHERE pilot=ANY($1)",
      [visitors.map((v) => digest(v.pilot))],
    );
    assert.equal(counts.rowCount, 0);
  },
);
