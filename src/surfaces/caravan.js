import * as T from "three";

// Caldera's salt traders built into the banks of the dry river. The yards,
// cloth and markers share a material and a single static batch per district.
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const clay = 0xb65a34,
  chalk = 0xeec092,
  ochre = 0xff9f28,
  rust = 0xd94a23,
  shade = 0x34232a,
  coal = 0x201e26,
  iron = 0x5c4944,
  copper = 0xbe7041,
  cream = 0xffe6bd,
  blue = 0x1b6474,
  cyan = 0x73faff,
  amber = 0xffb054;
const fabrics = [rust, blue, ochre, 0x993844, 0x147879];
const V = (...xyz) => new T.Vector3(...xyz);
const at = (x, y, z, a, r) => [x + sin(a) * r, y, z + cos(a) * r];

class Yard {
  xyz = [];
  pigments = [];
  indices = [];
  extra = [];
  point([x, y, z], c, power = 0, wave = 0, light = 1) {
    const i = this.xyz.length / 3,
      rgb = new T.Color(c);
    this.xyz.push(x, y, z);
    this.pigments.push(rgb.r * light, rgb.g * light, rgb.b * light);
    this.extra.push(power, wave);
    return i;
  }
  grid(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d);
  }
  face(A, B, C, D, color, glow = 0) {
    const i = this.xyz.length / 3;
    for (const p of [A, B, C, D]) this.point(p, color, glow);
    this.grid(i, i + 1, i + 2, i + 3);
  }
  // An annular sweep of a stepped profile. Each step has its own paint,
  // giving the edges of deep overhangs a distinct line of warm bounce.
  turn(x, y, z, profile, count = 24, a = 0, b = tau) {
    for (let i = 1; i < profile.length; i++) {
      const [h, r, c, glow] = profile[i],
        [q, s] = profile[i - 1];
      const first = this.xyz.length / 3;
      for (let j = 0; j <= count; j++) {
        const theta = a + ((b - a) * j) / count;
        const u = sin(theta),
          v = cos(theta);
        this.point([x + s * u, y + q, z + s * v], c, glow, 0, h > q ? 0.8 : 1);
        this.point([x + r * u, y + h, z + r * v], c, glow);
        if (j) {
          const k = first + j * 2;
          this.grid(k - 2, k, k + 1, k - 1);
        }
      }
    }
  }
  beam(start, end, r, c, power = 0, n = 6, s = r) {
    const a = V(...start),
      b = V(...end),
      d = b.clone().sub(a).normalize();
    const u = d
      .clone()
      .cross(Math.abs(d.y) < 0.8 ? V(0, 1, 0) : V(1, 0, 0))
      .normalize();
    const v = d.clone().cross(u);
    const first = this.xyz.length / 3;
    for (let j = 0; j < n; j++) {
      const angle = (j * tau) / n;
      const arm = u
        .clone()
        .multiplyScalar(cos(angle))
        .addScaledVector(v, sin(angle));
      this.point(a.clone().addScaledVector(arm, r).toArray(), c, power);
      this.point(b.clone().addScaledVector(arm, s).toArray(), c, power);
      const ix = first + 2 * j,
        next = first + 2 * ((j + 1) % n);
      this.grid(ix, next, next + 1, ix + 1);
    }
    for (let j = 1; j < n - 1; j++) {
      const k = first + 2 * j;
      this.indices.push(first, k + 2, k, first + 1, k + 1, k + 3);
    }
  }
  mesh(mat) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("pigment", new T.Float32BufferAttribute(this.pigments, 3));
    g.setAttribute("effect", new T.Float32BufferAttribute(this.extra, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }
}

function finish(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
    attribute vec3 pigment;
    attribute vec2 effect;
    uniform float time;
    varying vec3 color0, world, normal0;
    varying float lamp;
    void main(){
      vec3 p=position;
      float breeze=sin(2.4*time+p.z*1.7+p.x*.72)+.38*sin(4.3*time+p.x*2.15);
      p.y+=effect.y*breeze;
      p.x+=effect.y*.48*sin(3.1*time+p.z);
      color0=pigment; lamp=effect.x;
      normal0=mat3(modelMatrix)*normal;
      world=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    uniform sampler2D grain;
    uniform vec3 sunAxis;
    varying vec3 world,normal0,color0;
    varying float lamp;
    void main(){
      vec3 view=cameraPosition-world;
      float distance0=length(view);
      vec3 eye=view/max(.001,distance0);
      vec3 N=normalize(normal0);
      if(dot(N,eye)<0.) N=-N;
      float sun=max(0.,dot(N,sunAxis));
      vec2 uv=world.xz+world.y*vec2(.43,.88);
      vec4 fleck=texture2D(grain,uv*.053);
      float wash=texture2D(grain,vec2(world.x-world.z,world.y*.31)*.23).b;
      float scratch=1.-smoothstep(.021,.095,abs(fleck.b-.49)+max(.0,.48-wash));
      float streaks=texture2D(grain,vec2(world.x+world.z,world.y*.08)*.33).g;
      float patina=smoothstep(.43,.62,streaks)*smoothstep(.42,.64,wash);
      float relief=.53+.42*fleck.r+.44*wash-.2*scratch-.16*patina;
      vec3 light=mix(vec3(.48,.25,.175),vec3(.69,.75,.93),.5+.5*N.y);
      vec3 col=color0*relief*(light+vec3(2.04,1.35,.86)*sun);
      col*=mix(vec3(.82,.61,.53),vec3(1.),smoothstep(-2.,3.,world.y));
      float rim=pow(1.-clamp(dot(N,eye),0.,1.),3.);
      col+=vec3(.99,.53,.27)*rim*(.03+.22*sun);
      col+=vec3(1.,.72,.49)*pow(max(0.,dot(reflect(-sunAxis,N),eye)),24.)*.37;
      col+=color0*lamp;
      float haze=1.-exp(-distance0*.00205);
      vec3 air=mix(vec3(.55,.28,.22),vec3(1.,.53,.22),pow(max(0.,dot(-eye,sunAxis)),6.));
      gl_FragColor=vec4(mix(col,air,max(haze,smoothstep(290.,620.,distance0))),1.);
      #include <colorspace_fragment>
    }`,
  });
}

// Loose, tied awnings. Cords stay fixed while the textile bellies breathe.
function shadeSail(g, x, y, z, a, b, r, depth, c) {
  const outer = r + depth;
  const point = (u, t) => {
    const angle = a + (b - a) * u;
    const sag = sin(u * PI) * 0.92 + sin(t * PI) * 0.72;
    return at(
      x,
      y - 1.13 * t - sag + 0.11 * sin(8 * PI * u) * t,
      z,
      angle,
      r + depth * t,
    );
  };
  for (let i = 0; i < 10; i++) {
    const col = i === 1 || i === 8 ? cream : c;
    for (let j = 0; j < 5; j++) {
      const start = g.xyz.length / 3;
      for (const [u, t] of [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]) {
        g.point(
          point(u / 10, t / 5),
          col,
          0.12,
          (0.17 * sin((PI * u) / 10) * t) / 5,
          0.87 + 0.13 * cos(u * 1.85),
        );
      }
      g.grid(start, start + 1, start + 2, start + 3);
    }
    const p = point(i / 10, 1),
      q = point((i + 1) / 10, 1);
    g.beam(p, q, 0.045, coal, 0, 4);
    g.face(p, q, [q[0], q[1] - 0.46, q[2]], [p[0], p[1] - 0.46, p[2]], col);
    if (i % 3 === 0)
      g.beam(
        [q[0], q[1] - 0.47, q[2]],
        [q[0], q[1] - 0.64, q[2]],
        0.071,
        amber,
        1.43,
      );
  }
  for (const angle of [a, b]) {
    const [u, , v] = at(x, y, z, angle, outer);
    g.beam([u, y - 11, v], [u, y - 0.57, v], 0.093, iron);
    g.beam([u, y - 0.57, v], [u, y - 0.22, v], 0.123, amber, 1.3);
    g.beam(at(x, y, z, angle, r), [u, y - 0.57, v], 0.05, shade);
  }
}

function workshop(g, x, y, z, r, side, flag) {
  const forward = -side * 1.05;
  const color = fabrics[flag % fabrics.length];
  g.turn(
    x,
    y,
    z,
    [
      [-7, r * 1.08],
      [1.2, r * 1.06, clay],
      [1.5, r, iron],
      [5.3, r * 0.99, shade],
      [5.45, r * 1.11, iron],
      [5.65, r * 1.11, chalk],
      [5.84, r * 1.09, rust],
      [5.9, r * 1.08, amber, 1.1],
      [6.06, r * 1.05, cream],
      [6.44, r * 0.87, clay],
      [7.03, r * 0.83, chalk],
      [7.09, r * 0.8, iron],
      [8.6, r * 0.78, blue],
      [8.8, r * 0.91, shade],
      [9.1, r * 0.91, chalk],
      [9.38, r * 0.84, color],
      [9.56, r * 0.75, cream],
      [10.49, r * 0.63, chalk],
      [11.3, r * 0.42, clay],
      [11.53, r * 0.25, clay],
      [11.54, 0.01, iron],
    ],
    32,
  );
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16;
    g.beam(
      at(x, y + 7, z, a, 0.81 * r),
      at(x, y + 8.76, z, a, 0.79 * r),
      0.093,
      iron,
    );
    g.turn(
      x,
      y,
      z,
      [
        [7.23, 0.818 * r],
        [7.57, 0.82 * r, j % 5 === 1 ? cyan : amber, j % 5 === 1 ? 1.31 : 0.56],
      ],
      2,
      a + 0.038,
      a + 0.26,
    );
    if (j % 2 === 0)
      g.beam(
        at(x, y - 0.23, z, a, r * 1.08),
        at(x, y + 5.73, z, a, r * 1.015),
        0.35,
        chalk,
        0,
        7,
        0.242,
      );
  }
  for (let j = -1; j < 2; j++) {
    const a = forward + j * 0.82;
    g.turn(
      x,
      y,
      z,
      [
        [0.25, r * 1.08],
        [0.48, r * 1.09, iron],
        [4.52, r * 1.02, coal],
        [4.65, r * 1.02, amber, 1.5],
        [5.04, r * 1.05, color],
      ],
      8,
      a - 0.32,
      a + 0.32,
    );
    for (let i = 0; i < 6; i++)
      g.turn(
        x,
        y,
        z,
        [
          [3.26 + i * 0.18, r * 1.065],
          [3.32 + i * 0.18, r * 1.065, iron],
        ],
        6,
        a - 0.31,
        a + 0.31,
      );
    for (let q of [-1, 1]) {
      g.beam(
        at(x, y, z, a + 0.31 * q, r * 1.1),
        at(x, y + 4.8, z, a + 0.31 * q, r * 1.06),
        0.14,
        clay,
      );
      g.beam(
        at(x, y + 1, z, a + 0.31 * q, r * 1.105),
        at(x, y + 2.55, z, a + 0.31 * q, r * 1.08),
        0.1,
        cyan,
        1.28,
      );
    }
    // Corrugated door leaves and exposed hydraulic guides.
    for (let i = 0; i < 8; i++) {
      const start = a - 0.28 + i * 0.069;
      g.turn(
        x,
        y,
        z,
        [
          [0.12, r * 1.104],
          [2.99, r * 1.068, i % 2 ? iron : shade],
          [3.14, r * 1.073, copper],
        ],
        2,
        start,
        start + 0.061,
      );
    }
    g.turn(
      x,
      y,
      z,
      [
        [1.17, r * 1.106],
        [1.28, r * 1.106, color],
        [1.36, r * 1.102, cream],
      ],
      10,
      a - 0.271,
      a + 0.271,
    );
    const tank = at(x, y, z, a - 0.224, r * 1.22);
    g.turn(
      ...tank,
      [
        [-0.9, 0.46],
        [0.28, 0.48, iron],
        [0.38, 0.54, shade],
        [1.43, 0.5, clay],
        [1.5, 0.51, cream],
        [1.71, 0.48, color],
        [1.82, 0.38, iron],
        [1.88, 0.04, coal],
      ],
      10,
    );
    g.beam(
      [tank[0], y + 1.86, tank[2]],
      [tank[0], y + 2.06, tank[2]],
      0.08,
      copper,
    );
    // Half-height wall rib with inset position lights.
    for (let k = 0; k < 4; k++) {
      const f = a - 0.17 + k * 0.087;
      g.turn(
        x,
        y,
        z,
        [
          [3.88, r * 1.085],
          [4.02, r * 1.085, k === 0 ? cyan : amber, 1.22],
        ],
        1,
        f,
        f + 0.065,
      );
    }
    shadeSail(
      g,
      x,
      y + 5.75,
      z,
      a - 0.39,
      a + 0.39,
      1.07 * r,
      4.2,
      fabrics[(flag + j + 5) % 5],
    );
  }
  for (let j = 0; j < 3; j++) {
    const xx = x + side * (j - 1) * r * 0.35,
      h = y + 11.15 + j * 1.75;
    g.beam([xx, y + 8, z], [xx, h, z], 0.41, iron);
    g.beam([xx, h, z], [xx, h + 0.38, z], 0.51, cream);
    g.beam([xx, h + 0.38, z], [xx, h + 1.46, z], 0.49, clay);
    g.beam([xx, h + 1.46, z], [xx, h + 1.51, z], 0.535, amber, 1);
  }
}

// Scimitar vanes suspended in a rim drive.
function rotor() {
  const blades = new Yard();
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7;
    const Q = (r, w, d) => [
      r * cos(a) - w * sin(a),
      r * sin(a) + w * cos(a),
      d,
    ];
    for (const [lo, hi, w, v, d, e, c] of [
      [0.08, 0.44, 0.03, 0.107, 0.04, 0.067, chalk],
      [0.44, 0.73, 0.107, 0.162, 0.067, 0.093, cream],
      [0.73, 0.82, 0.162, 0.146, 0.093, 0.069, rust],
      [0.82, 0.88, 0.146, 0.129, 0.069, 0.055, cream],
    ]) {
      blades.face(
        Q(lo, w * 0.53, d),
        Q(hi, v * 0.53, e),
        Q(hi, -v, -e * 0.35),
        Q(lo, -w, -d * 0.35),
        c,
      );
    }
  }
  blades.beam([0, 0, -0.17], [0, 0, 0.19], 0.155, iron, 0, 12, 0.089);
  blades.beam([0, 0, 0.17], [0, 0, 0.204], 0.097, amber, 1.42, 12, 0.064);
  return blades;
}

function turbine(g, x, y, z, h, r, side) {
  g.turn(
    x,
    y,
    z,
    [
      [-6, r * 0.49],
      [3, r * 0.38, clay],
      [5, r * 0.31, chalk],
      [h * 0.65, r * 0.13, chalk],
      [h * 0.68, r * 0.13, rust],
      [h * 0.81, r * 0.12, cream],
      [h, r * 0.097, iron],
    ],
    10,
  );
  for (let i = 0; i < 8; i++) {
    const angle = (i * PI) / 4;
    g.beam(
      at(x, y - 1, z, angle, r * 0.49),
      at(x, y + h * 0.63, z, angle, r * 0.17),
      0.16,
      iron,
    );
    g.beam(
      at(x, y + 3, z, angle, r * 0.431),
      at(x, y + 6, z, angle, r * 0.36),
      0.135,
      copper,
    );
  }
  const a = -side * 0.44;
  const Q = (angle, scale, d) => [
    x + r * (cos(a) * cos(angle) * scale + sin(a) * d),
    y + h + r * sin(angle) * scale,
    z + r * (cos(a) * d - sin(a) * cos(angle) * scale),
  ];
  for (let i = 0; i < 32; i++) {
    for (let j of [0.08, 0.206]) {
      const u = (i * tau) / 32,
        v = ((i + 1) * tau) / 32;
      g.beam(
        Q(u, 0.946, j),
        Q(v, 0.946, j),
        r * 0.025,
        i % 8 < 3 ? rust : chalk,
        0,
        4,
      );
    }
    if (i % 4 === 0) {
      const theta = (i * tau) / 32;
      g.beam(Q(theta, 0.946, 0.08), Q(theta, 0.946, 0.206), r * 0.032, iron);
      g.beam(Q(theta, 0.946, 0.08), Q(theta, 0.13, 0.01), r * 0.012, iron);
    }
  }
  return Q(0, 0, 0.175);
}

function terminal(g, x, y, z, r, h) {
  g.turn(
    x,
    y,
    z,
    [
      [-10, r * 0.93],
      [h * 0.19, r * 0.86, clay],
      [h * 0.23, r * 0.76, iron],
      [h * 0.66, r * 0.39, chalk],
      [h * 0.7, r * 0.48, clay],
      [h * 0.75, r * 0.46, shade],
      [h * 0.781, r * 0.97, copper],
      [h * 0.799, r * 1.03, iron],
      [h * 0.816, r * 1.11, clay],
      [h * 0.82, r * 1.11, amber, 2],
      [h * 0.839, r * 1.1, chalk],
      [h * 0.84, r * 0.9, iron],
      [h * 0.92, r * 0.76, coal],
      [h * 0.925, r * 1.01, iron],
      [h * 0.94, r * 1.02, cream],
      [h * 0.957, r * 0.88, rust],
      [h * 0.99, r * 0.4, clay],
      [h, 0.02, cream],
    ],
    32,
  );
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20;
    g.beam(
      at(x, y + h * 0.835, z, a, 0.9 * r),
      at(x, y + h * 0.927, z, a, 0.78 * r),
      r * 0.018,
      chalk,
    );
    g.turn(
      x,
      y,
      z,
      [
        [h * 0.853, r * 0.91],
        [
          h * 0.893,
          r * 0.84,
          i % 3 === 0 ? amber : blue,
          i % 3 === 0 ? 0.97 : 0.22,
        ],
      ],
      3,
      a + 0.035,
      a + 0.274,
    );
    if (i % 2 === 0) {
      g.beam(
        at(x, y + h * 0.29, z, a, 0.75 * r),
        at(x, y + h * 0.76, z, a, 0.55 * r),
        0.25,
        copper,
      );
      g.beam(
        at(x, y + h * 0.652, z, a, 0.5 * r),
        at(x, y + h * 0.8, z, a, 0.96 * r),
        0.22,
        iron,
      );
    }
    if (i % 5 === 0) {
      const offset = 3 + sin(i) * 3;
      const p = at(x, y + h, z, a, 0.37 * r);
      g.beam(
        [p[0], y + h * 0.92, p[2]],
        [p[0], y + h + offset, p[2]],
        0.18,
        iron,
        0,
        6,
        0.067,
      );
      g.beam(
        [p[0], y + h + offset, p[2]],
        [p[0], y + h + offset + 0.24, p[2]],
        0.14,
        amber,
        2,
      );
    }
  }
  for (let j = 0; j < 2; j++) {
    const q = 0.32 + j * 0.264,
      w = 0.735 - j * 0.195;
    g.turn(
      x,
      y,
      z,
      [
        [h * q, r * w],
        [h * q + 0.52, r * (w + 0.026), iron],
        [h * q + 1.41, r * (w + 0.034), rust],
        [h * q + 1.72, r * (w + 0.032), cream],
        [h * q + 2.02, r * (w - 0.027), iron],
      ],
      22,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    g.beam(
      at(x, y + h * 0.2, z, a, r * 0.858),
      at(x, y + h * 0.653, z, a, r * 0.428),
      0.31,
      iron,
    );
    g.beam(
      at(x, y + h * 0.42, z, a, r * 0.694),
      at(x, y + h * 0.55, z, a, r * 0.573),
      0.22,
      amber,
      1.1,
    );
  }
  g.beam([x, y + h - 0.2, z], [x, y + h + 10, z], 0.41, iron, 0, 8, 0.058);
  g.beam([x, y + h + 9.9, z], [x, y + h + 10.4, z], 0.166, rust, 2);
}

// A pair of belly-mounted turbine pods carry the pressurised mail tube.
function courier() {
  const g = new Yard();
  const part = (x, h, w, r, c, n = 10) =>
    g.beam([x, 0, 0], [h, 0, 0], w, c, 0, n, r);
  part(-6, -4, 1.04, 1.62, iron);
  part(-4, 3.8, 1.62, 1.36, chalk);
  part(3.8, 5.4, 1.36, 0.91, rust);
  part(5.4, 6.1, 0.91, 0.144, chalk);
  for (let i = 0; i < 8; i++) {
    const x = -3.9 + i * 0.95;
    part(x, x + 0.135, 1.65 - i * 0.031, 1.65 - i * 0.031, iron);
  }
  g.beam([0, 0.71, 0], [4.5, 1.16, 0], 1.26, blue, 0, 10, 0.63);
  for (const s of [-1, 1]) {
    g.beam([-1, 0, 0], [-2.8, -1.02, s * 2.35], 0.45, iron, 0, 5);
    g.beam(
      [-4, -0.92, s * 2.35],
      [1.68, -0.92, s * 2.35],
      0.79,
      copper,
      0,
      10,
      0.57,
    );
    g.beam(
      [-4, -0.92, s * 2.35],
      [-4.8, -0.92, s * 2.35],
      0.85,
      iron,
      0,
      10,
      0.72,
    );
    g.beam(
      [-4.78, -0.92, s * 2.35],
      [-4.98, -0.92, s * 2.35],
      0.59,
      cyan,
      2.4,
      10,
    );
    g.face(
      [-3, 1, s * 0.57],
      [-5, 3.5, s * 2.47],
      [-6.3, 3.53, s * 2.55],
      [-5, 0.54, s * 0.63],
      rust,
    );
    for (let i = 0; i < 5; i++) {
      const x = -3.47 + i * 1.44;
      g.beam(
        [x, 0.32, s * 1.53],
        [x + 0.57, 0.32, s * 1.53],
        0.079,
        amber,
        1.5,
      );
    }
  }
  return g;
}

export function caravan(scene, height, uniforms) {
  const material = finish(uniforms),
    rotors = [],
    ships = [],
    districts = [],
    cast = [],
    solids = [];
  const vanes = rotor().mesh(material),
    shuttle = courier().mesh(material);
  function solid(x, y, z, r, h) {
    solids.push([x, y, z, r, h]);
    for (let i = 0; i <= h; i += 2.6) cast.push([x, y + i, z, r, r]);
  }
  const banks = [
    [0, -54, 1],
    [27, -363, -1],
    [-37, -740, 1],
    [44, -1189, 1],
    [-31, -1550, -1],
  ];
  for (const [cx, cz, side] of banks) {
    const g = new Yard(),
      root = new T.Group();
    root.name = "Caldera • wind exchange";
    for (let i = 0; i < (cx === 0 ? 4 : 2); i++) {
      const s = i === 0 ? -side : side;
      const x = cx + s * [29, 26, 34, 41][i],
        z = cz + [17, 24, -4, -23][i];
      const y = height(x, z),
        r = [7.8, 6.33, 9.43, 6.5][i];
      workshop(g, x, y, z, r, s, (i + 2) % 5);
      solid(x, y - 5, z, r * 1.046, 14.7);
      solids.push([x, y + 9.7, z, r * 0.55, 1.73]);
      for (let j = -1; j < 2; j++) {
        const awning = at(x, y + 4.3, z, -s * 1.05 + j * 0.82, r + 2.2);
        cast.push([...awning, 3.8, 3.8]);
      }
      for (let j = 0; j < 3; j++) {
        const d = r + 1.35 + j * 0.85;
        g.beam(
          [x + s * d, y - 2, z + 4],
          [x + s * d, y + 7 + j * 0.81, z + 4],
          0.35,
          j === 1 ? rust : iron,
        );
        g.beam(
          [x + s * d, y + 7 + j * 0.81, z + 4],
          [x + s * r * 0.72, y + 7 + j * 0.81, z + 4],
          0.36,
          j === 1 ? rust : iron,
        );
      }
    }
    for (let i = 0; i < (cx === 0 ? 3 : 1); i++) {
      const s = i === 0 ? side : -side;
      const x = cx + [36, 38, 47][i] * s,
        z = cz + [-34, 2, -45][i],
        r = [11.5, 8, 5.6][i],
        h = [25, 21, 36][i];
      const y = height(x, z);
      const fan = vanes.clone();
      fan.position.set(...turbine(g, x, y, z, h, r, s));
      fan.scale.setScalar(r);
      fan.rotation.order = "YXZ";
      fan.rotation.y = -s * 0.44;
      root.add(fan);
      rotors.push(fan);
      solid(x, y - 4, z, r * 0.32, h * 0.36 + 4);
      solid(x, y + h * 0.36, z, r * 0.166, h * 0.64);
    }
    const tx = cx + side * (cx === 0 ? 62 : 47),
      tz = cz - (cx === 0 ? 52 : 63),
      ty = height(tx, tz);
    terminal(g, tx, ty, tz, 13, 51);
    solid(tx, ty - 6, tz, 10, 26);
    solid(tx, ty + 20, tz, 7, 20);
    solid(tx, ty + 40, tz, 13.4, 10);
    // Draped signal bunting between high pylons, clear of the race gates.
    if (cx === 0) {
      const z = -45;
      for (const s of [-1, 1]) {
        g.beam([s * 20, -8, z], [s * 20, 15, z], 0.185, iron);
        g.beam([s * 20, 14.4, z], [s * 20, 15.46, z], 0.28, amber, 1.76);
        solid(s * 20, -5, z, 0.21, 20);
      }
      const point = (t) => [
        (t - 0.5) * 40,
        14.29 - 2.2 * sin(t * PI),
        z - 0.56 * sin(PI * t),
      ];
      for (let i = 0; i < 35; i++) {
        const a = point(i / 35),
          b = point((i + 1) / 35);
        g.beam(a, b, 0.038, iron, 0, 4);
        const mid = point((i + 0.5) / 35),
          c = [cream, rust, blue, ochre][i % 4];
        const start = g.point(a, c);
        g.point([a[0] + 0.82, a[1], a[2]], c);
        g.point([mid[0], mid[1] - 0.93, mid[2] + 0.35], c, 0.11, 0.21);
        g.indices.push(start, start + 1, start + 2);
      }
    }
    const staticMesh = g.mesh(material);
    root.add(staticMesh);
    scene.add(root);
    districts.push({ cx, cz, root, staticMesh });
    const freighter = shuttle.clone();
    freighter.scale.setScalar(cx === 0 ? 1.41 : 1.75);
    scene.add(freighter);
    ships.push({ cx, cz, freighter });
  }
  return {
    cast,
    update(pos, t) {
      for (const { cx, cz, root } of districts)
        root.visible = Math.hypot(pos.x - cx, pos.z - cz) < 615;
      for (const rotor of rotors)
        rotor.rotation.z = t * (0.39 + rotor.scale.x * 0.015);
      for (const { cx, cz, freighter } of ships) {
        const angle = t * 0.112 + 0.33;
        freighter.visible = Math.hypot(pos.x - cx, pos.z - cz) < 540;
        freighter.position.set(
          cx + 41 * sin(angle),
          28 + 3.1 * cos(t * 0.27),
          cz - 86 + 25 * cos(angle),
        );
        freighter.rotation.y = Math.atan2(25 * sin(angle), 41 * cos(angle));
        freighter.rotation.x = 0.19;
      }
    },
    collide({ x, y, z }, radius) {
      for (const [a, b, c, r, h] of solids) {
        if (
          y + radius < b ||
          y - radius > b + h ||
          Math.abs(x - a) > r + radius
        )
          continue;
        if ((x - a) ** 2 + (z - c) ** 2 < (r + radius) ** 2) return true;
      }
      return false;
    },
    dispose() {
      for (const { root, staticMesh } of districts) {
        scene.remove(root);
        staticMesh.geometry.dispose();
      }
      for (const { freighter } of ships) scene.remove(freighter);
      shuttle.geometry.dispose();
      vanes.geometry.dispose();
      material.dispose();
    },
  };
}
