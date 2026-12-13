import { fitted } from "../lib/matchPhysics.js";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { attachDatabasePool } from "@vercel/functions";
import {
  resolveSession,
  digest,
  randomKey,
  hashPassphrase,
  checkPassphrase,
} from "../lib/identity.js";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  enableChannelBinding: true,
  connectionTimeoutMillis: 8500,
  max: 4,
  idleTimeoutMillis: 6000,
});
pool.on("error", () => {});
attachDatabasePool(pool);

function gear(value) {
  if (
    !value ||
    ![0, 1, 2].includes(value.ship) ||
    !/^#[0-9a-f]{6}$/i.test(value.color) ||
    !["balanced", "turn", "speed", "shield"].includes(value.tune)
  )
    return null;
  return {
    ...fitted(value),
    ship: value.ship,
    color: value.color,
    tune: value.tune,
  };
}
async function allow(req, name) {
  const ip = String(
    req.headers["x-real-ip"] ||
      req.headers["x-forwarded-for"] ||
      req.socket?.remoteAddress ||
      "local",
  ).split(",")[0];
  const { rows } = await pool.query(
    `
 INSERT INTO apogee.login_limits AS l(scope,attempts,expires) VALUES
 ($1,1,now()+interval '5 minutes'),($2,1,now()+interval '5 minutes')
 ON CONFLICT(scope) DO UPDATE SET attempts=CASE WHEN l.expires<=now() THEN 1 ELSE l.attempts+1 END, expires=CASE WHEN l.expires<=now() THEN excluded.expires ELSE l.expires END RETURNING scope,attempts`,
    [digest("ip:" + ip), digest("name:" + name.toLowerCase())],
  );
  return rows.every(
    (row) => row.attempts <= (row.scope === digest("ip:" + ip) ? 35 : 12),
  );
}

export default async function profile(req, res) {
  const from = req.headers.origin;
  const fail = (status, error) => res.status(status).json({ error });
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Vary", "Origin");
  if (
    from &&
    from !== "https://0xnikter.github.io" &&
    from !== "https://" + req.headers.host
  )
    return res.status(403).end();
  res.setHeader(
    "Access-Control-Allow-Origin",
    from || "https://0xnikter.github.io",
  );
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).end();
  let b = req.body;
  if (+req.headers["content-length"] > 1600) return res.status(413).end();
  if (typeof b === "string")
    try {
      b = JSON.parse(b);
    } catch {
      return fail(400, "Invalid request");
    }
  if (!b || typeof b.pilot !== "string" || !/^([a-f0-9]{48})$/.test(b.pilot))
    return fail(400, "Invalid profile");
  const guest = digest(b.pilot);
  try {
    let id = guest,
      name = null,
      session = null;
    if (b.op === "logout") {
      if (typeof b.session === "string")
        await pool.query("DELETE FROM apogee.sessions WHERE token=$1", [
          digest(b.session),
        ]);
      return res.json({ ok: true });
    }
    if (b.op === "login" || b.op === "create") {
      name = typeof b.name === "string" ? b.name.trim() : "";
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{2,15}$/.test(name))
        return fail(400, "Use 3–16 letters, numbers, underscores or hyphens.");
      if (
        typeof b.password !== "string" ||
        b.password.length < 12 ||
        b.password.length > 128
      )
        return fail(400, "Use a passphrase with 12 to 128 characters.");
      if (!(await allow(req, name)))
        return fail(429, "Wait five minutes before trying again.");
      if (b.op === "create") {
        const salt = randomBytes(16),
          secret = await hashPassphrase(b.password, salt);
        id = randomKey();
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await client.query(
            "INSERT INTO apogee.accounts(pilot,name,salt,secret,gear) VALUES($1,$2,$3,$4,$5)",
            [id, name, salt, secret, gear(b.gear)],
          );
          await client.query(
            "UPDATE apogee.pilots SET pilot=$2,seen='epoch',available=false,arena=NULL,invite=NULL,until_at=NULL WHERE pilot=$1",
            [guest, id],
          );
          await client.query(
            "UPDATE apogee.worlds SET owner=$2 WHERE owner=$1",
            [guest, id],
          );
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      } else {
        const {
          rows: [account],
        } = await pool.query(
          "SELECT name,pilot,salt,secret FROM apogee.accounts WHERE lower(name)=lower($1)",
          [name],
        );
        if (!(await checkPassphrase(b.password, account)))
          return fail(401, "Check your callsign and passphrase.");
        id = account.pilot;
        name = account.name;
      }
      session = randomKey();
      await pool.query(
        "INSERT INTO apogee.sessions(token,pilot) VALUES($1,$2)",
        [digest(session), id],
      );
      await pool.query("DELETE FROM apogee.sessions WHERE expires<=now()");
      await pool.query("DELETE FROM apogee.login_limits WHERE expires<=now()");
    } else if (b.session) {
      const account = await resolveSession(pool, b.session);
      if (!account) return fail(401, "Session ended. Sign in again.");
      id = account.pilot;
      name = account.name;
      if (b.op === "save" && gear(b.gear))
        await pool.query("UPDATE apogee.accounts SET gear=$2 WHERE pilot=$1", [
          id,
          gear(b.gear),
        ]);
    }
    const {
      rows: [info],
    } = await pool.query(
      "SELECT (SELECT xp FROM apogee.pilots WHERE pilot=$1) xp,(SELECT gear FROM apogee.accounts WHERE pilot=$1) gear",
      [id],
    );
    return res.json({
      name,
      session,
      xp: info.xp || 0,
      gear: gear(info.gear),
      tag: id.slice(0, 8),
    });
  } catch (err) {
    if (err.code === "23505") return fail(409, "Choose another callsign.");
    console.error("Profile unavailable", err.code);
    return fail(503, "Profiles are temporarily unavailable.");
  }
}
