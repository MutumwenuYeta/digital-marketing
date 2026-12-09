"use strict";
/* Hero: the rower logo drawn large in small ink dots, at the centre of the hero.
   Moving the cursor anywhere on the hero pushes the dots; when the cursor stops they settle back home. */
(() => {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("particles");
  const mark = document.getElementById("mark");
  if (!hero || !canvas || !mark || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const INK = "#160805";
  const SPRING = 0.06;   // pull back towards home
  const DAMP = 0.84;     // friction
  const REPEL = 0.42;    // push away from the cursor, per px/frame of cursor speed
  const WIND = 0.16;     // drag along the cursor's direction
  const MAX_SPEED = 48;  // cursor speed cap, px per frame

  let W = 0, H = 0, dpr = 1, dots = [], reach = 260;
  // cursor position and smoothed velocity (px per 16ms frame)
  const cur = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0 };

  const img = new Image();
  img.src = "rower.jpg";

  function build() {
    const hr = hero.getBoundingClientRect();
    const mr = mark.getBoundingClientRect();
    W = hr.width; H = hr.height;
    reach = Math.max(180, Math.min(W, H) * 0.42);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit the drawing inside the mark's box.
    const ratio = img.naturalHeight / img.naturalWidth;
    let bw = mr.width, bh = bw * ratio;
    if (bh > mr.height) { bh = mr.height; bw = bh / ratio; }
    const bx = mr.left - hr.left + (mr.width - bw) / 2;
    const by = mr.top - hr.top + (mr.height - bh) / 2;

    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(bw));
    off.height = Math.max(1, Math.round(bh));
    const o = off.getContext("2d", { willReadFrequently: true });
    o.fillStyle = "#fff";
    o.fillRect(0, 0, off.width, off.height);
    o.drawImage(img, 0, 0, off.width, off.height);
    const data = o.getImageData(0, 0, off.width, off.height).data;

    const old = dots;
    dots = [];
    // A dot on every grid point the ink covers; fuller ink = bigger dot.
    const sample = (w, h, ox, oy, gap, inkAt) => {
      for (let y = 0; y < h; y += gap) {
        for (let x = 0; x < w; x += gap) {
          const ink = inkAt((Math.floor(y) * w + Math.floor(x)) * 4);
          if (ink < 0.2) continue;
          const hx = ox + x, hy = oy + y;
          const prev = old[dots.length];
          const start = still ? { x: hx, y: hy }
            : prev ? { x: prev.x, y: prev.y }
            : { x: Math.random() * W, y: Math.random() * H };   // first load: dots gather into place
          dots.push({ hx, hy, x: start.x, y: start.y, vx: 0, vy: 0, s: gap * (0.55 + ink * 0.5) });
        }
      }
    };
    sample(off.width, off.height, bx, by, bw < 90 ? 1.5 : bw < 150 ? 2 : bw < 400 ? 2.5 : 3,
      i => (255 - Math.min(data[i + 1], data[i + 2])) / 255);

    if (still) draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = INK;

    if (!still) {
      // When the cursor stops moving, its push fades out fast and the dots spring home.
      if (performance.now() - cur.t > 60) { cur.vx *= 0.6; cur.vy *= 0.6; }
      const speed = Math.min(Math.hypot(cur.vx, cur.vy), MAX_SPEED);
      const k = speed > MAX_SPEED - 0.01 ? MAX_SPEED / Math.hypot(cur.vx, cur.vy) : 1;
      const wvx = cur.vx * k, wvy = cur.vy * k;
      const active = speed > 0.05;

      for (const d of dots) {
        d.vx += (d.hx - d.x) * SPRING;
        d.vy += (d.hy - d.y) * SPRING;
        if (active) {
          const dx = d.x - cur.x, dy = d.y - cur.y;
          const dist = Math.hypot(dx, dy) + 1;
          const q = dist / reach;
          const fall = 1 / (1 + q * q);            // felt from anywhere on the hero, strongest near the cursor
          const push = speed * REPEL * fall;
          d.vx += (dx / dist) * push + wvx * WIND * fall;
          d.vy += (dy / dist) * push + wvy * WIND * fall;
        }
        d.vx *= DAMP; d.vy *= DAMP;
        d.x += d.vx; d.y += d.vy;
        ctx.fillRect(d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
      }
    } else {
      for (const d of dots) ctx.fillRect(d.hx - d.s / 2, d.hy - d.s / 2, d.s, d.s);
    }
  }

  let running = false;
  const loop = () => { draw(); if (running) requestAnimationFrame(loop); };
  const startLoop = () => { if (!running && !still) { running = true; requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) startLoop(); else running = false; }).observe(hero);

  // Track the cursor (or finger) anywhere on the hero, including over the logo.
  const move = e => {
    const r = hero.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const now = performance.now();
    if (cur.t && now - cur.t < 120 && cur.x > -9000) {
      const dt = Math.max(1, now - cur.t) / 16;
      cur.vx = cur.vx * 0.5 + ((x - cur.x) / dt) * 0.5;
      cur.vy = cur.vy * 0.5 + ((y - cur.y) / dt) * 0.5;
    }
    cur.x = x; cur.y = y; cur.t = now;
  };
  hero.addEventListener("pointermove", move, { passive: true });
  hero.addEventListener("pointerdown", e => { cur.t = 0; move(e); }, { passive: true });
  hero.addEventListener("pointerleave", () => { cur.t = 0; });

  let rt;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { if (img.complete && img.naturalWidth) build(); }, 150); };
  window.addEventListener("resize", rebuild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);  // late fonts can shift the layout

  img.decode().then(() => { build(); startLoop(); }).catch(() => {});
})();
