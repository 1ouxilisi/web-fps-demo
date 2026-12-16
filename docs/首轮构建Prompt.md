# 首轮构建 Prompt（可直接粘贴给模型）

> 用途：Xpert「网游开发」专家—游戏制作 报名材料第 3 题的附件。
> 对应产物：本仓库 `web-fps-demo`（完整版 v2）。

```text
你是资深 Web 3D 游戏工程师。请从零实现一个可直接在桌面浏览器运行的纯前端 3D FPS 游戏《NEON RANGE》，交付到 web-fps-demo/ 目录。要求一次交付完整可玩版本（不是 Demo 骨架）。

【核心玩法】
- 第一人称射击 + 波次生存：玩家出生在 40m×40m 封闭霓虹靶场，鼠标锁定视角；WASD 移动、Shift 冲刺、Space 跳跃（重力 15 m/s²）、鼠标左键连发、鼠标右键开镜（ADS，FOV 76°→56°、武器居中、准星收起）、R 换弹、Esc 暂停。
- 三种敌人无人机从场地四周刷新（离玩家至少 8m），向玩家靠近并绕圈，进入 30m 内朝玩家发射能量弹：
  · scout 侦察机（青环）：HP 36、速度 2.0、单发 7 伤、100 分，第 1 波起；
  · gunner 炮机（橙环）：HP 72、速度 1.45、射速更快的单发 9 伤、150 分，第 2 波起每 3 架 1 架；
  · heavy 重装机（紫环）：HP 150、速度 0.9、三连发扇形弹幕每发 13 伤、弹丸放大 1.5 倍、250 分，第 3 波起每波 1 架起。
  敌人血量每波 +5%；敌方弹丸伤害随波次 +1（上限 +5）。
- 波次：第 1 波 3 架，之后每波 +1、上限 9 架；清空一波休整 2.6 秒并显示横幅，波次无限延续。
- 连击计分：3.2 秒内连续击杀，得分倍率 ×2 / ×3 / ×4（封顶 ×4），屏幕中部 toast 弹出「连击 ×N +分数」，HUD 顶部显示当前 COMBO。
- 医疗包：击杀时若玩家未满血，28% 概率掉落绿色八面体医疗包（存在 18 秒、上下浮动旋转），玩家走近 1.15m 自动拾取 +25 HP 并 toast「+25 HP」。
- 武器：单发 26 伤害、30 发弹匣、换弹 1.25 秒（带武器下压倾斜的换弹动画，期间不能开火），打空自动换弹；命中反馈（命中标记、敌人闪白、火花），击杀有爆炸粒子、击杀标记与得分。
- 玩家 100 HP，5 秒未受伤每秒回 5；HP 归零弹出结算面板（得分、击杀、命中率、到达波次），打破历史最高分显示「新纪录！」并可一键重开。
- 菜单面板：操作说明（8 项按键）、鼠标灵敏度滑块（0.5–3.0）、主音量滑块（0–100%）、历史最高分；灵敏度、音量、最高分用 localStorage 持久化（读写要 try/catch 容错）。
- HUD：顶部 WAVE / SCORE / KILLS / COMBO，左下血条（低血变红），右下弹药与换弹提示，中心准星（开镜时收起）与命中标记，受伤红色渐晕，toast 提示条，FPS 显示。

【技术约束】
1. 纯静态前端：只用 HTML + CSS + 原生 ES Module JavaScript + Three.js（three.module.min.js 放 vendor/ 本地引用，不引 CDN、不用构建工具）。
2. 渲染使用 Three.js 的 WebGLRenderer，开启 PCF 软阴影与 ACES 色调映射，处理窗口 resize 与 devicePixelRatio ≤ 2。
3. 不使用任何外部模型、贴图、音频文件：
   - 地面/墙面/掩体/枪口焰等贴图全部用 Canvas2D 运行时绘制成 CanvasTexture；
   - 武器（机匣、上导轨、枪管、握把、灯条、准星 6 个部件 + 双手手套 2 块与前臂 2 条）、三种无人机（核心二十面体 + 环 + 眼 + 双翼，颜色随敌种）、掩体、围墙、霓虹灯带、医疗包全部用 Three.js 基础几何体拼装；
   - 枪声、命中、击杀、敌人开火、受伤、换弹、空仓、脚步、拾取、波次开始、环境底噪共 11 种音效全部用 Web Audio API（OscillatorNode + 噪声 AudioBuffer + BiquadFilter + 增益包络）实时合成，禁止 <audio> 标签或音频 URL；主增益可调。
4. 碰撞与命中：玩家与掩体用 AABB 碰撞（X/Z 分轴解算 + 场地边界钳制）；射击用 Raycaster 从相机屏幕中心对「环境网格 + 敌人」求交（命中子网格沿 userData.enemy 回溯敌人）；敌方弹丸必须用「上一帧位置→当前位置」线段到玩家躯干中心 (x,1.55,z) 的扫掠距离 <0.6m 判定，避免低帧率下隧穿；每颗弹丸携带自己的伤害值 dmg。
5. 性能与可维护：几何体/材质复用，粒子与曳光池化，游戏循环 dt 上限 50ms；射击后坐、移动摆动、跳跃、ADS 插值、换弹动画都基于 dt 计算，不依赖固定帧率。
6. 代码用分区注释组织：音效 / 贴图 / 渲染器 / 场景 / 武器+双手 / 敌人与掉落物 / 输入与设置 / 射击换弹 / 波次结算 / HUD面板 / 重置与指针锁定 / 每帧更新 / 主循环。

【首轮范围（本轮必须交付）】
1. index.html、styles.css、src/main.js、vendor/three.module.min.js、README.md、LICENSE、docs/（首轮构建Prompt.md、项目证明与经历.md、smoke-test.md、3 张实机截图）。
2. 场景：40×40 网格地坪，4 面围墙 + 四色霓虹灯带，14 个掩体箱（视觉网格与 AABB 一致），半球光 + 方向光阴影 + 2 个彩色点光源；曝光与灯光调亮到画面清晰可辨。
3. 武器 view-model（含双手/前臂）+ 射击/换弹/后坐/枪口焰/曳光；三种无人机 AI（接近 + 绕圈 + 射击 + 重装三连发）与投射物；波次编成、连击计分、医疗包、结算。
4. HUD 与 菜单 / 暂停 / 结算三个面板；设置滑块与 localStorage；Pointer Lock 状态机：menu → playing ↔ paused → over。
5. 一个隐藏测试钩子 window.__neonRangeTest，可在无头环境调用：startWithoutPointerLock()、shoot()、aimAt(x,y,z)、enemyInfo()（含 type/hp/maxHp）、killAll()、hurt(n)、state()（含 combo/pickups/jumpY/ads/fov/reloading）、teleport(x,z)、setView(y,p)、startWaveNow(n)、press(code,down)、setAds(on)、reload()、dropPickup()。

【验证方法】
1. 本地 python3 -m http.server 8080 打开，控制台零报错；加载后显示菜单，点击「开始作战」进入游戏（指针锁定），Esc 暂停，点「继续」恢复。
2. Playwright 无头 Chromium 冒烟（12 项）：菜单新 DOM 存在 & 滑块写入 localStorage → startWithoutPointerLock → 第 1 波 3 架 scout（HP 36）→ 右键开镜 ads→1、FOV 76→56、准星切 ads 态、松开恢复 → Space 跳跃离地且跳起后回落（峰值 jumpY>0.4）→ 开一枪 ammo 29 → reload 后 reloading=true 并在 1.25s 游戏时间后回满 30 → hurt(30) 后 dropPickup 被拾取 +25 HP → killAll 一波 3 杀得分 100+200+300=600 → startWaveNow(3) 得 1 heavy + 1 gunner + 3 scout，HP 165/79/40 → 等待敌人开火出现弹丸或掉血 → hurt(9999) 后 state=over、结算面板显示、最高分写入 localStorage → 全程零 console error。
3. 手动验证：WASD 与冲刺不能穿过掩体或围墙；空格跳跃落地；右键开镜时视野拉近且准星收起；打空自动换弹，R 可手动换弹且换弹中不能开火；击杀连击有 ×N 提示与加速得分；拾取医疗包回血；滑块能调灵敏度和音量且刷新后仍生效；枪声、命中、击杀、敌人开火、受伤、换弹、脚步、拾取都能听到。
4. 不产生任何外部网络请求（只加载本地静态文件），断网可运行。
```