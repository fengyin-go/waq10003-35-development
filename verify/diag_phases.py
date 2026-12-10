from playwright.sync_api import sync_playwright
import os

BASE = os.environ.get("BASE", "http://127.0.0.1:5173")

ARM = """
(() => {
  window.__diag = { longTasks: [], phases: {} };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__diag.longTasks.push({ dur: +e.duration.toFixed(1), start: +(e.startTime - window.__t0).toFixed(1) });
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
  const btn = document.querySelector('[data-testid=section-query-button]');
  btn.addEventListener('click', () => {
    window.__t0 = performance.now();
    window.__diag.phases.clickAt = 0;
    const mo = new MutationObserver(() => {
      const v1 = document.querySelector('[data-testid=version-card-V1]');
      const v2 = document.querySelector('[data-testid=version-card-V2]');
      if (v1 && v2 && !window.__diag.phases.domInsert) {
        window.__diag.phases.domInsert = +(performance.now() - window.__t0).toFixed(1);
      }
    });
    mo.observe(document.querySelector('[data-testid=section-parallel-panel]'), { childList: true, subtree: true });
    requestAnimationFrame(() => {
      const v1 = document.querySelector('[data-testid=version-card-V1]');
      if (v1) window.__diag.phases.firstRaf = +(performance.now() - window.__t0).toFixed(1);
      requestAnimationFrame(() => {
        const r1 = document.querySelector('[data-testid=version-card-V1]').getBoundingClientRect();
        const r2 = document.querySelector('[data-testid=version-card-V2]').getBoundingClientRect();
        window.__diag.phases.layout2rAF = +(performance.now() - window.__t0).toFixed(1);
        window.__diag.rects = [Math.round(r1.width), Math.round(r1.height), Math.round(r2.width), Math.round(r2.height)];
        window.__diag.event = window.__sectionParallelLast;
        mo.disconnect();
        window.__diag.done = true;
      });
    });
  }, { capture: true });
})();
"""

def run(browser, path, label):
    ctx = browser.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable"); cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    page.goto(BASE + path, wait_until="load", timeout=60000)
    page.wait_for_selector("[data-testid=section-query-input]", timeout=30000)
    page.wait_for_timeout(400)
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.wait_for_timeout(200)
    page.evaluate(ARM)
    page.click("[data-testid=section-query-button]")
    page.wait_for_function("window.__diag && window.__diag.done === true", timeout=15000)
    print(f"--- {label}")
    print(page.evaluate("JSON.stringify(window.__diag, null, 1)"))
    ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium",
                           args=["--no-sandbox","--disable-dev-shm-usage","--disable-background-timer-throttling"])
    run(b, "/datapack", "small rate6")
    run(b, "/datapack?scale=large", "large rate6")
    b.close()
