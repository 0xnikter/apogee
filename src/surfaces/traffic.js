import * as T from "three";
import { sound } from "../audio.js";

// Meridian's civilian traffic. The three silhouettes are lofted and indexed
// once, then drawn with a single instance buffer per service. Metres, nose -Z.
const white = 0xe9e5d6,
  alloy = 0x8794a2,
  iron = 0x566270,
  recess = 0x202534,
  ink = 0x353c4a,
  pane = 0x1b2c47,
  head = 0xc3eeff,
  tail = 0xff4a21,
  amber = 0xffb76a,
  ion = 0x67deff;
const octagon = [
  [-0.73, -1],
  [0.73, -1],
  [1, -0.56],
  [1, 0.61],
  [0.72, 1],
  [-0.72, 1],
  [-1, 0.61],
  [-1, -0.56],
];
function transport(type) {
  const pos = [],
    paint = [],
    indices = [];
  // Every face gets its own normal, so the polished chines reflect the sky.
  const quad = (a, b, c, d, hex, mode) => {
    const start = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++)
      paint.push(hex >> 16, (hex >> 8) & 255, hex & 255, mode);
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };
  // Finish codes: painted shell, reflective glazing, livery, lamps, lit windows.
  function loft(rows, color, mode = 0, shape = octagon) {
    const rings = rows.map(([z, w, h, y, x = 0]) =>
      shape.map(([u, v]) => [x + u * w, y + v * h, z]),
    );
    const count = shape.length;
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1],
        b = rings[j];
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count;
        quad(a[i], a[k], b[k], b[i], color, mode);
      }
    }
    const a = rings[0],
      b = rings.at(-1);
    for (let i = 1; i < count - 1; i += 2) {
      const k = Math.min(i + 2, count - 1);
      quad(a[0], a[k], a[i + 1], a[i], color, mode);
      quad(b[0], b[i], b[i + 1], b[k], color, mode);
    }
  }
  const rectangle = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const box = (x, y, z, w, h, d, c, mode = 0) =>
    loft(
      [
        [z - d / 2, w / 2, h / 2, y, x],
        [z + d / 2, w / 2, h / 2, y, x],
      ],
      c,
      mode,
      rectangle,
    );
  const round = Array.from({ length: 12 }, (_, i) => [
    Math.cos((i * Math.PI) / 6),
    Math.sin((i * Math.PI) / 6),
  ]);
  const drum = (x, y, z, r, len, c, mode = 0) =>
    loft(
      [
        [z - len * 0.5, r, r, y, x],
        [z + len * 0.5, r, r, y, x],
      ],
      c,
      mode,
      round,
    );
  // Ducted lift fan with a heat shield, intake lens and recessed cold core.
  function engine(x, y, z, r, len) {
    const p = z - len * 0.5,
      q = z + len * 0.5;
    loft(
      [
        [p, r * 0.65, r * 0.65, y, x],
        [p + 0.38, r, r, y, x],
        [q - 0.43, r, r, y, x],
        [q, r * 0.81, r * 0.81, y, x],
      ],
      alloy,
      0,
      round,
    );
    drum(x, y, p - 0.027, r * 0.598, 0.076, recess);
    drum(x, y, p - 0.084, r * 0.326, 0.063, iron);
    drum(x, y, p + 0.57, r * 1.04, 0.179, white, 2);
    drum(x, y, q - 0.43, r * 1.036, 0.203, ink);
    drum(x, y, q + 0.041, r * 0.786, 0.107, recess);
    drum(x, y, q + 0.112, r * 0.598, 0.066, ion, 3);
    drum(x, y, q + 0.151, r * 0.396, 0.047, pane, 1);
    drum(x, y, q + 0.186, r * 0.192, 0.045, alloy);
  }
  if (type === 0) {
    // Express ferry. A tall suspended cabin, continuous panoramic band and
    // individual window ribs read against the light even from the street.
    loft(
      [
        [-8.75, 0.86, 0.51, -0.39],
        [-7.01, 1.66, 1.09, -0.09],
        [-5.66, 1.76, 1.24, 0],
        [5.06, 1.76, 1.24, 0],
        [6.71, 1.626, 0.89, 0.23],
        [8.29, 1.23, 0.58, 0.47],
      ],
      white,
    );
    loft(
      [
        [-8.6, 0.891, 0.181, 0.009],
        [-7.031, 1.536, 0.612, 0.357],
        [-5.61, 1.814, 0.73, 0.573],
        [5.422, 1.81, 0.722, 0.578],
        [6.428, 1.706, 0.627, 0.526],
        [7.504, 1.52, 0.343, 0.584],
      ],
      pane,
      1,
    );
    loft(
      [
        [-7.307, 0.541, 0.068, 0.875],
        [-5.64, 1.373, 0.27, 1.187],
        [5.3, 1.404, 0.26, 1.201],
        [7.6, 1.049, 0.127, 0.883],
      ],
      alloy,
    );
    loft(
      [
        [-8.27, 0.942, 0.122, -0.663],
        [-6.3, 1.391, 0.441, -0.971],
        [5.3, 1.34, 0.42, -0.981],
        [8.08, 0.923, 0.14, 0.083],
      ],
      ink,
    );
    for (const s of [-1, 1]) {
      box(s * 1.758, -0.37, 0.02, 0.162, 0.489, 11.612, white, 2);
      box(s * 1.846, -0.25, 0.067, 0.036, 0.068, 10.256, amber, 3);
      for (let i = 0; i < 11; i++) {
        const z = -5.04 + i * 1.009;
        box(s * 1.818, 0.549, z, 0.057, 0.656, 0.097, iron);
        if (i !== 5)
          box(
            s * 1.816,
            0.408,
            z - 0.506,
            0.044,
            0.216,
            0.714,
            i % 4 === 0 ? amber : head,
            4,
          );
      }
      for (const z of [-5.788, 0.577, 5.48]) {
        box(s * 1.796, 0.233, z, 0.094, 1.295, 0.227, alloy);
        box(s * 1.635, -0.736, z, 0.171, 0.596, 0.261, iron);
      }
      box(s * 0.599, -0.447, -8.768, 0.41, 0.091, 0.14, head, 3);
      box(s * 0.918, 0.562, 8.314, 0.411, 0.086, 0.093, tail, 3);
      engine(s * 1.704, -0.418, 5.854, 0.528, 4.632);
      engine(s * 1.625, -0.56, -5.552, 0.441, 2.553);
      box(s * 0.881, 1.454, 0.15, 0.267, 0.103, 9.337, iron);
      for (let i = 0; i < 6; i++)
        box(s * 0.332, 1.498, 3.8 + i * 0.186, 0.503, 0.133, 0.096, ink);
    }
    box(0, 0.082, 8.101, 1.138, 0.289, 0.471, iron);
    box(0, 0.089, 8.357, 0.87, 0.086, 0.058, amber, 3);
  } else if (type === 1) {
    // Corporate taxi: low glasshouse and outboard nacelles on swept pylons.
    loft(
      [
        [-5.31, 0.469, 0.196, -0.209],
        [-4.441, 1.093, 0.432, -0.149],
        [-2.615, 1.34, 0.771, -0.004],
        [0.637, 1.48, 0.746, 0.079],
        [3.017, 1.29, 0.544, 0.218],
        [4.463, 0.761, 0.278, 0.394],
      ],
      white,
      2,
    );
    loft(
      [
        [-4.223, 0.762, 0.113, 0.182],
        [-1.661, 1.166, 0.578, 0.545],
        [0.486, 1.171, 0.588, 0.599],
        [2.464, 0.684, 0.319, 0.501],
      ],
      pane,
      1,
    );
    loft(
      [
        [-1.919, 0.56, 0.052, 1.014],
        [0.671, 0.814, 0.099, 1.131],
        [2.631, 0.598, 0.103, 0.763],
      ],
      alloy,
    );
    loft(
      [
        [-4.483, 0.892, 0.226, -0.411],
        [-1.941, 1.167, 0.276, -0.586],
        [2.69, 0.963, 0.158, -0.302],
      ],
      recess,
    );
    for (const s of [-1, 1]) {
      loft(
        [
          [-3.13, 0.126, 0.112, -0.019, s * 1.166],
          [0.427, 0.664, 0.216, -0.097, s * 1.424],
          [3.731, 0.389, 0.136, 0.154, s * 1.638],
        ],
        alloy,
      );
      loft(
        [
          [0.514, 0.089, 0.073, 0.288, s * 1.267],
          [2.728, 0.121, 0.442, 0.681, s * 1.382],
          [4.027, 0.073, 0.617, 1.03, s * 1.523],
        ],
        ink,
      );
      box(s * 1.378, 0.808, 2.893, 0.117, 0.102, 0.847, white, 2);
      engine(s * 1.737, -0.013, 2.374, 0.517, 3.994);
      box(s * 1.476, -0.27, -1.03, 0.094, 0.112, 2.703, ink);
      box(s * 1.507, -0.227, -1.03, 0.053, 0.054, 2.373, head, 3);
      box(s * 0.368, -0.188, -5.307, 0.227, 0.072, 0.089, head, 3);
      box(s * 0.537, 0.38, 4.466, 0.426, 0.108, 0.073, tail, 3);
      for (let i = 0; i < 4; i++)
        box(s * 0.427, 0.772, 2.241 + i * 0.241, 0.576, 0.117, 0.116, ink);
    }
    box(0, 0.334, 4.496, 1.42, 0.176, 0.088, recess);
    box(0, 0.354, 4.55, 0.514, 0.064, 0.03, alloy);
    for (const s of [-1, 1]) {
      box(s * 0.526, 0.356, 4.562, 0.351, 0.079, 0.049, tail, 3);
      box(s * 1.585, 0.486, 2.834, 0.068, 0.064, 1.31, amber, 3);
      for (let j = 0; j < 4; j++)
        box(s * (0.161 + j * 0.139), 0.214, 4.541, 0.059, 0.089, 0.056, iron);
    }
  } else {
    // Intermodal heavy-lift barge. Four independent cradles below a spine.
    loft(
      [
        [-12.397, 1.126, 0.367, 0.214],
        [-10.531, 1.991, 1.106, 0.607],
        [-8.11, 2.062, 1.222, 0.813],
        [-6.617, 1.938, 0.667, 1.023],
        [8.77, 1.909, 0.683, 1.037],
        [11.68, 1.283, 0.327, 0.868],
      ],
      ink,
    );
    loft(
      [
        [-12.111, 1.298, 0.091, 0.618],
        [-10.386, 2.038, 0.667, 1.104],
        [-8.13, 2.137, 0.691, 1.326],
        [-7.347, 2.134, 0.58, 1.316],
      ],
      pane,
      1,
    );
    loft(
      [
        [-10.733, 1.373, 0.057, 1.569],
        [-8.68, 1.682, 0.152, 2.024],
        [-6.614, 1.261, 0.186, 1.842],
      ],
      white,
    );
    box(0, 0.368, 0.129, 2.768, 0.912, 21.482, iron);
    for (let i = 0; i < 4; i++) {
      const z = -5.814 + i * 4.232;
      loft(
        [
          [z - 2, 1.826, 1.423, -0.833],
          [z + 2, 1.826, 1.423, -0.833],
        ],
        i === 2 ? alloy : white,
        2,
      );
      for (const s of [-1, 1]) {
        for (let j = 0; j < 4; j++)
          box(
            s * 1.844,
            -0.759,
            z - 1.11 + j * 0.757,
            0.083,
            1.429,
            0.088,
            iron,
          );
        box(s * 1.858, -0.32, z, 0.074, 0.229, 3.751, alloy);
        box(s * 1.906, -0.331, z - 0.617, 0.064, 0.076, 0.746, amber, 3);
        box(s * 1.733, -0.854, z + 1.91, 0.198, 2.53, 0.152, ink);
        box(s * 1.05, -2.262, z, 0.183, 0.091, 3.525, ink);
      }
      box(0, 1.73, z, 2.611, 0.203, 3.914, alloy);
    }
    for (const s of [-1, 1]) {
      box(s * 1.92, 0.767, 0.176, 0.303, 0.407, 18.469, white);
      box(s * 2.081, 0.792, 0.635, 0.034, 0.084, 12.58, amber, 3);
      engine(s * 1.491, 0.507, 9.263, 0.84, 5.899);
      engine(s * 1.44, -0.519, -9.244, 0.801, 3.892);
      box(s * 1.287, -0.913, 9.426, 1.268, 1.834, 1.251, iron);
      box(s * 1.296, -0.799, 10.14, 0.94, 0.18, 0.26, tail, 3);
      box(s * 0.842, 0.178, -12.407, 0.422, 0.104, 0.082, head, 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("coat", new T.Uint8BufferAttribute(paint, 4, false));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// The skyline material writes display RGB. Match its warm sun and violet
// haze, keeping thin navigation lights integrated with the geometry.
const vertexShader = `
 attribute vec4 coat;
 varying vec3 wall,point,metal;
 varying float kind;
 void main(){
   vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
   point=p.xyz;
   wall=mat3(modelMatrix*instanceMatrix)*normal;
   kind=coat.w;
   metal=kind>1.5&&kind<2.5?instanceColor:coat.rgb/255.;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const fragmentShader = `
 uniform float night;
 uniform vec3 sunlight;
 varying vec3 wall,point,metal;
 varying float kind;
 void main(){
   vec3 ray=point-cameraPosition;
   float dist=max(.001,length(ray));
   vec3 d=ray/dist, n=normalize(wall), reflected=reflect(d,n);
   float direct=max(0.,dot(n,sunlight));
   float sun=max(0.,dot(d,sunlight));
   float hot=pow(max(0.,dot(reflected,sunlight)),32.);
   float rim=pow(clamp(1.+dot(n,d),0.,1.),3.);
   vec3 sky=mix(vec3(.293,.253,.43),vec3(.997,.611,.37),pow(max(0.,dot(reflected,sunlight)),6.));
   vec3 albedo=metal*(vec3(.31,.36,.534)+n.y*.156+direct*vec3(.62,.352,.18));
   vec3 color=albedo+.147*sky+hot*vec3(.817,.54,.27)+rim*sky*.297;
   if(kind>.5&&kind<1.5){
     color=mix(metal,sky,.167+.53*rim+.18*max(0.,reflected.y))+hot;
     color+=vec3(.54,.321,.137)*exp(-45.*abs(reflected.y-.08));
   }
   if(kind>2.5)color=metal*(kind>3.5?.71:1.28);
   vec3 mist=mix(vec3(.365,.335,.516),vec3(.892,.55,.418),pow(sun,6.));
   float haze=1.-exp(-dist*.0035*exp(-max(0.,point.y-14.)*.005));
   if(night>.5){
    color=kind>2.5?color*1.54:color*vec3(.39,.55,.69)+vec3(.105,.336,.387)*rim;
    mist=vec3(.109,.212,.279);
   }
   color=mix(color,mist,haze);
   // Fade before the lane is recycled. Rare near-camera passes dissolve too.
   float opacity=(1.-smoothstep(257.,401.,dist))*smoothstep(2.,7.,dist);
   if(opacity<.003)discard;
   gl_FragColor=vec4(color,opacity);
 }`;
export function airways(
  uniforms,
  seed,
  { arena = false, channel, night = false } = {},
) {
  const mesh = new T.Group();
  mesh.name = "Meridian • civil aviation";
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
  });
  const pools = new Map(),
    scheduler = [];
  const transform = new T.Object3D();
  const colors = [0xe38548, 0xb7d5da, 0xecc17a, 0x498caa, 0xc45d4e, 0x72a891];
  let state = (seed | 0) ^ 0x3a69ac;
  const rand = () =>
    ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  function service(model, settings) {
    if (!pools.has(model)) pools.set(model, []);
    const rows = pools.get(model);
    rows.push(settings);
  }
  // Opposing canal routes remain well inside both banks and pass below
  // the lowest bridge (61 m). Vehicles in one lane share a constant speed.
  if (!arena && channel) {
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 5; i++) {
        service(k ? i % 2 : 1 - (i % 2), {
          longitudinal: true,
          dir: k ? 1 : -1,
          base: (k ? -132 : -57) + i * 202 + rand() * 12,
          speed: k ? 35 : 26.8,
          alt: k ? 39.3 : 23.1,
          span: 1010,
          scale: 1.17 + 0.11 * rand(),
          phase: rand() * 6.28,
        });
      }
  }
  // Midpoints between 57 m blocks are unobstructed. A fixed world-space
  // street is reused only after drifting 500 m behind the flight camera.
  if (night) {
    for (let deck = 0; deck < 3; deck++)
      for (let i = 0; i < 11; i++) {
        const dir = deck === 1 ? -1 : 1;
        service((i + deck) % 3, {
          longitudinal: true,
          dir,
          base: (i - 5) * 86 + deck * 28,
          speed: deck === 0 ? 36 : deck === 1 ? 52 : 24,
          alt: [51, 129, 161][deck],
          span: 946,
          scale: 1.04 + rand() * 0.24,
          phase: rand() * 6.28,
        });
      }
  }
  const total = arena ? 3 : night ? 24 : 12;
  for (let i = 0; i < total; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const model = arena ? (i % 2) * 2 : i % 3;
    const row = arena
      ? (i - 1) * 6 - 0.5
      : night
        ? i - 12.5
        : (i - 6) * 2 - 1.5;
    service(model, {
      dir,
      base: i === 6 && !arena ? -48 : rand() * 928 - 464,
      speed: model === 2 ? 16 + rand() * 4 : 26 + rand() * 11,
      alt: arena
        ? 218 + i * 31
        : night
          ? 136 + (i % 4) * 13
          : [103, 81, 55, 72][i % 4] + rand() * 5,
      row: row * 57,
      repeat: (arena ? 18 : 24) * 57,
      span: 928,
      scale: arena ? 1.37 : 0.895 + rand() * 0.096,
      phase: rand() * 6.28,
    });
  }
  for (const [model, flights] of pools) {
    const m = new T.InstancedMesh(transport(model), mat, flights.length);
    m.name = ["Meridian Express", "Channel taxi", "Cargo service"][model];
    m.frustumCulled = false;
    m.renderOrder = -2;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < flights.length; i++) {
      const c = new T.Color(colors[Math.floor(rand() * colors.length)]);
      flights[i].paint = c.convertLinearToSRGB();
      m.setColorAt(i, flights[i].paint);
    }
    m.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.add(m);
    scheduler.push([m, flights]);
  }
  const wrap = (v, span) => v - span * Math.floor(v / span + 0.5);
  // A short centred average gives bank transitions a finite turn radius.
  const bend = (z) => (channel(z - 8) + 2 * channel(z) + channel(z + 8)) * 0.25;
  // Capsule endpoints are cached once per frame. Only nearby flights can
  // touch the pilot, regardless of the total number of instances.
  let lastPass = -100;
  const neighbors = [];
  function contact(point, radius) {
    for (const f of neighbors) {
      const x = point.x - f.x,
        y = point.y - f.y,
        z = point.z - f.z;
      const along = T.MathUtils.clamp(x * f.dx + z * f.dz, -f.half, f.half);
      if (
        (x - along * f.dx) ** 2 + y * y + (z - along * f.dz) ** 2 <
        (radius + f.radius) ** 2
      )
        return f;
    }
  }
  function update(pos, t) {
    neighbors.length = 0;
    for (const [m, flights] of scheduler) {
      let visible = 0;
      for (let i = 0; i < flights.length; i++) {
        const f = flights[i],
          motion = f.base + f.dir * t * f.speed;
        let x,
          z,
          roll = 0,
          yaw;
        if (f.longitudinal) {
          z = pos.z + wrap(motion - pos.z, f.span);
          const center = bend(z);
          x = center - f.dir * (night ? 16.8 : 13.4);
          const before = bend(z - 11),
            after = bend(z + 11);
          yaw = Math.atan2(-f.dir * (after - before), -f.dir * 22);
          roll = T.MathUtils.clamp(
            (before + after - 2 * center) * 0.049,
            -0.13,
            0.13,
          );
        } else {
          x = pos.x + wrap(motion - pos.x, f.span);
          z = pos.z + wrap(f.row - pos.z, f.repeat);
          yaw = -f.dir * Math.PI * 0.5;
        }
        // Include third-person camera offset and maximum hull extent.
        if ((pos.x - x) ** 2 + (pos.z - z) ** 2 > 453 ** 2) continue;
        transform.position.set(
          x,
          f.alt + 0.46 * Math.sin(f.phase + t * 0.58),
          z,
        );
        transform.rotation.set(
          0.009 * Math.cos(f.phase + t * 0.58),
          yaw,
          roll,
          "YXZ",
        );
        transform.scale.setScalar(f.scale);
        if (
          !arena &&
          Math.abs(x - pos.x) < 39 &&
          Math.abs(z - pos.z) < 39 &&
          Math.abs(f.alt - pos.y) < 12
        ) {
          f.x = x;
          f.y = transform.position.y;
          f.z = z;
          f.dx = -Math.sin(yaw);
          f.dz = -Math.cos(yaw);
          f.half =
            (m.name === "Cargo service"
              ? 10.1
              : m.name === "Channel taxi"
                ? 3.8
                : 7.6) * f.scale;
          f.radius =
            (m.name === "Cargo service"
              ? 2.13
              : m.name === "Channel taxi"
                ? 1.3
                : 1.55) * f.scale;
          neighbors.push(f);
          const range2 =
            (x - pos.x) ** 2 + (f.y - pos.y) ** 2 + (z - pos.z) ** 2;
          if (
            range2 < 24 * 24 &&
            t - lastPass > 1.3 &&
            t - (f.passTime ?? -100) > 6
          ) {
            sound("pass", T.MathUtils.clamp((x - pos.x) * 0.052, -0.94, 0.94));
            lastPass = f.passTime = t;
          }
        }
        transform.updateMatrix();
        m.setColorAt(visible, f.paint);
        m.setMatrixAt(visible++, transform.matrix);
      }
      m.count = visible;
      m.instanceColor.needsUpdate = true;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  function dispose() {
    for (const [m] of scheduler) {
      m.geometry.dispose();
      m.dispose();
    }
    mat.dispose();
    mesh.clear();
  }
  return { mesh, update, contact, dispose };
}
