# NEON RANGE · 多轮 Prompt 迭代记录（产物轨迹）

> 对应仓库：https://github.com/1ouxilisi/web-fps-demo
> 在线试玩：https://1ouxilisi.github.io/web-fps-demo/
> 说明：本文件按「轮次」记录从零到完整版的四轮 Prompt 驱动迭代——每轮包含**问题诊断 → 下达给模型的 Prompt → 模型产出 → 验证结果 → 对应 git 提交**。四轮全部可对照公开仓库的提交历史（`git log --oneline`）与 `docs/smoke-test.md` 复现。

| 轮次 | 目标 | 结果 | git 提交 |
| --- | --- | --- | --- |
| R1 | 首轮从零构建（见 `docs/首轮构建Prompt.md` 初版） | v1 基础版：波次 / 无人机 / 射击 / 结算 | `c64e64e` |
| R2 | 诊断「内容少、手感单薄」→ 升级完整玩法 | v2 完整版：三敌种 / ADS / 跳跃 / 换弹与双手 / 连击 / 医疗包 / 设置 / 最高分 | `c054978` |
| R3 | 诊断「画面暗、场景空、枪模简」→ 画质补强 | v3：星空穹顶 / 霓虹灯牌 / 枪械 5 新件 / 镜头震动 / 换弹进度条 | `1fff537` |
| R4 | 诊断「缺首领、缺击杀特效、缺后期」→ 完成度补强 | v3.1：第 5/10/15… 波首领 overlord（5 连发）/ 击杀冲击波环 / 画面滤镜 | `783403a` |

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

## 轨迹可核验方式

```bash
git clone https://github.com/1ouxilisi/web-fps-demo.git && cd web-fps-demo
git log --oneline          # c64e64e → c054978 → 1fff537 → 783403a
git show --stat c054978     # R2 改了什么
git show --stat 1fff537     # R3 改了什么
git show --stat 783403a     # R4 改了什么
```
每轮后的 `docs/smoke-test.md`、`docs/screenshot-*.png` 也在对应提交里，可与当轮 Prompt 逐条对照。