# 首轮构建 Prompt（可直接粘贴给模型）

> 用途：Xpert「网游开发」专家—游戏制作 报名材料第 3 题的附件。
> 对应产物：本仓库 `web-fps-demo`。

```text
你是资深 Web 3D 游戏工程师。请从零实现一个可直接在桌面浏览器运行的纯前端 3D FPS 游戏《NEON RANGE》，交付到 web-fps-demo/ 目录。

【核心玩法】
- 第一人称射击 + 波次生存：玩家出生在 40m×40m 封闭霓虹靶场，鼠标锁定视角；WASD 移动、Shift 冲刺、鼠标左键连发、R 换弹、Esc 暂停。
- 敌人：无人机从场地四周刷新，向玩家靠近并绕圈；进入 30m 内会朝玩家发射能量弹，玩家被命中扣血。
- 第 1 波 3 架无人机，每清空一波下一波 +1（上限 9 架）；波间 2.6 秒休整并显示横幅。
- 武器：单发 26 伤害、30 发弹匣、换弹 1.25 秒，打空自动换弹；命中反馈（命中标记、敌人闪白、火花），击杀有爆炸粒子、+100 分、击杀数 +1。
- 玩家 100 HP，5 秒未受伤每秒回 5；HP 归零弹出结算面板（得分、击杀、命中率、到达波次），可一键重开。
- HUD：顶部波次/得分/击杀，左下血条，右下弹药，中心准星与命中标记，受伤红色渐晕，FPS 显示。

【技术约束】
1. 纯静态前端：只用 HTML + CSS + 原生 ES Module JavaScript + Three.js（three.module.min.js 放 vendor/ 本地引用，不引 CDN、不用构建工具）。
2. 渲染使用 Three.js 的 WebGLRenderer，开启 PCF 软阴影与 ACES 色调映射，处理窗口 resize 与 devicePixelRatio ≤ 2。
3. 不使用任何外部模型、贴图、音频文件：
   - 地面/墙面/掩体/枪口焰等贴图全部用 Canvas2D 运行时绘制成 CanvasTexture；
   - 武器（机匣、导轨、枪管、握把、灯条、准星）、手部（持枪前臂/手掌可用基础几何体简化）、无人机、掩体、围墙、霓虹灯带全部用 Three.js 基础几何体拼装；
   - 枪声、命中、击杀、受伤、换弹、空仓、脚步、环境底噪全部用 Web Audio API（OscillatorNode + 噪声 AudioBuffer + BiquadFilter + 增益包络）实时合成，禁止 <audio> 标签或音频 URL。
4. 碰撞与命中：玩家与掩体用 AABB 碰撞（X/Z 分轴解算 + 场地边界钳制）；射击用 Raycaster 从相机屏幕中心对「环境网格 + 敌人」求交；敌方弹丸必须用「上一帧位置→当前位置」线段到玩家的扫掠距离判定，避免低帧率下隧穿。
5. 性能与可维护：几何体/材质复用，粒子与曳光池化，游戏循环 dt 上限 50ms；所有数值常量（移速、伤害、血量、波次）集中在文件顶部常量区。
6. 代码用分区注释组织：音效 / 贴图 / 渲染器 / 场景 / 武器 / 敌人 / 输入 / 射击 / 波次 / HUD / 重置 / 每帧更新 / 主循环。

【首轮范围（本轮必须交付）】
1. index.html、styles.css、src/main.js、vendor/three.module.min.js、README.md。
2. 场景：40×40 网格地坪，4 面围墙 + 四色霓虹灯带，14 个掩体箱（视觉网格与 AABB 一致），半球光 + 方向光阴影 + 2 个彩色点光源。
3. 武器 view-model 与射击/换弹/后坐/枪口焰/曳光；无人机 AI（接近 + 绕圈 + 射击）与投射物；波次、计分、结算。
4. HUD 与 菜单 / 暂停 / 结算 三个面板；Pointer Lock 状态机：menu → playing ↔ paused → over。
5. 一个隐藏测试钩子 window.__neonRangeTest，可在无头环境调用：startWithoutPointerLock()、shoot()、aimAt(x,y,z)、enemyInfo()、killAll()、hurt(n)、state()。

【验证方法】
1. 本地 python3 -m http.server 8080 打开，控制台零报错；加载后显示菜单，点击「开始作战」进入游戏（指针锁定），Esc 暂停，点「继续」恢复。
2. Playwright 无头 Chromium 冒烟：startWithoutPointerLock → 轮询到第 1 波 3 个敌人 → aimAt + shoot 命中并击杀（hits/kills/score 变化正确）→ killAll 后进入 intermission → 下一波敌人数量 +1 → hurt(150) 后 state=over，结算面板显示得分/击杀/命中率/波次。
3. 手动验证：WASD 与冲刺不能穿过掩体或围墙；打空自动换弹，R 可手动换弹且换弹中不能开火；枪声、命中、击杀、受伤、换弹、脚步都能听到。
4. 不产生任何外部网络请求（只加载本地静态文件），断网可运行。
```