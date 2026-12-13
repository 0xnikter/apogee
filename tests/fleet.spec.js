import { test, expect } from "@playwright/test";

test("four flight models load from the hangar, remember the choice and fly", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const loaded = new Set();
  page.on("response", (response) => {
    const id = response.url().match(/hull-(4[0-3])\.bin/);
    if (id && response.ok()) loaded.add(+id[1]);
  });
  await page.goto("/?craft=xwing");
  await expect(page.locator("#shipTitle")).toHaveText("X-wing T-65");
  for (const [id, title] of [
    "X-wing T-65",
    "Millennium Falcon",
    "TIE fighter",
    "Naboo N-1",
  ].entries()) {
    await page.selectOption("#chooseHull", String(id + 3));
    await expect(page.locator("#shipTitle")).toHaveText(title);
    await expect
      .poll(() => loaded.has(id + 40), { timeout: 17000 })
      .toBeTruthy();
    await page.waitForTimeout(1400);
    const rect = await page.locator("#shipTitle").boundingBox();
    expect(rect.width).toBeLessThan(info.project.use.viewport.width);
    await page.screenshot({ path: info.outputPath("hangar-" + id + ".jpg") });
  }
  await page.goto("/");
  await expect(page.locator("#shipTitle")).toHaveText("Naboo N-1");
  await page.click("#training");
  await expect(page.locator("#frags")).toContainText("10 KILLS", {
    timeout: 20000,
  });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: info.outputPath("practice.jpg") });
  expect(errors).toEqual([]);
});
