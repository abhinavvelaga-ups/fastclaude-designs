// FastClaude demo widgets, shared by the Liquid, Toy Box and Swarm designs.
// Everything here is a scripted replay that runs in the page: no network calls, no API key.
// Model timings follow FastClaude's measured first-word times and its mock API's model profiles.
// Each widget mounts into an element with data-demo="chat|code|tone|hands|link|receipt" and
// reports what it does as bubbling "fc:demo" events, so each design's 3D scene can react.
(function () {
  "use strict";
  var REDUCE = !!window.FC_REDUCE;

  // ── helpers ──
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function inline(s) {
    var b = s.split("**").length - 1; if (b % 2) { var i = s.lastIndexOf("**"); s = s.slice(0, i) + s.slice(i + 2); }
    var c = s.split("`").length - 1; if (c % 2) { var j = s.lastIndexOf("`"); s = s.slice(0, j) + s.slice(j + 1); }
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([a-z %]+)\]/g, '<mark class="fc-ph">[$1]</mark>');
  }
  function emit(root, type, extra) { var d = extra || {}; d.type = type; d.widget = root.getAttribute("data-demo"); root.dispatchEvent(new CustomEvent("fc:demo", { bubbles: true, detail: d })); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, REDUCE ? 0 : ms); }); }
  function fmt(s) { return s.toFixed(2) + " s"; }
  function onView(node, fn) {
    if (!("IntersectionObserver" in window)) { fn(); return; }
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: 0.35 });
    io.observe(node);
  }
  var ICON = {
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };

  // ── content ──
  var MODELS = {
    opus: { name: "Opus 5.5", first: 0.95, tps: 60, fastFirst: 0.75, fastTps: 150, note: "default · fast mode: up to 2.5× faster output" },
    sonnet: { name: "Sonnet 5.5", first: 0.39, tps: 110, note: "first word in about 0.39 s" },
    haiku: { name: "Haiku 5.5", first: 0.25, tps: 200, note: "first word in about 0.25 s" },
    fable: { name: "Fable 5.1", first: 1.54, tps: 50, note: "the deepest thinker, slower to start" }
  };
  var STYLES = [["off", "Off"], ["south", "South Indian"], ["tamil", "Tamil"], ["telugu", "Telugu"], ["kannada", "Kannada"], ["malayalam", "Malayalam"], ["light", "Light Indian English"]];
  var TONE = {
    off: ["Sure. Send me the link and I'll review it today: what changed, whether the tests cover it, and anything risky before you merge.", "Yes, today works. Share the link and I'll start with the riskiest change."],
    south: ["Actually I'm free after lunch only, so today itself I'll check it. Send the link no, I'll see what all changed.", "Today itself, don't worry. Send the link, I'll go through what all changed after lunch."],
    tamil: ["Seri, after lunch I'll sit with it, today itself. Send the link, I'll see what all changed and tell you.", "Seri seri, today itself. Send the link, after lunch I'll go through it."],
    telugu: ["Sare, after lunch I'll check it today itself. Send the link once, I'll see what all changed.", "Sare, today itself. Send the link once, after lunch I'll go through it."],
    kannada: ["Sari, today itself I'll check it after lunch. Send the link, I'll see what all got changed and tell you.", "Sari, today itself. Send the link, after lunch I'll go through it."],
    malayalam: ["Sheri, I'll check it today itself, after lunch. Just send the link, I'll see what all changed.", "Sheri, today itself. Send the link, after lunch I'll go through it."],
    light: ["Sure, I'll review it this afternoon. Send me the link and I'll go through the changes.", "Yes, today. Send me the link and I'll take a look after lunch."]
  };
  var PROMPTS = {
    trip: {
      chip: "Plan 3 days in Munnar", ask: "Plan 3 days in Munnar on a budget",
      sources: ["keralatourism.org", "wikivoyage.org", "ksrtc.in"],
      think: ["Weighing the bus against a taxi from Kochi", "Ordering the sights by opening time", "Keeping the total under budget"],
      v: [[
        ["p", "Here's a relaxed plan that keeps costs low. Prices are rough, so check them before you book."],
        ["ul", ["**Day 1:** bus from Kochi (about 4 to 5 hours), check into a homestay, evening walk through the tea estates.", "**Day 2:** Eravikulam National Park early, before the crowds, then the Tea Museum. Share a jeep to split the fare.", "**Day 3:** Mattupetty Dam and Echo Point by local bus, then head back after lunch."]],
        ["p", "Budget: roughly **₹6,000 to 8,000** per person for stay, food and travel. Mornings are cold, so pack a light jacket."]
      ], [
        ["p", "Short version: stay in town, use buses, and do one big sight a day."],
        ["ul", ["**Day 1:** arrive by bus, homestay, sunset at a tea-estate viewpoint.", "**Day 2:** Eravikulam National Park, then the Tea Museum.", "**Day 3:** Mattupetty Dam and Echo Point, back by evening."]],
        ["p", "That keeps it around **₹6,000 to 8,000** per person. Carry some cash for the small eateries."]
      ]]
    },
    bug: {
      chip: "Fix “map is not a function”", ask: "Why do I get “items.map is not a function”?",
      think: ["Reading the error", "Checking what the API usually returns"],
      v: [[
        ["p", "`items` isn't an array when that line runs. Usually the API sent an object like `{ data: [...] }`, or nothing has loaded yet."],
        ["code", "const res = await fetch(\"/api/items\");\nconst body = await res.json();\nconst items = Array.isArray(body) ? body : body.data ?? [];\nitems.map(render);"],
        ["p", "Fix the shape where the data comes in, not where it's used, and log `typeof items` once to confirm."]
      ], [
        ["p", "`.map` only exists on arrays, so `items` is something else at that moment: an object, `undefined` while loading, or a string."],
        ["code", "if (!Array.isArray(items)) {\n  console.warn(\"items is\", typeof items, items);\n  return null;\n}\nreturn items.map(render);"],
        ["p", "Then fix the source: unwrap the API response once, where you fetch it."]
      ]]
    },
    pr: { chip: "Review my PR today?", ask: "Can you review my PR today?", tone: true, think: ["Keeping it short, like a chat reply"] }
  };
  var FREE = [["p", "This page is a replay, so it can only answer the examples above. Install FastClaude to ask anything, with your own key."]];
  var FILES = ["itinerary.pdf · 1.2 MB", "tea-estate.jpg · 2.4 MB", "notes.md · 4 KB"];

  // ── streaming: reveals blocks at the model's output speed (about 4 characters per token) ──
  function stream(body, blocks, tps, onTick) {
    return new Promise(function (resolve) {
      var pieces = [];
      blocks.forEach(function (b) {
        if (b[0] === "ul") { pieces.push({ kind: "ul", text: "" }); b[1].forEach(function (t) { pieces.push({ kind: "li", text: t }); }); }
        else pieces.push({ kind: b[0], text: b[1] });
      });
      var pi = 0, ci = 0, cur = null, ul = null, carry = 0, last = 0, chars = 0;
      function open(pc) {
        if (pc.kind === "p") { cur = el("p"); body.appendChild(cur); }
        else if (pc.kind === "ul") { ul = el("ul"); body.appendChild(ul); }
        else if (pc.kind === "li") { cur = el("li"); ul.appendChild(cur); }
        else if (pc.kind === "code") {
          var box = el("div", "fc-codeblock", '<div class="fc-codeblock__bar"><span>javascript</span><button type="button" class="fc-copy">Copy</button></div><pre><code></code></pre>');
          body.appendChild(box); cur = box.querySelector("code");
          var txt = pc.text;
          box.querySelector(".fc-copy").addEventListener("click", function () {
            var b = this; var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1400); };
            if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, done); else done();
          });
        }
      }
      function frame(now) {
        if (!last) last = now;
        var dt = Math.min(100, now - last); last = now;
        carry += REDUCE ? 1e9 : dt / 1000 * tps * 4;
        var n = Math.floor(carry); carry -= n; if (REDUCE) carry = 0;
        while (n > 0 && pi < pieces.length) {
          var pc = pieces[pi];
          if (ci === 0 && !pc.opened) { open(pc); pc.opened = true; }
          if (pc.kind === "ul") { pi++; continue; }
          var take = Math.min(n, pc.text.length - ci); ci += take; n -= take; chars += take;
          var s = pc.text.slice(0, ci);
          if (pc.kind === "code") cur.textContent = s; else cur.innerHTML = inline(s);
          if (ci >= pc.text.length) { pi++; ci = 0; }
        }
        if (onTick) onTick(chars);
        if (pi < pieces.length) requestAnimationFrame(frame); else resolve(chars);
      }
      requestAnimationFrame(frame);
    });
  }

  // ════════════════════════ CHAT ════════════════════════
  function mountChat(root) {
    var st = { model: "opus", fast: true, think: false, effort: "Medium", search: true, human: false, style: "south", busy: false, files: [] };
    root.classList.add("fc-chat");
    root.innerHTML =
      '<div class="fc-chat__bar">' +
        '<div class="fc-pick"><button type="button" class="fc-chip fc-chip--model" aria-haspopup="true" aria-expanded="false"><span class="fc-bolt" aria-hidden="true">⚡</span><span class="fc-mname">Opus 5.5</span><span class="fc-caret" aria-hidden="true">▾</span></button>' +
        '<ul class="fc-menu" hidden></ul></div>' +
        '<span class="fc-chat__title">New chat</span>' +
      '</div>' +
      '<div class="fc-chat__log" tabindex="0" aria-label="Conversation"></div>' +
      '<p class="fc-sr" role="status"></p>' +
      '<div class="fc-chat__suggest" aria-label="Try an example"></div>' +
      '<div class="fc-chat__tools" role="group" aria-label="Tools">' +
        '<button type="button" class="fc-tool" data-t="fast" aria-pressed="true">Fast mode</button>' +
        '<button type="button" class="fc-tool" data-t="think" aria-pressed="false">Thinking</button>' +
        '<label class="fc-sel" data-for="think" hidden><span class="fc-sr">Effort</span><select aria-label="Thinking effort"><option>Medium</option><option>High</option><option>Extra high</option><option>Max</option></select></label>' +
        '<button type="button" class="fc-tool" data-t="search" aria-pressed="true">Web search</button>' +
        '<button type="button" class="fc-tool" data-t="human" aria-pressed="false">Human tone</button>' +
        '<label class="fc-sel" data-for="human" hidden><span class="fc-sr">Tone style</span><select aria-label="Tone style"></select></label>' +
      '</div>' +
      '<form class="fc-chat__composer" autocomplete="off">' +
        '<div class="fc-files"></div>' +
        '<div class="fc-row">' +
          '<button type="button" class="fc-ico fc-attach" aria-label="Attach a file">' + ICON.plus + '</button>' +
          '<input class="fc-input" type="text" aria-label="Message" placeholder="Message Claude">' +
          '<button type="button" class="fc-ico fc-mic" aria-label="Dictate" aria-pressed="false">' + ICON.mic + '</button>' +
          '<button type="submit" class="fc-send" aria-label="Send">' + ICON.up + '</button>' +
        '</div>' +
        '<p class="fc-hint" hidden></p>' +
      '</form>';
    var $ = function (s) { return root.querySelector(s); };
    var log = $(".fc-chat__log"), sr = $(".fc-sr[role=status]"), input = $(".fc-input"), hint = $(".fc-hint"), filesBox = $(".fc-files");
    var menu = $(".fc-menu"), chip = $(".fc-chip--model");

    Object.keys(MODELS).forEach(function (k) {
      var m = MODELS[k], li = el("li");
      var b = el("button", "fc-menu__item", "<b>" + m.name + "</b><span>" + m.note + "</span>");
      b.type = "button"; b.setAttribute("data-m", k); b.setAttribute("aria-pressed", k === st.model ? "true" : "false");
      b.addEventListener("click", function () { setModel(k); closeMenu(); chip.focus(); });
      li.appendChild(b); menu.appendChild(li);
    });
    function openMenu() { menu.hidden = false; chip.setAttribute("aria-expanded", "true"); var on = menu.querySelector('[aria-pressed="true"]'); if (on) on.focus(); }
    function closeMenu() { menu.hidden = true; chip.setAttribute("aria-expanded", "false"); }
    chip.addEventListener("click", function () { if (menu.hidden) openMenu(); else closeMenu(); });
    root.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { closeMenu(); chip.focus(); } });
    document.addEventListener("click", function (e) { if (!menu.hidden && !root.querySelector(".fc-pick").contains(e.target)) closeMenu(); });

    function setModel(k) {
      st.model = k;
      $(".fc-mname").textContent = MODELS[k].name;
      menu.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-m") === k ? "true" : "false"); });
      var fastBtn = $('[data-t="fast"]'); fastBtn.hidden = k !== "opus";
      root.classList.toggle("is-fast", k === "opus" && st.fast);
      emit(root, "model", { model: k });
    }
    var styleSel = $('[data-for="human"] select');
    STYLES.slice(1).forEach(function (s) { var o = el("option", null, s[1]); o.value = s[0]; styleSel.appendChild(o); });
    styleSel.addEventListener("change", function () { st.style = styleSel.value; emit(root, "tone", { style: st.style }); });
    $('[data-for="think"] select').addEventListener("change", function () { st.effort = this.value; });
    root.querySelectorAll(".fc-tool").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-t"); st[t] = !st[t]; b.setAttribute("aria-pressed", st[t] ? "true" : "false");
        var sel = root.querySelector('.fc-sel[data-for="' + t + '"]'); if (sel) sel.hidden = !st[t];
        root.classList.toggle("is-fast", st.model === "opus" && st.fast);
        emit(root, "tool", { tool: t, on: st[t] });
      });
    });
    root.classList.add("is-fast");

    var sug = $(".fc-chat__suggest");
    Object.keys(PROMPTS).forEach(function (k) {
      var b = el("button", "fc-suggest", esc(PROMPTS[k].chip)); b.type = "button";
      b.addEventListener("click", function () { if (k === "pr" && !st.human) $('[data-t="human"]').click(); send(k); });
      sug.appendChild(b);
    });

    // attachments
    $(".fc-attach").addEventListener("click", function () {
      if (st.files.length >= 10) return;
      st.files.push(FILES[st.files.length % FILES.length]); drawFiles();
      hint.textContent = "Up to 10 files: photos, PDFs up to 30 MB, text and code up to 2 MB."; hint.hidden = false;
      emit(root, "attach", { n: st.files.length });
    });
    function drawFiles() {
      filesBox.innerHTML = "";
      st.files.forEach(function (f, i) {
        var c = el("span", "fc-file", esc(f) + ' <button type="button" aria-label="Remove ' + esc(f.split(" ")[0]) + '">×</button>');
        c.querySelector("button").addEventListener("click", function () { st.files.splice(i, 1); drawFiles(); });
        filesBox.appendChild(c);
      });
    }
    // dictation (replayed)
    var mic = $(".fc-mic"), dictating = false;
    mic.addEventListener("click", async function () {
      if (dictating || st.busy) return;
      dictating = true; mic.setAttribute("aria-pressed", "true"); root.classList.add("is-listening");
      hint.textContent = "Listening… your words appear as you speak, and the arrow sends."; hint.hidden = false;
      emit(root, "listen", { on: true });
      input.value = "";
      var words = PROMPTS.trip.ask.split(" ");
      for (var i = 0; i < words.length; i++) { await wait(170 + Math.random() * 120); input.value += (i ? " " : "") + words[i]; }
      await wait(350);
      dictating = false; mic.setAttribute("aria-pressed", "false"); root.classList.remove("is-listening"); hint.hidden = true;
      emit(root, "listen", { on: false });
      $(".fc-send").focus();
    });

    $(".fc-chat__composer").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value.trim(); if (!v || st.busy) return;
      var key = null; Object.keys(PROMPTS).forEach(function (k) { if (PROMPTS[k].ask.toLowerCase() === v.toLowerCase()) key = k; });
      send(key, v);
    });

    function keepStart(ai) {
      // "Keep the answer's start in view": once a reply fills the box, hold its first lines
      var top = ai.offsetTop - log.offsetTop - 8;
      if (ai.offsetHeight > log.clientHeight - 24) log.scrollTop = top; else log.scrollTop = log.scrollHeight;
    }

    async function reply(ai, key, ver) {
      var p = key ? PROMPTS[key] : null;
      var m = MODELS[st.model], fast = st.model === "opus" && st.fast;
      var first = fast ? m.fastFirst : m.first, tps = fast ? m.fastTps : m.tps;
      first = first * (0.96 + Math.random() * 0.08);
      var body = ai.querySelector(".fc-body"); body.innerHTML = "";
      var meta = ai.querySelector(".fc-meta"); meta.innerHTML = ""; meta.hidden = true;
      var speed = ai.querySelector(".fc-speed"), det = ai.querySelector(".fc-details");
      det.hidden = true; speed.setAttribute("aria-expanded", "false");
      speed.classList.remove("is-good", "is-done"); speed.classList.toggle("is-fast", fast);
      var t0 = performance.now(), firstAt = 0, raf = 0;
      function tick() { if (!firstAt) { speed.innerHTML = '<span class="fc-bolt" aria-hidden="true">⚡</span><b>' + fmt((performance.now() - t0) / 1000) + "</b>"; raf = requestAnimationFrame(tick); } }
      tick();
      emit(root, "send", { model: st.model, first: first, tps: tps, prompt: key });
      var thinkFor = 0;
      if (st.think) {
        thinkFor = { "Medium": 1.1, "High": 1.6, "Extra high": 2.2, "Max": 2.8 }[st.effort] || 1.1;
        var th = el("details", "fc-think", "<summary>Thinking…</summary><p></p>"); body.appendChild(th);
        var lines = (p && p.think) || ["Reading the question"], tEnd = performance.now() + thinkFor * 1000, li = 0;
        while (performance.now() < tEnd && !REDUCE) { th.querySelector("summary").textContent = "Thinking · " + lines[li % lines.length]; li++; await wait(Math.min(520, tEnd - performance.now())); }
        th.querySelector("summary").textContent = "Thought for " + Math.max(1, Math.round(thinkFor)) + "s";
        th.querySelector("p").textContent = lines.join(". ") + ".";
      }
      var remain = first * 1000 - (performance.now() - t0) + thinkFor * 1000 * 0; // thinking already waited
      if (!st.think) await wait(Math.max(0, remain)); else await wait(first * 400);
      firstAt = performance.now(); cancelAnimationFrame(raf);
      var shown = REDUCE ? first + thinkFor : (firstAt - t0) / 1000;
      speed.innerHTML = '<span class="fc-bolt" aria-hidden="true">⚡</span><b class="fc-first">' + fmt(shown) + "</b>";
      if (!st.think) speed.classList.add("is-good");
      emit(root, "first", { model: st.model, at: shown });
      var blocks = !p ? FREE : p.tone ? [["p", (st.human ? TONE[st.style] : TONE.off)[ver % 2]]] : p.v[ver % 2];
      var lastEmit = 0;
      var chars = await stream(body, blocks, tps, function (n) { keepStart(ai); if (n - lastEmit > 24) { lastEmit = n; emit(root, "token", { n: n }); } });
      var total = REDUCE ? shown + chars / 4 / tps : (performance.now() - t0) / 1000;
      var toks = Math.round(chars / 4);
      speed.innerHTML = '<span class="fc-bolt" aria-hidden="true">⚡</span><b class="fc-first">' + fmt(shown) + "</b><i>·</i><b>" + fmt(total) + "</b><i>·</i><b>" + tps + " tok/s</b>";
      speed.classList.add("is-done");
      det.innerHTML =
        "<li><span>Before sending</span><b>" + (0.001 + Math.random() * 0.012).toFixed(3) + " s</b></li>" +
        "<li><span>Server's first byte</span><b>" + (first - 0.03).toFixed(2) + " s</b></li>" +
        "<li><span>Connection</span><b>reused, warmed when you tapped the box</b></li>" +
        "<li><span>Cache read</span><b>" + (8000 + Math.floor(Math.random() * 9000)).toLocaleString("en-US") + " tokens</b></li>" +
        "<li><span>Model</span><b>" + m.name + (fast ? " · fast mode" : "") + (st.think ? " · thinking " + st.effort.toLowerCase() : "") + "</b></li>" +
        "<li><span>Output</span><b>" + toks + " tokens</b></li>";
      if (p && p.sources && st.search) {
        meta.hidden = false;
        p.sources.forEach(function (s, i) { meta.appendChild(el("span", "fc-pill", '<i aria-hidden="true">' + (i + 1) + "</i>" + esc(s))); });
      }
      keepStart(ai);
      sr.textContent = "Reply finished. First word in " + fmt(shown) + ".";
      emit(root, "done", { model: st.model, first: shown, total: total, tps: tps });
    }

    async function send(key, text) {
      if (st.busy) return; st.busy = true; root.classList.add("is-busy");
      var p = key ? PROMPTS[key] : null;
      text = text || p.ask; input.value = "";
      var me = el("div", "fc-msg fc-msg--me");
      if (st.files.length) me.appendChild(el("div", "fc-msg__files", st.files.map(function (f) { return '<span class="fc-file">' + esc(f) + "</span>"; }).join("")));
      me.appendChild(el("p", null, esc(text)));
      st.files = []; drawFiles(); hint.hidden = true;
      log.appendChild(me);
      var ai = el("div", "fc-msg fc-msg--ai",
        '<div class="fc-body"></div><div class="fc-meta" hidden></div>' +
        '<div class="fc-foot"><button type="button" class="fc-speed" aria-expanded="false" aria-label="Speed details"></button>' +
        '<span class="fc-ver" hidden><button type="button" class="fc-prev" aria-label="Previous version">‹</button><span class="fc-vn">1 / 1</span><button type="button" class="fc-next" aria-label="Next version">›</button><button type="button" class="fc-retry">Retry</button></span></div>' +
        '<ul class="fc-details" hidden></ul>');
      log.appendChild(ai); log.scrollTop = log.scrollHeight;
      var versions = [], cur = 0;
      var speed = ai.querySelector(".fc-speed"), det = ai.querySelector(".fc-details");
      speed.addEventListener("click", function () { if (!speed.classList.contains("is-done")) return; det.hidden = !det.hidden; speed.setAttribute("aria-expanded", det.hidden ? "false" : "true"); keepStart(ai); });
      var ver = ai.querySelector(".fc-ver");
      function snap() { return { body: ai.querySelector(".fc-body").innerHTML, meta: ai.querySelector(".fc-meta").innerHTML, metaHidden: ai.querySelector(".fc-meta").hidden, speed: speed.innerHTML, det: det.innerHTML }; }
      function show(i) {
        var s = versions[i]; cur = i;
        ai.querySelector(".fc-body").innerHTML = s.body; ai.querySelector(".fc-meta").innerHTML = s.meta; ai.querySelector(".fc-meta").hidden = s.metaHidden;
        speed.innerHTML = s.speed; det.innerHTML = s.det;
        ai.querySelector(".fc-vn").textContent = (i + 1) + " / " + versions.length;
      }
      ai.querySelector(".fc-prev").addEventListener("click", function () { if (cur > 0) show(cur - 1); });
      ai.querySelector(".fc-next").addEventListener("click", function () { if (cur < versions.length - 1) show(cur + 1); });
      ai.querySelector(".fc-retry").addEventListener("click", async function () {
        if (st.busy) return; st.busy = true; root.classList.add("is-busy"); ver.hidden = true;
        await reply(ai, key, versions.length);
        versions.push(snap()); cur = versions.length - 1;
        ai.querySelector(".fc-vn").textContent = versions.length + " / " + versions.length; ver.hidden = false;
        st.busy = false; root.classList.remove("is-busy");
      });
      await reply(ai, key, 0);
      versions.push(snap()); ver.hidden = false;
      st.busy = false; root.classList.remove("is-busy");
      if (log.childElementCount > 6) { log.removeChild(log.firstElementChild); log.removeChild(log.firstElementChild); }
    }
    root.fcSend = send; root.fcSetModel = function (k) { if (MODELS[k]) setModel(k); };
    if (root.hasAttribute("data-autoplay")) onView(root, function () { setTimeout(function () { if (!st.busy && !log.childElementCount) send("trip"); }, REDUCE ? 0 : 500); });
  }

  // ════════════════════════ CODE ════════════════════════
  var DIFF = [
    { file: "src/upload/client.ts", lines: [
      [" ", 'import { sleep } from "./retry";'],
      [" ", "export async function upload(file: Blob) {"],
      ["-", '  const res = await fetch(URL, { method: "POST", body: file });'],
      ["-", '  if (!res.ok) throw new Error("upload failed");'],
      ["-", "  return res;"],
      ["+", "  for (let attempt = 1; attempt <= 3; attempt++) {"],
      ["+", '    const res = await fetch(URL, { method: "POST", body: file });'],
      ["+", "    if (res.ok) return res;"],
      ["+", "    await sleep(250 * 2 ** attempt);"],
      ["+", "  }"],
      ["+", '  throw new Error("upload failed after 3 tries");'],
      [" ", "}"]
    ] },
    { file: "src/upload/retry.ts", isNew: true, lines: [
      ["+", "export const sleep = (ms: number) =>"],
      ["+", "  new Promise((done) => setTimeout(done, ms));"]
    ] }
  ];
  var MODES = {
    review: { label: "Review", task: "Retry failed uploads with backoff", note: "Shows every diff first. Nothing lands until you apply it." },
    auto: { label: "Autonomous", task: "Retry failed uploads with backoff", note: "Works in a temporary Git checkout, runs your tests, then opens a draft PR." },
    ask: { label: "Investigate", task: "Where do failed uploads get handled today?", note: "Answers questions about the code. It never edits a file." }
  };
  var QUEUE = ["Cap retries on 4xx responses", "Emit upload progress events", "Log upload duration", "Add a cancel button to uploads", "Retry token refresh once", "Move URL to config", "Test the 3rd retry path", "Rename upload() to send()", "Add jitter to the backoff", "Document retries in README", "Track retry count", "Clean up old upload helper"];

  function mountCode(root) {
    var st = { mode: "review", busy: false, applied: false, queue: [], committed: false };
    root.classList.add("fc-code");
    root.innerHTML =
      '<div class="fc-win"><span class="fc-win__dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="fc-win__title">FastClaude · Code · upload-service</span><span class="fc-win__model">Opus 5.5</span></div>' +
      '<div class="fc-ws">' +
        '<aside class="fc-ws__files" aria-label="Workspace files"><p class="fc-h">Workspace</p><ul class="fc-tree">' +
          '<li class="fc-dir">upload-service</li><li class="fc-f">AGENTS.md <em>guidance</em></li><li class="fc-dir">src/upload</li>' +
          '<li class="fc-f is-pin">client.ts <em>pinned 1–12</em></li><li class="fc-f fc-newfile" hidden>retry.ts <em>new</em></li>' +
          '<li class="fc-dir">tests</li><li class="fc-f">upload.test.ts</li><li class="fc-dir">.fastclaude</li><li class="fc-f">hooks.json <em>2 hooks</em></li></ul></aside>' +
        '<section class="fc-ws__main">' +
          '<div class="fc-modes" role="tablist" aria-label="Mode"></div>' +
          '<p class="fc-mode-note"></p>' +
          '<form class="fc-task"><input class="fc-task__in" aria-label="Task" value=""><button class="fc-run" type="submit">Run <kbd>Ctrl</kbd><kbd>Enter</kbd></button></form>' +
          '<div class="fc-out"></div>' +
        '</section>' +
        '<aside class="fc-ws__side" aria-label="Project">' +
          '<div class="fc-sec"><p class="fc-h">Source control</p><p class="fc-branch">⎇ <span>main</span></p><p class="fc-changes">No changes</p><div class="fc-btns"><button type="button" class="fc-commit" disabled>Commit</button><button type="button" class="fc-push" disabled>Push</button></div></div>' +
          '<div class="fc-sec"><p class="fc-h">MCP servers <span>4 of 12</span></p><ul class="fc-mcp"><li>github <em>from Claude Code</em></li><li>postgres <em>from Codex</em></li><li>playwright <em>from VS Code</em></li><li>sentry <em>from Copilot CLI</em></li></ul></div>' +
          '<div class="fc-sec"><p class="fc-h">Queue <span class="fc-qn">0 of 12</span></p><ol class="fc-queue"></ol><button type="button" class="fc-qadd">Queue a task</button></div>' +
        '</aside>' +
      '</div>' +
      '<p class="fc-limits">Up to 96 edits in 32 files per task · every change can be undone</p>';
    var $ = function (s) { return root.querySelector(s); };
    var out = $(".fc-out"), input = $(".fc-task__in"), modes = $(".fc-modes");
    Object.keys(MODES).forEach(function (k) {
      var b = el("button", "fc-mode", MODES[k].label); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("data-mode", k);
      b.addEventListener("click", function () { setMode(k); });
      b.addEventListener("keydown", function (e) {
        var keys = Object.keys(MODES), i = keys.indexOf(k), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return; e.preventDefault(); var n = keys[(i + d + keys.length) % keys.length]; setMode(n); modes.querySelector('[data-mode="' + n + '"]').focus();
      });
      modes.appendChild(b);
    });
    function setMode(k) {
      if (st.busy) return;
      st.mode = k;
      modes.querySelectorAll(".fc-mode").forEach(function (b) { var on = b.getAttribute("data-mode") === k; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
      $(".fc-mode-note").textContent = MODES[k].note; input.value = MODES[k].task;
      root.setAttribute("data-mode", k);
      emit(root, "mode", { mode: k });
    }
    setMode("review");
    $(".fc-task").addEventListener("submit", function (e) { e.preventDefault(); run(); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });

    function line(cls, html) { var p = el("p", "fc-step " + (cls || ""), html); out.appendChild(p); return p; }
    async function step(text, ms) {
      var p = line("is-run", '<i class="fc-spin" aria-hidden="true"></i>' + text);
      emit(root, "step", { text: text });
      await wait(ms); p.classList.remove("is-run"); p.classList.add("is-ok"); p.querySelector("i").outerHTML = '<i class="fc-ok" aria-hidden="true">' + ICON.check + "</i>";
      return p;
    }
    function renderDiff(instant) {
      var box = el("div", "fc-diff");
      DIFF.forEach(function (f) {
        var file = el("div", "fc-diff__file", '<p class="fc-diff__name">' + esc(f.file) + (f.isNew ? " <em>new file</em>" : "") + "</p>");
        f.lines.forEach(function (l) { var r = el("div", "fc-dl " + (l[0] === "+" ? "is-add" : l[0] === "-" ? "is-del" : ""), "<i>" + (l[0] === " " ? "" : l[0]) + "</i><code>" + esc(l[1]) + "</code>"); if (!instant) r.style.animationDelay = (box.querySelectorAll(".fc-dl").length * 45) + "ms"; file.appendChild(r); });
        box.appendChild(file);
      });
      out.appendChild(box);
      var act = el("div", "fc-actions", '<button type="button" class="fc-apply">Apply change set</button><button type="button" class="fc-undo" disabled>Undo change set</button><span class="fc-astat" role="status"></span>');
      out.appendChild(act);
      act.querySelector(".fc-apply").addEventListener("click", function () { apply(true); });
      act.querySelector(".fc-undo").addEventListener("click", function () { apply(false); });
    }
    function apply(on) {
      st.applied = on; root.classList.toggle("is-applied", on);
      var a = $(".fc-apply"), u = $(".fc-undo"), s = $(".fc-astat");
      if (a) a.disabled = on; if (u) u.disabled = !on;
      if (s) s.textContent = on ? "Applied 3 edits in 2 files." : "Undone. Both files are back as they were.";
      $(".fc-newfile").hidden = !on;
      $(".fc-changes").textContent = on ? "2 changed files" : "No changes";
      $(".fc-commit").disabled = !on; $(".fc-push").disabled = true;
      emit(root, on ? "apply" : "undo");
    }
    $(".fc-commit").addEventListener("click", function () { $(".fc-changes").textContent = "1 commit · Retry failed uploads with backoff"; this.disabled = true; $(".fc-push").disabled = false; emit(root, "commit"); });
    $(".fc-push").addEventListener("click", function () { $(".fc-changes").textContent = "Pushed to origin"; this.disabled = true; emit(root, "push"); });
    $(".fc-qadd").addEventListener("click", function () {
      if (st.queue.length >= 12) return;
      st.queue.push(QUEUE[st.queue.length]); drawQueue(); emit(root, "queue", { n: st.queue.length });
    });
    function drawQueue() {
      var q = $(".fc-queue"); q.innerHTML = "";
      st.queue.forEach(function (t) { q.appendChild(el("li", null, esc(t))); });
      $(".fc-qn").textContent = st.queue.length + " of 12";
      $(".fc-qadd").disabled = st.queue.length >= 12; $(".fc-qadd").textContent = st.queue.length >= 12 ? "Queue full" : "Queue a task";
    }

    async function run() {
      if (st.busy) return; st.busy = true; root.classList.add("is-busy"); out.innerHTML = ""; apply(false); $(".fc-astat") && ($(".fc-astat").textContent = "");
      $(".fc-changes").textContent = "No changes"; $(".fc-branch span").textContent = "main";
      emit(root, "run", { mode: st.mode });
      if (st.mode === "review") {
        await step("Read AGENTS.md and the pinned lines of client.ts", 520);
        await step("Planned 3 edits in 2 files", 480);
        renderDiff(false); emit(root, "diff");
      } else if (st.mode === "auto") {
        await step("Created a temporary Git checkout", 520);
        await step("Read AGENTS.md and 3 files", 420);
        await step("Edited 2 files · 3 edits", 620);
        await step("Ran <code>npm test</code> · 24 passed", 760);
        $(".fc-branch span").textContent = "fastclaude/retry-uploads";
        await step("Pushed branch <code>fastclaude/retry-uploads</code>", 480);
        await step("Opened a draft PR with <code>gh</code>", 540);
        line("fc-pr", '<b>Draft PR</b> Retry failed uploads with backoff <span>2 files · +9 −3 · tests pass</span>');
        $(".fc-changes").textContent = "Draft PR open"; emit(root, "pr");
        if (st.queue.length) { var next = st.queue.shift(); drawQueue(); line("fc-next", "Next from the queue: " + esc(next)); }
      } else {
        await step("Searched the workspace for upload callers", 520);
        await step("Read client.ts and drafts.ts", 420);
        var ans = el("div", "fc-answer"); out.appendChild(ans);
        await stream(ans, [["p", "Nowhere yet. `upload()` in `src/upload/client.ts:4` throws on the first failed response, and its only caller, `saveDraft()`, just shows an error toast."], ["p", "So one flaky request loses the upload. Want me to switch to Review and add retries?"]], 140);
        line("fc-note", "Investigate only reads: no files changed.");
        emit(root, "answer");
      }
      st.busy = false; root.classList.remove("is-busy");
      emit(root, "done", { mode: st.mode });
    }
    root.fcRun = function (m) { if (m) setMode(m); run(); };
    if (root.hasAttribute("data-autoplay")) onView(root, function () { setTimeout(function () { if (!out.childElementCount) run(); }, REDUCE ? 0 : 400); });
  }

  // ════════════════════════ HUMAN TONE ════════════════════════
  function mountTone(root) {
    root.classList.add("fc-tone");
    root.innerHTML =
      '<div class="fc-tone__chips" role="radiogroup" aria-label="Tone style"></div>' +
      '<div class="fc-tone__chat"><p class="fc-bub fc-bub--me">Can you review my PR today?</p><p class="fc-bub fc-bub--ai" aria-live="polite"></p></div>' +
      '<div class="fc-tone__job"><p class="fc-tone__label">Interview and work talk switch to a USA-ready voice</p>' +
      '<p class="fc-bub fc-bub--me">Tell me about a time you fixed a production issue.</p>' +
      '<p class="fc-bub fc-bub--ai fc-bub--pro">' + inline("At [company], our [service] started failing during [peak event]. I traced it to [root cause], shipped a fix in [time], and added an alert so it could never fail silently again. The result: [metric].") + "</p>" +
      '<p class="fc-tone__fine">Facts you didn\'t give come back as <mark class="fc-ph">[placeholders]</mark>. It never invents your experience.</p></div>';
    var chips = root.querySelector(".fc-tone__chips"), ai = root.querySelector(".fc-tone__chat .fc-bub--ai"), job = 0;
    STYLES.forEach(function (s, i) {
      var b = el("button", "fc-tchip", esc(s[1])); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("data-s", s[0]);
      b.addEventListener("click", function () { pick(s[0]); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return;
        e.preventDefault(); var n = STYLES[(i + d + STYLES.length) % STYLES.length][0]; pick(n); chips.querySelector('[data-s="' + n + '"]').focus();
      });
      chips.appendChild(b);
    });
    async function pick(s) {
      chips.querySelectorAll(".fc-tchip").forEach(function (b) { var on = b.getAttribute("data-s") === s; b.setAttribute("aria-checked", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
      var my = ++job, text = TONE[s][0];
      emit(root, "tone", { style: s });
      ai.classList.add("is-typing"); ai.innerHTML = '<span class="fc-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
      await wait(380); if (my !== job) return;
      ai.classList.remove("is-typing");
      if (REDUCE) { ai.textContent = text; return; }
      for (var i = 0; i <= text.length; i += 3) { if (my !== job) return; ai.textContent = text.slice(0, i); await wait(14); }
      ai.textContent = text;
    }
    pick("south");
    root.fcPick = pick;
  }

  // ════════════════════════ HANDS-FREE ════════════════════════
  var HQ = {
    coach: { q: "Walk me through a project you're proud of.", said: "I led the move of our upload service to retries with backoff, and I set up the alerts for it.", fb: ["Good: a clear scope and your own role.", "Add the result as a number, like “cut failed uploads by [x]%”."] },
    help: { q: "Tell me about a time you disagreed with a teammate.", a: "In my last role at [company], a teammate and I disagreed on [decision]. I set up a short call, we listed the trade-offs together, and agreed to [outcome]. It shipped on time, and we kept that habit for later decisions." }
  };
  function mountHands(root) {
    var st = { mode: "coach", pause: 0.3, run: 0, paused: false };
    root.classList.add("fc-hands");
    root.innerHTML =
      '<div class="fc-hands__top"><div class="fc-seg" role="tablist" aria-label="Hands-free mode"><button type="button" role="tab" data-h="coach">Interview me</button><button type="button" role="tab" data-h="help">Help me answer</button></div>' +
      '<div class="fc-seg fc-seg--sm" role="group" aria-label="Pause before answering"><button type="button" data-p="0.2">Fast 0.2 s</button><button type="button" data-p="0.3">Normal 0.3 s</button><button type="button" data-p="0.5">Relaxed 0.5 s</button></div></div>' +
      '<div class="fc-wave" aria-hidden="true"></div>' +
      '<p class="fc-hands__who"></p><p class="fc-hands__line" aria-live="polite"></p>' +
      '<p class="fc-prompter" aria-live="off"></p><ul class="fc-fb"></ul>' +
      '<div class="fc-hands__ctl"><button type="button" class="fc-hstart">Start</button><button type="button" class="fc-hpause" disabled>Pause</button><button type="button" class="fc-hnow" disabled>Answer now</button><button type="button" class="fc-hskip" disabled>Skip</button><span class="fc-hstat"></span></div>';
    var $ = function (s) { return root.querySelector(s); };
    var wave = $(".fc-wave"); for (var i = 0; i < 28; i++) { var b = el("i"); b.style.setProperty("--i", i); b.style.setProperty("--h", (12 + (i * 7) % 30) + "px"); wave.appendChild(b); }
    root.querySelectorAll("[data-h]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-h")); }); });
    root.querySelectorAll("[data-p]").forEach(function (b) { b.addEventListener("click", function () { st.pause = +b.getAttribute("data-p"); drawPause(); }); });
    function drawPause() { root.querySelectorAll("[data-p]").forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-p") === st.pause ? "true" : "false"); }); }
    function setMode(m) {
      st.mode = m; st.run++;
      root.querySelectorAll("[data-h]").forEach(function (b) { var on = b.getAttribute("data-h") === m; b.setAttribute("aria-selected", on ? "true" : "false"); });
      root.setAttribute("data-mode", m); reset();
      emit(root, "mode", { mode: m });
    }
    function reset() {
      $(".fc-hands__who").textContent = st.mode === "coach" ? "Claude plays the interviewer" : "Built only from your own setup: résumé, notes, the role";
      $(".fc-hands__line").textContent = ""; $(".fc-prompter").innerHTML = ""; $(".fc-fb").innerHTML = ""; $(".fc-hstat").textContent = "";
      root.classList.remove("is-listening", "is-answering"); ctl(false);
    }
    function ctl(on) { $(".fc-hstart").disabled = on; $(".fc-hpause").disabled = !on; $(".fc-hnow").disabled = !on; $(".fc-hskip").disabled = !on; }
    $(".fc-hpause").addEventListener("click", function () { st.paused = !st.paused; this.textContent = st.paused ? "Resume" : "Pause"; root.classList.toggle("is-paused", st.paused); });
    $(".fc-hskip").addEventListener("click", function () { st.run++; reset(); });
    var answerNow = false; $(".fc-hnow").addEventListener("click", function () { answerNow = true; });
    async function hold(ms, id) { var end = performance.now() + ms; while (performance.now() < end || st.paused) { if (id !== st.run) return false; if (answerNow) { answerNow = false; return true; } await wait(40); if (REDUCE) break; } return id === st.run; }
    async function typeLine(node, text, id, perWord) { node.textContent = ""; var w = text.split(" "); for (var i = 0; i < w.length; i++) { if (!(await hold(REDUCE ? 0 : perWord, id))) return false; node.textContent += (i ? " " : "") + w[i]; } return true; }
    $(".fc-hstart").addEventListener("click", start);
    async function start() {
      var id = ++st.run; reset(); ctl(true); answerNow = false;
      var line = $(".fc-hands__line"), stat = $(".fc-hstat");
      if (st.mode === "coach") {
        root.classList.add("is-answering");
        if (!(await typeLine(line, "Interviewer: " + HQ.coach.q, id, 70))) return;
        root.classList.remove("is-answering"); root.classList.add("is-listening"); emit(root, "listen", { on: true });
        stat.textContent = "Listening to your answer…";
        var said = el("p", "fc-said"); $(".fc-prompter").appendChild(said);
        if (!(await typeLine(said, "You: " + HQ.coach.said, id, 150))) return;
        stat.textContent = "Pause heard (" + st.pause + " s)";
        if (!(await hold(st.pause * 1000, id))) return;
        root.classList.remove("is-listening"); emit(root, "listen", { on: false });
        for (var f = 0; f < HQ.coach.fb.length; f++) { if (!(await hold(260, id))) return; $(".fc-fb").appendChild(el("li", null, inline(HQ.coach.fb[f]))); }
        stat.textContent = "Feedback after each answer. Skip for the next question.";
      } else {
        root.classList.add("is-listening"); emit(root, "listen", { on: true });
        stat.textContent = "Listening…";
        if (!(await typeLine(line, "Heard: " + HQ.help.q, id, 120))) return;
        stat.textContent = "Pause heard (" + st.pause + " s)";
        if (!(await hold(st.pause * 1000 + 600, id))) return;
        root.classList.remove("is-listening"); root.classList.add("is-answering"); emit(root, "answer");
        stat.textContent = "First word " + (0.88 + Math.random() * 0.06).toFixed(2) + " s after the question ended";
        var pr = $(".fc-prompter"), words = HQ.help.a.split(" ");
        pr.innerHTML = words.map(function (w) { return "<span>" + inline(w) + "</span>"; }).join(" ");
        var spans = pr.querySelectorAll("span");
        for (var k = 0; k < spans.length; k++) {
          spans[k].classList.add("is-next");
          if (!(await hold(REDUCE ? 0 : 260, id))) return;
          spans[k].classList.remove("is-next"); spans[k].classList.add("is-said");
        }
        stat.textContent = "The prompter followed your voice to the end.";
      }
      ctl(false); root.classList.remove("is-listening", "is-answering");
      emit(root, "done");
    }
    drawPause(); setMode("coach");
    root.fcStart = start;
    if (root.hasAttribute("data-autoplay")) onView(root, function () { setTimeout(function () { if (!$(".fc-hands__line").textContent) start(); }, REDUCE ? 0 : 500); });
  }

  // ════════════════════════ LINKED DEVICES ════════════════════════
  function mountLink(root) {
    root.classList.add("fc-link");
    root.innerHTML =
      '<div class="fc-link__qr"><canvas width="200" height="200" aria-hidden="true"></canvas></div>' +
      '<div class="fc-link__body"><p class="fc-h">Link a device</p><p class="fc-link__code" aria-label="Example link code">K7QM · 4XPA · 93TD</p>' +
      '<p class="fc-link__ttl">Works once, for <b class="fc-ttl">10:00</b></p>' +
      '<button type="button" class="fc-link__go">Link this browser</button>' +
      '<ul class="fc-link__list"><li data-d="phone">Phone</li><li data-d="web">Browser</li><li data-d="win">Windows</li></ul><p class="fc-link__stat" role="status"></p></div>';
    var cv = root.querySelector("canvas"), ctx = cv.getContext("2d");
    function draw() {
      var n = 25, s = 8, col = getComputedStyle(root).getPropertyValue("--fc-qr").trim() || getComputedStyle(root).color, seed = 7;
      ctx.clearRect(0, 0, 200, 200); ctx.fillStyle = col;
      function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
      function finder(x, y) { ctx.fillRect(x * s, y * s, 7 * s, 7 * s); ctx.clearRect((x + 1) * s, (y + 1) * s, 5 * s, 5 * s); ctx.fillRect((x + 2) * s, (y + 2) * s, 3 * s, 3 * s); }
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var inF = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
        if (!inF && rnd() > 0.52) ctx.fillRect(x * s, y * s, s, s);
      }
      finder(0, 0); finder(18, 0); finder(0, 18);
    }
    draw();
    var left = 600, timer = 0;
    function tick() { left--; var m = Math.floor(left / 60), s = left % 60; root.querySelector(".fc-ttl").textContent = m + ":" + (s < 10 ? "0" : "") + s; if (left <= 0) left = 600; }
    onView(root, function () { if (!REDUCE) timer = setInterval(tick, 1000); });
    root.querySelector(".fc-link__go").addEventListener("click", async function () {
      var b = this; b.disabled = true; b.textContent = "Linking…"; emit(root, "link");
      await wait(700);
      root.classList.add("is-linked"); b.textContent = "Linked";
      root.querySelectorAll(".fc-link__list li").forEach(function (li, i) { setTimeout(function () { li.classList.add("is-on"); }, REDUCE ? 0 : i * 180); });
      await wait(600);
      root.querySelector(".fc-link__stat").textContent = "Chats, versions, stars and hands-free setups synced. A finished reply shows on the others about a second later.";
      emit(root, "synced");
      clearInterval(timer);
    });
  }

  // ════════════════════════ SPEED RECEIPT ════════════════════════
  function mountReceipt(root) {
    root.classList.add("fc-receipt");
    root.innerHTML =
      '<button type="button" class="fc-speed is-done is-good is-fast" aria-expanded="false"><span class="fc-bolt" aria-hidden="true">⚡</span><b class="fc-first">0.62 s</b><i>·</i><b>2.8 s</b><i>·</i><b>84 tok/s</b></button>' +
      '<p class="fc-receipt__legend">First word · total time · output speed. Green means it beat the model\'s target, the bolt means fast mode served it. Tap it.</p>' +
      '<ul class="fc-details" hidden><li><span>Before sending</span><b>0.004 s</b></li><li><span>Server\'s first byte</span><b>0.58 s</b></li><li><span>Connection</span><b>reused, warmed when you tapped the box</b></li><li><span>Cache read</span><b>31,204 tokens</b></li></ul>';
    var b = root.querySelector(".fc-speed"), d = root.querySelector(".fc-details");
    b.addEventListener("click", function () { d.hidden = !d.hidden; b.setAttribute("aria-expanded", d.hidden ? "false" : "true"); emit(root, "receipt", { open: !d.hidden }); });
  }

  // ════════════════════════ HOSTED MODELS (the FastClaude gateway) ════════════════════════
  // g: which road the 3D scene lights: 0 Claude, 1 GPT, 2 o-series and Codex.
  var GW = {
    def: { name: "Gateway default", prov: "Follows the gateway", route: "", g: -1 },
    opus: { name: "Claude Opus 5.5", prov: "Anthropic", route: "anthropic/claude-opus-5.5", g: 0 },
    sonnet: { name: "Claude Sonnet 5.5", prov: "Anthropic", route: "anthropic/claude-sonnet-5.5", g: 0 },
    sol: { name: "GPT-6.2 Sol", prov: "OpenAI", route: "openai/gpt-6.2-sol", g: 1 },
    astra: { name: "GPT-6.2 Astra", prov: "OpenAI", route: "openai/gpt-6.2-astra", g: 1 },
    codex: { name: "GPT-5.3 Codex", prov: "OpenAI", route: "openai/gpt-5.3-codex", g: 2 },
    o3: { name: "o3", prov: "OpenAI", route: "openai/o3", g: 2 },
  };
  var GW_ASK = "Name a coffee shop run by robots. One line.";
  var GW_SAY = {
    own: "**Brew Logic.** Short, friendly, and it reads well on a cup.",
    opus: "**Brew Logic.** Short, friendly, and it reads well on a cup.",
    sonnet: "**The Daily Grind Unit.** A bit nerdy and easy to remember.",
    sol: "**Bean There, Computed That.** Playful, and the pun lands fast.",
    astra: "**Circuit Grounds.** Clean, techy, and the pun works twice.",
    codex: "`const shop = \"Espresso.exe\";` Short enough for the sign.",
    o3: "**Latte Logic.** Warm, simple, and it says robots without saying robots.",
  };
  function mountGateway(root) {
    root.classList.add("fc-gw");
    var defOpts = ["opus", "sol", "o3"].map(function (k) { return '<option value="' + k + '">' + esc(GW[k].name) + "</option>"; }).join("");
    root.innerHTML =
      '<div class="fc-gw__cols">' +
        '<div class="fc-gw__you"><p class="fc-h">In FastClaude <span>Settings › Hosted chat model</span></p>' +
          '<div class="fc-gw__prof"><span class="fc-gw__who"></span><button type="button" class="fc-gw__use" aria-pressed="false">Use gateway</button></div>' +
          '<div class="fc-gw__list" role="radiogroup" aria-label="Hosted chat model"></div>' +
          '<p class="fc-gw__note" role="status"></p></div>' +
        '<div class="fc-gw__admin"><p class="fc-h">In your AI gateway <span>Apps &amp; Keys › FastClaude</span></p>' +
          '<label class="fc-gw__field">Default model<select class="fc-gw__def">' + defOpts + "</select></label>" +
          '<label class="fc-gw__force"><input type="checkbox" role="switch"><span><b>Force</b> every request onto the default model</span></label>' +
          '<p class="fc-gw__keynote">The gateway key stays on the server. Each device uses its own FastClaude sign-in.</p></div>' +
      "</div>" +
      '<div class="fc-gw__try"><p class="fc-gw__path"></p>' +
        '<p class="fc-bub fc-bub--me">' + esc(GW_ASK) + "</p>" +
        '<div class="fc-bub fc-bub--ai fc-gw__reply" aria-live="polite"></div>' +
        '<div class="fc-gw__foot"><span class="fc-gw__meta"></span><button type="button" class="fc-gw__send">Ask again</button></div></div>';
    var $ = function (s) { return root.querySelector(s); };
    var st = { gw: false, sel: "def", def: "opus", force: false, run: 0, touched: false };
    var list = $(".fc-gw__list"), note = $(".fc-gw__note"), useB = $(".fc-gw__use"), who = $(".fc-gw__who");
    var defSel = $(".fc-gw__def"), forceIn = $(".fc-gw__force input"), path = $(".fc-gw__path"), reply = $(".fc-gw__reply"), meta = $(".fc-gw__meta");
    Object.keys(GW).forEach(function (k) {
      var m = GW[k], b = el("button", "fc-gw__row", '<b><i aria-hidden="true"></i>' + esc(m.name) + "</b><span>" + esc(m.prov) + "</span>");
      b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("data-k", k); b.setAttribute("data-g", String(m.g));
      b.addEventListener("click", function () { st.touched = true; pick(k); });
      list.appendChild(b);
    });
    function viaDefault() { return st.force || st.sel === "def"; }
    function eff() { return !st.gw ? "own" : viaDefault() ? st.def : st.sel; } // the model that answers
    function group() { var k = eff(); return k === "own" ? 0 : GW[k].g; }
    function draw() {
      root.classList.toggle("is-gw", st.gw); root.classList.toggle("is-forced", st.gw && st.force);
      useB.textContent = st.gw ? "Use personal provider" : "Use gateway"; useB.setAttribute("aria-pressed", st.gw ? "true" : "false");
      who.textContent = st.gw ? "Using the gateway" : "Using your Anthropic key";
      list.querySelectorAll(".fc-gw__row").forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-k") === st.sel ? "true" : "false"); b.disabled = !st.gw || st.force; });
      note.textContent = !st.gw ? "Signed in? Choose Use gateway to chat with the models your gateway allows." : st.force ? "Model set by your gateway." : st.sel === "def" ? "Follows the gateway: " + GW[st.def].name + " right now." : "";
      path.innerHTML = !st.gw ? "<code>POST api.anthropic.com/v1/messages</code> · with your key"
        : "<code>POST /api/account/gateway/" + (viaDefault() ? "" : "use/" + esc(GW[st.sel].route) + "/") + "v1/messages</code>";
    }
    function route() { emit(root, "route", { g: group(), key: eff(), gw: st.gw, forced: st.gw && st.force, def: st.gw && viaDefault() }); }
    function metaText() {
      var k = eff(); if (k === "own") return "Claude Opus 5.5 · straight to Anthropic with your key";
      var m = GW[k];
      return m.name + " · " + m.prov + (st.force ? " · forced by the gateway" : st.sel === "def" ? " · gateway default" : "") + (m.prov === "OpenAI" ? " · translated by the gateway, no OpenAI key on this device" : " · through the gateway");
    }
    async function ask() {
      var id = ++st.run, words = GW_SAY[eff()].split(" "), g = group();
      reply.innerHTML = '<span class="fc-dots" aria-label="Writing"><i></i><i></i><i></i></span>'; meta.textContent = "";
      emit(root, "send", { g: g });
      await wait(420); if (id !== st.run) return;
      emit(root, "first", { g: g });
      var out = "";
      for (var i = 0; i < words.length; i++) {
        out += (i ? " " : "") + words[i]; reply.innerHTML = inline(out); emit(root, "token", { n: out.length, g: g });
        await wait(55); if (id !== st.run) return;
      }
      meta.textContent = metaText(); emit(root, "done", { g: g });
    }
    function pick(k) { if (!st.gw || st.force || !GW[k]) return; st.sel = k; draw(); route(); ask(); }
    function use(on) { st.gw = on; draw(); emit(root, "use", { on: on }); route(); ask(); }
    useB.addEventListener("click", function () { st.touched = true; use(!st.gw); });
    defSel.addEventListener("change", function () { st.def = defSel.value; draw(); route(); if (st.gw && viaDefault()) ask(); });
    forceIn.addEventListener("change", function () { st.force = forceIn.checked; if (st.force) st.sel = "def"; draw(); emit(root, "force", { on: st.force }); route(); if (st.gw) ask(); });
    $(".fc-gw__send").addEventListener("click", ask);
    draw(); reply.innerHTML = inline(GW_SAY.own); meta.textContent = metaText();
    root.fcPick = function (k) { st.touched = true; if (!st.gw) use(true); pick(k); };
    root.fcForce = function () { st.touched = true; forceIn.checked = !forceIn.checked; forceIn.dispatchEvent(new Event("change")); };
    if (root.hasAttribute("data-autoplay")) onView(root, function () {
      setTimeout(function () { if (st.touched) return; use(true); setTimeout(function () { if (!st.touched) pick("sol"); }, REDUCE ? 0 : 1500); }, REDUCE ? 0 : 500);
    });
  }

  var MOUNT = { chat: mountChat, code: mountCode, tone: mountTone, hands: mountHands, link: mountLink, receipt: mountReceipt, gateway: mountGateway };
  document.querySelectorAll("[data-demo]").forEach(function (n) { var f = MOUNT[n.getAttribute("data-demo")]; if (f) f(n); });
  window.FCDemo = MOUNT;
})();
