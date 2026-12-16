# NEON RANGE — 浏览器端 3D FPS 靶场

> 纯前端 3D 第一人称射击演示：**Three.js + WebGL + Web Audio**。
> 场景、贴图、武器、敌人、粒子、音效**全部由代码生成**，仓库里没有一张图片、一个模型、一段音频文件。

在线试玩（GitHub Pages）：**https://1ouxilisi.github.io/web-fps-demo/**

![menu](docs/screenshot-menu.png)
![combat](docs/screenshot-combat.png)

## 快速开始

```bash
git clone https://github.com/1ouxilisi/web-fps-demo.git
cd web-fps-demo
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
```

> 需要支持 WebGL 的桌面浏览器（Chrome / Edge / Firefox）。
> 点击「开始作战」后浏览器会进入 Pointer Lock（鼠标锁定），按 `Esc` 退出并暂停。

## 操作

| 按键 | 功能 |
| --- | --- |
| `W` `A` `S` `D` | 移动 |
| 鼠标 | 左右 / 上下瞄准（Pointer Lock） |
| 鼠标左键 | 射击（按住连发，30 发弹匣，打空自动换弹） |
| `R` | 手动换弹（1.25 s，期间不能开火） |
| `Shift` | 冲刺 |
| `Esc` | 退出鼠标锁定并暂停 |

## 核心玩法

- **波次生存**：第 1 波 3 架无人机，之后每波 +1、上限 9 架；清空一波后休整 2.6 s 进入下一波。
- **敌人**：无人机向玩家靠近并绕圈，进入 30 m 内会发射橙色能量弹（每发 7 点伤害，随波次+1、上限 +6）。
- **武器**：单发 26 伤害，弹药 30 / ∞，`R` 换弹；命中会闪白、溅火花并出现命中标记，击杀有爆炸粒子与击杀标记。
- **玩家**：100 HP；5 s 内未受伤则每秒回 5 HP；HP 0 进入结算面板（得分 / 击杀 / 命中率 / 波次）。
- **计分**：每击杀 1 架 +100；结算显示命中率 = 命中次数 / 开枪次数。

## 技术约束与实现

| 维度 | 做法 |
| --- | --- |
| 渲染 | Three.js r160（`vendor/three.module.min.js` 本地化，无 CDN 依赖），WebGLRenderer + PCF 软阴影 + ACES 色调映射 |
| 贴图 | **全部 Canvas2D 运行时绘制**：`floorTex`（网格地坪）、`wallTex`（墙板）、`crateTex`（掩体）、`flashTex`（枪口焰径向渐变）→ `THREE.CanvasTexture` |
| 几何体 | 全部由 `BoxGeometry` / `CylinderGeometry` / `IcosahedronGeometry` / `TorusGeometry` / `SphereGeometry` / `PlaneGeometry` 代码拼装：枪模 6 个部件、无人机 4 类部件、掩体、围墙、霓虹灯带 |
| 音频 | **零音频文件**：`Sfx` 类用 Web Audio API 的 `OscillatorNode` + 噪声 `AudioBuffer` + `BiquadFilter` + 增益包络现场合成枪声、命中、击杀、受伤、换弹、空仓、脚步与 55 Hz 环境底噪 |
| 交互 | Pointer Lock 鼠标视角（欧拉 `YXZ`、俯仰限幅）、WASD 平面移动、AABB 掩体碰撞（X/Z 分轴解算）、冲刺、武器后坐/摆动 |
| 命中 | `Raycaster.setFromCamera(屏幕中心)` 对「环境网格 + 敌人组」求交；命中敌人的子网格后沿 `userData.enemy` 回溯到敌人实例 |
| 特效 | 弹道曳光（`THREE.Line` 60 ms 淡出）、爆炸/火花粒子池、枪口闪光贴片 + `PointLight` 瞬时光照、受伤红色渐晕、命中/击杀标记 |
| 性能 | 复用几何体与材质、弹丸/粒子池化、`devicePixelRatio` 上限 2、`dt` 上限 50 ms 防掉帧穿透 |

## 目录结构

```
web-fps-demo/
├── index.html               # 页面骨架 + HUD + 菜单/暂停/结算面板
├── styles.css               # UI 样式（霓虹 HUD、准星、面板、结算）
├── src/main.js              # 游戏主体（约 750 行，含 13 个分区）
├── vendor/three.module.min.js  # Three.js r160（MIT，本地化）
├── docs/
│   ├── 首轮构建Prompt.md      # 可直接交给模型的首轮构建 Prompt（报名附件）
│   ├── 项目证明与经历.md        # 项目说明 / 排查过的缺陷
│   ├── smoke-test.md        # 自动化冒烟测试记录
│   ├── screenshot-menu.png
│   └── screenshot-combat.png
├── LICENSE                  # MIT
└── README.md
```

`src/main.js` 分区：
1. 音效（Web Audio 合成）
2. 程序化贴图（Canvas2D）
3. 渲染器 / 场景 / 相机
4. 场景搭建（地面 / 围墙 / 掩体 / 灯光）
5. 第一人称武器 view-model
6. 敌人（无人机）与投射物
7. 玩家状态与输入
8. 射击 / 换弹
9. 波次 / 受伤 / 结算
10. HUD 与面板
11. 重置 / 开始 / 指针锁定
12. 每帧更新
13. 主循环 + 自动化测试接口

## 自动化验证

仓库带一个无头冒烟测试接口 `window.__neonRangeTest`（正常游玩不受影响），可用 Playwright / Chrome DevTools 直接驱动：

```js
__neonRangeTest.startWithoutPointerLock();  // 跳过指针锁定直接进入战斗
__neonRangeTest.state();                    // { state, wave, score, kills, shots, hits, hp, ammo, enemies, ... }
__neonRangeTest.enemyInfo();                // 敌人坐标与血量
__neonRangeTest.aimAt(x, y, z);             // 让相机对准某点
__neonRangeTest.shoot();                    // 开一枪
__neonRangeTest.killAll();                  // 清场触发下一波
```

最近一次记录见 `docs/smoke-test.md`：开局 → 第 1 波 3 敌 → 射击命中/击杀 → 清波 → 第 2 波 → 受伤 → 结算，全流程通过。

## 说明

- 本仓库为个人学习 / 作品演示用途，全部代码手写可读，欢迎参考。
- Three.js 版权归 Three.js Authors（MIT），见 `vendor/three.module.min.js` 文件头。