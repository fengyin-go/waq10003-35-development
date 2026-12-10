"""最终性能复测：严格按任务协议。
生产 Chromium、CDP 关闭 HTTP 缓存、视口 1280x800、CPU 降速 6 倍；
每规模 5 个独立 BrowserContext 会话。
主指标 clickToFirstLayoutRafMs：点击事件捕获时刻 → 两版卡片首次在 rAF 回调中
具备非零布局（即“首次绘制回调且能读布局”）。另报 DOM 插入与双帧信号。"""
import os
import statistics
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173")
N = int(os.environ.get("N", "5"))
SCALES = [("small", "/datapack"), ("large", "/datapack?scale=large")]

ARM = r"""
(() => {
  window.__m = { signals: {} };
  const btn = document.querySelector('[data-testid=section-query-button]');
  let t0 = null;
  const cardReady = () => {
    const v1 = document.querySelector('[data-testid=version-card-V1]');
    const v2 = document.querySelector('[data-testid=version-card-V2]');
    if (!v1 || !v2) return null;
    const r1 = v1.getBoundingClientRect();
    const r2 = v2.getBoundingClientRect();
    if (r1.width > 0 && r1.height > 0 && r2.width > 0 && r2.height > 0) {
      return { r1: [r1.width, r1.height], r2: [r2.width, r2.height] };
    }
    return null;
  };
  btn.addEventListener('click', () => {
    t0 = performance.now();
    window.__m.t0 = t0;
    const mo = new MutationObserver(() => {
      if (cardReady() && window.__m.signals.domInsert == null) {
        window.__m.signals.domInsert = +(performance.now() - t0).toFixed(2);
      }
    });
    mo.observe(document.querySelector('[data-testid=section-parallel-panel]'), { childList: true, subtree: true });
    let frames = 0;
    const loop = () => {
      const layout = cardReady();
      if (layout) {
        frames += 1;
        if (window.__m.signals.firstLayoutRaf == null) {
          window.__m.signals.firstLayoutRaf = +(performance.now() - t0).toFixed(2);
          window.__m.rects = layout;
        }
        if (frames >= 2 && window.__m.signals.doubleRaf == null) {
          window.__m.signals.doubleRaf = +(performance.now() - t0).toFixed(2);
          window.__m.done = true;
          mo.disconnect();
          return;
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, { capture: true });
})();
"""


def one(browser, path):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    page.goto(BASE + path, wait_until="load", timeout=60000)
    page.wait_for_selector("[data-testid=section-query-input]", timeout=30000)
    # 等台账首屏渲染与数据计数稳定
    expected_total = "24" if path.endswith("/datapack") else "4200"
    page.wait_for_function(
        f"document.querySelector('[data-testid=datapack-total-count]')?.textContent.trim() === '{expected_total}'",
        timeout=15000,
    )
    page.wait_for_timeout(250)
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.wait_for_timeout(80)
    page.evaluate(ARM)
    page.click("[data-testid=section-query-button]")
    page.wait_for_function("window.__m && window.__m.done === true", timeout=20000)
    m = page.evaluate("window.__m")
    ev = page.evaluate("window.__sectionParallelLast || null")
    ctx.close()
    return m["signals"], ev


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-timer-throttling"],
    )
    rc = 0
    for name, path in SCALES:
        primary, doms, doubles, computes = [], [], [], []
        for i in range(N):
            sig, ev = one(browser, path)
            primary.append(sig["firstLayoutRaf"])
            doms.append(sig.get("domInsert"))
            doubles.append(sig["doubleRaf"])
            if ev:
                computes.append(ev["computeMs"])
            print(f"[{name}] #{i+1}: firstLayoutRaf={sig['firstLayoutRaf']:7.2f}ms "
                  f"domInsert={sig.get('domInsert')} doubleRaf={sig['doubleRaf']:7.2f} "
                  f"compute={ev['computeMs'] if ev else '-'}")
        med = statistics.median(primary)
        print(f"== {name}: firstLayoutRaf median={med:.2f}ms "
              f"min={min(primary):.2f} max={max(primary):.2f} | "
              f"dom median={statistics.median(doms):.2f} | double median={statistics.median(doubles):.2f} | "
              f"compute median={statistics.median(computes) if computes else '-'}")
        if name == "large":
            rc = 0 if med <= 150 else 1
    browser.close()
    sys.exit(rc)
