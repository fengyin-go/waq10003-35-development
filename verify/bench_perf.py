"""按任务协议测量：生产版 Chromium、关 HTTP 缓存、1280x800、CPU 降速 6 倍。
每个规模 5 个独立 BrowserContext 会话；指标 = 点击查询按钮到两版卡片首次
绘制且布局可读（getBoundingClientRect 非零）后的双 rAF 回调耗时。"""
import statistics
import sys
import time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
N = int(sys.argv[1]) if len(sys.argv) > 1 else 5
SCALES = [("small", "/datapack"), ("large", "/datapack?scale=large")]

ARM_JS = """
(() => {
  const btn = document.querySelector('[data-testid=section-query-button]');
  window.__clickAt = null;
  btn.addEventListener('click', () => { window.__clickAt = performance.now(); }, { capture: true, once: true });
  window.__probe = new Promise((resolve) => {
    let frames = 0;
    const check = () => {
      const v1 = document.querySelector('[data-testid=version-card-V1]');
      const v2 = document.querySelector('[data-testid=version-card-V2]');
      if (v1 && v2 && window.__clickAt) {
        const r1 = v1.getBoundingClientRect();
        const r2 = v2.getBoundingClientRect();
        if (r1.width > 0 && r1.height > 0 && r2.width > 0 && r2.height > 0) {
          frames += 1;
          if (frames >= 2) {
            const ev = window.__sectionParallelLast || null;
            resolve({
              clickToLayoutRafMs: performance.now() - window.__clickAt,
              eventComputeMs: ev ? ev.computeMs : null,
              eventPaintMs: ev ? ev.paintMs : null,
              cardRects: [r1.width, r1.height, r2.width, r2.height],
            });
            return;
          }
        }
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
})();
"""

def run_once(browser, path):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    page.goto(BASE + path, wait_until="load", timeout=60000)
    page.wait_for_selector("[data-testid=section-query-input]", timeout=30000)
    # 等初始台账表渲染稳定
    page.wait_for_timeout(150)
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.evaluate(ARM_JS)
    t0 = time.perf_counter()
    page.click("[data-testid=section-query-button]")
    result = page.evaluate("window.__probe")
    pw_click_ms = (time.perf_counter() - t0) * 1000
    result["pwClickWallMs"] = round(pw_click_ms, 1)
    ctx.close()
    return result

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-timer-throttling"],
    )
    for name, path in SCALES:
        samples = []
        for i in range(N):
            r = run_once(browser, path)
            samples.append(r)
            print(f"[{name}] session {i+1}: click->layout+2rAF = {r['clickToLayoutRafMs']:.1f} ms "
                  f"(compute {r['eventComputeMs']}, paint {r['eventPaintMs']}, pwWall {r['pwClickWallMs']})")
        metrics = [s["clickToLayoutRafMs"] for s in samples]
        print(f"== {name}: n={N} median={statistics.median(metrics):.1f} ms "
              f"min={min(metrics):.1f} max={max(metrics):.1f} | all<=150: {all(m <= 150 for m in metrics)}")
    browser.close()
