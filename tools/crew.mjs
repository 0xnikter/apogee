// Bake each rigid portion of the Three.js crew to the Unreal procedural kit.
// Run from the repository root with node tools/crew.mjs > Unreal/Source/Apogee/Workshop.inl
import * as T from "three";
import { mechanic, crawler, scout } from "../src/depot.js";
const fabric = {
  make() {
    const node = new T.Group();
    node.userData.primitives = [];
    const b = { assemble: () => node };
    for (const shape of ["rod", "box", "sphere", "drum", "ring"])
      b[shape] = (c, ...args) =>
        node.userData.primitives.push({ shape, c, args });
    return b;
  },
};
const f = (x) => +x.toFixed(5);
const v = (p) => "V(" + [f(-p.z), f(p.x), f(p.y)].join(",") + ")";
function part(name, g) {
  console.log("static void " + name + "(FKit& K)\n{");
  g.updateMatrixWorld(true);
  g.traverse((n) => {
    const loc = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(n.matrixWorld);
    for (const { shape, c, args: a } of n.userData.primitives || []) {
      const col =
        "Paint(0x" +
        (c & 0xffffff).toString(16) +
        (c > 0xffffff ? ",1,.92" : "") +
        ")";
      const pipe = (p, q, r, t = r, N = 10) =>
        console.log(
          `    K.Pipe(${v(p)},${v(q)},${f(r)},${col},${N},Surface,${f(t)});`,
        );
      const [x, y, z, r, h = r, t = r, N = 12, rot] = a,
        p = loc(x, y, z);
      if (shape === "rod") pipe(p, loc(r, h, t), N);
      if (shape === "sphere")
        console.log(
          `    K.Orb(${v(p)},V(${f(t)},${f(r)},${f(h)}),${col},Surface,${N},${N / 2});`,
        );
      if (shape === "box")
        console.log(
          `    K.Box(${v(p)},V(${f(t)},${f(r)},${f(h)}),${col},Surface,${f(N?.[1] || 0)});`,
        );
      if (shape === "drum") {
        const d = new T.Vector3(0, h / 2, 0);
        if (rot) d.applyEuler(new T.Euler(...rot));
        const start = new T.Vector3(x, y, z).sub(d),
          end = new T.Vector3(x, y, z).add(d);
        pipe(
          start.applyMatrix4(n.matrixWorld),
          end.applyMatrix4(n.matrixWorld),
          r,
          t,
          N,
        );
      }
      if (shape === "ring") {
        const e = new T.Euler(...(a[6] || [Math.PI / 2, 0, 0]));
        const q = (i) =>
          new T.Vector3(
            r * Math.cos((i * Math.PI) / 8),
            r * Math.sin((i * Math.PI) / 8),
            0,
          )
            .applyEuler(e)
            .add(p);
        for (let i = 0; i < 16; i++) pipe(q(i), q(i + 1), h, h, 6);
      }
    }
  });
  console.log("}");
}
console.log("// Generated from src/depot.js by tools/crew.mjs.");
for (const [name, actor] of [
  ["Switch", mechanic(fabric)],
  ["Brass", crawler(fabric)],
]) {
  const head = actor.g.children[1];
  actor.update(1.7, 0.32);
  actor.g.remove(head);
  head.rotation.set(0, 0, 0);
  part("Make" + name + "Frame", actor.g);
  part("Make" + name + "Head", head);
}
part("MakeMote", scout(fabric));
