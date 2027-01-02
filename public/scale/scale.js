// Proposition XI. A ratio of two whole numbers is stacked on a note again and
// again, and each new note is folded back into one octave. The notes are
// drawn on a dial of the octave and sounded through the Web Audio API in the
// reader's browser. No random numbers.
(function () {
  const F0 = 220, ROWS = 60;

  function gcd(a, b) { while (b) [a, b] = [b, a % b]; return a; }
  const fmt = (n) => n.toLocaleString("en-GB");
  const frac = (x) => x - Math.floor(x);
  function ordinal(n) {
    const t = n % 100, u = n % 10;
    return fmt(n) + (t >= 11 && t <= 13 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th");
  }
  const cents = (x) => (1200 * x).toFixed(2);
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  const isPow2 = (x) => x > 0 && (x & (x - 1)) === 0;

  // the scale of n notes (stack steps 0 .. n-1). Each note's place is the
  // fraction of an octave it lies above the start. The gap from one note to
  // the next above it is named by the difference of their stack steps, d:
  // its size is d stacks folded into the octave, and since the stack never
  // comes home, two gaps are the same size exactly when their d is the same.
  function scale(a, n) {
    const notes = [];
    for (let k = 0; k < n; k++) notes.push({ k, x: frac(k * a) });
    const order = notes.slice().sort((u, v) => u.x - v.x);
    const gaps = order.map((u, i) => {
      const v = i + 1 < n ? order[i + 1] : order[0];
      return { d: v.k - u.k, len: i + 1 < n ? v.x - u.x : v.x + 1 - u.x };
    });
    const sizes = [];
    for (const g of gaps) if (!sizes.some((s) => s.d === g.d)) sizes.push({ d: g.d, len: g.len, count: 0 });
    for (const g of gaps) sizes.find((s) => s.d === g.d).count++;
    sizes.sort((u, v) => u.len - v.len);
    return { order, gaps, sizes };
  }
  function shade(d, sizes) {
    if (sizes.length === 1) return "--g2";
    if (d === sizes[0].d) return "--g1";
    if (d === sizes[sizes.length - 1].d) return "--g3";
    return "--g2";
  }
  // the next note, not yet in the scale, and the note it comes nearest
  function next(a, n, s) {
    const x = frac(n * a);
    let best = null;
    for (const u of s.order) for (const y of [u.x, u.x + 1]) {
      const dist = Math.abs(x - y);
      if (!best || dist < best.dist) best = { k: u.k, y, dist };
    }
    const f1 = F0 * Math.pow(2, x), f2 = F0 * Math.pow(2, best.y);
    return { x, near: best, f1, f2, beat: Math.abs(f1 - f2), off: x - best.y };
  }

  // Fig. 1: the dial of the octave, the start at the top, rising clockwise
  function drawDial(canvas, a, n, s, nx, sounding) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const S = Math.round((canvas.clientWidth || 500) * dpr);
    canvas.width = S; canvas.height = S;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, S, S);
    const c = S / 2, R = S * 0.36, w = S * 0.07;
    const ang = (x) => x * 2 * Math.PI - Math.PI / 2;
    ctx.lineWidth = w; ctx.lineCap = "butt";
    s.order.forEach((u, i) => {
      ctx.strokeStyle = css(shade(s.gaps[i].d, s.sizes));
      ctx.beginPath(); ctx.arc(c, c, R, ang(u.x), ang(u.x + s.gaps[i].len)); ctx.stroke();
    });
    const ink = css("--ink"), ground = css("--ground"), quiet = css("--quiet");
    const fs = Math.round((n > 24 ? 10 : 12.5) * dpr);
    ctx.font = fs + 'px "Old Standard", serif'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const u of s.order) {
      const t = ang(u.x), co = Math.cos(t), si = Math.sin(t);
      ctx.strokeStyle = ground; ctx.lineWidth = Math.max(1, 1.2 * dpr);
      ctx.beginPath(); ctx.moveTo(c + co * (R - w / 2 - 1), c + si * (R - w / 2 - 1)); ctx.lineTo(c + co * (R + w / 2 + 1), c + si * (R + w / 2 + 1)); ctx.stroke();
      const on = sounding === u.k;
      ctx.strokeStyle = ink; ctx.lineWidth = (on ? 3 : 1) * dpr;
      ctx.beginPath(); ctx.moveTo(c + co * (R + w / 2 + 2 * dpr), c + si * (R + w / 2 + 2 * dpr)); ctx.lineTo(c + co * (R + w / 2 + (on ? 16 : 9) * dpr), c + si * (R + w / 2 + (on ? 16 : 9) * dpr)); ctx.stroke();
      if (n <= 36) { // the stack step of each note, so the order of stacking can be read
        ctx.fillStyle = on ? ink : quiet;
        const L = R + w / 2 + 22 * dpr;
        ctx.fillText(String(u.k), c + co * L, c + si * L);
      }
    }
    // the next note, in blue, inside the ring
    const t = ang(nx.x), co = Math.cos(t), si = Math.sin(t);
    ctx.strokeStyle = css("--mark"); ctx.lineWidth = (sounding === n ? 4 : 2.4) * dpr;
    ctx.beginPath(); ctx.moveTo(c + co * (R - w / 2 - 14 * dpr), c + si * (R - w / 2 - 14 * dpr)); ctx.lineTo(c + co * (R + w / 2 + 1 * dpr), c + si * (R + w / 2 + 1 * dpr)); ctx.stroke();
    ctx.fillStyle = css("--mark");
    ctx.font = Math.round(12.5 * dpr) + 'px "Old Standard", serif';
    const L = R - w / 2 - 24 * dpr;
    ctx.fillText(String(n), c + co * L, c + si * L);
  }

  // Fig. 2: the sound of the next note and its nearest neighbour together,
  // worked sample by sample and drawn as the least and greatest of each column
  function drawBeat(canvas, nx) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round((canvas.clientWidth || 600) * dpr), H = Math.round(W * 0.28);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, W, H);
    // at least a beat and a half, so that a silence falls in the window, up to 8 s
    const T = nx.beat < 3.5 ? Math.max(2, Math.min(8, Math.ceil(1.5 / nx.beat))) : Math.max(0.05, Math.min(2, +(6 / nx.beat).toPrecision(2)));
    const pad = 18 * dpr, mid = (H - pad) / 2, amp = mid * 0.9, per = 64;
    ctx.fillStyle = css("--g3");
    for (let col = 0; col < W; col++) {
      let lo = 2, hi = -2;
      for (let j = 0; j < per; j++) {
        const t = ((col + j / per) / W) * T;
        const v = 0.5 * (Math.sin(2 * Math.PI * nx.f1 * t) + Math.sin(2 * Math.PI * nx.f2 * t));
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
      ctx.fillRect(col, mid - hi * amp, 1, Math.max(1, (hi - lo) * amp));
    }
    // the moments of silence, where the two cancel: every 1/beat seconds from 1/(2 beat)
    ctx.fillStyle = css("--mark");
    const tw = Math.max(1, Math.round(1.5 * dpr));
    for (let t = 0.5 / nx.beat; t < T; t += 1 / nx.beat) ctx.fillRect(Math.round((t / T) * W), mid - amp, tw, 2 * amp);
    ctx.fillStyle = css("--quiet"); ctx.font = Math.round(11.5 * dpr) + 'px "Old Standard", serif';
    ctx.textBaseline = "bottom"; ctx.textAlign = "left"; ctx.fillText("0", 0, H);
    ctx.textAlign = "right";
    ctx.fillText(String(T) + " s", W, H);
    return T;
  }

  // Fig. 3: the octave unrolled, one row for each count of notes
  function drawRows(canvas, a, here) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round((canvas.clientWidth || 600) * dpr);
    const rows = ROWS - 1, rh = Math.round(Math.max(8, Math.min(12, W / dpr / rows)) * dpr);
    const H = rows * rh;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, W, H);
    const X = (x) => Math.round(x * W);
    const sh = { "--g1": css("--g1"), "--g2": css("--g2"), "--g3": css("--g3") };
    const ground = css("--ground"), mark = css("--mark");
    const twos = [];
    for (let n = 2; n <= ROWS; n++) {
      const s = scale(a, n), y = (n - 2) * rh, h = rh - 1;
      if (s.sizes.length === 2) twos.push(n);
      s.order.forEach((u, i) => {
        ctx.fillStyle = sh[shade(s.gaps[i].d, s.sizes)];
        const x1 = u.x + s.gaps[i].len;
        ctx.fillRect(X(u.x), y, X(Math.min(1, x1)) - X(u.x), h);
        if (x1 > 1) ctx.fillRect(0, y, X(x1 - 1), h);
      });
      const tw = Math.max(1, Math.round(dpr));
      for (const u of s.order) { ctx.fillStyle = ground; ctx.fillRect(X(u.x), y, tw, h); }
      const bw = Math.round(4 * dpr), xb = X(frac((n - 1) * a));
      ctx.fillStyle = mark; ctx.fillRect(Math.max(0, Math.min(W - bw, xb - (bw >> 1))), y, bw, h);
    }
    if (here >= 2 && here <= ROWS) {
      ctx.fillStyle = css("--ink");
      const y = (here - 2) * rh, t = Math.max(1, Math.round(dpr));
      ctx.fillRect(0, y - t, W, t); ctx.fillRect(0, y + rh - 1, W, t);
    }
    return { twos, rh };
  }

  // ----- sound -----
  let ac = null, voices = [], timers = [];
  function hush() {
    for (const v of voices) { try { v.stop(); } catch (e) { /* already stopped */ } }
    voices = []; timers.forEach(clearTimeout); timers = [];
    sounding = null; draw1();
  }
  function tone(f, t0, dur, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.08));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
    voices.push(o);
  }
  function at(sec, fn) { timers.push(setTimeout(fn, sec * 1000)); }
  function audio() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ac = new C(); }
    if (ac.state === "suspended") ac.resume();
    return true;
  }
  // a list of [stack step, place in the octave] played one after another
  function playSeq(seq, step) {
    hush(); if (!audio()) return;
    const t0 = ac.currentTime + 0.05;
    seq.forEach(([k, x], i) => {
      tone(F0 * Math.pow(2, x), t0 + i * step, step * 0.92, "triangle", 0.22);
      at(i * step + 0.05, () => { sounding = k; draw1(); });
    });
    at(seq.length * step + 0.1, () => { sounding = null; draw1(); });
  }
  function playScale() {
    const seq = cur.s.order.map((u) => [u.k, u.x]); seq.push([0, 1]);
    playSeq(seq, 0.34);
  }
  function playStack() {
    const seq = []; for (let k = 0; k < cur.n; k++) seq.push([k, frac(k * cur.a)]);
    seq.push([cur.n, cur.nx.x]);
    playSeq(seq, 0.34);
  }
  function playComma() {
    hush(); if (!audio()) return;
    const t0 = ac.currentTime + 0.05, nx = cur.nx;
    tone(nx.f2, t0, 5.5, "sine", 0.22);
    tone(nx.f1, t0 + 1.5, 4, "sine", 0.22);
    at(0.05, () => { sounding = nx.near.k; draw1(); });
    at(1.55, () => { sounding = cur.n; draw1(); });
    at(5.6, () => { sounding = null; draw1(); });
  }

  // ----- the page -----
  const form = document.getElementById("given");
  const pIn = document.getElementById("p"), qIn = document.getElementById("q"), nIn = document.getElementById("n");
  const c1 = document.getElementById("dialc"), c2 = document.getElementById("beatc"), c3 = document.getElementById("rowsc");
  const cap1 = document.getElementById("caption"), cap2 = document.getElementById("caption2"), cap3 = document.getElementById("caption3");
  const note = document.getElementById("note"), run = document.getElementById("run");
  let cur = null, sounding = null, rowH = 8;

  function draw1() { if (cur) drawDial(c1, cur.a, cur.n, cur.s, cur.nx, sounding); }

  function render() {
    note.textContent = "";
    let p = Math.round(+pIn.value), q = Math.round(+qIn.value);
    if (!(p >= 1 && q >= 1 && p <= 9999 && q <= 9999)) { note.textContent = "A ratio of two whole numbers from 1 to 9,999 is wanted; shown instead: 3 : 2."; p = 3; q = 2; }
    const g = gcd(p, q); p /= g; q /= g;
    if (q === 1 && isPow2(p) || p === 1 && isPow2(q)) {
      note.textContent = p + " : " + q + " is " + (p === q ? "the unison" : "a whole number of octaves") + ", so every note of its stack folds back onto the start; shown instead: 3 : 2.";
      p = 3; q = 2;
    }
    pIn.value = p; qIn.value = q;
    let n = Math.round(+nIn.value) || 12;
    n = Math.max(2, Math.min(n, 120));
    if (+nIn.value !== n) nIn.value = n;
    const a = Math.log2(p / q), s = scale(a, n), nx = next(a, n, s);
    cur = { p, q, a, n, s, nx };
    hush();

    const words = ["", "one size", "two sizes", "three sizes"][s.sizes.length];
    const parts = s.sizes.map((z) => fmt(z.count) + " of " + cents(z.len) + " cents");
    cap1.innerHTML = "Fig. 1. The dial of one octave, the start at the top, rising clockwise; each note numbered by the stack it came from. " +
      "Stacking " + p + "&#8239;:&#8239;" + q + " gives " + fmt(n) + " notes and steps of <b>" + words + "</b>: " +
      (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0]) +
      (s.sizes.length === 3 ? ", the largest the sum of the other two" : "") + ". The " + ordinal(n + 1) + " note, stack " + n + ", in blue, would be next.";

    const dir = nx.off > 0 ? "above" : "below";
    const who = nx.near.k === 0 ? (nx.near.y === 1 ? "the start&rsquo;s octave" : "the start") : "note " + nx.near.k;
    let r = "The next note, stack " + n + ", misses " + who + " by <b>" + cents(Math.abs(nx.off)) + " cents</b>, landing " + dir + " it. " +
      "Sounded together from " + F0 + " vibrations a second, they beat <b>" + nx.beat.toFixed(2) + " times a second</b>";
    r += nx.beat > 15 ? ", too fast to count: it is heard as roughness." : nx.beat < 0.5 ? ", one swell every " + (1 / nx.beat).toFixed(1) + " seconds." : ".";
    run.innerHTML = r;

    drawDial(c1, a, n, s, nx, null);
    const T = drawBeat(c2, nx);
    cap2.innerHTML = "Fig. 2. The sound of the first button, &lsquo;Hear the miss&rsquo;, drawn: the first " + String(T) + " " + (T === 1 ? "second" : "seconds") +
      " of " + who + " (" + nx.f2.toFixed(2) + " vibrations a second) and the next note (" + nx.f1.toFixed(2) + ") sounding together, worked sample by sample. " +
      (0.5 / nx.beat < T ? "Where one is up as the other is down they cancel; " + (1.5 / nx.beat < T ? "the blue lines mark these silences" : "the blue line marks the first silence") + ", " + nx.beat.toFixed(2) + " to the second." :
        "They beat so slowly, " + nx.beat.toFixed(3) + " times a second, that the first silence, at " + (0.5 / nx.beat).toFixed(0) + " seconds, falls beyond the window.");

    const rr = drawRows(c3, a, n); rowH = rr.rh;
    const list = (x) => x.length > 1 ? x.slice(0, -1).map(fmt).join(", ") + " and " + fmt(x[x.length - 1]) : fmt(x[0]);
    cap3.innerHTML = "Fig. 3. The octave unrolled, start to octave from left to right: one row for each count of notes, from 2 at the top to " + ROWS +
      ", the newest note in blue, the row of Fig. 1 ruled. A click on a row sets the count and plays that scale. " +
      "For " + p + "&#8239;:&#8239;" + q + ", the rows with only two sizes of step, faint and bold with no middle shade, are those of " + list(rr.twos) + " notes.";

    const url = new URL(location.href);
    if (p === 3 && q === 2) url.searchParams.delete("r"); else url.searchParams.set("r", p + ":" + q);
    if (n === 12) url.searchParams.delete("n"); else url.searchParams.set("n", n);
    history.replaceState(null, "", url);
  }

  const qs = new URL(location.href).searchParams;
  const rq = (qs.get("r") || "3:2").split(/[:\/]/);
  pIn.value = rq[0] || 3; qIn.value = rq[1] || 2; nIn.value = qs.get("n") || 12;
  form.addEventListener("submit", (e) => { e.preventDefault(); render(); });
  nIn.addEventListener("change", render);
  document.getElementById("pscale").addEventListener("click", playScale);
  document.getElementById("pstack").addEventListener("click", playStack);
  document.getElementById("pcomma").addEventListener("click", playComma);
  document.getElementById("phush").addEventListener("click", hush);
  c3.addEventListener("click", (e) => {
    const b = c3.getBoundingClientRect(), y = (e.clientY - b.top) * (c3.height / b.height);
    nIn.value = Math.max(2, Math.min(ROWS, 2 + Math.floor(y / rowH))); render(); playScale();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render);
  let rw = 0;
  addEventListener("resize", () => { if (c1.clientWidth !== rw) { rw = c1.clientWidth; render(); } });
  render();
})();
