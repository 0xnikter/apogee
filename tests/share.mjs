import test from "node:test";
import assert from "node:assert/strict";
import { gameLink, roundSummary, xIntent } from "../src/share.js";

test("only explicit room invites use a code, and only public hosts are shared", () => {
  assert.equal(
    gameLink({ room: "AB9ZZ7", sector: "mars" }),
    "https://apogee-sim.vercel.app/?room=AB9ZZ7&sector=mars",
  );
  assert.equal(
    gameLink({ room: "@LIVE" }),
    "https://apogee-sim.vercel.app/?live=1",
  );
  assert.equal(
    gameLink({ world: "dust" }),
    "https://apogee-sim.vercel.app/?world=dust",
  );
  assert.equal(
    gameLink({ sector: "?token=hidden", room: "http://example.org" }),
    "https://apogee-sim.vercel.app/",
  );
});
test("invitation text preserves special characters with one optional tag", () => {
  const link = gameLink({ sector: "eclipse" });
  const a = new URL(xIntent("Race & fly", link, " @Wing_1 "));
  assert.equal(a.origin, "https://x.com");
  assert.equal(a.pathname, "/intent/tweet");
  assert.equal(a.searchParams.get("url"), link);
  assert.equal(a.searchParams.get("text"), "@Wing_1 Race & fly");
  assert.equal(
    new URL(xIntent("hello", link, "@no &url=xx")).searchParams.get("text"),
    "hello",
  );
});
test("round recap is derived from player stats and omits the private link and identities", () => {
  const game = {
    room: "FLY999",
    private: true,
    sector: "orbit",
    self: "test-secret",
    winner: "test-secret",
    players: [
      { id: "test-secret", name: "pilot-name", kills: 10, deaths: 3 },
      { id: "other", kills: 8, deaths: 5 },
    ],
  };
  assert.equal(roundSummary(game, "Earth orbit", false), null);
  game.restart = 500;
  const recap = roundSummary(game, "Earth orbit", false);
  assert.equal(recap.result, "Victory");
  assert.match(recap.post, /10 kills, 3 ships lost/);
  assert.doesNotMatch(JSON.stringify(recap), /FLY999|test-secret|pilot-name/);
  assert.equal(
    roundSummary({ ...game, self: null }, "Earth orbit", false),
    null,
  );
  const b = roundSummary({ ...game, self: "other" }, "Earth orbit", true);
  assert.equal(b.result, "#2 of 2");
  assert.match(b.post, /bot practice/);
});
