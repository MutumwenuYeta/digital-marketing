"use strict";
/* Hero background: a maze of short yellow right-angle lines, laid out wide (horizontal),
   with bright charges running along several lines at once. The logo area is kept clear. */
(() => {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("circuit");
  if (!hero || !canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const lockup = hero.querySelector(".lockup");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LINE = "#ffd60a";
  const SPARK = "#fff7cc";

  let W = 0, H = 0, dpr = 1, cell = 30, paths = [], base = null, charges = [];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));

  function build() {
    const hr = hero.getBoundingClientRect();
    W = hr.width; H = hr.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cell = Math.max(16, Math.min(28, Math.round(Math.min(W, H) / 26)));

    const cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    const occ = new Int32Array(cols * rows);   // 0 = free, -1 = kept clear, n = taken by path n

    // Keep the logo and wordmark clear of lines.
    if (lockup) {
      const lr = lockup.getBoundingClientRect();
      const pad = cell * 0.3;
      const x0 = Math.floor((lr.left - hr.left - pad) / cell), x1 = Math.ceil((lr.right - hr.left + pad) / cell);
      const y0 = Math.floor((lr.top - hr.top - pad) / cell), y1 = Math.ceil((lr.bottom - hr.top + pad) / cell);
      for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++)
        for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) occ[y * cols + x] = -1;
    }

    // A cell is usable when it and its neighbours are free, or belong to the path being drawn.
    const ok = (x, y, id) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = x + i, yy = y + j;
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
        const v = occ[yy * cols + xx];
        if (v !== 0 && v !== id) return false;
      }
      return true;
    };

    paths = [];
    const tries = cols * rows * 8;
    for (let t = 0; t < tries; t++) {
      const id = paths.length + 1;
      let x = rint(0, cols - 1), y = rint(0, rows - 1);
      if (!ok(x, y, id)) continue;
      const cells = [[x, y]];
      occ[y * cols + x] = id;
      let horiz = Math.random() < 0.7;              // mostly horizontal runs
      const turns = rint(1, 4);
      const corners = [[x, y]];
      for (let s = 0; s < turns; s++) {
        const dx = horiz ? (Math.random() < 0.5 ? -1 : 1) : 0;
        const dy = horiz ? 0 : (Math.random() < 0.5 ? -1 : 1);
        const len = horiz ? rint(2, 7) : rint(1, 3);
        let n = 0;
        while (n < len && ok(x + dx, y + dy, id)) {
          // don't double back into our own line
          if (occ[(y + dy) * cols + (x + dx)] === id) break;
          x += dx; y += dy; n++;
          occ[y * cols + x] = id;
          cells.push([x, y]);
        }
        if (n === 0) break;
        corners.push([x, y]);
        horiz = !horiz;
      }
      if (cells.length < 3) {                         // too short: give the cells back
        for (const [cx, cy] of cells) occ[cy * cols + cx] = 0;
        continue;
      }
      const off = cell / 2;
      const pts = corners.map(([cx, cy]) => ({ x: cx * cell + off, y: cy * cell + off }));
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      paths.push({ pts, lens, total: lens[lens.length - 1] });
    }

    // The still lines, drawn once.
    base = document.createElement("canvas");
    base.width = canvas.width; base.height = canvas.height;
    const b = base.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.strokeStyle = LINE;
    b.lineWidth = 2;
    b.lineCap = "round";
    b.lineJoin = "round";
    b.globalAlpha = 0.9;
    for (const p of paths) {
      b.beginPath();
      b.moveTo(p.pts[0].x, p.pts[0].y);
      for (let i = 1; i < p.pts.length; i++) b.lineTo(p.pts[i].x, p.pts[i].y);
      b.stroke();
    }

    // Several charges at once, each on its own line, starting at different moments.
    const count = Math.max(8, Math.min(24, Math.round(paths.length / 8)));
    charges = [];
    for (let i = 0; i < count; i++) charges.push(spawn(rnd(0, 1.2)));
    draw(performance.now());
  }

  function spawn(delay = rnd(0, 0.8)) {
    // longer lines are picked more often, so the charges have room to travel
    let p = paths[rint(0, paths.length - 1)];
    for (let k = 0; k < 2; k++) { const q = paths[rint(0, paths.length - 1)]; if (q && p && q.total > p.total) p = q; }
    return { p, s: 0, speed: rnd(160, 320), trail: rnd(30, 60), wait: delay, dir: Math.random() < 0.5 ? 1 : -1 };
  }

  // Point at distance s along a path.
  function at(p, s) {
    s = Math.max(0, Math.min(p.total, s));
    let i = 1;
    while (i < p.lens.length - 1 && p.lens[i] < s) i++;
    const a = p.pts[i - 1], b = p.pts[i];
    const seg = p.lens[i] - p.lens[i - 1] || 1;
    const t = (s - p.lens[i - 1]) / seg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, i };
  }

  // Stroke the stretch of a path between distances s0 and s1, following its corners.
  function strokeSpan(p, s0, s1) {
    s0 = Math.max(0, s0); s1 = Math.min(p.total, s1);
    if (s1 <= s0) return;
    const a = at(p, s0), b = at(p, s1);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = a.i; i < b.i; i++) ctx.lineTo(p.pts[i].x, p.pts[i].y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  let last = 0;
  function draw(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (base) ctx.drawImage(base, 0, 0);
    if (still || !paths.length) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = LINE;
    for (let i = 0; i < charges.length; i++) {
      const c = charges[i];
      if (c.wait > 0) { c.wait -= dt; continue; }
      c.s += c.speed * dt;
      if (c.s - c.trail > c.p.total) { charges[i] = spawn(); continue; }
      // run from either end of the line
      const head = c.dir > 0 ? c.s : c.p.total - c.s;
      const tail = c.dir > 0 ? c.s - c.trail : c.p.total - c.s + c.trail;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 4;
      strokeSpan(c.p, Math.min(head, tail), Math.max(head, tail));
      ctx.shadowBlur = 0;
      ctx.strokeStyle = SPARK;
      ctx.lineWidth = 2;
      strokeSpan(c.p, Math.min(head, tail), Math.max(head, tail));
      if (c.s <= c.p.total) {
        const h = at(c.p, head);
        ctx.shadowBlur = 18;
        ctx.fillStyle = SPARK;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
  }

  let running = false;
  const loop = now => { draw(now); if (running) requestAnimationFrame(loop); };
  const startLoop = () => { if (!running && !still) { running = true; last = 0; requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) startLoop(); else running = false; }).observe(hero);

  let rt;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(build, 200); };
  window.addEventListener("resize", rebuild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);   // the logo's size settles once its font loads

  build();
})();
