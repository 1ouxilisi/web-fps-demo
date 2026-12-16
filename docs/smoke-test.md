# 自动化冒烟测试记录

- 日期：2026-12-16
- 版本：完整版 v3.9（四敌种：scout / gunner / heavy / bomber + 首领波 overlord（半血触发阶段 II「暴走」：红环加速/七连发/每第 3 轮 10 向环形弹幕）/ 三武器：脉冲步枪 + 泵动霰弹枪 + ARC 电磁炮 / 战术手雷 G / 战术雷达小地图 / 难度三档 / S-A-B-C 战斗评级 / 首领血条 / 受击方向指示 / 波间倒计时 / ADS / 跳跃 / 换弹与双手动画 / 连击计分 / 医疗包 / 设置 / 最高分 / 星空穹顶与霓虹灯牌 / 冲击波环 / 画面滤镜）
- 复现脚本：仓库 `tests/smoke_test.py`（`python3 tests/smoke_test.py [BASE_URL]`）
- 环境：Linux VM · Python Playwright · Chromium headless（SwiftShader 软件渲染，约 20–36 FPS）
- 窗口：1280 × 800；服务：`python3 -m http.server 8123`（仓库根目录）
- 结果：**23 项全部通过，控制台零报错**（2026-12-16 晚 R12 复跑 23/23 PASS，本地与线上 GitHub Pages 均通过）

## 测试步骤与结果

| # | 步骤 | 预期 | 实测 |
| --- | --- | --- | --- |
| 1 | 打开 index.html | 新增 DOM（灵敏度/音量滑块、最高分、toast、COMBO）存在 | ✅ 全部存在 |
| 2 | 拖动灵敏度→2.0、音量→30 | 写入 localStorage 并更新显示 | ✅ `neon_sens=2`、`neon_vol=0.3`、显示 2.0；随后恢复（测试时音量置 0 静音） |
| 3 | 第 1 波刷新 | 3 架 scout，HP 36 | ✅ `enemies=3`，全部 `type=scout, maxHp=36` |
| 4 | 右键开镜 `setAds(true)` → 松开 | ads→1，FOV 76→56，准星加 `ads` 类；松开恢复 76 | ✅ `ads=1, fov=56`，`#crosshair.ads`=true；关闭后 `ads=0, fov=76` |
| 5 | 按 Space 跳跃 | 离地后回落落地 | ✅ 峰值 `jumpY=0.84`，随后回到 0 |
| 6 | 开一枪 + 换弹 | ammo 30→29；reloading=true → 约 1.25s（游戏时间）后回满 30 | ✅ 通过 |
| 7 | hurt(30) → dropPickup | HP 70；靠近自动拾取 +25 HP 且掉落物清空 | ✅ HP 70 → 95，pickups=0 |
| 8 | 一波 3 杀 `killAll()` | 连击计分 100+200+300 = 600，kills=3 | ✅ `score=600, kills=3, combo=3` |
| 9 | `startWaveNow(3)` | 1 heavy + 1 gunner + 3 scout；HP 165 / 79 / 40 | ✅ 类型与血量完全一致 |
| 10 | 等待敌人开火 | 出现敌方弹丸或玩家掉血 | ✅ `projectiles=2, hp=87`（被命中 13 伤，与 heavy/scout 的 dmg 一致） |
| 11 | 进入第 5 波 | 1 overlord（HP 600×1.2=720）+ 2 gunner + 4 scout，共 7 架 | ✅ `['gunner','gunner','overlord','scout','scout','scout','scout']`，overlord maxHp=720 |
| 12 | hurt(9999) 结算 | state=over、结算面板显示、最高分写 localStorage 并更新菜单显示 | ✅ `over-sub='你在第 3 波倒下了。 新纪录！'`、`neon_best=600`、`#best-score=600` |
| 13 | 双武器（R5）：`switchWeapon('shotgun')` → 瞄准一架 scout 开火 → 换弹 → 切回步枪 | 切枪后 ammo=6、HUD 武器名「霰弹枪」；开火 shots+1、ammo=5、8 弹丸命中扣血/击杀；霰弹换弹 1.55 s(游戏时) 回满 6；切回步枪 ammo 仍 30 | ✅ `e0 hp 36→0`（散射命中击杀）、`shotgunAmmo 6→5→6`、`back=rifle/30` |
| 14 | R6 战斗 HUD：重开后休整期看倒计时 → 第 1 波开战后隐藏；`startWaveNow(5)` 看首领血条 → `damageEnemy(overlord,360)` → `killAll()`；`setView(0,0)` 后 `hurtFrom(5, 10, 14)` 模拟正右方来袭 | 倒计时显示「下一波 x.xs」并在开波后隐藏；血条 `720/720`（100%）→ `360/720`（50%）→ 清场隐藏；受击方向指示 `rotate(90deg)` 显示、HP −5、约 0.9s(游戏时) 后淡出 | ✅ 倒计时 1.1s→hidden；血条 720→360(50%)→hidden；指示 rotate(90deg) show→hidden |
| 15 | R7 战术手雷：重开后核对 HUD「就绪」→ 真实 `throwGrenade()` 投掷 → 核对手雷数量/冷却/HUD 冷却文字 → 冷却中二次投掷 → `grenadeAt(第一架敌机 x,z, 0.2s)` 短引信贴脸爆炸 | 初始 `grenadeCd=0`、HUD 显示「就绪」；投掷返回 true、场上 1 枚、冷却 ≥4s、HUD 显示「冷却 x.xs」且 toast 提示冷却；二次投掷被拒（仍 1 枚）；0.2s 引信爆炸后击杀 ≥1 架敌机 | ✅ total cd=4.95→4.9s，二次投掷 false，击杀 0→1、敌机 3→2 |
| 16 | R8 自爆机：清场后在玩家正前方 3 m 生成 bomber → 等待近身自爆；再在 (9,14)/(10.5,14) 生成两架相距 1.5 m 的 bomber，`damageEnemy(0, 999)` 击毁第一架 | 第一架贴至 2.4 m 自爆：玩家掉血、自爆机从场上消失；击毁第一架后殉爆波及第二架（HP 48 被 59 伤带走），击杀 +2、场上清空、无重复计杀 | ✅ hp 100→86、敌机归零；连锁 kills 3→5、enemies=0 |
| 17 | 第 4 波编成：`startWaveNow(4)` 清点 6 架敌人类型 | 1 heavy + 2 bomber + 1 gunner + 2 scout | ✅ ['bomber','bomber','gunner','heavy','scout','scout'] |
| 18 | R9 战术雷达：重开进第 1 波，读 `#radar` canvas 尺寸 / 像素 / `#radar-count`，核对 `state().radarEnemies`；`killAll()` 后复查 | 200×200 canvas 存在且有绘制像素（>5000）、第 1 波 3 架敌机时计数=3 且 `radarEnemies=3`；清场后 `radarEnemies=0` | ✅ painted=24676，count 3→0 |
| 19 | R10 ARC 电磁炮：清场后在场内 (0,8)/(2.2,8) 生成两架 scout，`switchWeapon('rail')` 核对名称/弹药，`aimShoot` 对准第一架开火，开镜读 FOV | 切枪后武器 rail/5 发、HUD「电磁炮」；单发命中主目标（140 伤击杀）并经 4.5m 电弧跃迁带走第二架（55 伤），kills +2、敌机归零、弹药 5→4；电磁炮 ADS FOV→40°（实际采样 41，ads 0.98） | ✅ weapon=rail/5，kills 3→5，autoAmmo=4，enemies=0，adsFov=41 |
| 20 | R11 难度：点击 `.diff-btn[data-diff=veteran]` 核对 active 类/`#diff-desc`/`localStorage.neon_diff` → 重开第 1 波核对 scout 血量与 3 杀得分 → 切噩梦重开第 1 波核对血量 → 切回标准 | 老兵：持久化 `veteran`、3 架 scout HP 45（36×1.25）、连击 3 杀得分 750（600×1.25）；噩梦：HP 54（36×1.5）；切回标准：active/saved 均恢复 normal | ✅ 45/45/45，score=750，54/54/54，saved veteran→normal |
| 21 | R11 评级：调用 `rankFor` 测 7000/4000/2000/0，再 `hurt(9999)` 结算读 `#final-rank`/`#rank-title` | 阈值映射 S/A/B/C；0 分结算显示 C「新兵上阵」，面板可见 | ✅ ranks=[S,A,B,C]；over rank=C 新兵上阵 score=0 |
| 22 | R12 首领暴走：清场后 `teleport(0,14)` 并在 (0,−10) 生成 lone overlord（第 1 波参数 HP 600）→ `damageEnemy(0,299)` 降至 301 观察 → 再 `damageEnemy(0,1)` 降至 300 → 等待暴走并读取 `enemyInfo` 与 HUD → 等待暴走期开火 | 初始 `enraged=false`、speed 0.78、fireMin 2.0、dmg 16，HUD `600 / 600` 非暴走；301（>50%）不触发；300（=50%）触发暴走：speed 1.05（×1.35）、fireMin 1.15、dmg 18（×1.15→取整）；`#boss-bar.enraged`、`#boss-phase` 显示「阶段 II · 暴走」、toast/banner 含暴走；第 3 轮 volley 发射 10 向环形弹幕（`radialShots≥1`）且仍存活 | ✅ 阈值 301 未触发 / 300 触发；speed 0.78→1.05、dmg 16→18；HUD enraged、phase=`阶段 II · 暴走`；volley=3、radial=1 |
| 23 | 页面错误 | 0 console error / 0 pageerror | ✅ 无 |

> 说明：SwiftShader 软件渲染下帧率低，`dt` 被钳制在 50 ms，游戏内时间比墙钟慢，所以等待类断言全部用轮询 `state()` 的游戏内状态，而非固定 sleep。

## 复现脚本（节选；完整版见仓库 `tests/smoke_test.py`）

```python
from playwright.sync_api import sync_playwright

CHROME = "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome"
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=ARGS)
    page = b.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:8123/index.html", wait_until="load")
    page.wait_for_function("() => !!window.__neonRangeTest")
    page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")

    # 等第 1 波
    while True:
        st = page.evaluate("() => window.__neonRangeTest.state()")
        if st["enemies"] == 3: break
        page.wait_for_timeout(200)

    page.evaluate("() => window.__neonRangeTest.setAds(true)")
    page.wait_for_function("() => window.__neonRangeTest.state().ads >= 0.98")
    assert page.evaluate("() => window.__neonRangeTest.state().fov") in (56, 57)

    page.evaluate("() => window.__neonRangeTest.press('Space', true)")
    page.wait_for_function("() => window.__neonRangeTest.state().jumpY > 0.4", timeout=10000)
    page.evaluate("() => window.__neonRangeTest.press('Space', false)")

    page.evaluate("() => window.__neonRangeTest.hurt(30)")
    page.evaluate("() => window.__neonRangeTest.dropPickup()")
    page.wait_for_function("() => window.__neonRangeTest.state().hp >= 94")

    page.evaluate("() => window.__neonRangeTest.killAll()")
    assert page.evaluate("() => window.__neonRangeTest.state().score") == 600
    print("errors:", errors)
    b.close()
```

## 已修复缺陷回顾（v1 发现 → v2 沿用）

- **低帧率弹丸隧穿**：原判定「新位置–玩家」距离 < 0.55 m，而 12.5 m/s × 50 ms = 0.625 m/帧 > 0.55 m，可整帧跨过判定区。
  修复：每颗弹丸保存 `prev`，改用 `distPointToSegment(玩家躯干中心, prev, 当前位置) < 0.6` 的扫掠检测；v2 中每颗弹丸还带上各自的 `dmg`。
- **favicon 404**：改为内联 SVG data URI，控制台零报错。

## 截图

- `docs/screenshot-menu.png`：菜单（8 项操作、灵敏度/音量滑块、历史最高分）
- `docs/screenshot-combat.png`：第 3 波战斗（scout 准星对准、重装机/炮机可见、枪模与右手前臂）
- `docs/screenshot-ads.png`：右键开镜态（FOV 56°、准星收起、全息环对准敌人）
- `docs/screenshot-boss.png`：第 5 波首领来袭（overlord 金环 1.9 倍体型、横幅「第 5 波 · 敌人 × 7 · 首领来袭」）
- `docs/screenshot-shotgun.png`：第 2 波手持泵动霰弹枪（橙色能量条枪模、HUD 武器名「霰弹枪」与 6 发弹药、切枪 toast）
- `docs/screenshot-boss-hud.png`：第 5 波首领血条（390/720，约 54%）+ 右侧受击方向红弧 + 红色渐晕 + 首领来袭横幅
- `docs/screenshot-grenade.png`：手雷爆炸瞬间（橙色冲击波球 + 粒子 + 冲击环）与右下角手雷 HUD「冷却 3.2s」
- `docs/screenshot-bomber.png`：第 1 波自爆机红环贴脸来袭（HP 86，右侧红色受击方向弧，连击 ×3 toast）
- `docs/screenshot-radar.png`：第 5 波左上角战术雷达（7 个彩色敌机光点、首领金色脉动点、掩体轮廓与玩家三角）+ 首领血条
- `docs/screenshot-railgun.png`：ARC 电磁炮开火瞬间：手持蓝色双导轨电磁炮、3 个击杀冲击环与火花粒子、连击 ×6、HUD「电磁炮 4 / ∞」与「1/2/3 切枪」
- `docs/screenshot-rank.png`：结算面板：得分 3800 / 击杀 7 / 坚持到第 5 波，粉金评级徽章「A 精英特工」

---

## 附加验证 · 指针锁定降级（2026-12-16 晚）

| 项 | 模拟条件 | 预期 | 结果 |
| --- | --- | --- | --- |
| F1 | `requestPointerLock` 抛 SecurityError（内嵌浏览器禁用） | 点「开始作战」后自动进入自由鼠标模式，`body.fallback-look`，toast 提示 | ✅ state=playing, cls=fallback-look |
| F2 | 同上，按住左键 0.6s | 正常开火扣弹（30→29） | ✅ shots=1, ammo=29 |
| F3 | 同上，按 Esc → 点「继续作战」 | 进入暂停面板 → 回到 playing | ✅ |
| F4 | 同上，死亡结算 → 点「再来一局」 | over → playing 正常重开 | ✅ |
| F5 | 正常浏览器（pointer lock 可用） | 仍走原 Pointer Lock 路径，不触发降级 | ✅ lock=true, cls='' |
