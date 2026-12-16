# NEON RANGE · 多轮 Prompt 迭代记录（产物轨迹）

> 对应仓库：https://github.com/1ouxilisi/web-fps-demo
> 在线试玩：https://1ouxilisi.github.io/web-fps-demo/
> 说明：本文件按「轮次」记录从零到 v3.9 的十二轮 Prompt 驱动迭代——每轮包含**问题诊断 → 下达给模型的 Prompt → 模型产出 → 验证结果 → 对应 git 提交**。十二轮全部可对照公开仓库的提交历史（`git log --oneline`）与 `docs/smoke-test.md` 复现。

| 轮次 | 目标 | 结果 | git 提交 |
| --- | --- | --- | --- |
| R1 | 首轮从零构建（见 `docs/首轮构建Prompt.md` 初版） | v1 基础版：波次 / 无人机 / 射击 / 结算 | `c64e64e` |
| R2 | 诊断「内容少、手感单薄」→ 升级完整玩法 | v2 完整版：三敌种 / ADS / 跳跃 / 换弹与双手 / 连击 / 医疗包 / 设置 / 最高分 | `c054978` |
| R3 | 诊断「画面暗、场景空、枪模简」→ 画质补强 | v3：星空穹顶 / 霓虹灯牌 / 枪械 5 新件 / 镜头震动 / 换弹进度条 | `1fff537` |
| R4 | 诊断「缺首领、缺击杀特效、缺后期」→ 完成度补强 | v3.1：第 5/10/15… 波首领 overlord（5 连发）/ 击杀冲击波环 / 画面滤镜 | `783403a` |
| R5 | 诊断「只有一把武器，中后期缺战术变化」→ 双武器系统 | v3.2：泵动霰弹枪（6 发 / 8 弹丸 / 13 伤每丸）+ 1/2/Q 切枪 + 独立弹药 + 独立枪模与音效；14 项测试脚本入库 | `a10caac` |
| R6 | 诊断「缺少 Boss 血条、受击来向、波间节奏提示」→ 战斗 HUD 补全 | v3.3：首领血条（实时刷新/清场隐藏）+ 受击方向红弧（按相机 yaw 计算，0.9s 淡出）+ 波间倒计时；测试 15 项 | `4146025` |
| R7 | 诊断「群怪只能靠枪打，缺范围战术手段」→ 战术手雷 | v3.4：G 键抛物线手雷（弹跳/掩体碰撞/1.6s 引信频闪）+ 5m 范围伤害 180→50 衰减 + 冲击波球 + 5s 冷却与 HUD；测试 16 项 | `6312fd4` |
| R8 | 诊断「敌人只会远程对射，缺少近身压迫与连锁战术目标」→ 第 4 种敌人自爆机 | v3.5：bomber（48HP/3.2 速/红环频闪预警）2.4m 自爆；击毁殉爆 3.5m 内敌机 80→30 可连锁；第 4 波起编入；测试 18 项 | `5f684f0` |
| R9 | 诊断「多面来袭时缺乏态势感知，不知道敌人方位」→ 战术雷达小地图 | v3.6：200×200 Canvas2D 旋转雷达（量程 19m、敌种配色、首领脉动/自爆机闪烁、出界贴边提示、掩体/弹丸/医疗包、敌机计数）；测试 19 项 | `dbf0b43` |
| R10 | 诊断「只有步枪+霰弹两把武器，中远距离缺高伤特殊武器」→ 第三把武器 ARC 电磁炮 | v3.7：`3` 键切枪（蓝色双导轨 17 部件枪模）；单发 140 + 电弧跃迁 4.5m 内至多 2 个其他敌机各 55；5 发 / 2.1s 换弹 / 专属 40° 开镜；Q 三武器循环；测试 20 项 | `882ec4a` |
| R11 | 诊断「游戏只有单一难度，结算缺评价与成就感」→ 难度三档 + 战斗评级 | v3.8：标准/老兵/噩梦（血量/伤害/速度/得分倍率，菜单按钮 + localStorage 记忆）；结算面板 S/A/B/C 彩色评级徽章与称号；测试 22 项 | `fdae1c0` |
| R12 | 诊断「首领全程只有一套五连发，缺少二阶段压迫感与高潮」→ 首领二阶段「暴走」 | v3.9：HP ≤ 50% 触发（每架一次）——红环 1.18× 脉动、机体 1.08×、速度 ×1.35、伤害 ×1.15、射速 1.15–1.55s；五连发→七连发，每第 3 轮 10 向环形弹幕（13.5 m/s）；红金冲击波 + 专属暴走音效 + 横幅/toast；HUD 血条红化 +「阶段 II · 暴走」徽章；测试 23 项 | `fcd4121` |

---

## R1 · 首轮构建：从零到可玩 v1

**问题诊断（空白起点）**：需要在无外部素材（无 GLB / 贴图 / 音频）的约束下，交付一个结构完整、可直接运行的网页 3D FPS。

**下达给模型的 Prompt**：见 `docs/首轮构建Prompt.md`（初版）——核心玩法（波次生存、无人机、30 发弹匣、1.25 s 换弹）、技术约束（Three.js r160 本地化、Canvas2D 贴图、基础几何体拼装、Web Audio 合成、AABB 碰撞、Raycaster 命中、dt 上限 50 ms）、首轮范围（场景 / 武器 / 敌人 / HUD / 菜单-暂停-结算状态机 / 测试钩子）、验证方法（Playwright 无头 5 步冒烟）。

**模型产出**：`index.html`、`styles.css`、`src/main.js`（约 750 行）、`vendor/three.module.min.js`、`README.md`、LICENSE —— 40×40 靶场、14 个掩体、枪模 6 部件、无人机 AI、波次 / 计分 / 结算面板、`window.__neonRangeTest`。

**验证中发现并修复**：
- 缺陷：低帧率下敌方弹丸穿身漏判（12.5 m/s × 50 ms = 0.625 m/帧 > 0.55 m 判定半径）。修复：弹丸记录 `prev`，改为线段扫掠距离 < 0.6 m 判定。
- favicon 404 → 内联 SVG data URI。
- 灯光过暗 → `toneMappingExposure 1.35`、提高半球光/方向光/点光强度。

**验证结果**：无头冒烟通过（菜单 → 第 1 波 3 敌 → 命中击杀 → killAll → 下一波 → 受伤 → over），控制台零报错；GitHub Pages 上线。**提交 `c64e64e`**。

---

## R2 · 完整版：把「能玩的演示」升级成「完整游戏」

**问题诊断（回看 v1 的短板）**
1. 只有一种敌人、一条波次曲线，中后期无变化 → 内容量不足；
2. 只有左键连发：无开镜、无跳跃、无换弹动画、无手部 → 手感与视角单调；
3. 计分只有固定 +100，击杀无反馈层次 → 缺奖励循环；
4. 无设置、无成绩记录 → 不像完整产品。

**下达给模型的 Prompt（R2 原文）**
```text
在现有 NEON RANGE 基础上做「完整版 v2」升级，保持纯前端、零外部素材、不改测试钩子的既有接口（只增不改）：
1) 敌人：新增 gunner 炮机（HP 72、速度 1.45、9 伤、射速更快、150 分，第 2 波起每 3 架 1 架）与 heavy 重装机（HP 150、速度 0.9、三连发 0.085 rad 扇形弹幕每发 13 伤、250 分，第 3 波起每波 1 架）；scout 保持 36 血 100 分；所有敌人血量每波 +5%；敌方弹丸带自己的 dmg（敌人伤害 + min(wave,5)）。
2) 操作：右键 ADS 开镜（FOV 76→56、武器移到居中、准星收起、摆动衰减 75%，基于 dt 指数插值）；空格跳跃（vy=5.4，重力 15 m/s²）；换弹加入枪身下压倾斜动画（1.25 s）；第一人称枪模加双手手套与前臂（基础几何体 + 圆柱前臂）。
3) 计分：3.2 秒内连续击杀按 ×2/×3/×4（封顶 ×4）倍率计分，HUD 顶部加 COMBO，屏幕中部 toast 显示「连击 ×N +分数」。
4) 掉落：击杀时玩家未满血且 28% 概率掉落八面体医疗包（存活 18 s、上下浮动），走近 1.15 m 自动拾取 +25 HP 并 toast。
5) 设置：菜单加鼠标灵敏度（0.5–3.0）与主音量（0–100%）滑块，localStorage 持久化（try/catch 容错）；历史最高分写入 localStorage，结算破纪录显示「新纪录！」。
6) 测试：扩展无头测试钩子（press/setAds/reload/dropPickup，state 增加 combo/pickups/jumpY/ads/fov/reloading），Playwright 覆盖以上全部新功能且控制台零报错。
7) 文档：同步更新 README、smoke-test.md、项目证明与经历.md、首轮构建Prompt.md，重拍菜单/战斗/ADS 三张截图。
```
**模型产出**：`src/main.js` 893 → 1086 行；新增 3 敌种表与编成函数 `waveComposition`、`enemyShoot` 扇形多弹、`spawnPickup` 医疗包、连击计时、ADS FOV 插值、跳跃重力、换弹动画、双手模型、`Sfx` 新增 enemyShot/pickup/waveStart/setVolume、设置滑块与 localStorage。

**验证结果**：无头冒烟 12 项全过；线上 Pages 实测通过；**提交 `c054978`**。

---

## R3 · 画质补强：回应「画面暗、场景空、枪模简」

**问题诊断（看图说话）**
1. 天空纯黑、场地只有网格地坪，背景空；
2. 墙面只有条纹贴图，没有视觉焦点；
3. 枪模只有 6 个部件，第一人称观感单薄；
4. 开火/受伤没有镜头反馈；换弹没有进度指示；低弹量无警示。

**下达给模型的 Prompt（R3 原文）**
```text
对 NEON RANGE 做画质与反馈补强（仍不使用任何外部贴图/模型/音频，全部代码生成）：
1) 天空：用 Canvas 画垂直渐变贴图（#02030a→#10224a→#221646）贴在半径 150 的 BackSide 球体上（不受雾影响），另加 520 个随机星点（THREE.Points，上半球 r=138）。
2) 霓虹灯牌：用 Canvas 画带发光描边的文字贴图，贴在四面墙内侧上方：北墙「NEON RANGE / SECTOR 07 · LIVE FIRE ZONE」青色、南墙「WARNING / HOSTILE DRONES INBOUND」粉色与「ARENA / 40m × 40m · THREE.JS + WEBGL」紫色、东西墙各一块，用 MeshBasicMaterial(toneMapped:false) 提亮。
3) 枪械：在原有 6 部件基础上新增——环形全息瞄具（青色 Torus）、弹匣、枪托、枪口制退器、左侧导轨，位置尺寸与现有机匣/握把/枪管对齐，ADS 时全息环正好套在准星中心。
4) 反馈：开火与受伤时加相机震动 shake（开火 +0.008、受伤 +0.04，上限 0.05/0.07，每帧指数衰减，作用在相机 rotation 的 x/y 上加随机偏转）；右下弹药区加换弹进度条（reloading 时填充 0→100%）；弹量 ≤8 发时弹药数字变红（#ff6b6b）。
5) 不改既有玩法数值与测试接口；重跑 12 项测试全部通过并重拍三张截图。
```
**模型产出**：`skyTex`+`skyDome`+520 星点 Points、`makeSignTex`/`addSign` 5 块灯牌、枪械新增 5 部件（全息环/弹匣/枪托/制退器/侧导轨）、`shake` 变量与相机震动、`#reload-bar`/`#reload-fill` 进度条、`low-ammo` 样式。

**验证结果**：无头冒烟 12 项全过（其中医疗包断言改为对敌方弹丸误伤更稳健的峰值判断）；线上实测通过；重拍 3 张截图。**提交 `1fff537`**。

---

## R4 · 完成度补强：首领波、击杀冲击波、画面滤镜

**问题诊断（对照「3A FPS 品质与完成度」逐项找差距）**
1. 波次只有数量增长，没有「阶段高潮」（无 Boss 波）；
2. 击杀只有粒子爆散，没有冲击波/扩散环，命中的「打击感」还差一层；
3. 画面整体缺少后期质感（饱和/对比偏平）。

**下达给模型的 Prompt（R4 原文）**
```text
给 NEON RANGE 做完成度补强，保持零外部素材、不改任何既有敌人/波次 1–4 波的数值与测试接口：
1) 首领敌种 overlord：HP 600、速度 0.7、环 0xfacc15 金、核心 0x4c0519、眼 0xffffff、伤害 16、开火间隔 2.0–2.8s、scale 1.9、分值 800、弹丸 scale 1.8；每 5 波（5/10/15…）在波次编成里固定加入 1 架 overlord，其余按既有规则填满（第 5 波共 7 架）；overlord 一次 5 连发扇形（spread 0.11 rad），heavy 仍为 3 连发 0.085 rad（对称角 (k-(count-1)/2)*spread）；波次横幅在 5 的倍数波追加「· 首领来袭」。
2) 击杀冲击波：击杀瞬间在敌人位置生成朝向相机的 RingGeometry(0.5,0.62) 环（敌种环色、AdditiveBlending），0.45 s 内 scale 1→5.6、opacity 0.9→0；resetGame 时清理并把材质 dispose。
3) 画面滤镜：给 #app canvas 加 CSS filter: saturate(1.12) contrast(1.04)。
4) 测试：新增第 5 波断言——wave=5 时敌人数 7、含 1 架 overlord、maxHp=720（600×1.2）；全量 13 项通过、控制台零报错；截一张首领波截图 docs/screenshot-boss.png。
```
**模型产出**：`ENEMY_TYPES.overlord`、`waveComposition` 每 5 波插入首领、`enemyShoot` 通用对称扇形（5 连发/3 连发）、`spawnShock` 冲击波环与每帧动画、CSS canvas filter。

**验证结果**：13 项无头测试全过（新增「第 5 波首领：1 overlord HP 720 + 2 gunner + 4 scout」）；首领波截图 `docs/screenshot-boss.png`；在线 Pages 实测第 5 波 7 架含 1 overlord（HP 720/720）、清场后零报错；README / smoke-test / 项目证明 同步更新为 v3.1。**提交 `783403a`**。

---

## R5 · 双武器系统：从「一把枪」到「武器库」

**问题诊断（对照 3A FPS 完成度）**
1. 全场只有一把全自动步枪：中后期射击节奏单一，没有近/远距离的战术取舍；
2. 项目描述要求「通过代码生成场景、**武器**、手部、特效和音频」——只有一件武器，完成度单薄；
3. 缺少武器切换、独立弹药、差异化后坐与音效这些 FPS 的基础系统。

**下达给模型的 Prompt（R5 原文）**
```text
在 NEON RANGE 现有基础上新增副武器，保持零外部素材、不破坏既有断言与全部原数值：
1) 武器定义 WEAPON_DEFS：rifle 脉冲步枪（弹匣 30、射击间隔 0.11s、换弹 1.25s、1 弹丸、26 伤、低弹阈值 8、后坐系数 1）；shotgun 泵动霰弹枪（弹匣 6、射击间隔 0.78s、换弹 1.55s、8 弹丸、每丸 13 伤、NDC 散布 ±0.06、低弹阈值 2、后坐系数 2.1）。
2) 切枪：按 1 / 2 / Q 切换；各武器独立弹药（切走保留、resetGame 重置为 30/6）；切枪取消换弹并清射击冷却；HUD 右下角新增武器名（霰弹枪橙色），提示改为「R 换弹 · 1/2 切枪」；切枪 toast「切换武器 · 名称」。
3) 枪模：新建 shotgunGroup（粗枪管 / 管状弹仓 / 泵动护木 / 机匣 / 左右橙色能量条 / 握把 / 枪托 / 发光准星 / 枪口箍 / 手套×2，全部基础几何体），与步枪组 rifleGroup 互斥显示，共用双手前臂。
4) 射击：tryShoot 改为按弹丸循环的 NDC 射线——步枪仍打屏幕中心；霰弹枪一次 8 条随机散布射线、每丸独立结算伤害（可一枪多杀/连杀），音效用新 Sfx.blast()，枪口焰 1.4 倍、闪光 12、后坐与震动 ×2.1；结算命中率封顶 100%。
5) 测试：新增第 13 项「双武器：切枪 / 独立弹药 / 8 弹丸命中扣血 / 霰弹换弹回满 / 切回步枪保留 30」；全量 14 项通过、控制台零报错；截 docs/screenshot-shotgun.png。
```

**模型产出**：`WEAPON_DEFS` / `curWeapon` / `ammoBy`；`rifleGroup` / `shotgunGroup` 与 `sgPart` 枪模；`Sfx.blast()` / `Sfx.swap()`；`switchWeapon()` / `applyWeaponVisual()`；`tryShoot` 弹丸循环；HUD `#weapon-name`；`tests/smoke_test.py`（14 项，入库）。

**验证结果**：`tests/smoke_test.py` **14/14 PASS**、控制台零报错；真实键鼠（降级模式）按 `2` → 霰弹枪 6 发、按住左键开火 → 5 发、`Q` 切回步枪 30 发；截图 `docs/screenshot-shotgun.png`。**提交 `a10caac`**。

---

## R6 · 战斗 HUD 补全：首领血条、受击方向、波间倒计时

**问题诊断（对照 3A FPS 的界面完成度）**
1. 第 5 波首领只有 1.9 倍体型区分，没有血条——玩家无法判断还要打多久，Boss 战压迫感不足；
2. 只有受伤红晕，不知道子弹从哪个方向来——缺少 FPS 标配的受击方向指示；
3. 清完一波后只能干等 2.6 秒，没有「下一波还有多久」的节奏提示。

**下达给模型的 Prompt（R6 原文）**
```text
给 NEON RANGE 补全战斗 HUD，保持零外部素材、不破坏 15 项既有断言与全部原数值：
1) 首领血条 #boss-bar（位于顶栏下方居中，宽 min(560px, 58vw)）：标题「⚠ 首领机 · OVERLORD」（金色发光）；#boss-track 轨道内 #boss-fill 橙红→金黄渐变；下方数值 #boss-hp-text「当前 / 最大」。updateHud 每帧查找存活的 overlord：存在则显示、宽度 = hp/maxHp、数值向上取整；不存在或死亡/清场则加 hidden 隐藏。
2) 受击方向指示 #dmg-dir：屏幕正中 240×240 圆环只保留上边一段红色弧（border-top-color 红 + drop-shadow 发光）。hurt(n, src) 第二参数带来源坐标时：dx/dz = 来源−玩家；fwd = dx·(−sin yaw) + dz·(−cos yaw)，right = dx·cos yaw − dz·sin yaw；deg = atan2(right, fwd)·180/π；设置 #dmg-dir transform: rotate(deg)、加 show 类，dmgDirT=0.9s，每帧递减到 0 移除 show。敌方弹丸命中调用改为 hurt(p.dmg, p.mesh.position)；resetGame 清零并隐藏。
3) 波间倒计时 #wave-next（底部居中）：state==='playing' 且 waveState==='intermission' 且 nextWaveAt>time 时显示「下一波 x.xs」（保留 1 位小数），开波后隐藏。
4) 测试钩子新增 hurtFrom(n, sx, sz) 与 damageEnemy(i, n)。测试脚本新增第 14 项：重开后休整期倒计时可见、第 1 波开战后隐藏；第 5 波血条 720/720→扣 360 后 360/720 且宽度≈50%→清场隐藏；setView(0,0) 后 hurtFrom(5,10,14) 指示器 rotate(90deg)、HP−5、约 0.9s(游戏时) 后隐藏；全量 15 项通过、控制台零报错；截 docs/screenshot-boss-hud.png。
```

**模型产出**：`#boss-bar/#boss-fill/#boss-hp-text`、`#dmg-dir`、`#wave-next` DOM 与 CSS；`hurt(n, src)` 方向角计算与 `dmgDirT` 计时；`updateHud` 首领血条与倒计时逻辑；测试钩子 `hurtFrom` / `damageEnemy`；`tests/smoke_test.py` 扩至 15 项。

**验证结果**：`tests/smoke_test.py` **15/15 PASS**（倒计时 1.1s→hidden；血条 720→360 50%→hidden；指示 rotate(90deg) show→hidden）、控制台零报错；截图 `docs/screenshot-boss-hud.png`。**提交 `4146025`**。

---

## R7 · 战术手雷：抛物线投掷、引信范围伤害、爆炸冲击波与冷却 HUD

**问题诊断（对照 3A FPS 的战术深度）**
1. 面对成群敌机（第 5 波 7 架、后续最多 9 架）只有枪械点杀，没有清群手段，玩法维度单一；
2. 缺少可投掷的次级武器，也没有爆炸物特有的抛物线、弹跳、引信节奏与范围伤害反馈。

**下达给模型的 Prompt（R7 原文）**
```text
给 NEON RANGE 增加战术手雷（G 键），纯代码几何体+Web Audio 合成，不引入外部素材：
1) 手雷实体：SphereGeometry(0.115) 深色核心（emissive 橙 0xff7a1a）+ TorusGeometry(0.15,0.028) 橙色环；组内加入场景。常数 GRENADE={radius:5, core:1.8, maxDmg:180, minDmg:50, fuse:1.6, cooldown:5, gravity:14}。
2) 投掷 throwGrenade()：仅 state==='playing'；冷却中 toast「手雷冷却中 x.xs」+空仓音并返回 false；否则取 camera 朝向 dir，起点 = (player.x, 1.55+jumpY, player.z)+dir*0.55，初速 = dir*13.5 且 vel.y+=4.2，引信 1.6s；grenadeCd=5；sfx.throwG()；toast「投出战术手雷」；返回 true。
3) 每帧更新：vel.y -= 14*dt，位置 += vel*dt；y<=0.12 落地反弹（vy<-1.2 时 vy*=-0.42、vx/vz*=0.62 并 sfx.step()，否则静止）；场地 ±19.2 边界反弹；x/z 按速度滚动；核心 emissiveIntensity 随剩余引信加快频闪；落入 any obstacle 的 AABB 内或引信<=0 立即起爆。
4) 爆炸 explodeGrenade()：移除并 dispose 材质；30+14 个橙/橘色粒子、spawnShock、半透明加色 SphereGeometry(1) 冲击波球 0.38s 从 0.3 放大到 5.0 并透明淡出、sfx.boom()（低频噪声+双音）；对 5m 内每个存活敌人按 dist(core=1.8 内满伤 180 → radius=5 边缘 50 线性衰减) 扣血、flash=0.12，hp<=0 调 killEnemy()（连击/分数照常）；按与玩家距离（14m 内线性）叠加 shake。
5) 冷却每帧递减至 0；resetGame 清理 grenades/blastWaves 并置 grenadeCd=0；HUD 右上 #grenade-box「G 手雷 / #grenade-state 就绪|冷却 x.xs / #grenade-fill 进度条」，菜单操作表加 G；keydown 加 KeyG 触发挥手雷；音频新增 throwG()/boom()；测试接口加 state().grenadeCd/grenades、throwGrenade()、grenadeAt(x,z,fuse)。
6) 测试脚本新增第 15 项：重开后 HUD「就绪」→ throwGrenade() 返回 true、场上 1 枚、冷却≥4s、HUD 显示冷却且二次投掷被拒 → 在首架敌机坐标 grenadeAt(x,z,0.2) → 引信爆炸击杀≥1 架且敌机<3；全量 16 项 PASS、零报错；截 docs/screenshot-grenade.png。
```

**模型产出**：`Sfx.throwG()/boom()`；`GRENADE` 常数、`grenades`/`blastWaves` 数组、`spawnGrenade()/spawnBlastWave()/explodeGrenade()/throwGrenade()`；update 中手雷物理与冲击波球更新；`grenadeCd` 冷却与 HUD（`#grenade-box/#grenade-state/#grenade-fill`）；菜单操作表；测试钩子 `throwGrenade()/grenadeAt()`；`tests/smoke_test.py` 扩至 16 项。

**验证结果**：`tests/smoke_test.py` **16/16 PASS**（HUD 就绪→冷却 4.95s→二次投掷被拒→0.2s 引信贴脸爆炸击杀 1 架、敌机 3→2）、控制台零报错；截图 `docs/screenshot-grenade.png`（爆炸冲击波球 + 右下手雷冷却 3.2s）。**提交 `6312fd4`**。

---

## R8 · 第 4 种敌人「自爆机」：贴脸自爆、红环预警与击毁殉爆连锁

**问题诊断（对照 3A FPS 的敌人编成与威胁层次）**
1. 现有 scout / gunner / heavy 都靠弹丸远程对射，玩家站在中距离点射即可，缺少「必须优先处理、会逼你走位」的近身威胁；
2. 缺少会连锁反应的目标——击毁一架能带走邻近敌机的战术爽感。

**下达给模型的 Prompt（R8 原文）**
```text
给 NEON RANGE 增加第 4 种常规敌人自爆机 bomber（不改动既有敌人数值与波次断言）：
1) ENEMY_TYPES.bomber = { hp:48, speed:3.2, ring:0xef4444 红环, core:0x450a0a, eye:0xfef08a, dmg:20, fireMin/Max:99, scale:0.95, score:200 }。spawnEnemy(typeKey, waveNo, px, pz) 支持可选坐标，未传仍随机环形出生。
2) 波次编成 waveComposition：在 heavy 之后、gunner 之前插入规则 `n>=4 && i%4===1 → bomber`（第 1 波 3 scout、第 3 波编成保持不变；第 4 波 = 1 heavy+2 bomber+1 gunner+2 scout；第 5 波 7 架仍含 1 overlord）。
3) 行为：bomber 不发射弹丸，始终以全速朝玩家逼近（仅轻微蛇形 strafe 0.35）；水平距离 <=2.4m 调用 bomberDetonate(e) 自爆并从 enemies 移除、不计击杀分；接近过程中红环 scale 与核心 emissiveIntensity 随距离越近频闪越快作为预警（continue 跳过射击计时）。
4) bomberBurst(e,pos)：红色冲击波球 spawnBlastWave(pos, 0xff5a3a) + 红色冲击环 spawnShock + 20/12 粒子 + sfx.boom()；对 3.5m 内其他存活敌机造成 80→30 线性衰减伤害（hp<=0 调 killEnemy 可连锁）；对 4.2m 内玩家造成 8→20 线性衰减伤害（调用 hurt(dmg,pos) 带受击方向）；按距离叠加 shake。
5) killEnemy 增加 `if (e.dead) return` 防重入；击毁 bomber 时在移除后调用 bomberBurst(e, deadPos) 触发殉爆；damage 循环用 enemies.slice() 防止递归修改数组出错。
6) 测试钩子 spawnEnemyAt(type,x,z)；测试脚本新增第 16 项（近身 2.4m 自爆伤玩家并消失；两架相距 1.5m 击毁一架殉爆连锁带走另一架，kills+2 且无重复计数）与第 17 项（第 4 波 6 架 = heavy/bomber×2/gunner/scout×2）；全量 18 项 PASS、零报错；截 docs/screenshot-bomber.png。
```

**模型产出**：`ENEMY_TYPES.bomber`；`waveComposition` bomber 规则；`spawnEnemy` 可选坐标；`killEnemy` 防重入 + 殉爆触发；`bomberBurst()` / `bomberDetonate()`；bomber 逼近/频闪预警 update 分支；`spawnBlastWave(pos,color)` 颜色参数；测试钩子 `spawnEnemyAt()`；`tests/smoke_test.py` 扩至 18 项。

**验证结果**：`tests/smoke_test.py` **18/18 PASS**（近身自爆 hp 100→86、敌机归零；殉爆连锁 kills 3→5、enemies=0；第 4 波编成正确）、控制台零报错；截图 `docs/screenshot-bomber.png`（红环自爆机贴脸来袭 + 受击方向红弧）。**提交 `5f684f0`**。

---

## R9 · 战术雷达：随视角旋转的 Canvas2D 小地图

**问题诊断（对照 3A FPS 的态势感知）**
1. 敌人从 360° 圆环刷新且会绕后，玩家只能靠受击方向弧事后反应，缺少主动掌握敌方位的手段；
2. 自爆机高速贴脸、首领高威胁，缺少一眼区分威胁优先级与距离的界面。

**下达给模型的 Prompt（R9 原文）**
```text
给 NEON RANGE 增加左上角战术雷达（纯 Canvas2D 绘制，不引入图片）：
1) index.html 在 #hud 内加 #radar-wrap：标题行「RADAR + #radar-count」与 <canvas id="radar" width="200" height="200">；styles.css 定位 left:24px top:20px 半透明面板（156px 宽、canvas 显示 140px）。
2) main.js：RADAR_SIZE=200、R=86、RANGE=19m 量程。radarPoint(wx,wz) 把世界坐标转成玩家本地 f/r（f=朝前、r=朝右，使用 yaw 的 sin/cos），屏幕坐标 cx+r/RANGE*R、cy−f/RANGE*R；超出 R-5 则贴边并返回 edge=true。
3) drawRadar()：clearRect → 深色圆底 → 0.5R/1R 距离环与十字线 → 掩体 AABB（obstacles 四角转雷达坐标画半透明多边形）→ 医疗包绿点 → 敌方弹丸橙点 → 敌机光点（scout #22d3ee / gunner #f59e0b / heavy #a855f7 / bomber #ef4444 闪烁脉动 / overlord #facc15 半径 5.4 脉动+外圈描边；edge 时 alpha 0.45）→ 中心玩家青色朝上三角 → 更新 #radar-count 与 radarEnemyCount。updateHud() 每帧调用 drawRadar()。
4) state() 增加 radarEnemies；测试脚本在第 18 项：重开进第 1 波，断言 #radar 为 200×200、getImageData alpha>0 像素 >5000、#radar-count 为 "3"、state().radarEnemies 为 3；killAll() 后 radarEnemies 归零；总测试 19 项全 PASS、零报错；截 docs/screenshot-radar.png（第 5 波雷达显示 7 个光点）。
```

**模型产出**：`#radar-wrap/#radar-title/#radar-count/#radar` DOM 与 CSS；`radarCanvas/radarCtx`、`RADAR_SIZE/R/C/RANGE`、`RADAR_COLORS`、`radarPoint()`、`drawRadar()`；`updateHud()` 首行调用；`state().radarEnemies`；`tests/smoke_test.py` 扩至 19 项。

**验证结果**：`tests/smoke_test.py` **19/19 PASS**（雷达 canvas 200×200、有效像素 24676、计数 3→0 与场上敌机同步）、控制台零报错；截图 `docs/screenshot-radar.png`（第 5 波：金色首领脉动点 + 红/橙/青敌机点 + 掩体轮廓 + 玩家三角）。**提交 `dbf0b43`**。

---

## R10 · 第三把武器「ARC 电磁炮」：连锁电弧与 40° 专属开镜

**问题诊断（对照 3A FPS 的武器树）**
1. 只有全自动步枪和近距霰弹枪，中远距离缺少「高伤害、慢节奏」的重武器，面对重装机 / 首领时点射时间长；
2. 两把武器共享同一套 56° 开镜，缺少差异化瞄准倍率与视觉个性。

**下达给模型的 Prompt（R10 原文）**
```text
给 NEON RANGE 增加第三把武器 ARC 电磁炮（rail），纯基础几何体与 Web Audio 合成：
1) WEAPON_DEFS.rail = { name:'电磁炮', mag:5, fire:1.10, reload:2.10, pellets:1, spread:0, dmg:140, lowAmmo:1, kick:3, adsFov:40 }；WEAPON_ORDER=['rifle','shotgun','rail']；ammoBy 加 rail:5；state() 加 railAmmo；resetGame 重置；KeyQ 改为按 WEAPON_ORDER 循环；Digit3 → rail；ammo-hint 改「R 换弹 · 1/2/3 切枪」；菜单操作表改「1 2 3 切枪（步枪 / 霰弹枪 / 电磁炮）」。
2) 枪模 railGroup（蓝色能量灯）：双平行长导轨（左右圆柱 0.78）、中央能量槽 #93c5fd、三电容环 + 枪口能量环（TorusGeometry）、瞄准镜筒 + 物镜片、握把/枪托/电容弹匣、左右蓝灯条、双手手套；applyWeaponVisual 同步 railGroup.visible。
3) 音效 Sfx.rail()（1900→140Hz 锯齿 + 3200→280 正弦 + 带通噪声）与 Sfx.arc()（高通噪声 + 短促方波）。
4) railShot(targets)：从屏幕中心 raycast 主目标，命中结算 140 伤（hits+1、命中标记、蓝色粒子），未命中打环境火花；muzzlePos→命中点绘制加色光柱（CylinderGeometry 朝向射线、0.18s 淡出）；若命中敌人，以其位置为源，在 enemies 中筛选 4.5m 内最近至多 2 个其他存活敌机，各造成 55 伤害、从源画随机抖动的 6 段折线电弧（Line，0.16s 淡出）、播放 arc 音效、可连锁击杀并正常计分。tryShoot 中 rail 分支提前 return（在霰弹弹丸循环之前）。
5) ADS 目标 FOV 改为按武器 76-(76-(adsFov||56))*adsLerp，步枪/霰弹仍 56°，电磁炮 40°。
6) 测试钩子 aimShoot(x,y,z)：同帧设置 yaw/pitch/相机矩阵并直接调用 tryShoot（避免等待帧时目标移动）；测试脚本新增第 19 项：切电磁炮核对名称/5 发→场中 (0,8)/(2.2,8) 两架 scout→aimShoot 第一架→主目标 140 击杀 + 电弧 55 带走第二架（kills+2、敌机 0、弹药 4）→ADS FOV≈40°；全量 20 项 PASS、零报错；截 docs/screenshot-railgun.png。
```

**模型产出**：`WEAPON_DEFS.rail` / `WEAPON_ORDER` / `ammoBy.rail`；`railGroup` 17 部件蓝色枪模；`Sfx.rail()/arc()`；`addRailBeam()/addArcLine()/railShot()`；`tryShoot` rail 分支与 ADS 分武器 FOV；测试钩子 `aimShoot()`；`tests/smoke_test.py` 扩至 20 项。

**验证结果**：`tests/smoke_test.py` **20/20 PASS**（rail/5 发、单发连锁双杀 kills 3→5、弹药 5→4、ADS FOV 41@ads0.98）、控制台零报错；截图 `docs/screenshot-railgun.png`（手持电磁炮、三连杀冲击环、连击 ×6、HUD 电磁炮 4/∞）。**提交 `882ec4a`**。

---

## R11 · 难度系统与战斗评级：完整游戏循环补全

**问题诊断（对照完整商业 FPS 的流程闭环）**
1. 只有单一难度，熟手与新手体验一致，重玩价值低；
2. 结算面板只有冷冰冰的四个数字，没有对整局表现的等级评价和成就感。

**下达给模型的 Prompt（R11 原文）**
```text
给 NEON RANGE 补全「难度选择 + 结算评级」：
1) 难度表 DIFFICULTIES：normal 标准 {hp:1,dmg:1,speed:1,score:1}、veteran 老兵 {1.25,1.2,1.08,1.25}、nightmare 噩梦 {1.5,1.4,1.15,1.6}，各带中文 desc；let difficulty 读取 localStorage['neon_diff'] 校验后恢复；selectDifficulty(key) 更新当前难度 + applyDifficultyUI() 切换 .diff-btn.active + 写 #diff-desc 描述 + 存 localStorage。
2) 菜单 .settings 内加一行三按钮 .diff-btn[data-diff] 与 #diff-desc；CSS 让 .diff-row 跨两列，active 态蓝/橙/红渐变高亮。
3) 数值接入：spawnEnemy 中 hp = round(def.hp*(1+0.05*(wave-1))*diff.hp)、speed 乘 diff.speed、dmg = round(def.dmg*diff.dmg)；killEnemy 中 gained = round(scoreBase*mult*diff.score)。标准档必须完全保持原有数值（既有断言不变）。
4) 评级函数 computeRank(score)：≥6500 → S「战术大师」；≥3500 → A「精英特工」；≥1500 → B「可靠战力」；否则 C「新兵上阵」。结算面板顶部加 #rank-line「战斗评级 + #final-rank + #rank-title」，gameOver() 写入字母、data-rank 属性和称号；CSS 按 data-rank 给灰/青/粉/金配色发光。
5) state() 增加 difficulty；测试接口加 setDifficulty(key)、rankFor(sc)。测试脚本新增第 20 项（点选老兵→UI active/desc/localStorage 持久化；第 1 波 3 架 scout HP 45 且连击 3 杀得分 750；噩梦 HP 54；切回标准恢复）与第 21 项（rankFor 7000/4000/2000/0 → S/A/B/C；0 分结算显示 C 新兵上阵）；全量 22 项 PASS、零报错；截 docs/screenshot-rank.png（第 5 波 7 杀 3800 分 → A 精英特工）。
```

**模型产出**：`DIFFICULTIES` 表、`difficulty` 状态、`applyDifficultyUI()` / `selectDifficulty()` 与菜单 `.diff-btn` / `#diff-desc`；`spawnEnemy` / `killEnemy` 难度倍率；`computeRank()`、`#rank-line` / `#final-rank` / `#rank-title` 与四档配色 CSS；测试钩子 `setDifficulty()` / `rankFor()`；`tests/smoke_test.py` 扩至 22 项。

**验证结果**：`tests/smoke_test.py` **22/22 PASS**（老兵 HP 45、3 杀 750 分、持久化；噩梦 HP 54；标准恢复；评级 S/A/B/C 与结算 C 徽章）、控制台零报错；截图 `docs/screenshot-rank.png`（3800 分 / 7 击杀 / 第 5 波 →「A 精英特工」）。**提交 `fdae1c0`**。

---

## R12 · 首领二阶段「暴走」：Boss 战高潮与弹幕层次

**问题诊断（对照 3A FPS 的 Boss 战设计）**
1. 首领 overlord 从第 5 波登场到被击杀全程只有单一的五连发扇形弹幕，血条过半后没有任何阶段变化，战斗曲线平坦、缺少「过半血紧张感」；
2. Boss 血条与模型在血量降低后没有视觉与听觉的阶段性反馈，玩家难以感知「Boss 被激怒」。

**下达给模型的 Prompt（R12 原文）**
```text
给 NEON RANGE 的首领 overlord 增加二阶段「暴走」（只在 overlord 生效，不改变 4 种常规敌人数值）：
1) 触发：在每帧敌人更新中检测 overlord 且 !e.enraged 且 hp > 0 且 hp <= maxHp*0.5 时调用 enrageOverlord(e)（每架仅触发一次，阈值恰好 50% 触发、>50% 不触发）。
2) enrageOverlord(e)：enraged=true；speed *= 1.35；fireMin=1.15、fireMax=1.55、shootTimer=0.35；dmg = round(dmg*1.15)；volleySeq=0、radialShots=0；ring.material 颜色改 0xff4d2d 并放大 1.18×；coreMat.emissive 改 0xff2d1a、强度 2.4；obj.scale = 原 1.9×1.08；在当前位置 spawnShock/spawnBlastWave(0xff4d2d) + explode 粒子 24；新增 Sfx.enrage()（锯齿波 180→520→90Hz + 带通噪声，约 0.6s）；shake +0.07；showBanner('⚠ 首领暴走 · 弹幕强化')、showToast('首领进入阶段 II · 暴走')。
3) 暴走期外观：update 中 overlord 暴走时 ring.scale 在 1.18~1.30 间脉动、coreMat.emissiveIntensity 在 1.9~3.1 间闪烁（覆盖普通 flash 逻辑但保留受击闪白效果不报错）。
4) enemyShoot：暴走时五连发改七连发、spread 0.09、弹速 13.5 m/s、弹丸尺寸 ×1.08；每次开火 volleySeq++，若 volleySeq % 3 === 0 则改为 10 发 360° 环形弹幕（方向 (sin a, -0.065, cos a)，a = k/10*TAU + phase*0.37，radialShots++）；非暴走逻辑与数值完全不变。
5) HUD：index.html 的 #boss-name 内加 <span id="boss-phase" class="hidden">阶段 II · 暴走</span>；updateHud 中存活首领 enraged 时给 #boss-bar 加 .enraged 类并显示 #boss-phase，否则移除/隐藏；styles.css 增加暴走红化血条/名称/边框与徽章呼吸动画。清场时同时移除 .enraged 与隐藏徽章。
6) 测试接口 enemyInfo() 增加 enraged、speed、fireMin、dmg、volleySeq、radialShots 字段；smoke_test.py 新增第 22 项：清场后 teleport(0,14) 并在 (0,-10) 生成 lone overlord（HP 600，speed 0.78，dmg 16，fireMin 2.0，enraged=false，HUD 600/600 非暴走）→ damageEnemy(0,299) 至 301 不触发 → damageEnemy(0,1) 至 300 触发：enraged=true、speed 1.05、fireMin 1.15、dmg 18，HUD .enraged + 徽章显示 + toast/banner 含「暴走」，等待 volleySeq≥3 且 radialShots≥1（第 3 轮 10 向环形弹幕）且 state 仍为 playing；原控制台零报错项改为第 23 项；全量 23 项本地 PASS；并截 docs/screenshot-overdrive.png（阶段 II 徽章 + 红色血条 + 环形弹幕）。
7) 同步 README、docs/smoke-test.md、docs/试标准备.md、docs/报名要求对照与核验指引.md、docs/项目证明与经历.md 到 v3.9 / 23 项 / 12 轮；不触碰既有 R1–R11 数值与断言。
```

**模型产出**：`Sfx.enrage()`；`enrageOverlord(e)`；`enemyShoot()` 暴走分支（七连发 + 每第 3 轮 10 向环形弹幕 + `radialShots` 计数）；`update()` 半血检测与脉动动画；`#boss-phase` / `#boss-bar.enraged` HUD 与 CSS；`enemyInfo()` 新字段；`tests/smoke_test.py` 扩至 23 项；`docs/screenshot-overdrive.png`。

**验证结果**：`tests/smoke_test.py` **23/23 PASS**（初始 enraged=false / speed 0.78 / fireMin 2.0 / dmg 16；HP 301 未触发、HP 300 触发；speed→1.05、fireMin→1.15、dmg→18；HUD enraged + 阶段 II · 暴走；volley=3、radial=1 环形弹幕；控制台零报错）；截图 `docs/screenshot-overdrive.png`（首领血条 280/600 红色暴走态 + 阶段 II 徽章 + 场上 19 枚弹丸）。**提交 `fcd4121`**。

---

## 轨迹可核验方式

```bash
git clone https://github.com/1ouxilisi/web-fps-demo.git && cd web-fps-demo
git log --oneline          # c64e64e → c054978 → 1fff537 → 783403a → a10caac → 4146025 → 6312fd4 → 5f684f0 → dbf0b43 → 882ec4a → fdae1c0 → fcd4121
git show --stat c054978     # R2 改了什么
git show --stat 1fff537     # R3 改了什么
git show --stat 783403a     # R4 改了什么
git show --stat a10caac     # R5 改了什么
git show --stat 4146025     # R6 改了什么
git show --stat 6312fd4     # R7 改了什么
git show --stat 5f684f0     # R8 改了什么
git show --stat dbf0b43     # R9 改了什么
git show --stat 882ec4a     # R10 改了什么
git show --stat fdae1c0     # R11 改了什么
git show --stat fcd4121     # R12 改了什么
```
每轮后的 `docs/smoke-test.md`、`docs/screenshot-*.png` 也在对应提交里，可与当轮 Prompt 逐条对照。