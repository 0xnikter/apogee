// Invitations contain a route only. Session IDs, guest keys and tracking
// parameters must never be copied from the current URL into a post.
export function gameLink({ room, sector, world, live, night } = {}) {
  const url = new URL("https://apogee-sim.vercel.app/");
  if (live || room === "@LIVE") url.searchParams.set("live", "1");
  else if (["metro", "dust", "tide"].includes(world)) {
    url.searchParams.set("world", world);
    if (world === "metro" && night) url.searchParams.set("night", "1");
  } else {
    if (/^[A-Z0-9]{6}$/.test(room || "")) url.searchParams.set("room", room);
    if (["metro", "orbit", "mars", "eclipse"].includes(sector))
      url.searchParams.set("sector", sector);
  }
  return url.href;
}

export function xIntent(text, link, handle = "") {
  const intent = new URL("https://x.com/intent/tweet");
  const name = handle.trim().replace(/^@/, "");
  const tag = /^[a-z0-9_]{1,15}$/i.test(name) ? "@" + name + " " : "";
  intent.searchParams.set("text", tag + text);
  intent.searchParams.set("url", link);
  return intent.href;
}

export function roundSummary(snap, title, practice) {
  const me = snap.players.find((u) => u.id === snap.self);
  if (!me || !snap.restart) return null;
  const won = snap.winner === me.id;
  const place =
    snap.players
      .slice()
      .sort(
        (a, b) =>
          b.kills - a.kills || a.deaths - b.deaths || a.id.localeCompare(b.id),
      )
      .findIndex((p) => p.id === me.id) + 1;
  const mode = practice
    ? "Bot practice"
    : snap.live
      ? "Live arena"
      : snap.private
        ? "Private match"
        : "Open arena";
  const result = won
    ? "Victory"
    : !snap.winner
      ? "Draw"
      : "#" + place + " of " + snap.players.length;
  const line = me.kills + " kills   /   " + me.deaths + " lost";
  const post =
    (won
      ? "I won"
      : "I finished " + (snap.winner ? "#" + place : "in a draw")) +
    " in APOGEE · " +
    title +
    " (" +
    mode.toLowerCase() +
    "). " +
    me.kills +
    " kills, " +
    me.deaths +
    " ships lost. Can you beat that?";
  // A result is public by default. Only the explicit invite action shares a room code.
  return {
    title,
    line,
    result,
    post,
    mode,
    link: gameLink({ live: !!snap.live, sector: snap.sector }),
  };
}
