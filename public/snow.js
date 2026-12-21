/**
 * Seasonal falling-snow effect — plain vanilla JS, zero dependencies.
 *
 * - Default: ON on every device (phones, tablets, desktops) so visitors always see snow
 *   immediately; users can turn it off anytime via the header snowflake button.
 * - Remembers the user's choice in localStorage ('snow' = 'on' | 'off').
 * - Exposes window.Snow = { on, off, toggle, isOn, isSeason }.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'snow';
  var DEFAULT_ALWAYS_ON = true; // Snow starts ON by default on every device unless user turns it off

  var canvas = null;
  var ctx = null;
  var flakes = [];
  var running = false;
  var rafId = 0;
  var lastTime = 0;
  var elapsed = 0;
  var width = 0;
  var height = 0;
  var dpr = 1;
  var resizeTimer = 0;
  var sprites = {};

  function getSprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    var size = 32;
    var half = size / 2;
    var off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    var octx = off.getContext('2d');
    var grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(' + rgb + ', 1)');
    grad.addColorStop(0.55, 'rgba(' + rgb + ', 0.78)');
    grad.addColorStop(1, 'rgba(' + rgb + ', 0)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);
    sprites[rgb] = off;
    return off;
  }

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
    return DEFAULT_ALWAYS_ON ? true : isSeason();
  }

  function targetFlakeCount(w, h) {
    var area = w * h;
    // ~50 flakes on phones (~300k px²), scaling smoothly up to 150 on large screens (~1.8M+ px²)
    var ratio = Math.min(1, Math.max(0, (area - 300000) / 1500000));
    return Math.round(50 + ratio * 100);
  }

  function makeFlake(randomY) {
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
      x: Math.random() * (width || window.innerWidth || 1024),
      y: randomY ? Math.random() * (height || window.innerHeight || 768) : -radius - 4 - Math.random() * 24,
      r: radius,
      opacity: opacity,
      speedY: speedY,
      swayAmp: swayAmp,
      swayFreq: swayFreq,
      phase: phase,
      windScale: windScale,
    };
  }

  function syncFlakeCount() {
    var want = targetFlakeCount(width, height);
    if (flakes.length < want) {
      var initial = flakes.length === 0;
      while (flakes.length < want) {
        flakes.push(makeFlake(initial || Math.random() < 0.7));
      }
    } else if (flakes.length > want) {
      flakes.length = want;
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

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return;
    canvas = document.createElement('canvas');
    canvas.id = 'ray-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.userSelect = 'none';
    canvas.style.zIndex = '45';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
  }

  function removeCanvas() {
    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    canvas = null;
    ctx = null;
  }

  function resize() {
    if (!canvas || !ctx) return;
    var nextW = window.innerWidth || document.documentElement.clientWidth || 1024;
    var nextH = window.innerHeight || document.documentElement.clientHeight || 768;
    var prevW = width || nextW;
    var prevH = height || nextH;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = nextW;
    height = nextH;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep existing flakes distributed proportionally on viewport resize
    if (flakes.length && prevW > 0 && prevH > 0) {
      var sx = width / prevW;
      var sy = height / prevH;
      for (var i = 0; i < flakes.length; i++) {
        flakes[i].x *= sx;
        flakes[i].y *= sy;
      }
    }
    syncFlakeCount();
  }

  function scheduleResize() {
    if (!running) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  }

  function tick(now) {
    if (!running || document.hidden) {
      rafId = 0;
      return;
    }
    if (!lastTime) lastTime = now;
    // Delta time in seconds (clamped to avoid large jumps after tab resume)
    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    elapsed += dt;

    if (!ctx || !canvas) {
      rafId = 0;
      return;
    }

    ctx.clearRect(0, 0, width, height);

    // Read theme each frame so theme switches take effect immediately
    var rgb = isDarkTheme() ? '255, 255, 255' : '150, 178, 214';
    var sprite = getSprite(rgb);

    // Slow, organic wind gust that shifts smoothly over time
    var wind = Math.sin(elapsed * 0.22) * 14 + Math.sin(elapsed * 0.085 + 1.3) * 10;

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var sway = Math.cos(elapsed * f.swayFreq + f.phase) * f.swayAmp;
      f.y += f.speedY * dt;
      f.x += (wind * f.windScale + sway) * dt;

      // Wrap around bottom -> re-enter at top
      if (f.y - f.r > height + 4) {
        f.y = -f.r - 4 - Math.random() * 12;
        f.x = Math.random() * width;
      }
      // Wrap smoothly around left/right edges
      if (f.x - f.r > width + 8) {
        f.x = -f.r - 4;
      } else if (f.x + f.r < -8) {
        f.x = width + f.r + 4;
      }

      var diam = f.r * 2;
      ctx.globalAlpha = f.opacity;
      ctx.drawImage(sprite, f.x - f.r, f.y - f.r, diam, diam);
    }
    ctx.globalAlpha = 1;

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!running || document.hidden || rafId) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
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
      ensureCanvas();
      startLoop();
      notify();
    };
    if (document.body) boot();
    else document.addEventListener('DOMContentLoaded', boot, { once: true });
  }

  function disable(persist) {
    if (persist) writePref('off');
    running = false;
    stopLoop();
    flakes = [];
    removeCanvas();
    notify();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopLoop();
    } else if (running) {
      startLoop();
    }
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
