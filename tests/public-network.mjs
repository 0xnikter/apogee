import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

// The local UE streamer has separate networking. Public web clients must
// continue to use hosted APIs and must never import the local streamer.
const root = new URL("../docs/", import.meta.url);
test("public connection policy allows hosted game requests", async () => {
  const page = await readFile(new URL("index.html", root), "utf8");
  assert.match(page, /http-equiv="Content-Security-Policy"/);
  assert.ok(page.indexOf("Content-Security-Policy") < page.indexOf("<script"));
  assert.equal(
    page.match(/connect-src ([^;]+)/)?.[1],
    "'self' https://apogee-sim.vercel.app/api/ blob: data:",
  );
});
test("browser bundle has no peer or direct-stream transport", async () => {
  const files = [
    "app.js",
    ...(await readdir(new URL("chunks/", root)))
      .filter((x) => x.endsWith(".js"))
      .map((x) => "chunks/" + x),
  ];
  for (const file of files) {
    const code = await readFile(new URL(file, root), "utf8");
    assert.equal(
      /\b(RTCPeerConnection|webkitRTCPeerConnection|WebSocket|WebTransport)\b|(?:stun|turns?):\/|wss?:\/\//i.test(
        code,
      ),
      false,
      file + " contains peer networking or a stream address",
    );
    assert.equal(
      /https?:\/\/(?:localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(
        code,
      ),
      false,
      file + " contains a local service URL",
    );
  }
});
