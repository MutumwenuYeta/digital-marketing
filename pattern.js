"use strict";
/* Hero background: a maze of short white right-angle lines, laid out wide (horizontal),
   with white charges running along several lines at once. */
(() => {
  const hero = document.getElementById("hero");
  const canvas = document.getElementById("circuit");
  if (!hero || !canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const LINE = "#ffffff";
  const LINE_ALPHA = 0.6;  // white lines, see-through so the solid white charges stand out
  const LINE_WIDTH = 4.5;    // thick strokes, like a marker drawing
  const SPARK = "#ffffff";   // the charges run white

  let W = 0, H = 0, dpr = 1, cell = 30, paths = [], base = null, charges = [];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));

  function build() {
    const hr = hero.getBoundingClientRect();
    W = hr.width; H = hr.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cell = Math.max(5, Math.min(7, Math.round(Math.min(W, H) / 120)));   // small cells: tight gaps between lines

    const cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    const occ = new Int32Array(cols * rows);   // 0 = free, n = taken by path n

    // A cell is usable when it is free and no line sits directly beside it (up, down, left, right).
    // Lines may meet corner to corner, which lets the maze pack tight; (px, py) is the cell we came from.
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const ok = (x, y, id, px = -1, py = -1) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows || occ[y * cols + x] !== 0) return false;
      for (const [i, j] of SIDES) {
        const xx = x + i, yy = y + j;
        if (xx < 0 || yy < 0 || xx >= cols || yy >= rows || (xx === px && yy === py)) continue;
        if (occ[yy * cols + xx] !== 0) return false;   // another line, or our own line folding back beside itself
      }
      return true;
    };

    paths = [];
    const tryPath = (x, y) => {
      const id = paths.length + 1;
      if (!ok(x, y, id)) return;
      const cells = [[x, y]];
      occ[y * cols + x] = id;
      let horiz = Math.random() < 0.7;              // mostly horizontal runs
      const turns = rint(1, 5);
      const corners = [[x, y]];
      for (let s = 0; s < turns; s++) {
        const dx = horiz ? (Math.random() < 0.5 ? -1 : 1) : 0;
        const dy = horiz ? 0 : (Math.random() < 0.5 ? -1 : 1);
        const len = horiz ? rint(6, 28) : rint(3, 10);
        let n = 0;
        while (n < len && ok(x + dx, y + dy, id, x, y)) {
          x += dx; y += dy; n++;
          occ[y * cols + x] = id;
          cells.push([x, y]);
        }
        if (n === 0) break;
        corners.push([x, y]);
        horiz = !horiz;
      }
      if (cells.length < 2) {                         // too short: give the cells back
        for (const [cx, cy] of cells) occ[cy * cols + cx] = 0;
        return;
      }
      const off = cell / 2;
      const pts = corners.map(([cx, cy]) => ({ x: cx * cell + off, y: cy * cell + off }));
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      paths.push({ pts, lens, total: lens[lens.length - 1] });
    };
    // Random starts first, for an irregular maze; then a sweep over every cell plugs the gaps left behind.
    for (let t = 0; t < cols * rows * 6; t++) tryPath(rint(0, cols - 1), rint(0, rows - 1));
    for (let pass = 0; pass < 3; pass++)
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) tryPath(x, y);

    // The still lines, drawn once.
    base = document.createElement("canvas");
    base.width = canvas.width; base.height = canvas.height;
    const b = base.getContext("2d");
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.strokeStyle = LINE;
    b.lineWidth = LINE_WIDTH;
    b.lineCap = "round";
    b.lineJoin = "round";
    b.globalAlpha = LINE_ALPHA;
    for (const p of paths) {
      b.beginPath();
      b.moveTo(p.pts[0].x, p.pts[0].y);
      for (let i = 1; i < p.pts.length; i++) b.lineTo(p.pts[i].x, p.pts[i].y);
      b.stroke();
    }

    // Several charges at once, each on its own line, starting at different moments.
    const count = Math.max(16, Math.min(60, Math.round(paths.length / 12)));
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
    ctx.strokeStyle = SPARK;
    ctx.lineWidth = LINE_WIDTH;
    for (let i = 0; i < charges.length; i++) {
      const c = charges[i];
      if (c.wait > 0) { c.wait -= dt; continue; }
      c.s += c.speed * dt;
      if (c.s - c.trail > c.p.total) { charges[i] = spawn(); continue; }
      // A white pulse inside the line: solid at the head, fading out along its tail. No glow.
      const STEPS = 5;
      for (let k = 0; k < STEPS; k++) {
        const s1 = c.s - (c.trail * k) / STEPS, s0 = c.s - (c.trail * (k + 1)) / STEPS;
        // run from either end of the line
        const a = c.dir > 0 ? s0 : c.p.total - s1, b = c.dir > 0 ? s1 : c.p.total - s0;
        ctx.globalAlpha = 1 - k / STEPS;
        strokeSpan(c.p, a, b);
      }
    }
    ctx.globalAlpha = 1;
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
