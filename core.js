// Wrapped for Claude — data core. Turns Claude.ai exports or Claude Code logs into stats.
// Runs fully in the browser (and in Node for the demo). Nothing is uploaded anywhere.
(function (G) {
  const STOP = new Set(("the a an and to of i in it is for on this that with be can you me my we so do make its at as are not but or if just from have what your all like how will want also use should then there here no yes now one more need some by please about up out into these those was get let dont them they their our any which when than too very only it's i'm i've don't can't im ive thats that's would could also been were has had did does doing done being this'll you're youre we're there's what's into onto over under again still even much many such each other another same able sure okay ok yeah yes hey hi hello thanks thank pls plz just really actually maybe some something anything everything nothing thing things way well good new now see look use using used make made give take going gonna want wanna need needs tell know think also time first last next both every while where why who whom whose which them then than this that these those here there they their theirs ours your yours mine have having has hasn't haven't wasn't weren't isn't aren't won't wouldn't shouldn't couldn't didn't doesn't".split(/\s+/)));
  const VIBE = ["better", "again", "fix", "perfect", "amazing", "please", "thanks", "sorry", "why", "wow", "cool", "nice", "love", "faster", "simple", "clean", "bigger", "smaller", "remove", "redo"];
  const TOOL_NAMES = [
    [/^Bash$/, "Terminal"], [/^Read$/, "Reading files"], [/^(Edit|MultiEdit|Write|NotebookEdit)$/, "Writing code"],
    [/^(Grep|Glob|LS)$/, "Searching"], [/^(WebSearch|WebFetch)$|web-fetch/i, "Web research"],
    [/TodoWrite|update_plan|Task(Create|Update)/, "Planning"], [/figma/i, "Figma"], [/screenshot/i, "Screenshots"],
    [/^(Task|Agent)$/, "Sub-agents"], [/browser|navigate|computer/i, "Browser"], [/Skill/, "Skills"], [/Artifact|artifacts/i, "Artifacts"],
  ];
  const toolLabel = n => { for (const [re, l] of TOOL_NAMES) if (re.test(n)) return l; return n.replace(/^mcp__[^_]+__/, "").replace(/_/g, " "); };
  const dkey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  function projectName(cwd) {
    if (!cwd) return "Unsorted";
    if (/scratch-workspaces|\/tmp\//.test(cwd)) return "Quick ideas";
    const parts = cwd.replace(/\/+$/, "").split("/");
    if (parts.length <= 3 && parts[1] === "Users") return "Home folder";
    let b = parts[parts.length - 1];
    if (/claude-worktrees|\.claude/.test(cwd)) { const i = parts.findIndex(p => p === ".claude-worktrees" || p === ".claude"); if (i > 0) b = parts[i - 1]; }
    return b.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }

  // ---- event collector ----
  function newAcc() { return { prompts: [], tools: new Map(), projects: new Map(), sessions: 0 }; }
  function addPrompt(acc, date, text, project) {
    if (!date || isNaN(date)) return;
    acc.prompts.push({ date, text: text || "", project });
    if (project) acc.projects.set(project, (acc.projects.get(project) || 0) + 1);
  }

  // Claude Code: lines of JSONL from ~/.claude/projects/*/*.jsonl
  function ingestCodeJsonl(acc, text) {
    let any = false;
    for (const line of text.split("\n")) {
      if (!line || line[0] !== "{") continue;
      let d; try { d = JSON.parse(line); } catch { continue; }
      const m = d.message || {};
      if (d.type === "user" && !d.isMeta) {
        let t = null;
        if (typeof m.content === "string") t = m.content;
        else if (Array.isArray(m.content) && m.content.every(c => c.type === "text")) t = m.content.map(c => c.text).join(" ");
        if (t && !/^\s*</.test(t) && !/^Caveat:|^\[Request interrupted/.test(t)) { addPrompt(acc, new Date(d.timestamp), t, projectName(d.cwd)); any = true; }
      } else if (d.type === "assistant" && Array.isArray(m.content)) {
        for (const c of m.content) if (c && c.type === "tool_use") { const l = toolLabel(c.name || ""); acc.tools.set(l, (acc.tools.get(l) || 0) + 1); }
      }
    }
    if (any) acc.sessions++;
  }

  // Claude.ai export: conversations.json (array of conversations)
  function ingestChatExport(acc, json) {
    const convs = Array.isArray(json) ? json : (json.conversations || []);
    for (const c of convs) {
      const name = (c.name || "Untitled chat").trim() || "Untitled chat";
      let any = false;
      for (const msg of c.chat_messages || []) {
        if (msg.sender !== "human") continue;
        const t = msg.text || (msg.content || []).map(x => x.text || "").join(" ");
        addPrompt(acc, new Date(msg.created_at || c.created_at), t, name); any = true;
        for (const att of msg.attachments || []) acc.tools.set("Attachments", (acc.tools.get("Attachments") || 0) + 1);
        for (const f of msg.files || []) acc.tools.set("Images & files", (acc.tools.get("Images & files") || 0) + 1);
      }
      if (any) acc.sessions++;
    }
  }

  function compute(acc, opts = {}) {
    const year = opts.year || 2026;
    const P = acc.prompts.filter(p => p.date.getFullYear() === year).sort((a, b) => a.date - b.date);
    if (!P.length) return null;
    const days = new Map(), months = new Array(12).fill(0), hours = new Array(24).fill(0), wd = new Array(7).fill(0), words = new Map(), projects = new Map();
    for (const p of P) {
      const k = dkey(p.date); days.set(k, (days.get(k) || 0) + 1);
      months[p.date.getMonth()]++; hours[p.date.getHours()]++; wd[(p.date.getDay() + 6) % 7]++;
      if (p.project) projects.set(p.project, (projects.get(p.project) || 0) + 1);
      if (p.text.length < 1500) for (const w of p.text.replace(/https?:\S+|\S*[\/\\]\S*|`[^`]*`|\S+\.(png|jpe?g|heic|svg|pdf|mp4|json|html|css|js|tsx?|py|md)\b/gi, " ").toLowerCase().match(/[a-z][a-z']{3,}/g) || []) if (!STOP.has(w)) words.set(w, (words.get(w) || 0) + 1);
    }
    const first = P[0].date, last = P[P.length - 1].date;
    const span = Math.round((new Date(last.getFullYear(), last.getMonth(), last.getDate()) - new Date(first.getFullYear(), first.getMonth(), first.getDate())) / 864e5) + 1;
    const sortedDays = [...days.keys()].sort();
    let best = { len: 1, start: sortedDays[0], end: sortedDays[0] }, cur = 1, cs = sortedDays[0];
    for (let i = 1; i < sortedDays.length; i++) {
      const diff = Math.round((new Date(sortedDays[i]) - new Date(sortedDays[i - 1])) / 864e5);
      if (diff === 1) cur++; else { cur = 1; cs = sortedDays[i]; }
      if (cur > best.len) best = { len: cur, start: cs, end: sortedDays[i] };
    }
    const busiest = [...days.entries()].sort((a, b) => b[1] - a[1])[0];
    const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
    const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mlist = months.map((c, i) => ({ label: MN[i], count: c, i })).filter(m => m.i >= first.getMonth() && m.i <= last.getMonth());
    const peakMonth = mlist.reduce((a, b) => (b.count > a.count ? b : a));
    const peakHour = hours.indexOf(Math.max(...hours));
    const night = hours.slice(0, 5).reduce((a, b) => a + b, 0);
    const morning = hours.slice(5, 11).reduce((a, b) => a + b, 0);
    const weekend = wd[5] + wd[6];
    const vibe = VIBE.map(w => ({ name: w, count: words.get(w) || 0 })).sort((a, b) => b.count - a.count)[0];
    const toolsTop = acc.tools.size ? top(acc.tools, 5) : null;
    const toolTotal = [...acc.tools.values()].reduce((a, b) => a + b, 0);
    const n = P.length;
    let title = ["The Daylight", "Dreamer"], traits = ["steady builder"], blurb = "You show up in daylight, think in drafts and keep things moving.";
    if (night / n > 0.22) { title = ["The Midnight", "Maker"]; traits = ["night owl"]; blurb = "You build after dark, design before you code, and never call anything “done”."; }
    else if (morning / n > 0.3) { title = ["The Sunrise", "Shipper"]; traits = ["early riser"]; blurb = "Coffee, then Claude. You ship before most people open their laptops."; }
    else if (weekend / n > 0.4) { title = ["The Weekend", "Wizard"]; traits = ["weekend warrior"]; blurb = "Weekdays are for meetings. Weekends are for making things."; }
    if (vibe && vibe.name === "better" && vibe.count > 5) traits.push("pixel-picky");
    else if (vibe && vibe.name === "fix") traits.push("bug hunter");
    else if (vibe && /please|thanks|sorry/.test(vibe.name)) traits.push("polite to robots");
    else traits.push("curious");
    traits.push(best.len >= 10 ? "unstoppable" : toolTotal / n > 5 ? "ships fast" : "big thinker");
    // real words: short, plain lines the person actually typed
    const clean = q => q.text.replace(/\s+/g, " ").trim();
    const ok = q => { const x = clean(q); return x.length >= 18 && x.length <= 110 && !/[\/\\<>{}`=@#|]|https?:|\d{3,}|\.(png|jpe?g|heic|js|py|html)/i.test(x) && /^[A-Za-z]/.test(x) && (x.match(/[A-Za-z]/g) || []).length / x.length > .7; };
    const pool = P.filter(ok);
    const pick = arr => arr.length ? { text: clean(arr[0]), date: dkey(arr[0].date), hour: arr[0].date.getHours(), min: arr[0].date.getMinutes() } : null;
    const quotes = {
      first: pick(pool),
      late: pick(pool.filter(q => q.date.getHours() <= 3).sort((a, b) => clean(a).length - clean(b).length).slice(Math.floor(pool.filter(q => q.date.getHours() <= 3).length / 3))),
      vibe: vibe ? pick(pool.filter(q => new RegExp("\\b" + vibe.name + "\\b", "i").test(q.text)).sort((a, b) => clean(a).length - clean(b).length)) : null,
      busiest: pick(pool.filter(q => dkey(q.date) === busiest[0])),
    };
    const wdNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const favWd = wd.indexOf(Math.max(...wd)), lowWd = wd.indexOf(Math.min(...wd));
    return {
      year, source: opts.source || "code", first: dkey(first), last: dkey(last), span,
      activeDays: sortedDays, daysActive: days.size, prompts: n, perDay: Math.round(n / Math.max(1, days.size)),
      busiest: { date: busiest[0], count: busiest[1] }, streak: best,
      months: mlist.map(({ label, count }) => ({ label, count })), peakMonth: { label: peakMonth.label, count: peakMonth.count, share: Math.round(100 * peakMonth.count / n) },
      hours, peakHour, night, wd, favWd: wdNames[favWd], favWdCount: wd[favWd], lowWd: wdNames[lowWd], lowWdCount: wd[lowWd],
      words: top(words, 5), vibe, projects: top(projects, 5), tools: toolsTop, toolTotal, sessions: acc.sessions,
      personality: { title, traits: traits.slice(0, 3), blurb }, quotes,
    };
  }
  G.WrappedCore = { newAcc, ingestCodeJsonl, ingestChatExport, compute };
})(typeof window !== "undefined" ? window : globalThis);
