import { test, expect } from "@playwright/test";
test("flight, camera controls, orbital rendezvous, ISS and custom planet", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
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
