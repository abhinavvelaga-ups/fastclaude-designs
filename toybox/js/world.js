// FastClaude · Toy Box — a lit clay diorama on a marigold table. Each section is a station of toys,
// and each toy is a feature you can poke: the model tokens switch the chat's model, the racers run
// at each model's first-word time, the bricks are the code change set, the keycaps pick your install.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const REDUCE = !!window.FC_REDUCE;
const FC = window.FC || (window.FC = { p: 0, vel: 0, mx: 0, my: 0 });
const canvas = document.getElementById("gl");
const HEX = { marigold: 0xFFC53D, tomato: 0xFF4F3A, navy: 0x1E2A55, sky: 0x6EC3F4, mint: 0x3FCF9B, cream: 0xFFF6E9, lilac: 0xB9A7FF };
const CSS = { tomato: "#FF4F3A", navy: "#1E2A55", sky: "#6EC3F4", mint: "#3FCF9B", cream: "#FFF6E9", lilac: "#B9A7FF", marigold: "#FFC53D" };
const GAP = 24, N = 10;
const DISPLAY = '"Bagel Fat One", "Rethink Sans", system-ui, sans-serif', BODY = '"Rethink Sans", system-ui, sans-serif', MONO = '"Spline Sans Mono", ui-monospace, monospace';

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
catch (e) { document.documentElement.classList.add("no-gl"); }
if (renderer) boot();

function boot() {
  let mobile = innerWidth <= 760;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HEX.marigold);
  scene.fog = new THREE.Fog(HEX.marigold, 46, 110);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.5, 400);

  scene.add(new THREE.HemisphereLight(0xFFF6E6, 0xFFB024, 1.15));
  const sun = new THREE.DirectionalLight(0xFFF0D8, 2.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 200), new THREE.ShadowMaterial({ color: 0x9A5200, opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2; floor.position.x = GAP * 4; floor.receiveShadow = true; scene.add(floor);

  // ── materials, geometry and label helpers ──
  const mat = (hex, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color: hex, roughness: 0.5, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.38, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff) }, o || {}));
  const M = { tomato: mat(HEX.tomato), navy: mat(HEX.navy, { roughness: 0.58 }), sky: mat(HEX.sky), mint: mat(HEX.mint), cream: mat(HEX.cream, { roughness: 0.62 }), lilac: mat(HEX.lilac), white: mat(0xffffff, { roughness: 0.4 }), dark: mat(0x141B38, { roughness: 0.7 }), amber: mat(0xFF9F1C) };
  const rbox = (w, h, d, r = 0.18, s = 4) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  function mesh(geo, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o; }
  const SPHERE = new THREE.SphereGeometry(1, 28, 20);
  const ball = (r, m, parent, x, y, z) => { const o = mesh(SPHERE, m, parent, x, y, z); o.scale.setScalar(r); return o; };
  const redraws = [];
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const api = { tex, c, g, draw: () => { g.clearRect(0, 0, w, h); draw(g, w, h); tex.needsUpdate = true; } };
    api.draw(); redraws.push(api.draw); return api;
  }
  function label(text, { w = 512, h = 160, size = 96, color = CSS.navy, font = DISPLAY } = {}) {
    return canvasTex(w, h, (g) => { g.fillStyle = color; g.font = size + "px " + font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + size * 0.04); });
  }
  function plate(tex, w, h, parent, x, y, z, flat) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    m.position.set(x, y, z); if (flat) m.rotation.x = -Math.PI / 2; parent.add(m); return m;
  }
  function sprite(text, opts, parent, x, y, z, scale = 1) {
    const L = label(text, Object.assign({ w: 512, h: 128, size: 64 }, opts || {}));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: L.tex, transparent: true, toneMapped: false, depthWrite: false }));
    s.scale.set(4 * scale, 1 * scale, 1); s.position.set(x, y, z); parent.add(s); s.userData.L = L; return s;
  }
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(/\s+/); let line = "", n = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y + n * lh); n++; line = words[i]; if (maxLines && n >= maxLines) return n; }
      else line = test;
    }
    if (line) { g.fillText(line, x, y + n * lh); n++; }
    return n;
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

  // springy values
  class Spring {
    constructor(v = 0, k = 160, c = 11) { this.x = v; this.t = v; this.v = 0; this.k = k; this.c = c; }
    step(dt) {
      if (REDUCE) { this.x = this.t; this.v = 0; return this.x; }
      let left = dt;
      while (left > 0) { const h = Math.min(left, 1 / 120); this.v += (-this.k * (this.x - this.t) - this.c * this.v) * h; this.x += this.v * h; left -= h; }
      return this.x;
    }
  }

  const stations = [], clickables = [];
  function station(i) { const g = new THREE.Group(); g.position.x = i * GAP; scene.add(g); const st = { i, g, update: () => {} }; stations[i] = st; return st; }
  function clickable(obj, st, onClick, onHover) { obj.traverse((o) => { if (o.isMesh) { o.userData.hit = { st, onClick, onHover, root: obj }; clickables.push(o); } }); }
  const chatRoot = () => document.querySelector('[data-demo="chat"]');
  const toneRoot = () => document.querySelector('[data-demo="tone"]');

  // ════════ 0 · "fast." in clay snakes ════════
  const S0 = station(0);
  const word = new THREE.Group(); S0.g.add(word);
  const R = 0.3;
  function snake(pts, m, parent) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, "catmullrom", 0.5);
    mesh(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 14), R, 20, false), m, parent);
    const a = pts[0], b = pts[pts.length - 1];
    ball(R, m, parent, a[0], a[1], 0); ball(R, m, parent, b[0], b[1], 0);
  }
  const letters = [];
  function letter(x, m, build) { const g = new THREE.Group(); g.position.x = x; word.add(g); build(g, m); const L = { g, y: new Spring(0, 120, 7), rz: new Spring(0, 90, 5), sq: 0, x }; letters.push(L); clickable(g, S0, () => { L.y.v += 9; L.rz.v += (Math.random() - 0.5) * 8; }, () => { if (Math.abs(L.rz.v) < 0.5) L.rz.v += 2.5; }); return L; }
  letter(0.42, M.tomato, (g, m) => { snake([[0, 0], [0, 1.5], [0.08, 2.05], [0.42, 2.38], [0.95, 2.32]], m, g); snake([[-0.42, 1.45], [0.62, 1.45]], m, g); });
  letter(1.75, M.sky, (g, m) => { const t = mesh(new THREE.TorusGeometry(0.66, R, 20, 56), m, g, 0.7, 0.72, 0); t.castShadow = true; snake([[1.36, 0], [1.36, 1.42]], m, g); });
  letter(3.85, M.mint, (g, m) => snake([[1.2, 1.25], [0.95, 1.42], [0.5, 1.42], [0.22, 1.15], [0.45, 0.82], [0.85, 0.68], [1.12, 0.42], [0.98, 0.08], [0.55, -0.02], [0.12, 0.15]], m, g));
  letter(5.55, M.lilac, (g, m) => { snake([[0.45, 2.0], [0.45, 0.4], [0.6, 0.06], [1.05, 0.02]], m, g); snake([[0, 1.45], [1.0, 1.45]], m, g); });
  letter(7.0, M.navy, (g, m) => { ball(0.38, m, g, 0.36, 0.38 - R, 0); });
  word.position.set(-3.95, R, 0);
  const t0 = performance.now();
  letters.forEach((L, k) => { L.y.x = REDUCE ? 0 : 9 + k * 1.6; L.delay = 0.25 + k * 0.13; });
  // a few chat bubbles around the word
  function bubbleToy(w, h, m, parent, tailSide = 1) {
    const g = new THREE.Group(); parent.add(g);
    mesh(rbox(w, h, 0.42, Math.min(h / 2, 0.38), 5), m, g);
    const tail = mesh(new THREE.ConeGeometry(0.2, 0.45, 16), m, g, tailSide * (w / 2 - 0.35), -h / 2 - 0.12, 0); tail.rotation.z = Math.PI + tailSide * 0.5;
    return g;
  }
  const heroB = [bubbleToy(1.7, 0.9, M.cream, S0.g, -1), bubbleToy(1.3, 0.75, M.tomato, S0.g, 1)];
  heroB[0].position.set(-2.2, 4.6, -1.4); heroB[1].position.set(3.6, 4.1, -0.8);
  const dots0 = [0, 1, 2].map((k) => ball(0.11, M.navy, heroB[0], -0.35 + k * 0.35, 0, 0.22));
  S0.update = (t, dt) => {
    const el = (performance.now() - t0) / 1000;
    letters.forEach((L, k) => {
      if (el > L.delay) L.y.t = 0;
      const y = L.y.step(dt), rz = L.rz.step(dt);
      const pen = Math.min(0, y);
      L.g.position.y = Math.max(0, y) + (REDUCE ? 0 : Math.sin(t * 1.6 + k) * 0.04);
      const s = Math.max(-0.35, pen * 0.5), v = Math.max(-1, Math.min(1, L.y.v * 0.03));
      L.g.scale.set(1 - s * 0.6 - Math.abs(v) * 0.05, 1 + s + Math.abs(v) * 0.12, 1 - s * 0.6);
      L.g.rotation.z = rz * 0.06 + (REDUCE ? 0 : Math.sin(t * 0.9 + k * 1.7) * 0.02);
    });
    word.rotation.y = -0.18 + (REDUCE ? 0 : FC.mx * 0.12);
    heroB.forEach((b, k) => { b.position.y = (k ? 4.1 : 4.6) + (REDUCE ? 0 : Math.sin(t * 1.3 + k * 2) * 0.15); b.rotation.z = REDUCE ? 0 : Math.sin(t * 0.8 + k) * 0.06; });
    dots0.forEach((d, k) => { d.position.z = 0.22 + (REDUCE ? 0.04 : Math.max(0, Math.sin(t * 6 - k * 0.9)) * 0.12); });
  };

  // ════════ 1 · phone, chat bubbles, model tokens ════════
  const S1 = station(1);
  const phone = new THREE.Group(); S1.g.add(phone);
  mesh(rbox(2.8, 5.6, 0.46, 0.34, 6), M.navy, phone, 0, 0, 0);
  const scr = { model: "Opus 5.5", me: "Plan 3 days in Munnar on a budget", ai: "Here's a relaxed plan that keeps costs low…", speed: "", fast: true };
  const screenTex = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = "#FFF9F0"; rrect(g, 0, 0, w, h, 46); g.fill();
    g.fillStyle = CSS.navy; g.font = "600 26px " + BODY; g.fillText("9:41", 40, 52);
    g.font = "34px " + DISPLAY; g.fillText("FastClaude", 40, 120);
    g.fillStyle = "#FFE3A1"; rrect(g, 40, 148, 250, 52, 26); g.fill();
    g.fillStyle = CSS.navy; g.font = "700 24px " + BODY; g.fillText((scr.fast ? "⚡ " : "") + scr.model + "  ▾", 58, 183);
    g.font = "500 27px " + BODY; const mw = Math.min(400, g.measureText(scr.me).width + 44);
    g.fillStyle = CSS.navy; rrect(g, w - 30 - mw, 236, mw, 30 + 34 * Math.ceil((g.measureText(scr.me).width) / 360), 26); g.fill();
    g.fillStyle = "#fff"; const ml = wrap(g, scr.me, w - 30 - mw + 22, 272, 360, 34, 3);
    const top = 236 + 30 + 34 * ml + 30;
    g.fillStyle = CSS.navy; g.font = "400 26px " + BODY; const n = wrap(g, scr.ai, 40, top + 20, w - 80, 36, 15);
    if (scr.speed) { const y = top + 20 + n * 36 + 18; g.fillStyle = "#E8F8EF"; rrect(g, 40, y, 320, 46, 23); g.fill(); g.fillStyle = "#13804B"; g.font = "600 22px " + MONO; g.fillText(scr.speed, 58, y + 31); }
    g.fillStyle = "#fff"; rrect(g, 24, h - 110, w - 48, 82, 41); g.fill(); g.strokeStyle = "rgba(30,42,85,.15)"; g.lineWidth = 3; g.stroke();
    g.fillStyle = "rgba(30,42,85,.45)"; g.font = "400 26px " + BODY; g.fillText("Message Claude", 64, h - 60);
    g.fillStyle = CSS.tomato; g.beginPath(); g.arc(w - 72, h - 69, 30, 0, 7); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(w - 72, h - 56); g.lineTo(w - 72, h - 82); g.moveTo(w - 84, h - 70); g.lineTo(w - 72, h - 82); g.lineTo(w - 60, h - 70); g.stroke();
  });
  const screenM = plate(screenTex.tex, 2.5, 5.0, phone, 0, 0, 0.235);
  screenM.material.toneMapped = false;
  phone.position.set(-0.3, 2.95, 0); phone.rotation.set(-0.1, -0.22, 0);
  const stand = mesh(rbox(1.4, 0.5, 1.6, 0.2), M.tomato, S1.g, -0.1, 0.25, 0.45);
  const chatB = [];
  for (let k = 0; k < 4; k++) { const b = bubbleToy(k % 2 ? 1.6 : 1.35, 0.72, k % 2 ? M.cream : M.tomato, S1.g, k % 2 ? -1 : 1); b.scale.setScalar(0.001); chatB.push({ g: b, s: new Spring(0, 140, 9), home: new THREE.Vector3(k % 2 ? 2.6 : -3.1, 3.9 + (k >> 1) * 1.25, -0.4 + k * 0.1) }); }
  let meI = 0, aiI = 0;
  function popBubble(me) { const B = chatB[me ? (meI++ % 2) * 2 : (aiI++ % 2) * 2 + 1]; B.s.x = 0.001; B.s.v = 0; B.s.t = 1; B.g.position.set(phone.position.x, 3.5, 0.3); }
  chatB[0].s.t = 1; chatB[1].s.t = 1;
  // model tokens on a turntable
  const table = new THREE.Group(); S1.g.add(table); table.position.set(2.6, 0, 1.8);
  mesh(new THREE.CylinderGeometry(2.15, 2.3, 0.32, 48), M.cream, table, 0, 0.16, 0);
  const MODELS = [["opus", "Opus", M.tomato], ["sonnet", "Sonnet", M.sky], ["haiku", "Haiku", M.mint], ["fable", "Fable", M.lilac]];
  const tokens = MODELS.map(([k, name, m], idx) => {
    const g = new THREE.Group(); table.add(g);
    const a = idx / 4 * Math.PI * 2; g.position.set(Math.sin(a) * 1.35, 0.32, Math.cos(a) * 1.35);
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 40), m, g, 0, 0.17, 0);
    const L = label(name, { w: 512, h: 512, size: 118, color: CSS.navy });
    const top = plate(L.tex, 1.2, 1.2, g, 0, 0.345, 0, true); top.rotation.z = 0;
    const T = { k, g, a, y: new Spring(0, 150, 10), top };
    clickable(g, S1, () => { const r = chatRoot(); if (r && r.fcSetModel) r.fcSetModel(k); else selectModel(k); });
    return T;
  });
  let curModel = "opus"; const turn = new Spring(0, 60, 11);
  function selectModel(k) { curModel = k; const T = tokens.find((x) => x.k === k); turn.t = -T.a + Math.round((turn.x + T.a) / (Math.PI * 2)) * Math.PI * 2; }
  selectModel("opus");
  S1.update = (t, dt) => {
    phone.position.y = 2.95 + (REDUCE ? 0 : Math.sin(t * 1.1) * 0.05);
    chatB.forEach((B, k) => { const s = Math.max(0.001, B.s.step(dt)); B.g.scale.setScalar(s); B.g.position.lerp(B.home, REDUCE ? 1 : 1 - Math.pow(0.02, dt)); B.g.position.y += REDUCE ? 0 : Math.sin(t * 1.4 + k) * 0.004; });
    table.rotation.y = turn.step(dt) + (REDUCE ? 0 : Math.sin(t * 0.4) * 0.05);
    tokens.forEach((T) => { T.y.t = T.k === curModel ? 0.85 : 0; T.g.position.y = 0.32 + T.y.step(dt); T.g.rotation.y = T.k === curModel && !REDUCE ? t * 1.2 : -table.rotation.y; });
  };
  let lastDraw = 0;
  function readChat() {
    const r = chatRoot(); if (!r) return;
    const me = r.querySelectorAll(".fc-msg--me"), ai = r.querySelectorAll(".fc-msg--ai .fc-body");
    if (me.length) scr.me = me[me.length - 1].textContent;
    if (ai.length) { const b = ai[ai.length - 1]; const parts = [].map.call(b.querySelectorAll("p, li, code"), (n) => n.textContent); scr.ai = (parts.length ? parts.join("  ") : b.textContent).replace(/\s+/g, " ").trim() || "…"; }
    const sp = r.querySelectorAll(".fc-speed"); scr.speed = sp.length ? sp[sp.length - 1].textContent.replace(/\s+/g, " ").trim() : "";
    const mn = r.querySelector(".fc-mname"); if (mn) scr.model = mn.textContent;
    scr.fast = r.classList.contains("is-fast");
    const now = performance.now(); if (now - lastDraw > 90) { lastDraw = now; screenTex.draw(); }
  }

  // ════════ 2 · models: a marble run through the gateway ════════
  // Your question is a marble. It rolls from the phone into the gateway dial, gets repainted for the
  // model that answers, and drops down that model's glass tube. Blocks pick a model; the lever is Force.
  const SG = station(2);
  const gwRoot = () => document.querySelector('[data-demo="gateway"]');
  const glassM = (hex, op) => new THREE.MeshPhysicalMaterial({ color: hex, transparent: true, opacity: op, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, depthWrite: false });
  const gPhone = miniPhone(SG.g); gPhone.position.set(-2.9, 1.55, 1.1); gPhone.rotation.y = 0.4;
  mesh(rbox(0.55, 0.32, 0.45, 0.1), M.navy, SG.g, -2.9, 0.16, 1.1);
  const hub = new THREE.Group(); SG.g.add(hub); hub.position.set(0.2, 0, 0.2);
  mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.62, 48), M.navy, hub, 0, 0.31, 0);
  const hubTopM = mat(HEX.cream, { roughness: 0.55, emissive: new THREE.Color(0xFF9F1C), emissiveIntensity: 0 });
  mesh(new THREE.CylinderGeometry(0.88, 0.9, 0.24, 48), hubTopM, hub, 0, 0.74, 0);
  const hubL = label("gateway", { w: 512, h: 128, size: 76, color: CSS.cream });
  const hubPlate = plate(hubL.tex, 1.25, 0.31, hub, 0, 0.3, 1.11); hubPlate.rotation.x = -0.05;
  const arrow = new THREE.Group(); hub.add(arrow); arrow.position.y = 0.87;
  mesh(rbox(0.9, 0.14, 0.26, 0.06), M.amber, arrow, 0.25, 0.07, 0);
  mesh(new THREE.ConeGeometry(0.24, 0.45, 20), M.amber, arrow, 0.86, 0.07, 0).rotation.z = -Math.PI / 2;
  ball(0.17, M.navy, arrow, 0, 0.1, 0);
  const hubIn = new THREE.Vector3(0.2, 1.12, 0.2);
  const inCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.2, 1.35, 1.1), new THREE.Vector3(-1.4, 1.85, 0.85), new THREE.Vector3(-0.55, 1.75, 0.45), hubIn.clone()]);
  mesh(new THREE.TubeGeometry(inCurve, 48, 0.24, 16, false), glassM(0xffffff, 0.32), SG.g).castShadow = false;
  const GDEST = [
    { k: "opus", name: "Claude", m: M.tomato, hex: HEX.tomato, pos: [3.3, 3.3, -2.0], ink: "#fff" },
    { k: "sol", name: "GPT", m: M.sky, hex: HEX.sky, pos: [4.5, 2.05, 0.3], ink: CSS.navy },
    { k: "o3", name: "o3 · Codex", m: M.mint, hex: HEX.mint, pos: [3.5, 0.95, 2.7], ink: CSS.navy },
  ];
  GDEST.forEach((D) => {
    const g = new THREE.Group(); SG.g.add(g); g.position.set(...D.pos); D.g = g;
    D.body = new THREE.Group(); g.add(D.body);
    mesh(rbox(1.5, 1.5, 1.5, 0.34, 5), D.m, D.body);
    const L = label(D.name, { w: 512, h: 256, size: D.name.length > 4 ? 82 : 128, color: D.ink });
    plate(L.tex, 1.34, 0.67, D.body, 0, 0, 0.756);
    const ph = D.pos[1] - 0.75;
    if (ph > 0.05) mesh(new THREE.CylinderGeometry(0.22, 0.28, ph, 20), M.navy, SG.g, D.pos[0], ph / 2, D.pos[2]);
    mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.18, 32), M.navy, SG.g, D.pos[0], 0.09, D.pos[2]);
    const end = new THREE.Vector3(D.pos[0] - 0.55, D.pos[1], D.pos[2]);
    const mid = new THREE.Vector3((hubIn.x + end.x) / 2 + 0.2, Math.max(hubIn.y, end.y) + 0.5, (hubIn.z + end.z) / 2);
    D.curve = new THREE.CatmullRomCurve3([hubIn.clone(), new THREE.Vector3(hubIn.x + 0.7, hubIn.y + 0.3, hubIn.z + (end.z - hubIn.z) * 0.2), mid, end]);
    D.tubeM = glassM(D.hex, 0.2);
    mesh(new THREE.TubeGeometry(D.curve, 64, 0.24, 16, false), D.tubeM, SG.g).castShadow = false;
    D.ang = Math.atan2(-(end.z - hubIn.z), end.x - hubIn.x);
    D.col = new THREE.Color(D.hex); D.y = new Spring(0, 170, 10); D.s = new Spring(1, 140, 11);
    clickable(g, SG, () => { const r = gwRoot(); if (r && r.fcPick) r.fcPick(D.k); });
  });
  // Force: a lever on its own box; pulling it snaps a padlock on
  const leverBox = new THREE.Group(); SG.g.add(leverBox); leverBox.position.set(1.7, 0, 2.3);
  mesh(rbox(1.0, 0.4, 0.66, 0.14), M.navy, leverBox, 0, 0.2, 0);
  const forceL = label("force", { w: 512, h: 128, size: 72, color: CSS.cream });
  plate(forceL.tex, 0.8, 0.2, leverBox, 0, 0.2, 0.335);
  const arm = new THREE.Group(); leverBox.add(arm); arm.position.y = 0.4;
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 12), M.cream, arm, 0, 0.55, 0);
  ball(0.23, M.tomato, arm, 0, 1.15, 0);
  const padlock = new THREE.Group(); leverBox.add(padlock); padlock.position.set(0.62, 0.55, 0.15);
  mesh(rbox(0.5, 0.42, 0.24, 0.08), M.mint, padlock, 0, 0, 0);
  mesh(new THREE.TorusGeometry(0.16, 0.055, 12, 24, Math.PI), M.navy, padlock, 0, 0.21, 0);
  padlock.scale.setScalar(0.001);
  clickable(leverBox, SG, () => { const r = gwRoot(); if (r && r.fcForce) r.fcForce(); });
  clickable(hub, SG, () => { const r = gwRoot(); const b = r && r.querySelector(".fc-gw__send"); if (b) b.click(); });
  // the marbles
  const white = new THREE.Color(0xffffff);
  const marbles = [];
  for (let k = 0; k < 7; k++) { const m = ball(0.16, mat(0xffffff, { roughness: 0.18, clearcoat: 1 }), SG.g, 0, 0, 0); m.castShadow = false; marbles.push({ m, u: (k / 7) * 2, r: 0 }); }
  let gwRoute = 0, gwOn = 0, gwForce = 0, gwBoost = 0;
  const arrowA = new Spring(GDEST[0].ang, 110, 10), leverA = new Spring(-0.55, 120, 9), lockS = new Spring(0, 160, 10);
  function aimArrow() { const a = GDEST[gwRoute].ang; arrowA.t = a; }
  SG.update = (t, dt) => {
    const speed = REDUCE ? 0 : 0.3 + gwBoost;
    gwBoost *= Math.pow(0.3, dt);
    marbles.forEach((B) => {
      const before = B.u; B.u += dt * speed;
      if (before < 1 && B.u >= 1) B.r = gwRoute; // routed as it passes the gateway
      if (B.u >= 2) { B.u -= 2; GDEST[B.r].y.v += 3.2; }
      const out = B.u >= 1, D = GDEST[B.r];
      B.m.position.copy(out ? D.curve.getPointAt(Math.min(1, B.u - 1)) : inCurve.getPointAt(Math.min(1, B.u)));
      B.m.material.color.lerp(out ? D.col : white, REDUCE ? 1 : 0.18);
      B.m.visible = !(out && B.u - 1 > 0.96);
    });
    const kk = REDUCE ? 1 : 1 - Math.pow(0.01, dt);
    GDEST.forEach((D, idx) => {
      const on = idx === gwRoute;
      D.tubeM.opacity += ((on ? 0.52 : gwForce ? 0.06 : 0.2) - D.tubeM.opacity) * kk;
      D.y.t = on ? 0.28 : 0; D.s.t = gwForce && !on ? 0.78 : 1;
      D.g.position.y = D.pos[1] + D.y.step(dt); D.g.scale.setScalar(D.s.step(dt));
      D.body.rotation.y = on && !REDUCE ? Math.sin(t * 2.2) * 0.14 : 0;
    });
    arrow.rotation.y = arrowA.step(dt);
    hubTopM.emissiveIntensity += ((gwOn ? 0.32 + (REDUCE ? 0 : 0.14 * Math.sin(t * 3)) : 0) - hubTopM.emissiveIntensity) * kk;
    arm.rotation.z = leverA.step(dt);
    padlock.scale.setScalar(Math.max(0.001, lockS.step(dt)));
  };
  function onGateway(d) {
    if (d.type === "route") { gwRoute = Math.max(0, d.g); gwOn = d.gw ? 1 : 0; gwForce = d.forced ? 1 : 0; leverA.t = gwForce ? 0.6 : -0.55; lockS.t = gwForce ? 1 : 0; aimArrow(); }
    if (d.type === "send") gwBoost = 2.4;
  }

  // ════════ 3 · wind-up racers ════════
  const S2 = station(3);
  const track = new THREE.Group(); S2.g.add(track); track.position.set(0.4, 0, 0.6);
  mesh(rbox(10.4, 0.26, 4.6, 0.13), M.cream, track, 0, 0.13, 0);
  const trackTex = canvasTex(1024, 452, (g, w, h) => {
    g.strokeStyle = "rgba(30,42,85,.25)"; g.lineWidth = 5; g.setLineDash([28, 22]);
    [h / 3, 2 * h / 3].forEach((y) => { g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); });
    g.setLineDash([]); g.fillStyle = CSS.navy; g.fillRect(118, 10, 10, h - 20);
    for (let yy = 0; yy < h - 20; yy += 26) for (let xx = 0; xx < 3; xx++) { g.fillStyle = (xx + yy / 26) % 2 ? CSS.navy : "#fff"; g.fillRect(w - 150 + xx * 26, 10 + yy, 26, 26); }
    g.save(); g.translate(70, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = CSS.navy; g.font = "44px " + DISPLAY; g.textAlign = "center"; g.fillText("SEND", 0, 14); g.restore();
    g.save(); g.translate(w - 40, h / 2); g.rotate(Math.PI / 2); g.fillStyle = CSS.tomato; g.font = "40px " + DISPLAY; g.textAlign = "center"; g.fillText("FIRST WORD", 0, 14); g.restore();
  });
  plate(trackTex.tex, 10.2, 4.5, track, 0, 0.265, 0, true);
  const RACE = [["Haiku 5.5", 0.25, M.mint, -1.5], ["Sonnet 5.5", 0.39, M.sky, 0], ["Opus 5.5 fast", 0.75, M.tomato, 1.5]];
  const START = -3.85, FINISH = 3.75, K = 3.4;
  const WHEEL = new THREE.CylinderGeometry(0.27, 0.27, 0.2, 24);
  const racers = RACE.map(([name, time, m, z]) => {
    const g = new THREE.Group(); track.add(g); g.position.set(START, 0.62, z);
    const body = mesh(new THREE.CapsuleGeometry(0.44, 0.95, 8, 24), m, g); body.rotation.z = Math.PI / 2;
    [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.45], [0.5, -0.45]].forEach(([x, zz]) => { const w = mesh(WHEEL, M.navy, g, x, -0.3, zz); w.rotation.x = Math.PI / 2; });
    ball(0.13, M.white, g, 0.78, 0.18, 0.2); ball(0.13, M.white, g, 0.78, 0.18, -0.2);
    ball(0.065, M.dark, g, 0.88, 0.19, 0.21); ball(0.065, M.dark, g, 0.88, 0.19, -0.21);
    const key = new THREE.Group(); g.add(key); key.position.set(-0.25, 0.5, 0);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 12), M.amber, key, 0, 0.1, 0);
    const k1 = mesh(new THREE.TorusGeometry(0.2, 0.065, 12, 28), M.amber, key, 0.22, 0.3, 0); const k2 = mesh(new THREE.TorusGeometry(0.2, 0.065, 12, 28), M.amber, key, -0.22, 0.3, 0); void k1; void k2;
    const tag = sprite(name + " · " + time.toFixed(2) + " s", { size: 54, color: CSS.navy, font: DISPLAY, w: 768, h: 128 }, g, 0, 1.5, 0, 0.62);
    tag.scale.set(2.9, 0.48, 1);
    const R0 = { g, time, key, x: START, hop: new Spring(0, 200, 9) };
    clickable(g, S2, () => { raceT = 0; });
    return R0;
  });
  const watch = new THREE.Group(); S2.g.add(watch); watch.position.set(2.6, 2.6, -4.8); watch.rotation.set(-0.12, -0.15, 0);
  mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.45, 48), M.tomato, watch, 0, 0, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), M.navy, watch, 0, 1.45, 0);
  mesh(rbox(0.55, 0.22, 0.4, 0.08), M.navy, watch, 0, 1.68, 0);
  let watchTime = 0;
  const watchTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#FFF9F0"; g.beginPath(); g.arc(w / 2, h / 2, 236, 0, 7); g.fill();
    g.strokeStyle = CSS.navy; g.lineWidth = 8;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * 200, h / 2 - Math.cos(a) * 200); g.lineTo(w / 2 + Math.sin(a) * 222, h / 2 - Math.cos(a) * 222); g.stroke(); }
    const a = (watchTime / 1.0) * Math.PI * 2; g.strokeStyle = CSS.tomato; g.lineWidth = 12; g.lineCap = "round";
    g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * 180, h / 2 - Math.cos(a) * 180); g.stroke();
    g.fillStyle = CSS.navy; g.font = "86px " + DISPLAY; g.textAlign = "center"; g.fillText(watchTime.toFixed(2) + "s", w / 2, h / 2 + 120);
  });
  plate(watchTex.tex, 2.2, 2.2, watch, 0, 0, 0.231);
  let raceT = 0, lastWatch = -1;
  S2.update = (t, dt, near) => {
    if (near > 0.3 && !REDUCE) raceT += dt;
    const LOOP = 6.2;
    if (raceT > LOOP) raceT = 0;
    const run = REDUCE ? 9 : raceT - 0.7;
    racers.forEach((Rc, k) => {
      const u = Math.max(0, Math.min(1, run / (Rc.time * K)));
      const e = u < 1 ? u * u * (3 - 2 * u) : 1;
      const back = raceT > LOOP - 0.9 && !REDUCE ? (raceT - (LOOP - 0.9)) / 0.9 : 0;
      Rc.g.position.x = back ? FINISH + (START - FINISH) * back * back * (3 - 2 * back) : START + (FINISH - START) * e;
      if (u >= 1 && !Rc.done) { Rc.done = true; Rc.hop.v += 7; } if (raceT < 0.1) Rc.done = false;
      Rc.g.position.y = 0.62 + Math.max(0, Rc.hop.step(dt)) * 0.15 + (u > 0 && u < 1 ? Math.abs(Math.sin(t * 30 + k)) * 0.05 : 0);
      Rc.key.rotation.y += dt * (u > 0 && u < 1 ? 14 : run < 0 ? -6 : 0.5);
    });
    const wt = REDUCE ? 0.39 : Math.max(0, Math.min(0.75, run / K));
    if (Math.abs(wt - lastWatch) > 0.004) { watchTime = wt; lastWatch = wt; watchTex.draw(); }
  };

  // ════════ 4 · tone bubbles ════════
  const S3 = station(4);
  const STY = [["off", "Off", M.cream], ["south", "South Indian", M.tomato], ["tamil", "Tamil", M.sky], ["telugu", "Telugu", M.mint], ["kannada", "Kannada", M.lilac], ["malayalam", "Malayalam", M.cream], ["light", "Light Indian", M.sky]];
  let curStyle = "south";
  const toneB = STY.map(([k, name, m], idx) => {
    const g = bubbleToy(2.3, 1.15, m, S3.g, idx % 2 ? 1 : -1);
    const a = (idx - 3) * 0.3; g.position.set(Math.sin(a) * 5.6, 1.0 + (idx % 2) * 1.9, -Math.cos(a) * 5.6 + 3.6); g.rotation.y = -a * 0.9;
    const L = label(name, { w: 640, h: 200, size: name.length > 9 ? 62 : 78, color: m === M.tomato || m === M.navy ? "#fff" : CSS.navy });
    plate(L.tex, 2.0, 0.62, g, 0, 0, 0.215);
    const dots = [0, 1, 2].map((d) => { const b = ball(0.12, M.navy, g, -0.3 + d * 0.3, -0.36, 0.22); b.visible = false; return b; });
    const B = { k, g, y: new Spring(0, 140, 9), s: new Spring(1, 160, 10), base: g.position.y, dots };
    clickable(g, S3, () => { const r = toneRoot(); if (r && r.fcPick) r.fcPick(k); else curStyle = k; });
    return B;
  });
  S3.update = (t, dt) => {
    toneB.forEach((B, k) => {
      const on = B.k === curStyle; B.y.t = on ? 0.9 : 0; B.s.t = on ? 1.14 : 1;
      B.g.position.y = B.base + B.y.step(dt) + (REDUCE ? 0 : Math.sin(t * 1.2 + k * 1.3) * 0.07);
      B.g.scale.setScalar(B.s.step(dt));
      B.dots.forEach((d, j) => { d.visible = on; d.position.z = 0.22 + (REDUCE ? 0.04 : Math.max(0, Math.sin(t * 6 - j * 0.9)) * 0.12); });
    });
  };

  // ════════ 5 · code: laptop, change-set bricks, test conveyor ════════
  const S4 = station(5);
  const lap = new THREE.Group(); S4.g.add(lap); lap.position.set(0, 0, 0.4); lap.rotation.y = 0.12;
  mesh(rbox(4.8, 0.3, 3.3, 0.14), M.navy, lap, 0, 0.15, 0);
  const keysTex = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = "#26336A"; rrect(g, 0, 0, w, h, 40); g.fill();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) { g.fillStyle = "#33437F"; rrect(g, 40 + c * 79, 40 + r * 82, 66, 66, 14); g.fill(); }
    g.fillStyle = "#33437F"; rrect(g, 240, 380, 540, 64, 14); g.fill(); g.fillStyle = "#2B3A72"; rrect(g, 320, 470, 380, 140, 22); g.fill();
  });
  plate(keysTex.tex, 4.3, 2.75, lap, 0, 0.305, 0.12, true);
  const lid = new THREE.Group(); lap.add(lid); lid.position.set(0, 0.3, -1.6);
  mesh(rbox(4.8, 3.1, 0.2, 0.12), M.navy, lid, 0, 1.55, 0);
  const code = { mode: "review", diff: false, applied: false, steps: [] };
  const DL = [[" ", "import { sleep } from \"./retry\";"], [" ", "export async function upload(file) {"], ["-", "  const res = await fetch(URL, opts);"], ["-", "  if (!res.ok) throw new Error(\"failed\");"], ["-", "  return res;"], ["+", "  for (let a = 1; a <= 3; a++) {"], ["+", "    const res = await fetch(URL, opts);"], ["+", "    if (res.ok) return res;"], ["+", "    await sleep(250 * 2 ** a);"], ["+", "  }"], ["+", "  throw new Error(\"failed 3 times\");"], [" ", "}"]];
  const lapTex = canvasTex(1024, 660, (g, w, h) => {
    g.fillStyle = "#FFF9F0"; rrect(g, 0, 0, w, h, 26); g.fill();
    g.fillStyle = CSS.navy; g.font = "34px " + DISPLAY; g.fillText("Code", 36, 58);
    ["Review", "Autonomous", "Investigate"].forEach((m, k) => { const on = ["review", "auto", "ask"][k] === code.mode; g.fillStyle = on ? CSS.navy : "rgba(30,42,85,.08)"; rrect(g, 170 + k * 190, 24, 178, 48, 24); g.fill(); g.fillStyle = on ? "#fff" : CSS.navy; g.font = "600 24px " + BODY; g.fillText(m, 190 + k * 190, 56); });
    g.font = "500 25px " + MONO;
    if (code.mode === "ask") { g.fillStyle = CSS.navy; g.font = "500 30px " + BODY; wrap(g, "Where do failed uploads get handled today? Nowhere yet: upload() throws on the first failed response, and saveDraft() only shows a toast.", 40, 140, w - 80, 44, 8); return; }
    if (code.mode === "auto") {
      const S = ["Temporary Git checkout", "Edited 2 files · 3 edits", "npm test · 24 passed", "Branch fastclaude/retry-uploads", "Draft PR opened with gh"];
      S.forEach((s, k) => { const done = k < code.steps.length; g.fillStyle = done ? "#13804B" : "rgba(30,42,85,.3)"; g.font = "600 30px " + BODY; g.fillText((done ? "✓  " : "○  ") + s, 44, 150 + k * 62); });
      return;
    }
    if (!code.diff) { g.fillStyle = "rgba(30,42,85,.45)"; g.font = "500 30px " + BODY; g.fillText("Retry failed uploads with backoff", 40, 150); g.fillText("Ctrl + Enter", 40, 200); return; }
    let y = 112;
    DL.forEach(([t, s]) => {
      if (code.applied && t === "-") return;
      if (t !== " " && !code.applied) { g.fillStyle = t === "+" ? "rgba(63,207,155,.28)" : "rgba(255,79,58,.2)"; g.fillRect(24, y - 30, w - 48, 40); }
      g.fillStyle = t === "-" ? "#B4233A" : t === "+" && !code.applied ? "#0B7A43" : CSS.navy; g.font = "500 25px " + MONO;
      g.fillText((code.applied ? " " : t) + " " + s, 40, y); y += 42;
    });
  });
  plate(lapTex.tex, 4.45, 2.8, lid, 0, 1.55, 0.105);
  const lidA = new Spring(-0.2, 90, 10);
  // bricks
  const BRICK = rbox(1.5, 0.5, 0.78, 0.1), STUD = new THREE.CylinderGeometry(0.15, 0.15, 0.14, 20);
  function brick(m) { const g = new THREE.Group(); S4.g.add(g); mesh(BRICK, m, g); mesh(STUD, m, g, -0.36, 0.31, 0); mesh(STUD, m, g, 0.36, 0.31, 0); g.scale.setScalar(0.001); return g; }
  const reds = [0, 1, 2].map(() => ({ g: brick(M.tomato), s: new Spring(0, 150, 10), p: new THREE.Vector3() }));
  const greens = [0, 1, 2, 3, 4, 5].map(() => ({ g: brick(M.mint), s: new Spring(0, 150, 10), p: new THREE.Vector3() }));
  function layoutBricks() {
    const show = code.diff && code.mode === "review";
    reds.forEach((b, k) => { b.s.t = show && !code.applied ? 1 : 0; b.p.set(3.3, 0.25 + k * 0.56, 1.5); });
    greens.forEach((b, k) => { b.s.t = show ? 1 : 0; const stack = code.applied ? [3.3, 1.5] : [4.9, 1.1]; b.p.set(stack[0], 0.25 + k * 0.56, stack[1]); });
  }
  // conveyor + test oven + PR flag
  const conv = new THREE.Group(); S4.g.add(conv); conv.position.set(5.6, 0, -3.0); conv.rotation.y = -0.3; conv.scale.setScalar(0.85);
  mesh(rbox(5.2, 0.42, 1.5, 0.2), M.navy, conv, 0, 0.42, 0);
  [-2.4, 2.4].forEach((x) => { const c = mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.6, 24), M.dark, conv, x, 0.42, 0); c.rotation.x = Math.PI / 2; });
  [-1.8, 1.8].forEach((x) => mesh(rbox(0.3, 0.42, 1.2, 0.1), M.navy, conv, x, 0.1, 0));
  const oven = new THREE.Group(); conv.add(oven); oven.position.set(3.4, 0, 0);
  mesh(rbox(2.0, 2.0, 2.0, 0.34), M.lilac, oven, 0, 1.0, 0);
  mesh(rbox(1.2, 1.05, 0.1, 0.08), M.navy, oven, -1.0, 0.9, 0).rotation.y = Math.PI / 2;
  const lampM = mat(0x7EE8B9, { emissive: new THREE.Color(0x3FCF9B), emissiveIntensity: 0 });
  ball(0.26, lampM, oven, 0, 2.15, 0);
  const tickets = [];
  for (let k = 0; k < 12; k++) { const g = new THREE.Group(); conv.add(g); mesh(rbox(0.62, 0.14, 0.9, 0.05), M.cream, g); mesh(rbox(0.12, 0.15, 0.9, 0.04), M.tomato, g, -0.2, 0.005, 0); g.visible = false; tickets.push({ g, x: new Spring(-2.3, 60, 12), on: false }); }
  let queued = 0, running = false;
  const flag = new THREE.Group(); conv.add(flag); flag.position.set(3.4, 2.0, 0);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 10), M.navy, flag, 0, 0.95, 0);
  const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const flagBg = canvasTex(512, 256, (g, w, h) => { g.fillStyle = CSS.mint; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "92px " + DISPLAY; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("draft PR", w / 2, h / 2 + 6); });
  flagCloth.material.map = flagBg.tex; flagCloth.position.set(0.72, 1.5, 0); flagCloth.castShadow = true; flag.add(flagCloth);
  const flagS = new Spring(0, 120, 9); flag.scale.setScalar(0.001);
  // magnifier for Investigate
  const mag = new THREE.Group(); S4.g.add(mag);
  mesh(new THREE.TorusGeometry(0.85, 0.14, 16, 48), M.tomato, mag);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshPhysicalMaterial({ color: 0xBFE6FF, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 })); mag.add(glass);
  mesh(new THREE.CapsuleGeometry(0.16, 1.1, 6, 16), M.navy, mag, 0.95, -0.95, 0).rotation.z = Math.PI / 4;
  const magS = new Spring(0, 130, 10); mag.scale.setScalar(0.001);
  clickable(lap, S4, () => { const r = document.querySelector('[data-demo="code"]'); if (r && r.fcRun) r.fcRun(); });
  clickable(oven, S4, () => { const r = document.querySelector('[data-demo="code"]'); if (r && r.fcRun) r.fcRun("auto"); });
  S4.update = (t, dt) => {
    lid.rotation.x = lidA.step(dt);
    [...reds, ...greens].forEach((b, k) => { const s = Math.max(0.001, b.s.step(dt)); b.g.scale.setScalar(s); b.g.position.lerp(b.p, REDUCE ? 1 : 1 - Math.pow(0.004, dt)); b.g.rotation.y = REDUCE ? 0 : Math.sin(t + k) * 0.05; });
    tickets.forEach((T, k) => { T.g.visible = T.on; T.g.position.set(T.x.step(dt), 0.7, 0); });
    flag.scale.setScalar(Math.max(0.001, flagS.step(dt))); flagCloth.rotation.y = REDUCE ? 0 : Math.sin(t * 3) * 0.15;
    lampM.emissiveIntensity += ((running ? 0.4 + 0.4 * Math.sin(t * 10) : code.steps.length >= 3 ? 1.2 : 0) - lampM.emissiveIntensity) * 0.2;
    const ms = Math.max(0.001, magS.step(dt)); mag.scale.setScalar(ms); mag.position.set(0.4 + (REDUCE ? 0 : Math.sin(t * 0.9) * 0.6), 2.6 + (REDUCE ? 0 : Math.sin(t * 1.3) * 0.2), 1.6); mag.rotation.z = REDUCE ? 0 : Math.sin(t * 0.7) * 0.2;
  };
  function layoutTickets() { let n = 0; tickets.forEach((T, k) => { T.on = k < queued; if (T.on) T.x.t = -2.2 + n++ * 0.75; }); }
  function onCode(d) {
    if (d.type === "mode") { code.mode = d.mode; code.diff = false; code.applied = false; code.steps = []; magS.t = d.mode === "ask" ? 1 : 0; }
    if (d.type === "run") { code.mode = d.mode; code.diff = false; code.applied = false; code.steps = []; flagS.t = 0; running = d.mode === "auto"; if (running && queued === 0) { queued = 1; layoutTickets(); } }
    if (d.type === "step") { code.steps.push(d.text); if (code.mode === "auto" && tickets[0].on) tickets[0].x.t = Math.min(2.6, -2.2 + code.steps.length * 1.1); }
    if (d.type === "diff") code.diff = true;
    if (d.type === "apply") code.applied = true;
    if (d.type === "undo") code.applied = false;
    if (d.type === "pr") { flagS.t = 1; running = false; }
    if (d.type === "queue") { queued = Math.min(12, (d.n || 0) + (running ? 1 : 0)); layoutTickets(); }
    if (d.type === "done" && code.mode === "auto") { running = false; queued = Math.max(0, queued - 1); setTimeout(layoutTickets, 900); }
    layoutBricks(); lapTex.draw();
  }

  // ════════ 6 · microphone and a ring of beads ════════
  const S5 = station(6);
  const mic = new THREE.Group(); S5.g.add(mic);
  mesh(new THREE.CapsuleGeometry(0.78, 0.7, 10, 32), M.tomato, mic, 0, 3.35, 0);
  [3.0, 3.35, 3.7].forEach((y) => { const r = mesh(new THREE.TorusGeometry(0.8, 0.05, 10, 48), M.navy, mic, 0, y, 0); r.rotation.x = Math.PI / 2; });
  const yoke = mesh(new THREE.TorusGeometry(1.05, 0.12, 14, 40, Math.PI), M.navy, mic, 0, 3.15, 0); yoke.rotation.z = Math.PI;
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.0, 16), M.navy, mic, 0, 1.15, 0);
  mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.34, 40), M.cream, mic, 0, 0.17, 0);
  const beads = [];
  for (let k = 0; k < 28; k++) { const b = ball(0.17, M.cream.clone(), S5.g, 0, 0, 0); beads.push({ m: b, a: k / 28 * Math.PI * 2 }); }
  let hands = "idle";
  const cListen = new THREE.Color(HEX.tomato), cAnswer = new THREE.Color(HEX.mint), cIdle = new THREE.Color(HEX.cream);
  S5.update = (t) => {
    mic.rotation.y = REDUCE ? -0.3 : Math.sin(t * 0.5) * 0.25 - 0.2;
    beads.forEach((B, k) => {
      const amp = hands === "listen" ? 0.55 : hands === "answer" ? 0.35 : 0.08;
      const w = REDUCE ? 0.3 : Math.abs(Math.sin(t * (hands === "idle" ? 1.5 : 7) + k * 0.9) * Math.sin(t * 2.3 + k * 0.37));
      const r = 2.45 + w * amp;
      B.m.position.set(Math.sin(B.a) * r, 3.35 + Math.cos(B.a) * r, -0.2);
      B.m.material.color.lerp(hands === "listen" ? cListen : hands === "answer" ? cAnswer : cIdle, 0.08);
    });
  };

  // ════════ 7 · devices on a rope, a padlock, a cloud ════════
  const S6 = station(7);
  function miniPhone(parent) { const g = new THREE.Group(); parent.add(g); mesh(rbox(1.3, 2.5, 0.28, 0.2), M.navy, g); const s = canvasTex(256, 512, (c, w, h) => { c.fillStyle = "#FFF9F0"; rrect(c, 0, 0, w, h, 30); c.fill(); c.fillStyle = CSS.navy; rrect(c, 110, 60, 120, 44, 22); c.fill(); c.fillStyle = "rgba(30,42,85,.18)"; for (let k = 0; k < 6; k++) { rrect(c, 24, 140 + k * 50, 160 - (k % 3) * 30, 28, 14); c.fill(); } }); plate(s.tex, 1.15, 2.3, g, 0, 0, 0.145); return g; }
  const dPhone = miniPhone(S6.g); dPhone.position.set(-3.5, 1.6, 0.8); dPhone.rotation.y = 0.3;
  const dLap = new THREE.Group(); S6.g.add(dLap); dLap.position.set(0, 0, -0.4);
  mesh(rbox(3.2, 0.22, 2.2, 0.1), M.navy, dLap, 0, 0.11, 0);
  const dLid = new THREE.Group(); dLap.add(dLid); dLid.position.set(0, 0.22, -1.05); dLid.rotation.x = -0.22;
  mesh(rbox(3.2, 2.1, 0.16, 0.1), M.navy, dLid, 0, 1.05, 0);
  const dl = canvasTex(512, 330, (c, w, h) => { c.fillStyle = "#FFF9F0"; rrect(c, 0, 0, w, h, 18); c.fill(); c.fillStyle = "rgba(30,42,85,.16)"; for (let k = 0; k < 7; k++) { rrect(c, 30 + (k % 2) * 40, 40 + k * 38, 360 - (k % 3) * 70, 22, 11); c.fill(); } });
  plate(dl.tex, 2.95, 1.9, dLid, 0, 1.05, 0.085);
  const dWeb = new THREE.Group(); S6.g.add(dWeb); dWeb.position.set(3.7, 1.75, 0.6); dWeb.rotation.y = -0.3;
  mesh(rbox(3.0, 2.0, 0.24, 0.16), M.cream, dWeb);
  mesh(rbox(3.0, 0.36, 0.26, 0.12), M.sky, dWeb, 0, 0.82, 0.01);
  [-1.2, -0.95, -0.7].forEach((x) => ball(0.07, M.white, dWeb, x, 0.82, 0.15));
  mesh(rbox(0.5, 0.7, 0.4, 0.1), M.navy, S6.g, 3.7, 0.35, 0.6);
  mesh(rbox(0.5, 0.5, 0.4, 0.1), M.navy, S6.g, -3.5, 0.25, 0.8);
  // one cloud, three strings: every device hangs off the same account
  const ropes = [
    [[-0.8, 5.0, -1.2], [-2.6, 4.7, -0.2], [-3.5, 2.95, 0.8]],
    [[0.2, 4.8, -1.3], [0.1, 3.8, -1.45], [0, 2.45, -1.5]],
    [[1.2, 5.0, -1.2], [2.9, 4.7, -0.2], [3.7, 2.85, 0.6]],
  ].map((pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
  ropes.forEach((c) => mesh(new THREE.TubeGeometry(c, 40, 0.07, 10, false), M.tomato, S6.g));
  const syncBeads = [];
  ropes.forEach((c, ri) => { for (let k = 0; k < 2; k++) syncBeads.push({ c, u: (k + ri * 0.33) / 2, m: ball(0.16, M.cream, S6.g, 0, 0, 0), dir: ri === 1 ? -1 : 1 }); });
  const lock = new THREE.Group(); S6.g.add(lock); lock.position.set(-1.0, 0, 2.7);
  mesh(rbox(1.2, 1.0, 0.55, 0.18), M.mint, lock, 0, 0.5, 0);
  mesh(new THREE.TorusGeometry(0.38, 0.1, 14, 30, Math.PI), M.navy, lock, 0, 1.0, 0);
  ball(0.1, M.navy, lock, 0, 0.55, 0.28);
  const cloud = new THREE.Group(); S6.g.add(cloud); cloud.position.set(0.2, 5.6, -1.2);
  [[0, 0, 0, 0.9], [0.9, -0.15, 0, 0.7], [-0.9, -0.2, 0, 0.65], [0.4, 0.45, -0.1, 0.65], [-0.4, 0.35, 0.1, 0.6]].forEach(([x, y, z, r]) => ball(r, M.white, cloud, x, y, z));
  const hopS = [new Spring(0, 160, 9), new Spring(0, 160, 9), new Spring(0, 160, 9)];
  let syncBoost = 0;
  clickable(cloud, S6, () => { hopS.forEach((s, k) => setTimeout(() => (s.v += 6), k * 150)); syncBoost = 2.5; });
  S6.update = (t, dt) => {
    syncBoost *= Math.pow(0.3, dt);
    syncBeads.forEach((B) => { B.u = (B.u + dt * (0.22 + syncBoost) * (REDUCE ? 0 : 1)) % 1; const u = B.dir > 0 ? B.u : 1 - B.u; B.m.position.copy(B.c.getPointAt(u)); });
    dPhone.position.y = 1.6 + Math.max(0, hopS[0].step(dt)) * 0.3; dLap.position.y = Math.max(0, hopS[1].step(dt)) * 0.3; dWeb.position.y = 1.75 + Math.max(0, hopS[2].step(dt)) * 0.3;
    cloud.position.y = 5.6 + (REDUCE ? 0 : Math.sin(t * 0.8) * 0.12); lock.rotation.y = REDUCE ? 0.3 : Math.sin(t * 0.7) * 0.4;
  };

  // ════════ 8 · keycaps ════════
  const S7 = station(8);
  function keycap(text, w, d, m, x, z, size, color) {
    const g = new THREE.Group(); S7.g.add(g); g.position.set(x, 0, z);
    mesh(rbox(w + 0.3, 0.5, d + 0.3, 0.16), M.navy, g, 0, 0.25, 0);
    const cap = new THREE.Group(); g.add(cap);
    mesh(rbox(w, 0.7, d, 0.28, 5), m, cap, 0, 0.85, 0);
    const L = label(text, { w: 512, h: 256, size, color });
    plate(L.tex, Math.min(w * 0.92, 2.6), Math.min(w * 0.92, 2.6) / 2, cap, 0, 1.205, 0, true);
    return { g, cap, s: new Spring(0, 260, 14) };
  }
  const plat = { win: keycap("Windows", 2.6, 2.6, M.sky, -3.1, 1.2, 88, CSS.navy), and: keycap("Android", 2.6, 2.6, M.mint, 0, 1.2, 88, CSS.navy), web: keycap("Web", 2.6, 2.6, M.lilac, 3.1, 1.2, 100, CSS.navy) };
  const combo = [keycap("Ctrl", 1.5, 1.5, M.cream, -2.6, -2.2, 80, CSS.navy), keycap("Alt", 1.5, 1.5, M.cream, -0.8, -2.2, 80, CSS.navy), keycap("Space", 3.4, 1.5, M.tomato, 1.9, -2.2, 80, "#fff")];
  let curTab = "win";
  Object.keys(plat).forEach((k) => clickable(plat[k].g, S7, () => { plat[k].s.v -= 4; if (FC.selectTab) FC.selectTab(k); else curTab = k; }));
  combo.forEach((c) => clickable(c.g, S7, () => { c.s.v -= 5; }));
  let comboT = 0;
  S7.update = (t, dt, near) => {
    Object.keys(plat).forEach((k) => { const P = plat[k]; P.s.t = k === curTab ? -0.22 : 0; P.cap.position.y = P.s.step(dt); });
    if (near > 0.3 && !REDUCE) comboT += dt;
    const ph = comboT % 3.2;
    combo.forEach((c, k) => { c.s.t = ph > 0.4 + k * 0.25 && ph < 1.6 ? -0.26 : 0; c.cap.position.y = c.s.step(dt); });
  };

  // ════════ 9 · the wind-up finale ════════
  const S8 = station(9);
  mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.36, 64), M.mint, S8.g, 0.4, 0.18, 0);
  const buddy = new THREE.Group(); S8.g.add(buddy); buddy.position.set(0.4, 0.36, 0); buddy.rotation.y = -0.25;
  const bod = new THREE.Group(); buddy.add(bod);
  mesh(rbox(3.0, 3.0, 3.0, 0.62, 6), M.cream, bod, 0, 2.0, 0);
  const face = canvasTex(512, 512, (g, w, h) => {
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.font = "330px " + DISPLAY;
    g.fillStyle = CSS.tomato; g.fillText("f", w / 2 - 40, h / 2 + 120);
    g.fillStyle = CSS.navy; g.beginPath(); g.arc(w / 2 + 70, h / 2 + 96, 32, 0, Math.PI * 2); g.fill();
  });
  plate(face.tex, 2.3, 2.3, bod, 0, 2.0, 1.512);
  const feet = [-0.72, 0.72].map((x) => mesh(rbox(0.95, 0.5, 1.4, 0.2), M.navy, buddy, x, 0.25, 0.25));
  const crank = new THREE.Group(); bod.add(crank); crank.position.set(0, 3.5, 0);
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 16), M.amber, crank, 0, 0.3, 0);
  [-0.5, 0.5].forEach((x) => mesh(new THREE.TorusGeometry(0.42, 0.14, 14, 32), M.amber, crank, x, 0.95, 0));
  ball(0.2, M.amber, crank, 0, 0.95, 0);
  const CONF = [M.tomato, M.sky, M.mint, M.lilac, M.white, M.amber];
  const bits = [];
  for (let k = 0; k < 34; k++) {
    const r = 0.13 + (k % 4) * 0.035, a = k * 2.399, rad = 4.0 + ((k * 37) % 23) / 9;
    const rest = new THREE.Vector3(0.4 + Math.cos(a) * rad, r, Math.sin(a) * rad * 0.8);
    bits.push({ r, rest, m: ball(r, CONF[k % CONF.length], S8.g, rest.x, rest.y, rest.z), v: new THREE.Vector3(), live: false });
  }
  let wind = 0, crankA = 0, greeted = false;
  function windUp() {
    wind = 3.2;
    if (REDUCE) return;
    bits.forEach((b, k) => {
      const a = k * 2.399 + Math.random() * 0.4;
      b.m.position.set(0.4 + Math.cos(a) * 0.6, 4.2, Math.sin(a) * 0.6);
      b.v.set(Math.cos(a) * (2.5 + Math.random() * 3), 9 + Math.random() * 5, Math.sin(a) * (2 + Math.random() * 2.5));
      b.live = true;
    });
  }
  clickable(buddy, S8, windUp);
  S8.update = (t, dt, near) => {
    if (near > 0.85 && !greeted) { greeted = true; windUp(); }
    if (near < 0.2) greeted = false;
    wind = Math.max(0, wind - dt);
    const w = Math.min(1, wind);
    crankA += dt * (REDUCE ? 0 : 0.7 + w * 9);
    crank.rotation.y = crankA;
    const step = REDUCE ? 0 : t * 9;
    bod.position.y = REDUCE ? 0 : Math.abs(Math.sin(step)) * 0.32 * w + Math.sin(t * 2) * 0.03;
    bod.rotation.z = Math.sin(step) * 0.07 * w;
    feet.forEach((f, k) => { f.position.y = 0.25 + Math.max(0, Math.sin(step + k * Math.PI)) * 0.22 * w; });
    buddy.rotation.y = -0.25 + (REDUCE ? 0 : Math.sin(t * 0.5) * 0.12 + w * Math.sin(t * 3) * 0.15);
    bits.forEach((b) => {
      if (!b.live) return;
      b.v.y -= 24 * dt; b.m.position.addScaledVector(b.v, dt);
      const P = b.m.position, onStage = Math.hypot(P.x - 0.4, P.z) < 3.4, floorY = (onStage ? 0.36 : 0) + b.r;
      if (P.y < floorY) { P.y = floorY; b.v.y *= -0.42; b.v.x *= 0.7; b.v.z *= 0.7; if (Math.abs(b.v.y) < 0.8) { b.v.y = 0; if (b.v.lengthSq() < 0.05) b.live = false; } }
    });
  };

  // ════════ events from the demos ════════
  addEventListener("fc:demo", (e) => {
    const d = e.detail || {};
    if (d.widget === "chat") {
      if (d.type === "model") selectModel(d.model);
      if (d.type === "send") popBubble(true);
      if (d.type === "done") popBubble(false);
      readChat();
    }
    if (d.widget === "tone" && d.type === "tone") curStyle = d.style;
    if (d.widget === "gateway") onGateway(d);
    if (d.widget === "code") onCode(d);
    if (d.widget === "hands") { if (d.type === "listen") hands = d.on ? "listen" : "idle"; if (d.type === "answer") hands = "answer"; if (d.type === "done") hands = "idle"; }
    if (d.widget === "link" && d.type === "synced") { hopS.forEach((s, k) => setTimeout(() => (s.v += 6), k * 150)); syncBoost = 2.5; }
    if (REDUCE) render();
  });
  addEventListener("fc:tab", (e) => { curTab = e.detail; if (REDUCE) render(); });

  // ════════ camera ════════
  const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
  // per station: [look offset x, y, z], [camera offset from look], fov — desktop and mobile
  const VIEW_D = [
    [[-5.0, 2.1, 0], [0, 3.6, 18], 36], [[-3.2, 2.0, 0], [0, 4.8, 18.5], 36], [[-3.6, 1.9, 0], [0, 4.6, 19], 36], [[-4.4, 1.0, -0.6], [0, 7.0, 18], 38], [[-4.4, 2.0, 0], [0, 3.8, 19], 38],
    [[-3.6, -0.6, 0], [0, 8.5, 23], 38], [[-4.0, 2.7, 0], [0, 3.2, 15], 36], [[-5.6, 2.4, 0], [0, 5.0, 20], 38], [[-6.6, 0.4, 0], [0, 10.5, 19.5], 38],
    [[-4.4, 2.2, 0], [0, 4.2, 17], 36],
  ];
  const VIEW_M = [
    [[0, -1.0, 0], [0, 4.2, 25], 44], [[0.6, -0.6, 0], [0, 4.4, 25], 44], [[0.7, -1.0, 0], [0, 4.6, 27], 46], [[0.4, -1.8, 0], [0, 9, 24], 46], [[0, -1.2, 0], [0, 5.0, 31], 46],
    [[2.8, -2.4, 0], [0, 10, 33], 46], [[0, -0.4, 0], [0, 3.6, 24], 44], [[0.1, -0.6, 0], [0, 5.5, 29], 46], [[0, -1.4, 0], [0, 11, 26], 46],
    [[0.4, -1.7, 0], [0, 4.4, 26], 44],
  ];
  const look = new THREE.Vector3(), pos = new THREE.Vector3(), lookA = new THREE.Vector3(), posA = new THREE.Vector3(), lookB = new THREE.Vector3(), posB = new THREE.Vector3();
  function viewOf(i, outL, outP) {
    const V = (mobile ? VIEW_M : VIEW_D)[i];
    outL.set(i * GAP + V[0][0], V[0][1], V[0][2]); outP.copy(outL).add(new THREE.Vector3(...V[1]));
    if (!mobile && camera.aspect < 1.3) { outP.sub(outL).multiplyScalar(1.18).add(outL); }
    return V[2];
  }
  const camL = new THREE.Vector3(), camP = new THREE.Vector3(); let camFov = 36, first = true;
  function placeCamera(dt, t) {
    const p = Math.max(0, Math.min(N - 1, FC.p || 0));
    const i = Math.floor(p), f = p - i, j = Math.min(N - 1, i + 1);
    const fa = viewOf(i, lookA, posA), fb = viewOf(j, lookB, posB);
    const e = smooth(0.18, 0.82, f);
    look.lerpVectors(lookA, lookB, e); pos.lerpVectors(posA, posB, e);
    pos.y += Math.sin(Math.PI * e) * 3.2;
    const fov = fa + (fb - fa) * e;
    if (!REDUCE) { pos.x += FC.mx * 0.9; pos.y += FC.my * 0.6; }
    const k = first || REDUCE ? 1 : 1 - Math.pow(0.0008, dt);
    first = false;
    camL.lerp(look, k); camP.lerp(pos, k); camFov += (fov - camFov) * k;
    camera.position.copy(camP); camera.lookAt(camL); camera.fov = camFov; camera.updateProjectionMatrix();
    const focusX = Math.min(GAP * (N - 1), Math.max(0, p * GAP));
    sun.position.set(focusX - 7, 18, 12); sun.target.position.set(focusX, 0, 0);
    return p;
  }

  // ════════ picking ════════
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hover = null;
  function pick(e) {
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = FC.p || 0;
    const live = clickables.filter((o) => Math.abs(o.userData.hit.st.i - p) < 0.6);
    const hit = ray.intersectObjects(live, false)[0];
    return hit ? hit.object.userData.hit : null;
  }
  canvas.addEventListener("pointermove", (e) => {
    const h = pick(e);
    canvas.style.cursor = h ? "pointer" : "";
    if (h && (!hover || hover.root !== h.root) && h.onHover) h.onHover();
    hover = h;
  });
  canvas.addEventListener("click", (e) => { const h = pick(e); if (h && h.onClick) { h.onClick(); if (REDUCE) render(); } });

  // ════════ loop ════════
  function resize() {
    mobile = innerWidth <= 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    first = true; if (REDUCE) render();
  }
  addEventListener("resize", resize);
  if (document.fonts) document.fonts.ready.then(() => { redraws.forEach((d) => d()); readChat(); if (REDUCE) render(); });
  const clock = { t: 0, last: performance.now() };
  function render() {
    const now = performance.now(), dt = Math.min(0.05, (now - clock.last) / 1000); clock.last = now;
    clock.t += REDUCE ? 0 : dt;
    const p = placeCamera(dt, clock.t);
    stations.forEach((st) => {
      const near = Math.max(0, 1 - Math.abs(p - st.i));
      const vis = Math.abs(p - st.i) < 1.08;
      st.g.visible = vis;
      if (vis) st.update(clock.t, REDUCE ? 1 : dt, near);
    });
    renderer.render(scene, camera);
  }
  resize();
  layoutBricks();
  if (REDUCE) {
    for (let k = 0; k < 3; k++) render();
    addEventListener("fc:scroll", render);
  } else {
    (function loop() { render(); requestAnimationFrame(loop); })();
  }
}
