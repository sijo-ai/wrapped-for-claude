// Wrapped for Claude — renderer v6. A small printed almanac of your year: one typeface, flat inks, your own words.
(function (G) {
  const W = 1080, H = 1920, M = 96;
  const C = { pampas: "#F0EEE6", ink: "#1F1E1D", clay: "#D97757", rust: "#B4553A", sky: "#8DB0D4", olive: "#9AAE7E", butter: "#EBCB8B", mute: "rgba(31,30,29,.62)", muteL: "rgba(240,238,230,.62)" };
  const FAM = '"kepler-std-display", "Newsreader", Georgia, serif', HAND = '"playpen-sans", "Comic Neue", sans-serif';
  const hand = (size, w = 400) => `${w} ${size}px ${HAND}`;
  const font = (size, weight = 400) => `${weight} ${size}px ${FAM}`; // upright only, never slanted
  const fmt = n => Math.round(n).toLocaleString("en-US");
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const eo = t => 1 - Math.pow(1 - clamp(t), 3);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const parseD = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const shortD = k => { const d = parseD(k); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
  const hourLabel = h => (h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`);
  const clock = (h, m) => `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;

  let ctx;
  function text(s, x, y, f, color, o = {}) {
    ctx.save(); ctx.globalAlpha *= o.a ?? 1; ctx.font = f; ctx.fillStyle = color; ctx.textBaseline = "alphabetic"; ctx.textAlign = o.align || "left";
    if (o.ls) ctx.letterSpacing = o.ls + "px";
    const rise = o.a !== undefined ? (1 - eo(clamp(o.a))) * 34 : 0;
    String(s).split("\n").forEach((ln, i) => ctx.fillText(ln, x, y + rise + i * (o.lh || 0)));
    ctx.restore();
  }
  const measure = (s, f) => { ctx.font = f; return Math.max(...String(s).split("\n").map(l => ctx.measureText(l).width)); };
  let fit = (s, size, weight, italic, maxW) => { const w = measure(s, font(size, weight, italic)); return w > maxW ? Math.floor(size * maxW / w) : size; };
  function wrapLines(s, f, maxW) { ctx.font = f; const out = []; let cur = ""; for (const w of s.split(" ")) { const tst = cur ? cur + " " + w : w; if (ctx.measureText(tst).width > maxW && cur) { out.push(cur); cur = w; } else cur = tst; } out.push(cur); return out; }
  const show = (t, d, dur = .35) => clamp((t - d) / dur);
  function label(s, x, y, color, t, d, o = {}) { // a note in the margin, written on
    const f = hand(o.size || 44), w = measure(s, f), p = clamp((t - d) / (.25 + s.length * .022)); if (p <= 0) return;
    ctx.save(); ctx.translate(x, y);  ctx.beginPath(); ctx.rect(-10, -80, (w + 20) * p, 120); ctx.clip();
    ctx.globalAlpha = o.a ?? 1; ctx.font = f; ctx.fillStyle = o.color || C.rust; if (color === C.pampas) ctx.fillStyle = o.color || C.clay; ctx.fillText(s, 0, 0); ctx.restore(); }
  // pen marks: slightly uneven, drawn on like a real stroke
  function pen(pts, p, color, w = 6) { if (p <= 0 || pts.length < 2) return; let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
    let left = L * clamp(p); ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(...pts[0]);
    for (let i = 1; i < pts.length && left > 0; i++) { const f = Math.min(1, left / seg[i - 1]); ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f); left -= seg[i - 1]; }
    ctx.stroke(); ctx.restore(); }
  const wob = (i, k = 1) => Math.sin(i * 1.7 + k) * .5 + Math.sin(i * .63 + k * 2) * .5;
  function circleMark(cx, cy, rx, ry, p, color, k = 1) { const pts = []; for (let i = 0; i <= 64; i++) { const a = -2.2 + i / 64 * Math.PI * 2.18, r = 1 + .045 * wob(i * .3, k); pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r + i * .25]); } pen(pts, p, color, 6); }
  function underMark(x, y, w, p, color, k = 1) { const pts = []; for (let i = 0; i <= 24; i++) pts.push([x + w * i / 24, y + Math.sin(i / 24 * Math.PI) * -6 + wob(i, k) * 3 + i * .4]); pen(pts, p, color, 6); }
  function arrowMark(x1, y1, x2, y2, p, color, bend = .25) { const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend, pts = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([(1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2]); } pen(pts, clamp(p * 1.25), color, 5);
    const q = clamp((p - .75) / .25); if (q > 0) { const a = Math.atan2(y2 - my, x2 - mx); [-.5, .5].forEach(o => pen([[x2, y2], [x2 - 34 * Math.cos(a + o), y2 - 34 * Math.sin(a + o)]], q, color, 5)); } }
  function rule(x, y, w, color, p = 1, h = 2) { ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(p), h); }
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function quote(q, x, y, maxW, size, color, sub, t, d, dark) { // your message, as it looked in Claude
    if (!q) return y; const f = font(size, 400), pad = 44, lines = wrapLines(q.text, f, maxW - 2 * pad - 60), lh = size * 1.22;
    const bw = Math.min(maxW, Math.max(...lines.map(l => measure(l, f))) + 2 * pad), bh = lines.length * lh + 2 * pad - (lh - size) , bx = x + maxW - bw;
    const p = eo((t - d) / .45); if (p <= 0) return y + bh;
    ctx.save(); ctx.globalAlpha = p; ctx.translate(bx + bw, y); ctx.scale(.92 + .08 * p, .92 + .08 * p); ctx.translate(-(bx + bw), -y);
    ctx.fillStyle = dark ? "#34322F" : "rgba(31,30,29,.09)"; rrect(bx, y, bw, bh, 34); ctx.fill();
    lines.forEach((ln, i) => text(ln, bx + pad, y + pad + size * .8 + i * lh, f, color));
    ctx.restore();
    text(`${shortD(q.date)}, ${clock(q.hour, q.min)}`, bx + bw, y + bh + 52, font(30, 500), sub, { a: show(t, d + .4), align: "right" });
    return y + bh + 52;
  }
  // the Claude spark: tapered rays from a centre, grown in one by one
  const RAYS = [1, .78, .95, .7, 1, .84, .74, .98, .8, .9, .72, .96];
  function spark(x, y, r, color, p = 1, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color;
    RAYS.forEach((k, i) => { const g = eo(clamp(p * 1.6 - i * .05)); if (g <= 0) return; const a = i / RAYS.length * Math.PI * 2, L = r * k * g, w = r * .11;
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-w * .5, 0); ctx.lineTo(-w * .32, -L); ctx.arc(0, -L, w * .32, Math.PI, 0); ctx.lineTo(w * .5, 0); ctx.closePath(); ctx.fill(); ctx.restore(); });
    ctx.beginPath(); ctx.arc(0, 0, r * .16 * eo(clamp(p * 2)), 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function icon(name, x, y, s, color, a = 1) { // small line icons for tools
    ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = s * .08; ctx.lineCap = ctx.lineJoin = "round"; ctx.translate(x, y); const u = s / 10;
    const box = () => { rrect(0, u, 10 * u, 8 * u, u * 1.4); ctx.stroke(); };
    if (/Terminal/.test(name)) { box(); ctx.beginPath(); ctx.moveTo(2 * u, 4 * u); ctx.lineTo(4 * u, 5.5 * u); ctx.lineTo(2 * u, 7 * u); ctx.moveTo(5 * u, 7 * u); ctx.lineTo(8 * u, 7 * u); ctx.stroke(); }
    else if (/Reading|files/.test(name)) { ctx.beginPath(); ctx.moveTo(2 * u, 0); ctx.lineTo(6.5 * u, 0); ctx.lineTo(9 * u, 2.5 * u); ctx.lineTo(9 * u, 10 * u); ctx.lineTo(2 * u, 10 * u); ctx.closePath(); ctx.stroke(); ctx.beginPath(); for (const yy of [4.5, 6.3, 8]) { ctx.moveTo(3.8 * u, yy * u); ctx.lineTo(7.2 * u, yy * u); } ctx.stroke(); }
    else if (/Browser|Web/.test(name)) { ctx.beginPath(); ctx.arc(5 * u, 5 * u, 4.6 * u, 0, 7); ctx.moveTo(.4 * u, 5 * u); ctx.lineTo(9.6 * u, 5 * u); ctx.stroke(); ctx.beginPath(); ctx.ellipse(5 * u, 5 * u, 2 * u, 4.6 * u, 0, 0, 7); ctx.stroke(); }
    else if (/Figma/.test(name)) { [[3.5, 1.7], [6.5, 1.7], [3.5, 5], [3.5, 8.3]].forEach(([cx, cy]) => { ctx.beginPath(); ctx.arc(cx * u, cy * u, 1.65 * u, 0, 7); ctx.stroke(); }); ctx.beginPath(); ctx.arc(6.5 * u, 5 * u, 1.65 * u, 0, 7); ctx.fill(); }
    else if (/Screenshot/.test(name)) { box(); ctx.beginPath(); ctx.arc(5 * u, 5 * u, 2 * u, 0, 7); ctx.stroke(); ctx.fillRect(1.6 * u, -.2 * u, 2.4 * u, 1.4 * u); }
    else if (/Writing|code/.test(name)) { ctx.beginPath(); ctx.moveTo(3 * u, 2 * u); ctx.lineTo(0, 5 * u); ctx.lineTo(3 * u, 8 * u); ctx.moveTo(7 * u, 2 * u); ctx.lineTo(10 * u, 5 * u); ctx.lineTo(7 * u, 8 * u); ctx.stroke(); }
    else if (/Search/.test(name)) { ctx.beginPath(); ctx.arc(4.2 * u, 4.2 * u, 3.4 * u, 0, 7); ctx.moveTo(6.8 * u, 6.8 * u); ctx.lineTo(9.6 * u, 9.6 * u); ctx.stroke(); }
    else spark(5 * u, 5 * u, 5 * u, color);
    ctx.restore();
  }
  function bgc(c) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
  function chrome(i, n, prog, fg) {
    const seg = (W - 64 - (n - 1) * 6) / n;
    ctx.fillStyle = fg;
    for (let k = 0; k < n; k++) { const x = 32 + k * (seg + 6); ctx.globalAlpha = .25; ctx.fillRect(x, 40, seg, 4); ctx.globalAlpha = 1; if (k < i) ctx.fillRect(x, 40, seg, 4); if (k === i) ctx.fillRect(x, 40, seg * clamp(prog), 4); }
    const px = ctx.getImageData(300, 300, 1, 1).data, onClay = px[0] > 150 && px[1] < 140 && px[2] < 110; spark(48, 94, 17, onClay ? C.ink : C.clay); text("Wrapped for Claude", 76, 104, font(30, 600), fg); text("2026", W - 32, 104, font(30, 400), fg, { align: "right", a: .6 });
  }

  // One layout for every page, taken from the closing page:
  // spark at the top, then four sizes only: note → hero → meaning → detail.
  const T1 = 44, T3 = 60, T4 = 42, KY = 520, HY = 800, MY = 900, ZONE = 1000, RY = 1600, DY = 1690;
  // Claude's warm palette, one accent per page
  const ACC = ["#D97757", "#8DB0D4", "#9AAE7E", "#EBCB8B", "#E6A6A1", "#B8A9D9"]; let A = C.clay;
  function page(t, o) {
    A = o.acc || C.clay; bgc(o.bg || C.ink); const fg = o.fg || C.pampas;
    spark(W / 2, 300, 62, A, (t - .05) / .9, t * .12);
    if (o.kicker) label(o.kicker, M, KY, C.pampas, t, .25, { size: T1, color: A });
    if (o.hero != null) { const hs = o.heroSize || fit(String(o.heroFinal ?? o.hero), 280, 600, W - 2 * M), pop = 1 + .06 * Math.sin(Math.PI * clamp((t - .4) / .5)) * (1 - clamp((t - .4) / .5) * .4);
      ctx.save(); ctx.translate(M, HY); ctx.scale(pop, pop); ctx.translate(-M, -HY); text(o.hero, M - hs * .04, HY, font(hs, 600), fg, { a: show(t, .4), ls: -hs * .02 }); ctx.restore(); }
    if (o.meaning) { const mf = font(fit(o.meaning, T3, 500, W - 2 * M - 40), 500), mw = measure(o.meaning, mf), hp = eo((t - .75) / .45);
      if (hp > 0) { ctx.fillStyle = A; rrect(M - 18, MY - 62, (mw + 36) * hp, 84, 10); ctx.fill(); }
      text(o.meaning, M, MY, mf, C.ink, { a: show(t, 1, .25) }); }
    if (o.detail) { ctx.fillStyle = A; ctx.fillRect(M, RY, 120 * eo((t - 1.3) / .5), 6);
      [].concat(o.detail).forEach((d, i) => text(d, M, DY + i * 64, font(fit(d, T4 + 4, 500, W - 2 * M), 500), C.pampas, { a: show(t, 1.6 + i * .2) * .9 })); }
  }

  const countTo = (v, t, d = .4, dur = 1.4) => fmt(v * eo((t - d) / dur));
  // `fit` without the italic flag
  const fitU = fit; fit = (s, size, weight, maxW) => fitU(s, size, weight, false, maxW);

  function scenes(S) {
    const L = [], Q = S.quotes || {}, P = S.projects, word = S.vibe?.name || S.words[0]?.name;
    // cover
    L.push({ dur: 3.6, fg: C.pampas, draw(t) {
      bgc(C.ink); spark(W / 2, 640, 190, C.clay, (t - .1) / 1.3, t * .12);
      text(`Your ${S.year}`, M, 1180, font(150, 600), C.pampas, { a: show(t, .7) });
      text("with Claude.", M, 1330, font(150, 600), C.clay, { a: show(t, 1) });
      rule(M, RY, W - 2 * M, "rgba(240,238,230,.22)", eo((t - 1.5) / .6));
      text(`${fmt(S.prompts)} messages over ${S.daysActive} days`, M, DY, font(T4, 400), C.pampas, { a: show(t, 1.8) * .85 });
    } });
    // quiz
    { const real = S.prompts, opts = [Math.round(real * .38 / 10) * 10, real, Math.round(real * 2.6 / 100) * 100].sort((a, b) => a - b);
      const box = k => ({ x: M, y: 1010 + k * 170, w: W - 2 * M, h: 130 });
      L.push({ dur: 5, fg: C.pampas, quiz: { hold: 2.2, opts, hit(x, y) { return opts.findIndex((_, k) => { const b = box(k); return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }); } }, draw(t, tl) {
        page(t, { kicker: "quick guess", acc: ACC[3] });
        wrapLines("How many messages did you send Claude this year?", font(84, 600), W - 2 * M).forEach((l, i) => text(l, M, 680 + i * 96, font(84, 600), C.pampas, { a: show(t, .4 + i * .1) }));
        const live = tl && tl.interactive, guess = tl ? tl.guess : null, at = live ? (guess == null ? 1e9 : tl.guessT) : 2.6, rv = eo((t - at) / .4);
        opts.forEach((v, k) => { const b = box(k), a = show(t, 1 + k * .15), right = v === real;
          ctx.save(); ctx.globalAlpha = a; rrect(b.x, b.y, b.w, b.h, 65);
          if (right && rv > 0) { ctx.globalAlpha = a * rv; ctx.fillStyle = A; ctx.fill(); ctx.globalAlpha = a; }
          ctx.strokeStyle = right && rv > 0 ? A : "rgba(240,238,230,.55)"; ctx.lineWidth = guess === k ? 6 : 3; ctx.stroke(); ctx.restore();
          text(fmt(v), W / 2, b.y + 86, font(56, 600), right && rv > .5 ? C.ink : C.pampas, { a: a * (right ? 1 : 1 - rv * .55), align: "center" });
          if (!right && rv > 0) { const w = measure(fmt(v), font(56, 600)) + 36; ctx.fillStyle = "rgba(240,238,230,.6)"; ctx.fillRect(W / 2 - w / 2, b.y + 66, w * rv, 4); } });
        if (live && guess == null) text("Tap your guess", M, DY, font(T4, 400), C.pampas, { a: show(t, 1.8) * (.55 + .45 * Math.sin(t * 4)) });
        if (rv > 0) text(guess == null ? `It was ${fmt(real)}.` : opts[guess] === real ? "Spot on. You know yourself." : `Not quite. It was ${fmt(real)}.`, M, DY, font(T4, 500), C.pampas, { a: show(t, at + .4) });
      } }); }
    // messages
    L.push({ dur: 3.8, fg: C.pampas, draw(t) {
      page(t, { acc: ACC[0], kicker: "you sent", hero: countTo(S.prompts, t), heroFinal: fmt(S.prompts), meaning: "messages to Claude this year", detail: [`About ${S.perDay} on an ordinary day.`, `${fmt(S.busiest.count)} on your busiest.`] });
      const n = Math.min(60, Math.round(S.prompts / 40)), per = 15, g = 10, sz = (W - 2 * M - (per - 1) * g) / per; // one dot = 40 messages
      for (let i = 0; i < n; i++) { const a = show(t, 1 + i * .02, .2); if (!a) continue; ctx.globalAlpha = a; ctx.fillStyle = "rgba(240,238,230,.8)"; ctx.beginPath(); ctx.arc(M + sz / 2 + (i % per) * (sz + g), ZONE + 130 + Math.floor(i / per) * (sz + g), sz / 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      text("each dot is 40 messages", M, ZONE + 130 + Math.ceil(n / per) * (sz + g) + 30, hand(32), C.pampas, { a: show(t, 2) * .6 });
    } });
    // days
    L.push({ dur: 4.4, fg: C.pampas, draw(t) {
      page(t, { acc: ACC[2], kicker: `${shortD(S.first)} → ${shortD(S.last)}`, hero: String(Math.round(S.daysActive * eo((t - .4) / 1.2))), heroFinal: String(S.daysActive), meaning: `days with Claude, out of ${S.span}`, detail: `Longest run: ${S.streak.len} days in a row.` });
      const f0 = parseD(S.first), f1 = parseD(S.last), start = new Date(f0); start.setDate(start.getDate() - ((f0.getDay() + 6) % 7));
      const total = Math.round((f1 - start) / 864e5) + 1, rows = Math.ceil(total / 7), act = new Set(S.activeDays), cw = (W - 2 * M) / 7, ch = Math.min(52, 500 / rows), sq = ch - 10;
      for (let i = 0; i < total; i++) { const d = new Date(start); d.setDate(start.getDate() + i); if (d < f0) continue;
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, a = show(t, 1 + i * .01, .2); if (!a) continue;
        ctx.globalAlpha = a; ctx.fillStyle = act.has(k) ? (k >= S.streak.start && k <= S.streak.end ? A : C.pampas) : "rgba(240,238,230,.14)"; rrect(M + (i % 7) * cw, ZONE + 60 + Math.floor(i / 7) * ch, cw - 12, sq, 6); ctx.fill(); ctx.globalAlpha = 1; }
    } });
    // busiest day
    L.push({ dur: 4.6, fg: C.pampas, draw(t) {
      const d = parseD(S.busiest.date);
      page(t, { acc: ACC[1], kicker: "your busiest day", hero: countTo(S.busiest.count, t), heroFinal: fmt(S.busiest.count), meaning: `messages on ${DOW[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`, detail: `That’s ${(S.busiest.count / S.perDay).toFixed(1)}× an ordinary day.` });
      if (Q.busiest) { text("what you were saying that day", M, ZONE + 140, hand(34), C.pampas, { a: show(t, 1.4) * .6 }); quote(Q.busiest, M, ZONE + 200, W - 2 * M, 52, C.pampas, C.muteL, t, 1.6, true); }
    } });
    // months
    L.push({ dur: 4.2, fg: C.pampas, draw(t) {
      const pm = S.peakMonth, full = MONTHS[MONTHS.findIndex(m => m.startsWith(pm.label))];
      page(t, { acc: ACC[3], kicker: "your biggest month", hero: full, meaning: `${pm.share}% of your whole year`, detail: `${fmt(pm.count)} messages in a single month.` });
      const Ms = S.months.slice(-6), mx = Math.max(...Ms.map(m => m.count)), base = 1440, gap = 28, bw = (W - 2 * M - (Ms.length - 1) * gap) / Ms.length;
      Ms.forEach((m, i) => { const p = eo((t - 1 - i * .1) / .9), h = Math.max(4, 360 * m.count / mx * p), x = M + i * (bw + gap), hot = m.label === pm.label;
        ctx.fillStyle = hot ? A : "rgba(240,238,230,.35)"; rrect(x, base - h, bw, h, 8); ctx.fill();
        text(fmt(m.count * p), x, base - h - 18, font(36, hot ? 600 : 400), C.pampas, { a: show(t, 1.2 + i * .1) * (hot ? 1 : .7) });
        text(m.label, x, base + 50, font(34, 500), C.pampas, { a: show(t, 1) * .7 }); });
    } });
    // hour
    L.push({ dur: 4.8, fg: C.pampas, draw(t) {
      page(t, { acc: ACC[0], kicker: "your hour", hero: hourLabel(S.peakHour), meaning: S.peakHour < 5 ? "is when you did your best thinking" : "was your busiest hour", detail: `${fmt(S.night)} messages between midnight and 5 AM.` });
      const mx = Math.max(...S.hours), base = 1200, bw = (W - 2 * M) / 24;
      S.hours.forEach((v, h) => { const p = eo((t - 1 - h * .02) / .6), hh = Math.max(3, 150 * v / mx * p); ctx.fillStyle = h <= 4 ? A : "rgba(240,238,230,.35)"; ctx.fillRect(M + h * bw + 2, base - hh, bw - 4, hh); });
      [["midnight", 0], ["6 AM", 6], ["noon", 12], ["6 PM", 18]].forEach(([l, h]) => text(l, M + h * bw, base + 40, font(26, 500), C.pampas, { a: show(t, 1) * .55 }));
      if (Q.late) quote(Q.late, M, 1320, W - 2 * M, 46, C.pampas, C.muteL, t, 2, true);
    } });
    // word
    if (S.vibe && S.vibe.count > 2) L.push({ dur: 4.6, fg: C.pampas, draw(t) {
      const others = S.words.filter(w => w.name !== word).slice(0, 3).map(w => `${w.name} ${w.count}`).join(" · ");
      page(t, { acc: ACC[4], kicker: "you kept saying", hero: `“${word}”`, meaning: `${countTo(S.vibe.count, t, .8, 1)} times this year`, detail: `Also on repeat: ${others}` });
      if (Q.vibe) quote(Q.vibe, M, ZONE + 160, W - 2 * M, 52, C.pampas, C.muteL, t, 1.4, true);
    } });
    // projects
    L.push({ dur: 4.4, fg: C.pampas, draw(t) {
      page(t, { acc: ACC[5], kicker: S.source === "chat" ? "the chat you kept coming back to" : "where most of your work went", hero: P[0]?.name, heroSize: fit(P[0]?.name || "", 160, 600, W - 2 * M), meaning: P[0] ? `${fmt(P[0].count)} messages, ${Math.round(100 * P[0].count / S.prompts)}% of everything` : "", detail: `${P.length} places you kept coming back to.` });
      const mx = P[0]?.count || 1;
      P.slice(1, 5).forEach((p, k) => { const y = ZONE + 120 + k * 120, a = show(t, 1.1 + k * .15);
        text(p.name, M, y, font(fit(p.name, 50, 500, 640), 500), C.pampas, { a }); text(fmt(p.count), W - M, y, font(40, 400), C.pampas, { a: a * .7, align: "right" });
        ctx.fillStyle = "rgba(240,238,230,.18)"; ctx.fillRect(M, y + 24, W - 2 * M, 6); ctx.fillStyle = A; ctx.fillRect(M, y + 24, (W - 2 * M) * p.count / mx * eo((t - 1.1 - k * .15) / .8), 6); });
    } });
    // tools
    if (S.tools && S.tools.length >= 3) L.push({ dur: 4.2, fg: C.pampas, draw(t) {
      page(t, { acc: ACC[1], kicker: "meanwhile, Claude did", hero: countTo(S.toolTotal, t), heroFinal: fmt(S.toolTotal), meaning: `things for you, about ${Math.round(S.toolTotal / S.prompts)} per message`, detail: `${S.tools[0].name} alone: ${fmt(S.tools[0].count)} times.` });
      const mx = S.tools[0].count;
      S.tools.slice(0, 4).forEach((tl, k) => { const y = ZONE + 120 + k * 120, a = show(t, 1.1 + k * .15);
        icon(tl.name, M, y - 40, 46, C.pampas, a); text(tl.name, M + 72, y, font(50, 500), C.pampas, { a }); text(fmt(tl.count), W - M, y, font(40, 400), C.pampas, { a: a * .7, align: "right" });
        ctx.fillStyle = "rgba(240,238,230,.18)"; ctx.fillRect(M, y + 24, W - 2 * M, 6); ctx.fillStyle = A; ctx.fillRect(M, y + 24, (W - 2 * M) * tl.count / mx * eo((t - 1.1 - k * .15) / .8), 6); });
    } });
    // Claude's verdict: a 24-hour clock of your year
    L.push({ dur: 6.2, fg: C.pampas, draw(t) {
      page(t, { kicker: "so I asked Claude who I was", acc: ACC[0] });
      const cx = W / 2, cy = 990, r0 = 140, r1 = 300, mx = Math.max(...S.hours), night = S.peakHour < 5;
      // faint face
      ctx.save(); ctx.globalAlpha = show(t, .3, .5); ctx.strokeStyle = "rgba(240,238,230,.14)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r1 + 24, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r0 - 14, 0, 7); ctx.stroke(); ctx.restore();
      // one bar per hour, growing outward
      S.hours.forEach((v, h) => { const p = eo((t - .5 - h * .03) / .7); if (p <= 0) return; const a = h / 24 * Math.PI * 2 - Math.PI / 2, len = 14 + (r1 - r0 - 14) * v / mx * p, hot = h <= 4;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.fillStyle = hot ? C.clay : "rgba(240,238,230,.38)"; rrect(r0, -11, len, 22, 11); ctx.fill(); ctx.restore(); });
      [["12 AM", 0], ["6 AM", 6], ["noon", 12], ["6 PM", 18]].forEach(([l, h]) => { const a = h / 24 * Math.PI * 2 - Math.PI / 2, rr = r1 + 62; text(l, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + 12, font(30, 500), C.pampas, { a: show(t, 1) * .6, align: "center" }); });
      // moon (or sun) at the centre
      const mp = eo((t - .4) / .6); if (mp > 0) { ctx.save(); ctx.translate(cx, cy); ctx.scale(mp, mp);
        if (night) { ctx.fillStyle = C.butter; ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(30, -22, 62, 0, 7); ctx.fill(); }
        else { ctx.fillStyle = C.butter; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill(); }
        ctx.restore(); }
      // hand sweeps to your hour
      const hp = eo((t - 1.4) / 1), ha = (-Math.PI / 2) + (S.peakHour / 24 * Math.PI * 2 + Math.PI * 2) * hp; if (hp > 0) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(ha); ctx.strokeStyle = C.pampas; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(r0 - 30, 0); ctx.lineTo(r1 + 14, 0); ctx.stroke(); ctx.fillStyle = C.clay; ctx.beginPath(); ctx.arc(r1 + 14, 0, 14, 0, 7); ctx.fill(); ctx.restore(); }
      // verdict
      const name = S.personality.title.join(" ") + ".";
      text("You’re", M, 1455, font(52, 400), C.pampas, { a: show(t, 2.3) * .85 });
      text(name, M, 1570, font(fit(name, 120, 600, W - 2 * M), 600), C.clay, { a: show(t, 2.5) });
      // three proof tiles
      const nightPct = Math.round(100 * S.night / S.prompts), top = S.projects[0], cw = (W - 2 * M - 40) / 3;
      [[`${nightPct}%`, "after midnight"], [`${S.vibe?.count || S.words[0]?.count}×`, `said “${word}”`], [top ? `${Math.round(100 * top.count / S.prompts)}%` : `${S.streak.len}`, top ? `on ${top.name}` : "day streak"]].forEach(([v, l], i) => {
        const x = M + i * (cw + 20), y = 1630, d = 2.9 + i * .15, a = show(t, d); if (!a) return;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - eo((t - d) / .35)) * 30); ctx.fillStyle = "#2E2C29"; rrect(x, y, cw, 190, 26); ctx.fill();
        text(v, x + 30, y + 92, font(fit(v, 72, 600, cw - 60), 600), [C.clay, C.butter, C.sky][i], {}); text(l, x + 30, y + 148, hand(fit(l, 30, 400, cw - 60) > 30 ? 30 : 26), C.pampas, { a: .75 }); ctx.restore(); });
    } });
    // share card
    L.push({ dur: 6.4, fg: C.pampas, summary: true, draw(t) {
      bgc(C.ink);
      const cp = eo((t - .1) / .5); ctx.save(); ctx.globalAlpha = cp; ctx.translate(0, (1 - cp) * 60); ctx.fillStyle = C.pampas; rrect(64, 170, W - 128, 1640, 36); ctx.fill(); ctx.restore();
      const X = 130, R = W - 130, Wd = R - X, name = S.personality.title.join(" ");
      spark(X + 30, 290, 32, C.clay, (t - .3) / .8, t * .3);
      text(`My ${S.year} with Claude`, X + 80, 305, hand(38), C.mute, { a: show(t, .35) });
      text(name, X, 470, font(fit(name, 120, 600, Wd), 600), C.rust, { a: show(t, .5) });
      // hero number
      text(fmt(S.prompts), X, 760, font(260, 600), C.ink, { a: show(t, .8) });
      text("messages", X, 840, hand(44), C.rust, { a: show(t, 1) });
      // 24-hour strip, late night in clay
      const mx = Math.max(...S.hours), bw = Wd / 24;
      S.hours.forEach((v, h) => { const hh = 8 + 150 * (v / mx) * eo((t - 1.1 - h * .02) / .5); ctx.fillStyle = h <= 4 ? C.clay : "rgba(31,30,29,.22)"; rrect(X + h * bw + 3, 1110 - hh, bw - 6, hh, 6); ctx.fill(); });
      text("12 AM", X, 1160, font(28, 500), C.mute, { a: show(t, 1.3) });
      text("noon", X + Wd / 2, 1160, font(28, 500), C.mute, { a: show(t, 1.3), align: "center" });
      text("11 PM", R, 1160, font(28, 500), C.mute, { a: show(t, 1.3), align: "right" });
      // three small stats
      const st = [[`${S.daysActive}/${S.span}`, "days active"], [hourLabel(S.peakHour), "peak hour"], [`“${word}”`, "top word"]], cw = Wd / 3;
      rule(X, 1300, Wd, "rgba(31,30,29,.18)", eo((t - 1.5) / .5));
      st.forEach(([v, l], i) => { const x = X + i * cw, d = 1.6 + i * .12;
        text(v, x, 1440, font(fit(v, 80, 600, cw - 24), 600), C.ink, { a: show(t, d) });
        text(l, x, 1505, hand(32), C.rust, { a: show(t, d + .1) }); });
      text("Wrapped for Claude", W / 2, 1730, font(30, 600), C.mute, { a: show(t, 2.2), align: "center" });
    } });
    // close
    L.push({ dur: 3.8, fg: C.pampas, draw(t) {
      bgc(C.ink); spark(W / 2, 420, 150, C.clay, (t - .1) / 1.2, t * .15);
      text(`That was your ${S.year}.`, M, 760, font(fit(`That was your ${S.year}.`, 110, 500, W - 2 * M), 500), C.pampas, { a: show(t, .3, .5) });
      text(`See you in ${S.year + 1}.`, M, 900, font(fit(`See you in ${S.year + 1}.`, 110, 600, W - 2 * M), 600), C.clay, { a: show(t, .9, .5) });
      rule(M, 1380, W - 2 * M, "rgba(240,238,230,.25)", eo((t - 1.4) / .6));
      text("Make your own Wrapped for Claude.", M, 1480, font(52, 500), C.pampas, { a: show(t, 1.6) });
      text("Link in bio.", M, 1556, font(52, 400), C.pampas, { a: show(t, 1.9) * .75 });
    } });
    return L;
  }

  function build(S) { const L = scenes(S); let acc = 0; L.forEach(s => { s.start = acc; acc += s.dur; }); return { list: L, total: acc }; }
  function drawAt(c2d, T, tl) {
    ctx = c2d; const L = tl.list; let i = L.findIndex(s => T < s.start + s.dur); if (i < 0) i = L.length - 1;
    const s = L[i], t = T - s.start, TR = .45;
    if (i > 0 && t < TR) { const p = eo(t / TR), prev = L[i - 1];
      ctx.save(); prev.draw(prev.dur - .001, tl); ctx.restore();
      const y0 = (1 - p) * H; ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, H); ctx.clip(); ctx.translate(0, y0); s.draw(t, tl); ctx.restore();
      ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(0, y0 - 2, W, 2);
      if (y0 > 140) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 140); ctx.clip(); prev.draw(prev.dur - .001, tl); ctx.restore(); chrome(i, L.length, 0, prev.fg); return { index: i, t }; } }
    else { ctx.save(); s.draw(t, tl); ctx.restore(); }
    chrome(i, L.length, t / s.dur, s.fg);
    return { index: i, t };
  }
  G.WrappedRender = { W, H, build, drawAt, fonts: ["400 40px kepler-std-display", "500 40px kepler-std-display", "600 40px kepler-std-display", "italic 400 40px kepler-std-display", "400 40px playpen-sans", "500 40px playpen-sans", "400 40px Newsreader"] };
})(window);
