import * as T from "three";
import { approachAngle, clamp, wrap, ease } from "../lib/handling.js";

// Horizontal reference is fixed to world up. The chase arm can swivel
// independently of vehicle roll, pitch, and collision impulses.
export function rig(camera, planet) {
  const surface = !!planet,
    bike = planet === "dust";
  const focus = new T.Vector3(),
    arm = new T.Vector3(),
    test = new T.Vector3();
  let yaw = 0,
    pitch = 0,
    pan = 0,
    tilt = 0,
    held = false,
    orbit = false,
    drag = null,
    spin = 0;
  let first = true,
    armLength = 1,
    wasWalking = false,
    prevY = 0;
  const center = () => {
    held = orbit = false;
    drag = null;
    pan = tilt = 0;
  };
  function point(e, inside) {
    if (e.type === "dblclick") {
      center();
      return;
    }
    if (e.type === "pointerdown") {
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        yaw,
        pitch,
        moved: false,
      };
      return;
    }
    if (e.pointerId !== drag?.id) return;
    if (e.type === "pointermove") {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      held = drag.moved = true;
      orbit = false;
      const speed = clamp(4.6 / innerWidth, 0.0038, 0.0085);
      pan = wrap(drag.yaw + dx * speed);
      tilt = clamp(drag.pitch - dy * speed, -1.05, inside ? 1.12 : 0.9);
    } else {
      const tap = !drag.moved && e.type === "pointerup";
      drag = null;
      return tap;
    }
  }
  function update(dt, p, inside, race, flyby = false) {
    const w = p.walker,
      subject = w || p,
      portrait = innerWidth < innerHeight;
    const aspect = innerWidth / innerHeight;
    if (!!w !== wasWalking) {
      pan = yaw;
      held = !!w;
      tilt = 0;
      wasWalking = !!w;
    }
    const heading = held ? pan : p.yaw;
    const gap = wrap(heading - yaw);
    const target =
      held || !surface || inside
        ? heading
        : yaw + Math.sign(gap) * Math.max(0, Math.abs(gap) - 0.045);
    yaw = wrap(
      first
        ? heading
        : approachAngle(
            yaw,
            target,
            dt,
            held ? 0.069 : inside ? 0.11 : surface ? 0.24 : 0.145,
            held ? 7.2 : surface ? 1.84 : 2.55,
          ),
    );
    pitch = ease(
      pitch,
      held ? tilt : p.pursuit ? p.sightline * 0.86 : surface ? 0 : p.pitch,
      dt,
      held ? 0.07 : 0.155,
    );
    if (flyby) {
      if (!orbit) spin = yaw;
      orbit = true;
      spin += 0.43 * dt;
      yaw = spin;
      pitch = -0.11;
    }
    const fov = inside ? (portrait ? 83 : 76) : portrait ? 75 : 61;
    camera.fov = first
      ? fov
      : ease(camera.fov, fov + (p.boosting ? 3.5 : 0), dt, 0.5);
    camera.aspect = aspect;
    camera.near = 0.066;
    camera.far = 6000;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.rotation.set(pitch, -yaw, 0, "YXZ");
    focus.set(subject.x, subject.y, subject.z);
    if (first || Math.abs(prevY - focus.y) > 4) prevY = focus.y;
    prevY = ease(prevY, focus.y, dt, bike ? 0.092 : 0.046);
    focus.y = prevY;
    if (inside) {
      focus.y += w ? 1.65 : bike ? 1.15 : 0.42;
      camera.position.copy(focus);
    } else {
      if (w) focus.y += 1.07;
      const dist =
        (w ? 4.65 : bike ? 8.35 : p.pursuit ? 14.1 : 12.3) *
        (portrait ? (w ? 1.24 : 1.42) : 1);
      const height = w
        ? 1.18
        : dist * (bike ? 0.315 : p.pursuit ? 0.417 : surface ? 0.29 : 0.236);
      arm.set(0, height, dist).applyQuaternion(camera.quaternion);
      let extent = 1;
      if (race) {
        for (let i = 1; i <= 12; i++) {
          test.copy(focus).addScaledVector(arm, i / 12);
          if (race.blocked(test, 0.36)) {
            extent = Math.max(0.12, (i - 1) / 12);
            break;
          }
        }
      }
      armLength = Math.min(extent, ease(armLength, extent, dt, 0.26));
      camera.position.copy(focus).addScaledVector(arm, armLength);
      if (race) {
        const floor = race.ground(camera.position.x, camera.position.z) + 0.49;
        if (camera.position.y < floor) {
          const diff = floor - camera.position.y;
          camera.position.y = floor;
          camera.rotateX(-Math.atan2(diff, dist * armLength));
        }
      }
      camera.rotateX(
        flyby
          ? -0.26
          : w
            ? -0.162
            : p.pursuit
              ? -0.209
              : surface
                ? -0.135
                : -0.059,
      );
    }
    first = false;
    return { x: wrap(p.yaw - yaw), y: pitch - (surface ? 0 : p.pitch) };
  }
  return {
    update,
    point,
    center,
    freeze() {
      if (held) {
        center();
        return false;
      }
      held = true;
      pan = yaw;
      tilt = pitch;
      return true;
    },
    yaw: () => yaw,
    release() {
      drag = null;
    },
    reset() {
      center();
      first = true;
      pitch = 0;
    },
    turn(v) {
      if (v) {
        if (!held) {
          held = true;
          pan = yaw;
          tilt = pitch;
        }
        pan += v;
      }
    },
  };
}
