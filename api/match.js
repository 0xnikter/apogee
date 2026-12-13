import {
  CAPACITY,
  SLOT,
  newLive,
  liveUpdate,
  liveFrame,
  previewLive,
} from "../lib/live.js";
import { randomInt } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import { digest, resolveSession } from "../lib/identity.js";
import {
  createMatch,
  addPlayer,
  removePlayer,
  advance,
  snapshot,
  receiveControl,
  MAX_PILOTS,
  ABSENT_MS,
  sectorOf,
} from "../lib/matchPhysics.js";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 4,
  connectionTimeoutMillis: 8500,
  idleTimeoutMillis: 6000,
  enableChannelBinding: true,
});
pool.on("error", () => {});
attachDatabasePool(pool);

const origin = "https://0xnikter.github.io";
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const roomKey = () =>
  Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
const pack = (g) => deflateRawSync(JSON.stringify(g), { level: 1 });
const unpack = (row) =>
  JSON.parse(inflateRawSync(row.state, { maxOutputLength: 131072 }).toString());
const humans = (g) => g.players.filter((p) => !p.bot);

class MatchError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function newGame(db, isPrivate, now, sector) {
  for (let i = 0; i < 5; i++) {
    const game = createMatch(roomKey(), isPrivate, now, undefined, sector);
    const result = await db.query(
      "INSERT INTO apogee.matches(code,private,members,state,sector) VALUES($1,$2,'{}',$3,$4) ON CONFLICT DO NOTHING",
      [game.room, isPrivate, pack(game), sector],
    );
    if (result.rowCount) return game;
  }
  throw new MatchError(503, "Try matchmaking again.");
}

async function store(db, g, awards = {}, player = null, joining = false) {
  const pilots = humans(g);
  const changes = pilots
    .filter((p) => awards[p.id])
    .map((p) => ({ pilot: p.owner, amount: awards[p.id] }));
  // Persist the packet and any new XP in the same transaction. Input retries
  // re-read the advanced game and cannot award the same kill twice.
  const touch = player && (joining || g.clock - (player.lastTouch || 0) > 5000);
  if (touch) player.lastTouch = g.clock;
  const members = pilots.map((p) => p.owner);
  let sql =
    "UPDATE apogee.matches SET touched=clock_timestamp(),members=$2,state=$3 WHERE code=$1";
  if (!changes.length && !touch) {
    await db.query(sql, [g.room, members, pack(g)]);
    return;
  }
  // A joining player may not have a pilots record yet.
  if (joining) {
    const row = await db.query(
      `INSERT INTO apogee.pilots AS p(pilot,seen,target,ship,x,y,z,available)
       VALUES($1,clock_timestamp(),'match',$2,0,0,0,false)
       ON CONFLICT(pilot) DO UPDATE SET seen=clock_timestamp(),target='match',ship=excluded.ship,
        x=0,y=0,z=0,available=false,invite=null,until_at=null
       WHERE p.arena->>'result' IS DISTINCT FROM 'live' OR p.seen<now()-interval '20 seconds'
       RETURNING xp`,
      [player.owner, player.ship],
    );
    if (!row.rowCount)
      throw new MatchError(409, "Finish the current duel first.");
    player.xp = row.rows[0].xp;
  }
  if (
    touch &&
    !joining &&
    !changes.some((change) => change.pilot === player.owner)
  )
    changes.push({ pilot: player.owner, amount: 0 });
  if (changes.length) {
    const updated = await db.query(
      `WITH points AS (
        SELECT pilot::char(64) AS pilot,amount
        FROM jsonb_to_recordset($1::jsonb) AS score(pilot text,amount int)
      )
      UPDATE apogee.pilots AS p SET
        xp=p.xp+points.amount,
        seen=CASE WHEN p.pilot=$2 THEN clock_timestamp() ELSE p.seen END
      FROM points WHERE p.pilot=points.pilot
      RETURNING p.pilot,p.xp`,
      [JSON.stringify(changes), touch ? player.owner : null],
    );
    for (const row of updated.rows) {
      const p = pilots.find((p) => p.owner === row.pilot);
      if (p) p.xp = row.xp;
    }
  }
  await db.query(sql, [g.room, members, pack(g)]);
}

async function enter(db, pilot, requested, body, registered) {
  // Transaction-scoped, so pooled connections release this immediately at
  // commit. Only joins queue here. Normal movement locks its own room.
  await db.query("SELECT pg_advisory_xact_lock(17747211, 870039)");
  await db.query(
    "DELETE FROM apogee.matches WHERE touched<now()-interval '3 hours'",
  );
  const {
    rows: [current],
  } = await db.query(
    "SELECT * FROM apogee.matches WHERE members @> ARRAY[$1::text] LIMIT 1 FOR UPDATE",
    [pilot],
  );
  const sector = sectorOf(body.sector);
  let game,
    awards = {},
    now = Date.now();
  if (current) {
    const previous = unpack(current);
    const accrued = advance(previous, now);
    if (
      requested === previous.room ||
      (!requested &&
        !previous.private &&
        previous.sector === sector &&
        previous.players.length)
    ) {
      game = previous;
      awards = accrued;
    } else {
      // The old record is restored on rollback if the requested room is full.
      removePlayer(previous, pilot.slice(0, 16));
      await store(db, previous, accrued);
    }
  }
  if (!game && requested !== "new") {
    const {
      rows: [row],
    } = requested
      ? await db.query(
          "SELECT * FROM apogee.matches WHERE code=$1 FOR UPDATE",
          [requested],
        )
      : await db.query(
          `SELECT * FROM apogee.matches WHERE NOT private AND sector=$2
          AND touched>now()-interval '14 seconds'
          AND cardinality(members) BETWEEN 1 AND $1
         ORDER BY cardinality(members) DESC,touched DESC LIMIT 1 FOR UPDATE`,
          [MAX_PILOTS - 1, sector],
        );
    if (row) {
      game = unpack(row);
      now = Date.now();
      awards = advance(game, now);
    } else if (requested) throw new MatchError(404, "Room not found.");
  }
  if (!game) game = await newGame(db, requested === "new", now, sector);
  else if (!game.players.length)
    game = createMatch(game.room, game.private, now, undefined, game.sector);
  const id = pilot.slice(0, 16);
  const me = addPlayer(game, id, body, now);
  if (!me) throw new MatchError(409, "Room full. Choose another room.");
  me.owner = pilot;
  me.registered = registered;
  await store(db, game, awards, me, true);
  return snapshot(game, id, me.xp);
}

async function step(db, pilot, room, body) {
  const {
    rows: [row],
  } = await db.query(
    "SELECT state FROM apogee.matches WHERE code=$1 AND members @> ARRAY[$2::text] FOR UPDATE",
    [room, pilot],
  );
  if (!row) {
    if (body.op === "leave") return { left: true };
    throw new MatchError(404, "Rejoin the room.");
  }
  const game = unpack(row);
  const now = Math.max(game.clock, Date.now());
  const me = game.players.find((p) => p.owner === pilot && !p.bot);
  if (!me) throw new MatchError(404, "Rejoin the room.");
  if (body.op === "leave") {
    removePlayer(game, me.id);
    await store(db, game);
    await db.query(
      "UPDATE apogee.pilots SET seen='epoch' WHERE pilot=$1 AND target='match'",
      [pilot],
    );
    return { left: true };
  }
  if (now - me.seen >= ABSENT_MS)
    throw new MatchError(409, "Flight expired. Rejoin the room.");
  const awards = advance(game, now);
  // New controls apply from this instant forward. Neither a client-supplied
  // position nor a client-supplied timestamp can rewrite a simulated step.
  receiveControl(game, me, body.control, now, awards);
  await store(db, game, awards, me);
  return snapshot(game, me.id, me.xp);
}

const liveOps = [
  "live_status",
  "live_join",
  "live_tick",
  "live_watch",
  "live_leave",
];
async function event(db, owner, b) {
  const id = owner.slice(0, 16);
  const read =
    "SELECT state FROM apogee.matches WHERE code=$1 AND private AND cardinality(members)=0";
  if (b.op === "live_join") {
    await db.query(
      "INSERT INTO apogee.matches(code,private,members,state,sector) VALUES($1,true,'{}',$2,'metro') ON CONFLICT DO NOTHING",
      [SLOT, pack(newLive(Date.now()))],
    );
  } else if (b.op !== "live_leave" && !(b.op === "live_tick" && b.control)) {
    const {
      rows: [row],
    } = await db.query(read, [SLOT]);
    const g = row ? unpack(row) : newLive(Date.now());
    if (b.op === "live_status") return previewLive(g, id, Date.now());
    const spectator = b.op === "live_watch";
    const member = g.line.find((v) => v.id === id);
    // Queue and viewer traffic can read a recent committed snapshot. Only
    // the locked path below can promote a pilot or accept a control.
    if (
      !spectator &&
      member &&
      member.visit === b.visit &&
      g.line.indexOf(member) >= CAPACITY &&
      Date.now() - member.seen < 2100 &&
      g.line.every((v) => Date.now() - v.seen < ABSENT_MS)
    )
      return liveFrame(g, id);
    if (spectator) {
      const out = liveUpdate(g, id, b, Date.now());
      if (out.error) throw new MatchError(out.status, out.error);
      return out;
    }
  }
  const {
    rows: [row],
  } = await db.query(read + " FOR UPDATE", [SLOT]);
  if (!row) {
    if (b.op === "live_leave") return { left: true };
    throw new MatchError(404, "Rejoin the event.");
  }
  const g = unpack(row);
  const out = liveUpdate(g, id, b, Date.now());
  if (out.error) throw new MatchError(out.status, out.error);
  await db.query(
    "UPDATE apogee.matches SET touched=clock_timestamp(), state=$2, sector=$3 WHERE code=$1",
    [SLOT, pack(g), g.sector],
  );
  return out;
}

export default async function match(req, res) {
  const from = req.headers.origin;
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Vary", "Origin");
  if (from && from !== origin && from !== "https://" + req.headers.host)
    return res.status(403).end();
  res.setHeader("Access-Control-Allow-Origin", from || origin);
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).end();
  const fail = (status, error) => res.status(status).json({ error });
  let b = req.body;
  if (+req.headers["content-length"] > 1600)
    return fail(413, "Request too large.");
  if (Buffer.isBuffer(b)) b = b.toString();
  if (typeof b === "string") {
    if (b.length > 1600) return fail(413, "Request too large.");
    try {
      b = JSON.parse(b);
    } catch {
      return fail(400, "Invalid request.");
    }
  }
  if (typeof b?.pilot !== "string" || !/^[a-f0-9]{48}$/.test(b.pilot))
    return fail(400, "Invalid pilot.");
  if (b.op === "list") {
    try {
      const { rows } = await pool.query(
        "SELECT sector,code,cardinality(members) AS pilots FROM apogee.matches WHERE NOT private AND cardinality(members)>0 AND touched>now()-interval '14 seconds' ORDER BY cardinality(members) DESC,touched DESC LIMIT 25",
      );
      return res.json({ rooms: rows });
    } catch {
      return fail(503, "Rooms unavailable.");
    }
  }
  const live = liveOps.includes(b.op);
  if (
    live &&
    !["live_status", "live_watch"].includes(b.op) &&
    (typeof b.visit !== "string" || !/^[a-f0-9]{24}$/.test(b.visit))
  )
    return fail(400, "Invalid visit.");
  if (!live && !["join", "tick", "leave"].includes(b.op))
    return fail(400, "Invalid operation.");
  if (b.room != null && typeof b.room !== "string")
    return fail(400, "Invalid room code.");
  const room = b.room === "new" ? "new" : (b.room || "").trim().toUpperCase();
  if (
    !live &&
    !/^[A-Z0-9]{6}$/.test(room) &&
    !(b.op === "join" && (room === "new" || !room))
  )
    return fail(400, "Use a six-character room code.");
  let client;
  try {
    let pilot = digest(b.pilot);
    if (b.session != null && b.session !== "") {
      const account = await resolveSession(pool, b.session);
      if (!account) return fail(401, "Session ended. Sign in again.");
      pilot = account.pilot;
      b = { ...b, name: account.name };
    }
    client = await pool.connect();
    await client.query("BEGIN");
    const result = live
      ? await event(client, pilot, b)
      : b.op === "join"
        ? await enter(client, pilot, room, b, !!b.session)
        : await step(client, pilot, room, b);
    await client.query("COMMIT");
    return res.status(200).json(result);
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    if (error instanceof MatchError) return fail(error.status, error.message);
    console.error("Arena unavailable", error.code);
    return fail(503, "Arena temporarily unavailable.");
  } finally {
    client?.release();
  }
}
