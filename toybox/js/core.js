// FastClaude page core, shared by the Liquid, Toy Box and Swarm designs:
// motion switch, smooth scroll, scroll progress for the 3D scene, reveals, tabs, copy buttons,
// card tilt and the install terminal. The 3D scene reads window.FC = { p, vel, mx, my }.
(function () {
  "use strict";
  var REDUCE = !!window.FC_REDUCE;
  var FC = window.FC || (window.FC = { p: 0, vel: 0, mx: 0, my: 0, active: 0 });
  var root = document.documentElement;

  // ── motion switch ──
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
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
    lenis.on("scroll", function (e) { FC.vel = e.velocity || 0; onScroll(); });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  } else {
    addEventListener("scroll", onScroll, { passive: true });
  }
  FC.lenis = lenis;
  function scrollToEl(el) {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.4 });
    else el.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth" });
  }
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      if (id.length < 2) return;
      var el = id === "#top" ? document.body : document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      if (id === "#top") { if (lenis) lenis.scrollTo(0, { duration: 2 }); else scrollTo({ top: 0, behavior: REDUCE ? "auto" : "smooth" }); }
      else scrollToEl(el);
    });
  });

  // ── scroll progress: p = i while section i fills the screen ──
  // A short section is "on" when centred. A tall one arrives when its top reaches the top of the
  // screen and holds until its bottom reaches the bottom, so the scene behind it stays put while
  // you read; the move to the next scene happens in the scroll between the two.
  var scenes = [].slice.call(document.querySelectorAll("[data-scene]"));
  var A = [], B = [];
  function measure() {
    var y0 = lenis ? lenis.scroll : scrollY, vh = innerHeight;
    A = []; B = [];
    scenes.forEach(function (s) {
      var r = s.getBoundingClientRect(), top = r.top + y0, d = (r.height - vh) / 2;
      A.push(top + Math.min(d, 0)); B.push(top + Math.max(d, r.height - vh));
    });
    A[0] = 0; B[0] = Math.max(0, B[0]);
    var n = A.length, maxY = document.documentElement.scrollHeight - vh;
    for (var i = 0; i < n; i++) {
      var cap = maxY - (n - 1 - i) * 2;
      A[i] = Math.min(A[i], cap); B[i] = Math.max(A[i], Math.min(B[i], cap));
      if (i && A[i] < B[i - 1]) A[i] = B[i - 1];
    }
  }
  function progress(y) {
    for (var i = 0; i < A.length; i++) {
      if (y <= B[i]) return (i === 0 || y >= A[i]) ? i : i - 1 + (y - B[i - 1]) / Math.max(1, A[i] - B[i - 1]);
    }
    return A.length - 1;
  }
  var navLinks = [].slice.call(document.querySelectorAll("[data-nav]"));
  var lastP = -1;
  function onScroll() {
    var p = progress(lenis ? lenis.scroll : scrollY);
    FC.p = p;
    if (!lenis) FC.vel = 0;
    if (Math.abs(p - lastP) > 0.0004) {
      lastP = p;
      var a = Math.round(p);
      if (a !== FC.active) { FC.active = a; navLinks.forEach(function (l) { l.classList.toggle("on", +l.getAttribute("data-nav") === a); }); }
      root.style.setProperty("--p", p.toFixed(4));
      dispatchEvent(new Event("fc:scroll"));
    }
  }
  measure(); onScroll();
  function remeasure() { measure(); lastP = -1; onScroll(); }
  addEventListener("resize", remeasure);
  addEventListener("load", remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  if ("ResizeObserver" in window) new ResizeObserver(function () { remeasure(); }).observe(document.body);

  // ── pointer (normalised -1..1) ──
  addEventListener("pointermove", function (e) { FC.mx = e.clientX / innerWidth * 2 - 1; FC.my = -(e.clientY / innerHeight * 2 - 1); FC.px = e.clientX; FC.py = e.clientY; FC.pt = performance.now(); }, { passive: true });

  // ── reveals ──
  var rv = [].slice.call(document.querySelectorAll(".rv"));
  if (REDUCE || !("IntersectionObserver" in window)) rv.forEach(function (el) { el.classList.add("in"); });
  else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -10% 0px" });
    rv.forEach(function (el) { io.observe(el); });
  }

  // ── tilt toward the pointer ──
  if (!REDUCE && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll("[data-tilt]").forEach(function (card) {
      var max = +card.getAttribute("data-tilt") || 4;
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--rx", (-y * max).toFixed(2) + "deg"); card.style.setProperty("--ry", (x * max).toFixed(2) + "deg");
        card.style.setProperty("--gx", ((x + 0.5) * 100).toFixed(1) + "%"); card.style.setProperty("--gy", ((y + 0.5) * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function () { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });
    });
  }

  // ── tabs ──
  document.querySelectorAll('[role="tablist"][data-tabs]').forEach(function (list) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      dispatchEvent(new CustomEvent("fc:tab", { detail: tab.getAttribute("data-tab") }));
      remeasure();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
        var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); select(n); e.preventDefault();
      });
    });
    FC.selectTab = function (name) { var t = tabs.filter(function (x) { return x.getAttribute("data-tab") === name; })[0]; if (t) select(t); };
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
    ["ok", "FastClaude v1.3.14 installed"],
    ["out", "Launched FastClaude"]
  ];
  function esc(s) { return s.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  function lineHtml(l) { return l[0] === "cmd" ? '<span class="p">PS&gt;</span> ' + esc(l[1]) : '<span class="' + (l[0] === "ok" ? "ok" : "dim") + '">' + esc(l[1]) + "</span>"; }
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
              if (k < l[1].length) setTimeout(type, 16); else { out.push(lineHtml(l)); li++; setTimeout(next, 240); }
            })();
          } else { out.push(lineHtml(l)); li++; term.innerHTML = out.join("\n"); setTimeout(next, l[0] === "ok" ? 360 : 280); }
        })();
      }, { threshold: 0.4 });
      tio.observe(term);
    }
  }
})();
