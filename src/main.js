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
  hit()  { if (!this.ctx) return; this._tone('sine', 900, 1500, 0.07, 0.22); }
  kill() { if (!this.ctx) return; this._tone('sawtooth', 520, 70, 0.3, 0.26); this._noise(0.32, 0.55, 'bandpass', 1200, 200); }
  hurt() { if (!this.ctx) return; this._tone('sawtooth', 120, 55, 0.22, 0.5); this._noise(0.2, 0.35, 'lowpass', 400, 80); }
  empty(){ if (!this.ctx) return; this._tone('square', 1800, 900, 0.035, 0.12); }
  step() { if (!this.ctx) return; this._noise(0.05, 0.16, 'lowpass', 520, 120); }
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

/* ============================================================
 * 5. 第一人称武器（挂在相机下的 view-model）
 * ============================================================ */
const weapon = new THREE.Group();
const W_BASE = new THREE.Vector3(0.28, -0.24, -0.5);
weapon.position.copy(W_BASE);
camera.add(weapon);

const gunMetal = new THREE.MeshStandardMaterial({ color: 0x243040, metalness: 0.85, roughness: 0.32, emissive: 0x0a1826, emissiveIntensity: 0.5 });
const gunDark = new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.65, roughness: 0.5, emissive: 0x060d16, emissiveIntensity: 0.5 });
const gunGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

function gunPart(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.frustumCulled = false;
  weapon.add(m);
  return m;
}
gunPart(new THREE.BoxGeometry(0.15, 0.16, 0.5), gunMetal, 0, 0, -0.12);               // 机匣
gunPart(new THREE.BoxGeometry(0.08, 0.05, 0.62), gunDark, 0, 0.085, -0.3);           // 上导轨
gunPart(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 10), gunDark, 0, 0.035, -0.54, Math.PI / 2, 0, 0); // 枪管
gunPart(new THREE.BoxGeometry(0.1, 0.24, 0.12), gunDark, 0, -0.17, 0.06, -0.22, 0, 0); // 握把
gunPart(new THREE.BoxGeometry(0.04, 0.03, 0.28), gunGlow, 0.079, 0.02, -0.16);        // 侧面灯条
gunPart(new THREE.BoxGeometry(0.03, 0.05, 0.06), gunMetal, 0, 0.135, -0.46);         // 准星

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

const projGeo = new THREE.SphereGeometry(0.13, 10, 8);
const projMat = new THREE.MeshBasicMaterial({ color: 0xff8a4c });
const fxGeo = new THREE.SphereGeometry(0.07, 6, 5);

function spawnDrone(waveNo) {
  const hp = 40 + waveNo * 8;
  const grp = new THREE.Group();

  const coreMat = new THREE.MeshStandardMaterial({ color: 0x312e81, emissive: 0xef4444, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), coreMat);
  body.castShadow = true;
  grp.add(body);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  ring.rotation.x = Math.PI / 2;
  grp.add(ring);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff5577 }));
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
  for (let i = 0; i < 20; i++) {
    const a = rand(0, TAU), r = rand(8, 17);
    x = Math.cos(a) * r; z = Math.sin(a) * r;
    if (Math.hypot(x - player.pos.x, z - player.pos.z) > 8) break;
  }
  grp.position.set(x, 2.6, z);

  const e = {
    obj: grp, body, ring, coreMat,
    hp, maxHp: hp,
    speed: 1.3 + waveNo * 0.16,
    phase: rand(0, 6),
    shootTimer: rand(1.2, 2.4),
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
  const dir = new THREE.Vector3(player.pos.x, 1.55, player.pos.z).sub(from).normalize();
  dir.x += rand(-0.035, 0.035);
  dir.y += rand(-0.02, 0.02);
  dir.z += rand(-0.035, 0.035);
  dir.normalize();
  const mesh = new THREE.Mesh(projGeo, projMat);
  mesh.position.copy(from);
  scene.add(mesh);
  projectiles.push({ mesh, prev: from.clone(), vel: dir.multiplyScalar(12.5), life: 4.5 });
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
  e.dead = true;
  scene.remove(e.obj);
  explode(e.obj.position, 0xffb347, 18);
  score += 100;
  kills += 1;
  sfx.kill();
  flashHitMarker(true);
  enemies.splice(enemies.indexOf(e), 1);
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
 * 7. 玩家状态与输入
 * ============================================================ */
const player = { pos: new THREE.Vector3(0, 0, 14), hp: 100, maxHp: 100, radius: 0.42 };
let yaw = 0, pitch = 0;
let recoil = 0, kick = 0;
let bobPhase = 0, stepTimer = 0;

const MAG_SIZE = 30;
const FIRE_INTERVAL = 0.11;
let ammo = MAG_SIZE;
let reloading = false;
let reloadEnd = 0;
let lastShot = -1;
let firing = false;

let state = 'menu';      // menu | playing | paused | over
let time = 0;            // 本局游戏时间（秒）
let wave = 0;
let waveState = 'intermission';
let nextWaveAt = 1.2;
let score = 0, kills = 0, shots = 0, hits = 0;
let lastHurt = -99;
let dmgFlash = 0;
let flashTimer = 0;
let bannerTimer = 0;
let hitMarkT = 0;

const keys = Object.create(null);

window.addEventListener('keydown', (e) => {
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'ShiftLeft', 'ShiftRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyR' && state === 'playing') reload();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; firing = false; });

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  yaw -= e.movementX * 0.0022;
  pitch -= e.movementY * 0.0019;
  pitch = clamp(pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
});
renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 0 && state === 'playing') firing = true;
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());

/* ============================================================
 * 8. 射击 / 换弹
 * ============================================================ */
const raycaster = new THREE.Raycaster();
raycaster.far = 120;
const screenCenter = new THREE.Vector2(0, 0);
const muzzlePos = new THREE.Vector3();
const _playerCenter = new THREE.Vector3();

function reload() {
  if (reloading || ammo === MAG_SIZE) return;
  reloading = true;
  reloadEnd = time + 1.25;
  sfx.reload();
}

function tryShoot() {
  if (reloading) return;
  if (time - lastShot < FIRE_INTERVAL) return;
  lastShot = time;
  if (ammo <= 0) { sfx.empty(); reload(); return; }

  ammo -= 1; shots += 1;
  sfx.shot();

  flashTimer = 0.055;
  muzzleFlash.visible = true;
  muzzleFlash.rotation.z = rand(0, TAU);
  muzzleFlash.scale.setScalar(rand(0.8, 1.25));
  flashLight.intensity = 9;
  kick = Math.min(kick + 0.075, 0.12);
  recoil = Math.min(recoil + 0.012, 0.075);

  camera.updateMatrixWorld(true);
  raycaster.setFromCamera(screenCenter, camera);
  muzzle.getWorldPosition(muzzlePos);

  const targets = envMeshes.slice();
  for (const e of enemies) targets.push(e.obj);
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
        e.hp -= 26;
        e.flash = 0.12;
        hits += 1;
        sfx.hit();
        flashHitMarker(false);
        explode(h.point.clone(), 0x9ff3ff, 3);
        if (e.hp <= 0) killEnemy(e);
      }
    } else {
      explode(h.point.clone(), 0x9ff3ff, 1);
    }
  } else {
    endPoint = muzzlePos.clone().add(raycaster.ray.direction.clone().multiplyScalar(90));
  }

  addTracer(muzzlePos, endPoint);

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
function startWave(n) {
  wave = n;
  waveState = 'combat';
  const count = Math.min(2 + n, 9);
  for (let i = 0; i < count; i++) spawnDrone(n);
  showBanner(`第 ${n} 波 · 敌人 × ${count}`);
}

function hurt(n) {
  if (state !== 'playing') return;
  player.hp -= n;
  lastHurt = time;
  dmgFlash = Math.min(1, dmgFlash + 0.65);
  sfx.hurt();
  if (player.hp <= 0) { player.hp = 0; gameOver(); }
}

function gameOver() {
  state = 'over';
  if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
  $('over-sub').textContent = `你在第 ${wave} 波倒下了。`;
  $('final-score').textContent = score;
  $('final-kills').textContent = kills;
  $('final-acc').textContent = (shots ? Math.round((hits / shots) * 100) : 0) + '%';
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

function flashHitMarker(isKill) {
  hitMarkT = isKill ? 0.24 : 0.12;
  $('hitmarker').classList.toggle('kill', isKill);
  $('hitmarker').classList.add('show');
}

function updateHud() {
  $('wave').textContent = wave;
  $('score').textContent = score;
  $('kills').textContent = kills;
  const hp = Math.max(0, Math.round(player.hp));
  $('hp-text').textContent = hp;
  $('hp-fill').style.width = clamp((player.hp / player.maxHp) * 100, 0, 100) + '%';
  $('hp-fill').classList.toggle('low', hp < 35);
  $('ammo-text').textContent = reloading ? '--' : ammo;
  $('ammo-hint').textContent = reloading ? '换弹中…' : 'R 换弹';
  $('ammo-box').classList.toggle('reloading', reloading);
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

  player.pos.set(0, 0, 14);
  player.hp = player.maxHp;
  yaw = 0; pitch = 0; recoil = 0; kick = 0; bobPhase = 0; stepTimer = 0;
  ammo = MAG_SIZE; reloading = false; lastShot = -1; firing = false;
  time = 0; wave = 0; waveState = 'intermission'; nextWaveAt = 1.2;
  score = 0; kills = 0; shots = 0; hits = 0; lastHurt = -99;
  dmgFlash = 0; flashTimer = 0; bannerTimer = 0; hitMarkT = 0;
  muzzleFlash.visible = false; flashLight.intensity = 0;
  $('damage-vignette').style.opacity = '0';
  $('hitmarker').classList.remove('show');
  $('wave-banner').classList.remove('show');
  weapon.position.copy(W_BASE);
  camera.position.set(player.pos.x, 1.7, player.pos.z);
  camera.rotation.set(0, 0, 0);
  updateHud();
}

function requestLock() {
  try {
    const p = renderer.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch((err) => console.warn('[NEON RANGE] pointer lock failed:', err));
  } catch (err) {
    console.warn('[NEON RANGE] pointer lock error:', err);
  }
}

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (locked) {
    state = 'playing';
    showPanel(null);
    $('hud').classList.remove('hidden');
    last = performance.now();
  } else if (state === 'playing') {
    state = 'paused';
    firing = false;
    showPanel('pause');
  }
});

$('start-btn').addEventListener('click', () => { sfx.init(); resetGame(); requestLock(); });
$('again-btn').addEventListener('click', () => { sfx.init(); resetGame(); requestLock(); });
$('resume-btn').addEventListener('click', () => { sfx.init(); requestLock(); });
$('restart-from-pause').addEventListener('click', () => { sfx.init(); resetGame(); requestLock(); });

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

  /* --- 相机 --- */
  recoil *= Math.exp(-dt * 10);
  const bobY = moving ? Math.sin(bobPhase) * 0.045 : 0;
  camera.position.set(player.pos.x, 1.7 + bobY, player.pos.z);
  camera.rotation.set(pitch + recoil, yaw, 0);

  /* --- 武器动画 --- */
  kick *= Math.exp(-dt * 18);
  weapon.position.set(
    W_BASE.x + (moving ? Math.sin(bobPhase * 0.5) * 0.008 : 0),
    W_BASE.y + (moving ? Math.sin(bobPhase) * 0.007 : 0),
    W_BASE.z + kick
  );
  if (flashTimer > 0) {
    flashTimer -= dt;
    if (flashTimer <= 0) { muzzleFlash.visible = false; flashLight.intensity = 0; }
  }

  /* --- 开火 / 换弹 --- */
  if (firing) tryShoot();
  if (reloading && time >= reloadEnd) { reloading = false; ammo = MAG_SIZE; }

  /* --- 敌人 --- */
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const ex = e.obj.position.x, ez = e.obj.position.z;
    const dx = player.pos.x - ex, dz = player.pos.z - ez;
    const dist = Math.hypot(dx, dz) || 0.001;
    const ux = dx / dist, uz = dz / dist;

    const approach = dist > 9 ? 1 : (dist < 5 ? -0.6 : 0);
    const strafe = Math.sin(time * 0.9 + e.phase) * 0.8;
    e.obj.position.x = clamp(ex + (ux * approach - uz * strafe) * e.speed * dt, -18.5, 18.5);
    e.obj.position.z = clamp(ez + (uz * approach + ux * strafe) * e.speed * dt, -18.5, 18.5);
    e.obj.position.y = 2.6 + Math.sin(time * 2 + e.phase) * 0.18;
    e.obj.lookAt(player.pos.x, e.obj.position.y, player.pos.z);
    e.ring.rotation.z += dt * 2.2;

    if (e.flash > 0) { e.flash -= dt; e.coreMat.emissiveIntensity = 1.6; }
    else e.coreMat.emissiveIntensity = 0.55;

    e.shootTimer -= dt;
    if (e.shootTimer <= 0 && dist < 30) {
      e.shootTimer = Math.max(0.7, rand(1.6, 2.6) - wave * 0.05);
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
    if (hitPlayer) { hurt(7 + Math.min(wave, 6)); }
    if (hitPlayer || p.life <= 0 || p.mesh.position.y < 0.05 || Math.abs(p.mesh.position.x) > 20 || Math.abs(p.mesh.position.z) > 20) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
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

  if (hitMarkT > 0) { hitMarkT -= dt; if (hitMarkT <= 0) $('hitmarker').classList.remove('show'); }
  if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) $('wave-banner').classList.remove('show'); }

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
    resetGame();
    state = 'playing';
    showPanel(null);
    $('hud').classList.remove('hidden');
    last = performance.now();
  },
  shoot() { firing = true; tryShoot(); firing = false; },
  killAll() { for (const e of enemies.slice()) killEnemy(e); },
  hurt(n) { hurt(n); },
  state() {
    return { state, wave, waveState, score, kills, shots, hits, hp: player.hp, ammo, enemies: enemies.length, projectiles: projectiles.length, x: player.pos.x, z: player.pos.z };
  },
  teleport(x, z) { player.pos.set(x, 0, z); },
  setView(y, p) { yaw = y; pitch = p; },
  enemyInfo() { return enemies.map((e) => ({ x: e.obj.position.x, y: e.obj.position.y, z: e.obj.position.z, hp: e.hp })); },
  aimAt(x, y, z) {
    const ex = player.pos.x, ey = 1.7, ez = player.pos.z;
    const dx = x - ex, dy = y - ey, dz = z - ez;
    yaw = Math.atan2(-dx, -dz);
    pitch = Math.asin(dy / Math.hypot(dx, dy, dz));
  },
  startWaveNow(n) { for (const e of enemies.slice()) killEnemy(e); wave = n - 1; waveState = 'intermission'; nextWaveAt = time; },
};