import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";
import { digest, resolveSession } from "../lib/identity.js";
import { configOf } from "../lib/matchPhysics.js";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 4,
  connectionTimeoutMillis: 6000,
  idleTimeoutMillis: 6000,
  enableChannelBinding: true,
});
pool.on("error", () => {});
attachDatabasePool(pool);

const origin = "https://0xnikter.github.io";
const worlds = new Set(["metro", "dust", "tide", "night"]);
const TTL = 4500;
const clamp = (v, n) => (Number.isFinite(v) ? Math.max(-n, Math.min(n, v)) : 0);
const round = (n) => Math.round(n * 100) / 100;
const angle = (n) =>
  Number.isFinite(n)
    ? Math.round(Math.atan2(Math.sin(n), Math.cos(n)) * 10000) / 10000
    : 0;
const point = (p) => ({
  x: round(p.x),
  y: round(p.y),
  z: round(p.z),
  yaw: angle(p.yaw),
});
const valid = (p) =>
  [p?.x, p?.y, p?.z].every((n) => Number.isFinite(n) && Math.abs(n) <= 5e6);

// The @ prefix cannot be generated or joined by the arena. Only this endpoint
// reads these world rows. Empty membership also excludes them from matchmaking.
// A single atomic upsert serializes simultaneous publishers. Expire old samples
// inside the same statement so room data stays bounded even if clients vanish.
const exchange = `
  WITH arrival AS (
    SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint AS ms
  )
  INSERT INTO apogee.matches AS room(code,private,members,state)
  SELECT $1,true,'{}',convert_to(jsonb_build_object(
    $2::text,$3::jsonb||jsonb_build_object('t',ms)
  )::text,'UTF8') FROM arrival
  ON CONFLICT(code) DO UPDATE SET
    touched=clock_timestamp(),
    state=(
      WITH old AS (
        SELECT convert_from(room.state,'UTF8')::jsonb AS peers
      ), merged AS (
        SELECT CASE WHEN (peers->$2::text->>'seq')::int >= $4::int
          THEN peers ELSE peers||convert_from(excluded.state,'UTF8')::jsonb END AS peers
        FROM old
      )
      SELECT convert_to(coalesce(jsonb_object_agg(k,v),'{}'::jsonb)::text,'UTF8')
      FROM (
        SELECT k,v FROM merged,jsonb_each(peers) AS item(k,v)
        WHERE (v->>'t')::bigint >= (SELECT ms FROM arrival)-$5::int
        ORDER BY (v->>'t')::bigint DESC LIMIT 96
      ) recent
    )
  WHERE room.private AND cardinality(room.members)=0
  RETURNING state,floor(extract(epoch FROM clock_timestamp())*1000)::bigint AS clock
`;

function presence(body, account, id) {
  const { ship, skin, color, name } = configOf(body);
  const landed = body.landed === true;
  const record = {
    id,
    seq: body.seq,
    name: account?.name || name || "Pilot-" + id.slice(0, 4),
    ship,
    ...(skin ? { skin } : {}),
    color,
    ...point(body),
    pitch: angle(body.pitch),
    bank: angle(body.bank),
    speed: landed ? 0 : round(clamp(body.speed, 450)),
    landed,
    boosting: !landed && body.boosting === true,
    ping: ["Meet here", "Follow me", "Need help", "Ready"].includes(body.ping)
      ? body.ping
      : null,
    racing: body.racing === true,
    activeJob: ["cargo", "rescue"].includes(body.activeJob)
      ? body.activeJob
      : null,
  };
  if (landed && body.walker) {
    if ([1, 3].includes(body.channel) && Number.isInteger(body.signal)) {
      record.channel = body.channel;
      record.signal = body.signal & (body.channel === 1 ? 7 : 31);
    }
    record.walker = {
      ...point(body.walker),
      speed: round(Math.max(0, clamp(body.walker.speed, 40))),
    };
  }
  return record;
}

export default async function roam(req, res) {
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
  if (+req.headers["content-length"] > 1600)
    return fail(413, "Request too large.");
  let b = req.body;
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
  if (!worlds.has(b.planet)) return fail(400, "Invalid world.");
  if (
    typeof b.flight !== "string" ||
    !/^[a-f0-9]{16}$/.test(b.flight) ||
    !Number.isInteger(b.seq) ||
    b.seq < 1 ||
    b.seq > 2147483647
  )
    return fail(400, "Invalid update.");
  if (
    b.leave !== true &&
    (!valid(b) || (b.landed === true && b.walker != null && !valid(b.walker)))
  )
    return fail(400, "Invalid position.");
  try {
    const account = b.session ? await resolveSession(pool, b.session) : null;
    if (b.session && !account)
      return fail(401, "Session ended. Sign in again.");
    const id = (account?.pilot || digest(b.pilot)).slice(0, 16);
    // Keep a short tombstone: a delayed in-flight packet cannot resurrect a
    // ship after pagehide. A new tab has a different flight key.
    const me = b.leave === true ? { seq: b.seq } : presence(b, account, id);
    const {
      rows: [row],
    } = await pool.query(exchange, [
      "@" + b.planet,
      id + ":" + b.flight,
      me,
      b.seq,
      TTL,
    ]);
    if (!row) return fail(503, "World unavailable.");
    if (b.leave === true) return res.status(200).json({ left: true });
    const clock = Number(row.clock);
    const active = new Map();
    for (const { seq, ...peer } of Object.values(
      JSON.parse(row.state.toString("utf8")),
    )) {
      if (!peer.id || peer.id === id || clock - peer.t >= TTL) continue;
      if (!active.has(peer.id) || active.get(peer.id).t < peer.t)
        active.set(peer.id, peer);
    }
    const distance = (p) =>
      (me.x - p.x) ** 2 + (me.y - p.y) ** 2 + (me.z - p.z) ** 2;
    const peers = [...active.values()]
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 32);
    return res.status(200).json({ clock, peers });
  } catch (error) {
    console.error("World sync unavailable", error.code);
    return fail(503, "World unavailable.");
  }
}
