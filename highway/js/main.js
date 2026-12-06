// FastClaude 3D page choreography: smooth scroll, the scroll-as-time chronograph, reveals,
// stretch type, tabs, copy buttons and the install terminal.
(function () {
  "use strict";
  var REDUCE = !!window.FC_REDUCE;
  var FC = window.FC || (window.FC = { p: 0, vel: 0 });
  var root = document.documentElement;

  // ── Motion switch (this VM, and many laptops, report reduced motion) ──
  var motionBtn = document.getElementById("motion");
  if (motionBtn) {
    motionBtn.setAttribute("aria-pressed", REDUCE ? "false" : "true");
    motionBtn.querySelector(".motion-label").textContent = REDUCE ? "Motion off" : "Motion on";
    motionBtn.addEventListener("click", function () {
      try { localStorage.setItem("fc-motion", REDUCE ? "on" : "off"); } catch (e) {}
      location.reload();
    });
  }

  // ── smooth scroll ──
  var lenis = null;
  if (!REDUCE && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    lenis.on("scroll", function (e) { FC.vel = e.velocity || 0; onScroll(); });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  } else {
    addEventListener("scroll", onScroll, { passive: true });
  }
  function scrollToEl(el) {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
    else el.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth" });
  }
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      var el = id === "#top" ? document.body : document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      if (id === "#top" && lenis) lenis.scrollTo(0, { duration: 2.4 }); else scrollToEl(el);
    });
  });

  // ── scroll progress p: 0 at the hero, 1 at launch ... 11 at the closer ──
  var scenes = [].slice.call(document.querySelectorAll("[data-scene]"));
  var anchors = [];
  function measure() {
    var y0 = scrollY;
    anchors = scenes.map(function (s) {
      var r = s.getBoundingClientRect();
      return r.top + y0 + r.height / 2 - innerHeight / 2;
    });
    anchors[0] = 0;
    var maxY = document.documentElement.scrollHeight - innerHeight;
    anchors[anchors.length - 1] = Math.min(anchors[anchors.length - 1], maxY);
  }
  function progress(y) {
    if (y <= anchors[0]) return 0;
    for (var i = 0; i < anchors.length - 1; i++) {
      if (y < anchors[i + 1]) return i + (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]);
    }
    return anchors.length - 1;
  }

  // ── chronograph ──
  var chrono = document.getElementById("chrono"), cnum = document.getElementById("cnum"), csign = document.getElementById("csign"), cstage = document.getElementById("cstage");
  var dots = [].slice.call(document.querySelectorAll(".chrono-track li"));
  function sm(a, b, v) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
  function seg(p, i) { return i + sm(0.25, 0.75, p - i); } // hold at each station, move between them
  function chronoAt(p) {
    if (p < 0.55) return { t: 0.39, label: "replay of one reply", sign: "" };
    if (p < 1.6) return { t: Infinity, label: "app launch · road opened", sign: "−" };
    if (p < 3) { var u = sm(1.75, 2.25, p), v = sm(2.25, 3, p); var t = -1.6 * (1 - v) + 0.013 * v; void u; return { t: t, label: t < -0.0005 ? "you tap the box · cache warming" : "send · on the wire", sign: t < -0.0005 ? "−" : "+" }; }
    if (p < 4) return { t: 0.013 + (0.2 - 0.013) * sm(3.25, 4.0, p), label: p < 3.35 ? "on the wire" : "server · fast mode", sign: "+" };
    if (p < 5) return { t: 0.2 + 0.19 * sm(4.0, 4.75, p), label: p < 4.7 ? "server · fast mode" : "first word", sign: "+" };
    return { t: 0.39, label: "first word", sign: "+" };
  }
  var lastP = -1;
  function onScroll() {
    var p = progress(lenis ? lenis.scroll : scrollY);
    FC.p = p;
    if (!lenis) FC.vel = 0;
    if (Math.abs(p - lastP) > 0.0005) {
      lastP = p;
      var c = chronoAt(p);
      cnum.textContent = c.t === Infinity ? "∞" : Math.abs(c.t).toFixed(3);
      csign.textContent = c.sign;
      cstage.textContent = c.label;
      dots.forEach(function (d) { d.classList.toggle("on", p >= +d.getAttribute("data-at") - 0.3); });
      chrono.classList.toggle("off", p > 5.6);
      dispatchEvent(new Event("fc:scroll"));
    }
  }
  measure(); onScroll();
  addEventListener("resize", function () { measure(); lastP = -1; onScroll(); });
  addEventListener("load", function () { measure(); lastP = -1; onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); lastP = -1; onScroll(); });

  // ── velocity-stretched display type ──
  if (!REDUCE) {
    var wd = 100;
    (function tick() {
      var v = Math.min(1, Math.abs(FC.vel || 0) / 40);
      var target = 100 + v * 48;
      wd += (target - wd) * (target > wd ? 0.25 : 0.06);
      root.style.setProperty("--wd", wd.toFixed(1));
      requestAnimationFrame(tick);
    })();
  }

  // ── reveals ──
  var revealables = [].slice.call(document.querySelectorAll(".card, .hero .copy > *"));
  if (REDUCE || !("IntersectionObserver" in window)) revealables.forEach(function (el) { el.classList.add("in"); });
  else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, i = revealables.indexOf(el);
        var delay = el.closest(".hero") ? (i % 6) * 110 + 250 : 0;
        setTimeout(function () { el.classList.add("in"); }, delay);
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    revealables.forEach(function (el) { io.observe(el); });
  }

  // ── tabs ──
  var tabs = [].slice.call(document.querySelectorAll('[role="tab"]'));
  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { select(t); });
    t.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); e.preventDefault();
    });
  });

  // ── copy buttons ──
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var code = b.parentElement.querySelector("code").textContent;
      var done = function () { b.textContent = "Copied"; b.classList.add("done"); setTimeout(function () { b.textContent = "Copy"; b.classList.remove("done"); }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(done, function () {}); else done();
    });
  });

  // ── install terminal (example output, typed once when it comes into view) ──
  var term = document.getElementById("termout");
  var RELAY = "https://fastclaude-npm.abhinav-unitedstates.workers.dev";
  var SCRIPT = [
    ["cmd", "npm install -g fastclaude-desktop --registry=" + RELAY],
    ["out", "added 1 package"],
    ["cmd", "fastclaude"],
    ["out", "Checking latest FastClaude release on " + RELAY + "..."],
    ["out", "Downloading FastClaude-Setup-1.3.14.exe..."],
    ["ok", "Verified SHA-256: 7c2e19ad04f3b6e1..."],
    ["out", "Running per-user installer (your chats, sessions, and settings in %APPDATA%\\FastClaude are preserved)..."],
    ["ok", "FastClaude v1.3.14 installed to C:\\Users\\you\\AppData\\Local\\Programs\\fastclaude-desktop\\FastClaude.exe"],
    ["out", "Launched FastClaude"],
  ];
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function lineHtml(l) {
    if (l[0] === "cmd") return '<span class="p">PS&gt;</span> ' + esc(l[1]);
    return '<span class="' + (l[0] === "ok" ? "ok" : "dim") + '">' + esc(l[1]) + "</span>";
  }
  function renderAll() { term.innerHTML = SCRIPT.map(lineHtml).join("\n") + '\n<span class="p">PS&gt;</span> <span class="caret"></span>'; }
  if (term) {
    if (REDUCE || !("IntersectionObserver" in window)) renderAll();
    else {
      var started = false;
      var tio = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting || started) return;
        started = true; tio.disconnect();
        var out = [], li = 0;
        (function next() {
          if (li >= SCRIPT.length) { renderAll(); return; }
          var l = SCRIPT[li];
          if (l[0] === "cmd") {
            var k = 0;
            (function type() {
              k += 3;
              term.innerHTML = out.concat('<span class="p">PS&gt;</span> ' + esc(l[1].slice(0, k)) + '<span class="caret"></span>').join("\n");
              if (k < l[1].length) setTimeout(type, 18); else { out.push(lineHtml(l)); li++; setTimeout(next, 260); }
            })();
          } else {
            out.push(lineHtml(l)); li++;
            term.innerHTML = out.join("\n");
            setTimeout(next, l[0] === "ok" ? 380 : 300);
          }
        })();
      }, { threshold: 0.4 });
      tio.observe(term);
    }
  }
})();
