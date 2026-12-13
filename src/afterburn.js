import * as T from "three";
import { sprite } from "./world.js";
import { sound } from "./audio.js";

const V = T.Vector3;
export function specialFX(scene) {
  const active = [],
    root = new T.Group();
  scene.add(root);
  const bolt = new T.CylinderGeometry(0.062, 0.062, 1, 6),
    axis = new V(0, 1, 0);
  const core = new T.MeshBasicMaterial({ color: 0xffffff });
  const shard = new T.OctahedronGeometry(1),
    hot = new T.MeshBasicMaterial({ color: 0xff9a34 });
  function flash(pos, size, color, duration) {
    const flare = sprite(root, color, pos.x, pos.y, pos.z, size);
    add(
      flare,
      duration,
      (t) => {
        flare.scale.setScalar(size * (0.6 + t));
        flare.material.opacity = (1 - t) ** 1.5;
      },
      () => flare.material.dispose(),
    );
  }
  function add(object, duration, animate, dispose) {
    active.push({ object, duration, t: 0, animate, dispose });
  }
  function pulse(from, to, you, hit) {
    const dir = to.clone().sub(from),
      distance = dir.length();
    if (distance < 0.01) return;
    dir.normalize();
    const length = Math.min(distance * 0.55, 22);
    const group = new T.Group();
    root.add(group);
    group.quaternion.setFromUnitVectors(axis, dir);
    const c = you ? 0x4ffaff : 0xff4924;
    for (const i of [-1, 1]) {
      const ray = new T.Mesh(bolt, core);
      ray.scale.set(1, length, 1);
      ray.position.x = i * 0.93;
      group.add(ray);
      const glow = new T.Mesh(
        bolt,
        new T.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.6,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(3.2, length, 3.2);
      glow.position.x = ray.position.x;
      group.add(glow);
      sprite(group, c, ray.position.x, length * 0.5, 0, 3.3);
    }
    add(
      group,
      0.145,
      (t) => {
        group.position
          .copy(from)
          .addScaledVector(dir, length * 0.5 + (distance - length) * t);
      },
      () => {
        for (const obj of group.children)
          if (obj.material !== core) obj.material.dispose();
        if (hit) flash(to, 7.5, c, 0.24);
      },
    );
    if (you) sound("pulse");
  }
  function boom(pos, big = true) {
    const f = big ? 1 : 0.65;
    flash(pos, 49 * f, 0xff682b, 1.22);
    flash(pos, 27 * f, 0xffedb0, 0.54);
    const shock = new T.Mesh(
      new T.RingGeometry(0.95, 1, 80),
      new T.MeshBasicMaterial({
        color: 0xffb255,
        side: T.DoubleSide,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    shock.position.copy(pos);
    shock.rotation.set(-1.32, 0.1, 0.2);
    root.add(shock);
    add(
      shock,
      0.85,
      (t) => {
        shock.scale.setScalar(28 * f * (1 - (1 - t) ** 2));
        shock.material.opacity = (1 - t) ** 3;
      },
      () => {
        shock.material.dispose();
        shock.geometry.dispose();
      },
    );
    const pieces = new T.InstancedMesh(shard, hot, 72);
    pieces.position.copy(pos);
    root.add(pieces);
    pieces.frustumCulled = false;
    const drifts = Array.from({ length: 72 }, () =>
      new V().randomDirection().multiplyScalar(5 + 32 * Math.random()),
    );
    const dummy = new T.Object3D();
    add(
      pieces,
      1.45,
      (t) => {
        drifts.forEach((v, i) => {
          dummy.position.copy(v).multiplyScalar((1 - (1 - t) ** 1.7) * f);
          dummy.quaternion.setFromUnitVectors(axis, v.clone().normalize());
          dummy.scale
            .set(0.14, 1.42, 0.09)
            .multiplyScalar((1 - t) * f * (0.36 + (i % 5) * 0.33));
          dummy.updateMatrix();
          pieces.setMatrixAt(i, dummy.matrix);
        });
        pieces.instanceMatrix.needsUpdate = true;
      },
      () => pieces.dispose(),
    );
    for (let i = 0; i < 14; i++) {
      const drift = drifts[i].clone().multiplyScalar(0.32 * f);
      const smoke = sprite(
        root,
        i % 2 ? 0xffbe64 : 0xdf5612,
        0,
        0,
        0,
        6,
        6,
        true,
      );
      add(
        smoke,
        0.9 + Math.random() * 0.7,
        (t) => {
          smoke.position.copy(pos).addScaledVector(drift, Math.sqrt(t));
          smoke.material.opacity = 0.95 * (1 - t * t);
          smoke.material.rotation = i + t;
          smoke.material.color
            .setRGB(1, 0.47 + (i % 2) * 0.5, 0.09)
            .multiplyScalar(2.4 * (1 - t) ** 4 + 0.02);
          smoke.scale.setScalar((3 + 8 * t) * f);
        },
        () => smoke.material.dispose(),
      );
    }
  }
  function update(dt) {
    for (let i = active.length - 1; i >= 0; i--) {
      const e = active[i];
      e.t += dt;
      if (e.t >= e.duration) {
        e.object.removeFromParent();
        e.dispose?.();
        active.splice(i, 1);
      } else e.animate(e.t / e.duration);
    }
  }
  return {
    boom,
    pulse,
    update,
    dispose() {
      for (const e of active) e.dispose?.();
      root.removeFromParent();
      bolt.dispose();
      core.dispose();
      hot.dispose();
      shard.dispose();
    },
  };
}
