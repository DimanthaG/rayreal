/**
 * Many small fireworks on a transparent canvas above the page, thickest at the top (the hero).
 * The show opens with big rockets rising from the bottom of the screen; the small ones follow.
 * Small shells never open on buttons or form fields, and are dimmer over text so it stays readable.
 * Colours are bright over dark areas and photos, deeper over white.
 */
const BRIGHT = ['#FFD27A', '#FF6673', '#7DB3FF', '#7CF5B0', '#CF9DFF', '#FFF3DA', '#FFA45C', '#FF86CB', '#6EE7FF'];
const DEEP = ['#D99400', '#DB2136', '#2459D6', '#0FA362', '#8238DB', '#C28A12', '#EB6A12', '#DE2B8E', '#0E97BD'];
const GOLD = 0;
const OPENING_MS = 20000;
/** Opening salvo: [launch time in ms, x, y] with x and y as fractions of the screen. */
const BIG = [
  [100, 0.22, 0.36], [250, 0.78, 0.32], [420, 0.5, 0.24],
  [1250, 0.36, 0.46], [1400, 0.66, 0.44],
  [2200, 0.14, 0.3], [2320, 0.5, 0.38], [2440, 0.86, 0.3],
];
const SMALL_FROM = 3900;
const CONTROLS = 'label,button,input,select,textarea,form,nav,header,[class*="btn"]';
const TEXT = 'h1,h2,h3,h4,p,li,dl,.chip';
const DARK = '.bg-navy,.bg-navy-900,footer,img';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (n) => Math.floor(Math.random() * n);

function makeGlow(hex) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.16, hex);
  grad.addColorStop(0.42, `${hex}40`);
  grad.addColorStop(1, `${hex}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
}

export function createFireworks(canvas, { calm = false, sound = null } = {}) {
  const ctx = canvas.getContext('2d');
  const glows = BRIGHT.map(makeGlow);
  let w = 0;
  let h = 0;
  let raf = 0;
  let last = 0;
  let sample = 0;
  let startedAt = 0;
  let nextLaunch = 0;
  let scrollY = 0;
  let quality = 1;
  let slowFor = 0;
  let rockets = [];
  let sparks = [];
  let big = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const hits = (x, y, sel) => Boolean(document.elementFromPoint(x, y)?.closest(sel));
  function onDark(x, y) {
    return document.elementsFromPoint(x, y).some((el) => el.matches(DARK) || el.closest('.bg-navy,footer'));
  }

  /** Anywhere on screen except on controls. Text is allowed only some of the time. */
  function findSpot() {
    const textOk = Math.random() < 0.3;
    for (let i = 0; i < 12; i += 1) {
      const x = rand(0.03, 0.97) * w;
      const y = rand(0.1, 0.88) * h;
      if (!hits(x, y, CONTROLS) && (textOk || !hits(x, y, TEXT))) return [x, y];
    }
    return null;
  }

  function burst(x, y, huge, whistled) {
    const bright = onDark(x, y);
    const size = huge ? 1 : Math.random() ** 1.6;
    const R = huge ? Math.min(w * 0.46, h * 0.4) * rand(0.85, 1.1) : (42 + size * 66) * (w < 700 ? 0.82 : 1.15);
    const dim = !huge && hits(x, y, TEXT) ? 0.5 : 1;
    const kind = huge ? ['peony', 'chrys', 'willow'][pick(3)] : ['peony', 'peony', 'chrys', 'willow', 'ring', 'palm'][pick(6)];
    const c1 = kind === 'willow' ? GOLD : pick(BRIGHT.length);
    const c2 = pick(BRIGHT.length);
    const full = { peony: 46, chrys: 42, willow: 36, ring: 28, palm: 16 }[kind];
    sound?.boom((x / w) * 2 - 1, huge ? 1.6 : size, kind === 'willow' || kind === 'peony', whistled);
    const n = Math.max(0, Math.min(full * quality * (huge ? (w < 700 ? 2.2 : 3.6) : 1), (w < 700 ? 800 : 2600) - sparks.length));
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const r = kind === 'ring' || kind === 'palm' ? 1 : kind === 'chrys' ? rand(0.84, 1) : Math.sqrt(rand(0.1, 1));
      const drag = kind === 'willow' ? 1.7 : 2.3;
      sparks.push({
        x, y, drag, dim,
        // A big shell spans both dark and white areas, so each spark matches the spot it flies to.
        bright: huge ? onDark(x + Math.cos(a) * r * R * 0.8, y + Math.sin(a) * r * R * 0.8) : bright,
        vx: Math.cos(a) * r * R * drag,
        vy: Math.sin(a) * r * R * drag,
        g: kind === 'willow' ? 38 : 24,
        age: 0,
        life: { peony: 1.5, chrys: 1.7, willow: 2.3, ring: 1.4, palm: 1.7 }[kind] * rand(0.8, 1.1) * (huge ? 1.45 : 1),
        size: huge ? 2.3 : kind === 'palm' ? 2.1 : 1.45,
        color: kind === 'peony' && r < 0.6 ? c2 : c1,
        tail: { peony: 5, chrys: 8, willow: 12, ring: 4, palm: 12 }[kind],
        twinkle: kind === 'willow' || kind === 'peony',
        path: [x, y],
      });
    }
  }

  function launch() {
    const spot = findSpot();
    if (!spot) return;
    const [x, y] = spot;
    // A whistling rocket climbs longer, so the whistle is heard before the boom.
    const whistled = Boolean(sound?.whistleDue());
    const rise = Math.min(h - y, whistled ? rand(300, 420) : rand(180, 300));
    const life = whistled ? rand(1, 1.3) : rand(0.5, 0.85);
    rockets.push({ x0: x + rand(-30, 30), y0: y + rise, x1: x, y1: y, age: 0, life, bright: onDark(x, y), whistled });
    if (whistled) sound.whistle((x / w) * 2 - 1, life);
  }

  function launchBig([, fx, fy]) {
    const x = fx * w;
    const y = fy * h;
    const life = rand(1.05, 1.25);
    rockets.push({ x0: x + (0.5 - fx) * w * 0.25, y0: h + 12, x1: x, y1: y, age: 0, life, bright: onDark(x, y), huge: true, whistled: true });
    sound?.whistle(fx * 2 - 1, life);
  }

  const at = (r, t) => [r.x0 + (r.x1 - r.x0) * t, r.y0 + (r.y1 - r.y0) * (1 - (1 - t) * (1 - t))];

  function step(dt, now) {
    while (big.length && now - startedAt >= big[0][0]) launchBig(big.shift());
    if (now >= nextLaunch) {
      const top = window.scrollY < h * 0.6;
      const opening = now - startedAt < SMALL_FROM + OPENING_MS;
      if (calm) {
        launch();
        nextLaunch = now + (top ? rand(350, 700) : rand(900, 1800));
      } else {
        const wide = w >= 700;
        const salvo = !top ? 1 : opening ? (wide ? 3 + pick(4) : 1 + pick(2)) : wide ? 1 + pick(3) : 1;
        for (let i = 0; i < salvo; i += 1) launch();
        nextLaunch = now + (top ? (opening ? rand(130, 240) : rand(170, 330)) : rand(400, 900));
      }
    }
    // Stay attached to the page while it scrolls.
    const dy = window.scrollY - scrollY;
    scrollY += dy;
    if (dy) {
      rockets.forEach((r) => { r.y0 -= dy; r.y1 -= dy; });
      sparks.forEach((p) => {
        p.y -= dy;
        for (let i = 1; i < p.path.length; i += 2) p.path[i] -= dy;
      });
    }
    rockets = rockets.filter((r) => {
      r.age += dt;
      if (r.age < r.life) return true;
      burst(r.x1, r.y1, r.huge, r.whistled);
      return false;
    });
    sample += dt;
    const record = sample > 0.028;
    if (record) sample = 0;
    sparks = sparks.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (record) {
        p.path.push(p.x, p.y);
        if (p.path.length > p.tail * 2) p.path.splice(0, 2);
      }
      return true;
    });
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    rockets.forEach((r) => {
      const t = r.age / r.life;
      const [x, y] = at(r, t);
      const [tx, ty] = at(r, Math.max(0, t - 0.2));
      const c = r.huge ? '#F0A41E' : (r.bright ? BRIGHT : DEEP)[GOLD];
      const grad = ctx.createLinearGradient(tx, ty, x, y);
      grad.addColorStop(0, `${c}00`);
      grad.addColorStop(1, c);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = grad;
      ctx.lineWidth = r.huge ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
    });
    sparks.forEach((p) => {
      const t = p.age / p.life;
      let a = p.dim * (t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5);
      if (p.twinkle && t > 0.45) a *= Math.random() < 0.6 ? 1 : 0.35;
      const c = (p.bright ? BRIGHT : DEEP)[p.color];
      ctx.globalAlpha = a * 0.6;
      ctx.strokeStyle = c;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.path[0], p.path[1]);
      for (let i = 2; i < p.path.length; i += 2) ctx.lineTo(p.path[i], p.path[i + 1]);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = a;
      if (p.bright) {
        const s = p.size * 7;
        ctx.drawImage(glows[p.color], p.x - s / 2, p.y - s / 2, s, s);
      } else {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000;
    const dt = Math.min(real, 0.05);
    last = now;
    // Fewer sparks on devices that cannot keep up.
    slowFor = real > 0.026 && real < 0.5 ? slowFor + real : Math.max(0, slowFor - real);
    if (slowFor > 1 && quality > 0.4) {
      quality -= 0.2;
      slowFor = 0;
    }
    step(dt, now);
    draw();
  }
  function start() {
    if (raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  const onVisibility = () => (document.hidden ? stop() : start());

  return {
    play() {
      resize();
      scrollY = window.scrollY;
      startedAt = performance.now();
      big = calm ? BIG.slice(0, 3) : [...BIG];
      nextLaunch = startedAt + (calm ? 2400 : SMALL_FROM);
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', onVisibility);
      start();
    },
    destroy() {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, w, h);
    },
  };
}
