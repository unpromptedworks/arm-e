// Proposition XII. The ant of a four-letter word (Proposition II) let loose
// on the pile of a day (Proposition I). Every square it leaves gets one more
// grain, a fourth sweeping it bare. Each step can be undone, so the walk is
// run forward and then backward until the day's pile is whole again.
// No random numbers.
(function () {
  const DAY = 86400000;
  const EPOCH = Date.UTC(1970, 0, 1);
  const SIZE = 257;          // the grid, closed on itself
  const STEPS = 100000;
  const PER = 500;         // steps drawn per frame
  const VOWELS = "aeiou";
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // north, east, south, west

  function grainsFor(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY) + 1;
  }

  // Proposition I's pile: n grains on the middle square, toppled to rest.
  function settle(n) {
    const h = new Uint32Array(SIZE * SIZE);
    const c = (SIZE >> 1) * SIZE + (SIZE >> 1);
    h[c] = n;
    let stack = [c];
    while (stack.length) {
      const next = [];
      for (const i of stack) {
        const v = h[i];
        if (v < 4) continue;
        const q = v >> 2;
        h[i] = v & 3;
        for (const j of [i - 1, i + 1, i - SIZE, i + SIZE]) {
          h[j] += q;
          if (h[j] >= 4) next.push(j);
        }
      }
      stack = next;
    }
    return Uint8Array.from(h);
  }

  // The word's first four letters; a shorter word is said again until it has four.
  function clean(s) {
    const w = s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    if (!w) return "";
    let r = w;
    while (r.length < 4) r += w;
    return r.slice(0, 4);
  }

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function rgb(hex) { const n = parseInt(hex.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

  const form = document.getElementById("given");
  const dayIn = document.getElementById("day");
  const wordIn = document.getElementById("word");
  const canvas = document.getElementById("figure");
  const halo = document.getElementById("halo");
  const caption = document.getElementById("caption");
  const back = document.getElementById("back");
  const status = document.getElementById("status");
  const chart = document.getElementById("chart");
  const caption2 = document.getElementById("caption2");
  const key = document.getElementById("key");
  const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const num = (k) => k.toLocaleString("en-GB");
  const VIEW = 640;
  const grid = document.createElement("canvas");
  grid.width = SIZE; grid.height = SIZE;
  const gctx = grid.getContext("2d");

  let S = null; // the state of the present walk
  let job = 0;

  function today() { return new Date().toISOString().slice(0, 10); }

  function setup() {
    let iso = dayIn.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso < dayIn.min || iso > dayIn.max) iso = today();
    dayIn.value = iso;
    const word = clean(wordIn.value) || "sand";
    wordIn.value = word;
    const rule = [...word].map((ch) => (VOWELS.includes(ch) ? "L" : "R"));
    const n = grainsFor(iso);
    const pile = settle(n);
    let lo = SIZE, hi = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
      if (pile[y * SIZE + x]) { lo = Math.min(lo, x, y); hi = Math.max(hi, x, y); }
    const shade = [css("--ground"), css("--g1"), css("--g2"), css("--g3")].map(rgb);
    const mark = rgb(css("--mark"));
    // a square the ant has changed is drawn in blue, darker for more grains
    const blue = [0.18, 0.42, 0.66, 0.9].map((t, s) => shade[0].map((v, k) => Math.round(v * (1 - t) + mark[k] * t)));
    key.innerHTML =
      ["no grain", "one", "two", "three"].map((t, s) => '<span style="--sw: rgb(' + shade[s].join(",") + ')">' + t + "</span>").join("") +
      '<span style="--sw: rgb(' + blue[2].join(",") + ')">changed by the ant</span>';
    S = {
      iso, word, rule, n, pile, g: pile.slice(), x: SIZE >> 1, y: SIZE >> 1, dir: 0, t: 0, diff: 0,
      x0: Math.max(0, lo - 2), x1: Math.min(SIZE - 1, hi + 2), y0: Math.max(0, lo - 2), y1: Math.min(SIZE - 1, hi + 2),
      shade, blue, img: new ImageData(SIZE, SIZE),
      turn: rule.map((r) => (r === "L" ? 3 : 1)),
      curve: new Float64Array(201), peak: 0, peakAt: 0, backCurve: [], dirn: 1,
    };
    for (let i = 0; i < SIZE * SIZE; i++) paint(i);
    const url = new URL(location.href);
    if (iso === today()) url.searchParams.delete("d"); else url.searchParams.set("d", iso);
    if (word === "sand") url.searchParams.delete("w"); else url.searchParams.set("w", word);
    history.replaceState(null, "", url);
  }

  function paint(i) {
    const v = S.g[i];
    const c = v === S.pile[i] ? S.shade[v] : S.blue[v];
    const o = i * 4, d = S.img.data;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }

  // One step forward: read the square, turn by its letter, lay a grain, step on.
  function forward() {
    const i = S.y * SIZE + S.x;
    const c = S.g[i];
    S.dir = (S.dir + S.turn[c]) & 3;
    const was = c !== S.pile[i];
    S.g[i] = (c + 1) & 3;
    const now = S.g[i] !== S.pile[i];
    S.diff += now - was;
    paint(i);
    S.x = (S.x + DX[S.dir] + SIZE) % SIZE;
    S.y = (S.y + DY[S.dir] + SIZE) % SIZE;
    S.t++;
  }

  // One step back: step back the way it faces, take the grain up, turn back.
  function backward() {
    S.x = (S.x - DX[S.dir] + SIZE) % SIZE;
    S.y = (S.y - DY[S.dir] + SIZE) % SIZE;
    const i = S.y * SIZE + S.x;
    const was = S.g[i] !== S.pile[i];
    const c = (S.g[i] + 3) & 3;
    S.g[i] = c;
    const now = c !== S.pile[i];
    S.diff += now - was;
    paint(i);
    S.dir = (S.dir - S.turn[c] + 4) & 3;
    S.t--;
  }

  function draw() {
    if (S.x < S.x0) S.x0 = S.x; if (S.x > S.x1) S.x1 = S.x;
    if (S.y < S.y0) S.y0 = S.y; if (S.y > S.y1) S.y1 = S.y;
    gctx.putImageData(S.img, 0, 0);
    const side = Math.min(SIZE, Math.max(S.x1 - S.x0 + 1, S.y1 - S.y0 + 1) + 4);
    const sx = Math.max(0, Math.min(SIZE - side, Math.round((S.x0 + S.x1 + 1 - side) / 2)));
    const sy = Math.max(0, Math.min(SIZE - side, Math.round((S.y0 + S.y1 + 1 - side) / 2)));
    canvas.width = VIEW; canvas.height = VIEW;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(grid, sx, sy, side, side, 0, 0, VIEW, VIEW);
    // ring the ant
    const r = 0.035;
    const cx = (S.x - sx + 0.5) / side, cy = (S.y - sy + 0.5) / side;
    halo.style.left = (cx - r) * 100 + "%"; halo.style.top = (cy - r) * 100 + "%";
    halo.style.width = halo.style.height = 2 * r * 100 + "%";
    halo.hidden = false;
    drawChart();
  }

  function record() {
    const k = Math.round((S.t / STEPS) * 200);
    if (S.dirn > 0) { S.curve[k] = S.diff; }
    else S.backCurve.push([S.t, S.diff]);
  }

  function drawChart() {
    const W = 640, H = 220, T = 14;
    // labels grow as the canvas shrinks on a phone; the margins grow with them
    const fsize = Math.max(13, Math.min(26, Math.round(13 * W / Math.max(200, chart.clientWidth || W) * 0.8)));
    const L = Math.round(fsize * 4.6), R = Math.round(fsize * 2.6), B = Math.round(fsize * 2.7);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    chart.width = W * dpr; chart.height = H * dpr;
    const ctx = chart.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ink = css("--ink"), quiet = css("--quiet"), mark = css("--mark"), g1 = css("--g1");
    const top = Math.max(100, Math.ceil(S.peak * 1.1 / 1000) * 1000);
    const X = (t) => L + (t / STEPS) * (W - L - R);
    const Y = (v) => T + (1 - v / top) * (H - T - B);
    ctx.font = fsize + 'px "Old Standard", serif';
    ctx.fillStyle = quiet; ctx.strokeStyle = g1; ctx.lineWidth = 1;
    for (const v of [0, top / 2, top]) {
      ctx.beginPath(); ctx.moveTo(L, Y(v) + 0.5); ctx.lineTo(W - R, Y(v) + 0.5); ctx.stroke();
      ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(num(v), L - 6, Y(v));
    }
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (const t of [0, STEPS / 2, STEPS]) ctx.fillText(num(t), X(t), H - B + 6);
    ctx.fillText("steps", (L + W - R) / 2, H - B + 6 + fsize * 1.1);
    // forward, in ink
    const upto = S.dirn > 0 ? S.t : STEPS;
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let k = 0; k <= 200 && (k * STEPS) / 200 <= upto; k++) {
      const v = k === 0 ? 0 : S.curve[k];
      if (k === 0) ctx.moveTo(X(0), Y(0)); else ctx.lineTo(X((k * STEPS) / 200), Y(v));
    }
    ctx.stroke();
    // backward, in blue, over it
    if (S.backCurve.length) {
      ctx.strokeStyle = mark; ctx.lineWidth = 2.5; ctx.beginPath();
      S.backCurve.forEach(([t, v], j) => (j ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v))));
      ctx.stroke();
    }
    ctx.fillStyle = S.dirn > 0 ? ink : mark;
    ctx.beginPath(); ctx.arc(X(S.t), Y(S.diff), 4, 0, 7); ctx.fill();
  }

  function words() {
    const when = fmt.format(new Date(Date.UTC(...S.iso.split("-").map((v, j) => (j === 1 ? v - 1 : +v)))));
    const pileLink = '<a href="/pile/' + (S.iso === today() ? "" : "?d=" + S.iso) + '">pile</a>';
    const antLink = '<a href="/word/?w=' + S.word + '">ant</a>';
    let s = "Fig. 1. The " + antLink + " of <b>" + S.word + "</b>, rule <b>" + S.rule.join("") + "</b>, on the " +
      pileLink + " of " + when + " (" + num(S.n) + " grains), " +
      (S.dirn < 0 && S.t === 0 ? "walked " + num(STEPS) + " steps forward and " + num(STEPS) + " back. " : "after <b>" + num(S.t) + "</b> steps. ");
    if (S.dirn > 0 && S.t < STEPS) s += "It is walking forward; it will then walk back.";
    else if (S.dirn > 0) s += "<b>" + num(S.diff) + "</b> squares differ from the pile. The ant is ringed.";
    else if (S.t > 0) s += "It is walking back. <b>" + num(S.diff) + "</b> squares still differ.";
    else s += "<b>" + num(S.diff) + "</b> squares differ, and the ant stands on the middle square facing up, where it began. This is the pile of " + when + " again, grain for grain.";
    caption.innerHTML = s;
    caption2.innerHTML = "Fig. 2. Squares that differ from the pile, step by step: in ink as the ant walks forward" +
      (S.peak ? " (most, <b>" + num(S.peak) + "</b>, at step " + num(S.peakAt) + ")" : "") +
      ", in blue as it walks back, retracing the ink to nought.";
    back.textContent = S.dirn > 0 ? "Walk it back" : S.t === 0 ? "Walk it again" : "Walking back";
    back.disabled = (S.dirn > 0 && S.t < STEPS) || (S.dirn < 0 && S.t > 0);
    status.textContent = S.dirn < 0 && S.t === 0 ? "the pile is whole" : "";
  }

  function run(dirn) {
    const id = ++job;
    S.dirn = dirn;
    if (dirn < 0) S.backCurve = [[S.t, S.diff]];
    if (dirn > 0 && S.t === 0) { S.curve.fill(0); S.peak = 0; S.backCurve = []; }
    function frame() {
      if (id !== job) return;
      for (let k = 0; k < PER; k++) {
        if (dirn > 0 ? S.t >= STEPS : S.t <= 0) break;
        if (dirn > 0) { forward(); if (S.diff > S.peak) { S.peak = S.diff; S.peakAt = S.t; } } else backward();
        if (S.t % (STEPS / 200) === 0) record();
      }
      draw(); words();
      if (dirn > 0 ? S.t < STEPS : S.t > 0) requestAnimationFrame(frame);
      else if (dirn > 0 && auto) { auto = false; setTimeout(() => { if (id === job) run(-1); }, 1500); }
    }
    frame();
  }
  let auto = true;


  // Fig. 3. The corollary walked: the middle squares of the pile, n on a
  // side, closed on themselves, and the ant walking only forward until the
  // grid, the ant's square and its heading are all as they began.
  const rounds = document.getElementById("rounds");
  const small = document.getElementById("small");
  const caption3 = document.getElementById("caption3");
  const CAP = 30000000;
  let rjob = 0;
  function findRounds() {
    const id = ++rjob;
    const sizes = [2, 3, 4, 5, 6, 7];
    const found = [];
    rounds.innerHTML = "";
    caption3.innerHTML = "Fig. 3. Walking the small grids forward, for the given day and word, until each comes back&hellip;";
    let k = 0;
    let st = null;
    function begin(N) {
      const o = (SIZE >> 1) - (N >> 1);
      const win = new Uint8Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) win[y * N + x] = S.pile[(o + y) * SIZE + o + x];
      return { N, win, g: win.slice(), x: N >> 1, y: N >> 1, d: 0, t: 0, turn: S.turn };
    }
    function slice() {
      if (id !== rjob) return;
      if (!st) st = begin(sizes[k]);
      const { N, win, g, turn } = st;
      const x0 = N >> 1, y0 = N >> 1;
      let { x, y, d, t } = st, back = 0;
      const until = Math.min(CAP, t + 3000000);
      while (t < until) {
        const i = y * N + x, c = g[i];
        d = (d + turn[c]) & 3; g[i] = (c + 1) & 3;
        x += DX[d]; if (x < 0) x += N; else if (x >= N) x -= N;
        y += DY[d]; if (y < 0) y += N; else if (y >= N) y -= N;
        t++;
        if (x === x0 && y === y0 && d === 0) {
          let same = true;
          for (let j = 0; j < N * N; j++) if (g[j] !== win[j]) { same = false; break; }
          if (same) { back = t; break; }
        }
      }
      Object.assign(st, { x, y, d, t });
      if (back || t >= CAP) {
        found.push({ N, win, steps: back });
        const tr = document.createElement("tr");
        tr.innerHTML = '<td class="r">' + N + " by " + N + '</td><td class="r">' +
          (back ? num(back) : "not within " + num(CAP)) + "</td>";
        rounds.appendChild(tr);
        st = null; k++;
        if (k >= sizes.length) return watch(found);
      }
      setTimeout(slice, 0);
    }
    slice();
  }

  // Draw the largest small grid whose round is a million steps or fewer,
  // walking forward until it comes back by itself.
  function watch(found) {
    const id = rjob;
    const pick = found.filter((f) => f.steps && f.steps <= 1000000).pop();
    const { N, win, steps } = pick;
    const g = win.slice(), turn = S.turn;
    let x = N >> 1, y = N >> 1, d = 0, t = 0;
    const per = Math.max(1, Math.ceil(steps / 300));
    const cell = 60, P = 4;
    small.width = small.height = N * cell + 2 * P;
    const ctx = small.getContext("2d");
    function paintSmall() {
      ctx.fillStyle = css("--ground"); ctx.fillRect(0, 0, small.width, small.height);
      let off = 0;
      for (let j = 0; j < N * N; j++) {
        const changed = g[j] !== win[j]; if (changed) off++;
        ctx.fillStyle = "rgb(" + (changed ? S.blue : S.shade)[g[j]].join(",") + ")";
        ctx.fillRect(P + (j % N) * cell, P + Math.floor(j / N) * cell, cell, cell);
      }
      ctx.strokeStyle = css("--ground"); ctx.lineWidth = 3;
      for (let j = 0; j <= N; j++) {
        ctx.beginPath(); ctx.moveTo(P + j * cell, P); ctx.lineTo(P + j * cell, P + N * cell); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(P, P + j * cell); ctx.lineTo(P + N * cell, P + j * cell); ctx.stroke();
      }
      // the ant, a triangle pointing the way it faces
      const cx = P + (x + 0.5) * cell, cy = P + (y + 0.5) * cell, r = cell * 0.3;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((d * Math.PI) / 2);
      ctx.fillStyle = css("--mark"); ctx.strokeStyle = css("--ground"); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, r * 0.7); ctx.lineTo(-r * 0.8, r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      return off;
    }
    function frame() {
      if (id !== rjob) return;
      for (let k = 0; k < per && t < steps; k++) {
        const i = y * N + x, c = g[i];
        d = (d + turn[c]) & 3; g[i] = (c + 1) & 3;
        x = (x + DX[d] + N) % N; y = (y + DY[d] + N) % N; t++;
      }
      const off = paintSmall();
      caption3.innerHTML = "Fig. 3. The middle " + N + " by " + N + " squares of the pile, closed on themselves, and the ant of <b>" +
        S.word + "</b> walking only forward: step <b>" + num(t) + "</b> of " + num(steps) + ", " + num(off) + " squares differ. " +
        (t < steps ? "" : "At step " + num(steps) + " every square, the ant&rsquo;s place and its heading are as they began, for the first time; nothing walked it back.");
      if (t < steps) requestAnimationFrame(frame);
    }
    frame();
  }

  function start() { setup(); auto = true; run(1); findRounds(); }

  const q = new URL(location.href).searchParams;
  dayIn.max = "2099-12-31";
  dayIn.value = q.get("d") || today();
  wordIn.value = q.get("w") || "sand";
  form.addEventListener("submit", (e) => { e.preventDefault(); start(); });
  dayIn.addEventListener("change", start);
  back.addEventListener("click", () => run(S.dirn > 0 ? -1 : 1));
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", start);
  start();
})();
