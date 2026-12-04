// Wrapped for Claude — page logic: load data, play stories, export video / share card.
(async function () {
  const R = window.WrappedRender, Core = window.WrappedCore, $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  await Promise.all(R.fonts.map(f => document.fonts.load(f))).catch(() => {});
  if (/Instagram|FBAN|FBAV|Threads/i.test(navigator.userAgent)) { $("iab").hidden = false; $("copyLink").onclick = async () => { try { await navigator.clipboard.writeText(location.href); $("copyLink").textContent = "Copied"; } catch { prompt("Copy this link:", location.href); } }; }
  const status = s => { $("status").textContent = s || ""; };

  // ---- render hook for the reel pipeline ----
  if (params.has("render")) {
    const tl = R.build(window.DEMO), cv = $("cv"), c2 = cv.getContext("2d");
    document.body.innerHTML = ""; document.body.style.background = "#000"; document.body.appendChild(cv); cv.style.width = "1080px"; cv.style.height = "1920px";
    window.__total = tl.total; window.__ends = tl.list.map(s => s.start + s.dur); window.__frame = (T, f) => { R.drawAt(c2, T, tl, f); return cv.toDataURL("image/jpeg", .93); };
    window.__ready = true; return;
  }

  // ---- landing preview (demo data loops) ----
  const pv = $("preview"), pc = pv.getContext("2d"), demoTL = R.build(window.DEMO); let pT = 0, last = performance.now(), pf = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  (function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!reduce) pT = (pT + dt) % demoTL.total; else pT = 1.8; R.drawAt(pc, pT, demoTL, pf++); if (!$("player").classList.contains("on")) requestAnimationFrame(loop); else requestAnimationFrame(function wait(n) { last = n; $("player").classList.contains("on") ? requestAnimationFrame(wait) : loop(n); }); })(last);

  // ---- data loading ----
  async function fromChatFile(file) {
    const acc = Core.newAcc();
    if (/\.zip$/i.test(file.name)) {
      const buf = new Uint8Array(await file.arrayBuffer()); const files = fflate.unzipSync(buf, { filter: f => /conversations\.json$/i.test(f.name) });
      const k = Object.keys(files)[0]; if (!k) throw new Error("No conversations.json inside that zip.");
      Core.ingestChatExport(acc, JSON.parse(fflate.strFromU8(files[k])));
    } else Core.ingestChatExport(acc, JSON.parse(await file.text()));
    return Core.compute(acc, { year: 2026, source: "chat" });
  }
  async function fromCodeFiles(files) {
    const acc = Core.newAcc(); const list = [...files].filter(f => /\.jsonl$/i.test(f.name)); let i = 0;
    if (!list.length) throw new Error("No .jsonl session files found. Pick the ~/.claude/projects folder.");
    for (const f of list) { Core.ingestCodeJsonl(acc, await f.text()); if (++i % 10 === 0) status(`Reading sessions… ${i}/${list.length}`); }
    return Core.compute(acc, { year: 2026, source: "code" });
  }
  async function walkEntry(entry, out) {
    if (entry.isFile) { out.push(await new Promise(r => entry.file(r))); return; }
    const rd = entry.createReader(); let batch; do { batch = await new Promise(r => rd.readEntries(r)); for (const e of batch) await walkEntry(e, out); } while (batch.length);
  }
  async function run(p) {
    try { status("Counting…"); const S = await p; if (!S) throw new Error("No 2026 activity found in that file."); status(""); open(S); }
    catch (e) { console.error(e); status("Hmm, that didn’t work: " + e.message); }
  }
  $("zipIn").onchange = e => e.target.files[0] && run(fromChatFile(e.target.files[0]));
  $("dirIn").onchange = e => e.target.files.length && run(fromCodeFiles(e.target.files));
  document.querySelectorAll(".drop").forEach(d => {
    d.ondragover = e => { e.preventDefault(); d.classList.add("over"); }; d.ondragleave = () => d.classList.remove("over");
    d.ondrop = async e => { e.preventDefault(); d.classList.remove("over");
      if (d.dataset.kind === "chat") { const f = e.dataTransfer.files[0]; if (f) run(fromChatFile(f)); return; }
      const items = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean); const out = [];
      run((async () => { for (const it of items) await walkEntry(it, out); return fromCodeFiles(out); })()); };
  });
  $("copyPath").onclick = async () => { try { await navigator.clipboard.writeText("~/.claude/projects"); $("copyPath").textContent = "Copied"; setTimeout(() => ($("copyPath").textContent = "Copy"), 1500); } catch {} };
  $("demoBtn").onclick = () => open(window.DEMO);

  // ---- player ----
  const cv = $("cv"), c2 = cv.getContext("2d"); let TL, T = 0, playing = false, raf, lastT, frame = 0, held = false;
  function open(S) { TL = R.build(S); TL.interactive = true; TL.guess = null; T = 0; $("player").classList.add("on"); playing = true; lastT = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  function tick(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; const cur = TL.list.find(s => T < s.start + s.dur); if (playing && !held && !(cur && cur.quiz && TL.guess == null && T - cur.start >= cur.quiz.hold)) T = Math.min(TL.total - .001, T + dt); R.drawAt(c2, T, TL, frame++); if ($("player").classList.contains("on")) raf = requestAnimationFrame(tick); }
  const jump = d => { const L = TL.list; let i = L.findIndex(s => T < s.start + s.dur); i = Math.max(0, Math.min(L.length - 1, i + d)); T = L[i].start + (d < 0 ? 0 : .5); };
  const quizTap = e => { const cur = TL.list.find(s => T < s.start + s.dur); if (!cur || !cur.quiz || TL.guess != null) return false;
    const r = $("cv").getBoundingClientRect(), k = cur.quiz.hit((e.clientX - r.left) / r.width * R.W, (e.clientY - r.top) / r.height * R.H);
    if (k < 0) return false; TL.guess = k; TL.guessT = Math.max(T - cur.start, cur.quiz.hold); T = cur.start + TL.guessT; return true; };
  $("nextT").onclick = e => { if (!quizTap(e)) jump(1); }; $("prevT").onclick = e => { if (!quizTap(e)) jump(-1); };
  ["pointerdown"].forEach(ev => $("stage").addEventListener(ev, () => { held = true; setTimeout(() => (held = false), 600); }));
  $("replay").onclick = () => { T = 0; TL.guess = null; };
  $("closeP").onclick = () => { $("player").classList.remove("on"); cancelAnimationFrame(raf); };
  addEventListener("keydown", e => { if (!$("player").classList.contains("on")) return; if (e.key === "ArrowRight") jump(1); if (e.key === "ArrowLeft") jump(-1); if (e.key === "Escape") $("closeP").click(); if (e.key === " ") { playing = !playing; e.preventDefault(); } });

  $("dlCard").onclick = () => { const L = TL.list, s = L.find(x => x.summary); const oc = document.createElement("canvas"); oc.width = R.W; oc.height = R.H; R.drawAt(oc.getContext("2d"), s.start + s.dur - .01, TL, 0);
    oc.toBlob(b => save(b, "wrapped-for-claude-2026.png"), "image/png"); };
  async function save(blob, name) {
    try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: "My Wrapped for Claude" }); return; } } catch (e) { if (e && e.name === "AbortError") return; } const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

  $("dlVid").onclick = async () => {
    const types = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"]; const mime = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!mime) { $("rec").textContent = "Your browser can’t record video. Try Chrome or Safari on a computer."; return; }
    const oc = document.createElement("canvas"); oc.width = R.W; oc.height = R.H; const ox = oc.getContext("2d"); const stream = oc.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10e6 }); const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const done = new Promise(r => (rec.onstop = r)); const wasLive = TL.interactive; TL.interactive = false; $("dlVid").disabled = true; rec.start(250);
    const t0 = performance.now(); let f = 0;
    await new Promise(res => { (function step() { const t = (performance.now() - t0) / 1000; if (t >= TL.total) return res(); R.drawAt(ox, t, TL, f++); $("rec").textContent = `Recording ${Math.floor(t)}s / ${Math.round(TL.total)}s — keep this tab open`; requestAnimationFrame(step); })(); });
    rec.stop(); await done; TL.interactive = wasLive; const ext = mime.includes("mp4") ? "mp4" : "webm"; save(new Blob(chunks, { type: mime.split(";")[0] }), `wrapped-for-claude-2026.${ext}`);
    $("rec").textContent = ext === "mp4" ? "Done. Tap Save Video to keep it, or share straight to your Story." : "Saved as .webm. Instagram prefers .mp4, so convert it or use Safari."; $("dlVid").disabled = false;
  };
  if (params.has("demo")) open(window.DEMO);
})();
