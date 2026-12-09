"use strict";
/* Hero: the rower logo as a solid 3D object, spinning slowly on its vertical axis.
   Its face is made of ink dots; behind the face, the same silhouette is stacked through the slab's depth
   to form the side walls, in a warm lit brown, so it reads as a thick cut-out turning in space.
   Moving the cursor anywhere on the hero scatters the face dots (the walls fade while they are scattered);
   when the cursor stops they settle back. */
(() => {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("particles");
  const mark = document.getElementById("mark");
  if (!hero || !canvas || !mark || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const INK = "#160805";         // the face: the logo's own ink
  const WALL = "#7a2610";        // the side walls: a warm lit brown, so the depth reads
  const SPIN = 9;                // seconds per full turn
  const DEPTH = 0.14;            // slab thickness, as a share of the logo width
  const SPRING = 0.06;           // pull back towards home
  const DAMP = 0.84;             // friction
  const REPEL = 0.42;            // push away from the cursor, per px/frame of cursor speed
  const WIND = 0.16;             // drag along the cursor's direction
  const MAX_SPEED = 48;          // cursor speed cap, px per frame

  let W = 0, H = 0, dpr = 1, reach = 260;
  let face = [], cx = 0, cy = 0, T = 40, P = 1400, layers = 24;
  let sil = null, silW = 0, silH = 0, wallAlpha = 0;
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

    // Fit the drawing inside the mark's box.
    const ratio = img.naturalHeight / img.naturalWidth;
    let bw = mr.width, bh = bw * ratio;
    if (bh > mr.height) { bh = mr.height; bw = bh / ratio; }
    const bx = mr.left - hr.left + (mr.width - bw) / 2;
    const by = mr.top - hr.top + (mr.height - bh) / 2;
    cx = bx + bw / 2; cy = by + bh / 2;
    T = bw * DEPTH;
    P = Math.max(900, bw * 3.2);                // camera distance: enough perspective to feel solid, not distorted
    layers = Math.max(8, Math.ceil(T / 1.2));    // wall copies close enough to read as one surface

    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(bw));
    off.height = Math.max(1, Math.round(bh));
    const o = off.getContext("2d", { willReadFrequently: true });
    o.fillStyle = "#fff";
    o.fillRect(0, 0, off.width, off.height);
    o.drawImage(img, 0, 0, off.width, off.height);
    const data = o.getImageData(0, 0, off.width, off.height).data;

    // A dot on every grid point the ink covers; fuller ink = bigger dot.
    const gap = bw < 90 ? 1.5 : bw < 150 ? 2 : bw < 400 ? 2.5 : 3;
    const pts = [];
    for (let y = 0; y < off.height; y += gap) {
      for (let x = 0; x < off.width; x += gap) {
        const i = (Math.floor(y) * off.width + Math.floor(x)) * 4;
        const ink = (255 - Math.min(data[i + 1], data[i + 2])) / 255;
        if (ink < 0.2) continue;
        pts.push({ lx: bx + x - cx, ly: by + y - cy, s: gap * (0.55 + ink * 0.5) });
      }
    }

    // Each dot keeps an offset from its spot on the spinning logo; the cursor pushes the offset, a spring pulls it back.
    const old = face;
    face = pts.map((p, n) => {
      const prev = old[n];
      const o2 = still ? { ox: 0, oy: 0 }
        : prev ? { ox: prev.ox, oy: prev.oy }
        : { ox: Math.random() * W - (cx + p.lx), oy: Math.random() * H - (cy + p.ly) };   // first load: dots gather into place
      return { lx: p.lx, ly: p.ly, s: p.s, vx: 0, vy: 0, ...o2 };
    });

    // The silhouette the walls are stacked from: the same dots at home, drawn once in the wall colour.
    silW = bw + 8; silH = bh + 8;
    sil = document.createElement("canvas");
    sil.width = Math.ceil(silW * dpr); sil.height = Math.ceil(silH * dpr);
    const g = sil.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, silW / 2 * dpr, silH / 2 * dpr);
    g.fillStyle = WALL;
    for (const p of pts) { const r = p.s * 1.15; g.fillRect(p.lx - r / 2, p.ly - r / 2, r, r); }

    if (still) draw(0);
  }

  function draw(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const a = still ? 0 : ((now / 1000) * Math.PI * 2) / SPIN;
    const c = Math.cos(a), s = Math.sin(a);
    const faceZ = c >= 0 ? T / 2 : -T / 2;   // the face toward the viewer: front, or the back once it turns past 90 degrees

    // Side walls: copies of the silhouette from the far face to the near one, each shifted and scaled for its depth.
    if (!still && sil && wallAlpha > 0.01) {
      ctx.globalAlpha = wallAlpha;
      for (let i = 0; i < layers; i++) {
        const z = -faceZ + ((2 * faceZ) * i) / layers;        // far face first, so nearer copies cover it
        const f = P / (P - z * c);
        ctx.setTransform(dpr * c * f, 0, 0, dpr * f, dpr * (cx + z * s * f), dpr * cy);
        ctx.drawImage(sil, -silW / 2, -silH / 2, silW, silH);
      }
      ctx.globalAlpha = 1;
    }

    // The face, as live dots on top.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = INK;
    const fz = faceZ * c;
    const f = P / (P - fz);
    const shift = faceZ * s * f;

    // When the cursor stops moving, its push fades out fast and the dots spring home.
    if (performance.now() - cur.t > 60) { cur.vx *= 0.6; cur.vy *= 0.6; }
    const speed = Math.min(Math.hypot(cur.vx, cur.vy), MAX_SPEED);
    const k = speed > MAX_SPEED - 0.01 ? MAX_SPEED / Math.hypot(cur.vx, cur.vy) : 1;
    const wvx = cur.vx * k, wvy = cur.vy * k;
    const active = !still && speed > 0.05;

    let spread = 0;
    for (const d of face) {
      const tx = cx + d.lx * c * f + shift, ty = cy + d.ly * f;
      if (!still) {
        d.vx -= d.ox * SPRING;
        d.vy -= d.oy * SPRING;
        if (active) {
          const dx = tx + d.ox - cur.x, dy = ty + d.oy - cur.y;
          const dist = Math.hypot(dx, dy) + 1;
          const q = dist / reach;
          const fall = 1 / (1 + q * q);            // felt from anywhere on the hero, strongest near the cursor
          const push = speed * REPEL * fall;
          d.vx += (dx / dist) * push + wvx * WIND * fall;
          d.vy += (dy / dist) * push + wvy * WIND * fall;
        }
        d.vx *= DAMP; d.vy *= DAMP;
        d.ox += d.vx; d.oy += d.vy;
        spread += Math.abs(d.ox) + Math.abs(d.oy);
      }
      const r = d.s * f;
      ctx.fillRect(tx + d.ox - r / 2, ty + d.oy - r / 2, r, r);
    }
    // The walls only make sense while the face is together: they fade out as the dots scatter, and back in as they settle.
    const target = face.length ? Math.max(0, 1 - spread / face.length / 12) : 0;
    wallAlpha += (target - wallAlpha) * 0.15;
  }

  let running = false;
  const loop = now => { draw(now); if (running) requestAnimationFrame(loop); };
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
