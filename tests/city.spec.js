import { test, expect } from "@playwright/test";
test("city battle is the default with fast access to three worlds", async ({
  page,
}, info) => {
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /WebGL|shader|GL_INVALID/i.test(m.text()))
      failures.push(m.text());
  });
  await page.goto("/");
  await expect(page.locator("#sectorName")).toContainText("Meridian");
  for (const name of ["metro", "dust", "tide"])
    await expect(page.locator('[data-visit="' + name + '"]')).toBeVisible();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: info.outputPath("start.jpg") });
  await page.click("#training");
  await expect(page.locator(".flightName")).toContainText("Meridian");
  await expect(page.locator("#frags")).toContainText("10 KILLS", {
    timeout: 18000,
  });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: info.outputPath("port.jpg") });
  await page.click("#radarToggle");
  await expect(page.locator("#radarWrap")).toHaveClass("big");
  await page.click("#radarToggle");
  await page.click("#flightMenu");
  await page.click("#goHome");
  await page.click('[data-visit="metro"]');
  await expect(page.locator("body")).toHaveAttribute("data-view", "surface");
  await expect(page.locator("#loadingFlight")).toHaveCount(0, {
    timeout: 18000,
  });
  await page.waitForTimeout(900);
  expect(failures).toEqual([]);
});

test("night chase has its own invite, steering assist and a seamless exit", async ({
  page,
}) => {
  const faults = [];
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /WebGL|shader|GL_INVALID/i.test(m.text()))
      faults.push(m.text());
  });
  await page.goto("/");
  await page.click("#nightChase");
  await expect(page.locator("#liveCode")).toHaveText("Night chase", {
    timeout: 18000,
  });
  await page.click("#trackAssist");
  await expect(page.locator("#trackAssist")).toContainText("Manual");
  await expect(page.locator("#remaining")).toContainText("Skyline");
  await page.click("#pilots");
  await expect(page.locator("#worldLink")).toHaveValue(/world=metro&night=1/);
  await page.click("#close");
  await page.click("#roam");
  await expect(page.locator("#frags")).toHaveText("FREE ROAM");
  await expect(page.locator("#liveCode")).toHaveText("City at night");
  await page.goto("/?chase=1");
  await expect(page.locator("#liveCode")).toHaveText("Night chase", {
    timeout: 18000,
  });
  await page.keyboard.press("g");
  await expect(page.locator("#trackAssist")).toContainText("Manual");
  expect(faults).toEqual([]);
});

test("inspect the Caldera rider and companions, ride and return", async ({
  page,
}) => {
  const faults = [];
  page.on("pageerror", (e) => faults.push(e.message));
  await page.goto("/?world=dust&crew=1");
  await expect(page.locator("#pitCrew strong")).toHaveText("Ash", {
    timeout: 20000,
  });
  for (const name of ["Switch", "Brass", "Mote", "Ash"]) {
    await page.click("#nextDroid");
    await expect(page.locator("#pitCrew strong")).toHaveText(name);
  }
  await page.click("#backBike");
  await expect(page.locator("#pitCrew")).toHaveCount(0);
  await page.click("#contracts");
  await page.click("#workshop");
  await expect(page.locator("#pitCrew strong")).toHaveText("Ash");
  await page.keyboard.press("Escape");
  await expect(page.locator("#pitCrew")).toHaveCount(0);
  await page.click("#changeCam");
  await expect(page.locator("#bridge")).toHaveClass(/pov/);
  await page.click("#flightMenu");
  await page.click("#goHome");
  await expect(page.locator("#training")).toBeVisible();
  expect(faults).toEqual([]);
});
