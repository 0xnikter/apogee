import { randomUUID } from "node:crypto";
const tagOf = (row) => row.pilot.slice(0, 10);
const active = (row) => row?.arena?.result === "live";
const near = (p, now) => p && now - p.seen.getTime() < 20000;
const pos = (n) => Math.min(1, Math.max(-1, +n || 0));

// Both pilots are locked in the same order for concurrent moves and shots.
// Clients only submit their direction, aim point and match ID.
export async function play(pool, pilot, b) {
  const tag = pilot.slice(0, 10);
  if (!/^[a-f0-9]{10}$/.test(b.with) || b.with === tag) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT * FROM apogee.pilots WHERE pilot=$1 OR left(pilot,10)=$2 ORDER BY pilot FOR UPDATE",
      [pilot, b.with],
    );
    const me = rows.find((p) => p.pilot === pilot),
      other = rows.find((p) => tagOf(p) === b.with);
    const now = Date.now();
    const free = (p) => near(p, now) && p.available && !active(p);
    if (me && other && rows.length === 2) {
      if (
        b.cmd === "invite" &&
        free(me) &&
        free(other) &&
        me.target === other.target
      ) {
        await client.query(
          "UPDATE apogee.pilots SET invite=$2, until_at=now()+interval '30 seconds' WHERE pilot=$1 AND (until_at IS NULL OR until_at<now())",
          [pilot, b.with],
        );
      }
      if (b.cmd === "decline" && other.invite === tag) {
        await client.query(
          "UPDATE apogee.pilots SET invite=null,until_at=null WHERE pilot=$1",
          [other.pilot],
        );
      }
      if (
        b.cmd === "accept" &&
        free(me) &&
        free(other) &&
        me.target === other.target &&
        other.invite === tag &&
        other.until_at > new Date(now)
      ) {
        const id = randomUUID();
        for (const [a, d] of [
          [me, other],
          [other, me],
        ]) {
          const arena = {
            id,
            enemy: tagOf(d),
            ship: d.ship,
            started: now + 3000,
            stamp: now,
            x: 0,
            y: 0,
            shield: 100,
            remote: 100,
            fire: 0,
            hit: 0,
            result: "live",
            gain: 0,
          };
          await client.query(
            "UPDATE apogee.pilots SET arena=$2,invite=null,until_at=null,seen=now(),available=false WHERE pilot=$1",
            [a.pilot, arena],
          );
        }
      }
      const a = me.arena,
        d = other.arena;
      if (
        active(me) &&
        a.id === b.match &&
        a.enemy === b.with &&
        (!active(other) || d.id !== a.id)
      ) {
        await client.query(
          "UPDATE apogee.pilots SET arena=null WHERE pilot=$1",
          [pilot],
        );
      }
      if (
        active(me) &&
        active(other) &&
        a.id === d.id &&
        a.id === b.match &&
        a.enemy === b.with &&
        d.enemy === tag
      ) {
        const ended =
          b.cmd === "yield" ||
          !near(other, now) ||
          !near(me, now) ||
          now > a.started + 120000;
        let changed = false;
        if (!ended) {
          const dt = Math.max(0, Math.min(1, (now - a.stamp) / 1000));
          const bound = (v) => Math.max(-dt * 1.35, Math.min(dt * 1.35, v));
          a.x += bound(pos(b.x) - a.x);
          a.y += bound(pos(b.y) - a.y);
          a.stamp = now;
          if (
            b.cmd === "shoot" &&
            now > a.started &&
            now - a.fire >= 1050 &&
            Number.isFinite(b.u) &&
            Number.isFinite(b.v)
          ) {
            a.fire = now;
            d.incoming = now;
            changed = true;
            if (Math.hypot((b.u - d.x) * 1.25, b.v - d.y) < 0.29) {
              d.shield = Math.max(0, d.shield - 20);
              d.hit = now;
              a.remote = d.shield;
            }
          }
          d.ox = a.x;
          d.oy = a.y;
          changed = true;
        }
        if (ended || !d.shield) {
          const forfeit = b.cmd === "yield" || !near(me, now);
          const tie =
            ended && !forfeit && near(other, now) && a.shield === d.shield;
          const won = !forfeit && (!near(other, now) || a.shield > d.shield);
          a.result = tie ? "draw" : won ? "win" : "loss";
          d.result = tie ? "draw" : won ? "loss" : "win";
          for (const [score, opponent] of [
            [a, d],
            [d, a],
          ]) {
            score.gain =
              5 * ((100 - opponent.shield) / 20) +
              (score.result === "win" && opponent.shield === 0 ? 50 : 0);
          }
          changed = true;
        }
        await client.query(
          "UPDATE apogee.pilots SET seen=now(),arena=$2,xp=xp+$3 WHERE pilot=$1",
          [pilot, a, a.gain],
        );
        if (changed)
          await client.query(
            "UPDATE apogee.pilots SET arena=$2,xp=xp+$3 WHERE pilot=$1",
            [other.pilot, d, d.gain],
          );
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
