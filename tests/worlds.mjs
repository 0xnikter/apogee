import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { controller, rotate } from "../lib/handling.js";
import { rig } from "../src/rig.js";
import { course, worldModule } from "../src/course.js";
import { receiver } from "../src/relay.js";

// Exercise the real procedural geography and collisions without creating a GPU
// context in Node. Canvas textures only need a no-op drawing context here.
const ctx = new Proxy({}, { get: () => () => ctx });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
globalThis.innerWidth = 1366;
globalThis.innerHeight = 768;

test("short taps are progressive and frame-rate independent, camera remains level", () => {
  const turns = [];
  for (const hz of [30, 60, 120]) {
    const camera = new T.PerspectiveCamera(),
      view = rig(camera, "dust");
    const controls = controller(),
      p = { yaw: 0, pitch: 0, x: 0, y: 4, z: 0, bank: 0.8 };
    view.update(0, p, false);
    for (let i = 0; i < 2 * hz; i++) {
      const { yaw } = controls.step(i < hz / 15 ? 1 : 0, 0, 1 / hz);
      rotate(p, 1 / hz, yaw * 1.53, 0);
      view.update(1 / hz, p, false);
    }
    assert.equal(camera.rotation.z, 0);
    assert.ok(Math.abs(camera.rotation.y) < 0.0001);
    turns.push((p.yaw * 180) / Math.PI);
    assert.ok(turns.at(-1) > 1 && turns.at(-1) < 1.5);
  }
  assert.ok(Math.max(...turns) - Math.min(...turns) < 0.08);
});
test("mouse drag keeps an independent heading as the vehicle turns", () => {
  const camera = new T.PerspectiveCamera(),
    view = rig(camera, "dust"),
    p = { x: 0, y: 2, z: 0, yaw: 0, pitch: 0 };
  view.update(0, p, false);
  for (const [type, clientX] of [
    ["pointerdown", 500],
    ["pointermove", 650],
    ["pointerup", 650],
  ]) {
    view.point({ type, pointerId: 1, clientX, clientY: 100 }, false);
  }
  for (let i = 0; i < 60; i++) view.update(1 / 60, p, false);
  const yaw = camera.rotation.y;
  assert.ok(Math.abs(yaw) > 0.2);
  assert.equal(p.yaw, 0);
  p.yaw = -1.85;
  p.bank = -0.9;
  for (let i = 0; i < 60; i++) view.update(1 / 60, p, false);
  assert.ok(Math.abs(camera.rotation.y - yaw) < 0.001);
  assert.equal(camera.rotation.z, 0);
  view.center();
  for (let i = 0; i < 180; i++) view.update(1 / 60, p, false);
  assert.ok(Math.abs(camera.rotation.y + p.yaw) < 0.06);
});

test("two pilots can combine different tuned channels without undoing each other", () => {
  const a = receiver("dust", 3),
    b = receiver("dust", 3);
  for (let i = 0; i < 5; i++) {
    for (let k = 0; k < 8; k++) (i % 2 ? a : b).turn(i);
  }
  assert.equal(a.status().complete, false);
  assert.equal(b.status().complete, false);
  a.receive(b.status().bits);
  b.receive(a.status().bits);
  assert.ok(a.status().complete && b.status().complete);
});

for (const planet of ["dust", "metro", "tide"]) {
  test(
    planet +
      " has traversable five-stop missions, working terminals, save data and optional races",
    async () => {
      const module = await worldModule(planet);
      const scene = new T.Scene(),
        axes = controller();
      let hits = 0,
        elapsed = 0,
        saved,
        done = false;
      const r = course(
        scene,
        module,
        { ship: 0, tune: "balanced", name: "QA test" },
        {
          planet,
          save(k, s) {
            saved = structuredClone(s);
          },
          read() {},
          crash() {
            hits++;
          },
          finished() {
            done = true;
          },
          signal() {},
          notify() {},
        },
      );
      const dt = 1 / 25;
      const step = (drive = 0, yaw = 0, pitch = 0, cam = 0) => {
        elapsed += dt;
        return r.step(
          dt,
          elapsed,
          {
            ...axes.step(yaw, pitch, dt),
            drive,
            boost: false,
            throttle: 0,
            cameraYaw: cam,
          },
          false,
        );
      };
      let s = step(),
        p = s.p;
      assert.equal(s.state, "free");
      assert.equal(p.speed, 0);
      const start = p.y;
      for (let i = 0; i < 30; i++) s = step(0, 0, 1);
      assert.ok(p.y > start + 2);
      assert.equal(p.speed, 0);
      for (let i = 0; i < 40; i++) s = step();
      const wait = (fn, seconds = 15) => {
        for (let n = 0; n < seconds / dt; n++) {
          s = step();
          if (fn(s)) return;
        }
        assert.fail("Timed out in " + s.state + " on stage " + s.stage);
      };
      for (const job of ["rescue", "cargo"]) {
        r.world.routes.start(job);
        s = step();
        for (let k = 0; k < 5; k++) {
          if (p.landed) {
            r.launch();
            wait((v) => v.state === "free");
          }
          assert.ok(r.world.assist());
          wait((v) => v.state === "parked", 150);
          if (job === "rescue" && (k === 0 || k === 2)) {
            r.world.dismount();
            s = step();
            assert.ok(p.walker);
            for (let n = 0; n < 160 && !s.terminal; n++) {
              const w = p.walker;
              s = step(1, 0, 0, Math.atan2(s.target.x - w.x, w.z - s.target.z));
            }
            assert.ok(s.terminal);
            const radio = r.world.routes.receiver();
            for (let i = 0; i < radio.status().count; i++)
              for (let n = 0; n < 8; n++) radio.turn(i);
            assert.equal(radio.status().complete, true);
            r.world.routes.complete();
            s = step();
            r.world.dismount();
            s = step();
            assert.equal(p.walker, null);
          } else wait((v) => v.stage !== k + 1 || !v.job);
          assert.equal(saved.step, (k + 1) % 5);
        }
        assert.equal(s.job, null);
        assert.equal(s.credits, job === "rescue" ? 700 : 1250);
      }
      assert.equal(saved.cleared, true);
      assert.equal(r.world.routes.upgrade(), true);
      assert.equal(r.world.routes.upgrade(), false);
      assert.equal(saved.credits, 1100);
      r.trial();
      r.launch();
      for (let n = 0; n < 1800 && !done; n++)
        s = r.step(
          dt,
          (elapsed += dt),
          { yaw: 0, pitch: 0, boost: true, throttle: 0.67 },
          true,
        );
      assert.ok(done);
      assert.equal(s.n, 14);
      assert.equal(hits, 0);
      r.dispose();
    },
  );
}

test("night chase has a moving courier, failure, a guided run and a return to the city", async () => {
  const scene = new T.Scene(),
    module = await worldModule("metro");
  let saved = 0,
    crashes = 0;
  const ends = [];
  const r = course(
    scene,
    module,
    { ship: 0, tune: "balanced", name: "QA test" },
    {
      planet: "metro",
      pursuit: true,
      read() {
        return 0;
      },
      save(k, v) {
        if (k === "best.night") saved = v;
      },
      crash() {
        crashes++;
      },
      signal() {},
      notify() {},
      pursuitEnd(info) {
        ends.push(info);
      },
    },
  );
  let clock = 0;
  function step(help = false, pitch = 0, yaw = 0, drive = 0) {
    const dt = 1 / 25;
    clock += dt;
    return r.step(dt, clock, { drive, yaw, pitch, boost: false }, help, []);
  }
  const first = step();
  assert.equal(first.pursuit, true);
  const start = first.target.z;
  for (let i = 0; i < 420; i++) step();
  assert.ok(first.target.z < start - 100);
  assert.equal(ends.length, 1);
  assert.equal(ends[0].win, false);
  r.startChase();
  const stages = new Set();
  for (let i = 0; i < 1850 && ends.length === 1; i++) {
    const frame = step(true);
    stages.add(frame.stage);
    assert.ok(frame.integrity > 0);
  }
  assert.deepEqual([...stages], [0, 1, 2]);
  assert.equal(ends.at(-1).win, true);
  assert.equal(ends.at(-1).assist, true);
  assert.equal(crashes, 0);
  assert.equal(saved, 0);
  r.startChase();
  for (let i = 0; i < 90; i++) step(false, 0, 1);
  assert.ok(crashes > 0);
  r.freeFlight();
  const state = step();
  assert.equal(state.racing, false);
  assert.equal(state.state, "free");
  r.dispose();
  assert.equal(scene.children.length, 0);
});
