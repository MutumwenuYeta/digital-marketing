"use strict";
/* ====== EDIT YOUR DETAILS HERE ====== */
const WHATSAPP_NUMBER = "260972969790";   // your number with country code, no + or spaces
const CURRENCY = "ZMW";
const ITEMS = [
  // Per-item plans: "unit" is the price of one, "unitName" what is counted,
  // minQty / maxQty / startQty are how many the slider goes from, to, and starts on.
  // "page" 1 shows first; page 2 shows after "More plans".
  { page: 1, name: "Image",  desc: "For photos and image designs",    unit: 35,  unitName: "image", minQty: 1, maxQty: 100, startQty: 10, style: "dark" },
  { page: 1, name: "Videos", desc: "For video edits and short clips", unit: 350, unitName: "video", minQty: 1, maxQty: 20,  startQty: 4,  style: "hot", badge: "Most popular" },
  // Fixed price plans: one price, no slider.
  { page: 2, name: "Logo",    desc: "A logo designed for your brand", fixed: 500,  note: "One price, per logo",  style: "dark" },
  { page: 2, name: "Monthly", desc: "Images and videos, every month", fixed: 4500, note: "One price, per month", style: "cream" },
];
/* ==================================== */

(() => {
  // Only digits are allowed in the number, so the link can never point anywhere but WhatsApp.
  const number = String(WHATSAPP_NUMBER).replace(/\D/g, "");
  const fmt = n => n.toLocaleString("en-US");
  const waLink = text => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  const toInt = (v, fallback) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : fallback);

  // Build elements with textContent only: nothing from the item list is ever read as HTML.
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const waIcon = () => {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z");
    svg.appendChild(p);
    return svg;
  };

  document.getElementById("yr").textContent = new Date().getFullYear();
  const topChat = document.getElementById("topChat");
  if (topChat) topChat.href = waLink("Hi Mutumwenu! I'd like to ask about your prices.");

  const pages = [document.getElementById("page1"), document.getElementById("page2")];
  ITEMS.forEach(raw => {
    const grid = raw.page === 2 ? pages[1] : pages[0];
    const name = String(raw.name ?? "").slice(0, 80);
    const desc = String(raw.desc ?? "").slice(0, 200);
    const style = ["dark", "hot", "cream"].includes(raw.style) ? raw.style : "dark";

    // Fixed price plan: price, note and a send button, no slider.
    const fixed = toInt(raw.fixed, 0);
    if (fixed > 0) {
      const card = el("article", `item item--${style} item--fixed`);
      const head = el("div");
      const titleRow = el("div", "title-row");
      titleRow.append(el("h3", null, name));
      if (raw.badge) titleRow.append(el("span", "chip", String(raw.badge).slice(0, 30)));
      head.append(titleRow, el("p", "desc", desc));
      const price = el("div", "price");
      price.append(el("small", null, CURRENCY), el("span", "val", fmt(fixed)));
      const note = el("p", "qty", String(raw.note ?? "").slice(0, 80));
      const send = el("a", "send");
      send.target = "_blank";
      send.rel = "noopener noreferrer";
      send.href = waLink(`Hi Mutumwenu! I'd like the "${name}" plan for ${CURRENCY} ${fmt(fixed)}.`);
      send.append(waIcon(), el("span", null, "Send my price"));
      const priceWrap = el("div", "fixed-price");
      priceWrap.append(price, note);
      card.append(head, priceWrap, send);
      grid.appendChild(card);
      return;
    }

    // Per-item plan: the slider moves one image/video at a time.
    const unit = toInt(raw.unit, 0) > 0 ? toInt(raw.unit, 0) : 0;
    const unitName = String(raw.unitName ?? "item").slice(0, 20);
    let min, max, step, start;
    if (unit) {
      const minQty = Math.max(toInt(raw.minQty, 1), 1);
      const maxQty = Math.max(toInt(raw.maxQty, minQty + 1), minQty + 1);
      const startQty = Math.min(Math.max(toInt(raw.startQty, minQty), minQty), maxQty);
      [min, max, step, start] = [minQty * unit, maxQty * unit, unit, startQty * unit];
    } else {
      min = toInt(raw.min, 0);
      max = Math.max(toInt(raw.max, min + 1), min + 1);
      step = Math.max(toInt(raw.step, 1), 1);
      start = Math.min(Math.max(toInt(raw.start, min), min), max);
    }
    const plural = n => `${fmt(n)} ${unitName}${n === 1 ? "" : "s"}`;

    const card = el("article", `item item--${style}`);

    const head = el("div");
    const titleRow = el("div", "title-row");
    titleRow.append(el("h3", null, name));
    if (raw.badge) titleRow.append(el("span", "chip", String(raw.badge).slice(0, 30)));
    head.append(titleRow, el("p", "desc", desc));

    const price = el("div", "price");
    const val = el("span", "val");
    price.append(el("small", null, CURRENCY), val);

    const sliderWrap = el("div");
    const range = el("input");
    Object.assign(range, { type: "range", min, max, step, value: start });
    range.setAttribute("aria-label", `Your price for ${name}`);
    const labels = el("div", "range-labels");
    labels.append(el("span", null, `${CURRENCY} ${fmt(min)}`), el("span", null, `${CURRENCY} ${fmt(max)}`));
    sliderWrap.append(range, labels);
    let qtyText = null;
    if (unit) {
      const qty = el("p", "qty");
      qtyText = el("strong");
      qty.append(qtyText, el("span", null, ` · ${CURRENCY} ${fmt(unit)} per ${unitName}`));
      sliderWrap.append(qty);
    }

    const send = el("a", "send");
    send.target = "_blank";
    send.rel = "noopener noreferrer";
    send.append(waIcon(), el("span", null, "Send my price"));

    const update = () => {
      const v = Number(range.value);
      val.textContent = fmt(v);
      range.style.setProperty("--fill", ((v - min) / (max - min) * 100) + "%");
      if (unit) {
        const n = Math.round(v / unit);
        qtyText.textContent = plural(n);
        range.setAttribute("aria-valuetext", `${plural(n)}, ${CURRENCY} ${fmt(v)}`);
        send.href = waLink(`Hi Mutumwenu! I'd like ${plural(n)} for ${CURRENCY} ${fmt(v)}.`);
      } else {
        range.setAttribute("aria-valuetext", `${CURRENCY} ${fmt(v)}`);
        send.href = waLink(`Hi Mutumwenu! I'd like the "${name}" plan for ${CURRENCY} ${fmt(v)}.`);
      }
    };
    range.addEventListener("input", update);
    update();

    card.append(head, price, sliderWrap, send);
    grid.appendChild(card);
  });

  // "More plans" arrow: slides between page 1 (Image, Videos) and page 2 (Logo, Monthly).
  const track = document.getElementById("track");
  const more = document.getElementById("more");
  const moreText = more.querySelector(".more-text");
  const moreArrow = more.querySelector(".more-arrow");
  let current = 0;
  const show = i => {
    current = i;
    pages.forEach((p, n) => { p.inert = n !== i; });
    moreText.textContent = i === 0 ? "More plans" : "Back";
    moreArrow.textContent = i === 0 ? "→" : "←";
    more.classList.toggle("more--back", i === 1);
  };
  // The button always follows where the plans actually are, whether moved by the button or a swipe.
  const onPage = () => (track.scrollLeft > track.clientWidth / 2 ? 1 : 0);
  more.addEventListener("click", () => {
    const next = onPage() === 0 ? 1 : 0;
    pages[next].inert = false;
    track.scrollTo({ left: next === 1 ? track.scrollWidth : 0, behavior: "smooth" });
  });
  let t;
  track.addEventListener("scroll", () => {
    clearTimeout(t);
    t = setTimeout(() => { const i = onPage(); if (i !== current) show(i); }, 120);
  });
  show(0);
})();
