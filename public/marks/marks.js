// Proposition IX. A hand on a dial of one day turns on, step after step, by a
// given time of day to the second, and each place it stops is marked. All
// arithmetic is in whole seconds, modulo 86,400. No random numbers.
(function () {
  const DAY = 86400, ROWS = 120;

  function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
  const fmt = (n) => n.toLocaleString("en-GB");
  const pad = (n) => String(n).padStart(2, "0");
  const hms = (s) => pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
  function span(s) { // a length of time in words: 1 h 2 min 3 s
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60, out = [];
    if (h) out.push(h + "&#8239;h"); if (m) out.push(m + "&#8239;min"); if (x || !out.length) out.push(x + "&#8239;s");
    return '<span class="nw">' + out.join(" ") + "</span>";
  }
  function ordinal(n) {
    const t = n % 100, u = n % 10;
    return fmt(n) + (t >= 11 && t <= 13 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th");
  }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  // "9:07:54", "09:07", "090754"; returns whole seconds after midnight, or null
  function parse(v) {
    v = v.trim();
    let m = v.match(/^(\d{1,2})[:.h ](\d{2})(?:[:.m ](\d{2}))?s?$/) || v.match(/^(\d{2})(\d{2})(\d{2})?$/);
    if (!m) return null;
    const h = +m[1], mi = +m[2], s = m[3] ? +m[3] : 0;
    if (h > 23 || mi > 59 || s > 59) return null;
    return h * 3600 + mi * 60 + s;
  }

  // the dial after n marks (marks 0 .. n-1): the marks in order round the dial, and the arc after each
  function dial(step, n) {
    const pos = new Array(n);
    for (let k = 0; k < n; k++) pos[k] = (step * k) % DAY;
    const order = pos.slice().sort((a, b) => a - b);
    const arcs = order.map((p, i) => (i + 1 < n ? order[i + 1] : order[0] + DAY) - p);
    const lens = [...new Set(arcs)].sort((a, b) => a - b);
    return { pos, order, arcs, lens };
  }
  // shade of an arc: shortest light, longest dark, a middle length between
  function shade(len, lens) {
    if (lens.length === 1) return "--g2";
    if (len === lens[0]) return "--g1";
    if (len === lens[lens.length - 1]) return "--g3";
    return "--g2";
  }

  // Fig. 1: the dial, midnight at the top, turning clockwise
  function drawDial(canvas, step, n, q) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const S = Math.round((canvas.clientWidth || 500) * dpr);
    canvas.width = S; canvas.height = S;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, S, S);
    const c = S / 2, R = S * 0.4, w = S * 0.075;
    const ang = (p) => (p / DAY) * 2 * Math.PI - Math.PI / 2;
    const d = dial(step, n);
    ctx.lineWidth = w; ctx.lineCap = "butt";
    d.order.forEach((p, i) => {
      ctx.strokeStyle = css(shade(d.arcs[i], d.lens));
      ctx.beginPath(); ctx.arc(c, c, R, ang(p), ang(p + d.arcs[i])); ctx.stroke();
    });
    // the marks: a hairline through the ring, and a tick outside it
    const ink = css("--ink"), ground = css("--ground");
    for (const p of d.order) {
      const a = ang(p), co = Math.cos(a), si = Math.sin(a);
      ctx.strokeStyle = ground; ctx.lineWidth = Math.max(1, 1.2 * dpr);
      ctx.beginPath(); ctx.moveTo(c + co * (R - w / 2 - 1), c + si * (R - w / 2 - 1)); ctx.lineTo(c + co * (R + w / 2 + 1), c + si * (R + w / 2 + 1)); ctx.stroke();
      ctx.strokeStyle = ink; ctx.lineWidth = dpr;
      ctx.beginPath(); ctx.moveTo(c + co * (R + w / 2 + 2 * dpr), c + si * (R + w / 2 + 2 * dpr)); ctx.lineTo(c + co * (R + w / 2 + 9 * dpr), c + si * (R + w / 2 + 9 * dpr)); ctx.stroke();
    }
    // where the next mark will fall, in blue
    if (n < q) {
      const a = ang((step * n) % DAY), co = Math.cos(a), si = Math.sin(a);
      ctx.strokeStyle = css("--mark"); ctx.lineWidth = 2.4 * dpr;
      ctx.beginPath(); ctx.moveTo(c + co * (R - w / 2 - 10 * dpr), c + si * (R - w / 2 - 10 * dpr)); ctx.lineTo(c + co * (R + w / 2 + 12 * dpr), c + si * (R + w / 2 + 12 * dpr)); ctx.stroke();
    }
    // the hand at its first stop, and the hours of the quarters
    if (step) {
      const a = ang(step);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + Math.cos(a) * (R - w / 2 - 6 * dpr), c + Math.sin(a) * (R - w / 2 - 6 * dpr)); ctx.stroke();
    }
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(c, c, 3 * dpr, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = css("--quiet"); ctx.font = 13 * dpr + 'px "Old Standard", serif';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const L = R - w / 2 - 22 * dpr;
    [["midnight", 0], ["6", 6], ["noon", 12], ["18", 18]].forEach(([t, h]) => {
      const a = ang(h * 3600); ctx.fillText(t, c + Math.cos(a) * L, c + Math.sin(a) * L);
    });
    return d;
  }

  // Fig. 2: the dial unrolled, one row for each count of marks, midnight to midnight
  function drawRows(canvas, step, last, here) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round((canvas.clientWidth || 600) * dpr);
    const rows = last - 1, rh = Math.max(Math.round(3 * dpr), Math.min(Math.round(14 * dpr), Math.round(W / rows)));
    const H = rows * rh;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, W, H);
    const X = (p) => Math.round((p / DAY) * W);
    const shades = { "--g1": css("--g1"), "--g2": css("--g2"), "--g3": css("--g3") };
    const ground = css("--ground"), mark = css("--mark");
    let three = 0, two = 0; const twos = [];
    for (let n = 2; n <= last; n++) {
      const d = dial(step, n), y = (n - 2) * rh, h = n === here ? rh : rh - (rh > 3 ? 1 : 0);
      if (d.lens.length === 3) three++; else if (d.lens.length === 2) { two++; twos.push(n); }
      d.order.forEach((p, i) => {
        ctx.fillStyle = shades[shade(d.arcs[i], d.lens)];
        const x0 = X(p), x1 = X(Math.min(DAY, p + d.arcs[i]));
        ctx.fillRect(x0, y, x1 - x0, h);
        if (p + d.arcs[i] > DAY) ctx.fillRect(0, y, X(p + d.arcs[i] - DAY), h);
      });
      const tw = Math.max(1, Math.round(dpr));
      for (const p of d.order) { ctx.fillStyle = ground; ctx.fillRect(X(p), y, tw, h); }
      const bw = Math.round(4 * dpr); ctx.fillStyle = mark; ctx.fillRect(Math.max(0, Math.min(W - bw, X(d.pos[n - 1]) - (bw >> 1))), y, bw, h);
    }
    // the row shown in Fig. 1, ruled above and below
    if (here >= 2 && here <= last) {
      ctx.fillStyle = css("--ink");
      const y = (here - 2) * rh, t = Math.max(1, Math.round(dpr));
      ctx.fillRect(0, y - t, W, t); ctx.fillRect(0, y + rh, W, t);
    }
    return { three, two, twos, rh };
  }

  const form = document.getElementById("given");
  const tIn = document.getElementById("t"), nIn = document.getElementById("n");
  const nowBtn = document.getElementById("now");
  const c1 = document.getElementById("dialc"), c2 = document.getElementById("rowsc");
  const cap1 = document.getElementById("caption"), cap2 = document.getElementById("caption2");
  const note = document.getElementById("note"), run = document.getElementById("run");
  let live = true, rowH = 4, lastRows = 2;

  function nowSeconds() { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); }

  function render() {
    note.textContent = "";
    let step = live ? nowSeconds() : parse(tIn.value);
    if (step === null) { note.textContent = "Not read as a time of day, hours:minutes:seconds; shown instead: 09:10:02."; step = 33002; tIn.value = hms(step); }
    if (live) tIn.value = hms(step);
    const q = step ? DAY / gcd(step, DAY) : 1;
    const last = Math.max(2, Math.min(q, ROWS));
    let n = Math.round(+nIn.value) || 60;
    n = Math.max(1, Math.min(n, Math.min(q, 1000)));
    nIn.max = String(Math.min(q, 1000));
    if (+nIn.value !== n) nIn.value = n;

    const d = drawDial(c1, step, n, q);
    const flat = q < 3;
    c2.style.display = flat ? "none" : "";
    const r = flat ? null : drawRows(c2, step, last, n);
    if (r) { rowH = r.rh; lastRows = last; }

    // Fig. 1's caption
    const t = hms(step);
    let c = "Fig. 1. The dial of one day, midnight at the top. ";
    if (!step) c += "At 00:00:00 the hand does not move: <b>one mark, and one arc, the whole day</b>.";
    else {
      c += "At " + t + " the hand turns on by " + span(step) + " at each step. ";
      const count = (len) => d.arcs.filter((a) => a === len).length;
      const parts = d.lens.map((len) => fmt(count(len)) + " of " + span(len));
      const words = ["", "one length", "two lengths", "three lengths"][d.lens.length];
      c += "After " + fmt(n) + " marks, counting midnight, the dial is cut into arcs of <b>" + words + "</b>: " +
        (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : "all " + parts[0]) +
        (d.lens.length === 3 ? ", which is the sum of the other two" : "") + ". ";
      if (n < q) {
        const nx = (step * n) % DAY, i = d.order.findIndex((p, k) => k === n - 1 || d.order[k + 1] > nx);
        c += "The " + ordinal(n + 1) + " mark, in blue, will fall in an arc of " + span(d.arcs[i]) + (d.arcs[i] === d.lens[d.lens.length - 1] ? ", the longest" : "") + ".";
      } else c += "The next mark would be midnight again: the marks are now evenly spaced, and the hand only goes round them.";
    }
    cap1.innerHTML = c;
    run.innerHTML = !step ? "" : q === DAY
      ? "The hand comes back to midnight only at the <b>86,400th</b> step, having stopped on every second of the day once."
      : "The hand comes back to midnight at the <b>" + ordinal(q) + "</b> step, having cut the day into " + fmt(q) + " equal arcs of " + span(DAY / q) + ".";

    const list = (a) => a.length > 1 ? a.slice(0, -1).map(fmt).join(", ") + " and " + fmt(a[a.length - 1]) : fmt(a[0]);
    cap2.innerHTML = flat
      ? "Fig. 2. Not drawn: at " + t + " the hand " + (step ? "is back at midnight at its second step, so the dial is only ever cut in two equal halves" : "never leaves midnight") + ", and there is no making of the dial to unroll."
      : "Fig. 2. The dial unrolled: one row for each count of marks, from 2 at the top to " + fmt(last) +
      ", midnight to midnight from left to right, the newest mark in blue, the row of Fig. 1 ruled; a click on a row shows it in Fig. 1. " +
      (last < 3 ? "" : "Of these " + fmt(last - 1) + " rows, " + fmt(r.three) + " have arcs of three lengths, " + fmt(r.two) + " of two" +
        (last - 1 - r.three - r.two ? ", and " + fmt(last - 1 - r.three - r.two) + " of one" : "") + "; none has more. ") +
      (r.twos.length && r.twos.length <= 16 ? "The rows of two lengths, which have no middle shade, are those of " + list(r.twos) + " marks." : "") +
      (q <= ROWS && step ? " The last row is the dial at the " + ordinal(q) + " mark, where the hand is about to return to midnight." : "");

    const url = new URL(location.href);
    if (live) url.searchParams.delete("t"); else url.searchParams.set("t", t);
    if (n === 60) url.searchParams.delete("n"); else url.searchParams.set("n", n);
    history.replaceState(null, "", url);
  }

  const qs = new URL(location.href).searchParams;
  if (qs.get("t") !== null) { live = false; tIn.value = qs.get("t"); }
  nIn.value = qs.get("n") || 60;
  form.addEventListener("submit", (e) => { e.preventDefault(); live = false; render(); });
  tIn.addEventListener("focus", () => { live = false; });
  nIn.addEventListener("input", render);
  nowBtn.addEventListener("click", () => { live = true; render(); });
  c2.addEventListener("click", (e) => {
    const b = c2.getBoundingClientRect(), y = (e.clientY - b.top) * (c2.height / b.height);
    nIn.value = Math.max(2, Math.min(lastRows, 2 + Math.floor(y / rowH))); render();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
  let rw = 0;
  addEventListener("resize", () => { if (c1.clientWidth !== rw) { rw = c1.clientWidth; render(); } });
  setInterval(() => { if (live && document.visibilityState === "visible") render(); }, 1000);
  render();
})();
