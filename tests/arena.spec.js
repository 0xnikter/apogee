import { test, expect } from "@playwright/test";
test("hangar, tuning, bot match, tactical map and cockpit", async ({
  page,
}) => {
  const problems = [];
  page.on("pageerror", (err) => problems.push(err.message));
  await page.goto("/");
  const click = (id) => page.locator("#" + id).click();
  const view = (value) =>
    expect(page.locator("body")).toHaveAttribute("data-view", value);
  await view("lobby");
  const creator = page.getByRole("link", { name: "Follow @0xnick__ on X" });
  const repo = page.getByRole("link", { name: "Star Apogee on GitHub" });
  await expect(repo).toBeVisible();
  await expect(repo).toHaveAttribute("href", "https://github.com/0xnikter/apogee");
  await expect(repo).toHaveAttribute("target", "_blank");
  await expect(creator).toBeVisible();
  await expect(creator).toHaveAttribute("href", "https://x.com/0xnick__");
  await expect(creator).toHaveAttribute("target", "_blank");
  await click("shipNext");
  await page.click('[data-tune="speed"]');
  await page.click('[data-paint="#21c2c7"]');
  await expect(page.locator("#rating")).toContainText("47");
  await page.reload();
  await expect(page.locator("#shipTitle")).toHaveText("Vesper");
  await click("sectorBtn");
  await page.click('[data-area="eclipse"]');
  await click("training");
  await view("battle");
  await expect(creator).toHaveCount(0);
  await expect(repo).toHaveCount(0);
  await expect(page.locator("#remaining")).toContainText(":", {
    timeout: 12000,
  });
  await click("radarToggle");
  await expect(page.locator("#radarWrap")).toHaveClass("big");
  await click("radarToggle");
  await click("changeCam");
  await expect(page.locator("#bridge")).toHaveClass(/pov/);
  await click("film");
  await expect(page.locator("body")).toHaveClass(/cinema/);
  await page.keyboard.press("h");
  await expect(page.locator("body")).not.toHaveClass(/cinema/);
  await click("pilots");
  await expect(page.locator(".scorelist")).toContainText("BOT");
  await expect(creator).toBeVisible();
  await expect(repo).toBeVisible();
  await click("close");
  await page.keyboard.press("Escape");
  await expect(creator).toBeVisible();
  await expect(repo).toBeVisible();
  await click("goHome");
  await view("lobby");
  expect(problems).toEqual([]);
});
test("surface streaming, guided flight, free flight and navigation", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const clicked = (id) => page.locator("#" + id).click();
  await page.goto("/");
  await clicked("worldMode");
  for (const name of ["dust", "metro", "tide"]) {
    await page.click('[data-world="' + name + '"]');
    await expect(page.locator("body")).toHaveAttribute("data-view", "surface");
    await expect(page.locator("#frags")).toHaveText("FREE ROAM", {
      timeout: 15000,
    });
    await clicked("land");
    await expect(page.locator("#exitRide")).toBeVisible({ timeout: 11000 });
    await clicked("exitRide");
    await expect(page.locator("#frags")).toHaveText("ON FOOT");
    await clicked("exitRide");
    await clicked("land");
    await expect(page.locator("#frags")).toHaveText("FREE ROAM");
    await clicked("contracts");
    await clicked("tryRace");
    await expect(page.locator("#startLap")).toBeVisible({ timeout: 15000 });
    await clicked("trackAssist");
    await expect(page.locator("#frags")).toHaveText("1 / 14 GATES", {
      timeout: 19000,
    });
    await page.keyboard.press("x");
    await expect(page.locator("#frags")).toHaveText("FREE ROAM");
    await clicked("flightWorld");
  }
  await clicked("goNav");
  await expect(page.locator("#course h3")).toHaveText("Deep Space");
  await clicked("close");
  expect(errors).toEqual([]);
});
