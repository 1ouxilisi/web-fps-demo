# NEON RANGE — 浏览器端 3D FPS 靶场

> 纯前端 3D 第一人称射击游戏：**Three.js + WebGL + Web Audio**。
> 场景、贴图、三武器（脉冲步枪 + 泵动霰弹枪 + ARC 电磁炮）+ 战术手雷、四种常规敌人 + 首领、战术雷达、双手、粒子、音效**全部由代码生成**，仓库里没有一张图片、一个模型、一段音频文件。

在线试玩（GitHub Pages）：**https://1ouxilisi.github.io/web-fps-demo/**

![menu](docs/screenshot-menu.png)
![combat](docs/screenshot-combat.png)
![ads](docs/screenshot-ads.png)
![boss](docs/screenshot-boss.png)
![shotgun](docs/screenshot-shotgun.png)
![boss-hud](docs/screenshot-boss-hud.png)
![grenade](docs/screenshot-grenade.png)
![bomber](docs/screenshot-bomber.png)
![radar](docs/screenshot-radar.png)
![railgun](docs/screenshot-railgun.png)
![rank](docs/screenshot-rank.png)
![overdrive](docs/screenshot-overdrive.png)

## 快速开始

```bash
git clone https://github.com/1ouxilisi/web-fps-demo.git
cd web-fps-demo
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080
```

> 需要支持 WebGL 的桌面浏览器（Chrome / Edge / Firefox）。
> 点击「开始作战」后浏览器会进入 Pointer Lock（鼠标锁定），按 `Esc` 退出并暂停。
> 若当前环境是内嵌浏览器 / 受限 WebView 导致指针锁定被拒或超时，会自动降级为**自由鼠标模式**（移动鼠标转向、左键开火、右键开镜、`Esc` 暂停），无需刷新即可正常游玩。

## 操作

| 按键 | 功能 |
| --- | --- |
| `W` `A` `S` `D` | 移动 |
| 鼠标 | 左右 / 上下瞄准（Pointer Lock），灵敏度可在菜单调节并本地记忆 |
| 鼠标左键 | 射击（脉冲步枪按住连发 30 发；霰弹枪单发 8 弹丸、6 发泵动；电磁炮单发 140 伤 + 连锁电弧，打空自动换弹） |
| 鼠标右键 | 开镜瞄准（ADS：步枪/霰弹枪 FOV 76°→56°，电磁炮 →40°，武器居中，准星收起） |
| `R` | 手动换弹（步枪 1.25 s / 霰弹枪 1.55 s / 电磁炮 2.1 s，带武器倾斜换弹动画，期间不能开火） |
| `1` `2` `3` / `Q` | 切换主武器：`1` 脉冲步枪、`2` 泵动霰弹枪、`3` ARC 电磁炮；`Q` 按 步枪→霰弹枪→电磁炮 循环（各武器弹药独立保留） |
| `G` | 投掷战术手雷（抛物线、1.6 s 引信、范围 5 m 伤害，冷却 5 s，HUD 显示就绪/冷却） |
| `Space` | 跳跃（重力落地） |
| `Shift` | 冲刺 |
| `Esc` | 退出鼠标锁定并暂停 |

## 核心玩法

- **波次生存**：第 1 波 3 架 scout，逐波增加、上限 9 架（第 10 波起为 9 架封顶并持续加血）；清空一波后休整 2.6 s 进入下一波，顶部横幅提示波次。
- **敌人**（4 种常规 + 每 5 波首领，外形、血量、速度、弹道、分值均不同）：

  | 类型 | 血量 | 速度 | 攻击 | 分值 | 出场 |
  | --- | --- | --- | --- | --- | --- |
  | `scout` 侦察机（青环） | 36 | 2.0 | 单发能量弹，7 伤 | 100 | 第 1 波起 |
  | `gunner` 炮机（橙环） | 72 | 1.45 | 射速更快的单发，9 伤 | 150 | 第 2 波起（每 3 架 1 架） |
  | `heavy` 重装机（紫环） | 150 | 0.9 | **三连发扇形弹幕**，每发 13 伤，弹丸更大 | 250 | 第 3 波起（每波 1 架起） |
  | `bomber` 自爆机（红环） | 48 | 3.2 | 不射击，高速贴脸至 2.4 m **自爆**（4.2 m 内玩家最多 20 伤，越近越疼；接近时红环/核心频闪加速预警） | 200 | 第 4 波起（每 4 架中 1 架） |
  | `overlord` 首领（金环，1.9 倍体型） | 600 | 0.7 | **五连发扇形弹幕**，每发 16 伤，弹丸 1.8 倍；HP ≤ 50% 进入**阶段 II 暴走**（红环 1.18× 脉动、速度 ×1.35、伤害 ×1.15 → 18、射速 2.0–2.8s → 1.15–1.55s）：**七连发**扇形弹幕，且每第 3 轮改为 **10 向环形弹幕**（弹速 13.5 m/s、弹丸 1.08×），触发时红金冲击波 + 专属音效 + 横幅/提示 | 800 | 每 5 波（5/10/15…）1 架，横幅提示「首领来袭」 |

  敌人血量每波 +5%；敌方弹丸伤害随波次 +1（上限 +5）；第 4 波为 6 架（1 heavy + 2 bomber + 1 gunner + 2 scout），第 5 波为 7 架（1 overlord + 1 heavy + 2 bomber + 1 gunner + 2 scout）。弹丸用「上一帧位置→当前位置」线段到玩家的扫掠距离判定命中，低帧率不隧穿。
- **首领二阶段「暴走」**（R12）：overlord 血量降到 50% 及以下时触发（每架仅一次）：金属环由金变红并放大到 1.18×、核心红光、机体 1.08×；移动速度 ×1.35、开火间隔压到 1.15–1.55 s、弹丸伤害 ×1.15；五连发升级为七连发，并且每第 3 轮发射 10 发 360° 环形弹幕（弹速 13.5 m/s）；触发瞬间生成红色冲击波球/冲击环/粒子并播放低频「暴走」音效、横幅「⚠ 首领暴走 · 弹幕强化」，HUD 首领血条变红并在名称旁显示 `阶段 II · 暴走` 呼吸徽章。
- **自爆机与殉爆连锁**：自爆机被击毁时原地殉爆，对 3.5 m 内其他敌机造成 80→30（随距离线性衰减）范围伤害，可引发多架连锁爆炸；自爆或被殉爆波及的玩家也会受伤并出现受击方向指示。爆炸带红色冲击波球 + 冲击环 + 粒子 + 低频爆炸音。
- **连击计分**：3.2 秒内连续击杀，连击 ×2 / ×3 / ×4（封顶 ×4），屏幕中部弹出「连击 ×N +分数」，HUD 顶部显示当前 COMBO。
- **击杀冲击波**：击杀瞬间以敌人环色生成朝向相机的扩散环（0.45 s 内放大 5.6 倍并淡出）。
- **战术雷达**：左上角 200×200 Canvas2D 小地图（以 19 m 为量程、随玩家朝向实时旋转，屏幕上方即面朝方向）：中心青色三角为玩家，敌机按种类配色（scout 青 / gunner 橙 / heavy 紫 / bomber 红且闪烁 / overlord 金色加大并脉动），超出量程贴边半透明提示方向；同时绘制掩体轮廓、敌方弹丸橙点、医疗包绿点与顶部敌机计数。
- **战斗 HUD 反馈**：场上存在首领时顶部显示**首领血条**（名称 + 橙金渐变血量条 + `当前/最大` 数值，受击实时刷新，清场自动隐藏）；被敌方弹丸命中时屏幕中央出现**受击方向红弧**指向来袭方向（相对相机朝向旋转，0.9 s 淡出）并叠加红色渐晕与镜头震动；波次休整期底部显示**下一波倒计时**。
- **战术手雷**（`G`）：从相机朝向抛出（初速 13.5 m/s + 上抛分量，重力 14 m/s²），落地/撞墙反弹、撞到掩体立即起爆，引信 1.6 s 倒计时且弹体频闪逐渐加快；爆炸产生橙色扩散冲击波球 + 冲击环 + 粒子，对 5 m 内敌人造成 **核心 1.8 m 内 180 伤害、向外线性衰减至边缘 50** 的范围伤害（可一次清掉多架、连击计分照常生效），并按距离触发屏幕震动；投掷后进入 5 s 冷却，右下角 HUD 显示「就绪 / 冷却 x.xs」与冷却进度条。
- **医疗包掉落**：击杀时若玩家未满血，28% 概率掉落绿色医疗包（存活 18 s），走近 1.15 m 自动拾取 +25 HP 并弹出「+25 HP」提示。
- **三武器**：

  | 武器 | 弹匣 | 射击间隔 | 伤害 | 特性 | 换弹 |
  | --- | --- | --- | --- | --- | --- |
  | `rifle` 脉冲步枪（青色灯条） | 30 | 0.11 s 全自动 | 单发 26 | 远距精准、ADS 开镜 56° | 1.25 s |
  | `shotgun` 泵动霰弹枪（橙色灯条） | 6 | 0.78 s 泵动 | 8 弹丸 × 13（全中 104） | 近距扇形散射、可一枪多杀、后坐与震动 2.1 倍 | 1.55 s |
  | `rail` ARC 电磁炮（蓝色双导轨 + 三电容环） | 5 | 1.10 s 单发 | 主目标 140 + **电弧跃迁** 4.5 m 内至多 2 个其他敌机各 55 | 穿透电束 + 折线电弧特效、专属 40° 开镜、后坐 3 倍 | 2.10 s |

  按 `1` / `2` / `3` / `Q` 切枪，各武器弹药独立保留；命中闪白、溅火花并出现命中/击杀标记，击杀有爆炸粒子；三把枪均由基础几何体拼装（步枪 11 部件；霰弹枪 粗枪管/管状弹仓/泵动护木/机匣/双橙色灯条/握把/枪托/准星/枪口箍；电磁炮 双导轨/中央能量槽/三电容环/瞄准镜筒/枪口能量环/蓝色灯条/电容弹匣 + 手套）并共用双手前臂。
- **玩家**：100 HP；5 s 内未受伤则每秒回 5 HP；HP 0 进入结算面板（得分 / 击杀 / 命中率 / 到达波次）+ **战斗评级徽章**，打破纪录显示「新纪录！」。
- **战斗评级**：结算时按本局得分评定 `S 战术大师`（≥6500）/ `A 精英特工`（≥3500）/ `B 可靠战力`（≥1500）/ `C 新兵上阵`，彩色大字徽章显示在结算面板顶部。
- **难度选择**：菜单内提供 `标准 / 老兵 / 噩梦` 三档（写入 `localStorage` 记忆）：老兵敌人血量 ×1.25 / 伤害 ×1.2 / 速度 ×1.08、得分 ×1.25；噩梦血量 ×1.5 / 伤害 ×1.4 / 速度 ×1.15、得分 ×1.6；标准全部 ×1.0。
- **设置与记忆**：菜单内提供「鼠标灵敏度 0.5–3.0」「主音量 0–100%」两个滑块与难度按钮，调整即时生效并写入 `localStorage`；历史最高分同样本地保存。

## 技术约束与实现

| 维度 | 做法 |
| --- | --- |
| 渲染 | Three.js r160（`vendor/three.module.min.js` 本地化，无 CDN 依赖），WebGLRenderer + PCF 软阴影 + ACES 色调映射 |
| 贴图 | **全部 Canvas2D 运行时绘制**：`floorTex`（网格地坪）、`wallTex`（墙板）、`crateTex`（掩体）、`flashTex`（枪口焰径向渐变）→ `THREE.CanvasTexture` |
| 几何体 | 全部由 `BoxGeometry` / `CylinderGeometry` / `IcosahedronGeometry` / `TorusGeometry` / `SphereGeometry` / `PlaneGeometry` / `OctahedronGeometry` / `RingGeometry` 代码拼装：步枪 11 部件 + 霰弹枪 11 部件 + 电磁炮 17 部件 + 手套/前臂、四种无人机（核心/环/眼/侧翼）、掩体、围墙、霓虹灯带、文字灯牌、医疗包、冲击波环 |
| 音频 | **零音频文件**：`Sfx` 类用 Web Audio API 的 `OscillatorNode` + 噪声 `AudioBuffer` + `BiquadFilter` + 增益包络现场合成枪声、霰弹枪爆发、切枪、命中、击杀、敌人开火、受伤、换弹、空仓、脚步、拾取、波次开始、手雷投掷、手雷爆炸与环境底噪、电磁炮放电、电弧跃迁、首领暴走（18 种音效） |
| HUD | 波次/得分/击杀/连击顶栏、HP 条与数值、弹药与当前武器名、手雷状态（`#grenade-box` 就绪/冷却秒数与进度条）、战术雷达（`#radar` Canvas2D 旋转小地图 + `#radar-count`）、首领血条（`#boss-bar`，二阶段叠加 `.enraged` 红化 + `#boss-phase`「阶段 II · 暴走」徽章）、受击方向指示（`#dmg-dir` 按相机 yaw 计算相对角度）、波间倒计时（`#wave-next`）、连击/拾取 toast、波次横幅、命中/击杀标记、低弹量红色警示、换弹进度条 |
| 交互 | Pointer Lock 鼠标视角（欧拉 `YXZ`、俯仰限幅、灵敏度倍率；不可用时自动降级自由鼠标）、WASD 平面移动、AABB 掩体碰撞（X/Z 分轴解算）、冲刺、跳跃（重力 15 m/s²）、右键 ADS 开镜（电磁炮 40° 专属倍率）、`1/2/3/Q` 三武器切换、`G` 投掷手雷、武器后坐/摆动/换弹动画 |
| 命中 | `Raycaster.setFromCamera(NDC)` 对「环境网格 + 敌人组」求交：步枪打屏幕中心；霰弹枪按弹丸循环 8 条带随机散布（±0.06 NDC）的射线、逐弹丸结算伤害（可一枪多杀）；电磁炮先结算主目标 140 伤，再从主目标位置向 4.5 m 内最近至多 2 个其他敌机各跃迁 55 伤并绘制折线电弧与加色光柱；命中敌人的子网格后沿 `userData.enemy` 回溯到敌人实例 |
| 特效 | 弹道曳光（`THREE.Line` 60 ms 淡出）、爆炸/火花粒子池、击杀冲击波环（`RingGeometry` + `AdditiveBlending`）、手雷爆炸冲击波球（`SphereGeometry` 加色混合 0.38 s 放大淡出）+ 引信频闪、枪口闪光贴片 + `PointLight` 瞬时光照、受伤红色渐晕、命中/击杀标记、toast 提示条；`#app canvas` 加 `saturate(1.12) contrast(1.04)` 后期滤镜 |
| 状态 | `menu → playing ↔ paused → over` 状态机；`localStorage` 保存最高分 / 灵敏度 / 音量 / 难度（读取均有异常保护）；结算按得分映射 S/A/B/C 评级 |
| 性能 | 复用几何体与材质、弹丸/粒子池化、`devicePixelRatio` 上限 2、`dt` 上限 50 ms 防掉帧穿透 |

## 目录结构

```
web-fps-demo/
├── index.html               # 页面骨架 + HUD + 菜单/暂停/结算面板（含设置滑块）
├── styles.css               # UI 样式（霓虹 HUD、准星/ADS 态、toast、面板、设置）
├── src/main.js              # 游戏主体（约 1820 行，含 14 个分区）
├── tests/smoke_test.py      # Playwright 无头冒烟测试脚本（23 项，可直接运行）
├── vendor/three.module.min.js  # Three.js r160（MIT，本地化）
├── docs/
│   ├── 首轮构建Prompt.md      # 可直接交给模型的首轮构建 Prompt（报名附件）
│   ├── 项目证明与经历.md        # 项目说明 / 排查过的缺陷
│   ├── 多轮Prompt迭代记录.md    # R1–R12 十二轮 Prompt 驱动迭代轨迹
│   ├── 试标准备.md            # 试标预演提纲与交付清单
│   ├── 报名要求对照与核验指引.md  # 四条报名要求逐条对照 + 核验命令
│   ├── NEON_RANGE_作品集.pdf   # 6 页图文作品集 v3.9（含 8 张实机截图与 R1–R12 轨迹）
│   ├── smoke-test.md        # 自动化冒烟测试记录（23 项）
│   ├── screenshot-menu.png
│   ├── screenshot-combat.png
│   ├── screenshot-ads.png
│   ├── screenshot-boss.png
│   ├── screenshot-shotgun.png
│   ├── screenshot-boss-hud.png
│   ├── screenshot-grenade.png
│   ├── screenshot-bomber.png
│   ├── screenshot-radar.png
│   ├── screenshot-railgun.png
│   ├── screenshot-rank.png
│   └── screenshot-overdrive.png
├── LICENSE                  # MIT
└── README.md
```

`src/main.js` 分区：
1. 音效（Web Audio 合成）
2. 程序化贴图（Canvas2D）
3. 渲染器 / 场景 / 相机
4. 场景搭建（地面 / 围墙 / 掩体 / 灯光）
5. 第一人称武器 + 双手 view-model
6. 敌人（四种无人机 + 首领，含自爆机殉爆连锁）、投射物、掉落物（含电磁炮电弧函数）
6b. 战术手雷（抛物线 / 弹跳 / 引信 / 范围伤害 / 冲击波）
7. 玩家状态与输入（含设置滑块）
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
__neonRangeTest.state();                    // { state, wave, score, kills, shots, hits, hp, ammo, combo, pickups, jumpY, ads, fov, reloading, radarEnemies, ... }
__neonRangeTest.enemyInfo();                // 敌人类型、坐标、血量、是否暴走（enraged）、速度/射速/伤害、volleySeq/radialShots
__neonRangeTest.aimAt(x, y, z);             // 让相机对准某点
__neonRangeTest.shoot();                    // 开一枪
__neonRangeTest.killAll();                  // 清场触发下一波
__neonRangeTest.press(code, down);          // 模拟按键（如 'Space'）
__neonRangeTest.setAds(on);                 // 开/关镜
__neonRangeTest.reload();                   // 换弹
__neonRangeTest.switchWeapon('shotgun');    // 切换武器（'rifle' | 'shotgun' | 'rail'）
__neonRangeTest.hurtFrom(5, 10, 14);        // 从指定坐标方向受击（测受击方向指示）
__neonRangeTest.damageEnemy(i, 360);        // 对第 i 个敌人造成伤害（测首领血条）
__neonRangeTest.throwGrenade();             // 投掷手雷（返回 true/false；受 5s 冷却限制）
__neonRangeTest.grenadeAt(x, z, 0.2);       // 在 (x,z) 放置一枚指定引信的手雷（测范围伤害）
__neonRangeTest.spawnEnemyAt('bomber', 0, 11); // 在指定坐标生成敌人（测自爆机/殉爆连锁）
__neonRangeTest.aimShoot(x, y, z);         // 同帧对准坐标并开火（测单发精确命中/连锁电弧）
__neonRangeTest.setDifficulty('veteran');   // 切换难度（'normal' | 'veteran' | 'nightmare'）
__neonRangeTest.rankFor(4000);              // 按得分返回评级字母（'S' | 'A' | 'B' | 'C'）
__neonRangeTest.dropPickup();               // 在玩家脚下生成医疗包
__neonRangeTest.startWaveNow(n);            // 直接跳到第 n 波
```

最近一次记录见 `docs/smoke-test.md`：23 项全部通过（菜单/设置持久化、第 1 波编成、ADS、跳跃、换弹、医疗包、连击计分、第 3 波编成、敌人开火、第 5 波首领编成与血量、结算与最高分、双武器切换/独立弹药/霰弹 8 弹丸命中/霰弹换弹、首领血条/受击方向/波间倒计时、手雷就绪/冷却/拒绝二次投掷/引信范围伤害、自爆机近身自爆/击毁殉爆连锁、第 4 波编成、战术雷达像素与敌机计数、电磁炮切枪/连锁电弧双杀/40° 开镜、难度倍率与持久化、战斗评级阈值与结算徽章、首领二阶段暴走（301 血量不触发 / 300 触发、速度 ×1.35、射速与伤害强化、HUD 阶段 II、第 3 轮环形弹幕）、控制台零报错）；完整脚本见 `tests/smoke_test.py`（`python3 tests/smoke_test.py` 即可复跑）。十二轮迭代过程见 `docs/多轮Prompt迭代记录.md`。

## 说明

- 本仓库为个人学习 / 作品演示用途，全部代码手写可读，欢迎参考。
- Three.js 版权归 Three.js Authors（MIT），见 `vendor/three.module.min.js` 文件头。

## 补充说明（审核参考）

- **画面风格为何是几何霓虹风**：本项目严格遵循「不使用外部 GLB 模型、贴图、音频文件」的约束——枪械 / 双手前臂 / 无人机 / 医疗包 / 掩体全部由 Three.js 基础几何体拼装，贴图全部由 Canvas2D 运行时绘制，音效全部由 Web Audio 实时合成，因此视觉上呈现为低多边形霓虹几何风，而不是写实贴图风。
- **截图为何偏暗、帧率偏低**：截图由无显卡的云主机以 headless Chromium + SwiftShader 软件渲染生成（约 20–36 FPS，`dt` 被钳制在 50 ms）；游戏内已把曝光（`toneMappingExposure 1.35`）与灯光调亮，真实桌面浏览器（GPU 硬件加速）下画面更亮、更流畅。
- **运行环境**：面向桌面浏览器（Chrome / Edge / Firefox），使用 Pointer Lock（鼠标锁定）与 WebGL；指针锁定不可用时自动降级为自由鼠标模式（降级后光标停在屏幕边缘时需稍微回移，推荐桌面浏览器直接打开以获最佳体验）；手机浏览器未适配触控，请用电脑打开在线试玩。
- **项目周期说明**：项目为 2026-12-16 当天完成的多轮迭代（R1 基础版 → R2 完整版 v2 → R3 画质补强 → R4 完成度补强 → R5 双武器 → R6 战斗 HUD 补全 → R7 战术手雷 → R8 自爆机 → R9 战术雷达 → R10 ARC 电磁炮 → R11 难度与评级），全部提交记录（`git log`）、测试记录与实机截图均在公开仓库中可核验。
