import { test, expect } from "@playwright/test";
import { createMatch, addPlayer, snapshot } from "../lib/matchPhysics.js";
test("draft an invitation and keep the result available after the round", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const game = createMatch("ORBIT7", true, Date.now(), 0.12, "orbit");
  const user = addPlayer(game, "self", { name: "Pilot 1" });
  let end = false;
  await page.addInitScript(() => (window.AP_LOCAL_TEST = true));
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    let json = {
      worlds: [],
      online: 1,
      played: 1,
      players: [],
      clock: Date.now(),
      xp: 0,
    };
    if (url.pathname.endsWith("/match")) {
      game.clock = Date.now();
      if (end) {
        game.winner = user.id;
        game.restart = game.clock + 6500;
        game.ends = game.clock;
        user.kills = 10;
        user.deaths = 2;
      }
      json = snapshot(game, user.id, 310);
    }
    return route.fulfill({ json });
  });
  await page.goto("/?ignored=private");
  await page.click("#party");
  await page.click("#host");
  await expect(page.locator("#inviteLink")).toHaveValue(
    "https://apogee-sim.vercel.app/?room=ORBIT7&sector=orbit",
  );
  await page.fill("#friendTag", "@Rogue_4");
  let link = new URL(await page.getAttribute("#inviteX", "href"));
  expect(link.searchParams.get("text")).toMatch(/^@Rogue_4 /);
  expect(link.searchParams.get("url")).toEqual(
    "https://apogee-sim.vercel.app/?room=ORBIT7&sector=orbit",
  );
  await page.waitForTimeout(380);
  await page.screenshot({ path: info.outputPath("invite.jpg") });
  await page.click("#close");
  end = true;
  await expect(page.locator("#postRound")).toBeVisible({ timeout: 20000 });
  await page.click("#postRound");
  await expect(page.locator("#reel img")).toBeVisible();
  expect(await page.locator("#reel .postX").getAttribute("href")).not.toContain(
    "ORBIT7",
  );
  await expect(page.locator(".postText")).toContainText(
    "10 kills, 2 ships lost",
  );
  await page.waitForTimeout(380);
  await page.screenshot({ path: info.outputPath("round.jpg") });
  await page.click("#close");
  await page.click("#flightMenu");
  await page.click("#goHome");
  await expect(page.locator("#recaps")).toBeVisible();
  await page.click("#recaps");
  await expect(page.locator("#reel img")).toBeVisible();
  expect(errors).toEqual([]);
});
test("capture and play a local highlight with a downloadable file", async ({
  page,
}, info) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/");
  await page.click("#training");
  await expect(page.locator("#frags")).toContainText("10 KILLS", {
    timeout: 20000,
  });
  test.skip(
    !(await page.locator("#recordClip").isVisible()),
    "This browser has no recording API",
  );
  await page.click("#recordClip");
  await expect(page.locator("#recordClip")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.waitForTimeout(3300);
  await page.click("#recordClip");
  await expect(page.locator("#reel video")).toBeVisible({ timeout: 16000 });
  await page.locator("#reel video").evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await page.waitForFunction(
    () => document.querySelector("#reel video").currentTime > 0.18,
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(380);
  await page.screenshot({ path: info.outputPath("view.jpg") });
  const save = page.waitForEvent("download", { timeout: 10000 });
  await page.click("#saveShot");
  const file = await save;
  expect(file.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  await file.saveAs(info.outputPath(file.suggestedFilename()));
  expect(problems).toEqual([]);
});
