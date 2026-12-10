import json
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4173"  # preview production build

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium",
                           args=["--no-sandbox", "--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable"); cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    cdp.send("Profiler.enable")
    page.goto(BASE + "/datapack?scale=large", wait_until="load", timeout=60000)
    page.wait_for_selector("[data-testid=section-query-input]", timeout=30000)
    page.wait_for_timeout(800)
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.wait_for_timeout(300)
    cdp.send("Profiler.start")
    page.click("[data-testid=section-query-button]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']", timeout=15000)
    page.wait_for_timeout(600)
    profile = cdp.send("Profiler.stop")
    cdp.send("Profiler.disable")
    # Summarize self time by function/url
    nodes = {n["id"]: n for n in profile["profile"]["nodes"]}
    self_time = {}
    for sample, dt in zip(profile["profile"]["samples"], profile["profile"]["timeDeltas"]):
        n = nodes.get(sample)
        if not n: continue
        cf = n.get("callFrame", {})
        key = f"{cf.get('functionName') or '(anonymous)'} @ {cf.get('url','').split('/')[-1]}:{cf.get('lineNumber')}"
        self_time[key] = self_time.get(key, 0) + dt
    top = sorted(self_time.items(), key=lambda kv: -kv[1])[:25]
    total = sum(self_time.values()) / 1000
    print(f"total sampled ~{total:.1f} ms (throttled profile units)")
    for k, v in top:
        print(f"{v/1000:8.1f} ms  {k}")
    b.close()
