/**
 * Firework sounds made in the browser (no audio files): a rocket's whistle, its boom and a crackle.
 * Browsers block sound until the visitor taps, clicks or presses a key, so unlock() is called on the first one.
 */
export function createSound(onChange) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ac = new Ctx();
  const master = ac.createGain();
  const booms = ac.createGain();
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 12;
  master.gain.value = 0;
  booms.gain.value = 0.55;
  // Only the booms go through the limiter, so they do not push the whistles down.
  booms.connect(limiter).connect(master).connect(ac.destination);

  const noise = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

  let enabled = false;
  let lastBoom = 0;
  let nextWhistle = 0;
  const audible = () => enabled && ac.state === 'running';
  ac.onstatechange = () => onChange(audible());

  function output(pan, bus) {
    if (!ac.createStereoPanner) return bus;
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    p.connect(bus);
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
      master.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.05);
      onChange(audible());
    },
    unlock: () => ac.resume().catch(() => {}),
    pause: () => ac.suspend().catch(() => {}),
    /** True when it is time for the next whistling rocket; spaced out so each whistle and its boom can be heard. */
    whistleDue: () => audible() && ac.currentTime >= nextWhistle,
    /** The scream of a climbing rocket, ending just as it bursts. x is -1 (left) to 1 (right). */
    whistle(x, length) {
      if (!audible()) return;
      const t = ac.currentTime;
      const end = t + length;
      nextWhistle = t + 1 + Math.random() * 0.7;
      const low = 900 + Math.random() * 300;
      const high = 2500 + Math.random() * 800;
      const climb = (param, k = 1) => {
        param.setValueAtTime(low * k, t);
        param.exponentialRampToValueAtTime(high * k, t + length * 0.7);
        param.exponentialRampToValueAtTime(high * 0.86 * k, end);
      };
      const swell = ac.createGain();
      swell.gain.setValueAtTime(0.0001, t);
      swell.gain.exponentialRampToValueAtTime(0.13, t + length * 0.3);
      swell.gain.setValueAtTime(0.13, end - 0.12);
      swell.gain.exponentialRampToValueAtTime(0.0001, end - 0.02);
      swell.connect(output(x * 0.7, master));

      // A fast wobble gives the shrill firework sound instead of a plain beep.
      const wobble = ac.createOscillator();
      const depth = ac.createGain();
      wobble.frequency.value = 24 + Math.random() * 8;
      depth.gain.value = 70;
      wobble.connect(depth);
      [[1, 0.8], [2, 0.16]].forEach(([k, level]) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        climb(osc.frequency, k);
        depth.connect(osc.frequency);
        gain.gain.value = level;
        osc.connect(gain).connect(swell);
        osc.start(t);
        osc.stop(end);
      });
      wobble.start(t);
      wobble.stop(end);

      const air = ac.createBufferSource();
      const band = ac.createBiquadFilter();
      air.buffer = noise;
      air.loop = true;
      band.type = 'bandpass';
      band.Q.value = 3;
      climb(band.frequency);
      air.connect(band).connect(swell);
      air.start(t, Math.random());
      air.stop(end);
    },
    /** `lead` marks the boom that ends a whistle: always played, and louder than the others. */
    boom(x, size, crackle, lead) {
      const t = ac.currentTime;
      if (!audible() || (!lead && t - lastBoom < 0.2)) return;
      lastBoom = t;
      const out = output(x * 0.7, booms);
      const level = lead ? 0.75 + size * 0.25 : 0.16 + size * 0.14;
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
