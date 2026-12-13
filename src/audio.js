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
