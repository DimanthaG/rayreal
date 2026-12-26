/**
 * Seasonal falling-snow effect — plain vanilla JS, zero dependencies.
 *
 * - Default: ON on every device (phones, tablets, desktops) so visitors always see snow
 *   immediately; users can turn it off anytime via the header snowflake button.
 *   Exception: with prefers-reduced-motion and no stored choice, it starts OFF.
 * - Each flake is a small element with one endlessly looping Web Animations transform, so the
 *   browser's compositor does the per-frame work and no script runs while snow falls.
 * - Remembers the user's choice in localStorage ('snow' = 'on' | 'off').
 * - Exposes window.Snow = { on, off, toggle, isOn, isSeason }.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'snow';
  var DEFAULT_ALWAYS_ON = true; // Snow starts ON by default on every device unless user turns it off

  var LOOP = 90; // seconds; wind and every flake's path repeat on this shared cycle
  var KEYFRAME_STEP = 0.75; // seconds of fall between path keyframes

  var layer = null;
  var flakes = [];
  var running = false;
  var width = 0;
  var height = 0;
  var resizeTimer = 0;
  var themeObserver = null;

  function readPref() {
    try {
      var v = window.localStorage.getItem(STORAGE_KEY);
      return v === 'on' || v === 'off' ? v : null;
    } catch (_) {
      return null;
    }
  }

  function writePref(val) {
    try {
      window.localStorage.setItem(STORAGE_KEY, val);
    } catch (_) {
      /* storage unavailable */
    }
  }

  /** Seasonal window helper: 1 December through 6 January (inclusive). */
  function isSeason(date) {
    var d = date || new Date();
    var m = d.getMonth(); // 0 = Jan, 11 = Dec
    var day = d.getDate();
    return m === 11 || (m === 0 && day <= 6);
  }

  function shouldStartOn() {
    var pref = readPref();
    if (pref === 'on') return true;
    if (pref === 'off') return false;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return DEFAULT_ALWAYS_ON ? true : isSeason();
  }

  function targetFlakeCount(w, h) {
    var area = w * h;
    // ~50 flakes on phones (~300k px²), scaling smoothly up to 150 on large screens (~1.8M+ px²)
    var ratio = Math.min(1, Math.max(0, (area - 300000) / 1500000));
    return Math.round(50 + ratio * 100);
  }

  function makeFlake() {
    // Power curve: mostly small flakes, a few larger foreground flakes
    var sizeT = Math.pow(Math.random(), 2.2);
    var radius = 1.4 + sizeT * 3.8; // 1.4px – 5.2px
    var opacity = 0.35 + sizeT * 0.35 + Math.random() * 0.15; // 0.35 – 0.85
    if (opacity > 0.85) opacity = 0.85;
    var speedY = 26 + sizeT * 68 + Math.random() * 10; // bigger flakes fall faster for depth
    var swayAmp = 8 + (1 - sizeT) * 14 + Math.random() * 8;
    var swayFreq = 0.45 + Math.random() * 0.75;
    var phase = Math.random() * Math.PI * 2;
    var windScale = 0.55 + sizeT * 0.7;

    return {
      r: radius,
      opacity: opacity,
      speedY: speedY,
      swayAmp: swayAmp,
      swayFreq: swayFreq,
      phase: phase,
      windScale: windScale,
      offset: Math.random(), // where in its first fall the flake starts (0 = top)
      falls: 0, // whole falls per LOOP, set once the viewport height is known
      dist: 0,
      starts: [], // horizontal entry point of each fall, as a fraction of the width
    };
  }

  /** Slow, organic wind gust that shifts smoothly over time. Periodic over LOOP. */
  function windAt(t) {
    var w = (Math.PI * 2 * t) / LOOP;
    return Math.sin(w * 3) * 14 + Math.sin(w + 1.3) * 10;
  }

  /** Build one LOOP of a flake's motion and hand it to the compositor. */
  function animate(f, time) {
    var dist = height + 8 + f.r * 2; // from just above the viewport to just below it
    // Re-time only on big height changes (rotation), so a mobile URL bar doesn't make flakes jump
    if (!f.falls || Math.abs(dist / f.dist - 1) > 0.25) {
      var falls = Math.max(1, Math.round((f.speedY * LOOP) / dist));
      if (f.falls) {
        f.offset = (((f.offset + ((f.falls - falls) * time) / LOOP) % 1) + 1) % 1;
      }
      f.falls = falls;
      f.dist = dist;
      while (f.starts.length < falls) f.starts.push(Math.random());
    }

    var fallTime = LOOP / f.falls;
    var steps = Math.ceil(fallTime / KEYFRAME_STEP);
    var dt = fallTime / steps;
    var first = (1 - f.offset) * fallTime; // first moment the flake re-enters at the top
    var top = -f.r - 4;
    var path = [];
    var x;

    function add(t, px, progress) {
      path.push({ t: t, x: px, y: top + dist * progress });
    }

    for (var n = 0; n < f.falls; n++) {
      var t0 = first + n * fallTime;
      x = f.starts[n] * width;
      add(t0, x, 0);
      for (var i = 1; i <= steps; i++) {
        var t = t0 + (i - 0.5) * dt;
        var sway = Math.cos(t * f.swayFreq + f.phase) * f.swayAmp;
        x += (windAt(t) * f.windScale + sway) * dt;
        add(t0 + i * dt, x, i / steps);
        // Wrap smoothly around left/right edges (two keyframes at one time = instant jump)
        var wrapped = x;
        if (x - f.r > width + 8) wrapped = -f.r - 4;
        else if (x + f.r < -8) wrapped = width + f.r + 4;
        if (wrapped !== x) {
          x = wrapped;
          add(t0 + i * dt, x, i / steps);
        }
      }
    }

    // The path runs from `first` to `first + LOOP`; cut it at LOOP and move the tail to the front
    var cut = 1;
    while (cut < path.length - 1 && path[cut].t < LOOP) cut++;
    var a = path[cut - 1];
    var b = path[cut];
    var k = b.t > a.t ? (LOOP - a.t) / (b.t - a.t) : 0;
    var seam = { t: LOOP, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    var tail = [seam].concat(path.slice(cut)).map(function (p) {
      return { t: p.t - LOOP, x: p.x, y: p.y };
    });
    var last = 0;
    var keyframes = tail.concat(path.slice(0, cut), seam).map(function (p) {
      last = Math.min(1, Math.max(last, p.t / LOOP)); // never step back by a rounding error
      return {
        offset: last,
        transform: 'translate3d(' + (p.x - f.r).toFixed(1) + 'px,' + (p.y - f.r).toFixed(1) + 'px,0)',
      };
    });

    if (f.anim) f.anim.cancel();
    f.anim = f.el.animate(keyframes, { duration: LOOP * 1000, iterations: Infinity });
    f.anim.currentTime = time * 1000;
    if (document.hidden) f.anim.pause();
  }

  function addFlake() {
    var f = makeFlake();
    var el = document.createElement('div');
    var size = (f.r * 2).toFixed(2) + 'px';
    el.style.position = 'absolute';
    el.style.left = '0';
    el.style.top = '0';
    el.style.width = size;
    el.style.height = size;
    el.style.opacity = f.opacity.toFixed(2);
    el.style.background =
      'radial-gradient(closest-side, rgb(var(--snow)), rgba(var(--snow), 0.78) 55%, rgba(var(--snow), 0))';
    layer.appendChild(el);
    f.el = el;
    flakes.push(f);
  }

  function syncFlakeCount() {
    var want = targetFlakeCount(width, height);
    while (flakes.length < want) {
      addFlake();
    }
    while (flakes.length > want) {
      var f = flakes.pop();
      if (f.anim) f.anim.cancel();
      layer.removeChild(f.el);
    }
  }

  function isDarkTheme() {
    var root = document.documentElement;
    if (root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark') {
      return true;
    }
    var body = document.body;
    if (!body) return false;
    if (body.classList.contains('dark') || body.getAttribute('data-theme') === 'dark') {
      return true;
    }
    try {
      var bg = window.getComputedStyle(body).backgroundColor;
      var m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m) {
        var alpha = m[4] === undefined ? 1 : parseFloat(m[4]);
        if (alpha > 0.1) {
          var lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
          return lum < 0.45;
        }
      }
    } catch (_) {
      /* ignore computed style errors */
    }
    return false;
  }

  // Read the theme only when it can have changed, not every frame
  function applyTheme() {
    if (layer) layer.style.setProperty('--snow', isDarkTheme() ? '255, 255, 255' : '150, 178, 214');
  }

  function ensureLayer() {
    if (layer && layer.isConnected) return;
    removeLayer();
    layer = document.createElement('div');
    layer.id = 'ray-snow-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.position = 'fixed';
    layer.style.inset = '0';
    layer.style.overflow = 'hidden';
    layer.style.pointerEvents = 'none';
    layer.style.userSelect = 'none';
    layer.style.zIndex = '45';
    document.body.appendChild(layer);
    applyTheme();
    themeObserver = new MutationObserver(applyTheme);
    var opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] };
    themeObserver.observe(document.documentElement, opts);
    themeObserver.observe(document.body, opts);
    resize();
  }

  function removeLayer() {
    if (themeObserver) themeObserver.disconnect();
    themeObserver = null;
    for (var i = 0; i < flakes.length; i++) {
      if (flakes[i].anim) flakes[i].anim.cancel();
    }
    flakes = [];
    if (layer && layer.parentNode) {
      layer.parentNode.removeChild(layer);
    }
    layer = null;
  }

  function resize() {
    if (!layer) return;
    var nextW = window.innerWidth || document.documentElement.clientWidth || 1024;
    var nextH = window.innerHeight || document.documentElement.clientHeight || 768;
    // A mobile URL bar sliding in and out only changes the height a little: keep the paths as they
    // are (they already reach the taller size) instead of rebuilding them mid-scroll
    if (flakes.length && nextW === width && nextH <= height && height - nextH < 150) return;
    width = nextW;
    height = nextH;

    // All flakes share one clock so the wind stays in step across them
    var current = flakes.length && flakes[0].anim ? flakes[0].anim.currentTime : 0;
    var time = ((current || 0) / 1000) % LOOP;
    syncFlakeCount();
    for (var i = 0; i < flakes.length; i++) animate(flakes[i], time);
  }

  function scheduleResize() {
    if (!running) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  }

  function setPaused(paused) {
    for (var i = 0; i < flakes.length; i++) {
      var anim = flakes[i].anim;
      if (!anim) continue;
      if (paused) anim.pause();
      else anim.play();
    }
  }

  function notify() {
    try {
      window.dispatchEvent(new CustomEvent('snow:change', { detail: { on: running } }));
    } catch (_) {
      /* ignore */
    }
  }

  function enable(persist) {
    if (persist) writePref('on');
    if (running) {
      notify();
      return;
    }
    running = true;
    var boot = function () {
      if (!running) return;
      ensureLayer();
      notify();
    };
    if (document.body) boot();
    else document.addEventListener('DOMContentLoaded', boot, { once: true });
  }

  function disable(persist) {
    if (persist) writePref('off');
    running = false;
    removeLayer();
    notify();
  }

  document.addEventListener('visibilitychange', function () {
    setPaused(document.hidden);
  });

  window.addEventListener('resize', scheduleResize, { passive: true });
  window.addEventListener('orientationchange', scheduleResize, { passive: true });

  window.Snow = {
    on: function () {
      enable(true);
    },
    off: function () {
      disable(true);
    },
    toggle: function () {
      if (running) disable(true);
      else enable(true);
      return running;
    },
    isOn: function () {
      return running;
    },
    isSeason: isSeason,
  };

  if (shouldStartOn()) {
    enable(false);
  } else {
    notify();
  }
})();
