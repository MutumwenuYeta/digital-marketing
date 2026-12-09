"use strict";
/* Work by creator: each video plays (muted, looping) only while it is on screen, and pauses when it scrolls away.
   Viewers can turn the sound on with the video's own controls. */
(() => {
  const videos = [...document.querySelectorAll(".work video")];
  if (!videos.length) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("IntersectionObserver" in window)) return;   // no autoplay: people press play themselves

  const seen = new IntersectionObserver(entries => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (v.preload === "none") v.preload = "auto";          // start fetching the big file only when it comes near
        const p = v.play();
        if (p && p.catch) p.catch(() => {});                   // a browser may refuse autoplay; controls still work
      } else if (!v.paused) {
        v.pause();
      }
    }
  }, { threshold: 0.35 });
  videos.forEach(v => seen.observe(v));
})();
