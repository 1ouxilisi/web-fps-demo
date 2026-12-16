#!/usr/bin/env python3
"""NEON RANGE 无头自动化冒烟测试（Playwright + Chromium headless）

用法：
    # 仓库根目录启动静态服务： python3 -m http.server 8123
    python3 tests/smoke_test.py [BASE_URL]

依赖： playwright（pip install playwright）、Chromium（可用环境变量 CHROME 指定可执行文件）
说明： SwiftShader 软件渲染帧率低，dt 被钳制在 50ms，游戏内时间比墙钟慢，所有等待都用轮询 state() 的游戏内状态。
"""
import os
import sys
import time

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8123/index.html"
CHROME = os.environ.get("CHROME", "/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome")
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]

PASS, FAIL = [], []


def check(name, cond, detail=""):
    (PASS if cond else FAIL).append(name)
    print(("[PASS] " if cond else "[FAIL] ") + name + (f"  {detail}" if detail else ""))
    return cond


def S(page):
    return page.evaluate("() => window.__neonRangeTest.state()")


def wait_for(page, fn, timeout=60.0, interval=0.25):
    """轮询等待 fn(state) 为真，返回最后一次 state。"""
    end = time.time() + timeout
    st = S(page)
    while time.time() < end:
        try:
            st = S(page)
            if fn(st):
                return st
        except Exception:
            pass
        time.sleep(interval)
    return st


def reload_and_start(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_function("() => !!window.__neonRangeTest", timeout=30000)


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, headless=True, args=ARGS)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))

        reload_and_start(page, BASE)
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")

        # 1. 菜单 / HUD DOM
        dom = page.evaluate("""() => ({
            sens: !!document.querySelector('#sens'), vol: !!document.querySelector('#vol'),
            best: !!document.querySelector('#best-score'), toast: !!document.querySelector('#toast'),
            combo: !!document.querySelector('#combo'), weaponName: (document.querySelector('#weapon-name') || {}).textContent || ''
        })""")
        check("1 菜单/HUD 关键 DOM 存在（灵敏度/音量滑块、最高分、toast、COMBO、武器名）",
              all([dom["sens"], dom["vol"], dom["best"], dom["toast"], dom["combo"]]) and dom["weaponName"] == "脉冲步枪", str(dom))

        # 2. 设置持久化
        page.evaluate("""() => {
            const s = document.querySelector('#sens'); s.value = '2'; s.dispatchEvent(new Event('input', { bubbles: true }));
            const v = document.querySelector('#vol'); v.value = '30'; v.dispatchEvent(new Event('input', { bubbles: true }));
            const z = document.querySelector('#vol'); z.value = '0'; z.dispatchEvent(new Event('input', { bubbles: true }));
        }""")
        time.sleep(0.4)
        ls = page.evaluate("() => ({ sens: localStorage.getItem('neon_sens'), vol: localStorage.getItem('neon_vol'), st: document.querySelector('#sens-val').textContent })")
        check("2 设置写入 localStorage 并更新显示", ls["sens"] == "2" and ls["vol"] == "0" and ls["st"] == "2.0", str(ls))

        # 3. 第 1 波
        st = wait_for(page, lambda s: s["enemies"] == 3, 40)
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        check("3 第 1 波刷新：3 架 scout，HP 36",
              st["enemies"] == 3 and all(e["type"] == "scout" and e["maxHp"] == 36 for e in info), str(info))

        # 4. ADS
        page.evaluate("() => window.__neonRangeTest.setAds(true)")
        st = wait_for(page, lambda s: s["ads"] >= 0.98, 20)
        ads_cls = page.evaluate("() => document.querySelector('#crosshair').classList.contains('ads')")
        ok1 = st["fov"] in (56, 57) and ads_cls
        page.evaluate("() => window.__neonRangeTest.setAds(false)")
        st = wait_for(page, lambda s: s["ads"] <= 0.02, 20)
        check("4 开镜：ads→1，FOV→56，准星加 ads 类；松开恢复 76", ok1 and st["fov"] == 76, f"fov={st['fov']} cls={ads_cls}")

        # 5. 跳跃
        page.evaluate("() => window.__neonRangeTest.press('Space', true)")
        peak = 0.0
        end = time.time() + 15
        while time.time() < end:
            j = S(page)["jumpY"]
            peak = max(peak, j)
            if peak > 0.4 and j == 0:
                break
            time.sleep(0.15)
        page.evaluate("() => window.__neonRangeTest.press('Space', false)")
        check("5 跳跃：离地后回落落地", peak > 0.4, f"peak={round(peak, 2)}")

        # 6. 开一枪 + 换弹（步枪 1.25s）
        before = S(page)
        page.evaluate("() => window.__neonRangeTest.shoot()")
        after = S(page)
        page.evaluate("() => window.__neonRangeTest.reload()")
        time.sleep(0.3)
        rl = S(page)["reloading"]
        st = wait_for(page, lambda s: (not s["reloading"]) and s["ammo"] == 30, 45)
        check("6 步枪开一枪 ammo 30→29；换弹 reloading→约 1.25s(游戏时) 回满 30",
              after["ammo"] == 29 and after["shots"] == before["shots"] + 1 and rl and st["ammo"] == 30 and not st["reloading"],
              f"ammo {before['ammo']}→{after['ammo']}→{st['ammo']} reloading={rl}")

        # 7. 受伤 + 医疗包 +25（先重开一局，避开第 1 波敌机射击干扰，保证断言稳定）
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        time.sleep(0.15)
        h0 = S(page)["hp"]
        page.evaluate("() => window.__neonRangeTest.hurt(30)")
        time.sleep(0.2)
        h1 = S(page)["hp"]
        page.evaluate("() => window.__neonRangeTest.dropPickup()")
        st = wait_for(page, lambda s: s["hp"] >= min(100, h1 + 24) and s["pickups"] == 0, 30)
        check("7 hurt(30) 掉血；dropPickup 自动拾取 +25 HP 且掉落物清空",
              h1 <= h0 - 29 and st["hp"] >= min(100, h1 + 24) and st["pickups"] == 0, f"hp {h0}→{h1}→{st['hp']}")

        # 8. 连击计分：重开一局，一波 3 杀 100+200+300=600
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.5)
        st = S(page)
        check("8 连击计分：一波 3 杀 = 100+200+300 = 600", st["score"] == 600 and st["kills"] == 3 and st["combo"] == 3,
              f"score={st['score']} kills={st['kills']} combo={st['combo']}")

        # 9. 第 3 波编成
        page.evaluate("() => window.__neonRangeTest.startWaveNow(3)")
        wait_for(page, lambda s: s["wave"] == 3 and s["enemies"] == 5, 30)
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        got = {e["type"]: e["maxHp"] for e in info}
        types = sorted(e["type"] for e in info)
        check("9 第 3 波编成：1 heavy + 1 gunner + 3 scout，血量随波次成长",
              types == ["gunner", "heavy", "scout", "scout", "scout"] and got.get("heavy") == 165 and got.get("gunner") == 79 and got.get("scout") == 40, str(got))

        # 10. 敌人开火
        st = wait_for(page, lambda s: s["projectiles"] > 0 or s["hp"] < 100, 90)
        check("10 敌人开火：出现敌方弹丸 / 玩家掉血", st["projectiles"] > 0 or st["hp"] < 100, f"projectiles={st['projectiles']} hp={st['hp']}")

        # 11. 第 5 波首领
        page.evaluate("() => window.__neonRangeTest.startWaveNow(5)")
        st = wait_for(page, lambda s: s["wave"] == 5 and s["enemies"] == 7, 30)
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        ov = [e for e in info if e["type"] == "overlord"]
        check("11 第 5 波首领：1 overlord（HP 720）+ 6 其他",
              st["enemies"] == 7 and len(ov) == 1 and ov[0]["maxHp"] == 720, str([e["type"] for e in info]))

        # 12. 结算 + 最高分
        score_now = S(page)["score"]
        page.evaluate("() => window.__neonRangeTest.hurt(9999)")
        st = wait_for(page, lambda s: s["state"] == "over", 20)
        ui = page.evaluate("""() => ({
            overVisible: !document.querySelector('#over-panel').classList.contains('hidden'),
            best: localStorage.getItem('neon_best'), menuBest: document.querySelector('#best-score').textContent,
            sub: document.querySelector('#over-sub').textContent
        })""")
        check("12 结算：state=over、结算面板显示、最高分写 localStorage 并更新菜单",
              st["state"] == "over" and ui["overVisible"] and ui["best"] == str(score_now) and ui["menuBest"] == str(score_now), str(ui["sub"]) + f" best={ui['best']}")

        # 13. 双武器（R5）：切换 / 独立弹药 / 霰弹枪 8 弹丸 / 独立换弹
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        st0 = S(page)
        page.evaluate("() => window.__neonRangeTest.switchWeapon('shotgun')")
        time.sleep(0.3)
        st1 = S(page)
        hud_name = page.evaluate("() => document.querySelector('#weapon-name').textContent")
        # 霰弹枪瞄准一架敌机开火
        e0 = page.evaluate("() => window.__neonRangeTest.enemyInfo()[0]")
        page.evaluate("([x,y,z]) => window.__neonRangeTest.aimAt(x,y,z)", [e0["x"], e0["y"], e0["z"]])
        time.sleep(0.2)
        page.evaluate("() => window.__neonRangeTest.shoot()")
        time.sleep(0.6)
        st2 = S(page)
        info2 = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        e0_hp_now = next((e["hp"] for e in info2 if abs(e["x"] - e0["x"]) < 1e-6 and abs(e["z"] - e0["z"]) < 1e-6), 0)
        dmg_done = e0_hp_now < e0["hp"] or st2["kills"] > st0["kills"]
        # 换弹（霰弹枪 1.55s 游戏时）
        page.evaluate("() => window.__neonRangeTest.reload()")
        time.sleep(0.3)
        rl2 = S(page)["reloading"]
        st3 = wait_for(page, lambda s: (not s["reloading"]) and s["ammo"] == 6, 60)
        # 切回步枪：弹药各自保留
        page.evaluate("() => window.__neonRangeTest.switchWeapon('rifle')")
        time.sleep(0.3)
        st4 = S(page)
        ok = (st0["weapon"] == "rifle" and st0["ammo"] == 30 and st1["weapon"] == "shotgun" and st1["ammo"] == 6
              and hud_name == "霰弹枪" and st2["ammo"] == 5 and dmg_done and rl2 and st3["ammo"] == 6
              and st4["weapon"] == "rifle" and st4["ammo"] == 30)
        check("13 双武器：1/2 切枪、独立弹药（步枪 30 / 霰弹 6）、8 弹丸命中扣血、霰弹换弹回满、切回步枪保留 30",
              ok, f"e0 hp {e0['hp']}→{e0_hp_now} shotgunAmmo {st1['ammo']}→{st2['ammo']}→{st3['ammo']} back={st4['weapon']}/{st4['ammo']}")

        # 14. R6 HUD：波间倒计时 / 首领血条 / 受击方向指示
        page.evaluate("() => { const t = window.__neonRangeTest; t.teleport(0, 14); t.setView(0, 0); t.startWithoutPointerLock(); }")
        time.sleep(0.25)
        nxt = page.evaluate("() => ({ hidden: document.querySelector('#wave-next').classList.contains('hidden'), text: document.querySelector('#wave-next').textContent })")
        ok_countdown_show = (not nxt["hidden"]) and "下一波" in nxt["text"]
        st = wait_for(page, lambda s: s["wave"] == 1 and s["enemies"] == 3, 60)
        nxt_hidden_after = page.evaluate("() => document.querySelector('#wave-next').classList.contains('hidden')")
        # 首领血条
        page.evaluate("() => window.__neonRangeTest.startWaveNow(5)")
        wait_for(page, lambda s: s["wave"] == 5 and s["enemies"] == 7, 30)
        time.sleep(0.4)
        b0 = page.evaluate("""() => ({
            hidden: document.querySelector('#boss-bar').classList.contains('hidden'),
            text: document.querySelector('#boss-hp-text').textContent,
            width: document.querySelector('#boss-fill').style.width
        })""")
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        oi = next(i for i, e in enumerate(info) if e["type"] == "overlord")
        page.evaluate("(i) => window.__neonRangeTest.damageEnemy(i, 360)", oi)
        time.sleep(0.5)
        b1 = page.evaluate("""() => ({
            text: document.querySelector('#boss-hp-text').textContent,
            width: document.querySelector('#boss-fill').style.width
        })""")
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.6)
        b_hidden = page.evaluate("() => document.querySelector('#boss-bar').classList.contains('hidden')")
        boss_ok = (not b0["hidden"]) and b0["text"] == "720 / 720" and b0["width"].startswith("100") \
                  and b1["text"] == "360 / 720" and 48.0 <= float(b1["width"].rstrip("%")) <= 52.0 and b_hidden
        # 受击方向指示：面向 -z 时，正右方 (x=10,z=14) 来袭 → 指示器顺时针 90°
        hp_before = S(page)["hp"]
        page.evaluate("() => { window.__neonRangeTest.setView(0, 0); window.__neonRangeTest.hurtFrom(5, 10, 14); }")
        page.evaluate("() => window.__neonRangeTest.hurtFrom(5, 10, 14)") if False else None
        time.sleep(0.3)
        dd = page.evaluate("() => ({ show: document.querySelector('#dmg-dir').classList.contains('show'), tf: document.querySelector('#dmg-dir').style.transform, hp: window.__neonRangeTest.state().hp })")
        import re as _re
        _m = _re.search(r"rotate\((-?[0-9.]+)deg\)", dd["tf"])
        _deg = float(_m.group(1)) if _m else -999.0
        dd_ok = dd["show"] and abs(_deg - 90.0) < 0.6 and dd["hp"] == hp_before - 5
        for _ in range(90):
            shown = page.evaluate("() => document.querySelector('#dmg-dir').classList.contains('show')")
            if not shown:
                break
            time.sleep(0.25)
        dd_hidden = not page.evaluate("() => document.querySelector('#dmg-dir').classList.contains('show')")
        check("14 R6 HUD：波间倒计时显示/隐藏、首领血条 720→360 实时更新并清场隐藏、受击方向指示 rotate(90deg) 且超时淡出",
              ok_countdown_show and nxt_hidden_after and boss_ok and dd_ok and dd_hidden,
              f"countdown {nxt['text']}→hidden={nxt_hidden_after}; boss {b0['text']}→{b1['text']}({b1['width']})→hidden={b_hidden}; dmg {dd['tf']} show={dd['show']}→hidden={dd_hidden}")

        # 15. R7 战术手雷：就绪/冷却/HUD、抛物线投掷、引信爆炸范围伤害
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        st0 = S(page)
        hud_ready = page.evaluate("() => ({ state: document.querySelector('#grenade-state').textContent, cooling: document.querySelector('#grenade-box').classList.contains('cooling') })")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        thrown = page.evaluate("() => window.__neonRangeTest.throwGrenade()")
        time.sleep(0.2)
        st1 = S(page)
        thrown2 = page.evaluate("() => window.__neonRangeTest.throwGrenade()")
        time.sleep(0.2)
        st2 = S(page)
        hud_cool = page.evaluate("() => ({ state: document.querySelector('#grenade-state').textContent, cooling: document.querySelector('#grenade-box').classList.contains('cooling'), fill: document.querySelector('#grenade-fill').style.width, toast: document.querySelector('#toast').textContent })")
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        e0 = info[0]
        k0 = S(page)["kills"]
        page.evaluate("([x,z]) => window.__neonRangeTest.grenadeAt(x, z, 0.2)", [e0["x"], e0["z"]])
        st3 = wait_for(page, lambda s: s["kills"] >= k0 + 1 and s["grenades"] == 0, 60)
        ok_g = (st0["grenadeCd"] == 0 and (not hud_ready["cooling"]) and hud_ready["state"] == "就绪"
                and thrown is True and st1["grenades"] == 1 and st1["grenadeCd"] > 4.0
                and thrown2 is False and st2["grenades"] == 1
                and hud_cool["cooling"] and "冷却" in hud_cool["state"] and "冷却" in hud_cool["toast"]
                and st3["kills"] >= k0 + 1 and st3["enemies"] < 3)
        check("15 战术手雷：就绪/投掷后冷却≥4s 且 HUD 显示冷却、冷却中二次投掷被拒、引信爆炸范围伤害击杀敌机",
              ok_g, f"ready={hud_ready['state']} thrown={thrown} cd={st1['grenadeCd']} again={thrown2} hud={hud_cool['state']} fill={hud_cool['fill']} kills {k0}→{st3['kills']} enemies={st3['enemies']}")

        # 16. R8 自爆机：第 4 波编成 / 近身自爆 / 击毁殉爆连锁
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.3)
        k0 = S(page)["kills"]
        hp0 = S(page)["hp"]
        page.evaluate("() => window.__neonRangeTest.spawnEnemyAt('bomber', 0, 11)")
        st = wait_for(page, lambda s: s["hp"] < hp0 and s["enemies"] == 0, 40)
        detonated = st["hp"] < hp0 and st["enemies"] == 0
        page.evaluate("() => { const t = window.__neonRangeTest; t.spawnEnemyAt('bomber', 9, 14); t.spawnEnemyAt('bomber', 10.5, 14); }")
        time.sleep(0.2)
        info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        k1 = S(page)["kills"]
        page.evaluate("() => window.__neonRangeTest.damageEnemy(0, 999)")
        st2 = wait_for(page, lambda s: s["enemies"] == 0 and s["kills"] >= k1 + 2, 30)
        time.sleep(0.2)
        st2 = S(page)
        ok_b = detonated and st2["kills"] == k1 + 2 and st2["enemies"] == 0 and len(info) == 2 and all(e["type"] == "bomber" and e["maxHp"] == 48 for e in info)
        check("16 自爆机：近身 2.4m 自爆伤玩家并消失、击毁后殉爆连锁带走 2m 内另一架（+2 kills）",
              ok_b, f"detonate hp {hp0}→{st['hp']} enemies={st['enemies']}; chain kills {k1}→{st2['kills']} enemies={st2['enemies']} types={[e['type'] for e in info]}")
        # 第 4 波编成核对
        page.evaluate("() => window.__neonRangeTest.startWaveNow(4)")
        wait_for(page, lambda s: s["wave"] == 4 and s["enemies"] == 6, 30)
        info4 = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        types4 = sorted(e["type"] for e in info4)
        expect4 = sorted(["heavy", "bomber", "gunner", "scout", "scout", "bomber"])
        check("17 第 4 波编成：1 heavy + 2 bomber + 1 gunner + 2 scout", types4 == expect4, str(types4))
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.4)

        # 18. R9 战术雷达：canvas 存在且有像素绘制、敌机光点数与场上敌机一致
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        st = wait_for(page, lambda s: s["enemies"] == 3 and s["radarEnemies"] == 3, 40)
        time.sleep(0.3)
        radar = page.evaluate("""() => {
            const c = document.querySelector('#radar');
            if (!c) return { exists: false };
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let painted = 0;
            for (let i = 3; i < d.length; i += 4) if (d[i] > 0) painted++;
            return { exists: true, w: c.width, h: c.height, painted, count: document.querySelector('#radar-count').textContent,
                     title: document.querySelector('#radar-title').textContent };
        }""")
        page.evaluate("() => window.__neonRangeTest.killAll()")
        st2 = wait_for(page, lambda s: s["radarEnemies"] == 0, 20)
        ok_r = (radar["exists"] and radar["w"] == 200 and radar["h"] == 200 and radar["painted"] > 5000 and radar["count"] == "3"
                and st["radarEnemies"] == 3 and st2["radarEnemies"] == 0)
        check("18 战术雷达：200×200 canvas 有像素绘制、第 1 波 3 架敌机时雷达计数=3、清场后归零",
              ok_r, f"painted={radar.get('painted')} count={radar.get('count')}→{st2['radarEnemies']} enemies {st['enemies']}→{st2['enemies']}")

        # 19. R10 第三把武器 ARC 电磁炮：切枪 / 单发 140 伤 + 连锁电弧 / 独立弹药与 40° 开镜
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.3)
        k0 = S(page)["kills"]
        page.evaluate("() => { const t = window.__neonRangeTest; t.spawnEnemyAt('scout', 0, 8); t.spawnEnemyAt('scout', 2.2, 8); }")
        time.sleep(0.2)
        page.evaluate("() => window.__neonRangeTest.switchWeapon('rail')")
        time.sleep(0.15)
        st_rail = S(page)
        rail_name = page.evaluate("() => document.querySelector('#weapon-name').textContent")
        # 同一页面调用内取当前敌机坐标并开火，避免跨请求间隔中目标横移脱靶
        page.evaluate("() => { const t = window.__neonRangeTest; const e = t.enemyInfo()[0]; t.aimShoot(e.x, e.y, e.z); }")
        st_after = wait_for(page, lambda s: s["kills"] >= k0 + 2 and s["enemies"] == 0, 20)
        time.sleep(0.2)
        st_after = S(page)
        # 40° 开镜（电磁炮专属倍率）
        page.evaluate("() => window.__neonRangeTest.setAds(true)")
        st_ads = wait_for(page, lambda s: s["ads"] >= 0.98, 20)
        fov_rail = st_ads["fov"]
        page.evaluate("() => window.__neonRangeTest.setAds(false)")
        ok_rail = (st_rail["weapon"] == "rail" and st_rail["ammo"] == 5 and rail_name == "电磁炮"
                   and st_after["ammo"] == 4 and st_after["kills"] == k0 + 2 and st_after["enemies"] == 0
                   and fov_rail in (39, 40, 41))
        check("19 ARC 电磁炮：切枪→电磁炮/5发、单发击杀主目标并经电弧连锁带走 2.2m 外第二架（kills+2）、开镜 FOV→40°",
              ok_rail, f"weapon={st_rail['weapon']}/{st_rail['ammo']} name={rail_name} kills {k0}→{st_after['kills']} autoAmmo={st_after['ammo']} enemies={st_after['enemies']} adsFov={fov_rail}")

        # 20. R11 难度系统：UI 选择/持久化、老兵 1.25× 血量与得分、噩梦 1.5× 血量
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        page.evaluate("() => document.querySelector('.diff-btn[data-diff=\"veteran\"]').click()")
        time.sleep(0.2)
        diff_ui = page.evaluate("() => ({ active: (document.querySelector('.diff-btn.active') || {}).dataset.diff, desc: document.querySelector('#diff-desc').textContent, saved: localStorage.getItem('neon_diff') })")
        page.evaluate("() => { const t = window.__neonRangeTest; t.startWithoutPointerLock(); t.startWaveNow(1); }")
        wait_for(page, lambda s: s["wave"] == 1 and s["enemies"] == 3, 30)
        info_v = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.3)
        st_v = S(page)
        page.evaluate("() => { document.querySelector('.diff-btn[data-diff=\"nightmare\"]').click(); const t = window.__neonRangeTest; t.startWithoutPointerLock(); t.startWaveNow(1); }")
        wait_for(page, lambda s: s["enemies"] == 3, 30)
        info_n = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        page.evaluate("() => document.querySelector('.diff-btn[data-diff=\"normal\"]').click()")
        time.sleep(0.2)
        diff_after = page.evaluate("() => ({ active: (document.querySelector('.diff-btn.active') || {}).dataset.diff, saved: localStorage.getItem('neon_diff') })")
        ok_diff = (diff_ui["active"] == "veteran" and diff_ui["saved"] == "veteran" and "1.25" in diff_ui["desc"]
                   and st_v["difficulty"] == "veteran" and all(e["maxHp"] == 45 for e in info_v)
                   and st_v["kills"] == 3 and st_v["score"] == 750
                   and all(e["maxHp"] == 54 for e in info_n)
                   and diff_after["active"] == "normal" and diff_after["saved"] == "normal")
        check("20 难度系统：点选老兵→持久化+血量45(×1.25)+3杀得分750(×1.25)；噩梦血量54(×1.5)；切回标准生效",
              ok_diff, f"veteran maxHp={[e['maxHp'] for e in info_v]} score={st_v['score']} kills={st_v['kills']} nightmare maxHp={[e['maxHp'] for e in info_n]} saved={diff_ui['saved']}→{diff_after['saved']}")

        # 21. R11 战斗评级：阈值映射 + 结算面板徽章
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 30)
        ranks = page.evaluate("() => [7000, 4000, 2000, 0].map(sc => window.__neonRangeTest.rankFor(sc))")
        page.evaluate("() => window.__neonRangeTest.hurt(9999)")
        st_over = wait_for(page, lambda s: s["state"] == "over", 20)
        rk = page.evaluate("() => ({ rank: document.querySelector('#final-rank').textContent, title: document.querySelector('#rank-title').textContent, score: window.__neonRangeTest.state().score })")
        ok_rk = ranks == ["S", "A", "B", "C"] and st_over["state"] == "over" and rk["rank"] == "C" and rk["title"] == "新兵上阵" and rk["score"] == 0
        check("21 战斗评级：rankFor 阈值 S/A/B/C 正确、结算面板显示评级徽章与称号（0 分→C 新兵上阵）",
              ok_rk, f"ranks={ranks} over={rk}")

        # 22. R12 首领二阶段「暴走」：HP≤50% 触发 / 加速+强化 / HUD 阶段标识 / 第 3 轮环形弹幕
        page.evaluate("() => window.__neonRangeTest.startWithoutPointerLock()")
        wait_for(page, lambda s: s["enemies"] == 3, 40)
        page.evaluate("() => window.__neonRangeTest.killAll()")
        time.sleep(0.3)
        page.evaluate("() => { const t = window.__neonRangeTest; t.teleport(0, 14); t.spawnEnemyAt('overlord', 0, -10); }")
        time.sleep(0.4)
        info_b = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        b0 = next(e for e in info_b if e["type"] == "overlord")
        hud0 = page.evaluate("""() => ({
            hidden: document.querySelector('#boss-bar').classList.contains('hidden'),
            enr: document.querySelector('#boss-bar').classList.contains('enraged'),
            phaseHidden: document.querySelector('#boss-phase').classList.contains('hidden'),
            text: document.querySelector('#boss-hp-text').textContent
        })""")
        # 600 → 301（>50%）不触发
        page.evaluate("() => window.__neonRangeTest.damageEnemy(0, 299)")
        time.sleep(0.7)
        mid = S(page)["state"] == "over"
        mid_info = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        mid_b = mid_info[0] if mid_info else {}
        # 301 → 300（=50%）触发
        if not mid:
            page.evaluate("() => window.__neonRangeTest.damageEnemy(0, 1)")
        end = time.time() + 30
        b1 = {}
        while time.time() < end:
            inf = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
            if inf and inf[0].get("enraged"):
                b1 = inf[0]
                break
            time.sleep(0.25)
        hud1 = page.evaluate("""() => ({
            enr: document.querySelector('#boss-bar').classList.contains('enraged'),
            phaseHidden: document.querySelector('#boss-phase').classList.contains('hidden'),
            phase: document.querySelector('#boss-phase').textContent,
            toast: document.querySelector('#toast').textContent,
            banner: document.querySelector('#wave-banner').textContent
        })""")
        # 等待暴走期开火：第 3 轮为 10 向环形弹幕
        st_r = wait_for(page, lambda s: (page.evaluate("() => (window.__neonRangeTest.enemyInfo()[0] || {}).radialShots || 0") >= 1 if s["state"] == "playing" else False), 70)
        inf_f = page.evaluate("() => window.__neonRangeTest.enemyInfo()")
        bf = inf_f[0] if inf_f else {}
        st_final = S(page)
        ok_boss2 = (
            b0.get("enraged") is False and abs(b0.get("speed", 0) - 0.78) < 0.01 and b0.get("fireMin") == 2.0 and b0.get("dmg") == 16
            and (not hud0["hidden"]) and (not hud0["enr"]) and hud0["phaseHidden"] and hud0["text"] == "600 / 600"
            and mid_b.get("enraged") is False and mid_b.get("hp") == 301
            and bool(b1) and b1.get("hp") == 300 and b1.get("enraged") is True
            and abs(b1.get("speed", 0) - round(0.78 * 1.35, 2)) < 0.02 and b1.get("fireMin") == 1.15 and b1.get("dmg") == 18
            and hud1["enr"] and (not hud1["phaseHidden"]) and "阶段 II" in hud1["phase"]
            and "暴走" in hud1["toast"] and "暴走" in hud1["banner"]
            and bf.get("radialShots", 0) >= 1 and bf.get("volleySeq", 0) >= 3 and st_final["state"] == "playing"
        )
        check("22 R12 首领暴走：HP 301(>50%)不触发、300(=50%)触发；速度×1.35、射速/伤害强化、HUD 显示阶段 II、第 3 轮发射 10 向环形弹幕",
              ok_boss2, f"init hp={b0.get('hp')} enr={b0.get('enraged')} spd={b0.get('speed')} dmg={b0.get('dmg')} | at301 enr={mid_b.get('enraged')} | at300 enr={b1.get('enraged')} hp={b1.get('hp')} spd={b1.get('speed')} dmg={b1.get('dmg')} hud={hud1} | volley={bf.get('volleySeq')} radial={bf.get('radialShots')} state={st_final['state']}")

        # 23. 控制台零报错
        check("23 控制台零报错（0 console error / 0 pageerror）", len(errors) == 0, str(errors[:3]))

        browser.close()

    print(f"\nRESULT: PASS {len(PASS)} / {len(PASS) + len(FAIL)}" + ("" if not FAIL else "  FAILED: " + ", ".join(FAIL)))
    sys.exit(0 if not FAIL else 1)


if __name__ == "__main__":
    main()