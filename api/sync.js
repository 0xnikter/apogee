import { play } from "../lib/arena.js";
import { createHash } from "node:crypto";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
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
const client = "https://0xnikter.github.io/apogee/";
const origin = new URL(client).origin;
const maps = new Set([
  "earth_daymap",
  "moon",
  "mars",
  "mercury",
  "venus_atmosphere",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
]);
const coord = (n) => Math.min(999, Math.max(-999, Math.round(Number(n) || 0)));
function validate(w) {
  if (
    !w ||
    typeof w.id !== "string" ||
    !/^world[a-z0-9]{6,34}$/.test(w.id) ||
    typeof w.name !== "string" ||
    !w.name.trim() ||
    w.name.length > 22 ||
    /[<>\u0000-\u001f]/.test(w.name) ||
    !maps.has(w.map) ||
    ![w.air, w.tint].every(
      (c) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c),
    ) ||
    !Number.isFinite(w.radius) ||
    typeof w.rings !== "boolean"
  )
    return null;
  return {
    id: w.id,
    name: w.name.trim(),
    map: w.map,
    air: w.air,
    tint: w.tint,
    rings: w.rings,
    radius: Math.min(2, Math.max(0.36, w.radius)),
  };
}
export default async function handler(req, res) {
  const from = req.headers.origin;
  const site = "https://" + req.headers.host;
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Vary", "Origin");
  if (from && from !== origin && from !== site) return res.status(403).end();
  res.setHeader("Access-Control-Allow-Origin", from || origin);
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!["GET", "POST"].includes(req.method)) return res.status(405).end();
  let pilot = "",
    target = "";
  try {
    if (req.method === "POST") {
      if (Number(req.headers["content-length"]) > 1600)
        return res.status(413).end();
      let b = req.body;
      if (typeof b === "string")
        try {
          b = JSON.parse(b);
        } catch {
          return res.status(400).end();
        }
      if (typeof b?.pilot !== "string" || !/^[a-f0-9]{48}$/.test(b.pilot))
        return res.status(400).end();
      pilot = createHash("sha256").update(b.pilot).digest("hex");
      if (b.cmd && typeof b.with === "string") {
        await play(pool, pilot, b);
        if (["move", "shoot", "yield"].includes(b.cmd)) {
          const {
            rows: [row],
          } = await pool.query(
            "SELECT arena,xp FROM apogee.pilots WHERE pilot=$1",
            [pilot],
          );
          return res
            .status(200)
            .json({ ...row, clock: Date.now(), tick: true });
        }
      } else if (b.publish) {
        const w = validate(b.publish);
        if (!w) return res.status(400).end();
        const { rowCount } = await pool.query(
          `
     INSERT INTO apogee.worlds(id,owner,data)
     SELECT $1::varchar(42),$2::char(64),$3::jsonb WHERE (SELECT count(*) FROM apogee.worlds WHERE owner=$2)<48
        OR EXISTS(SELECT 1 FROM apogee.worlds WHERE id=$1 AND owner=$2)
     ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=now()
      WHERE apogee.worlds.owner=excluded.owner`,
          [w.id, pilot, w],
        );
        if (!rowCount) return res.status(409).end();
      } else if (typeof b.remove === "string") {
        await pool.query("DELETE FROM apogee.worlds WHERE id=$1 AND owner=$2", [
          b.remove,
          pilot,
        ]);
      } else if (b.play === true) {
        target =
          typeof b.target === "string" && /^[a-z0-9]{1,41}$/.test(b.target)
            ? b.target
            : "earth";
        await pool.query(
          `INSERT INTO apogee.pilots AS p(pilot,seen,target,ship,x,y,z,available) VALUES($1,now(),$2,$3,$4,$5,$6,$7)
      ON CONFLICT(pilot) DO UPDATE SET seen=now(),target=excluded.target,ship=excluded.ship,x=excluded.x,y=excluded.y,z=excluded.z,available=excluded.available,
      invite=CASE WHEN excluded.target=p.target AND excluded.available THEN p.invite END,
      until_at=CASE WHEN excluded.target=p.target AND excluded.available THEN p.until_at END,
      arena=CASE WHEN p.arena->>'id'=$8 OR p.seen<now()-interval '20 seconds' THEN NULL ELSE p.arena END
      WHERE p.arena->>'result' IS DISTINCT FROM 'live' OR p.seen<now()-interval '20 seconds'`,
          [
            pilot,
            target,
            Math.min(2, Math.max(0, coord(b.ship))),
            coord(b.x),
            coord(b.y),
            coord(b.z),
            b.available === true,
            typeof b.ack === "string" ? b.ack : null,
          ],
        );
      } else if (b.leave === true) {
        await pool.query(
          "UPDATE apogee.pilots SET seen='epoch' WHERE pilot=$1",
          [pilot],
        );
      }
    }
    const {
      rows: [result],
    } = await pool.query(
      `
   SELECT (SELECT count(*)::int FROM apogee.pilots) AS played,
    (SELECT count(*)::int FROM apogee.pilots WHERE seen>now()-interval '30 seconds') AS online,
    coalesce((SELECT json_agg(data) FROM
      (SELECT data || jsonb_build_object('updated',extract(epoch FROM updated)*1000) AS data FROM apogee.worlds ORDER BY updated DESC LIMIT 200) w),'[]') AS worlds,
    coalesce((SELECT json_agg(p) FROM
      (SELECT left(pilot,10) AS tag,ship,x,y,z FROM apogee.pilots WHERE seen>now()-interval '30 seconds' AND target=$1 AND pilot!=$2 ORDER BY seen DESC LIMIT 12) p),'[]') AS peers,
    (SELECT xp FROM apogee.pilots WHERE pilot=$2) AS xp,
    (SELECT arena FROM apogee.pilots WHERE pilot=$2) AS arena,
    (SELECT invite FROM apogee.pilots WHERE pilot=$2 AND until_at>now()) AS sent,
    coalesce((SELECT json_agg(r) FROM (SELECT left(pilot,10) AS tag,target,ship,x,y,z,xp,
      (available AND arena->>'result' IS DISTINCT FROM 'live') AS available,
      coalesce(invite=left($2::text,10) AND until_at>now(),false) AS challenge
      FROM apogee.pilots WHERE pilot!=$2 AND seen>now()-interval '20 seconds'
      ORDER BY challenge DESC,seen DESC LIMIT 48) r),'[]') AS radar`,
      [target, pilot],
    );
    res
      .status(200)
      .json({ ...result, clock: Date.now(), tag: pilot.slice(0, 10) });
  } catch (e) {
    console.error("Sync failure", e.code);
    res.status(503).json({ error: "Unavailable" });
  }
}
