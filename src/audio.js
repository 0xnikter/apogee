let score;
export function cue(kind) {
  if (!score) return;
  const at = { metro: 86, dust: 176, tide: 21, arena: 229, launch: 68 }[kind];
  if (at == null) return;
  try {
    score.currentTime = at;
  } catch {}
  play();
}
function play() {
  if (score?.paused) score.play().catch(() => {});
}
let context, master, rumble, filter, music, pool, effects;
export function init() {
  if (context) {
    if (context.state === "suspended") context.resume();
    play();
    return;
  }
  try {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.55;
    master.connect(context.destination);
    const source = context.createBufferSource(),
      count = context.sampleRate * 3,
      b = context.createBuffer(1, count, context.sampleRate),
      data = b.getChannelData(0);
    for (let i = 0; i < count; i++) data[i] = Math.random() * 2 - 1;
    pool = b;
    // Keep stacked effects below full scale while leaving the score untouched.
    effects = context.createDynamicsCompressor();
    effects.threshold.value = -12;
    effects.knee.value = 9;
    effects.ratio.value = 5;
    effects.attack.value = 0.004;
    effects.release.value = 0.14;
    effects.connect(master);
    source.buffer = b;
    source.loop = true;
    rumble = context.createGain();
    rumble.gain.value = 0;
    filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    source.connect(filter).connect(rumble).connect(master);
    source.start();
    music = context.createGain();
    music.gain.value = 0;
    music.connect(master);
    score = new Audio("assets/Starfire.mp3");
    score.loop = true;
    context.createMediaElementSource(score).connect(music);
    play();
  } catch {}
}
export function audio(on, vol, intensity, ambient) {
  if (!context) return;
  const now = context.currentTime;
  master.gain.setTargetAtTime(on ? vol : 0, now, 0.08);
  rumble.gain.setTargetAtTime(intensity, now, 0.14);
  music.gain.setTargetAtTime(ambient ? 0.83 : 0, now, 0.6);
  filter.frequency.setTargetAtTime(90 + intensity * 370, now, 0.23);
}
export function beep(f = 550, d = 0.12, level = 0.14, end = f) {
  if (!context) return;
  const t = context.currentTime,
    o = context.createOscillator(),
    a = context.createGain();
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(end, t + d);
  a.gain.setValueAtTime(0.0001, t);
  a.gain.exponentialRampToValueAtTime(level, t + 0.012);
  a.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(a).connect(master);
  o.start();
  o.stop(t + d + 0.03);
}

// Short stereo voices share the engine's noise buffer. Each starts at a
// different point in the buffer, so repeated impacts don't sound looped.
function voices(side) {
  const t = context.currentTime;
  const route = context.createStereoPanner();
  route.pan.value = Math.max(-0.95, Math.min(0.95, Number(side) || 0));
  route.connect(effects);
  let live = 0;
  function layer(
    from,
    to,
    len,
    gain,
    delay = 0,
    kind = "sine",
    attack = 0.095,
    resonance = 2.2,
  ) {
    const at = t + delay;
    const noise = kind === "noise" || kind === "band";
    const src = noise
      ? context.createBufferSource()
      : context.createOscillator();
    const amp = context.createGain();
    let mod = src;
    if (noise) {
      src.buffer = pool;
      mod = context.createBiquadFilter();
      mod.type = kind === "band" ? "bandpass" : "lowpass";
      mod.Q.value = resonance;
      src.connect(mod);
    } else src.type = kind;
    mod.frequency.setValueAtTime(from, at);
    mod.frequency.exponentialRampToValueAtTime(to, at + len);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(
      gain,
      at + Math.min(attack, len * 0.1),
    );
    amp.gain.exponentialRampToValueAtTime(0.0001, at + len);
    mod.connect(amp).connect(route);
    live++;
    src.onended = () => {
      src.disconnect();
      if (mod !== src) mod.disconnect();
      amp.disconnect();
      if (--live === 0) route.disconnect();
    };
    if (noise)
      src.start(at, Math.random() * Math.max(0, pool.duration - len - 0.02));
    else src.start(at);
    src.stop(at + len + 0.01);
  }
  return { layer, route, t };
}

const deadlines = new Map();
function accept(type, interval) {
  if (!effects || context.state !== "running") return false;
  const now = context.currentTime;
  if ((deadlines.get(type) ?? -1) > now) return false;
  deadlines.set(type, now + interval);
  return true;
}
let foot = 1;

// Relative contact speed controls the transient and how much of the debris
// tail is audible. A severe strike can always follow a minor scrape.
export function impact(planet, speed, severe = false, side = 0) {
  if (!accept(severe ? "breach" : "contact", severe ? 0.18 : 0.083)) return;
  const { layer } = voices(side);
  const energy = Math.sqrt(Math.min(1, Math.abs(Number(speed) || 0) / 102));
  const strength = (severe ? 0.52 : 0.14) + 0.46 * energy;
  const detune = 0.94 + Math.random() * 0.125;
  const tail = severe ? 1.49 : 0.704 + 0.26 * energy;
  layer(
    (145 + energy * 65) * detune,
    severe ? 24 : 49,
    0.44 * tail,
    0.38 * strength,
    0,
    "sine",
    0.005,
  );
  if (planet === "tide") {
    layer(384, 54, 1.08 * tail, 0.58 * strength, 0, "noise", 0.016, 1.77);
    layer(
      236 * detune,
      75,
      0.62 * tail,
      0.184 * strength,
      0.052,
      "triangle",
      0.014,
    );
    layer(940, 240, 0.971 * tail, 0.235 * strength, 0.137, "band", 0.037, 1.34);
    for (let i = 0; i < 4; i++) {
      const n = (196 + i * 48) * detune;
      layer(
        n,
        n * 1.83,
        0.109 + i * 0.023,
        0.068 * strength,
        0.16 + i * 0.081,
        "sine",
        0.012,
      );
    }
  } else if (planet === "metro") {
    layer(5720, 512, 0.163, 0.451 * strength, 0, "noise", 0.004, 0.86);
    layer(690, 117, 0.528 * tail, 0.214 * strength, 0.012, "triangle", 0.003);
    for (let [i, hz] of [1553, 2287, 3461, 2080, 4319, 2891].entries()) {
      const f = hz * detune;
      layer(
        f,
        f * 0.943,
        (0.246 + 0.04 * i) * tail,
        0.052 * strength,
        0.019 * i + Math.random() * 0.031,
        "sine",
        0.002,
      );
    }
    layer(
      5880,
      1380,
      0.783 * tail,
      0.187 * strength,
      0.092,
      "band",
      0.021,
      0.74,
    );
  } else {
    layer(1810, 139, 0.266, 0.524 * strength, 0, "noise", 0.002, 1.31);
    layer(
      1132,
      168,
      0.662 * tail,
      0.327 * strength,
      0.033,
      "band",
      0.011,
      0.86,
    );
    for (let i = 0; i < 4; i++) {
      const start = (427 + Math.random() * 720) * detune;
      layer(
        start,
        153,
        0.097 + i * 0.021,
        (0.273 - i * 0.045) * strength,
        0.032 + 0.021 * i * i,
        "noise",
        0.002,
        2.4,
      );
    }
  }
  if (severe) {
    layer(99, 28, 1.217, 0.264, 0.081, "sine", 0.017);
    layer(
      planet === "tide" ? 447 : 960,
      69,
      1.618,
      0.553,
      0.116,
      "noise",
      0.037,
      1.38,
    );
    layer(153, 63, 0.932, 0.083, 0.176, "triangle");
  }
}

export function sound(event, side = 0) {
  const wait =
    {
      walk: 0.132,
      hop: 0.179,
      land: 0.32,
      takeoff: 0.374,
      hurt: 0.084,
      pulse: 0.027,
    }[event] ?? 0;
  if (!accept(event, wait)) return;
  if (event === "walk") {
    foot = -foot;
    if (!side) side = foot * 0.17;
  }
  const { layer, route, t } = voices(side);
  if (event === "switch") {
    layer(225, 103, 0.38, 0.12, 0.02, "band", 0.07, 5);
    layer(609, 936, 0.162, 0.065, 0.09, "triangle");
    layer(934, 831, 0.22, 0.042, 0.244);
  } else if (event === "brass") {
    for (let i = 0; i < 3; i++) {
      layer(1490, 112, 0.111, 0.14, i * 0.093, "noise", 0.02);
      layer(214 - i * 21, 67, 0.197, 0.09, i * 0.093, "triangle");
    }
    layer(424, 260, 0.4, 0.06, 0.24);
  } else if (event === "mote") {
    layer(954, 1336, 0.16, 0.047);
    layer(1126, 1742, 0.21, 0.046, 0.12);
    layer(1544, 769, 0.23, 0.034, 0.276);
    layer(2420, 580, 0.67, 0.044, 0.01, "band");
  } else if (event === "pass") {
    route.pan.linearRampToValueAtTime(-route.pan.value, t + 1.3);
    layer(950, 55, 1.9, 0.45, 0, "noise");
    layer(192, 37, 1.46, 0.13, 0.03, "triangle");
    layer(72, 34, 2, 0.19);
  } else if (event === "ring") {
    [440, 659, 880].forEach((f, i) =>
      layer(f, f * 1.006, 0.67, 0.085, i * 0.057),
    );
    layer(380, 3100, 0.41, 0.13, 0, "noise");
  } else if (event === "warn") {
    layer(290, 270, 0.19, 0.09, 0, "triangle");
    layer(415, 390, 0.26, 0.09, 0.16, "triangle");
  } else if (event === "jump") {
    layer(38, 331, 1.81, 0.24);
    layer(131, 2590, 1.7, 0.34, 0.18, "noise");
    layer(1380, 75, 2.3, 0.59, 1.23, "noise");
    layer(104, 27, 2.72, 0.28, 1.18);
  } else if (event === "pulse") {
    layer(1120, 47, 0.27, 0.15, 0, "triangle");
    layer(2900, 163, 0.16, 0.27, 0.015, "noise");
    layer(257, 45, 0.28, 0.14);
  } else if (event === "land") {
    layer(167, 52, 0.346, 0.273, 0, "sine", 0.006);
    layer(1410, 223, 0.36, 0.226, 0.007, "noise", 0.004, 1.15);
    layer(362, 125, 0.18, 0.088, 0.128, "triangle", 0.004);
    layer(2164, 418, 0.427, 0.117, 0.127, "band", 0.014, 1.18);
    layer(523, 523.7, 0.454, 0.042, 0.216);
    layer(784, 784.4, 0.613, 0.052, 0.331);
  } else if (event === "walk") {
    const f = foot > 0 ? 147 : 128;
    layer(f, 75, 0.122, 0.142, 0, "sine", 0.004);
    layer(
      1763 + Math.random() * 481,
      297,
      0.096,
      0.177,
      0,
      "noise",
      0.003,
      1.34,
    );
    layer(948, 223, 0.122, 0.124, 0.058, "noise", 0.004, 1.596);
    layer(2380, 980, 0.165, 0.079, 0.085, "band", 0.012, 0.72);
  } else if (event === "hop") {
    layer(126, 65, 0.136, 0.154, 0, "triangle", 0.005);
    layer(1150, 348, 0.152, 0.209, 0.006, "noise", 0.004, 1.43);
    layer(540, 2216, 0.271, 0.154, 0.034, "band", 0.024, 0.87);
    layer(186, 373, 0.207, 0.047, 0.061, "sine", 0.025);
  } else if (event === "takeoff") {
    layer(87, 146, 0.508, 0.096, 0, "triangle", 0.031);
    layer(421, 183, 0.153, 0.106, 0.017, "triangle", 0.006);
    layer(227, 2300, 1.24, 0.513, 0.054, "noise", 0.139, 1.68);
    layer(55, 209, 1.047, 0.195, 0.093);
    layer(844, 136, 1.152, 0.428, 0.287, "noise", 0.146, 1.34);
    layer(105, 41, 1.37, 0.151, 0.245);
  } else if (event === "hurt") {
    const pitch = 0.948 + Math.random() * 0.113;
    layer(164 * pitch, 38, 0.374, 0.311, 0, "sine", 0.004);
    layer(3760, 162, 0.271, 0.412, 0, "noise", 0.002, 0.96);
    layer(578 * pitch, 180, 0.274, 0.093, 0.014, "triangle", 0.003);
    layer(892 * pitch, 408, 0.127, 0.067, 0.067, "triangle", 0.006);
    layer(296, 76, 0.562, 0.33, 0.041, "noise", 0.008, 2.88);
    layer(103, 46, 0.446, 0.113, 0.091);
  } else if (event === "burst") {
    layer(174, 24, 1.02, 0.52);
    layer(3560, 82, 1.22, 0.61, 0, "noise");
    layer(760, 46, 1.46, 0.68, 0.054, "noise");
  } else route.disconnect();
}

// A separate, local effects bus keeps the licensed score, microphone and
// system audio out of player clips. Respect mute and the current game level.
export function clipAudio() {
  if (
    !context ||
    !master ||
    !effects ||
    !rumble ||
    !context.createMediaStreamDestination
  )
    return;
  const sink = context.createMediaStreamDestination(),
    mix = context.createGain();
  mix.gain.value = master.gain.value;
  effects.connect(mix);
  rumble.connect(mix);
  mix.connect(sink);
  return {
    track: sink.stream.getAudioTracks()[0],
    sync() {
      mix.gain.value = master.gain.value;
    },
    close() {
      effects.disconnect(mix);
      rumble.disconnect(mix);
      mix.disconnect();
      sink.stream.getTracks().forEach((t) => t.stop());
    },
  };
}
