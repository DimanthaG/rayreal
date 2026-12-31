/**
 * Firework sounds made in the browser (no audio files): a rising whistle, a boom and a crackle.
 * Browsers block sound until the visitor taps, clicks or presses a key, so unlock() is called on the first one.
 */
export function createSound(onChange) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ac = new Ctx();
  const master = ac.createGain();
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 12;
  master.gain.value = 0;
  master.connect(limiter).connect(ac.destination);

  const noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  let enabled = false;
  let lastBoom = 0;
  let lastWhistle = 0;
  const audible = () => enabled && ac.state === 'running';
  ac.onstatechange = () => onChange(audible());

  function output(pan) {
    if (!ac.createStereoPanner) return master;
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    p.connect(master);
    return p;
  }
  /** A slice of noise through a filter, fading out over `length` seconds. */
  function puff(out, at, length, type, from, to, level) {
    const src = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    src.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(filter).connect(gain).connect(out);
    src.start(at, Math.random() * 0.4, length + 0.05);
  }
  function tone(out, at, length, from, to, level) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + length * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  return {
    audible,
    set(on) {
      enabled = on;
      master.gain.setTargetAtTime(on ? 0.55 : 0, ac.currentTime, 0.05);
      onChange(audible());
    },
    unlock: () => ac.resume().catch(() => {}),
    pause: () => ac.suspend().catch(() => {}),
    /** x is -1 (left) to 1 (right). */
    whistle(x, length) {
      const t = ac.currentTime;
      if (!audible() || t - lastWhistle < 0.5) return;
      lastWhistle = t;
      tone(output(x * 0.7), t, length, 700 + Math.random() * 300, 2100 + Math.random() * 700, 0.035);
    },
    boom(x, size, crackle) {
      const t = ac.currentTime;
      if (!audible() || t - lastBoom < 0.11) return;
      lastBoom = t;
      const out = output(x * 0.7);
      const level = 0.35 + size * 0.45;
      puff(out, t, 0.35 + size * 0.5, 'lowpass', 1500, 110, level);
      tone(out, t, 0.3 + size * 0.2, 130, 38, level * 0.9);
      if (crackle) {
        for (let i = 0; i < 9; i += 1) puff(out, t + 0.22 + Math.random() * 0.8, 0.03, 'highpass', 2600, 3400, 0.05 + Math.random() * 0.1);
      }
    },
    destroy() {
      ac.onstatechange = null;
      ac.close().catch(() => {});
    },
  };
}
