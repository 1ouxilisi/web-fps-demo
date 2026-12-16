/* ============================================================
 * NEON RANGE — 浏览器端 3D FPS 靶场
 * ------------------------------------------------------------
 * 技术栈：Three.js (WebGL) + Web Audio API + 纯 ES Module
 * 约束：不使用任何外部模型 / 贴图 / 音频文件
 *   · 所有贴图 → Canvas2D 在运行时绘制（CanvasTexture）
 *   · 所有几何体 → Three.js 基础几何体由代码拼装
 *   · 所有音效 → Web Audio API 振荡器 + 噪声缓冲即时合成
 * ============================================================ */
import * as THREE from '../vendor/three.module.min.js';

/* ---------------- 0. 简单工具 ---------------- */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/* ============================================================
 * 1. 音效：Web Audio API 即时合成
 * ============================================================ */
class Sfx {
  constructor() { this.ctx = null; this.master = null; this.noiseBuf = null; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    const len = Math.floor(this.ctx.sampleRate * 1.0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this._ambient();
  }

  _noise(dur, gainPeak, filterType, f0, f1) {
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const flt = c.createBiquadFilter();
    flt.type = filterType || 'lowpass';
    flt.frequency.setValueAtTime(f0 || 2000, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1 || 300), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  _tone(type, f0, f1, dur, gainPeak, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _ambient() {
    const c = this.ctx;
    const g = c.createGain(); g.gain.value = 0.045;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 170;
    const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = 110;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
    o1.start(); o2.start();
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11;
    const lg = c.createGain(); lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
  }

  shot() { if (!this.ctx) return; this._noise(0.15, 0.9, 'lowpass', 3200, 260); this._tone('triangle', 150, 45, 0.11, 0.5); }
  blast() { if (!this.ctx) return; this._noise(0.24, 1.0, 'lowpass', 1800, 120); this._tone('triangle', 92, 34, 0.17, 0.68); }
  throwG() { if (!this.ctx) return; this._noise(0.14, 0.3, 'bandpass', 1500, 420); this._tone('sine', 720, 300, 0.09, 0.12); }
  boom() { if (!this.ctx) return; this._noise(0.55, 1.0, 'lowpass', 950, 60); this._tone('sine', 74, 24, 0.5, 0.85); this._tone('triangle', 165, 32, 0.3, 0.42); }
  rail() { if (!this.ctx) return; this._tone('sawtooth', 1900, 140, 0.28, 0.34); this._tone('sine', 3200, 280, 0.22, 0.24); this._noise(0.3, 0.85, 'bandpass', 2600, 180); }
  arc() { if (!this.ctx) return; this._noise(0.08, 0.26, 'highpass', 3800, 2100); this._tone('square', 1500, 2300, 0.05, 0.08); }
  swap() { if (!this.ctx) return; this._noise(0.05, 0.28, 'highpass', 2100, 1100); this._tone('square', 430, 560, 0.05, 0.12); }
  hit()  { if (!this.ctx) return; this._tone('sine', 900, 1500, 0.07, 0.22); }
  kill() { if (!this.ctx) return; this._tone('sawtooth', 520, 70, 0.3, 0.26); this._noise(0.32, 0.55, 'bandpass', 1200, 200); }
  hurt() { if (!this.ctx) return; this._tone('sawtooth', 120, 55, 0.22, 0.5); this._noise(0.2, 0.35, 'lowpass', 400, 80); }
  empty(){ if (!this.ctx) return; this._tone('square', 1800, 900, 0.035, 0.12); }
  step() { if (!this.ctx) return; this._noise(0.05, 0.16, 'lowpass', 520, 120); }
  enemyShot() { if (!this.ctx) return; this._tone('sawtooth', 360, 110, 0.12, 0.085); }
  pickup() { if (!this.ctx) return; this._tone('sine', 660, 1320, 0.16, 0.22); this._tone('sine', 990, 1980, 0.16, 0.12, 0.05); }
  waveStart() { if (!this.ctx) return; this._tone('square', 220, 220, 0.14, 0.12); this._tone('square', 330, 330, 0.16, 0.1, 0.16); }
  enrage() { if (!this.ctx) return; this._tone('sawtooth', 180, 520, 0.45, 0.22); this._tone('sawtooth', 520, 90, 0.6, 0.2, 0.18); this._noise(0.5, 0.5, 'bandpass', 900, 180); }
  setVolume(v) { if (this.master) this.master.gain.value = v; }
  reload() {
    if (!this.ctx) return;
    this._noise(0.05, 0.32, 'highpass', 2400, 1400);
    this._tone('square', 320, 220, 0.04, 0.12);
    setTimeout(() => {
      if (!this.ctx) return;
      this._noise(0.06, 0.36, 'highpass', 2200, 1200);
      this._tone('square', 260, 180, 0.04, 0.12);
    }, 720);
  }
}
const sfx = new Sfx();

/* ============================================================
 * 2. 程序化贴图：Canvas2D 绘制 → CanvasTexture
 * ============================================================ */
function makeTex(w, h, draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.anisotropy = 8;
  return t;
}

const floorTex = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#060b13'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#12314a'; g.lineWidth = 2;
  for (let i = 0; i <= w; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
  }
  g.strokeStyle = 'rgba(34,211,238,0.35)'; g.lineWidth = 3;
  g.strokeRect(0, 0, w, h);
}, 10, 10);

const wallTex = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#0a1220'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1a3049'; g.lineWidth = 3;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.strokeRect(10, 10, w - 20, 46);
  g.fillStyle = 'rgba(34,211,238,0.08)';
  g.fillRect(12, 12, w - 24, 42);
  g.fillStyle = '#22d3ee';
  g.fillRect(0, h - 10, w, 4);
  g.fillStyle = '#173a55';
  for (let i = 0; i < 4; i++) g.fillRect(30 + i * 56, 70, 32, 6);
}, 8, 1);

const crateTex = makeTex(256, 256, (g, w, h) => {
  g.fillStyle = '#0d1c2c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2aa7c7'; g.lineWidth = 10;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.strokeStyle = '#17465e'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(16, 16); g.lineTo(w - 16, h - 16); g.moveTo(w - 16, 16); g.lineTo(16, h - 16); g.stroke();
  g.fillStyle = '#22d3ee';
  g.fillRect(w / 2 - 34, h / 2 - 8, 68, 16);
  g.fillStyle = '#0a1622';
  g.fillRect(w / 2 - 12, h / 2 - 4, 24, 8);
});

const flashTex = makeTex(64, 64, (g, w, h) => {
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.35, 'rgba(255,210,110,0.9)');
  grd.addColorStop(1, 'rgba(255,140,30,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
});

/* ============================================================
 * 3. 渲染器 / 场景 / 相机
 * ============================================================ */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('gpu-warning').classList.remove('hidden');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050912);
scene.fog = new THREE.Fog(0x050912, 30, 78);

const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.05, 220);
camera.rotation.order = 'YXZ';
scene.add(camera);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ============================================================
 * 4. 场景搭建：地面 / 围墙 / 掩体 / 灯光
 * ============================================================ */
const HALF = 20;          // 场地半边长（±20 m）
const PLAY_LIMIT = 19.15; // 玩家活动边界
const obstacles = [];     // Box3[] 用于碰撞
const envMeshes = [];     // 用于射线检测的环境网格

/* --- 地面 --- */
const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.82, metalness: 0.22 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
envMeshes.push(floor);

/* --- 围墙 --- */
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8, metalness: 0.2 });
function addWall(w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  scene.add(m);
  envMeshes.push(m);
}
addWall(41, 5, 0.6, 0, 2.5, -20.3);
addWall(41, 5, 0.6, 0, 2.5, 20.3);
addWall(0.6, 5, 41, -20.3, 2.5, 0);
addWall(0.6, 5, 41, 20.3, 2.5, 0);

/* --- 霓虹灯带（纯装饰） --- */
const neonCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
const neonPink = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
function addStrip(w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  scene.add(m);
}
addStrip(40.4, 0.08, 0.08, 0, 4.96, -19.98, neonCyan);
addStrip(40.4, 0.08, 0.08, 0, 4.96, 19.98, neonPink);
addStrip(0.08, 0.08, 40.4, -19.98, 4.96, 0, neonPink);
addStrip(0.08, 0.08, 40.4, 19.98, 4.96, 0, neonCyan);

/* --- 掩体（箱子） --- */
const crateMat = new THREE.MeshStandardMaterial({
  map: crateTex, roughness: 0.55, metalness: 0.35, emissive: 0x0b3a4a, emissiveIntensity: 0.35,
});
function addCrate(x, z, w = 2, h = 2, d = 2) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
  m.position.set(x, h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  envMeshes.push(m);
  obstacles.push(new THREE.Box3(
    new THREE.Vector3(x - w / 2, -1, z - d / 2),
    new THREE.Vector3(x + w / 2, h, z + d / 2)
  ));
  return m;
}
[
  [-6, -3, 2.6, 1.9, 2.6],
  [6, -8, 2.2, 1.5, 2.2],
  [-11, -10, 2.8, 2.3, 2.8],
  [11, -13, 2.0, 1.5, 2.0],
  [0, -11, 3.4, 1.2, 1.6],
  [-4, -16, 2.0, 1.6, 2.0],
  [4, -17, 2.2, 1.8, 2.2],
  [-14, 2, 2.4, 1.8, 2.4],
  [14, 0, 2.4, 1.8, 2.4],
  [-8, -5, 1.3, 1.0, 1.3],
  [8, -3, 1.3, 1.0, 1.3],
  [-16, -16, 2.2, 2.0, 2.2],
  [16, -18, 2.2, 2.0, 2.2],
  [0, -19, 2.6, 1.6, 1.4],
].forEach((c) => addCrate(...c));

/* --- 灯光 --- */
scene.add(new THREE.HemisphereLight(0x9bd8ff, 0x2a1b55, 1.55));

const sun = new THREE.DirectionalLight(0xfff2e0, 3.1);
sun.position.set(10, 27, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
sun.shadow.bias = -0.0005;
scene.add(sun);

const pCyan = new THREE.PointLight(0x22d3ee, 140, 36, 2); pCyan.position.set(-15, 4.2, -15); scene.add(pCyan);
const pPink = new THREE.PointLight(0xf472b6, 140, 36, 2); pPink.position.set(15, 4.2, -15); scene.add(pPink);

/* --- 天空穹顶（Canvas 渐变）+ 星点 --- */
const skyTex = makeTex(32, 256, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#02030a');
  grd.addColorStop(0.42, '#061024');
  grd.addColorStop(0.72, '#10224a');
  grd.addColorStop(0.9, '#221646');
  grd.addColorStop(1, '#0b0a1c');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}, 1, 1);
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(150, 24, 16),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
);
scene.add(skyDome);

{
  const N = 520;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand(0, TAU), el = rand(0.06, Math.PI / 2 - 0.05), r = 138;
    pos[i * 3] = Math.cos(a) * Math.cos(el) * r;
    pos[i * 3 + 1] = Math.sin(el) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fdcff, size: 0.85, transparent: true, opacity: 0.85, fog: false })));
}

/* --- 霓虹灯牌（Canvas 文字贴图） --- */
function makeSignTex(text, color, sub) {
  return makeTex(512, 160, (g, w, h) => {
    g.fillStyle = '#040a15'; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 26;
    g.fillStyle = color;
    g.font = 'bold 72px "Arial Black", Impact, sans-serif';
    g.fillText(text, w / 2, h / 2 - (sub ? 14 : 0));
    if (sub) { g.font = 'bold 24px Arial, sans-serif'; g.shadowBlur = 12; g.fillText(sub, w / 2, h - 34); }
  }, 1, 1);
}
function addSign(tex, w, h, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
const signA = makeSignTex('NEON RANGE', '#22d3ee', 'SECTOR 07 · LIVE FIRE ZONE');
const signB = makeSignTex('WARNING', '#f472b6', 'HOSTILE DRONES INBOUND');
const signC = makeSignTex('ARENA', '#a78bfa', '40m × 40m · THREE.JS + WEBGL');
addSign(signA, 9, 2.8, 0, 3.15, -19.96, 0);
addSign(signB, 6.5, 2.0, -8.5, 3.15, 19.96, Math.PI);
addSign(signC, 6.5, 2.0, 8.5, 3.15, 19.96, Math.PI);
addSign(signB, 6.5, 2.0, -19.96, 3.15, 3.5, Math.PI / 2);
addSign(signC, 6.5, 2.0, 19.96, 3.15, -3.5, -Math.PI / 2);

/* ============================================================
 * 5. 第一人称武器（挂在相机下的 view-model）
 * ============================================================ */
const weapon = new THREE.Group();
const W_BASE = new THREE.Vector3(0.28, -0.24, -0.5);
const W_ADS = new THREE.Vector3(0.0, -0.165, -0.56);
weapon.position.copy(W_BASE);
camera.add(weapon);

// 双武器：步枪（默认）与霰弹枪各自一个子组，按 1 / 2 或 Q 切换
const rifleGroup = new THREE.Group();
weapon.add(rifleGroup);
const shotgunGroup = new THREE.Group();
shotgunGroup.visible = false;
weapon.add(shotgunGroup);
const railGroup = new THREE.Group();
railGroup.visible = false;
weapon.add(railGroup);

const gunMetal = new THREE.MeshStandardMaterial({ color: 0x243040, metalness: 0.85, roughness: 0.32, emissive: 0x0a1826, emissiveIntensity: 0.5 });
const gunDark = new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.65, roughness: 0.5, emissive: 0x060d16, emissiveIntensity: 0.5 });
const gunGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

function gunPart(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.frustumCulled = false;
  rifleGroup.add(m);
  return m;
}
gunPart(new THREE.BoxGeometry(0.15, 0.16, 0.5), gunMetal, 0, 0, -0.12);               // 机匣
gunPart(new THREE.BoxGeometry(0.08, 0.05, 0.62), gunDark, 0, 0.085, -0.3);           // 上导轨
gunPart(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 10), gunDark, 0, 0.035, -0.54, Math.PI / 2, 0, 0); // 枪管
gunPart(new THREE.BoxGeometry(0.1, 0.24, 0.12), gunDark, 0, -0.17, 0.06, -0.22, 0, 0); // 握把
gunPart(new THREE.BoxGeometry(0.04, 0.03, 0.28), gunGlow, 0.079, 0.02, -0.16);        // 侧面灯条
gunPart(new THREE.BoxGeometry(0.03, 0.05, 0.06), gunMetal, 0, 0.135, -0.46);         // 准星
gunPart(new THREE.TorusGeometry(0.052, 0.011, 8, 20), gunGlow, 0, 0.152, -0.46);       // 环形瞄具（全息环）
gunPart(new THREE.BoxGeometry(0.075, 0.2, 0.09), gunDark, 0, -0.2, -0.12, 0.12, 0, 0); // 弹匣
gunPart(new THREE.BoxGeometry(0.11, 0.1, 0.22), gunMetal, 0, 0.005, 0.2);              // 枪托
gunPart(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 10), gunMetal, 0, 0.035, -0.7, Math.PI / 2, 0, 0); // 枪口制退器
gunPart(new THREE.BoxGeometry(0.03, 0.02, 0.44), gunDark, -0.082, 0.055, -0.28);       // 左侧导轨

/* --- 手部 / 前臂（同样由基础几何体拼装） --- */
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x111a28, roughness: 0.65, metalness: 0.1, emissive: 0x030712, emissiveIntensity: 0.5 });
const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x123044, roughness: 0.85, metalness: 0.05, emissive: 0x061622, emissiveIntensity: 0.5 });
function limb(a, b, rTop, rBottom, mat) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const len = va.distanceTo(vb);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, len, 8), mat);
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  mesh.frustumCulled = false;
  weapon.add(mesh);
  return mesh;
}
gunPart(new THREE.BoxGeometry(0.115, 0.12, 0.15), gloveMat, 0.0, -0.2, 0.075);   // 右手握把
gunPart(new THREE.BoxGeometry(0.1, 0.075, 0.16), gloveMat, -0.005, -0.055, -0.35); // 左手托护木
limb([0.0, -0.24, 0.14], [0.14, -0.5, 0.44], 0.05, 0.075, sleeveMat);           // 右前臂
limb([-0.005, -0.1, -0.33], [-0.24, -0.42, 0.16], 0.045, 0.07, sleeveMat);    // 左前臂

/* --- 副武器：霰弹枪（粗枪管 + 管状弹仓 + 泵动护木 + 橙色能量条，全部基础几何体） --- */
const gunOrange = new THREE.MeshBasicMaterial({ color: 0xff9f43 });
function sgPart(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.frustumCulled = false;
  shotgunGroup.add(m);
  return m;
}
sgPart(new THREE.CylinderGeometry(0.045, 0.045, 0.58, 10), gunMetal, 0, 0.048, -0.5, Math.PI / 2, 0, 0);      // 粗枪管
sgPart(new THREE.CylinderGeometry(0.031, 0.031, 0.46, 10), gunDark, 0, -0.018, -0.42, Math.PI / 2, 0, 0);     // 管状弹仓
sgPart(new THREE.BoxGeometry(0.118, 0.095, 0.2), gunDark, 0, -0.012, -0.31);                                  // 泵动护木
sgPart(new THREE.BoxGeometry(0.168, 0.155, 0.36), gunMetal, 0, 0, -0.06);                                     // 机匣
sgPart(new THREE.BoxGeometry(0.04, 0.03, 0.26), gunOrange, 0.086, 0.025, -0.12);                              // 右侧橙色灯条
sgPart(new THREE.BoxGeometry(0.04, 0.03, 0.26), gunOrange, -0.086, 0.025, -0.12);                             // 左侧橙色灯条
sgPart(new THREE.BoxGeometry(0.1, 0.24, 0.12), gunDark, 0, -0.17, 0.08, -0.22, 0, 0);                         // 握把
sgPart(new THREE.BoxGeometry(0.118, 0.118, 0.26), gunMetal, 0, -0.015, 0.23);                                 // 枪托
sgPart(new THREE.BoxGeometry(0.035, 0.05, 0.06), gunOrange, 0, 0.142, -0.66);                                 // 发光准星
sgPart(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 10), gunMetal, 0, 0.048, -0.735, Math.PI / 2, 0, 0);    // 枪口箍
sgPart(new THREE.BoxGeometry(0.118, 0.12, 0.15), gloveMat, 0.0, -0.2, 0.09);                                  // 右手握把
sgPart(new THREE.BoxGeometry(0.125, 0.085, 0.2), gloveMat, 0.0, -0.06, -0.31);                                // 左手托护木

/* --- 第三把武器：ARC 电磁炮（双导轨 + 能量槽 + 三电容环 + 瞄准镜筒，蓝色能量灯） --- */
const gunBlue = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
const gunCyan = new THREE.MeshBasicMaterial({ color: 0x93c5fd });
function railPart(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.frustumCulled = false;
  railGroup.add(m);
  return m;
}
railPart(new THREE.BoxGeometry(0.14, 0.15, 0.4), gunMetal, 0, 0, -0.08);                                    // 机匣
railPart(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 10), gunDark, 0.05, 0.062, -0.46, Math.PI / 2, 0, 0);  // 右导轨
railPart(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 10), gunDark, -0.05, 0.062, -0.46, Math.PI / 2, 0, 0); // 左导轨
railPart(new THREE.BoxGeometry(0.055, 0.04, 0.56), gunCyan, 0, 0.052, -0.42);                                  // 中央能量槽
railPart(new THREE.TorusGeometry(0.068, 0.015, 8, 20), gunBlue, 0, 0.062, -0.22);                              // 电容环 1
railPart(new THREE.TorusGeometry(0.068, 0.015, 8, 20), gunBlue, 0, 0.062, -0.42);                              // 电容环 2
railPart(new THREE.TorusGeometry(0.068, 0.015, 8, 20), gunBlue, 0, 0.062, -0.62);                              // 电容环 3
railPart(new THREE.TorusGeometry(0.055, 0.014, 8, 20), gunCyan, 0, 0.062, -0.845);                             // 枪口能量环
railPart(new THREE.CylinderGeometry(0.04, 0.046, 0.28, 10), gunDark, 0, 0.165, -0.16, Math.PI / 2, 0, 0);      // 瞄准镜筒
railPart(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), gunCyan, 0, 0.165, -0.31, Math.PI / 2, 0, 0);     // 物镜片
railPart(new THREE.BoxGeometry(0.1, 0.24, 0.12), gunDark, 0, -0.17, 0.08, -0.22, 0, 0);                       // 握把
railPart(new THREE.BoxGeometry(0.11, 0.1, 0.25), gunMetal, 0, -0.005, 0.23);                                  // 枪托
railPart(new THREE.BoxGeometry(0.035, 0.03, 0.26), gunBlue, 0.076, 0.0, -0.1);                                 // 右侧能量灯条
railPart(new THREE.BoxGeometry(0.035, 0.03, 0.26), gunBlue, -0.076, 0.0, -0.1);                                // 左侧能量灯条
railPart(new THREE.BoxGeometry(0.075, 0.17, 0.1), gunDark, 0, -0.15, -0.15, 0.12, 0, 0);                      // 电容弹匣
railPart(new THREE.BoxGeometry(0.118, 0.12, 0.15), gloveMat, 0.0, -0.2, 0.08);                                 // 右手握把
railPart(new THREE.BoxGeometry(0.115, 0.075, 0.18), gloveMat, 0.0, -0.045, -0.36);                             // 左手托导轨

const muzzle = new THREE.Object3D();
muzzle.position.set(0, 0.035, -0.8);
weapon.add(muzzle);

const flashMat = new THREE.MeshBasicMaterial({
  map: flashTex, color: 0xffd27a, transparent: true, opacity: 0.95,
  depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
const muzzleFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), flashMat);
muzzleFlash.position.copy(muzzle.position);
muzzleFlash.visible = false;
muzzleFlash.frustumCulled = false;
weapon.add(muzzleFlash);

const flashLight = new THREE.PointLight(0xffc46b, 0, 8, 2);
muzzle.add(flashLight);

/* ============================================================
 * 6. 敌人（无人机）与投射物
 * ============================================================ */
const enemies = [];
const projectiles = [];
const tracers = [];
const fx = [];
const shocks = [];
const shockGeo = new THREE.RingGeometry(0.5, 0.62, 36);
function spawnShock(pos, color) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(shockGeo, mat);
  m.position.copy(pos);
  m.lookAt(camera.position);
  scene.add(m);
  shocks.push({ mesh: m, mat, life: 0.45, max: 0.45 });
}

const projGeo = new THREE.SphereGeometry(0.13, 10, 8);
const projMat = new THREE.MeshBasicMaterial({ color: 0xff8a4c });
const fxGeo = new THREE.SphereGeometry(0.07, 6, 5);

/* 三种敌人：侦察机 scout / 炮机 gunner / 重装机 heavy */
const ENEMY_TYPES = {
  scout:  { hp: 36,  speed: 2.0,  ring: 0x22d3ee, core: 0x312e81, eye: 0xff5577, dmg: 7,  fireMin: 1.4, fireMax: 2.4, scale: 0.85, score: 100, projScale: 1.0 },
  gunner: { hp: 72,  speed: 1.45, ring: 0xf59e0b, core: 0x78350f, eye: 0xfde047, dmg: 9,  fireMin: 1.0, fireMax: 1.8, scale: 1.0,  score: 150, projScale: 1.1 },
  heavy:  { hp: 150, speed: 0.9,  ring: 0xa855f7, core: 0x4a044e, eye: 0xfb7185, dmg: 13, fireMin: 1.6, fireMax: 2.4, scale: 1.35, score: 250, projScale: 1.5 },
  bomber: { hp: 48,  speed: 3.2,  ring: 0xef4444, core: 0x450a0a, eye: 0xfef08a, dmg: 20, fireMin: 99, fireMax: 99, scale: 0.95, score: 200, projScale: 1.0 },  // 自爆机：不射击，高速贴脸自爆；击毁则殉爆伤及周围敌机
  overlord: { hp: 600, speed: 0.7, ring: 0xfacc15, core: 0x4c0519, eye: 0xffffff, dmg: 16, fireMin: 2.0, fireMax: 2.8, scale: 1.9, score: 800, projScale: 1.8 },  // 第 5/10/15… 波首领
};

function spawnEnemy(typeKey, waveNo, px, pz) {
  const def = ENEMY_TYPES[typeKey];
  const diffMul = DIFFICULTIES[difficulty];
  const hp = Math.round(def.hp * (1 + 0.05 * Math.max(0, waveNo - 1)) * diffMul.hp);
  const grp = new THREE.Group();
  grp.scale.setScalar(def.scale);

  const coreMat = new THREE.MeshStandardMaterial({ color: def.core, emissive: 0xef4444, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), coreMat);
  body.castShadow = true;
  grp.add(body);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: def.ring }));
  ring.rotation.x = Math.PI / 2;
  grp.add(ring);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: def.eye }));
  eye.position.set(0, 0.05, 0.38);
  grp.add(eye);

  const finMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.16), finMat);
    fin.position.set(sx * 0.55, 0, 0);
    fin.rotation.z = sx * 0.3;
    grp.add(fin);
  }

  /* 出生位置：以场地中心为圆心的圆环上，离玩家至少 8 m */
  let x = 0, z = 0;
  if (px !== undefined && pz !== undefined) { x = px; z = pz; }
  else {
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU), r = rand(8, 17);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (Math.hypot(x - player.pos.x, z - player.pos.z) > 8) break;
    }
  }
  grp.position.set(x, 2.6, z);

  const e = {
    obj: grp, body, ring, coreMat,
    type: typeKey,
    hp, maxHp: hp,
    speed: (def.speed + Math.min(waveNo * 0.08, 0.8)) * diffMul.speed,
    phase: rand(0, 6),
    shootTimer: rand(1.2, 2.4),
    dmg: Math.round(def.dmg * diffMul.dmg), fireMin: def.fireMin, fireMax: def.fireMax,
    projScale: def.projScale, scoreBase: def.score,
    dead: false,
    flash: 0,
  };
  grp.userData.enemy = e;
  scene.add(grp);
  enemies.push(e);
  return e;
}

function enemyShoot(e) {
  const from = e.obj.position.clone();
  const base = new THREE.Vector3(player.pos.x, 1.55, player.pos.z).sub(from).normalize();
  const isBoss = e.type === 'overlord';
  const enr = isBoss && e.enraged;                                          // R12：首领半血后进入「暴走」二阶段
  let count = isBoss ? (enr ? 7 : 5) : (e.type === 'heavy' ? 3 : 1);        // 重装三连发 / 首领五连发（暴走七连发）
  const spread = isBoss ? (enr ? 0.09 : 0.11) : 0.085;
  let radial = false;
  if (enr) {
    e.volleySeq = (e.volleySeq || 0) + 1;
    radial = e.volleySeq % 3 === 0;                                         // 暴走：每第 3 轮改为 10 向环形弹幕
    if (radial) e.radialShots = (e.radialShots || 0) + 1;
    if (radial) count = 10;
  }
  for (let k = 0; k < count; k++) {
    const dir = base.clone();
    if (radial) {
      const ang = (k / count) * TAU + e.phase * 0.37;
      dir.set(Math.sin(ang), -0.065, Math.cos(ang)).normalize();
    } else if (count > 1) {
      const ang = (k - (count - 1) / 2) * spread;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = dir.x * ca - dir.z * sa;
      const nz = dir.x * sa + dir.z * ca;
      dir.x = nx; dir.z = nz;
    }
    dir.x += rand(-0.03, 0.03);
    dir.y += rand(-0.02, 0.02);
    dir.z += rand(-0.03, 0.03);
    dir.normalize();
    const mesh = new THREE.Mesh(projGeo, projMat);
    mesh.scale.setScalar(e.projScale * (enr ? 1.08 : 1));
    mesh.position.copy(from);
    scene.add(mesh);
    projectiles.push({ mesh, prev: from.clone(), vel: dir.multiplyScalar(enr ? 13.5 : 12.5), life: 4.5, dmg: e.dmg + Math.min(wave, 5) });
  }
  sfx.enemyShot();
}

/* ---------- R12：首领二阶段「暴走」——HP ≤ 50% 触发：换红光环、加速、射速提升、七连发 + 环形弹幕 ---------- */
function enrageOverlord(e) {
  if (e.dead || e.enraged) return;
  e.enraged = true;
  e.speed *= 1.35;
  e.fireMin = 1.15;
  e.fireMax = 1.55;
  e.shootTimer = 0.35;
  e.volleySeq = 0;
  e.dmg = Math.round(e.dmg * 1.15);
  e.ring.material.color.setHex(0xff4d2d);
  e.ring.scale.setScalar(1.18);
  e.coreMat.emissive.setHex(0xff2d1a);
  e.coreMat.emissiveIntensity = 2.4;
  e.obj.scale.setScalar(ENEMY_TYPES.overlord.scale * 1.08);
  const p = e.obj.position.clone();
  spawnShock(p, 0xff4d2d);
  spawnBlastWave(p, 0xff4d2d);
  explode(p, 0xff6b4a, 24);
  sfx.enrage();
  shake = Math.min(0.12, shake + 0.07);
  showBanner('⚠ 首领暴走 · 弹幕强化');
  showToast('首领进入阶段 II · 暴走');
}

/* 点到线段的最短距离（用于高速投射物的扫掠碰撞检测） */
const _segP = new THREE.Vector3(), _segAB = new THREE.Vector3(), _segClosest = new THREE.Vector3();
function distPointToSegment(p, a, b) {
  _segAB.subVectors(b, a);
  const t = clamp(_segP.subVectors(p, a).dot(_segAB) / (_segAB.lengthSq() || 1e-9), 0, 1);
  _segClosest.copy(a).addScaledVector(_segAB, t);
  return p.distanceTo(_segClosest);
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  const deadPos = e.obj.position.clone();
  scene.remove(e.obj);
  explode(e.obj.position, 0xffb347, 18);
  spawnShock(e.obj.position, ENEMY_TYPES[e.type].ring);

  /* 连击：3.2 秒内连续击杀，分数 ×2 / ×3 / ×4（封顶 ×4） */
  if (combo > 0 && time <= comboT) combo += 1; else combo = 1;
  comboT = time + 3.2;
  const mult = Math.min(combo, 4);
  const gained = Math.round(e.scoreBase * mult * DIFFICULTIES[difficulty].score);
  score += gained;
  kills += 1;
  sfx.kill();
  flashHitMarker(true);
  if (combo >= 2) showToast(`连击 ×${combo}  +${gained}`);

  /* 掉落：玩家未满血时 28% 概率掉医疗包 */
  if (Math.random() < 0.28 && player.hp < player.maxHp) spawnPickup(e.obj.position.clone());

  const deadIdx = enemies.indexOf(e);
  if (deadIdx >= 0) enemies.splice(deadIdx, 1);

  /* 自爆机被击毁 → 殉爆：波及周围敌机与近处玩家 */
  if (e.type === 'bomber') bomberBurst(e, deadPos);
}

/* 自爆机爆炸：3.5 m 内其他敌机 80→30 衰减伤害（可连锁），4.2 m 内玩家 8→20 衰减伤害 */
function bomberBurst(e, pos) {
  explode(pos, 0xff5a3a, 20);
  explode(pos, 0xffb347, 12);
  spawnShock(pos, 0xff4d4d);
  spawnBlastWave(pos, 0xff5a3a);
  sfx.boom();
  for (const o of enemies.slice()) {
    if (o === e || o.dead) continue;
    const d = Math.hypot(o.obj.position.x - pos.x, o.obj.position.y - pos.y, o.obj.position.z - pos.z);
    if (d <= 3.5) {
      o.hp -= Math.round(30 + 50 * clamp(1 - d / 3.5, 0, 1));
      o.flash = 0.12;
      if (o.hp <= 0) killEnemy(o);
    }
  }
  const pd = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
  if (state === 'playing' && pd <= 4.2) hurt(Math.round(8 + 12 * clamp(1 - pd / 4.2, 0, 1)), pos);
  shake = Math.min(0.12, shake + clamp(1 - pd / 14, 0, 1) * 0.08);
}

function bomberDetonate(e) {
  if (e.dead) return;
  e.dead = true;
  const pos = e.obj.position.clone();
  scene.remove(e.obj);
  const idx = enemies.indexOf(e);
  if (idx >= 0) enemies.splice(idx, 1);
  bomberBurst(e, pos);
}

/* ---------- 医疗包掉落 ---------- */
const pickups = [];
const pickupGeo = new THREE.OctahedronGeometry(0.24, 0);
const pickupMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x34d399, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.3 });
function spawnPickup(pos) {
  if (pickups.length >= 6) return;
  const m = new THREE.Mesh(pickupGeo, pickupMat);
  m.position.set(pos.x, 1.1, pos.z);
  scene.add(m);
  pickups.push({ mesh: m, life: 18, phase: rand(0, TAU) });
}

function explode(pos, colorHex, count = 16) {
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(fxGeo, mat);
    m.position.copy(pos);
    m.scale.setScalar(rand(0.6, 1.4));
    scene.add(m);
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(2, 7));
    fx.push({ mesh: m, vel: v, life: rand(0.35, 0.6), max: 0.6, mat });
  }
}

/* ============================================================
 * 6b. 战术手雷（G 键）：抛物线 + 地面/掩体碰撞 + 引信 + 范围伤害
 * ============================================================ */
const GRENADE = { radius: 5.0, core: 1.8, maxDmg: 180, minDmg: 50, fuse: 1.6, cooldown: 5.0, gravity: 14 };
const grenades = [];
const blastWaves = [];
const grenadeCoreGeo = new THREE.SphereGeometry(0.115, 12, 10);
const grenadeBandGeo = new THREE.TorusGeometry(0.15, 0.028, 8, 18);
const blastGeo = new THREE.SphereGeometry(1, 18, 12);
let grenadeCd = 0;   // 手雷冷却剩余（秒），0 表示可用

function spawnGrenade(pos, vel, fuse) {
  const grp = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0xff7a1a, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.6 });
  const core = new THREE.Mesh(grenadeCoreGeo, coreMat);
  const band = new THREE.Mesh(grenadeBandGeo, new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  band.rotation.x = Math.PI / 2;
  grp.add(core); grp.add(band);
  grp.position.copy(pos);
  scene.add(grp);
  const g = { obj: grp, core, coreMat, bandMat: band.material, vel: vel.clone(), fuse, maxFuse: fuse };
  grenades.push(g);
  return g;
}

function spawnBlastWave(pos, color = 0xffa53a) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(blastGeo, mat);
  m.position.copy(pos);
  scene.add(m);
  blastWaves.push({ mesh: m, mat, life: 0.38, max: 0.38 });
}

function explodeGrenade(g) {
  const pos = g.obj.position.clone();
  pos.y = Math.max(0.45, pos.y);
  scene.remove(g.obj);
  g.coreMat.dispose(); g.bandMat.dispose();
  explode(pos, 0xffb347, 30);
  explode(pos, 0xff6b35, 14);
  spawnShock(pos, 0xffa53a);
  spawnBlastWave(pos);
  sfx.boom();
  // 范围伤害：核心半径内满伤 180，向外线性衰减到半径边缘 50
  for (const e of enemies.slice()) {
    if (e.dead) continue;
    const d = Math.hypot(e.obj.position.x - pos.x, e.obj.position.y - pos.y, e.obj.position.z - pos.z);
    if (d <= GRENADE.radius) {
      const k = clamp(1 - (d - GRENADE.core) / (GRENADE.radius - GRENADE.core), 0, 1);
      const dmg = Math.round(GRENADE.minDmg + (GRENADE.maxDmg - GRENADE.minDmg) * k);
      e.hp -= dmg;
      e.flash = 0.12;
      if (e.hp <= 0) killEnemy(e);
    }
  }
  // 距离越近震屏越强
  const pd = Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z);
  const sh = clamp(1 - pd / 14, 0, 1) * 0.09;
  if (sh > 0.01) shake = Math.min(0.12, shake + sh);
}

function throwGrenade() {
  if (state !== 'playing') return false;
  if (grenadeCd > 0) { sfx.empty(); showToast(`手雷冷却中 ${grenadeCd.toFixed(1)}s`); return false; }
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const start = new THREE.Vector3(player.pos.x, 1.55 + jumpY, player.pos.z).addScaledVector(dir, 0.55);
  const vel = dir.clone().multiplyScalar(13.5); vel.y += 4.2;
  spawnGrenade(start, vel, GRENADE.fuse);
  grenadeCd = GRENADE.cooldown;
  sfx.throwG();
  showToast('投出战术手雷');
  updateHud();
  return true;
}

/* ============================================================
 * 7. 玩家状态与输入
 * ============================================================ */
const player = { pos: new THREE.Vector3(0, 0, 14), hp: 100, maxHp: 100, radius: 0.42 };
let yaw = 0, pitch = 0;
let recoil = 0, kick = 0;
let bobPhase = 0, stepTimer = 0;

/* 双武器定义：脉冲步枪（全自动 · 单发 26 伤）与霰弹枪（泵动 · 8 弹丸扇形 · 近距高爆发） */
const WEAPON_DEFS = {
  rifle:   { name: '脉冲步枪', mag: 30, fire: 0.11, reload: 1.25, pellets: 1, spread: 0,    dmg: 26, lowAmmo: 8, kick: 1 },
  shotgun: { name: '霰弹枪',   mag: 6,  fire: 0.78, reload: 1.55, pellets: 8, spread: 0.06, dmg: 13, lowAmmo: 2, kick: 2.1 },
  rail:    { name: '电磁炮',   mag: 5,  fire: 1.10, reload: 2.10, pellets: 1, spread: 0,    dmg: 140, lowAmmo: 1, kick: 3, adsFov: 40 },
};
const WEAPON_ORDER = ['rifle', 'shotgun', 'rail'];
let curWeapon = 'rifle';
const ammoBy = { rifle: WEAPON_DEFS.rifle.mag, shotgun: WEAPON_DEFS.shotgun.mag, rail: WEAPON_DEFS.rail.mag };
let ammo = WEAPON_DEFS.rifle.mag;
let reloading = false;
let reloadEnd = 0;
let lastShot = -1;
let firing = false;

let state = 'menu';      // menu | playing | paused | over
let fallbackLook = false; // 指针锁定不可用（内嵌浏览器/权限受限）时降级为自由鼠标视角
let lockToken = 0;
let time = 0;            // 本局游戏时间（秒）
let wave = 0;
let waveState = 'intermission';
let nextWaveAt = 1.2;
let score = 0, kills = 0, shots = 0, hits = 0;
let lastHurt = -99;
let dmgFlash = 0;
let dmgDirT = 0;            // 受击方向指示剩余时间（秒）
let flashTimer = 0;
let bannerTimer = 0;
let hitMarkT = 0;
let combo = 0, comboT = 0;          // 连击数与连击截止时间
let toastTimer = 0;
let aiming = false, adsLerp = 0;    // 右键开镜
let vy = 0, jumpY = 0, onGround = true;  // 跳跃
let shake = 0;                     // 相机震动（开火/受伤）
let bestScore = 0;
try { bestScore = parseInt(localStorage.getItem('neon_best') || '0', 10) || 0; } catch (e) { /* ignore */ }

const keys = Object.create(null);

window.addEventListener('keydown', (e) => {
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyG', 'ShiftLeft', 'ShiftRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyR' && state === 'playing') reload();
  if (state === 'playing' && e.code === 'Digit1') switchWeapon('rifle');
  if (state === 'playing' && e.code === 'Digit2') switchWeapon('shotgun');
  if (state === 'playing' && e.code === 'Digit3') switchWeapon('rail');
  if (state === 'playing' && e.code === 'KeyQ') switchWeapon(WEAPON_ORDER[(WEAPON_ORDER.indexOf(curWeapon) + 1) % WEAPON_ORDER.length]);
  if (state === 'playing' && e.code === 'KeyG') throwGrenade();
  if (e.code === 'Escape' && state === 'playing' && fallbackLook) {
    state = 'paused'; firing = false; aiming = false; setPauseSub(true); showPanel('pause');
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; firing = false; });

document.addEventListener('mousemove', (e) => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (!locked && !fallbackLook) return;
  if (state !== 'playing') return;
  yaw -= (e.movementX || 0) * 0.0022 * sensMul;
  pitch -= (e.movementY || 0) * 0.0019 * sensMul;
  pitch = clamp(pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
});
renderer.domElement.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  if (e.button === 0) firing = true;
  if (e.button === 2) aiming = true;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) firing = false;
  if (e.button === 2) aiming = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------- 设置：灵敏度 / 音量（localStorage 持久化） ---------- */
let sensMul = 1, masterVol = 0.5;
try {
  const s0 = parseFloat(localStorage.getItem('neon_sens'));
  if (Number.isFinite(s0) && s0 >= 0.5 && s0 <= 3) sensMul = s0;
  const v0 = parseFloat(localStorage.getItem('neon_vol'));
  if (Number.isFinite(v0) && v0 >= 0 && v0 <= 1) masterVol = v0;
} catch (e) { /* localStorage 可能被禁用 */ }
const sensEl = $('sens'), sensVal = $('sens-val');
const volEl = $('vol'), volVal = $('vol-val');
sensEl.value = String(sensMul); sensVal.textContent = sensMul.toFixed(1);
volEl.value = String(Math.round(masterVol * 100)); volVal.textContent = String(Math.round(masterVol * 100));
$('best-score').textContent = String(bestScore);
sensEl.addEventListener('input', () => {
  sensMul = parseFloat(sensEl.value);
  sensVal.textContent = sensMul.toFixed(1);
  try { localStorage.setItem('neon_sens', String(sensMul)); } catch (e) {}
});
volEl.addEventListener('input', () => {
  masterVol = parseInt(volEl.value, 10) / 100;
  volVal.textContent = volEl.value;
  sfx.setVolume(masterVol);
  try { localStorage.setItem('neon_vol', String(masterVol)); } catch (e) {}
});

/* ---------- R11：难度选择（标准 / 老兵 / 噩梦），localStorage 记忆 ---------- */
const DIFFICULTIES = {
  normal:    { name: '标准', hp: 1,    dmg: 1,   speed: 1,    score: 1,    desc: '标准：敌人血量 / 伤害 / 速度 ×1.0，得分 ×1.0 —— 原汁原味' },
  veteran:   { name: '老兵', hp: 1.25, dmg: 1.2, speed: 1.08, score: 1.25, desc: '老兵：敌人血量 ×1.25 / 伤害 ×1.2 / 速度 ×1.08，得分 ×1.25' },
  nightmare: { name: '噩梦', hp: 1.5,  dmg: 1.4, speed: 1.15, score: 1.6,  desc: '噩梦：敌人血量 ×1.5 / 伤害 ×1.4 / 速度 ×1.15，得分 ×1.6' },
};
let difficulty = 'normal';
try { const d0 = localStorage.getItem('neon_diff'); if (DIFFICULTIES[d0]) difficulty = d0; } catch (e) { /* ignore */ }
const diffBtns = Array.from(document.querySelectorAll('.diff-btn'));
function applyDifficultyUI() {
  diffBtns.forEach((b) => b.classList.toggle('active', b.dataset.diff === difficulty));
  const el = $('diff-desc'); if (el) el.textContent = DIFFICULTIES[difficulty].desc;
}
function selectDifficulty(key) {
  if (!DIFFICULTIES[key]) return false;
  difficulty = key;
  applyDifficultyUI();
  try { localStorage.setItem('neon_diff', key); } catch (e) { /* ignore */ }
  return true;
}
diffBtns.forEach((b) => b.addEventListener('click', () => selectDifficulty(b.dataset.diff)));
applyDifficultyUI();

/* ============================================================
 * 8. 射击 / 换弹
 * ============================================================ */
const raycaster = new THREE.Raycaster();
raycaster.far = 120;
const screenCenter = new THREE.Vector2(0, 0);
const muzzlePos = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();

function reload() {
  const def = WEAPON_DEFS[curWeapon];
  if (reloading || ammo === def.mag) return;
  reloading = true;
  reloadEnd = time + def.reload;
  sfx.reload();
}

function applyWeaponVisual() {
  rifleGroup.visible = curWeapon === 'rifle';
  shotgunGroup.visible = curWeapon === 'shotgun';
  railGroup.visible = curWeapon === 'rail';
}

function switchWeapon(w) {
  if (!WEAPON_DEFS[w] || w === curWeapon) return;
  ammoBy[curWeapon] = ammo;
  curWeapon = w;
  ammo = ammoBy[w];
  reloading = false;
  lastShot = -1;
  applyWeaponVisual();
  sfx.swap();
  showToast('切换武器 · ' + WEAPON_DEFS[w].name);
  updateHud();
}

/* ---------- R10：ARC 电磁炮 —— 单发 140 伤 + 电弧跃迁至 4.5m 内最多 2 个其他目标（各 55 伤） ---------- */
const RAIL_ARC_RADIUS = 4.5, RAIL_ARC_DMG = 55, RAIL_ARC_MAX = 2;
function addRailBeam(a, b) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 0.01) return;
  const geo = new THREE.CylinderGeometry(0.018, 0.018, len, 6);
  const mat = new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  scene.add(m);
  tracers.push({ line: m, life: 0.18, max: 0.18 });
}
function addArcLine(a, b) {
  const pts = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n);
    if (i > 0 && i < n) { p.x += rand(-0.28, 0.28); p.y += rand(-0.28, 0.28); p.z += rand(-0.28, 0.28); }
    pts.push(p);
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 1 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.16, max: 0.16 });
}
function railShot(targets) {
  const def = WEAPON_DEFS.rail;
  raycaster.setFromCamera(screenCenter, camera);
  const found = raycaster.intersectObjects(targets, true);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let endPoint = muzzlePos.clone().addScaledVector(dir, 90);
  let srcPos = null;
  if (found.length) {
    const h = found[0];
    endPoint = h.point.clone();
    let o = h.object;
    while (o && !o.userData.enemy) o = o.parent;
    if (o && o.userData.enemy) {
      const e = o.userData.enemy;
      if (!e.dead) {
        srcPos = e.obj.position.clone();
        e.hp -= def.dmg;
        e.flash = 0.12;
        hits += 1;
        sfx.hit();
        flashHitMarker(false);
        explode(h.point.clone(), 0x93c5fd, 8);
        if (e.hp <= 0) killEnemy(e);
      }
    } else {
      explode(h.point.clone(), 0x93c5fd, 4);
    }
  }
  addRailBeam(muzzlePos, endPoint);
  // 电弧跃迁：从主目标向 4.5m 内最近的至多 2 个其他敌机各造成 55 伤害
  if (srcPos) {
    const candidates = enemies
      .filter((o) => !o.dead && o.obj.position.distanceTo(srcPos) <= RAIL_ARC_RADIUS)
      .sort((a, b) => a.obj.position.distanceTo(srcPos) - b.obj.position.distanceTo(srcPos))
      .slice(0, RAIL_ARC_MAX);
    for (const c of candidates) {
      addArcLine(srcPos, c.obj.position.clone());
      sfx.arc();
      c.hp -= RAIL_ARC_DMG;
      c.flash = 0.12;
      if (c.hp <= 0) killEnemy(c);
    }
  }
}

const _pelletNdc = new THREE.Vector2();
function tryShoot() {
  const def = WEAPON_DEFS[curWeapon];
  if (reloading) return;
  if (time - lastShot < def.fire) return;
  lastShot = time;
  if (ammo <= 0) { sfx.empty(); reload(); return; }

  ammo -= 1; shots += 1;
  if (curWeapon === 'shotgun') sfx.blast(); else if (curWeapon === 'rail') sfx.rail(); else sfx.shot();

  flashTimer = 0.055;
  muzzleFlash.visible = true;
  muzzleFlash.rotation.z = rand(0, TAU);
  muzzleFlash.scale.setScalar(rand(0.8, 1.25) * (curWeapon === 'shotgun' ? 1.4 : 1));
  flashLight.intensity = curWeapon === 'shotgun' ? 12 : 9;
  kick = Math.min(kick + 0.075 * def.kick, 0.12 * Math.max(1, def.kick));
  recoil = Math.min(recoil + 0.012 * def.kick, 0.075 * Math.max(1, def.kick));
  shake = Math.min(0.05 * Math.max(1, def.kick), shake + 0.008 * def.kick);

  camera.updateMatrixWorld(true);
  muzzle.getWorldPosition(muzzlePos);

  const targets = envMeshes.slice();
  for (const e of enemies) targets.push(e.obj);

  if (curWeapon === 'rail') {
    railShot(targets);
    if (ammo === 0) reload();
    return;
  }

  let hitSfxDone = false;
  for (let p = 0; p < def.pellets; p++) {
    if (def.spread > 0) {
      _pelletNdc.set((Math.random() * 2 - 1) * def.spread, (Math.random() * 2 - 1) * def.spread);
      raycaster.setFromCamera(_pelletNdc, camera);
    } else {
      raycaster.setFromCamera(screenCenter, camera);
    }
    const found = raycaster.intersectObjects(targets, true);

    let endPoint;
    if (found.length) {
      const h = found[0];
      endPoint = h.point.clone();
      let o = h.object;
      while (o && !o.userData.enemy) o = o.parent;
      if (o && o.userData.enemy) {
        const e = o.userData.enemy;
        if (!e.dead) {
          e.hp -= def.dmg;
          e.flash = 0.12;
          hits += 1;
          if (!hitSfxDone) { sfx.hit(); flashHitMarker(false); hitSfxDone = true; }
          explode(h.point.clone(), 0x9ff3ff, curWeapon === 'shotgun' ? 2 : 3);
          if (e.hp <= 0) killEnemy(e);
        }
      } else {
        explode(h.point.clone(), 0x9ff3ff, 1);
      }
    } else {
      endPoint = muzzlePos.clone().add(raycaster.ray.direction.clone().multiplyScalar(90));
    }

    addTracer(muzzlePos, endPoint);
  }

  if (ammo === 0) reload();
}

function addTracer(a, b) {
  const geo = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
  const mat = new THREE.LineBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.06, max: 0.06 });
}

/* ============================================================
 * 9. 波次 / 受伤 / 结算
 * ============================================================ */
function waveComposition(n) {
  const count = Math.min(2 + n, 9);
  const list = [];
  if (n % 5 === 0) list.push('overlord');          // 每 5 波出现 1 架首领
  for (let i = 0; list.length < count; i++) {
    if (i === 0 && n >= 3 && n % 5 !== 0) list.push('heavy');
    else if (n >= 4 && i % 4 === 1) list.push('bomber');
    else if (n >= 2 && i % 3 === 2) list.push('gunner');
    else list.push('scout');
  }
  return list;
}

function startWave(n) {
  wave = n;
  waveState = 'combat';
  const comp = waveComposition(n);
  for (const t of comp) spawnEnemy(t, n);
  sfx.waveStart();
  const boss = n % 5 === 0 ? ' · 首领来袭' : '';
  showBanner(`第 ${n} 波 · 敌人 × ${comp.length}${boss}`);
}

function hurt(n, src) {
  if (state !== 'playing') return;
  player.hp -= n;
  lastHurt = time;
  dmgFlash = Math.min(1, dmgFlash + 0.65);
  shake = Math.min(0.07, shake + 0.04);
  sfx.hurt();
  if (src && src.x !== undefined) {
    // 受击方向指示：以相机朝向为「上」，计算来袭方向相对屏幕的夹角（顺时针为正）
    const dx = src.x - player.pos.x, dz = src.z - player.pos.z;
    const fwd = dx * (-Math.sin(yaw)) + dz * (-Math.cos(yaw));
    const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const deg = Math.atan2(right, fwd) * 180 / Math.PI;
    $('dmg-dir').style.transform = `rotate(${deg.toFixed(1)}deg)`;
    $('dmg-dir').classList.add('show');
    dmgDirT = 0.9;
  }
  if (player.hp <= 0) { player.hp = 0; gameOver(); }
}

function computeRank(sc) {
  if (sc >= 6500) return { rank: 'S', title: '战术大师' };
  if (sc >= 3500) return { rank: 'A', title: '精英特工' };
  if (sc >= 1500) return { rank: 'B', title: '可靠战力' };
  return { rank: 'C', title: '新兵上阵' };
}

function gameOver() {
  state = 'over';
  const rk = computeRank(score);
  $('final-rank').textContent = rk.rank;
  $('final-rank').dataset.rank = rk.rank;
  $('rank-title').textContent = rk.title;
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  const isBest = score > bestScore;
  if (isBest) {
    bestScore = score;
    try { localStorage.setItem('neon_best', String(bestScore)); } catch (e) {}
    $('best-score').textContent = String(bestScore);
  }
  $('over-sub').textContent = `你在第 ${wave} 波倒下了。` + (isBest && score > 0 ? ' 新纪录！' : '');
  $('final-score').textContent = score;
  $('final-kills').textContent = kills;
  $('final-acc').textContent = Math.min(100, shots ? Math.round((hits / shots) * 100) : 0) + '%';
  $('final-wave').textContent = wave;
  $('hud').classList.add('hidden');
  showPanel('over');
}

/* ============================================================
 * 10. HUD 与面板
 * ============================================================ */
function showPanel(name) {
  $('menu-panel').classList.toggle('hidden', name !== 'menu');
  $('pause-panel').classList.toggle('hidden', name !== 'pause');
  $('over-panel').classList.toggle('hidden', name !== 'over');
  $('overlay').style.display = name ? 'flex' : 'none';
}

function showBanner(text) {
  const el = $('wave-banner');
  el.textContent = text;
  el.classList.add('show');
  bannerTimer = 1.8;
}

function showToast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  toastTimer = 1.4;
}

function flashHitMarker(isKill) {
  hitMarkT = isKill ? 0.24 : 0.12;
  $('hitmarker').classList.toggle('kill', isKill);
  $('hitmarker').classList.add('show');
}

/* ---------- R9：战术雷达（Canvas2D，随玩家朝向旋转，上方=面朝方向） ---------- */
const radarCanvas = $('radar');
const radarCtx = radarCanvas.getContext('2d');
const RADAR_SIZE = 200, RADAR_C = RADAR_SIZE / 2, RADAR_R = 86, RADAR_RANGE = 19;
let radarEnemyCount = 0;
const RADAR_COLORS = { scout: '#22d3ee', gunner: '#f59e0b', heavy: '#a855f7', bomber: '#ef4444', overlord: '#facc15' };

function radarPoint(wx, wz) {
  const ox = wx - player.pos.x, oz = wz - player.pos.z;
  // 本地坐标：f = 面朝方向分量，r = 右手方向分量
  const f = ox * (-Math.sin(yaw)) + oz * (-Math.cos(yaw));
  const r = ox * Math.cos(yaw) - oz * Math.sin(yaw);
  let px = r / RADAR_RANGE * RADAR_R, py = -f / RADAR_RANGE * RADAR_R;
  const len = Math.hypot(px, py), edge = len > RADAR_R - 5;
  if (len > RADAR_R - 5) { px *= (RADAR_R - 5) / (len || 1); py *= (RADAR_R - 5) / (len || 1); }
  return [RADAR_C + px, RADAR_C + py, edge];
}

function drawRadar() {
  if (!radarCtx) return;
  const ctx = radarCtx;
  radarEnemyCount = enemies.length;
  ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);
  ctx.fillStyle = 'rgba(5, 16, 26, 0.72)';
  ctx.beginPath(); ctx.arc(RADAR_C, RADAR_C, RADAR_R + 2, 0, TAU); ctx.fill();
  // 同心距离环（约 6.3m / 12.7m / 19m）与十字线
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)'; ctx.lineWidth = 1;
  for (const k of [0.5, 1]) { ctx.beginPath(); ctx.arc(RADAR_C, RADAR_C, RADAR_R * k, 0, TAU); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(RADAR_C - RADAR_R, RADAR_C); ctx.lineTo(RADAR_C + RADAR_R, RADAR_C); ctx.moveTo(RADAR_C, RADAR_C - RADAR_R); ctx.lineTo(RADAR_C, RADAR_C + RADAR_R); ctx.stroke();
  // 掩体轮廓（按玩家朝向旋转）
  ctx.fillStyle = 'rgba(34, 211, 238, 0.13)';
  for (const b of obstacles) {
    const corners = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]];
    ctx.beginPath();
    corners.forEach(([wx, wz], i) => { const [px, py] = radarPoint(wx, wz); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.closePath(); ctx.fill();
  }
  // 医疗包（绿点）
  for (const pk of pickups) {
    const [px, py, edge] = radarPoint(pk.mesh.position.x, pk.mesh.position.z);
    if (edge) continue;
    ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(px, py, 2.1, 0, TAU); ctx.fill();
  }
  // 敌方弹丸（小橙点）
  ctx.fillStyle = 'rgba(255, 138, 76, 0.85)';
  for (const p of projectiles) {
    const [px, py, edge] = radarPoint(p.mesh.position.x, p.mesh.position.z);
    if (edge) continue;
    ctx.beginPath(); ctx.arc(px, py, 1.3, 0, TAU); ctx.fill();
  }
  // 敌机光点：颜色与本体环一致，超出量程贴边显示；首领加大并脉动
  for (const e of enemies) {
    if (e.dead) continue;
    const [px, py, edge] = radarPoint(e.obj.position.x, e.obj.position.z);
    const col = RADAR_COLORS[e.type] || '#ef4444';
    ctx.globalAlpha = edge ? 0.45 : 1;
    if (e.type === 'overlord') {
      const pulse = 1 + Math.abs(Math.sin(time * 4)) * 0.35;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, 5.4 * pulse, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px, py, 8 * pulse, 0, TAU); ctx.stroke();
    } else if (e.type === 'bomber') {
      const pulse = 0.85 + Math.abs(Math.sin(time * 10 + e.phase)) * 0.5;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, 3.3 * pulse, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, 3.1, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // 玩家：中心朝上的青色三角
  ctx.fillStyle = '#9ff3ff';
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(RADAR_C, RADAR_C - 9); ctx.lineTo(RADAR_C + 6, RADAR_C + 6); ctx.lineTo(RADAR_C, RADAR_C + 3); ctx.lineTo(RADAR_C - 6, RADAR_C + 6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  $('radar-count').textContent = String(enemies.length);
}

function updateHud() {
  drawRadar();
  const def = WEAPON_DEFS[curWeapon];
  $('weapon-name').textContent = def.name;
  $('wave').textContent = wave;
  $('score').textContent = score;
  $('kills').textContent = kills;
  $('combo').textContent = combo > 1 ? '×' + Math.min(combo, 4) : '×1';
  const hp = Math.max(0, Math.round(player.hp));
  $('hp-text').textContent = hp;
  $('hp-fill').style.width = clamp((player.hp / player.maxHp) * 100, 0, 100) + '%';
  $('hp-fill').classList.toggle('low', hp < 35);
  $('ammo-text').textContent = reloading ? '--' : ammo;
  $('ammo-hint').textContent = reloading ? '换弹中…' : 'R 换弹 · 1/2/3 切枪';
  $('ammo-box').classList.toggle('reloading', reloading);
  $('ammo-box').classList.toggle('low-ammo', ammo <= def.lowAmmo && !reloading);
  const gCooling = grenadeCd > 0;
  $('grenade-box').classList.toggle('cooling', gCooling);
  $('grenade-state').textContent = gCooling ? `冷却 ${grenadeCd.toFixed(1)}s` : '就绪';
  $('grenade-fill').style.width = Math.round((1 - clamp(grenadeCd / GRENADE.cooldown, 0, 1)) * 100) + '%';
  $('reload-fill').style.width = reloading ? Math.round(clamp(1 - (reloadEnd - time) / def.reload, 0, 1) * 100) + '%' : '0%';

  // 首领血条（场上存在存活 overlord 时显示）
  const boss = enemies.find((e) => e.type === 'overlord' && !e.dead);
  const bossEl = $('boss-bar');
  if (boss) {
    bossEl.classList.remove('hidden');
    bossEl.classList.toggle('enraged', !!boss.enraged);
    $('boss-phase').classList.toggle('hidden', !boss.enraged);
    $('boss-fill').style.width = clamp((boss.hp / boss.maxHp) * 100, 0, 100).toFixed(1) + '%';
    $('boss-hp-text').textContent = Math.max(0, Math.ceil(boss.hp)) + ' / ' + boss.maxHp;
  } else {
    bossEl.classList.add('hidden');
    bossEl.classList.remove('enraged');
    $('boss-phase').classList.add('hidden');
  }

  // 波间倒计时
  const nextEl = $('wave-next');
  if (state === 'playing' && waveState === 'intermission' && nextWaveAt > time) {
    nextEl.classList.remove('hidden');
    $('wave-next-t').textContent = Math.max(0, nextWaveAt - time).toFixed(1);
  } else {
    nextEl.classList.add('hidden');
  }
}

/* ============================================================
 * 11. 重置 / 开始 / 指针锁定
 * ============================================================ */
function resetGame() {
  for (const e of enemies) scene.remove(e.obj);
  enemies.length = 0;
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  for (const t of tracers) { scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); }
  tracers.length = 0;
  const usedMats = new Set();
  for (const f of fx) { scene.remove(f.mesh); usedMats.add(f.mat); }
  usedMats.forEach((m) => m.dispose());
  fx.length = 0;
  for (const pk of pickups) scene.remove(pk.mesh);
  pickups.length = 0;
  for (const sk of shocks) { scene.remove(sk.mesh); sk.mat.dispose(); }
  shocks.length = 0;
  for (const g of grenades) { scene.remove(g.obj); g.coreMat.dispose(); g.bandMat.dispose(); }
  grenades.length = 0;
  for (const bw of blastWaves) { scene.remove(bw.mesh); bw.mat.dispose(); }
  blastWaves.length = 0;
  grenadeCd = 0;

  player.pos.set(0, 0, 14);
  player.hp = player.maxHp;
  yaw = 0; pitch = 0; recoil = 0; kick = 0; bobPhase = 0; stepTimer = 0;
  vy = 0; jumpY = 0; onGround = true; aiming = false; adsLerp = 0; combo = 0; comboT = 0; toastTimer = 0; shake = 0;
  curWeapon = 'rifle'; ammoBy.rifle = WEAPON_DEFS.rifle.mag; ammoBy.shotgun = WEAPON_DEFS.shotgun.mag; ammoBy.rail = WEAPON_DEFS.rail.mag;
  ammo = WEAPON_DEFS.rifle.mag; reloading = false; lastShot = -1; firing = false; applyWeaponVisual();
  time = 0; wave = 0; waveState = 'intermission'; nextWaveAt = 1.2;
  score = 0; kills = 0; shots = 0; hits = 0; lastHurt = -99;
  dmgFlash = 0; dmgDirT = 0; flashTimer = 0; bannerTimer = 0; hitMarkT = 0;
  $('dmg-dir').classList.remove('show');
  muzzleFlash.visible = false; flashLight.intensity = 0;
  $('damage-vignette').style.opacity = '0';
  $('hitmarker').classList.remove('show');
  $('wave-banner').classList.remove('show');
  $('toast').classList.remove('show');
  $('crosshair').classList.remove('ads');
  weapon.position.copy(W_BASE);
  weapon.rotation.set(0, 0, 0);
  camera.fov = 76;
  camera.updateProjectionMatrix();
  camera.position.set(player.pos.x, 1.7, player.pos.z);
  camera.rotation.set(0, 0, 0);
  updateHud();
}

function enterPlaying() {
  state = 'playing';
  showPanel(null);
  $('hud').classList.remove('hidden');
  last = performance.now();
}

function setPauseSub(freeMouse) {
  const sub = document.querySelector('#pause-panel .sub');
  if (sub) sub.textContent = freeMouse
    ? '已暂停（自由鼠标模式）。点击下方按钮继续作战。'
    : '鼠标已解锁。点击下面的按钮重新锁定指针继续战斗。';
}

function enableFallbackLook() {
  if (fallbackLook) { if (state !== 'playing') enterPlaying(); return; }
  fallbackLook = true;
  document.body.classList.add('fallback-look');
  enterPlaying();
  showToast('指针锁定不可用：已切换自由鼠标模式 · 移动鼠标转向 · 左键开火 · Esc 暂停');
  toastTimer = 5;
}

function requestLock() {
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch((err) => {
      console.warn('[NEON RANGE] pointer lock failed:', err);
      enableFallbackLook();
    });
  } catch (err) {
    console.warn('[NEON RANGE] pointer lock error:', err);
    enableFallbackLook();
    return;
  }
  const token = ++lockToken;
  // 兜底：部分内嵌浏览器 requestPointerLock 既不 resolve 也不 reject，超时后自动降级
  setTimeout(() => {
    if (token === lockToken && document.pointerLockElement !== renderer.domElement) enableFallbackLook();
  }, 450);
}

document.addEventListener('pointerlockerror', () => {
  console.warn('[NEON RANGE] pointerlockerror');
  enableFallbackLook();
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (locked) {
    lockToken++;
    fallbackLook = false;
    document.body.classList.remove('fallback-look');
    enterPlaying();
  } else if (state === 'playing' && !fallbackLook) {
    state = 'paused';
    firing = false;
    aiming = false;
    setPauseSub(false);
    showPanel('pause');
  }
});

function startFromButton() {
  if (fallbackLook) enterPlaying();
  else requestLock();
}

$('start-btn').addEventListener('click', () => { sfx.init(); sfx.setVolume(masterVol); resetGame(); startFromButton(); });
$('again-btn').addEventListener('click', () => { sfx.init(); sfx.setVolume(masterVol); resetGame(); startFromButton(); });
$('resume-btn').addEventListener('click', () => { sfx.init(); sfx.setVolume(masterVol); startFromButton(); });
$('restart-from-pause').addEventListener('click', () => { sfx.init(); sfx.setVolume(masterVol); resetGame(); startFromButton(); });

/* ============================================================
 * 12. 每帧更新
 * ============================================================ */
function blocked(x, z) {
  if (Math.abs(x) > PLAY_LIMIT || Math.abs(z) > PLAY_LIMIT) return true;
  const r = player.radius;
  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i];
    if (x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r) return true;
  }
  return false;
}

function update(dt) {
  time += dt;
  if (grenadeCd > 0) grenadeCd = Math.max(0, grenadeCd - dt);

  /* --- 波次 --- */
  if (waveState === 'intermission' && time >= nextWaveAt) startWave(wave + 1);
  if (waveState === 'combat' && enemies.length === 0) {
    waveState = 'intermission';
    nextWaveAt = time + 2.6;
    showBanner(`第 ${wave} 波 · 清除`);
  }

  /* --- 移动 --- */
  let mx = 0, mz = 0;
  if (keys['KeyW']) mz += 1;
  if (keys['KeyS']) mz -= 1;
  if (keys['KeyD']) mx += 1;
  if (keys['KeyA']) mx -= 1;
  const moving = mx !== 0 || mz !== 0;
  if (moving) {
    const len = Math.hypot(mx, mz);
    mx /= len; mz /= len;
    const sprint = keys['ShiftLeft'] || keys['ShiftRight'];
    const speed = sprint ? 7.6 : 5.1;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const dx = (cos * mx - sin * mz) * speed * dt;
    const dz = (-sin * mx - cos * mz) * speed * dt;

    const nx = player.pos.x + dx;
    if (!blocked(nx, player.pos.z)) player.pos.x = nx;
    const nz = player.pos.z + dz;
    if (!blocked(player.pos.x, nz)) player.pos.z = nz;

    bobPhase += dt * (sprint ? 13 : 10);
    stepTimer -= dt;
    if (stepTimer <= 0) { sfx.step(); stepTimer = sprint ? 0.32 : 0.42; }
  }

  /* --- 跳跃 --- */
  if (keys['Space'] && onGround) { vy = 5.4; onGround = false; }
  if (!onGround) {
    vy -= 15 * dt;
    jumpY += vy * dt;
    if (jumpY <= 0) { jumpY = 0; vy = 0; onGround = true; }
  }

  /* --- 右键开镜（ADS） --- */
  const adsTarget = (aiming && !reloading) ? 1 : 0;
  adsLerp += (adsTarget - adsLerp) * Math.min(1, dt * 14);
  if (adsLerp < 0.001) adsLerp = 0;
  const targetFov = 76 - (76 - (WEAPON_DEFS[curWeapon].adsFov || 56)) * adsLerp;
  if (Math.abs(camera.fov - targetFov) > 0.02) { camera.fov = targetFov; camera.updateProjectionMatrix(); }
  $('crosshair').classList.toggle('ads', adsLerp > 0.5);

  /* --- 相机 --- */
  recoil *= Math.exp(-dt * 10);
  const bobY = moving ? Math.sin(bobPhase) * 0.045 : 0;
  camera.position.set(player.pos.x, 1.7 + jumpY + bobY, player.pos.z);
  shake *= Math.exp(-dt * 9);
  const shx = shake > 0.002 ? rand(-shake, shake) : 0;
  const shy = shake > 0.002 ? rand(-shake, shake) : 0;
  camera.rotation.set(pitch + recoil + shx, yaw + shy, 0);

  /* --- 武器动画（后坐 / 摆动 / 换弹 / ADS） --- */
  kick *= Math.exp(-dt * 18);
  const wdef = WEAPON_DEFS[curWeapon];
  const rlT = reloading ? clamp(1 - (reloadEnd - time) / wdef.reload, 0, 1) : 0;
  const rl = reloading ? Math.sin(Math.PI * rlT) : 0;
  const wbx = W_BASE.x + (W_ADS.x - W_BASE.x) * adsLerp;
  const wby = W_BASE.y + (W_ADS.y - W_BASE.y) * adsLerp;
  const wbz = W_BASE.z + (W_ADS.z - W_BASE.z) * adsLerp;
  const sway = 1 - adsLerp * 0.75;
  weapon.position.set(
    wbx + (moving ? Math.sin(bobPhase * 0.5) * 0.008 * sway : 0),
    wby + (moving ? Math.sin(bobPhase) * 0.007 * sway : 0) - rl * 0.1,
    wbz + kick
  );
  weapon.rotation.set(-rl * 0.55, rl * 0.32, rl * 0.22);
  if (flashTimer > 0) {
    flashTimer -= dt;
    if (flashTimer <= 0) { muzzleFlash.visible = false; flashLight.intensity = 0; }
  }

  /* --- 开火 / 换弹 --- */
  if (firing) tryShoot();
  if (reloading && time >= reloadEnd) { reloading = false; ammo = WEAPON_DEFS[curWeapon].mag; }

  /* --- 敌人 --- */
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const ex = e.obj.position.x, ez = e.obj.position.z;
    const dx = player.pos.x - ex, dz = player.pos.z - ez;
    const dist = Math.hypot(dx, dz) || 0.001;
    const ux = dx / dist, uz = dz / dist;

    const isBomber = e.type === 'bomber';
    const approach = isBomber ? 1 : (dist > 9 ? 1 : (dist < 5 ? -0.6 : 0));
    const strafe = Math.sin(time * (isBomber ? 1.5 : 0.9) + e.phase) * (isBomber ? 0.35 : 0.8);
    e.obj.position.x = clamp(ex + (ux * approach - uz * strafe) * e.speed * dt, -18.5, 18.5);
    e.obj.position.z = clamp(ez + (uz * approach + ux * strafe) * e.speed * dt, -18.5, 18.5);
    e.obj.position.y = 2.6 + Math.sin(time * 2 + e.phase) * 0.18;
    e.obj.lookAt(player.pos.x, e.obj.position.y, player.pos.z);
    e.ring.rotation.z += dt * 2.2;

    if (e.flash > 0) { e.flash -= dt; e.coreMat.emissiveIntensity = 1.6; }
    else e.coreMat.emissiveIntensity = 0.55;

    if (isBomber) {
      // 自爆机：贴近 2.4 m 立即引爆；越近环与核心频闪越快作为预警
      if (dist <= 2.4) { bomberDetonate(e); continue; }
      const prox = clamp(1 - dist / 12, 0, 1);
      e.ring.scale.setScalar(1 + Math.abs(Math.sin(time * (5 + prox * 11))) * (0.08 + prox * 0.26));
      e.coreMat.emissiveIntensity = 0.9 + Math.abs(Math.sin(time * (8 + prox * 18))) * 1.4;
      continue;
    }

    // R12：首领血量降到 50% 触发二阶段「暴走」
    if (e.type === 'overlord' && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) enrageOverlord(e);
    if (e.type === 'overlord' && e.enraged) {
      e.ring.scale.setScalar(1.18 + Math.abs(Math.sin(time * 7 + e.phase)) * 0.12);
      e.coreMat.emissiveIntensity = 1.9 + Math.abs(Math.sin(time * 11 + e.phase)) * 1.2;
    }

    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && dist < 30) {
      e.shootTimer = Math.max(0.55, rand(e.fireMin, e.fireMax) - wave * 0.05);
      enemyShoot(e);
    }
  }

  /* --- 敌方投射物 ---
   * 扫掠检测：弹丸 12.5 m/s、帧步长最长 50 ms → 单帧位移可达 0.6 m，
   * 若只比较「新位置–玩家」距离（半径 0.55 m），低帧率时会隧穿漏判。
   * 这里用「上一帧位置 → 当前位置」线段到玩家躯干中心的最短距离判定。 */
  _playerCenter.set(player.pos.x, 1.55, player.pos.z);
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.prev.copy(p.mesh.position);
    p.mesh.position.addScaledVector(p.vel, dt);
    p.life -= dt;
    const hitPlayer = distPointToSegment(_playerCenter, p.prev, p.mesh.position) < 0.6;
    if (hitPlayer) { hurt(p.dmg, p.mesh.position); }
    if (hitPlayer || p.life <= 0 || p.mesh.position.y < 0.05 || Math.abs(p.mesh.position.x) > 20 || Math.abs(p.mesh.position.z) > 20) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  /* --- 医疗包 --- */
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i];
    pk.life -= dt;
    pk.mesh.rotation.y += dt * 2.4;
    pk.mesh.position.y = 1.1 + Math.sin(time * 3 + pk.phase) * 0.12;
    const d = Math.hypot(pk.mesh.position.x - player.pos.x, pk.mesh.position.z - player.pos.z);
    if (d < 1.15) {
      player.hp = Math.min(player.maxHp, player.hp + 25);
      sfx.pickup();
      showToast('+25 HP');
      scene.remove(pk.mesh);
      pickups.splice(i, 1);
    } else if (pk.life <= 0) {
      scene.remove(pk.mesh);
      pickups.splice(i, 1);
    }
  }

  /* --- 战术手雷 --- */
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    g.vel.y -= GRENADE.gravity * dt;
    g.obj.position.addScaledVector(g.vel, dt);
    // 地面弹跳
    if (g.obj.position.y <= 0.12) {
      g.obj.position.y = 0.12;
      if (g.vel.y < -1.2) { g.vel.y *= -0.42; g.vel.x *= 0.62; g.vel.z *= 0.62; sfx.step(); }
      else g.vel.set(0, 0, 0);
    }
    // 场地边界反弹
    const glim = 19.2;
    if (Math.abs(g.obj.position.x) > glim) { g.obj.position.x = Math.sign(g.obj.position.x) * glim; g.vel.x *= -0.5; }
    if (Math.abs(g.obj.position.z) > glim) { g.obj.position.z = Math.sign(g.obj.position.z) * glim; g.vel.z *= -0.5; }
    // 滚动 / 引信频闪
    g.obj.rotation.x += g.vel.z * dt * 5;
    g.obj.rotation.z -= g.vel.x * dt * 5;
    g.coreMat.emissiveIntensity = 0.9 + Math.abs(Math.sin(time * (10 + (1 - clamp(g.fuse / g.maxFuse, 0, 1)) * 26))) * 1.6;
    // 撞到掩体/箱子立即起爆
    let hitObs = false;
    for (const b of obstacles) {
      if (g.obj.position.x > b.min.x - 0.12 && g.obj.position.x < b.max.x + 0.12 && g.obj.position.z > b.min.z - 0.12 && g.obj.position.z < b.max.z + 0.12 && g.obj.position.y < b.max.y + 0.12) { hitObs = true; break; }
    }
    if (g.fuse <= 0 || hitObs) {
      explodeGrenade(g);
      grenades.splice(i, 1);
    }
  }

  /* --- 爆炸冲击波球 --- */
  for (let i = blastWaves.length - 1; i >= 0; i--) {
    const bw = blastWaves[i];
    bw.life -= dt;
    const k = 1 - bw.life / bw.max;
    bw.mesh.scale.setScalar(0.3 + k * 4.7);
    bw.mat.opacity = Math.max(0, (1 - k) * 0.6);
    if (bw.life <= 0) { scene.remove(bw.mesh); bw.mat.dispose(); blastWaves.splice(i, 1); }
  }

  /* --- 击杀冲击波环 --- */
  for (let i = shocks.length - 1; i >= 0; i--) {
    const sk = shocks[i];
    sk.life -= dt;
    const k = 1 - sk.life / sk.max;
    sk.mesh.scale.setScalar(1 + k * 4.6);
    sk.mat.opacity = Math.max(0, (1 - k) * 0.85);
    if (sk.life <= 0) { scene.remove(sk.mesh); sk.mat.dispose(); shocks.splice(i, 1); }
  }

  /* --- 粒子 --- */
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.vel.y -= 6 * dt;
    f.mesh.position.addScaledVector(f.vel, dt);
    f.life -= dt;
    f.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 1.6));
    if (f.life <= 0) { scene.remove(f.mesh); fx.splice(i, 1); }
  }

  /* --- 曳光 --- */
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    t.line.material.opacity = Math.max(0, t.life / t.max) * 0.9;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      tracers.splice(i, 1);
    }
  }

  /* --- 恢复 / 视觉反馈 --- */
  if (time - lastHurt > 5 && player.hp > 0 && player.hp < player.maxHp) {
    player.hp = Math.min(player.maxHp, player.hp + 5 * dt);
  }
  dmgFlash *= Math.exp(-dt * 4);
  $('damage-vignette').style.opacity = dmgFlash.toFixed(3);
  if (dmgDirT > 0) { dmgDirT -= dt; if (dmgDirT <= 0) $('dmg-dir').classList.remove('show'); }

  if (hitMarkT > 0) { hitMarkT -= dt; if (hitMarkT <= 0) $('hitmarker').classList.remove('show'); }
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('wave-banner').classList.remove('show'); }
  if (combo > 0 && time > comboT) combo = 0;
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('show'); }

  updateHud();
}

/* ============================================================
 * 13. 主循环
 * ============================================================ */
let last = performance.now();
let fpsAcc = 0, fpsFrames = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;

  if (state === 'playing') update(dt);
  renderer.render(scene, camera);

  fpsAcc += dt; fpsFrames += 1;
  if (fpsAcc >= 0.5) {
    $('fps').textContent = Math.round(fpsFrames / fpsAcc) + ' FPS';
    fpsAcc = 0; fpsFrames = 0;
  }
}

resetGame();
showPanel('menu');
requestAnimationFrame(animate);

/* 无头自动化冒烟测试接口（不影响正常游玩） */
window.__neonRangeTest = {
  startWithoutPointerLock() {
    sfx.init();
    sfx.setVolume(masterVol);
    resetGame();
    state = 'playing';
    showPanel(null);
    $('hud').classList.remove('hidden');
    last = performance.now();
  },
  shoot() { firing = true; tryShoot(); firing = false; },
  killAll() { for (const e of enemies.slice()) killEnemy(e); },
  hurt(n) { hurt(n); },
  hurtFrom(n, sx, sz) { hurt(n, { x: sx, z: sz }); },
  damageEnemy(i, n) { const e = enemies[i]; if (e) { e.hp -= n; if (e.hp <= 0) killEnemy(e); } },
  state() {
    return { state, wave, waveState, score, kills, shots, hits, hp: player.hp, ammo, enemies: enemies.length, projectiles: projectiles.length,
      x: player.pos.x, z: player.pos.z, combo, pickups: pickups.length, jumpY: +jumpY.toFixed(2), ads: +adsLerp.toFixed(2), fov: Math.round(camera.fov), reloading,
      weapon: curWeapon, rifleAmmo: curWeapon === 'rifle' ? ammo : ammoBy.rifle, shotgunAmmo: curWeapon === 'shotgun' ? ammo : ammoBy.shotgun, railAmmo: curWeapon === 'rail' ? ammo : ammoBy.rail,
      grenadeCd: +grenadeCd.toFixed(2), grenades: grenades.length, radarEnemies: radarEnemyCount, difficulty };
  },
  teleport(x, z) { player.pos.set(x, 0, z); },
  setView(y, p) { yaw = y; pitch = p; },
  enemyInfo() { return enemies.map((e) => ({ type: e.type, x: e.obj.position.x, y: e.obj.position.y, z: e.obj.position.z, hp: e.hp, maxHp: e.maxHp, enraged: !!e.enraged, speed: +e.speed.toFixed(2), fireMin: e.fireMin, dmg: e.dmg, volleySeq: e.volleySeq || 0, radialShots: e.radialShots || 0 })); },
  aimAt(x, y, z) {
    const ex = player.pos.x, ey = 1.7 + jumpY, ez = player.pos.z;
    const dx = x - ex, dy = y - ey, dz = z - ez;
    yaw = Math.atan2(-dx, -dz);
    pitch = Math.asin(dy / Math.hypot(dx, dy, dz));
  },
  startWaveNow(n) { for (const e of enemies.slice()) killEnemy(e); wave = n - 1; waveState = 'intermission'; nextWaveAt = time; },
  press(code, down = true) { keys[code] = down; },
  setAds(on) { aiming = on; },
  dropPickup() { spawnPickup(new THREE.Vector3(player.pos.x, 0, player.pos.z)); },
  reload() { reload(); },
  switchWeapon(w) { switchWeapon(w); },
  throwGrenade() { return throwGrenade(); },
  grenadeAt(x, z, fuse) { return spawnGrenade(new THREE.Vector3(x, 0.12, z), new THREE.Vector3(0, 0, 0), fuse); },
  spawnEnemyAt(typeKey, x, z) { return spawnEnemy(typeKey, wave || 1, x, z); },
  setDifficulty(key) { return selectDifficulty(key); },
  rankFor(sc) { return computeRank(sc).rank; },
  aimShoot(x, y, z) {
    const ex = player.pos.x, ey = 1.7 + jumpY, ez = player.pos.z;
    const dx = x - ex, dy = y - ey, dz = z - ez;
    yaw = Math.atan2(-dx, -dz); pitch = Math.asin(dy / Math.hypot(dx, dy, dz));
    camera.position.set(ex, ey, ez); camera.rotation.set(pitch, yaw, 0); camera.updateMatrixWorld(true);
    lastShot = -1; reloading = false;
    tryShoot();
  },
};