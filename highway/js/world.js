// FastClaude 3D world: a long-exposure highway at blue hour. The camera rides one reply,
// from app launch to the first word, then pulls up to see the whole route as one photograph.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const FC = window.FC || (window.FC = { p: 0, vel: 0 });
const REDUCE = !!window.FC_REDUCE;
const canvas = document.getElementById("gl");

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch { return false; }
}
if (!webglOK()) document.documentElement.classList.add("no-gl");
else start().catch((e) => { console.error(e); document.documentElement.classList.add("no-gl"); });

async function start() {
  const COL = { dusk: 0x0A1A2B, horizon: 0x1C3A55, tail: 0xFF3B5C, head: 0xFFF1D6, fog: 0x8FA7BC };
  const SMALL = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 760;
  let MOBILE = innerWidth < 760;

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const road = (z, out = new THREE.Vector3()) => out.set(2.2 * Math.sin(z * 0.021), 0.5 * Math.sin(z * 0.017 + 1.0), z);
  const R = (z, dx = 0, dy = 0) => road(z).add(new THREE.Vector3(dx, dy, 0));
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ── renderer ─────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  const DPR = Math.min(window.devicePixelRatio || 1, SMALL ? 1.5 : 1.75);
  renderer.setPixelRatio(DPR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1200);
  scene.add(camera);

  const shared = { uTime: { value: 0 }, uBoost: { value: 0 }, uWiden: { value: 0 } };

  // ── sky: blue hour, with a tail-light glow on the horizon ──
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x050F1D) }, uMid: { value: new THREE.Color(COL.dusk) },
      uHor: { value: new THREE.Color(0x24506F) }, uGlow: { value: new THREE.Color(0x8A2444) }, uLow: { value: new THREE.Color(0x03080E) },
    },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; uniform vec3 uTop, uMid, uHor, uGlow, uLow;
      void main(){
        float h = vP.y;
        vec3 c = mix(uHor, uMid, smoothstep(-0.03, 0.22, h));
        c = mix(c, uTop, smoothstep(0.22, 0.85, h));
        c += uGlow * exp(-abs(h + 0.01) * 22.0) * 0.6;
        c = mix(c, uLow, smoothstep(-0.03, -0.25, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);

  // environment for the chrome: the same sky plus head- and tail-light strips
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), skyMat));
    const box = new THREE.BoxGeometry(1, 1, 1);
    const strip = (c, k, p, s) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); m.scale.set(...s); env.add(m); };
    strip(COL.head, 7, [-18, 22, 14], [44, 1.6, 2.4]);
    strip(COL.head, 4, [0, 34, -8], [18, 1, 18]);
    strip(COL.tail, 6, [30, 2, -8], [2.2, 2.2, 60]);
    strip(COL.tail, 4, [-32, -4, -20], [1.6, 14, 1.6]);
    strip(COL.head, 3, [10, -6, 30], [30, 1, 1.4]);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.035, 0.1, 100).texture;
    pm.dispose();
  }
  const key = new THREE.DirectionalLight(COL.head, 2.4); key.position.set(-6, 9, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(COL.tail, 1.6); rim.position.set(8, -2, -6); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0x5D7A99, 0x0A0F18, 0.5));

  // ── soft round sprite ───────────────────────────────────
  const dot = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  // ── the highway: road ribbon, six light lanes, barrier lights, the city below ──
  const Z0 = 60, Z1 = -700;
  {
    const seg = 640, pos = [], idx = [], uv = [];
    for (let i = 0; i <= seg; i++) {
      const z = lerp(Z0, Z1, i / seg), c = road(z);
      pos.push(c.x - 4.2, c.y - 1.34, z, c.x + 4.2, c.y - 1.34, z);
      uv.push(0, i / seg, 1, i / seg);
      if (i < seg) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const roadMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0B1724, roughness: 0.42, metalness: 0.65, envMapIntensity: 0.55 }));
    scene.add(roadMesh);
  }

  const laneVS = `uniform float uWiden; varying vec2 vUv; varying float vDepth;
    void main(){ vUv = uv; float d0 = -(modelViewMatrix * vec4(position, 1.0)).z; vec3 p = position + normal * uWiden * d0 * 0.0019; vec4 mv = modelViewMatrix * vec4(p, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
  const laneFS = `uniform float uTime, uDir, uSpeed, uSeed, uBoost, uLen; uniform vec3 uColor; varying vec2 vUv; varying float vDepth;
    void main(){
      float ph = vUv.x * uLen / 7.0 + uDir * uTime * uSpeed + uSeed;
      float f = fract(ph); if (uDir < 0.0) f = 1.0 - f;
      float car = smoothstep(0.0, 0.035, f) * (1.0 - smoothstep(0.035, 0.6, f));
      car *= step(0.3, fract(sin(floor(ph) * 91.7 + uSeed * 13.1) * 4375.85));
      float a = 0.3 + car * (1.6 + uBoost * 1.2);
      float fade = mix(1.0 - smoothstep(50.0, 170.0, vDepth), 1.0, clamp(uBoost, 0.0, 1.0));
      gl_FragColor = vec4(uColor * a * fade, 1.0);
    }`;
  const lanes = [];
  const laneDefs = [[-2.9, 0, 1.0], [-2.15, 0, 1.25], [-1.4, 0, 0.85], [1.4, 1, 0.9], [2.15, 1, 1.15], [2.9, 1, 0.75]];
  laneDefs.forEach(([dx, red, sp], i) => {
    const pts = []; for (let z = Z0; z >= Z1; z -= 5) { const c = road(z); pts.push(new THREE.Vector3(c.x + dx, c.y - 1.22, z)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: shared.uTime, uBoost: shared.uBoost, uWiden: shared.uWiden,
        uColor: { value: new THREE.Color(red ? COL.tail : COL.head).multiplyScalar(red ? 1.25 : 1.0) },
        uDir: { value: red ? -1 : 1 }, uSpeed: { value: sp * 2.4 }, uSeed: { value: i * 1.37 }, uLen: { value: Z0 - Z1 },
      },
      vertexShader: laneVS, fragmentShader: laneFS,
    });
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 1500, 0.032, 5, false), mat);
    m.frustumCulled = false; scene.add(m); lanes.push(m);
  });

  function pointsLayer(list, size, opacity) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list.flatMap((o) => o.p), 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(list.flatMap((o) => o.c), 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    m.frustumCulled = false; scene.add(m); return m;
  }
  const warm = new THREE.Color(0xFFD9A8), white = new THREE.Color(COL.head), red = new THREE.Color(COL.tail);
  { // barrier lights along both edges
    const L = [];
    for (let z = Z0; z >= Z1; z -= 2.6) {
      const c = road(z), k = Math.abs(Math.round(z / 2.6)) % 6 === 0;
      L.push({ p: [c.x - 4.1, c.y - 0.95, z], c: (k ? red : warm).toArray().map((v) => v * 0.9) });
      L.push({ p: [c.x + 4.1, c.y - 0.95, z], c: (k ? red : warm).toArray().map((v) => v * 0.9) });
    }
    pointsLayer(L, 0.32, 0.85);
  }
  { // the city below, seen best from the overview
    const L = [], n = SMALL ? 3000 : 8000;
    for (let i = 0; i < n; i++) {
      const z = lerp(Z0 + 40, Z1 - 60, Math.random()), c = road(z);
      let x = (Math.random() - 0.5) * 300; if (Math.abs(x - c.x) < 9) x += Math.sign(x - c.x || 1) * 9;
      const r = Math.random(), col = r < 0.08 ? red : r < 0.22 ? white : warm, k = 0.25 + Math.random() * 0.55;
      L.push({ p: [x, -9 - Math.random() * 3, z], c: col.toArray().map((v) => v * k) });
    }
    pointsLayer(L, 0.75, 0.9);
  }

  // ── light streaks in camera space: dust at rest, hyperspace at speed ──
  const streak = (() => {
    const n = SMALL ? 520 : 1400;
    const corner = [], start = [], rnd = [], idx = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 1.8 + Math.pow(Math.random(), 0.7) * 16;
      const s = [Math.cos(a) * r, Math.sin(a) * r * 0.75, Math.random() * 150], q = [Math.random(), Math.random() < 0.3 ? 1 : 0];
      for (const [cx, cy] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { corner.push(cx, cy, 0); start.push(...s); rnd.push(...q); }
      const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(corner, 3));
    g.setAttribute("aStart", new THREE.Float32BufferAttribute(start, 3));
    g.setAttribute("aRnd", new THREE.Float32BufferAttribute(rnd, 2));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uTravel: { value: 0 }, uLen: { value: 0.2 }, uHead: { value: new THREE.Color(COL.head) }, uTail: { value: new THREE.Color(COL.tail) }, uGain: { value: 0.6 } },
      vertexShader: `attribute vec3 aStart; attribute vec2 aRnd; uniform float uTravel, uLen; varying float vA, vAlong, vRed;
        void main(){
          float z = -152.0 + mod(aStart.z + uTravel * (0.6 + aRnd.x), 150.0);
          float L = uLen * (0.6 + aRnd.x);
          vec2 xy = aStart.xy; vec2 t = normalize(vec2(-xy.y, xy.x));
          float w = 0.012 + aRnd.x * 0.012;
          vec3 p = vec3(xy + t * position.x * w, z - position.y * L);
          vA = smoothstep(-152.0, -95.0, z) * (1.0 - smoothstep(-5.0, -1.5, z));
          vAlong = position.y; vRed = aRnd.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uHead, uTail; uniform float uGain; varying float vA, vAlong, vRed;
        void main(){ vec3 c = mix(uHead, uTail * 1.3, vRed); float k = vA * pow(1.0 - vAlong, 1.6) * uGain; gl_FragColor = vec4(c * k, 1.0); }`,
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; camera.add(m);
    return mat;
  })();

  // ── 0 · voxel numerals "0.39" ────────────────────────────
  const vox = await (async () => {
    try { await Promise.race([document.fonts.load('800 200px "Anybody"'), new Promise((r) => setTimeout(r, 2500))]); } catch {}
    const cw = 1100, ch = 360, step = SMALL ? 9 : 6;
    const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
    const g = cv.getContext("2d", { willReadFrequently: true });
    let fs = 300;
    const setFont = () => { g.font = `800 expanded ${fs}px "Anybody", "Arial Black", sans-serif`; try { g.fontStretch = "expanded"; } catch {} };
    setFont(); while (g.measureText("0.39").width > cw * 0.92 && fs > 120) { fs -= 10; setFont(); }
    const tw = g.measureText("0.39").width, x0 = cw / 2 - tw / 2, dotA = x0 + g.measureText("0").width, dotB = x0 + g.measureText("0.").width;
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("0.39", cw / 2, ch / 2 + fs * 0.04);
    const data = g.getImageData(0, 0, cw, ch).data, pts = [];
    let minX = 1e9, maxX = -1e9;
    for (let y = 0; y < ch; y += step) for (let x = 0; x < cw; x += step) if (data[(y * cw + x) * 4 + 3] > 140) { pts.push([x, y]); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
    const sc = 6.6 / Math.max(1, maxX - minX), cx = (minX + maxX) / 2, size = step * sc * 0.9;
    const layers = SMALL ? 2 : 3, n = pts.length * layers;
    const geo = new THREE.BoxGeometry(size, size, size * 1.05);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.78, roughness: 0.3, envMapIntensity: 2.4 });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const home = new Float32Array(n * 3), rnd = new Float32Array(n * 4), push = new Float32Array(n), base = [];
    const steel = new THREE.Color(0xD5E0EA), hot = new THREE.Color(COL.tail);
    let k = 0;
    for (let l = 0; l < layers; l++) for (const [x, y] of pts) {
      home[k * 3] = (x - cx) * sc; home[k * 3 + 1] = (ch / 2 - y) * sc; home[k * 3 + 2] = -l * size * 1.2;
      rnd[k * 4] = Math.random(); rnd[k * 4 + 1] = Math.random(); rnd[k * 4 + 2] = Math.random(); rnd[k * 4 + 3] = Math.random();
      const shade = [1, 0.5, 0.3][l];
      const c = (x >= dotA - step && x <= dotB + step ? hot.clone().multiplyScalar(1.6) : steel.clone().multiplyScalar(0.92 + rnd[k * 4] * 0.2)).multiplyScalar(shade);
      base.push(c); mesh.setColorAt(k, c); k++;
    }
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const group = new THREE.Group(); group.add(mesh); scene.add(group);
    const under = new THREE.PointLight(COL.tail, 30, 9, 1.6); under.position.set(0, -1.8, 1.6); group.add(under);
    return { group, mesh, home, rnd, push, base, n, size };
  })();

  // ── 1 · gates (DNS, TCP, TLS) inside a tunnel of thin rings ──
  const gates = [], tunnel = new THREE.Group(); scene.add(tunnel);
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x223447, metalness: 0.9, roughness: 0.28, emissive: new THREE.Color(COL.head), emissiveIntensity: 0.12 });
  for (let gi = 0; gi < 3; gi++) {
    const grp = new THREE.Group(), segs = [];
    for (let s = 0; s < 6; s++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.07, 10, 40, Math.PI / 3 - 0.2), gateMat);
      const holder = new THREE.Group(); holder.rotation.z = s * Math.PI / 3 + 0.1; holder.add(m); grp.add(holder); segs.push(m);
    }
    const glow = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.01, 6, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(gi === 2 ? COL.tail : COL.head).multiplyScalar(1.15), transparent: true, opacity: 0.9 }));
    grp.add(glow); tunnel.add(grp); gates.push({ grp, segs, glow, z: -27 - gi * 7.5 });
  }
  const tunnelRings = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.01, 6, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.head).multiplyScalar(0.8), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    tunnel.add(m); tunnelRings.push({ m, z: -19 - i * 2.8 });
  }

  // ── 2 · the conversation monolith, read into the cache ───
  const mono = (() => {
    const cols = SMALL ? 22 : 30, rows = SMALL ? 14 : 18, n = cols * rows;
    const w = 0.2, h = 0.12, gx = 0.045, gy = 0.05;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, h, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const cold = new THREE.Color(0x1F4766), warmC = new THREE.Color(COL.head).multiplyScalar(0.36), redC = new THREE.Color(COL.tail).multiplyScalar(1.5);
    const W = cols * (w + gx), H = rows * (h + gy), m4 = new THREE.Matrix4(), jit = new Float32Array(n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      m4.makeTranslation(c * (w + gx) - W / 2 + w / 2, H / 2 - r * (h + gy) - h / 2, 0);
      mesh.setMatrixAt(i, m4); mesh.setColorAt(i, cold); jit[i] = Math.random();
    }
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const group = new THREE.Group(); group.add(mesh);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.04, H + 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.tail).multiplyScalar(2.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    bar.position.z = 0.06; group.add(bar);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W + 0.3, H + 0.3)), new THREE.LineBasicMaterial({ color: new THREE.Color(COL.head).multiplyScalar(0.6), transparent: true, opacity: 0.5 }));
    group.add(frame);
    scene.add(group);
    return { group, mesh, cols, rows, n, cold, warmC, redC, jit, bar, W, H, tmpC: new THREE.Color() };
  })();

  // ── 3 · the request packet and its shockwave ─────────────
  const packet = (() => {
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.7, 6, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.head).multiplyScalar(4) }));
    core.rotation.x = Math.PI / 2; group.add(core);
    const trailMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(COL.tail).multiplyScalar(2.4) } },
      vertexShader: "varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uC; varying float vY; void main(){ gl_FragColor = vec4(uC * pow(vY, 2.2), 1.0); }",
    });
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.0, 7, 12, 1, true), trailMat);
    trail.rotation.x = -Math.PI / 2; trail.position.z = 3.8; group.add(trail);
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.0, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(COL.tail).multiplyScalar(1.6), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(group); scene.add(wave);
    return { group, wave };
  })();

  // ── 4 · sequenced "rabbit" lights down the centre: the fast lane ──
  const rabbit = (() => {
    const n = 30, mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const z = -118 - i * 2.4; road(z, tmp); m4.makeTranslation(tmp.x, tmp.y - 1.15, z); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, new THREE.Color(0)); }
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
    return { mesh, n, c: new THREE.Color() };
  })();

  // ── 5 · first word: the answer streams in as words ───────
  const WORDS = "Connection open. Cache warm. Here is your first word, and the rest is streaming in.".split(" ");
  const words = (() => {
    const group = new THREE.Group(); scene.add(group);
    const items = [];
    const maxW = SMALL ? 3.4 : 4.6, lineH = 0.62, sp = 0.13;
    let x = 0, y = 0;
    WORDS.forEach((w, i) => {
      const c = document.createElement("canvas"), g = c.getContext("2d");
      const font = `${i < 2 ? 700 : 600} 64px "Instrument Sans", system-ui, sans-serif`;
      g.font = font; const tw = Math.ceil(g.measureText(w).width) + 24;
      c.width = tw; c.height = 96; g.font = font; g.textBaseline = "middle";
      g.fillStyle = i === 0 ? "#FF3B5C" : "#FFF1D6"; g.fillText(w, 12, 50);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(0.82, 0.82, 0.82), transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(mat), ww = (tw / 96) * 0.5;
      s.scale.set(ww, 0.5, 1);
      if (x + ww > maxW && x > 0) { x = 0; y -= lineH; }
      const target = new THREE.Vector3(x + ww / 2, y, 0); x += ww + sp;
      group.add(s); items.push({ s, mat, target, ww });
    });
    const totalH = -y; items.forEach((it) => { it.target.x -= maxW / 2; it.target.y += totalH / 2; });
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(COL.head).multiplyScalar(3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    flash.scale.set(1.6, 1.6, 1); group.add(flash);
    const origin = new THREE.Vector3(-maxW / 2 - 0.6, -totalH / 2 - 0.4, -1.5);
    flash.position.copy(origin);
    return { group, items, flash, origin };
  })();

  // ── 6 · models: the gateway gantry, where one road splits into three exits ──
  // Every request comes up the same road. The gateway sends it down the exit of the model that
  // answers (the widget's groups: 0 Claude, 1 GPT, 2 o-series and Codex). With Force on, barrier
  // arms close every exit but the default's. The ramps stay in the overview's long exposure.
  const GZ = -224;
  const gw = (() => {
    const group = new THREE.Group(); road(GZ, group.position); scene.add(group);
    const o = group.position.clone();
    const along = (d, dx = 0, dy = 0) => { const a = road(GZ - d); return new THREE.Vector3(a.x - o.x + dx, a.y - o.y + dy, -d); };
    const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    const COLS = [0xFFB547, 0x7CC8FF, 0x6BE3A8].map((h) => new THREE.Color(h));
    const LANE = [-2.9, 0, 2.9], SURF = -1.34, BEAM = 6.3, Y0 = -1.12;
    const metal = new THREE.MeshStandardMaterial({ color: 0x1B2836, metalness: 0.85, roughness: 0.35, envMapIntensity: 1.1, transparent: true }); metal.userData.near = true;
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x08111B, roughness: 0.8, metalness: 0.2, envMapIntensity: 0.3, side: THREE.DoubleSide, transparent: true });
    const fades = [metal, deckMat];
    const box = (w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); b.position.set(x, y, z); group.add(b); return b; };
    const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const panel = (tex, w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.5, 0.5, 0.5), transparent: true })); m.material.userData.near = true; fades.push(m.material); m.position.set(x, y, 0.05); group.add(m); box(w + 0.06, h + 0.06, 0.06, x, y, 0); return m; };

    // the gantry: two posts, two beams, the GATEWAY plate on top and one exit sign per lane
    for (const x of [-4.8, 4.8]) box(0.24, BEAM + 0.75 - SURF, 0.24, x, (BEAM + 0.75 + SURF) / 2, -0.15);
    box(9.85, 0.16, 0.16, 0, BEAM, -0.15); box(9.85, 0.16, 0.16, 0, BEAM + 0.62, -0.15);
    const plate = panel(canvasTex(512, 112, (g, w, h) => {
      g.fillStyle = "#0C1724"; rr(g, 0, 0, w, h, 14); g.fill();
      g.strokeStyle = "rgba(255,241,214,.85)"; g.lineWidth = 4; rr(g, 7, 7, w - 14, h - 14, 9); g.stroke();
      g.fillStyle = "#FF3B5C"; g.beginPath(); g.arc(48, h / 2, 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#FFF1D6"; g.font = `800 expanded 60px "Anybody", "Arial Black", sans-serif`;
      try { g.fontStretch = "expanded"; g.letterSpacing = "6px"; } catch {}
      let fs = 60; const f = () => { g.font = `800 expanded ${fs}px "Anybody", "Arial Black", sans-serif`; };
      while (g.measureText("GATEWAY").width > w - 120 && fs > 30) { fs -= 2; f(); }
      g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("GATEWAY", 74 + (w - 96 - g.measureText("GATEWAY").width) / 2, h / 2 + 3);
    }), 3.3, 0.72, 0, BEAM + 1.05);
    const arrow = (g, x, y, sz, ang) => {
      g.save(); g.translate(x, y); g.rotate(ang); g.beginPath();
      g.moveTo(0, -sz); g.lineTo(sz * 0.66, -sz * 0.18); g.lineTo(sz * 0.21, -sz * 0.18); g.lineTo(sz * 0.21, sz);
      g.lineTo(-sz * 0.21, sz); g.lineTo(-sz * 0.21, -sz * 0.18); g.lineTo(-sz * 0.66, -sz * 0.18); g.closePath(); g.fill(); g.restore();
    };
    const EXITS = [{ name: "Claude", sub: "Anthropic", ang: -0.7 }, { name: "GPT", sub: "OpenAI", ang: 0 }, { name: "o3 · Codex", sub: "OpenAI reasoning · code", ang: 0.7 }];
    const ex = EXITS.map((E, i) => {
      const tex = canvasTex(512, 200, (g, w, h) => {
        g.fillStyle = "#0A5A3A"; rr(g, 0, 0, w, h, 20); g.fill();
        g.strokeStyle = "#F2F5F2"; g.lineWidth = 6; rr(g, 10, 10, w - 20, h - 20, 13); g.stroke();
        g.fillStyle = "#" + COLS[i].getHexString(); rr(g, 30, 30, 78, 12, 6); g.fill();
        g.fillStyle = "#F2F5F2"; arrow(g, w - 74, h / 2 + 4, 46, E.ang);
        let fs = 80; const f = () => `600 ${fs}px "Instrument Sans", system-ui, sans-serif`; g.font = f();
        while (g.measureText(E.name).width > w - 180 && fs > 36) { fs -= 4; g.font = f(); }
        g.textBaseline = "alphabetic"; g.fillText(E.name, 30, 122);
        g.font = `500 21px "Martian Mono", Consolas, monospace`; g.fillStyle = "rgba(242,245,242,.78)"; g.fillText(E.sub.toUpperCase(), 32, 166);
      });
      return { sign: panel(tex, 2.75, 1.07, LANE[i], BEAM - 0.62), col: COLS[i], lit: i === 0 ? 1 : 0.3, armA: 1.32, mats: [] };
    });

    // the exits: a flyover rising left then over the road (Claude), straight on (GPT), a ramp dropping right (o3 · Codex)
    const curves = [
      new THREE.CatmullRomCurve3([[-2.9, Y0, 0], [-4.2, -0.85, -6], [-6.4, 1.0, -13], [-6.6, 4.0, -21], [-3, 6.8, -28], [5, 7.8, -33], [17, 8.0, -37], [30, 7.7, -40]].map(V)),
      new THREE.CatmullRomCurve3([0, 6, 12, 20, 30, 42, 56, 72].map((d) => along(d, 0, Y0))),
      new THREE.CatmullRomCurve3([[2.9, Y0, 0], [3.6, Y0 - 0.1, -5], [5.2, -1.7, -11], [9, -2.9, -17], [16, -4.3, -22], [27, -5.4, -26]].map(V)),
    ];
    const incoming = LANE.map((x) => new THREE.CatmullRomCurve3([-14, -9, -4, 0].map((d) => along(d, x, Y0))));
    const side = (curve, t, out) => { const tg = curve.getTangentAt(t); return out.set(-tg.z, 0, tg.x).normalize(); };
    const exitFS = `uniform float uTime, uOn, uBoost, uSeed, uLen; uniform vec3 uColor; varying vec2 vUv; varying float vDepth;
      void main(){
        float ph = vUv.x * uLen / 4.5 - uTime * 1.6 + uSeed;
        float f = fract(ph);
        float car = smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(0.04, 0.5, f));
        car *= step(0.35, fract(sin(floor(ph) * 57.3 + uSeed * 7.1) * 4375.85));
        float a = (0.2 + car * 1.9) * uOn;
        float ends = smoothstep(0.0, 0.03, vUv.x) * (1.0 - smoothstep(0.8, 1.0, vUv.x));
        float fade = mix(1.0 - smoothstep(70.0, 190.0, vDepth), 1.0, clamp(uBoost, 0.0, 1.0));
        gl_FragColor = vec4(uColor * a * ends * fade, 1.0);
      }`;
    curves.forEach((curve, i) => {
      const N = 120, pts = curve.getSpacedPoints(N), len = curve.getLength();
      [-0.5, 0, 0.5].forEach((off, li) => {
        const op = pts.map((pt, j) => pt.clone().add(side(curve, j / N, tmp2).multiplyScalar(off)));
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: { uTime: shared.uTime, uBoost: shared.uBoost, uWiden: shared.uWiden, uOn: { value: 0.3 }, uSeed: { value: i * 2.3 + li * 0.71 }, uLen: { value: len }, uColor: { value: COLS[i].clone().multiplyScalar(1.3) } },
          vertexShader: laneVS, fragmentShader: exitFS,
        });
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(op), 360, 0.036, 5, false), mat);
        m.frustumCulled = false; group.add(m); ex[i].mats.push(mat);
      });
    });
    // ramp decks, their barrier lights and piers (the straight exit is the highway itself)
    const L = [];
    for (const i of [0, 2]) {
      const c = curves[i], n = 150, pos = [], idx = [];
      for (let j = 0; j <= n; j++) {
        const t = 0.1 + 0.9 * j / n, pt = c.getPointAt(t), sd = side(c, t, tmp2);
        pos.push(pt.x - sd.x * 1.3, pt.y - 0.12, pt.z - sd.z * 1.3, pt.x + sd.x * 1.3, pt.y - 0.12, pt.z + sd.z * 1.3);
        if (j < n) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      group.add(new THREE.Mesh(g, deckMat));
      const k = Math.floor(c.getLength() / 1.3);
      for (let j = 0; j <= k; j++) { const t = 0.1 + 0.88 * j / k, pt = c.getPointAt(t), sd = side(c, t, tmp2); for (const sg of [-1.35, 1.35]) L.push(pt.x + sd.x * sg, pt.y + 0.1, pt.z + sd.z * sg); }
      for (const t of i === 0 ? [0.4, 0.58, 0.76, 0.93] : [0.55, 0.8]) {
        const pt = c.getPointAt(t), h = pt.y + 10.5, m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, h, 12), metal);
        m.position.set(pt.x, pt.y - 0.25 - h / 2, pt.z); group.add(m);
      }
    }
    {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(L, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.3, map: dot, color: warm.clone().multiplyScalar(0.9), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
      pts.frustumCulled = false; group.add(pts); fades.push(pts.material); pts.material.userData.max = 0.85;
    }
    // Force: a barrier arm across each exit lane, just past the gantry
    const stripes = canvasTex(256, 16, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#FFF1D6" : "#FF3B5C"; g.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
    const armMat = new THREE.MeshBasicMaterial({ map: stripes, color: new THREE.Color(0.75, 0.75, 0.75), transparent: true }); fades.push(armMat);
    ex.forEach((E, i) => {
      const px = LANE[i] - 1.3, z = -1.6;
      box(0.2, 0.95, 0.2, px, SURF + 0.47, z);
      const pivot = new THREE.Group(); pivot.position.set(px, SURF + 0.85, z); group.add(pivot);
      pivot.add(new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.09, 0.09).translate(1.27, 0, 0), armMat));
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(COL.tail).multiplyScalar(3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      lamp.position.set(2.55, 0, 0); lamp.scale.setScalar(0.7); pivot.add(lamp);
      pivot.rotation.z = 1.32; E.pivot = pivot; E.lamp = lamp;
    });
    // requests: headlights up the lane of their exit, repainted in the model's colour past the gantry
    const cars = [];
    for (let k = 0; k < 12; k++) {
      const m = new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(1, 1, 1), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const sp = new THREE.Sprite(m); sp.scale.setScalar(0.6); sp.visible = false; group.add(sp);
      cars.push({ s: sp, m, u: (k / 12) * 2, r: 0, held: 0 });
    }

    const st = { route: 0, on: 0, onL: 0, force: 0, boost: 0 };
    addEventListener("fc:demo", (e) => {
      const d = e.detail || {}; if (d.widget !== "gateway") return;
      if (d.type === "route") { st.route = Math.max(0, d.g | 0); st.on = d.gw ? 1 : 0; st.force = d.forced ? 1 : 0; }
      if (d.type === "send") st.boost = 1.2;
      if (REDUCE) need();
    });
    function update(dt, time, w, vis) {
      group.visible = vis > 0.004; if (!group.visible) return;
      const near = smooth(1.2, 5.5, Math.abs(camera.position.z - GZ));
      for (const m of fades) { m.opacity = vis * (m.userData.near ? near : 1) * (m.userData.max ?? 1); m.visible = m.opacity > 0.01; }
      const k = REDUCE ? 1 : 1 - Math.exp(-dt * 5), ka = REDUCE ? 1 : 1 - Math.exp(-dt * 3.5);
      st.onL += (st.on - st.onL) * k;
      plate.material.color.setScalar(lerp(0.4, 0.42 + st.onL * 0.9, w));
      ex.forEach((E, i) => {
        const on = i === st.route, closed = st.force > 0 && !on;
        E.lit += ((on ? 1 : closed ? 0.05 : 0.3) - E.lit) * k;
        const u = lerp(0.32, E.lit * 1.2, w) * vis; E.mats.forEach((m) => { m.uniforms.uOn.value = u; });
        E.sign.material.color.setScalar(lerp(0.42, 0.3 + E.lit * 0.8, w));
        E.armA += ((closed ? 0 : 1.32) - E.armA) * ka; E.pivot.rotation.z = E.armA;
        E.lamp.material.opacity = (1 - E.armA / 1.32) * (REDUCE ? 1 : 0.6 + 0.4 * Math.sin(time * 7 + i)) * Math.max(w, 0.3);
      });
      const live = w > 0.01;
      st.boost *= Math.pow(0.25, dt);
      const speed = REDUCE ? 0 : 0.3 + st.boost * 0.9;
      for (const C of cars) {
        C.s.visible = live; if (!live) continue;
        const before = C.u; C.u += dt * speed;
        if (C.u >= 2) { C.u -= 2; C.r = st.route; C.held = 0; }
        if (REDUCE) C.r = st.route;
        const closed = st.force > 0 && C.r !== st.route;
        if (closed && before < 1) { C.u = Math.min(C.u, 0.93); C.held += dt; if (C.held > 1.2) { C.u = 0; C.r = st.route; C.held = 0; } }
        else if (!closed) C.held = 0;
        const out = C.u >= 1;
        if (out) curves[C.r].getPointAt(Math.min(1, C.u - 1), C.s.position); else incoming[C.r].getPointAt(Math.min(1, C.u), C.s.position);
        C.s.position.y += 0.08;
        C.m.color.copy(out ? ex[C.r].col : white).multiplyScalar(out ? 2.4 : 1.8);
        C.m.opacity = w * smooth(0, 0.12, C.u) * (1 - smooth(1.78, 2, C.u)) * (C.held > 0 ? Math.max(0, 1 - C.held / 1.2) : 1);
      }
    }
    return { group, update, BEAM };
  })();

  // ── 7-9 · devices with live screens ──────────────────────
  function roundedShape(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1B2836, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 });
  function screen(cw, ch, w, h) {
    const c = document.createElement("canvas"); c.width = cw; c.height = ch;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.92, 0.92, 0.92) }));
    return { c, g: c.getContext("2d"), tex, m };
  }
  const cluster = new THREE.Group(); scene.add(cluster);
  const phone = new THREE.Group(), laptop = new THREE.Group(), browser = new THREE.Group();
  cluster.add(phone, laptop, browser);
  // phone
  {
    const geo = new THREE.ExtrudeGeometry(roundedShape(1.14, 2.34, 0.17), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 });
    geo.translate(0, 0, -0.04); phone.add(new THREE.Mesh(geo, bodyMat));
  }
  const phoneScr = screen(512, 1088, 1.04, 2.21); phoneScr.m.position.z = 0.062; phone.add(phoneScr.m);
  // laptop: base + hinged lid
  {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.07, 2.05), bodyMat); laptop.add(base);
    const keys = screen(512, 330, 2.7, 1.2); keys.m.rotation.x = -Math.PI / 2; keys.m.position.set(0, 0.037, -0.2); laptop.add(keys.m);
    const kg = keys.g; kg.fillStyle = "#0E1722"; kg.fillRect(0, 0, 512, 330);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { kg.fillStyle = "#1B2A3A"; kg.fillRect(8 + c * 35.5, 10 + r * 36, 31, 31); }
    kg.fillStyle = "#16222F"; kg.fillRect(150, 200, 212, 120); keys.tex.needsUpdate = true;
    const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.035, -1.02); lidPivot.rotation.x = -0.2; laptop.add(lidPivot);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.98, 0.05), bodyMat); lid.position.set(0, 0.99, 0); lidPivot.add(lid);
    laptop.userData.lidPivot = lidPivot;
  }
  const lapScr = screen(1024, 640, 2.94, 1.84); lapScr.m.position.set(0, 0.99, 0.027); laptop.userData.lidPivot.add(lapScr.m);
  // browser window
  {
    const geo = new THREE.ExtrudeGeometry(roundedShape(2.6, 1.72, 0.09), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
    geo.translate(0, 0, -0.02); browser.add(new THREE.Mesh(geo, bodyMat));
  }
  const brwScr = screen(1024, 666, 2.5, 1.62); brwScr.m.position.z = 0.034; browser.add(brwScr.m);
  laptop.position.set(-0.4, -0.85, 0); laptop.rotation.y = 0.18;
  phone.position.set(1.95, -0.05, 1.1); phone.rotation.y = -0.38;
  browser.position.set(-0.15, 1.55, -1.3); browser.rotation.set(-0.06, 0.12, 0);

  // waveform ring around the phone (hands-free)
  const wave = (() => {
    const n = 64, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 1, 0.022), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    for (let i = 0; i < n; i++) mesh.setColorAt(i, new THREE.Color(i % 8 === 0 ? COL.tail : COL.head).multiplyScalar(0.7));
    phone.add(mesh); return { mesh, n };
  })();

  // ── screen drawings ─────────────────────────────────────
  const UI = { bg: "#0C1724", panel: "#13212F", line: "rgba(255,241,214,.10)", text: "#E9EEF3", dim: "#8FA7BC", red: "#FF3B5C", good: "#6BE3A8" };
  const sans = (w, s) => `${w} ${s}px "Instrument Sans", system-ui, sans-serif`;
  const mf = (w, s) => `${w} ${s}px "Martian Mono", Consolas, monospace`;
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, maxW) {
    const out = []; let line = "";
    for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line); return out;
  }
  const ANSWER = "Day 1: start at Fushimi Inari before 8 am, while the gates are quiet. Take the train to Gion for lunch and walk the lanes around Yasaka at dusk. Day 2: Arashiyama's bamboo grove early, then a slow boat on the Hozu river.";
  function streamText(g, text, x, y, maxW, lh, t, dur) {
    const n = Math.floor(clamp01(t / dur) * text.length), lines = wrap(g, text, maxW); let used = 0;
    for (const l of lines) { const take = Math.max(0, Math.min(l.length, n - used)); if (take > 0) g.fillText(l.slice(0, take), x, y); used += l.length + 1; y += lh; if (used > n) break; }
    return { done: n >= text.length, y };
  }
  function drawPhoneChat(t) {
    const g = phoneScr.g, W = 512, H = 1088; g.fillStyle = UI.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = UI.dim; g.font = sans(600, 22); g.fillText("9:41", 34, 46);
    g.fillStyle = UI.text; g.font = sans(700, 34); g.fillText("FastClaude", 34, 120);
    rr(g, 300, 88, 180, 46, 23); g.fillStyle = UI.panel; g.fill(); g.fillStyle = UI.text; g.font = sans(600, 20); g.fillText("Sonnet 5.5 ⚡", 318, 118);
    g.font = sans(500, 26); const q = wrap(g, "Plan two days in Kyoto, light on walking", 330);
    rr(g, W - 34 - 370, 170, 370, 30 + q.length * 36, 24); g.fillStyle = "#1E3346"; g.fill();
    g.fillStyle = UI.text; q.forEach((l, i) => g.fillText(l, W - 34 - 350, 210 + i * 36));
    const loop = t % 9;
    g.font = sans(500, 27); g.fillStyle = UI.text;
    const r = streamText(g, ANSWER, 34, 330, 444, 40, Math.max(0, loop - 0.4), 5.5);
    if (r.done) { g.font = mf(500, 19); g.fillStyle = UI.dim; g.fillText("⚡", 34, r.y + 26); g.fillStyle = UI.good; g.fillText("0.39 s", 64, r.y + 26); g.fillStyle = UI.dim; g.fillText("· 2.1 s · 92 tok/s", 176, r.y + 26); }
    else if (loop > 0.4) { g.fillStyle = UI.red; g.fillRect(34, r.y - 22, 14, 26); }
    rr(g, 26, H - 120, W - 52, 80, 40); g.fillStyle = UI.panel; g.fill(); g.strokeStyle = UI.line; g.lineWidth = 2; g.stroke();
    g.fillStyle = UI.dim; g.font = sans(500, 24); g.fillText("Message", 60, H - 70);
    g.beginPath(); g.arc(W - 72, H - 80, 26, 0, Math.PI * 2); g.fillStyle = UI.red; g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(W - 72, H - 68); g.lineTo(W - 72, H - 92); g.moveTo(W - 82, H - 82); g.lineTo(W - 72, H - 92); g.lineTo(W - 62, H - 82); g.stroke();
    phoneScr.tex.needsUpdate = true;
  }
  const PROMPT = "I'd start by asking who uses the feature most, because that decides what fast has to mean for them.".split(" ");
  function drawPhoneHands(t) {
    const g = phoneScr.g, W = 512, H = 1088; g.fillStyle = "#08121C"; g.fillRect(0, 0, W, H);
    g.fillStyle = UI.dim; g.font = mf(500, 18); g.fillText("HANDS-FREE · HELP ME ANSWER", 34, 70);
    rr(g, 34, 100, 96, 40, 20); g.fillStyle = "#1E3346"; g.fill(); g.fillStyle = UI.text; g.font = sans(600, 20); g.fillText("Them", 52, 127);
    g.fillStyle = UI.dim; g.font = sans(500, 24);
    wrap(g, "How would you speed up a slow onboarding flow?", 440).forEach((l, i) => g.fillText(l, 34, 190 + i * 34));
    const said = Math.floor((t * 2.2) % (PROMPT.length + 6));
    g.font = sans(700, 40); let x = 34, y = 330;
    PROMPT.forEach((w, i) => {
      const ww = g.measureText(w + " ").width; if (x + ww > W - 30) { x = 34; y += 58; }
      g.fillStyle = i < said ? "rgba(233,238,243,.32)" : UI.text; g.fillText(w, x, y);
      if (i === said) { g.fillStyle = UI.red; g.fillRect(x, y + 10, g.measureText(w).width, 5); }
      x += ww;
    });
    for (let i = 0; i < 40; i++) { const h = 8 + Math.abs(Math.sin(t * 6 + i * 0.7) * Math.sin(t * 2.3 + i * 0.31)) * 70; g.fillStyle = i % 7 === 0 ? UI.red : "rgba(255,241,214,.7)"; g.fillRect(40 + i * 11, H - 150 - h / 2, 6, h); }
    ["Pause", "Answer now", "Skip"].forEach((b, i) => { rr(g, 34 + i * 152, H - 92, 140, 54, 27); g.fillStyle = i === 1 ? UI.red : UI.panel; g.fill(); g.fillStyle = "#fff"; g.font = sans(600, 21); g.fillText(b, 52 + i * 152, H - 57); });
    phoneScr.tex.needsUpdate = true;
  }
  function chrome(g, W, title) {
    g.fillStyle = "#0A131D"; g.fillRect(0, 0, W, 44); g.fillStyle = UI.text; g.font = sans(600, 18); g.fillText(title, 18, 29);
    g.strokeStyle = UI.dim; g.lineWidth = 2; const X = W - 30; g.beginPath(); g.moveTo(X - 6, 16); g.lineTo(X + 6, 28); g.moveTo(X + 6, 16); g.lineTo(X - 6, 28); g.stroke();
    g.strokeRect(W - 82, 16, 12, 12); g.beginPath(); g.moveTo(W - 132, 22); g.lineTo(W - 120, 22); g.stroke();
  }
  function drawLaptopChat(t) {
    const g = lapScr.g, W = 1024, H = 640; g.fillStyle = UI.bg; g.fillRect(0, 0, W, H); chrome(g, W, "FastClaude");
    g.fillStyle = "#0F1C29"; g.fillRect(0, 44, 230, H - 44);
    g.fillStyle = UI.dim; g.font = mf(500, 12); g.fillText("TODAY", 20, 80);
    ["Kyoto, two days", "Regex for ISO dates", "Reply to the landlord", "Q3 summary, 5 bullets"].forEach((s, i) => { if (i === 0) { rr(g, 10, 92 + i * 40, 210, 34, 8); g.fillStyle = "#1E3346"; g.fill(); } g.fillStyle = i ? UI.dim : UI.text; g.font = sans(500, 15); g.fillText(s, 22, 114 + i * 40); });
    g.fillStyle = UI.text; g.font = sans(500, 19);
    const r = streamText(g, ANSWER, 270, 110, 700, 30, Math.max(0, (t % 9) - 0.6), 5);
    if (r.done) { g.font = mf(500, 14); g.fillStyle = UI.good; g.fillText("⚡ 0.39 s", 270, r.y + 16); g.fillStyle = UI.dim; g.fillText("· 2.1 s · 92 tok/s", 360, r.y + 16); }
    rr(g, 270, H - 80, 700, 52, 26); g.fillStyle = UI.panel; g.fill(); g.fillStyle = UI.dim; g.font = sans(500, 16); g.fillText("Reply…    Ctrl+Alt+Space shows me from any app", 296, H - 48);
    lapScr.tex.needsUpdate = true;
  }
  const DIFF = [
    [" ", "export function parseDate(s: string) {"], ["-", "  return new Date(s)"], ["+", "  const m = ISO.exec(s.trim())"], ["+", "  if (!m) throw new RangeError(`bad date: ${s}`)"],
    ["+", "  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))"], [" ", "}"], [" ", ""], ["+", "const ISO = /^(\\d{4})-(\\d{2})-(\\d{2})$/"],
  ];
  function drawLaptopCode(t) {
    const g = lapScr.g, W = 1024, H = 640; g.fillStyle = UI.bg; g.fillRect(0, 0, W, H); chrome(g, W, "FastClaude · Code — invoices");
    g.fillStyle = "#0F1C29"; g.fillRect(0, 44, 330, H - 44);
    g.fillStyle = UI.dim; g.font = mf(500, 12); g.fillText("TASK · AUTONOMOUS", 20, 78);
    g.fillStyle = UI.text; g.font = sans(600, 17); g.fillText("Fix UTC drift in invoice dates", 20, 106);
    const steps = ["Read 3 files", "Edited src/dates.ts", "Tests in a temporary checkout", "48 passed", "Draft PR opened"];
    const k = Math.floor((t * 0.9) % (steps.length + 3));
    steps.forEach((s, i) => {
      const on = i < k; g.fillStyle = on ? (i === 3 ? UI.good : UI.text) : "rgba(143,167,188,.45)"; g.font = sans(500, 15);
      g.beginPath(); g.arc(30, 140 + i * 38, 7, 0, Math.PI * 2); g.fillStyle = on ? (i === 4 ? UI.red : UI.good) : "#22374B"; g.fill();
      g.fillStyle = on ? UI.text : "rgba(143,167,188,.5)"; g.fillText(s, 48, 145 + i * 38);
    });
    g.fillStyle = UI.dim; g.font = mf(500, 11); g.fillText("QUEUED · 2 OF 12", 20, H - 60);
    g.fillStyle = UI.text; g.font = mf(500, 13); g.fillText("src/dates.ts", 360, 80);
    DIFF.forEach(([s, l], i) => {
      const y = 108 + i * 30;
      if (s !== " ") { g.fillStyle = s === "+" ? "rgba(107,227,168,.10)" : "rgba(255,59,92,.14)"; g.fillRect(350, y - 20, 650, 28); }
      g.fillStyle = s === "+" ? UI.good : s === "-" ? UI.red : UI.dim; g.font = mf(500, 14); g.fillText(s, 360, y);
      g.fillStyle = s === " " ? UI.dim : UI.text; g.fillText(l, 384, y);
    });
    rr(g, 360, H - 86, 170, 44, 10); g.fillStyle = UI.red; g.fill(); g.fillStyle = "#fff"; g.font = sans(600, 16); g.fillText("View changes", 384, H - 58);
    rr(g, 546, H - 86, 150, 44, 10); g.strokeStyle = "rgba(255,241,214,.3)"; g.lineWidth = 2; g.stroke(); g.fillStyle = UI.text; g.fillText("Undo", 596, H - 58);
    lapScr.tex.needsUpdate = true;
  }
  function drawBrowser(t) {
    const g = brwScr.g, W = 1024, H = 666; g.fillStyle = UI.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "#0A131D"; g.fillRect(0, 0, W, 86);
    rr(g, 20, 10, 210, 34, 10); g.fillStyle = UI.bg; g.fill(); g.fillStyle = UI.text; g.font = sans(600, 15); g.fillText("FastClaude", 44, 33);
    rr(g, 20, 50, W - 40, 28, 14); g.fillStyle = "#14212E"; g.fill(); g.fillStyle = UI.dim; g.font = mf(500, 12); g.fillText("fastclaude  ·  installed app  ·  works offline", 40, 69);
    g.fillStyle = UI.text; g.font = sans(700, 26); g.fillText("Good evening", 60, 150);
    g.fillStyle = UI.dim; g.font = sans(500, 17); g.fillText("Your key stays in this browser. Requests go straight to Anthropic.", 60, 184);
    const bars = [["Haiku 5.5", 0.26, 1], ["Sonnet 5.5", 0.39, 1], ["Opus 5.5 ⚡", 0.75, 3]];
    g.font = mf(500, 13); g.fillStyle = UI.dim; g.fillText("SPEED TEST · FIRST WORD (MEASURED ON A MOCK)", 60, 240);
    bars.forEach(([n, v, target], i) => {
      const y = 272 + i * 62, grow = REDUCE ? 1 : clamp01(((t % 8) - i * 0.4) / 1.2), w = 620 * (v / 1.0) * grow;
      g.fillStyle = UI.text; g.font = sans(600, 17); g.fillText(n, 60, y + 22);
      rr(g, 230, y + 6, 640, 22, 11); g.fillStyle = "#14212E"; g.fill();
      if (w > 4) { rr(g, 230, y + 6, Math.max(22, w), 22, 11); g.fillStyle = i === 2 ? UI.red : "#FFF1D6"; g.fill(); }
      g.fillStyle = grow >= 1 ? UI.good : UI.dim; g.font = mf(600, 15); g.fillText(grow >= 1 ? `${v.toFixed(2)} s  PASS` : "…", 884, y + 23);
      void target;
    });
    rr(g, 60, H - 92, W - 120, 56, 28); g.fillStyle = UI.panel; g.fill(); g.fillStyle = UI.dim; g.font = sans(500, 17); g.fillText("Message FastClaude", 92, H - 57);
    brwScr.tex.needsUpdate = true;
  }

  // ── labels (HTML, projected) ────────────────────────────
  const labelsEl = document.getElementById("labels");
  const labels = [];
  function label(html, scene, getPos) { const el = document.createElement("div"); el.className = "lbl"; el.innerHTML = html; labelsEl.appendChild(el); labels.push({ el, scene, getPos }); }
  label("DNS <i>open</i>", 1, (v) => v.copy(gates[0].grp.position).add(UP.set(0, 3.9, 0)));
  label("TCP <i>open</i>", 1, (v) => v.copy(gates[1].grp.position).add(UP.set(0, 3.9, 0)));
  label("TLS <i>open</i>", 1, (v) => v.copy(gates[2].grp.position).add(UP.set(0, 3.9, 0)));
  label("33k-token chat · <i>cache warm</i>", 2, (v) => mono.group.localToWorld(v.set(mono.W / 2 - 1.4, mono.H / 2 + 0.45, 0)));
  label("your new message", 2, (v) => mono.group.localToWorld(v.set(-mono.W / 2 + 1.3, -mono.H / 2 - 0.42, 0)));
  label("POST /v1/messages · <i>13 ms</i>", 3, (v) => packet.group.localToWorld(v.set(0, 0.45, 0)));
  label("fast mode · <i>up to 2.5× output</i>", 4, (v) => road(-150, v).add(FAST_OFF));
  label("Windows", 7, (v) => laptop.localToWorld(v.set(-1.1, 2.25, -0.7)));
  label("Android", 7, (v) => phone.localToWorld(v.set(0, 1.45, 0)));
  label("Web", 7, (v) => browser.localToWorld(v.set(-0.9, 1.05, 0)));
  label("one sign-in · <i>the gateway holds the key</i>", 6, (v) => gw.group.localToWorld(v.set(0, gw.BEAM + 1.85, 0)));

  // ── post-processing ─────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.95, 0.5, 0.42);
  composer.addPass(bloom);
  const speedPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uTime: { value: 0 }, uAspect: { value: innerWidth / innerHeight } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt, uTime, uAspect; varying vec2 vUv;
      void main(){
        vec2 d = vUv - 0.5; float r = length(d * vec2(uAspect, 1.0)) / max(uAspect, 1.0) * 1.4;
        vec3 col;
        if (uAmt > 0.01) {
          vec3 acc = vec3(0.0);
          for (int i = 0; i < 9; i++) { float k = float(i) / 8.0; acc += texture2D(tDiffuse, 0.5 + d * (1.0 - uAmt * 0.075 * k * r)).rgb; }
          col = acc / 9.0;
          float ca = uAmt * 0.006 * r;
          col.r = mix(col.r, texture2D(tDiffuse, 0.5 + d * (1.0 + ca)).r, 0.7);
          col.b = mix(col.b, texture2D(tDiffuse, 0.5 + d * (1.0 - ca)).b, 0.7);
        } else col = texture2D(tDiffuse, vUv).rgb;
        col *= 1.0 - smoothstep(0.55, 1.25, r) * 0.5;
        float n = fract(sin(dot(vUv * 913.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * 0.018;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  composer.addPass(speedPass);
  composer.addPass(new OutputPass());

  // ── layout: where things sit, and the camera's keyframes ──
  let K = [], camCurve, lookCurve;
  const FOV = [], SPEED = [0.5, 1.5, 0.9, 2.4, 10, 0.7, 0.6, 0.45, 0.4, 0.4, 0.6, 0.5];
  const BLOOM = [1.0, 0.9, 0.85, 1.0, 1.15, 0.9, 0.85, 0.6, 0.55, 0.55, 1.05, 1.0];
  function layout() {
    MOBILE = innerWidth < 760;
    const M = MOBILE;
    vox.group.position.copy(M ? R(0, 3.2, 1.0) : R(0, 3.3, 0.7));
    vox.group.scale.setScalar(M ? 0.8 : 1);
    gates.forEach((g) => g.grp.position.copy(R(g.z, M ? 0 : 2.9, M ? 1.3 : 0.9)));
    tunnelRings.forEach((t) => t.m.position.copy(R(t.z, M ? 0 : 2.9, M ? 1.3 : 0.9)));
    mono.group.position.copy(M ? R(-80, 0, 1.7) : R(-80, 3.7, 1.1));
    mono.group.rotation.y = M ? 0 : -0.26;
    mono.group.scale.setScalar(M ? 0.62 : 1);
    words.group.position.copy(M ? R(-186, 0, 1.9) : R(-186, 2.9, 1.2));
    words.group.scale.setScalar(M ? 0.8 : 1);
    cluster.position.copy(M ? R(-252, 0, 0.9) : R(-252, 3.1, 0.6));
    cluster.rotation.y = M ? -0.1 : -0.28;
    cluster.scale.setScalar(M ? 0.78 : 1);
    cluster.updateMatrixWorld(true);
    const phoneW = phone.getWorldPosition(new THREE.Vector3()), lapW = laptop.userData.lidPivot.localToWorld(new THREE.Vector3(0, 0.95, 0));
    const key = (F, off, shift, fov) => ({ pos: F.clone().add(off), look: F.clone().add(shift), fov });
    const V = vox.group.position, G = R(-34.5, M ? 0 : 2.9, M ? 1.3 : 0.9);
    K = M ? [
      key(V, new THREE.Vector3(0, -2.0, 16), new THREE.Vector3(0, -4.6, 0), 66),
      key(G, new THREE.Vector3(0, -0.4, 17), new THREE.Vector3(0, -2.4, 0), 66),
      key(mono.group.position, new THREE.Vector3(0, -0.6, 10.5), new THREE.Vector3(0, -2.1, 0), 64),
      key(R(-112, 0, 0.5), new THREE.Vector3(0, 0.4, 20), new THREE.Vector3(0, -1.2, 0), 70),
      key(R(-160, 0, 0.4), new THREE.Vector3(0, 0.2, 32), new THREE.Vector3(0, -0.6, 0), 86),
      key(words.group.position, new THREE.Vector3(0, -0.3, 9.5), new THREE.Vector3(0, -2.2, 0), 64),
      key(gw.group.position, new THREE.Vector3(0.3, 0.8, 26), new THREE.Vector3(0, -6, -10), 66),
      key(cluster.position, new THREE.Vector3(0, 0.8, 12), new THREE.Vector3(0, -3.6, 0), 64),
      key(phoneW, new THREE.Vector3(-0.4, 0.2, 6.6), new THREE.Vector3(0, -1.6, 0), 62),
      key(lapW, new THREE.Vector3(0, 0.5, 7.4), new THREE.Vector3(0, -1.6, 0), 62),
      { pos: new THREE.Vector3(-18, 40, 120), look: new THREE.Vector3(-26, -10, -110), fov: 64 },
      key(V, new THREE.Vector3(0, -2.0, 17.5), new THREE.Vector3(0, -4.8, 0), 66),
    ] : [
      key(V, new THREE.Vector3(-3.4, -0.8, 13.5), new THREE.Vector3(-3.6, -0.6, 0), 48),
      key(G, new THREE.Vector3(-3.0, -1.2, 17), new THREE.Vector3(-2.8, -0.4, 0), 54),
      key(mono.group.position, new THREE.Vector3(-3.6, -1.6, 13), new THREE.Vector3(-3.2, -0.4, 0), 52),
      key(R(-112, 1.0, 0.4), new THREE.Vector3(-1.0, 0.3, 21), new THREE.Vector3(-1.6, 0.3, 0), 56),
      key(R(-160, 0, 0.5), new THREE.Vector3(0, 0.1, 32), new THREE.Vector3(0, 0, 0), 76),
      key(words.group.position, new THREE.Vector3(-2.6, -0.6, 10.5), new THREE.Vector3(-2.7, -0.1, 0), 50),
      key(gw.group.position, new THREE.Vector3(-3.5, 7.8, 30), new THREE.Vector3(-12, -1.5, -16), 50),
      key(cluster.position, new THREE.Vector3(-2.4, 0.7, 10.6), new THREE.Vector3(-3.2, -0.15, 0), 50),
      key(phoneW, new THREE.Vector3(-1.3, 0.3, 6.0), new THREE.Vector3(-2.0, 0, 0), 46),
      key(lapW, new THREE.Vector3(-1.3, 0.8, 6.4), new THREE.Vector3(-2.15, -0.1, 0), 46),
      { pos: new THREE.Vector3(-26, 48, 118), look: new THREE.Vector3(-105, 5, -98), fov: 50 },
      key(V, new THREE.Vector3(-3.6, -0.4, 17), new THREE.Vector3(-4.6, 1.3, 0), 50),
    ];
    camCurve = new THREE.CatmullRomCurve3(K.map((k) => k.pos), false, "centripetal");
    lookCurve = new THREE.CatmullRomCurve3(K.map((k) => k.look), false, "centripetal");
    for (let i = 0; i < K.length; i++) FOV[i] = K[i].fov;
    labelsEl.style.display = M ? "none" : "";
  }
  layout();

  // ── input ───────────────────────────────────────────────
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false };
  addEventListener("pointermove", (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = -(e.clientY / innerHeight) * 2 + 1; mouse.active = e.pointerType === "mouse"; if (REDUCE) need(); }, { passive: true });
  addEventListener("pointerleave", () => { mouse.active = false; });

  // ── per-frame ───────────────────────────────────────────
  const raycaster = new THREE.Raycaster(), plane = new THREE.Plane(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), sc3 = new THREE.Vector3(), p3 = new THREE.Vector3(), axis = new THREE.Vector3();
  const mLocal = new THREE.Vector3(9, 9, 0), tc = new THREE.Color(), FAST_OFF = new THREE.Vector3(3.2, -0.2, 0), UP = new THREE.Vector3();
  let travel = 0, speedNow = SPEED[0], intro = REDUCE ? 1 : 0, introT0 = -1, lastScreen = -1, screenMode = "";
  const W8 = (p, i, width = 1) => Math.max(0, 1 - Math.abs(p - i) / width);
  const dwell = (p) => { const i = Math.floor(p), f = p - i; return i + smooth(0.2, 0.8, f); };
  const sampleArr = (arr, p) => { const i = Math.max(0, Math.min(arr.length - 1, Math.floor(p))), j = Math.min(arr.length - 1, i + 1), f = clamp01(p - i); return lerp(arr[i], arr[j], f); };

  function update(dt, time) {
    const pRaw = Math.max(0, Math.min(K.length - 1, FC.p || 0));
    const p = pRaw, pc = dwell(p), tC = pc / (K.length - 1);
    const vel = Math.min(1, Math.abs(FC.vel || 0) / 60);
    shared.uTime.value = REDUCE ? 3.0 : time;
    if (!REDUCE) { if (introT0 < 0) introT0 = time; intro = Math.min(1, (time - introT0) / 2.4); }
    const introE = 1 - Math.pow(1 - intro, 3);

    // camera
    camCurve.getPoint(tC, camera.position); lookCurve.getPoint(tC, tmp);
    const introPull = (1 - introE) * 9;
    camera.position.z += introPull; camera.position.y += (1 - introE) * 1.4;
    mouse.sx = lerp(mouse.sx, mouse.active ? mouse.x : 0, 0.05); mouse.sy = lerp(mouse.sy, mouse.active ? mouse.y : 0, 0.05);
    if (!MOBILE) { camera.position.x += mouse.sx * 0.45; camera.position.y += mouse.sy * 0.25; }
    camera.lookAt(tmp);
    const fov = lerp(FOV[Math.floor(pc)] ?? FOV[0], FOV[Math.min(FOV.length - 1, Math.floor(pc) + 1)], pc - Math.floor(pc)) + vel * 6;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (speedNow > 4) camera.rotateZ(Math.sin(time * 0.7) * 0.012 * (speedNow / 10));
    sky.position.copy(camera.position);

    // speed, streaks, post
    const target = sampleArr(SPEED, pc) + vel * 4;
    speedNow = lerp(speedNow, target, REDUCE ? 1 : 1 - Math.exp(-dt * 2.6));
    travel += dt * speedNow * 9;
    streak.uniforms.uTravel.value = REDUCE ? 40 : travel;
    streak.uniforms.uLen.value = 0.15 + Math.max(0, speedNow - 0.6) * 1.15;
    streak.uniforms.uGain.value = (0.42 + Math.min(1.1, speedNow * 0.1)) * (1 - W8(p, 10, 0.8) * 0.85);
    speedPass.uniforms.uAmt.value = REDUCE ? 0 : clamp01((speedNow - 2.5) / 7) + vel * 0.25;
    speedPass.uniforms.uTime.value = time % 10;
    bloom.strength = sampleArr(BLOOM, pc);
    const ov = W8(p, 10, 0.9);
    shared.uBoost.value = ov * 0.9; shared.uWiden.value = ov * 1.0;

    // 0 · voxels
    const scatter = Math.max(p < 5 ? smooth(0.06, 0.92, p) : 1 - smooth(10.25, 10.92, p), 1 - introE);
    vox.group.visible = scatter < 0.995;
    if (vox.group.visible) {
      vox.group.rotation.y = (MOBILE ? -0.22 : -0.42) + mouse.sx * 0.14 + (REDUCE ? 0 : Math.sin(time * 0.35) * 0.06);
      vox.group.rotation.x = 0.1 - mouse.sy * 0.08;
      vox.group.updateMatrixWorld();
      let hit = false;
      if (mouse.active && scatter < 0.4) {
        raycaster.setFromCamera(new THREE.Vector2(mouse.x, mouse.y), camera);
        plane.setFromNormalAndCoplanarPoint(tmp2.set(0, 0, 1).applyQuaternion(vox.group.quaternion), vox.group.position);
        if (raycaster.ray.intersectPlane(plane, mLocal)) { vox.group.worldToLocal(mLocal); hit = true; }
      }
      if (!hit) mLocal.set(99, 99, 0);
      const sweep = REDUCE ? -99 : ((time * 2.4) % 14) - 7;
      const { home, rnd, push, n, base } = vox;
      const sct = Math.pow(scatter, 1.5);
      for (let i = 0; i < n; i++) {
        const hx = home[i * 3], hy = home[i * 3 + 1], hz = home[i * 3 + 2];
        const dx = hx - mLocal.x, dy = hy - mLocal.y, d = Math.sqrt(dx * dx + dy * dy);
        const kk = Math.max(0, 1 - d / 1.25), want = kk * kk * 1.4;
        push[i] = lerp(push[i], want, REDUCE ? 1 : 0.12);
        const r0 = rnd[i * 4], r1 = rnd[i * 4 + 1], r2 = rnd[i * 4 + 2];
        const tr = sct * (22 + r2 * 70);
        p3.set(hx + (r0 - 0.5) * 2.2 * tr * 0.35, hy + ((r1 - 0.5) * 1.2 - 0.35) * tr * 0.3, hz - push[i] * 1.1 - tr);
        const wv = REDUCE ? 0 : Math.pow(Math.max(0, Math.sin(time * 1.6 - hx * 0.9 + hy * 0.2)), 12) * 0.18;
        p3.z += wv;
        if (push[i] > 0.002) { axis.set(-dy, dx, 0).normalize(); q.setFromAxisAngle(axis, push[i] * 1.2); } else q.identity();
        const shrink = 1 - sct * 0.8;
        sc3.set(shrink, shrink, 1 + sct * 26);
        m4.compose(p3, q, sc3); vox.mesh.setMatrixAt(i, m4);
        const glow = Math.max(0, 1 - Math.abs(hx - sweep) / 0.6);
        if (glow > 0 || push[i] > 0.01) vox.mesh.setColorAt(i, tc.copy(base[i]).multiplyScalar(1 + glow * 2.2 + push[i] * 1.5));
        else vox.mesh.setColorAt(i, base[i]);
      }
      vox.mesh.instanceMatrix.needsUpdate = true; vox.mesh.instanceColor.needsUpdate = true;
    }

    // 1 · gates and tunnel
    const w1 = W8(p, 1, 1.25);
    tunnel.visible = p > 0.15 && p < 2.4;
    if (tunnel.visible) {
      gates.forEach((g, gi) => {
        const o = smooth(0.35 + gi * 0.12, 0.85 + gi * 0.1, p);
        const mid = Math.PI / 6 - 0.1;
        g.segs.forEach((s) => { s.position.set(Math.cos(mid) * o * 0.95, Math.sin(mid) * o * 0.95, 0); s.rotation.z = o * 0.22; });
        g.grp.rotation.z = (REDUCE ? 0 : time * 0.15) * (gi % 2 ? -1 : 1) + o * 0.4;
        g.glow.material.opacity = (0.25 + o * 0.75) * Math.min(1, w1 * 1.6);
        g.glow.scale.setScalar(1 + o * 0.38);
      });
      gateMat.emissiveIntensity = 0.04 + w1 * 0.1;
      tunnelRings.forEach((t) => { const d = Math.abs(camera.position.z - t.z); t.m.material.opacity = w1 * (0.12 + Math.max(0, 1 - d / 5) * 0.6); });
    }

    // 2 · monolith
    const w2 = W8(p, 2, 1.1);
    mono.group.visible = p > 1.0 && p < 3.4;
    if (mono.group.visible) {
      const fill = smooth(1.35, 2.05, p) * 1.25;
      const { cols, rows, n, jit } = mono;
      for (let i = 0; i < n; i++) {
        const c = i % cols, r = Math.floor(i / cols), u = c / cols + jit[i] * 0.06 + r * 0.004;
        const isNew = r === rows - 1 && c < Math.floor(cols * 0.45);
        let col;
        if (isNew) col = mono.tmpC.copy(mono.redC).multiplyScalar(0.55 + 0.45 * (REDUCE ? 1 : 0.5 + 0.5 * Math.sin(time * 4 + c * 0.4)));
        else { const k = smooth(u - 0.04, u + 0.02, fill), edge = Math.max(0, 1 - Math.abs(u - fill) / 0.05); col = mono.tmpC.copy(mono.cold).lerp(mono.warmC, k * (0.55 + jit[i] * 0.45)).multiplyScalar(1 + edge * 4.5); }
        mono.mesh.setColorAt(i, col);
      }
      mono.mesh.instanceColor.needsUpdate = true;
      mono.bar.position.x = -mono.W / 2 + Math.min(1, fill) * mono.W;
      mono.bar.material.opacity = (fill > 0.02 && fill < 1.2 ? 0.95 : 0) * Math.min(1, w2 * 2);
    }

    // 3 · packet
    const w3 = W8(p, 3, 1.0);
    packet.group.visible = w3 > 0.01; packet.wave.visible = packet.group.visible;
    if (packet.group.visible) {
      const u = REDUCE ? 0.42 : (time % 2.2) / 2.2, ue = u * u;
      const z = -97 - ue * 70;
      road(z, packet.group.position); packet.group.position.x += MOBILE ? 0 : 1.0; packet.group.position.y += 0.15;
      road(z - 0.5, tmp2); tmp2.x += MOBILE ? 0 : 1.0; tmp2.y += 0.15; packet.group.lookAt(tmp2); packet.group.rotateY(Math.PI);
      packet.group.scale.setScalar(1.8 * Math.min(1, w3 * 1.5));
      road(-97, packet.wave.position); packet.wave.position.x += MOBILE ? 0 : 1.0; packet.wave.position.y += 0.15;
      packet.wave.scale.setScalar(0.2 + Math.sqrt(u) * 1.6); packet.wave.material.opacity = Math.pow(1 - u, 2) * 0.9 * w3;
    }

    // 4 · rabbit lights
    const w4 = W8(p, 4, 1.2);
    rabbit.mesh.visible = w4 > 0.01;
    if (rabbit.mesh.visible) {
      const head = REDUCE ? 12 : (time * 26) % (rabbit.n + 8);
      for (let i = 0; i < rabbit.n; i++) { const d = head - i, k = d >= 0 && d < 5 ? (1 - d / 5) : 0; rabbit.mesh.setColorAt(i, rabbit.c.set(COL.tail).multiplyScalar((0.15 + k * 4) * w4)); }
      rabbit.mesh.instanceColor.needsUpdate = true;
    }

    // 5 · words
    const w5 = W8(p, 5, 1.0);
    words.group.visible = p > 3.9 && p < 5.95;
    if (words.group.visible) {
      const a = smooth(4.35, 4.95, p), N = words.items.length;
      words.items.forEach((it, i) => {
        const k = clamp01(a * (N + 2) - i), e = 1 - Math.pow(1 - k, 3);
        it.s.position.lerpVectors(words.origin, it.target, e);
        if (!REDUCE && k >= 1) it.s.position.y += Math.sin(time * 1.4 + i * 0.6) * 0.015;
        it.mat.opacity = e * Math.min(1, (5.9 - p) * 2);
        const s = 0.4 + 0.6 * e; it.s.scale.set(it.ww * s, 0.5 * s, 1);
      });
      words.flash.material.opacity = Math.max(0, 1 - Math.abs(p - 4.45) / 0.2) * 0.8 + w5 * 0;
    }

    // 6 · the gateway
    gw.update(dt, time, W8(p, 6, 1.15), 1 - smooth(3.4, 3.9, p) + smooth(5.15, 5.6, p)); // out of the first-word shot

    // 7-9 · devices
    const wDev = Math.max(W8(p, 7, 1.2), W8(p, 8, 1.0), W8(p, 9, 1.2));
    cluster.visible = p > 6.25 && p < 10.7;
    if (cluster.visible) {
      const bob = REDUCE ? 0 : time;
      const away = smooth(8.3, 8.9, p);
      phone.position.y = -0.05 + Math.sin(bob * 0.9) * 0.05;
      browser.position.set(-0.15 + away * 2.6, 1.55 + Math.sin(bob * 0.7 + 1) * 0.06 + away * 2.4, -1.3 - away * 4);
      laptop.userData.lidPivot.rotation.x = lerp(1.5, -0.22, smooth(6.15, 6.85, p));
      const wv = W8(p, 8, 0.75);
      wave.mesh.visible = wv > 0.01;
      if (wave.mesh.visible) {
        for (let i = 0; i < wave.n; i++) {
          const a = (i / wave.n) * Math.PI * 2, env = REDUCE ? 0.6 : 0.35 + 0.65 * Math.abs(Math.sin(time * 3.1 + i * 0.45) * Math.sin(time * 1.3 + i * 0.13));
          const h = (0.04 + env * 0.26) * wv, rad = 1.38 + h * 0.5;
          m4.compose(p3.set(Math.cos(a) * rad * 0.92, Math.sin(a) * rad * 1.02, -0.02), q.setFromAxisAngle(axis.set(0, 0, 1), a - Math.PI / 2), sc3.set(1, h, 1));
          wave.mesh.setMatrixAt(i, m4);
        }
        wave.mesh.instanceMatrix.needsUpdate = true;
      }
      // screens at ~15 fps, only while visible
      const mode = p > 7.5 && p < 8.6 ? "hands" : "chat", lapMode = p > 8.4 ? "code" : "chat";
      const want = mode + lapMode;
      if ((!REDUCE && time - lastScreen > 1 / 15) || want !== screenMode || lastScreen < 0) {
        lastScreen = time; screenMode = want;
        const t = REDUCE ? 8.5 : time;
        if (mode === "hands") drawPhoneHands(REDUCE ? 3.2 : time); else drawPhoneChat(t);
        if (lapMode === "code") drawLaptopCode(REDUCE ? 6 : time); else drawLaptopChat(t);
        drawBrowser(t);
      }
      void wDev;
    }

    // labels
    if (!MOBILE) for (const L of labels) {
      const w = W8(p, L.scene, 0.55);
      if (w <= 0.01) { L.el.style.opacity = "0"; continue; }
      L.getPos(tmp2); tmp2.project(camera);
      if (tmp2.z > 1 || Math.abs(tmp2.x) > 1.1 || Math.abs(tmp2.y) > 1.1) { L.el.style.opacity = "0"; continue; }
      const x = (tmp2.x * 0.5 + 0.5) * innerWidth, y = (-tmp2.y * 0.5 + 0.5) * innerHeight;
      L.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      L.el.style.opacity = String(Math.min(1, w * 1.6));
    }
  }

  // ── loop ────────────────────────────────────────────────
  let last = performance.now(), first = true, queued = false;
  function frame(now) {
    queued = false;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt, now / 1000);
    composer.render();
    if (first) {
      first = false;
      dispatchEvent(new CustomEvent("fc:firstframe", { detail: performance.now() }));
    }
    if (!REDUCE) { queued = true; requestAnimationFrame(frame); }
  }
  function need() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  addEventListener("fc:scroll", () => { if (REDUCE) need(); });
  addEventListener("resize", () => {
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    bloom.setSize(innerWidth / 2, innerHeight / 2);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    speedPass.uniforms.uAspect.value = innerWidth / innerHeight;
    layout(); need();
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = performance.now(); need(); } });
  window.__fcWorld = { camera, scene, get p() { return FC.p; } };
  need();
}
