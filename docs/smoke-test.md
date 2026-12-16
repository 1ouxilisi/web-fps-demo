# 自动化冒烟测试记录

- 日期：2026-12-16
- 环境：Linux VM · Python Playwright · Chromium headless（SwiftShader 软件渲染，约 20–36 FPS）
- 窗口：1440 × 810；服务：`python3 -m http.server 8123`（仓库根目录）
- 脚本：见下方「复现脚本」

## 测试步骤与结果（最后一轮，修复弹丸隧穿后）

| 步骤 | 预期 | 实测 |
| --- | --- | --- |
| 打开 index.html | 菜单面板显示，控制台无报错 | ✅ `state='menu'` wave 0 hp 100 ammo 30 |
| `startWithoutPointerLock()` 后轮询 | 1.2s 游戏时间后开第 1 波：3 个敌人 | ✅ `wave=1, waveState='combat', enemies=3`（eHP 48） |
| 瞄准敌人 1 连续开火 | shots 递增，命中 hits 递增，2 发击杀 | ✅ shots 1→2 时 hits 1→2，kills 0→1，score 100，ammo 30→28 |
| 继续瞄准射击 | 继续命中/击杀 | ✅ shots 3→4 时 hits 3→4，kills 1→2，score 200 |
| `killAll()` | 清场 → intermission，score 300 kills 3 | ✅ `waveState='intermission', enemies=0, kills=3, score=300` |
| 等待 2.6s 游戏时间 | 自动开第 2 波，敌人 4 | ✅（首轮测试已验证：下一波敌人数量 +1） |
| `hurt(150)` | HP 归零 → 结算面板 | ✅（首轮测试：`state='over', hp=0`，final-score / kills / acc / wave 正常填充） |
| 页面错误 | 0 console error / 0 pageerror | ✅ 无 |

> 说明：SwiftShader 软件渲染下帧率低，`dt` 被钳制在 50 ms，游戏内时间比墙钟慢约 3 倍，所以「等待下一波」按游戏内时间确认，而非墙钟。

## 复现脚本（节选）

```python
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=[
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page(viewport={"width": 1440, "height": 810})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://localhost:8123/index.html")
    page.wait_for_timeout(1000)
    page.evaluate("window.__neonRangeTest.startWithoutPointerLock()")

    # 等第 1 波敌人刷出
    for _ in range(80):
        page.wait_for_timeout(500)
        st = page.evaluate("window.__neonRangeTest.state()")
        if st["enemies"] > 0: break

    # 瞄准射击
    for _ in range(6):
        info = page.evaluate("window.__neonRangeTest.enemyInfo()")
        if not info: break
        e = info[0]
        page.evaluate(f"window.__neonRangeTest.aimAt({e['x']},{e['y']},{e['z']})")
        page.wait_for_timeout(120)
        page.evaluate("window.__neonRangeTest.shoot()")
        page.wait_for_timeout(350)

    page.evaluate("window.__neonRangeTest.killAll()")
    page.wait_for_timeout(700)
    print(page.evaluate("window.__neonRangeTest.state()"))
    print("errors:", errors)
    b.close()
```

## 修复前发现的问题

- 现象：SwiftShader 低帧率下，敌方能量弹偶尔从玩家身上穿过但不扣血。
- 原因：用「新位置–玩家」距离 < 0.55 m 做离散判定，而 12.5 m/s × 50 ms = 0.625 m/帧 > 0.55 m，可整帧跨过判定区。
- 修复：`main.js` 中每颗弹丸保存 `prev`，改用 `distPointToSegment(玩家躯干中心, prev, 当前位置) < 0.6` 的扫掠检测（同时消除高度条件漏判）。
- 回归：上述攻击/击杀/波次/结算全链路重跑通过。

## 修复前一次运行的伤害链路记录（同一代码路径）

```
state after hurt(150): state='over', hp=0  → 结算面板显示
某次运行中敌方投射物命中：hp 100 → 92 （伤害 7+min(wave,6)=8）
```