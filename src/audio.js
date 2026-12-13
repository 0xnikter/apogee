let context, master, rumble, filter, music;
export function init() {
  if (context) {
    if (context.state === "suspended") context.resume();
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
    music.gain.value = 0.03;
    music.connect(master);
    [55, 82.408, 110.2, 165, 220, 329.7, 440.2].forEach((f, i) => {
      const osc = context.createOscillator(),
        mod = context.createOscillator(),
        amp = context.createGain(),
        v = context.createGain();
      osc.frequency.value = f;
      mod.frequency.value = 0.045 + 0.006 * i;
      v.gain.value = 0.45;
      amp.gain.value = 0.52;
      mod.connect(v).connect(amp.gain);
      osc.connect(amp).connect(music);
      osc.start();
      mod.start();
    });
  } catch {}
}
export function audio(on, vol, intensity, ambient) {
  if (!context) return;
  const now = context.currentTime;
  master.gain.setTargetAtTime(on ? vol : 0, now, 0.08);
  rumble.gain.setTargetAtTime(intensity, now, 0.14);
  music.gain.setTargetAtTime(ambient ? 0.053 : 0, now, 0.6);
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

// Short original stereo cues. Pitch and filter sweeps distinguish a pass,
// a gate lock and a broken shield even when the instrument overlay is off.
export function sound(event, side = 0) {
  if (!context || context.state !== "running") return;
  const t = context.currentTime;
  const route = context.createStereoPanner();
  route.pan.value = Math.max(-0.95, Math.min(0.95, side));
  route.connect(master);
  function layer(from, to, len, gain, delay = 0, kind = "sine") {
    const at = t + delay,
      src =
        kind === "noise"
          ? context.createBufferSource()
          : context.createOscillator(),
      amp = context.createGain();
    let mod = src;
    if (kind === "noise") {
      const buf = context.createBuffer(
          1,
          Math.ceil(context.sampleRate * len),
          context.sampleRate,
        ),
        x = buf.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      src.buffer = buf;
      mod = context.createBiquadFilter();
      mod.type = "lowpass";
      mod.Q.value = 2.2;
      src.connect(mod);
    } else src.type = kind;
    mod.frequency.setValueAtTime(from, at);
    mod.frequency.exponentialRampToValueAtTime(to, at + len);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(
      gain,
      at + Math.min(0.095, len * 0.1),
    );
    amp.gain.exponentialRampToValueAtTime(0.0001, at + len);
    mod.connect(amp).connect(route);
    src.start(at);
    src.stop(at + len + 0.01);
  }
  if (event === "pass") {
    route.pan.linearRampToValueAtTime(-side, t + 1.3);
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
  } else if (event === "burst" || event === "hurt") {
    layer(174, 24, 1.02, 0.52);
    layer(3560, 82, 1.22, 0.61, 0, "noise");
    layer(760, 46, 1.46, 0.68, 0.054, "noise");
    if (event === "hurt") layer(114, 41, 0.62, 0.094, 0.1, "sawtooth");
  }
}
