import { test, expect } from "@playwright/test";
test("flight, camera controls, orbital rendezvous, ISS and custom planet", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
  await page.locator("#launchMode").click();
  const click = async (selector) => page.locator(selector).click();
  const phase = async (value) =>
    expect(page.locator("body")).toHaveAttribute("data-phase", value, {
      timeout: 45000,
    });
  await click("#prev");
  await expect(page.locator("h1")).toHaveText("Soyuz-2.1a");
  await click("#inside");
  await expect(page.locator("#inside")).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(225, 306);
  await page.mouse.down();
  await page.mouse.move(126, 401, { steps: 5 });
  await page.mouse.up();
  await click("#outside");
  await click("#start");
  await phase("ascent");
  await click("#action");
  await phase("space");
  await click("#action");
  await click("#engage");
  await phase("space");
  await expect(page.locator("#mission")).toHaveText("ISS");
  await click("#action");
  await phase("dock");
  await click("#action");
  await phase("docked");
  await click("#action");
  await phase("station");

  await page.keyboard.down("w");
  await expect(page.locator("#mission")).toHaveText("Destiny", {
    timeout: 14000,
  });
  await page.keyboard.up("w");
  for (let i = 0; i < 3; i++) await click("#action");
  await expect(page.locator("#mission")).toHaveText("Cupola");
  await click("#map");
  await click("#create");
  await page.fill("#wname", "Pale Ring");
  await click("#build");
  await phase("space");
  await expect(page.locator("#mission")).toHaveText("Pale Ring");
  await click("#options");
  await click("#restart");
  await phase("pad");
  expect(errors).toEqual([]);
});

test("deep jump, ship change, impact, retry and mission controls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
  await page.locator("#launchMode").click();
  const click = (id) => page.locator(id).click({ timeout: 20000 });
  await click("#deep");
  await expect(page.locator("#course h3")).toHaveText("Deep Space");
  await click("#engage");
  await click("#action");
  await expect(page.locator("#mission")).toHaveText("Deep Space", {
    timeout: 20000,
  });
  await click("#radar");
  await click('[data-ship="2"]');
  await expect(page.locator('[data-ship="2"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("#dismiss");
  await click("#map");
  await click('[data-to="iss"]');
  await click("#engage");
  await click("#action");
  await expect(page.locator("#mission")).toHaveText("ISS", { timeout: 20000 });
  await expect(page.locator("body")).toHaveAttribute("data-phase", "space", {
    timeout: 20000,
  });
  await page.keyboard.down("w");
  await expect(page.locator("body")).toHaveAttribute("data-phase", "crash", {
    timeout: 55000,
  });
  await page.keyboard.up("w");
  await click("#action");
  await expect(page.locator("#mission")).toHaveText("ISS");
  await click("#run");
  await click("#beginRun");
  await expect(page.locator("#val2")).toHaveText("1 / 10", { timeout: 20000 });
  await click("#runPause");
  await click("#runPause");
  await click("#alt");
  await expect(page.locator("#mission")).toHaveText("Deep Space");
  expect(errors).toEqual([]);
});
