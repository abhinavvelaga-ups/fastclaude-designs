// FastClaude · Swarm — one field of glowing dots that keeps rebuilding itself into the app.
// Each section has a target: a 2D drawing of that feature's screen, sampled into particle positions
// (plus a few procedural shapes: an orbit ring, a spiral galaxy). All targets live in one float
// texture; the vertex shader blends two of them with a per-dot delay and a noise detour, then adds
// the live bits: race lanes filling, a waveform, link pulses, a diff whose red lines scatter on Apply.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const REDUCE = !!window.FC_REDUCE;
const FC = window.FC || (window.FC = { p: 0, vel: 0, mx: 0, my: 0 });
const canvas = document.getElementById("gl");
const LAYERS = 10, CAN = 640;
const NAMES = ["0.39 s", "the chat", "the gateway", "the race", "a reply", "a diff", "your voice", "three devices", "the install", "the logo"];
const PAL = ["#F4EEFF", "#FF6A3D", "#8FD3FF", "#6EE7A8", "#FF5C7A", "#A79BC9"]; // pearl ember ice mint rose haze
const P = 0, E = 1, I = 2, G = 3, R = 4, H = 5;
const DEPTH = [0, 0.18, 0.12, 0.14, 0.14, -0.22];
const FOV = 40, CAMZ = 16;
const GX = -1; // the gateway ring sits here (world x) in its drawing

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); }
catch (e) { document.documentElement.classList.add("no-gl"); }
if (renderer) boot().catch((e) => { console.warn("swarm:", e && e.message); document.documentElement.classList.add("no-gl"); });

// ─────────────── the targets, drawn on a 640 × 640 canvas ───────────────
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
const DRAW = [
  // 0 · hero: the number, in dots
  (g) => {
    g.textBaseline = "middle"; g.textAlign = "left";
    let fs = 220; g.font = `900 ${fs}px "Doto", "IBM Plex Mono", monospace`;
    const a = "0.39", b = "s", gap = 18;
    let wa = g.measureText(a).width, wb = g.measureText(b).width;
    const k = Math.min(1, 590 / (wa + wb + gap)); fs = Math.floor(fs * k); g.font = `900 ${fs}px "Doto", "IBM Plex Mono", monospace`;
    wa = g.measureText(a).width; wb = g.measureText(b).width;
    const x = 320 - (wa + wb + gap) / 2;
    g.fillStyle = PAL[P]; g.fillText(a, x, 300); g.fillStyle = PAL[E]; g.fillText(b, x + wa + gap, 300);
    g.font = '600 26px "IBM Plex Mono", monospace'; g.textAlign = "center"; g.fillStyle = PAL[H]; g.fillText("SECONDS TO THE FIRST WORD", 320, 150);
  },
  // 1 · chat: a phone with your message and the reply
  (g) => {
    g.lineWidth = 6; g.strokeStyle = PAL[P]; rr(g, 180, 28, 280, 584, 44); g.stroke();
    g.fillStyle = PAL[H]; rr(g, 285, 50, 70, 12, 6); g.fill();
    g.fillStyle = PAL[P]; g.font = '700 27px "Hanken Grotesk", sans-serif'; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("FastClaude", 210, 104);
    g.lineWidth = 3; g.strokeStyle = PAL[I]; rr(g, 210, 128, 122, 32, 16); g.stroke();
    g.fillStyle = PAL[I]; g.font = '600 17px "Hanken Grotesk", sans-serif'; g.fillText("Opus 5.5", 230, 145);
    g.fillStyle = PAL[E]; rr(g, 266, 180, 168, 72, 20); g.fill();
    g.fillStyle = PAL[P]; [196, 214, 170, 205, 222, 150, 190, 120].forEach((w, k) => { rr(g, 210, 282 + k * 28, w, 11, 5.5); g.fill(); });
    g.lineWidth = 3; g.strokeStyle = PAL[I]; [0, 1, 2].forEach((k) => { rr(g, 210 + k * 72, 510, 62, 24, 12); g.stroke(); });
    g.strokeStyle = PAL[H]; rr(g, 204, 552, 232, 40, 20); g.stroke();
    g.fillStyle = PAL[E]; g.beginPath(); g.arc(414, 572, 13, 0, 6.283); g.fill();
  },
  // 2 · models: you, one beam, the gateway ring (procedural), three roads to the models
  (g) => {
    g.textBaseline = "middle"; g.textAlign = "center";
    g.fillStyle = PAL[H]; g.font = '600 25px "IBM Plex Mono", monospace'; g.fillText("ONE SIGN-IN · EVERY MODEL", 320, 56);
    g.lineWidth = 5; g.strokeStyle = PAL[H]; rr(g, 30, 262, 70, 116, 14); g.stroke();
    g.fillStyle = PAL[P]; [0, 1, 2].forEach((k) => { rr(g, 44, 290 + k * 22, 30 + (k % 2) * 12, 8, 4); g.fill(); });
    g.fillStyle = PAL[H]; g.font = '600 20px "IBM Plex Mono", monospace'; g.fillText("YOU", 65, 408);
    g.fillStyle = PAL[P]; for (let x = 114; x < 170; x += 15) { rr(g, x, 316, 9, 8, 4); g.fill(); }
    g.fillStyle = PAL[H]; g.fillText("GATEWAY", 256, 432);
    g.strokeStyle = PAL[R]; g.lineWidth = 6; g.beginPath(); g.arc(256, 196, 15, Math.PI, 0); g.stroke();
    g.fillStyle = PAL[R]; rr(g, 234, 194, 44, 34, 8); g.fill();
    [["Claude", E, 150], ["GPT", I, 320], ["o3 · Codex", G, 490]].forEach(([t, c, y]) => {
      g.strokeStyle = PAL[c]; g.lineWidth = 5; g.beginPath(); g.moveTo(338, 320); g.quadraticCurveTo(372, y, 420, y); g.stroke();
      g.lineWidth = 4; rr(g, 424, y - 30, 196, 60, 30); g.stroke();
      g.fillStyle = PAL[c]; g.font = '700 29px "Hanken Grotesk", sans-serif'; g.fillText(t, 522, y + 1);
    });
  },
  // 3 · speed: three lanes to the first word
  (g) => {
    g.textBaseline = "middle";
    [["Haiku 5.5", "0.25 s", G, 170], ["Sonnet 5.5", "0.39 s", I, 320], ["Opus 5.5 fast", "0.75 s", E, 470]].forEach(([n, t, c, y]) => {
      g.textAlign = "left"; g.fillStyle = PAL[P]; g.font = '700 26px "Hanken Grotesk", sans-serif'; g.fillText(n, 40, y - 46);
      g.textAlign = "right"; g.fillStyle = PAL[H]; g.font = '500 23px "IBM Plex Mono", monospace'; g.fillText(t, 600, y - 46);
      g.fillStyle = PAL[c]; rr(g, 40, y - 12, 560, 24, 12); g.fill();
    });
    g.fillStyle = PAL[H]; for (let y = 104; y < 500; y += 18) g.fillRect(614, y, 5, 9);
    g.textAlign = "center"; g.font = '500 18px "IBM Plex Mono", monospace'; g.fillText("SEND", 60, 560); g.fillText("FIRST WORD", 560, 560);
  },
  // 4 · human tone: a reply bubble, typing
  (g) => {
    g.lineWidth = 7; g.strokeStyle = PAL[P]; g.lineJoin = "round";
    g.beginPath(); g.moveTo(140, 110); g.lineTo(500, 110); g.arcTo(570, 110, 570, 180, 70); g.lineTo(570, 330); g.arcTo(570, 400, 500, 400, 70);
    g.lineTo(230, 400); g.lineTo(120, 470); g.lineTo(150, 400); g.arcTo(70, 400, 70, 330, 70); g.lineTo(70, 180); g.arcTo(70, 110, 140, 110, 70); g.closePath(); g.stroke();
    g.fillStyle = PAL[E]; [215, 320, 425].forEach((x) => { g.beginPath(); g.arc(x, 255, 34, 0, 6.283); g.fill(); });
    g.font = '600 20px "Hanken Grotesk", sans-serif'; g.textBaseline = "middle"; g.textAlign = "center"; g.lineWidth = 3;
    const chips = [["Off", H], ["South Indian", I], ["Tamil", H], ["Telugu", H], ["Light", H]];
    const ws = chips.map(([t]) => g.measureText(t).width + 34), tot = ws.reduce((a, b) => a + b, 0) + 12 * (chips.length - 1);
    let x = 320 - tot / 2;
    chips.forEach(([t, c], k) => { g.strokeStyle = PAL[c]; rr(g, x, 532, ws[k], 40, 20); g.stroke(); g.fillStyle = PAL[c]; g.fillText(t, x + ws[k] / 2, 553); x += ws[k] + 12; });
  },
  // 5 · code: a diff, red lines out and green lines in
  (g) => {
    g.lineWidth = 5; g.strokeStyle = PAL[H]; rr(g, 30, 70, 580, 500, 22); g.stroke();
    g.fillStyle = PAL[H]; [0, 1, 2].forEach((k) => { g.beginPath(); g.arc(62 + k * 26, 102, 8, 0, 6.283); g.fill(); });
    g.font = '500 20px "IBM Plex Mono", monospace'; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("src/upload/client.ts", 150, 103);
    g.fillRect(30, 130, 580, 2);
    const bar = (x, y, w, c) => { g.fillStyle = PAL[c]; rr(g, x, y - 6, w, 12, 6); g.fill(); };
    const sign = (s, y, c) => { g.fillStyle = PAL[c]; g.font = '700 26px "IBM Plex Mono", monospace'; g.fillText(s, 50, y + 1); };
    bar(90, 166, 240, P); bar(90, 196, 330, P);
    [[232, 380], [262, 300], [292, 170]].forEach(([y, w]) => { sign("−", y, R); bar(90, y, w, R); });
    [[338, 400, 90], [368, 330, 116], [398, 260, 116], [428, 300, 142], [458, 140, 116], [488, 360, 90]].forEach(([y, w, x]) => { sign("+", y, G); bar(x, y, w, G); });
    bar(90, 530, 40, P);
  },
  // 6 · hands-free: a microphone over a waveform
  (g) => {
    g.lineWidth = 7; g.strokeStyle = PAL[P]; g.lineCap = "round";
    rr(g, 272, 56, 96, 172, 48); g.stroke();
    g.beginPath(); g.arc(320, 166, 84, 0.12, Math.PI - 0.12); g.stroke();
    g.beginPath(); g.moveTo(320, 252); g.lineTo(320, 296); g.stroke();
    g.beginPath(); g.moveTo(270, 298); g.lineTo(370, 298); g.stroke();
    g.lineWidth = 4; [108, 138, 168].forEach((y) => { g.beginPath(); g.moveTo(292, y); g.lineTo(348, y); g.stroke(); });
    g.fillStyle = PAL[E];
    for (let k = 0, x = 40; x < 600; k++, x += 15) { const env = Math.exp(-Math.pow((x - 320) / 200, 2)); const h = 14 + 124 * env * (0.55 + 0.45 * Math.abs(Math.sin(k * 0.9))); rr(g, x, 430 - h / 2, 8, h, 4); g.fill(); }
    g.fillStyle = PAL[H]; g.font = '600 30px "IBM Plex Mono", monospace'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("LISTENING…", 320, 566);
  },
  // 7 · apps and sync: three devices hanging off one cloud
  (g) => {
    g.fillStyle = PAL[I]; [[292, 92, 34], [336, 76, 42], [378, 98, 30], [318, 110, 30], [356, 112, 28]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); });
    g.strokeStyle = PAL[E]; g.lineWidth = 6; g.lineCap = "round"; g.setLineDash([1, 13]);
    [[296, 132, 100, 256], [334, 146, 330, 236], [372, 132, 548, 268]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2, Math.min(b, d) + 10, c, d); g.stroke(); });
    g.setLineDash([]);
    g.strokeStyle = PAL[P]; g.fillStyle = PAL[P]; g.lineWidth = 6;
    rr(g, 46, 262, 112, 212, 18); g.stroke(); [0, 1, 2, 3].forEach((k) => { rr(g, 66, 300 + k * 32, 60 + (k % 2) * 14, 9, 4.5); g.fill(); });
    rr(g, 232, 244, 196, 136, 12); g.stroke();
    g.beginPath(); g.moveTo(204, 402); g.lineTo(456, 402); g.lineTo(440, 386); g.lineTo(220, 386); g.closePath(); g.fill();
    [0, 1, 2].forEach((k) => { rr(g, 252, 270 + k * 30, 120 + (k % 2) * 30, 9, 4.5); g.fill(); });
    rr(g, 486, 274, 128, 162, 14); g.stroke();
    g.fillStyle = PAL[I]; rr(g, 489, 277, 122, 26, 10); g.fill();
    g.fillStyle = PAL[P]; [0, 1, 2].forEach((k) => { rr(g, 504, 326 + k * 30, 70 + (k % 2) * 20, 9, 4.5); g.fill(); });
    g.strokeStyle = PAL[G]; g.lineWidth = 7; g.beginPath(); g.arc(330, 504, 20, Math.PI, 0); g.stroke();
    g.fillStyle = PAL[G]; rr(g, 302, 502, 56, 46, 10); g.fill();
  },
  // 8 · install: a terminal
  (g) => {
    g.strokeStyle = PAL[H]; g.lineWidth = 5; rr(g, 26, 112, 588, 396, 22); g.stroke();
    g.fillStyle = PAL[H]; [0, 1, 2].forEach((k) => { g.beginPath(); g.arc(58 + k * 24, 142, 7, 0, 6.283); g.fill(); });
    g.font = '500 18px "IBM Plex Mono", monospace'; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("PowerShell", 140, 143);
    g.fillRect(26, 168, 588, 2);
    g.font = '600 27px "IBM Plex Mono", monospace';
    const line = (y, parts) => { let x = 52; parts.forEach(([s, c]) => { g.fillStyle = PAL[c]; g.fillText(s, x, y); x += g.measureText(s).width; }); return x; };
    line(216, [["> ", E], ["npm i -g fastclaude-desktop", P]]);
    line(266, [["> ", E], ["fastclaude", P]]);
    line(316, [["✓ ", G], ["SHA-256 verified", H]]);
    line(366, [["✓ ", G], ["FastClaude installed", P]]);
    const x = line(430, [["> ", E]]);
    g.fillStyle = PAL[E]; g.fillRect(x, 414, 16, 32);
  },
  // 9 · closer: the logo, with a galaxy around it
  (g) => {
    g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = '800 400px "Hanken Grotesk", sans-serif'; g.fillStyle = PAL[P]; g.fillText("f", 292, 470);
    g.fillStyle = PAL[E]; g.beginPath(); g.arc(404, 436, 36, 0, 6.283); g.fill();
  },
];
const gauss = () => { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// procedural extras, in their own frame (the shader spins and tilts them)
const EXTRA = {
  0: { frac: 0.2, gen(o) { const a = Math.random() * 6.283, r = 5.35 + gauss() * 0.13; o[0] = Math.cos(a) * r; o[1] = gauss() * 0.05; o[2] = Math.sin(a) * r; const q = Math.random(); o[3] = q < 0.72 ? I : q < 0.88 ? P : E; } },
  2: { frac: 0.15, gen(o) { const a = Math.random() * 6.283, r = 1.22 + gauss() * 0.07; o[0] = Math.cos(a) * r; o[1] = Math.sin(a) * r; o[2] = gauss() * 0.07; const q = Math.random(); o[3] = q < 0.58 ? P : q < 0.8 ? I : E; } },
  9: { frac: 0.46, gen(o) {
    const arm = Math.floor(Math.random() * 3), r = 1.6 + Math.pow(Math.random(), 0.85) * 5.6;
    const th = arm * 2.0944 + r * 0.62 + gauss() * 0.22 * (1 + r * 0.06);
    o[0] = Math.cos(th) * r; o[1] = gauss() * 0.12 * (1.3 - r / 8); o[2] = Math.sin(th) * r;
    const q = Math.random(); o[3] = r < 3 ? (q < 0.6 ? P : E) : q < 0.68 ? I : q < 0.86 ? H : E;
  } },
};

// ─────────────── shaders ───────────────
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
i=mod289(i);vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
vec3 drift(vec3 p){return vec3(snoise(p),snoise(p+vec3(31.4,17.2,9.1)),snoise(p+vec3(-11.7,41.3,23.9)));}
`;
const VS = /* glsl */ `
uniform sampler2D uT;
uniform float uLayers, uA, uB, uF, uTime, uStill, uSize, uPR, uScale;
uniform float uGain[10];
uniform vec3 uMouse; uniform float uMouseOn;
uniform vec4 uShock;
uniform float uApplied, uVoice, uReveal, uSync, uPulse, uRoute, uForce, uGw;
uniform vec3 uPal[6];
attribute vec2 aUv;
attribute vec4 aRnd;
varying vec3 vColor; varying float vAlpha;
${NOISE}
vec3 pal(float c){ return c < .5 ? uPal[0] : c < 1.5 ? uPal[1] : c < 2.5 ? uPal[2] : c < 3.5 ? uPal[3] : c < 4.5 ? uPal[4] : uPal[5]; }
float gainOf(float L){ int k = int(L + .5); return uGain[k]; }
void shape(float L, out vec3 pos, out float a, out float ci, out float sz){
  vec4 tx = texture2D(uT, vec2(aUv.x, (aUv.y + L) / uLayers));
  pos = tx.xyz; float w = tx.w;
  float spin = step(15.5, w); w -= 16. * spin;
  float dust = step(7.5, w); ci = w - 8. * dust;
  float t = uTime; a = 1.; sz = 1.;
  if (dust > .5) {
    pos += .45 * vec3(sin(t * .21 + aRnd.x * 6.28), cos(t * .17 + aRnd.y * 6.28), sin(t * .13 + aRnd.z * 6.28));
    a = .3; sz = .8; return;
  }
  if (spin > .5 && abs(L - 2.) < .5) {
    // the gateway: a ring that turns in its own plane, stood at an angle so it reads as a portal
    float an = t * .45 * (1. - uStill); float cs = cos(an), sn = sin(an);
    pos.xy = mat2(cs, sn, -sn, cs) * pos.xy;
    float tl = .62; float ct = cos(tl), sl = sin(tl);
    pos.xz = mat2(ct, sl, -sl, ct) * pos.xz;
    pos.x += ${GX.toFixed(1)};
    a = (.28 + .5 * uGw) * (1. + uPulse * 1.3); sz = 1.08; return;
  }
  if (spin > .5) {
    float rr = length(pos.xz);
    float om = L < .5 ? .2 : .55 / (.45 + rr * .32);
    float an = t * om; float cs = cos(an), sn = sin(an);
    pos.xz = mat2(cs, sn, -sn, cs) * pos.xz;
    float tl = L < .5 ? .3 : .52; float ct = cos(tl), st = sin(tl);
    pos.yz = mat2(ct, st, -st, ct) * pos.yz;
    if (L > .5) pos.z -= .6;
    a = L < .5 ? .62 : .5 + .4 * smoothstep(5., 1.5, rr); sz = 1.05; return;
  }
  a = gainOf(L);
  if (abs(L - 1.) < .5 && ci < .5 && abs(pos.x) < 1.85 && pos.y < .75 && pos.y > -2.8) {
    float edge = .7 - uReveal * 3.6;
    a *= mix(.07, 1., smoothstep(edge - .12, edge + .12, pos.y));
  }
  if (abs(L - 2.) < .5) {
    if (ci > 3.5 && ci < 4.5) a *= uForce; // the padlock only shows when the gateway forces one model
    if (ci < .5 && pos.x > -3.35 && pos.x < -2.2 && abs(pos.y) < .2) a *= mix(.45 + 1.4 * pow(.5 + .5 * sin(pos.x * 6. - t * 10.), 4.), 1., uStill);
    if (ci > .5 && ci < 3.5) {
      float on = 1. - clamp(abs(ci - 1. - uRoute), 0., 1.);
      float off = mix(.3, .06, uForce);
      if (pos.x < 1.6) a *= mix(off, mix(.5 + 1.7 * pow(.5 + .5 * sin(pos.x * 7. - t * 11.), 5.), 1.2, uStill), on);
      else { a *= mix(off + .1, .95, on); pos.z += on * .35; }
    }
  }
  if (abs(L - 3.) < .5 && ci > .5 && ci < 3.5) {
    float T = ci > 2.5 ? .25 : ci > 1.5 ? .39 : .75;
    float u = (pos.x + 4.375) / 8.75;
    float head = mix(clamp((mod(t, 3.8) - .35) / (T * 3.4), 0., 1.), 1., uStill);
    float lit = 1. - smoothstep(head - .004, head + .004, u);
    a *= mix(.13, 1.15, lit);
    pos.z += exp(-abs(u - head) * 26.) * .7 * (1. - step(.999, head));
  }
  if (abs(L - 4.) < .5 && ci > .5 && ci < 1.5) pos.y += sin(t * 7. - pos.x * 1.4) * .2 * (1. - uStill);
  if (abs(L - 5.) < .5) {
    if (ci > 3.5 && ci < 4.5) { a *= 1. - uApplied; pos += uApplied * vec3((aRnd.x - .5) * 8., (aRnd.y - .25) * 5., (aRnd.z - .5) * 7.); }
    if (ci > 2.5 && ci < 3.5) { a *= mix(.42, 1.1, uApplied); pos.y += uApplied * 1.41; }
    if (ci < .5 && pos.y < -3.) pos.y += uApplied * 1.41;
  }
  if (abs(L - 6.) < .5 && ci > .5 && ci < 1.5) {
    float yc = -1.719;
    float amp = mix(.16 + .84 * abs(sin(t * 4.2 + pos.x * 1.3 + sin(t * 1.7 + pos.x * .4) * 2.)) * uVoice, .7, uStill);
    pos.y = yc + (pos.y - yc) * amp;
  }
  if (abs(L - 7.) < .5 && ci > .5 && ci < 1.5) {
    float d = length(pos.xy - vec2(.25, 3.6));
    a *= .22 + .78 * pow(.5 + .5 * sin(d * 2.6 - t * (5. + uSync * 9.)), 3.) * (1. - uStill) + uStill * .6;
  }
  if (abs(L - 8.) < .5 && ci > .5 && ci < 1.5 && pos.x > -3.85 && pos.y < -1.2) a *= mix(step(0., sin(t * 6.3)), 1., uStill);
  a *= 1. + uPulse * .9;
}
void main(){
  vec3 pA, pB; float aA, aB, cA, cB, sA, sB;
  shape(uA, pA, aA, cA, sA);
  shape(uB, pB, aB, cB, sB);
  float st = aRnd.x * .42;
  float e = smoothstep(st, st + .58, uF);
  vec3 pos = mix(pA, pB, e);
  float mid = sin(3.14159 * e);
  pos += drift(pos * .2 + vec3(0., 0., uTime * .12 + aRnd.w)) * mid * (2.2 + aRnd.y * 2.2);
  vec2 d = pos.xy - uMouse.xy; float r = length(d);
  float push = (1. - smoothstep(0., 1.9, r)) * uMouseOn;
  pos.xy += d / max(r, 1e-3) * push * .95; pos.z += push * 1.4;
  float age = uTime - uShock.w;
  if (age > 0. && age < 3.) {
    vec3 sd = pos - uShock.xyz; float sr = length(sd);
    pos += normalize(sd + vec3(1e-4)) * exp(-pow(sr - age * 7.5, 2.) * .7) * exp(-age * 1.3) * 1.5;
  }
  vColor = mix(pal(cA), pal(cB), e);
  vAlpha = mix(aA, aB, e) * (1. - mid * .35) + push * .5;
  vec4 mv = modelViewMatrix * vec4(pos, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPR * uScale * mix(sA, sB, e) * (.6 + aRnd.z * .8) * (${CAMZ.toFixed(1)} / -mv.z);
}
`;
const FS = /* glsl */ `
varying vec3 vColor; varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, 0., d); a *= a;
  gl_FragColor = vec4(vColor, a * vAlpha);
}
`;

async function boot() {
  let mobile = innerWidth <= 760;
  const SIDE = mobile ? 136 : 192, COUNT = SIDE * SIDE;
  const dc = document.getElementById("dotcount"); if (dc) dc.textContent = COUNT.toLocaleString("en-US");
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setClearColor(0x0A0716, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 200);
  camera.position.set(0, 0, CAMZ);
  const halfH = CAMZ * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  // backdrop: a soft violet glow behind the swarm (colours given in linear space)
  const bgU = { uA: { value: new THREE.Color("#0A0716") }, uB: { value: new THREE.Color("#1C1240") }, uC: { value: new THREE.Vector2(0.72, 0.55) }, uAspect: { value: 1 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: bgU, depthWrite: false, depthTest: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .999, 1.); }",
    fragmentShader: "varying vec2 vUv; uniform vec3 uA, uB; uniform vec2 uC; uniform float uAspect; void main(){ vec2 p = vUv - uC; p.x *= uAspect; float g = smoothstep(.95, 0., length(p)); gl_FragColor = vec4(mix(uA, uB, g * g), 1.); }",
  }));
  bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);

  // ── targets → one float texture ──
  const atlas = new Float32Array(COUNT * 4 * LAYERS);
  const gains = new Array(LAYERS).fill(0.6);
  const fontsReady = Promise.all(['900 120px "Doto"', '700 40px "Hanken Grotesk"', '800 200px "Hanken Grotesk"', '600 24px "IBM Plex Mono"', '500 24px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
  await Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2600))]).catch(() => {});
  const palRGB = PAL.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const nearest = (r, g, b) => { let best = 0, bd = 1e9; for (let k = 0; k < palRGB.length; k++) { const c = palRGB[k], dd = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (dd < bd) { bd = dd; best = k; } } return best; };
  const cv = document.createElement("canvas"); cv.width = cv.height = CAN;
  const cg = cv.getContext("2d", { willReadFrequently: true });
  const o = [0, 0, 0, 0];
  for (let L = 0; L < LAYERS; L++) {
    cg.clearRect(0, 0, CAN, CAN); cg.save(); DRAW[L](cg); cg.restore();
    const d = cg.getImageData(0, 0, CAN, CAN).data;
    const lit = [], lc = [];
    for (let i = 0, n = CAN * CAN; i < n; i++) { if (d[i * 4 + 3] < 150) continue; lit.push(i); lc.push(nearest(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])); }
    const ex = EXTRA[L], dustF = 0.07, exF = ex ? ex.frac : 0;
    const shapeN = COUNT * (1 - dustF - exF);
    // brightness per layer: dense drawings get dimmer dots so the additive glow keeps its colour
    gains[L] = lit.length ? Math.min(0.62, Math.max(0.16, 0.3 * Math.pow(lit.length / shapeN, 0.75))) : 0.5;
    const base = L * COUNT * 4;
    for (let i = 0; i < COUNT; i++) {
      const q = Math.random(), k = base + i * 4;
      if (q < dustF || !lit.length) {
        const u = Math.random() * 2 - 1, th = Math.random() * 6.283, s = Math.sqrt(1 - u * u), r = 6.5 + Math.random() * 10;
        atlas[k] = Math.cos(th) * s * r * 1.3; atlas[k + 1] = Math.sin(th) * s * r * 0.8; atlas[k + 2] = u * r * 0.5 - 3;
        atlas[k + 3] = (Math.random() < 0.18 ? I : H) + 8;
      } else if (q < dustF + exF) {
        ex.gen(o); atlas[k] = o[0]; atlas[k + 1] = o[1]; atlas[k + 2] = o[2]; atlas[k + 3] = o[3] + 16;
      } else {
        const j = (Math.random() * lit.length) | 0, px = lit[j] % CAN + Math.random() - 0.5, py = (lit[j] / CAN | 0) + Math.random() - 0.5, c = lc[j];
        atlas[k] = (px / CAN - 0.5) * 10; atlas[k + 1] = (0.5 - py / CAN) * 10; atlas[k + 2] = (Math.random() - 0.5) * 0.22 + DEPTH[c];
        atlas[k + 3] = c;
      }
    }
  }
  const tex = new THREE.DataTexture(atlas, SIDE, SIDE * LAYERS, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;

  // ── the dots ──
  const geo = new THREE.BufferGeometry();
  const uvs = new Float32Array(COUNT * 2), rnd = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    uvs[i * 2] = ((i % SIDE) + 0.5) / SIDE; uvs[i * 2 + 1] = (Math.floor(i / SIDE) + 0.5) / SIDE;
    rnd[i * 4] = Math.random(); rnd[i * 4 + 1] = Math.random(); rnd[i * 4 + 2] = Math.random(); rnd[i * 4 + 3] = Math.random() * 10;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geo.setAttribute("aUv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 4));
  const U = {
    uT: { value: tex }, uLayers: { value: LAYERS }, uA: { value: 0 }, uB: { value: 1 }, uF: { value: 0 }, uTime: { value: REDUCE ? 1.9 : 0 }, uStill: { value: REDUCE ? 1 : 0 },
    uSize: { value: 3.8 }, uPR: { value: pr }, uScale: { value: 1 }, uGain: { value: gains },
    uMouse: { value: new THREE.Vector3(99, 99, 0) }, uMouseOn: { value: 0 }, uShock: { value: new THREE.Vector4(0, 0, 0, -100) },
    uApplied: { value: 0 }, uVoice: { value: 0.55 }, uReveal: { value: 1 }, uSync: { value: 0 }, uPulse: { value: 0 },
    uRoute: { value: 0 }, uForce: { value: 0 }, uGw: { value: 0 },
    uPal: { value: PAL.map((h) => new THREE.Color(h)) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false;
  const group = new THREE.Group(); group.add(points); scene.add(group);

  // ── glow ──
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), mobile ? 0.55 : 0.62, 0.55, 0.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── where the drawing sits for each section (pixels → world) ──
  const scenes = [...document.querySelectorAll("[data-scene]")];
  const colRight = [];
  function measureCols() { scenes.forEach((s, i) => { const c = s.querySelector(".col"); colRight[i] = c ? c.getBoundingClientRect().right : innerWidth * 0.45; }); }
  function layoutFor(i, out) {
    const W = innerWidth, Hh = innerHeight, upp = 2 * halfH / Hh;
    let cx, cy, size;
    if (mobile) { size = i === 0 ? Math.min(Hh * 0.34, W * 0.86) : Math.min(Hh * 0.42, W * 0.9); cx = W / 2; cy = Hh * (i === 0 ? 0.19 : 0.265); }
    else if (i === 5) { const l = Math.max(colRight[5] || 0, W * 0.5) + 30, r = W - 40; size = Math.min(Hh * 0.4, r - l); cx = (l + r) / 2; cy = Hh * 0.3; }
    else { const l = (colRight[i] || W * 0.45) + 36, r = W - 36; size = Math.min(Hh * (i === 9 ? 0.62 : 0.7), r - l); cx = (l + r) / 2; cy = Hh * 0.52; }
    out.x = (cx - W / 2) * upp; out.y = -(cy - Hh / 2) * upp; out.s = Math.max(0.2, size * upp / 10);
  }
  const LA = { x: 0, y: 0, s: 1 }, LB = { x: 0, y: 0, s: 1 };

  // ── live state from the demos ──
  const S = { applied: 0, voice: 0.55, reveal: 1, sync: 0, pulse: 0, route: 0, force: 0, gw: 0 };
  const shock = (x = 0, y = 0) => { U.uShock.value.set(x, y, 0, U.uTime.value); };
  addEventListener("fc:demo", (ev) => {
    const d = ev.detail || {}, w = d.widget;
    if (w === "chat") {
      if (d.type === "send") { S.reveal = 0; U.uReveal.value = REDUCE ? 1 : 0; shock(0, 1.5); }
      if (d.type === "first") S.pulse = 1;
      if (d.type === "token") S.reveal = Math.min(1, (d.n || 0) / 520);
      if (d.type === "done") S.reveal = 1;
      if (d.type === "model") S.pulse = 0.7;
    }
    if (w === "code") {
      if (d.type === "apply") S.applied = 1;
      if (d.type === "undo" || d.type === "diff" || d.type === "run") S.applied = 0;
      if (d.type === "pr" || d.type === "push") { S.pulse = 1; shock(0, 0); }
    }
    if (w === "tone") S.pulse = 0.8;
    if (w === "hands") { if (d.type === "listen") S.voice = d.on ? 1 : 0.3; if (d.type === "answer") S.voice = 0.75; if (d.type === "done") S.voice = 0.3; }
    if (w === "link" && d.type === "synced") { S.sync = 1; S.pulse = 0.8; shock(0.25, 3.6); }
    if (w === "receipt") S.pulse = 0.6;
    if (w === "gateway") {
      if (d.type === "route") { S.route = Math.max(0, d.g); S.force = d.forced ? 1 : 0; S.gw = d.gw ? 1 : 0; S.pulse = Math.max(S.pulse, 0.5); }
      if (d.type === "use" || d.type === "send") { S.pulse = 0.8; shock(GX, 0); }
      if (d.type === "first") S.pulse = 1;
    }
    if (REDUCE) { U.uApplied.value = S.applied; U.uVoice.value = S.voice; U.uReveal.value = S.reveal; U.uRoute.value = S.route; U.uForce.value = S.force; U.uGw.value = S.gw; render(); }
  });
  addEventListener("fc:tab", () => { S.pulse = 0.7; if (REDUCE) render(); });

  // ── pointer: the dots make room; a click on empty space sends a shockwave ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), lray = new THREE.Ray(), mouseL = new THREE.Vector3(99, 99, 0);
  function pointerLocal() {
    if (FC.px == null) return false;
    ndc.set(FC.px / innerWidth * 2 - 1, -(FC.py / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    inv.copy(group.matrixWorld).invert(); lray.copy(ray.ray).applyMatrix4(inv);
    if (Math.abs(lray.direction.z) < 1e-4) return false;
    const t = -lray.origin.z / lray.direction.z; mouseL.copy(lray.origin).addScaledVector(lray.direction, t);
    return true;
  }
  canvas.addEventListener("click", () => { if (pointerLocal()) { U.uShock.value.set(mouseL.x, mouseL.y, 0, U.uTime.value); S.pulse = 0.4; if (REDUCE) render(); } });

  // ── caption: what the swarm is drawing ──
  const cap = document.getElementById("formcap"); let capI = -1;
  function caption(i) {
    if (!cap || i === capI) return; capI = i;
    if (REDUCE) { cap.textContent = NAMES[i]; return; }
    cap.classList.add("swap"); setTimeout(() => { cap.textContent = NAMES[i]; cap.classList.remove("swap"); }, 220);
  }

  function resize() {
    mobile = innerWidth <= 760;
    pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    bgU.uAspect.value = camera.aspect; bgU.uC.value.set(mobile ? 0.5 : 0.72, mobile ? 0.74 : 0.52);
    U.uPR.value = pr; measureCols();
    if (REDUCE) render();
  }
  addEventListener("resize", resize);
  if ("ResizeObserver" in window) new ResizeObserver(() => measureCols()).observe(document.body);

  const smooth = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
  let last = performance.now(), mouseOn = 0;
  function render() {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!REDUCE) U.uTime.value += dt;
    const p = Math.max(0, Math.min(LAYERS - 1, FC.p || 0));
    const i = Math.min(LAYERS - 2, Math.floor(p)), f = p - i;
    U.uA.value = i; U.uB.value = i + 1; U.uF.value = f;
    caption(Math.round(p));
    // layout follows the same blend as the dots
    layoutFor(i, LA); layoutFor(i + 1, LB);
    const e = smooth(0.2, 0.8, f);
    const s = LA.s + (LB.s - LA.s) * e;
    group.position.set(LA.x + (LB.x - LA.x) * e, LA.y + (LB.y - LA.y) * e, 0);
    group.scale.setScalar(s); U.uScale.value = s;
    const t = U.uTime.value;
    group.rotation.y = REDUCE ? -0.08 : (FC.mx || 0) * 0.32 + Math.sin(t * 0.23) * 0.1 - 0.06;
    group.rotation.x = REDUCE ? 0.03 : -(FC.my || 0) * 0.18 + Math.sin(t * 0.17) * 0.04;
    group.updateMatrixWorld();
    // pointer
    const fresh = FC.pt && now - FC.pt < 2500 && !REDUCE;
    mouseOn += ((fresh && pointerLocal() ? 1 : 0) - mouseOn) * (1 - Math.pow(0.002, dt));
    if (fresh) U.uMouse.value.copy(mouseL);
    U.uMouseOn.value = mouseOn;
    // state
    const k = REDUCE ? 1 : 1 - Math.pow(0.02, dt);
    U.uApplied.value += (S.applied - U.uApplied.value) * (REDUCE ? 1 : 1 - Math.pow(0.15, dt));
    U.uVoice.value += (S.voice - U.uVoice.value) * k;
    U.uReveal.value += (S.reveal - U.uReveal.value) * (REDUCE ? 1 : 1 - Math.pow(0.001, dt));
    S.sync *= Math.pow(0.25, dt); U.uSync.value = S.sync;
    const kr = REDUCE ? 1 : 1 - Math.pow(0.03, dt);
    U.uRoute.value += (S.route - U.uRoute.value) * kr; U.uForce.value += (S.force - U.uForce.value) * kr; U.uGw.value += (S.gw - U.uGw.value) * kr;
    S.pulse *= Math.pow(0.04, dt); U.uPulse.value = REDUCE ? 0 : S.pulse;
    composer.render(dt);
  }
  measureCols(); resize();
  if (document.fonts) document.fonts.ready.then(() => { measureCols(); if (REDUCE) render(); });
  if (REDUCE) { render(); addEventListener("fc:scroll", render); }
  else (function loop() { render(); requestAnimationFrame(loop); })();
}
