// FastClaude · Liquid — one raymarched liquid-chrome form that pours itself into each feature.
// Every pixel is a ray marched through signed distance fields; scrolling blends the field of one
// section's shape into the next, so the metal melts between forms. The cursor is a droplet that
// merges with the mass. Chat and code events from the demos pour into it.
import * as THREE from "three";

const REDUCE = !!window.FC_REDUCE;
const FC = window.FC || (window.FC = { p: 0, vel: 0, mx: 0, my: 0 });
const canvas = document.getElementById("gl");
const capEl = document.getElementById("formcap");
const Q = new URLSearchParams(location.search).get("q");

// section index → form
const STAGE = [0, 1, 8, 2, 3, 4, 5, 6, 7, 7];
const NAMES = ["a drop", "a conversation", "a gateway", "the first splash", "someone typing", "code", "a microphone", "three devices, linked", "a drop", "a drop"];
const DIST = [1.0, 1.0, 1.12, 1.0, 1.12, 1.0, 1.5, 0.98, 1.42];

const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform int uA;
uniform int uB;
uniform float uMix;
uniform vec3 uCam;
uniform vec3 uTgt;
uniform vec2 uShift;
uniform float uFocal;
uniform vec3 uDrop;
uniform float uDropR;
uniform float uWob;
uniform float uPour;
uniform float uRoute;
uniform float uForce;
uniform float uGw;
#define PI 3.14159265
float T;

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b - a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0 - h); }
float sdSphere(vec3 p, float r){ return length(p) - r; }
float sdBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
float sdRRect(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float sdSlab(vec3 p, vec2 b, float cr, float th, float rr){
  float d = sdRRect(p.xy, b - rr, cr - rr);
  vec2 w = vec2(d, abs(p.z) - (th - rr));
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - rr;
}
float sdCyl(vec3 p, float R, float h, float rr){ vec2 d = vec2(length(p.xz) - (R - rr), abs(p.y) - (h - rr)); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - rr; }
float sdRing(vec3 p, float R, float r){ return length(vec2(length(p.xy) - R, p.z)) - r; }

// 0 · a drop with droplets in orbit
float s0(vec3 p){
  float d = sdSphere(p, 1.0 + 0.03*sin(T*1.3));
  for (int i = 0; i < 6; i++){
    float f = float(i);
    float a = T*(0.32 + 0.06*f) + f*1.047;
    float r = 1.62 + 0.32*sin(T*0.55 + f*2.1);
    vec3 c = vec3(cos(a)*r, sin(a*1.3 + f)*0.8, sin(a)*r*0.55);
    d = smin(d, sdSphere(p - c, 0.17 + 0.05*mod(f, 3.0)), 0.5);
  }
  return d;
}
// 1 · chat: three bubbles, tokens pouring into the reply
float bubble(vec3 p, vec2 b, float side){
  float d = sdSlab(p, b, b.y, 0.17, 0.1);
  return smin(d, sdSphere(p - vec3(side*(b.x - 0.18), -b.y + 0.02, 0.0), 0.11), 0.14);
}
float s1(vec3 p){
  vec3 q = p; q.xz *= rot(0.22*sin(T*0.3));
  float d = bubble(q - vec3(-0.5, 0.98 + 0.05*sin(T*1.1), 0.12), vec2(0.78, 0.27), -1.0);
  d = min(d, bubble(q - vec3(0.32, 0.02 + 0.05*sin(T*0.9 + 1.0), -0.12), vec2(1.08, 0.36), 1.0));
  d = min(d, bubble(q - vec3(-0.42, -0.98 + 0.05*sin(T*1.3 + 2.0), 0.06), vec2(0.66, 0.27), -1.0));
  for (int i = 0; i < 3; i++){
    float f = float(i);
    float ph = fract(T*(0.5 + uPour) + f/3.0);
    d = smin(d, sdSphere(q - vec3(1.0 - f*0.25, 1.95 - ph*1.55, -0.12), 0.085*(1.0 - 0.4*ph)), 0.22);
  }
  return d;
}
// 2 · speed: a drop lands, ripples run out, a jet springs back
float s2(vec3 p){
  float cyc = fract(T*0.4), hit = 0.34;
  vec3 q = p - vec3(0.0, -0.95, 0.0);
  float r = length(q.xz);
  float k = clamp((cyc - hit)/(1.0 - hit), 0.0, 1.0);
  float wave = step(hit, cyc)*0.085*sin(r*8.5 - k*15.0)*exp(-abs(r - k*2.3)*2.6)*(1.0 - k);
  float d = sdCyl(q - vec3(0.0, wave, 0.0), 1.75, 0.07, 0.07);
  if (cyc < hit) d = smin(d, sdSphere(p - vec3(0.0, mix(2.3, -0.82, pow(cyc/hit, 2.0)), 0.0), 0.2), 0.3);
  float jt = clamp((cyc - hit - 0.04)/0.36, 0.0, 1.0);
  float jh = sin(jt*PI)*1.05;
  d = smin(d, sdCap(p, vec3(0.0, -0.9, 0.0), vec3(0.0, -0.9 + jh, 0.0), 0.1 + 0.05*(1.0 - jh)), 0.22);
  float dt = clamp((jt - 0.45)/0.55, 0.0, 1.0);
  if (dt > 0.0) d = smin(d, sdSphere(p - vec3(0.0, 0.15 + dt*0.5 - dt*dt*1.2, 0.0), 0.09*(1.0 - dt*0.3)), 0.12);
  return d;
}
// 3 · human tone: a speech bubble, dots typing
float s3(vec3 p){
  vec3 q = p - vec3(0.0, 0.12, 0.0); q.xz *= rot(-0.28 + 0.14*sin(T*0.4));
  float d = sdSlab(q, vec2(1.35, 0.7), 0.42, 0.24, 0.12);
  d = smin(d, sdCap(q, vec3(-0.8, -0.55, 0.0), vec3(-1.12, -1.02, 0.0), 0.05), 0.24);
  for (int i = 0; i < 3; i++){
    float f = float(i);
    float hop = max(0.0, sin(T*5.0 - f*0.9));
    d = smin(d, sdSphere(q - vec3(-0.58 + f*0.58, hop*0.16, 0.27), 0.17), 0.1);
  }
  return d;
}
// 4 · code: </>, dripping
float s4(vec3 p){
  vec3 q = p; q.xz *= rot(0.38*sin(T*0.35)); q.xy *= rot(0.04*sin(T*0.5));
  float r = 0.16;
  float d = min(sdCap(q, vec3(-0.72, 0.78, 0.0), vec3(-1.55, 0.0, 0.0), r), sdCap(q, vec3(-1.55, 0.0, 0.0), vec3(-0.72, -0.78, 0.0), r));
  d = min(d, sdCap(q, vec3(0.36, 1.05, 0.0), vec3(-0.36, -1.05, 0.0), r));
  d = min(d, min(sdCap(q, vec3(0.72, 0.78, 0.0), vec3(1.55, 0.0, 0.0), r), sdCap(q, vec3(1.55, 0.0, 0.0), vec3(0.72, -0.78, 0.0), r)));
  float ph = fract(T*0.45);
  return smin(d, sdSphere(q - vec3(-0.36, -1.1 - ph*1.1, 0.0), 0.1*(1.0 - ph*0.6)), 0.25);
}
// 5 · hands-free: a microphone sending rings
float s5(vec3 p){
  vec3 q = p - vec3(0.0, 0.15, 0.0); q.xz *= rot(0.4*sin(T*0.3));
  float d = sdCap(q, vec3(0.0, 0.3, 0.0), vec3(0.0, 0.95, 0.0), 0.42);
  vec3 y = q - vec3(0.0, 0.5, 0.0);
  d = min(d, max(sdRing(y, 0.62, 0.055), y.y));
  d = min(d, sdCap(q, vec3(0.0, -0.12, 0.0), vec3(0.0, -0.95, 0.0), 0.07));
  d = min(d, sdCyl(q - vec3(0.0, -1.0, 0.0), 0.5, 0.06, 0.05));
  for (int i = 0; i < 2; i++){
    float ph = fract(T*0.42 + float(i)*0.5);
    d = smin(d, sdRing(q - vec3(0.0, 0.62, 0.0), 0.75 + ph*1.35, 0.04*(1.0 - ph) + 0.004), 0.08);
  }
  return d;
}
// 6 · sync: phone, laptop and browser joined by liquid bridges
float s6(vec3 p){
  vec3 q = p; q.xz *= rot(0.22*sin(T*0.25));
  vec3 A = vec3(-1.85, 0.05, 0.25), B = vec3(0.0, 0.1, -0.2), C = vec3(1.85, 0.05, 0.25);
  float d = sdBox(q - A, vec3(0.36, 0.7, 0.06), 0.06);
  float base = sdBox(q - (B + vec3(0.0, -0.58, 0.28)), vec3(0.88, 0.04, 0.5), 0.04);
  vec3 s = q - (B + vec3(0.0, 0.04, -0.22)); s.yz *= rot(-0.18);
  d = min(d, min(base, sdBox(s, vec3(0.88, 0.58, 0.035), 0.035)));
  d = min(d, sdBox(q - C, vec3(0.62, 0.46, 0.05), 0.08));
  vec3 a1 = A + vec3(0.3, 0.0, 0.0), b1 = B + vec3(-0.85, 0.0, 0.0), b2 = B + vec3(0.85, 0.0, 0.0), c1 = C + vec3(-0.55, 0.0, 0.0);
  d = smin(d, min(sdCap(q, a1, b1, 0.035), sdCap(q, b2, c1, 0.035)), 0.14);
  for (int i = 0; i < 3; i++){
    float ph = fract(T*0.38 + float(i)/3.0);
    d = smin(d, sdSphere(q - mix(a1, b1, ph), 0.075), 0.12);
    d = smin(d, sdSphere(q - mix(c1, b2, ph), 0.075), 0.12);
  }
  return d;
}
// 7 · install: one drop
float s7(vec3 p){
  vec3 q = p - vec3(0.0, -0.15, 0.0);
  float d = smin(sdSphere(q, 0.95), sdCap(q, vec3(0.0, 0.2, 0.0), vec3(0.0, 1.6, 0.0), 0.05), 0.95);
  return d + 0.015*sin(q.y*10.0 - T*2.4)*smoothstep(0.4, -0.8, q.y);
}

// 8 · models: a drop pours through the gateway ring and on into the model that answers
float s8(vec3 p){
  vec3 q = p; q.xz *= rot(0.22*sin(T*0.3));
  vec3 G = vec3(-0.25, 0.0, 0.0), S = vec3(-1.7, 0.05, 0.2);
  vec3 g = q - G; g.xz *= rot(0.95);
  float d = sdRing(g.zyx, 0.6*mix(0.8, 1.0, uGw), 0.06 + 0.03*uGw);
  d = min(d, sdSphere(q - S, 0.34 + 0.025*sin(T*1.7)));
  d = smin(d, sdCap(q, S, G, 0.04), 0.2);
  vec3 O0 = vec3(1.3, 0.9, -0.25), O1 = vec3(1.55, 0.0, 0.15), O2 = vec3(1.3, -0.9, -0.25);
  vec3 O[3]; O[0] = O0; O[1] = O1; O[2] = O2;
  for (int i = 0; i < 3; i++){
    float w = 1.0 - clamp(abs(uRoute - float(i)), 0.0, 1.0);
    float r = mix(mix(0.17, 0.05, uForce), 0.43 + 0.025*sin(T*2.0 + float(i)), w);
    d = smin(d, sdSphere(q - O[i], r), 0.22);
    d = smin(d, sdCap(q, G, O[i], mix(mix(0.028, 0.004, uForce), 0.05, w)), 0.12);
  }
  vec3 Os = uRoute < 1.0 ? mix(O0, O1, uRoute) : mix(O1, O2, uRoute - 1.0);
  for (int i = 0; i < 3; i++){
    float f = float(i);
    float ph = fract(T*(0.42 + uPour*0.6) + f/3.0);
    d = smin(d, sdSphere(q - mix(S, G, ph), 0.07), 0.12);
    d = smin(d, sdSphere(q - mix(G, Os, ph), 0.08), 0.14);
  }
  return d;
}

float stage(int id, vec3 p){
  if (id == 0) return s0(p);
  if (id == 1) return s1(p);
  if (id == 2) return s2(p);
  if (id == 3) return s3(p);
  if (id == 4) return s4(p);
  if (id == 5) return s5(p);
  if (id == 6) return s6(p);
  if (id == 7) return s7(p);
  return s8(p);
}
float map(vec3 p){
  float d = stage(uA, p);
  if (uMix > 0.002){
    d = mix(d, stage(uB, p), uMix);
    d += sin(uMix*PI)*0.12*sin(p.x*3.1 + T*2.0)*sin(p.y*2.7 - T*1.7)*sin(p.z*3.3 + T*1.3);
  }
  d += uWob*0.045*sin(p.x*4.0 + T*3.0)*sin(p.y*3.5 + T*2.3)*sin(p.z*4.5 + T*2.7);
  return smin(d, length(p - uDrop) - uDropR, 0.5);
}
vec3 calcN(vec3 p){
  const vec2 e = vec2(1.0, -1.0)*0.0015;
  return normalize(e.xyy*map(p + e.xyy) + e.yyx*map(p + e.yyx) + e.yxy*map(p + e.yxy) + e.xxx*map(p + e.xxx));
}
float calcAO(vec3 p, vec3 n){
  float o = 0.0, s = 1.0;
  for (int i = 1; i <= 4; i++){ float h = 0.04 + 0.12*float(i); o += (h - map(p + n*h))*s; s *= 0.7; }
  return clamp(1.0 - 1.6*o, 0.0, 1.0);
}
// the studio the chrome reflects: pale sky, dark floor, a softbox, an ember strip and a cyan strip
vec3 env(vec3 d){
  float y = d.y, az = atan(d.x, d.z);
  vec3 sky = mix(vec3(0.78, 0.82, 0.88), vec3(0.98, 0.99, 1.0), smoothstep(0.0, 0.9, y));
  vec3 ground = mix(vec3(0.1, 0.11, 0.14), vec3(0.34, 0.36, 0.4), smoothstep(-0.7, -0.04, y));
  vec3 c = mix(ground, sky, smoothstep(-0.12, 0.04, y));
  c += vec3(0.9, 0.93, 1.0)*0.4*exp(-abs(y - 0.02)*36.0);
  c += vec3(2.4)*smoothstep(0.6, 0.9, y)*smoothstep(1.4, 0.3, abs(az));
  c += vec3(1.0, 0.36, 0.14)*2.6*smoothstep(0.17, 0.0, abs(az - 2.15))*smoothstep(-0.08, 0.15, y)*smoothstep(0.8, 0.45, y);
  c += vec3(0.2, 0.72, 1.0)*1.8*smoothstep(0.11, 0.0, abs(az + 1.95))*smoothstep(-0.08, 0.15, y)*smoothstep(0.72, 0.4, y);
  c += vec3(1.0, 0.55, 0.35)*0.35*smoothstep(-0.05, -0.5, y)*smoothstep(1.2, 0.0, abs(az - 3.14159));
  return c;
}
vec3 backdrop(vec2 uv, vec3 ro, vec3 rd){
  vec3 c = mix(vec3(0.855, 0.878, 0.91), vec3(0.957, 0.966, 0.978), smoothstep(-1.2, 1.0, uv.y));
  if (rd.y < 0.0){
    float tf = (-1.34 - ro.y)/rd.y;
    vec3 fp = ro + rd*tf;
    float sh = smoothstep(1.15, 0.0, map(fp + vec3(0.0, 0.32, 0.0)));
    c *= 1.0 - 0.3*sh*smoothstep(7.0, 1.5, length(fp.xz));
  }
  return c;
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }

void main(){
  T = uTime;
  vec2 uv = (gl_FragCoord.xy*2.0 - uRes)/uRes.y;
  vec3 ro = uCam;
  vec3 fw = normalize(uTgt - uCam), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
  vec2 sv = uv - uShift;
  vec3 rd = normalize(fw*uFocal + rt*sv.x + up*sv.y);
  vec3 col = backdrop(uv, ro, rd);
  float bR = 3.7;
  float b = dot(ro, rd), c = dot(ro, ro) - bR*bR, h = b*b - c;
  if (h > 0.0){
    h = sqrt(h);
    float t = max(0.0, -b - h), tmax = -b + h;
    bool hit = false;
    for (int i = 0; i < 100; i++){
      float d = map(ro + rd*t);
      if (d < 0.0012*t){ hit = true; break; }
      t += d*0.82;
      if (t > tmax) break;
    }
    if (hit){
      vec3 p = ro + rd*t;
      vec3 n = calcN(p);
      float ndv = clamp(dot(n, -rd), 0.0, 1.0);
      vec3 F = mix(vec3(0.84, 0.86, 0.89), vec3(1.0), pow(1.0 - ndv, 5.0));
      vec3 film = 0.5 + 0.5*cos(6.2831*(vec3(0.0, 0.33, 0.67) + ndv*1.4 + 0.15));
      vec3 s = env(reflect(rd, n))*F*mix(vec3(1.0), film, 0.2);
      s *= mix(0.42, 1.0, calcAO(p, n));
      s += vec3(1.0, 0.36, 0.16)*pow(1.0 - ndv, 3.0)*0.12;
      col = s/(1.0 + s*0.22)*1.22;
    }
  }
  col *= 1.0 - 0.1*dot(uv*0.42, uv*0.42);
  col += (hash(gl_FragCoord.xy + fract(T)*97.0) - 0.5)*0.018;
  gl_FragColor = vec4(col, 1.0);
}`;

function boot() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch (e) {
    document.documentElement.classList.add("no-gl");
    return;
  }
  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uMix: { value: 0 },
    uCam: { value: new THREE.Vector3(0, 1, 6) }, uTgt: { value: new THREE.Vector3() }, uShift: { value: new THREE.Vector2() }, uFocal: { value: 2.6 },
    uDrop: { value: new THREE.Vector3(99, 99, 99) }, uDropR: { value: 0 }, uWob: { value: 0 }, uPour: { value: 0 },
    uRoute: { value: 0 }, uForce: { value: 0 }, uGw: { value: 0 },
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: FRAG, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(geo, mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  let mobile = innerWidth <= 760;
  let scale = Q ? +Q : mobile ? 0.55 : 0.72;
  const buf = new THREE.Vector2();
  function size() {
    mobile = innerWidth <= 760;
    renderer.setPixelRatio(DPR * scale);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.getDrawingBufferSize(buf); uniforms.uRes.value.copy(buf);
  }
  size();
  addEventListener("resize", () => { size(); if (REDUCE) draw(performance.now()); });

  // camera and composition
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const SHIFT_D = [[0.8, 0.0], [0.82, 0.02], [0.86, 0.02], [0.82, 0.0], [0.82, 0.02], [0.98, 0.42], [0.82, 0.0], [1.02, 0.1], [0.86, 0.0], [0.72, 0.08]];
  const SHIFT_M = [[0, 0.56], [0, 0.56], [0, 0.56], [0, 0.5], [0, 0.56], [0, 0.6], [0, 0.56], [0, 0.56], [0, 0.56], [0, 0.56]];
  let yaw = -0.3, pitch = 0.16, shiftX = 0.8, shiftY = 0, dist = 6.3;
  const camPos = uniforms.uCam.value, tgt = uniforms.uTgt.value.set(0, -0.05, 0);
  const fw = new THREE.Vector3(), rt = new THREE.Vector3(), upv = new THREE.Vector3(), rd = new THREE.Vector3(), dropT = new THREE.Vector3(99, 99, 99);
  let dropR = 0, pulse = 0, pour = 0, wob = 0, lastCap = "";
  const gw = { route: 0, force: 0, on: 0 };

  addEventListener("fc:demo", (e) => {
    const d = e.detail || {};
    if (d.type === "first" || d.type === "apply" || d.type === "synced" || d.type === "pr") pulse = 1;
    if (d.type === "send" || d.type === "token") pour = 1;
    if (d.widget === "gateway" && d.type === "route") { gw.route = Math.max(0, d.g); gw.force = d.forced ? 1 : 0; gw.on = d.gw ? 1 : 0; pulse = Math.max(pulse, 0.5); }
    if (REDUCE) draw(performance.now());
  });

  function caption(p) {
    const name = NAMES[Math.min(NAMES.length - 1, Math.round(p))];
    if (!capEl || name === lastCap) return;
    lastCap = name;
    if (REDUCE) { capEl.textContent = name; return; }
    capEl.classList.add("swap");
    setTimeout(() => { capEl.textContent = name; capEl.classList.remove("swap"); }, 300);
  }

  const t0 = performance.now();
  let last = t0, acc = 0, frames = 0;
  function draw(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const t = REDUCE ? 2.6 : (now - t0) / 1000;
    const p = Math.max(0, Math.min(STAGE.length - 1, FC.p || 0));
    const i = Math.floor(p), f = p - i, j = Math.min(STAGE.length - 1, i + 1);
    const a = STAGE[i], b = STAGE[j];
    const m = a === b ? 0 : smooth(0.3, 0.7, f);
    uniforms.uA.value = a; uniforms.uB.value = b; uniforms.uMix.value = m; uniforms.uTime.value = t;

    // composition: object on the right on desktop, in the upper half on phones
    const S = mobile ? SHIFT_M : SHIFT_D;
    const k = REDUCE ? 1 : 1 - Math.pow(0.002, dt);
    const sx = S[i][0] + (S[j][0] - S[i][0]) * smooth(0.2, 0.8, f), sy = S[i][1] + (S[j][1] - S[i][1]) * smooth(0.2, 0.8, f);
    const aspect = uniforms.uRes.value.x / uniforms.uRes.value.y;
    shiftX += ((mobile ? 0 : Math.min(sx, aspect - 0.78)) - shiftX) * k; shiftY += (sy - shiftY) * k;
    uniforms.uShift.value.set(shiftX, shiftY);
    const dd = (DIST[a] + (DIST[b] - DIST[a]) * m) * (mobile ? 1.45 : 1) * (aspect < 1.25 && !mobile ? 1.15 : 1);
    dist += (6.3 * dd - dist) * k;
    const yawT = -0.3 + (REDUCE ? 0 : FC.mx * 0.22 + Math.sin(t * 0.07) * 0.12), pitchT = 0.16 + (REDUCE ? 0 : FC.my * 0.06);
    yaw += (yawT - yaw) * (REDUCE ? 1 : 1 - Math.pow(0.05, dt)); pitch += (pitchT - pitch) * (REDUCE ? 1 : 1 - Math.pow(0.05, dt));
    camPos.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);

    // the cursor droplet: unproject the pointer onto the plane through the target, facing the camera
    const active = !REDUCE && FC.pt && now - FC.pt < 2200 && matchMedia("(pointer: fine)").matches;
    if (active) {
      const W = innerWidth, H = innerHeight;
      const ux = (FC.px * 2 - W) / H, uy = -(FC.py * 2 - H) / H;
      fw.subVectors(tgt, camPos).normalize(); rt.crossVectors(fw, upv.set(0, 1, 0)).normalize(); upv.crossVectors(rt, fw);
      rd.copy(fw).multiplyScalar(uniforms.uFocal.value).addScaledVector(rt, ux - shiftX).addScaledVector(upv, uy - shiftY).normalize();
      const tt = fw.dot(rd) > 0.01 ? tgt.clone().sub(camPos).dot(fw) / rd.dot(fw) : 0;
      const target = camPos.clone().addScaledVector(rd, tt);
      if (dropT.x > 50) dropT.copy(target); else dropT.lerp(target, 1 - Math.pow(0.0005, dt));
    }
    dropR += ((active ? 0.17 : 0) - dropR) * (1 - Math.pow(0.02, dt));
    if (dropR < 0.004) { dropR = 0; dropT.set(99, 99, 99); }
    uniforms.uDrop.value.copy(dropT); uniforms.uDropR.value = dropR;

    pulse *= Math.pow(0.18, dt); pour *= Math.pow(0.35, dt);
    wob += (Math.min(1, Math.abs(FC.vel || 0) / 45) * 0.9 - wob) * (1 - Math.pow(0.02, dt));
    uniforms.uWob.value = REDUCE ? 0 : wob + pulse * 0.9;
    uniforms.uPour.value = pour * 1.2;
    const kg = REDUCE ? 1 : 1 - Math.pow(0.04, dt);
    uniforms.uRoute.value += (gw.route - uniforms.uRoute.value) * kg; uniforms.uForce.value += (gw.force - uniforms.uForce.value) * kg; uniforms.uGw.value += (gw.on - uniforms.uGw.value) * kg;

    renderer.render(scene, cam);
    caption(p);

    // keep the frame rate: lower the internal resolution if frames run long
    if (!REDUCE && !Q) {
      acc += dt; frames++;
      if (frames >= 40) {
        const avg = acc / frames; acc = 0; frames = 0;
        if (avg > 0.026 && scale > 0.4) { scale = Math.max(0.4, scale * 0.85); size(); }
        else if (avg < 0.012 && scale < (mobile ? 0.7 : 0.9)) { scale = Math.min(mobile ? 0.7 : 0.9, scale * 1.08); size(); }
      }
    }
  }
  if (REDUCE) {
    draw(performance.now());
    addEventListener("fc:scroll", () => draw(performance.now()));
  } else {
    (function loop(now) { draw(now); requestAnimationFrame(loop); })(performance.now());
  }
  window.FC_WORLD = { ready: true };
}
boot();
