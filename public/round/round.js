// Proposition X. The logistic map x -> 4x(1 - x), worked three ways: exactly
// (400-bit whole numbers, for Fig. 2), in the browser's double precision, and in
// single precision (Math.fround after every operation). For each machine way the
// lead and the round are found by Brent's cycle-finding method. No random numbers.
(function () {
  const DEFAULT = "0.1";
  const f = Math.fround;
  const step64 = (x) => (4 * x) * (1 - x);
  const step32 = (x) => f(f(f(4 * x)) * f(1 - x));
  const fmt = (n) => n.toLocaleString("en-GB");
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const $ = (id) => document.getElementById(id);

  // "0.1", ".25": a decimal strictly between 0 and 1, at most 17 digits after the point
  function parse(s) {
    s = s.replace(/\s+/g, "");
    const m = s.match(/^0?\.(\d{1,17})$/);
    if (!m || /^0+$/.test(m[1])) return null;
    const digits = m[1].replace(/0+$/, "");
    return { text: "0." + digits, digits, x: parseFloat("0." + digits) };
  }

  // the true orbit, in fixed point of P binary digits, as BigInts over 2^P
  const P = 400n;
  function truth(g, N) {
    const one = 1n << P;
    let X = (BigInt(g.digits) << P) / 10n ** BigInt(g.digits.length);
    const out = [];
    for (let n = 0; n <= N; n++) { out.push(X); X = (4n * X * (one - X)) >> P; }
    return out;
  }
  // a machine number in [0, 1], exactly, over 2^P (exact for numbers above 2^-347)
  function exact(x) {
    const v = new DataView(new ArrayBuffer(8)); v.setFloat64(0, x);
    const hi = v.getUint32(0), lo = v.getUint32(4), e = (hi >>> 20) & 2047;
    let m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    if (e) m |= 1n << 52n;
    const sh = BigInt(e ? e - 1075 : -1074) + P;
    return sh >= 0n ? m << sh : m >> -sh;
  }
  const gap = (x, X) => { const d = exact(x) - X; return Number(d < 0n ? -d : d) / 2 ** 400; };

  // Brent's method, in slices so the page stays awake. Calls done({lead, round, pts}).
  // pts: sampled pairs [x_n, x_{n+round}, onRound] for Fig. 1.
  function find(step, x0, onProgress, done, token) {
    const SLICE = 3000000, SAMPLES = 5000;
    let power = 1, lam = 1, t = x0, h = step(x0), count = 1;
    function phase1() {
      if (token.dead) return;
      let k = 0;
      while (t !== h && k < SLICE) {
        if (power === lam) { t = h; power *= 2; lam = 0; }
        h = step(h); lam++; k++;
      }
      count += k;
      if (t !== h) { onProgress(count); setTimeout(phase1, 0); return; }
      // hare one round ahead of the tortoise, then walk both until they meet: the lead
      let a = x0, b = x0;
      for (let i = 0; i < lam; i++) b = step(b);
      const every = Math.max(1, Math.ceil(count / SAMPLES));
      const pts = [];
      let mu = 0;
      function phase2() {
        if (token.dead) return;
        let k = 0;
        while (a !== b && k < SLICE) {
          if (mu % every === 0) pts.push([a, b, false]);
          a = step(a); b = step(b); mu++; k++;
        }
        count += k;
        if (a !== b) { onProgress(count); setTimeout(phase2, 0); return; }
        // the round itself: each point comes back to itself
        let c = a;
        const every2 = Math.max(1, Math.ceil(lam / SAMPLES));
        for (let i = 0; i < lam; i++) { if (i % every2 === 0) pts.push([c, c, true]); c = step(c); }
        done({ lead: mu, round: lam, pts });
      }
      phase2();
    }
    phase1();
  }

  function scatter(canvas, pts) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const side = Math.round((canvas.clientWidth || 260) * dpr);
    canvas.width = side; canvas.height = side;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, side, side);
    const pad = Math.round(side * 0.04), w = side - 2 * pad;
    if (!pts) return;
    const r = Math.max(2, Math.round(dpr * 1.8));
    ctx.fillStyle = css("--quiet");
    for (const [x, y, on] of pts) if (!on) ctx.fillRect(Math.round(pad + x * w) - r / 2, Math.round(pad + (1 - y) * w) - r / 2, r, r);
    ctx.fillStyle = css("--mark");
    const r2 = r + Math.max(1, Math.round(dpr));
    for (const [x, y, on] of pts) if (on) ctx.fillRect(Math.round(pad + x * w) - r2 / 2, Math.round(pad + (1 - y) * w) - r2 / 2, r2, r2);
  }

  function pending(canvas, text) {
    scatter(canvas, null);
    const ctx = canvas.getContext("2d");
    const s = canvas.width;
    ctx.fillStyle = css("--quiet");
    ctx.font = `italic ${Math.round(s / 16)}px "Old Standard", serif`;
    ctx.textAlign = "center";
    ctx.fillText(text, s / 2, s / 2);
  }

  // Fig. 2: log10 of |machine - truth| for the first N steps
  function errors(g, s32x) {
    const N = 80, T = truth(g, N);
    const e64 = [], e32 = [];
    let a = g.x, b = s32x;
    for (let n = 0; n <= N; n++) {
      e64.push(gap(a, T[n])); e32.push(gap(b, T[n]));
      a = step64(a); b = step32(b);
    }
    return { N, e64, e32 };
  }
  const firstOver = (e, lim) => e.findIndex((v) => v > lim);

  function fig2(E) {
    const c = $("fig2c"), dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round((c.clientWidth || 600) * dpr), H = Math.round(W * 0.44);
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, W, H);
    const fs = Math.round(Math.max(11 * dpr, W / 52));
    const L = fs * 3.2, R = fs, Tp = fs, B = fs * 2.6;
    const LO = -20, HI = 0;
    const X = (n) => L + (n / E.N) * (W - L - R);
    const Y = (v) => { const l = v > 0 ? Math.max(LO, Math.log10(v)) : LO; return Tp + ((HI - l) / (HI - LO)) * (H - Tp - B); };
    ctx.font = `${fs}px "Old Standard", serif`;
    ctx.fillStyle = css("--quiet"); ctx.strokeStyle = css("--g1"); ctx.lineWidth = dpr;
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let p = HI; p >= LO; p -= 5) {
      const y = Y(10 ** p);
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W - R, y); ctx.stroke();
      ctx.fillText(p === 0 ? "1" : "10\u207B" + String(-p).replace(/\d/g, (d) => "\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079"[d]), L - fs * 0.4, y);
    }
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let n = 0; n <= E.N; n += 20) ctx.fillText(String(n), X(n), H - B + fs * 0.4);
    ctx.fillText("steps", (L + W - R) / 2, H - B + fs * 1.4);
    // the line of a binary digit a step, from the first double-precision rounding
    ctx.strokeStyle = css("--g2"); ctx.setLineDash([4 * dpr, 4 * dpr]);
    ctx.beginPath(); ctx.moveTo(X(0), Y(2 ** -53)); ctx.lineTo(X(53), Y(1)); ctx.stroke();
    ctx.setLineDash([]);
    const dot = (n, v, fill) => {
      const r = 2.6 * dpr; ctx.beginPath(); ctx.arc(X(n), Y(v), r, 0, 2 * Math.PI);
      if (fill) ctx.fill(); else ctx.stroke();
    };
    ctx.lineWidth = 1.2 * dpr;
    ctx.strokeStyle = css("--ink"); ctx.fillStyle = css("--ink");
    E.e32.forEach((v, n) => dot(n, v, false));
    E.e64.forEach((v, n) => dot(n, v, true));
    // where each first errs by a tenth
    ctx.strokeStyle = css("--mark"); ctx.lineWidth = 1.5 * dpr;
    for (const e of [E.e32, E.e64]) {
      const n = firstOver(e, 0.1); if (n < 0) continue;
      ctx.beginPath(); ctx.moveTo(X(n), Tp); ctx.lineTo(X(n), H - B); ctx.stroke();
    }
  }

  const cache = new Map();
  const keyOf = (r) => (r.round === 1 ? (r.pts[r.pts.length - 1][0] === 0 ? 0 : -1) : r.round);
  let token = { dead: true };
  function render(s, push) {
    const g = parse(s);
    if (!g) { $("run").textContent = "Give a decimal between nought and one, such as 0.1 or 0.7071."; return; }
    if (push) history.replaceState(null, "", g.text === DEFAULT ? location.pathname : "?x=" + encodeURIComponent(g.text));
    $("x0").value = g.text;
    token.dead = true; token = { dead: false };
    const me = token;
    const x32 = f(g.x);
    const E = errors(g, x32);
    fig2(E);
    const d32 = firstOver(E.e32, 0.1), d64 = firstOver(E.e64, 0.1);
    $("caption2").innerHTML = `<b>Fig. 2.</b> How far the computer&rsquo;s numbers stand from the true ones for ${g.text}, step by step: open rings for single precision, filled for double. The dashed line rises by a binary digit a step. ` +
      (d32 >= 0 || d64 >= 0 ? `The blue lines mark the first steps at which each is out by more than a tenth${d32 >= 0 ? `: single precision at ${d32}` : ""}${d64 >= 0 ? `${d32 >= 0 ? "," : ":"} double at ${d64}` : ""}.` : `Within eighty steps neither is out by a tenth.`);
    const special = ["0.25", "0.5", "0.75"].includes(g.text);
    const res = {};
    const say = () => {
      const part = (k, name) => res[k] && res[k].lead === 0 && res[k].round === 1 ? `In ${name} it stays where it is from the first step.` : res[k] ? `In ${name} it comes round after a lead of <b>${fmt(res[k].lead)}</b> ${res[k].lead === 1 ? "step" : "steps"}, ` +
        (res[k].round === 1 ? `and then stays at ${res[k].pts[res[k].pts.length - 1][0] === 0 ? "nought" : "three quarters"}.` : `in a round of <b>${fmt(res[k].round)}</b>.`) : "";
      $("run").innerHTML = `${part(32, "single precision")} ${part(64, "double precision") || "Double precision is still being worked&hellip;"} ` +
        (special ? `Worked exactly, ${g.text} too comes to rest within two steps.` : `Worked exactly, ${g.text} never comes round.`);
      const cap = (k) => res[k] ? `${fmt(res[k].lead)} grey ${res[k].lead === 1 ? "step" : "steps"}, then ${fmt(res[k].round)} blue` : "still being worked";
      $("caption").innerHTML = `<b>Fig. 1.</b> ${g.text}, worked by the reader&rsquo;s computer. Each step is set across by its value and up by its value one round later; at most five thousand of each colour are drawn. Single precision: ${cap(32)}. Double precision: ${cap(64)}.`;
    };
    pending($("c64"), "working\u2026");
    find(step32, x32, () => {}, (r) => {
      if (me.dead) return;
      res[32] = r; scatter($("c32"), r.pts); say(); census(keyOf(r));
      if (cache.has(g.text)) { res[64] = cache.get(g.text); scatter($("c64"), res[64].pts); say(); return; }
      find(step64, g.x, (n) => { if (!me.dead) pending($("c64"), `${Math.round(n / 1e6)} million steps\u2026`); }, (r2) => {
        if (me.dead) return;
        res[64] = r2; cache.set(g.text, r2); scatter($("c64"), r2.pts); say();
      }, me);
    }, me);
    say();
  }

  // Table: where a thousand numbers end in single precision (starting numbers as in Yabuki and Tsuchiya)
  let tally = null;
  function census(mine) {
    if (!tally) {
      tally = new Map();
      for (let i = 0; i < 1000; i++) {
        const x = f(0.000999 + (i * (0.999 - 0.000999)) / 999);
        let r = null;
        find(step32, x, () => {}, (res) => { r = res; }, { dead: false });
        const key = keyOf(r);
        tally.set(key, (tally.get(key) || 0) + 1);
      }
    }
    const rows = [...tally.entries()].sort((a, b) => b[1] - a[1]);
    const max = rows[0][1];
    $("census").tBodies[0].innerHTML = rows.map(([k, n]) => {
      const name = k === 0 ? "nought, and stays" : k === -1 ? "three quarters, and stays" : `a round of ${fmt(k)}`;
      const here = k === mine ? ' class="here"' : "";
      return `<tr${here}><td>${name}</td><td class="r">${fmt(n)}</td><td class="barcell"><span class="bar" style="width:${(100 * n) / max}%"></span></td></tr>`;
    }).join("");
  }

  $("given").addEventListener("submit", (e) => { e.preventDefault(); render($("x0").value, true); });
  const q = new URLSearchParams(location.search).get("x");
  render(q || DEFAULT, false);
  let wide = window.innerWidth;
  window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - wide) > 40) { wide = window.innerWidth; render($("x0").value, false); } });
})();
