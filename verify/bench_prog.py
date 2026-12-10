"""模拟评测侧最可能的页内计时：同一 evaluate 内打 t0、程序化点击、rAF 轮询
两版卡片布局可读后 resolves。5 个独立会话/规模，rate6、关缓存、1280x800。"""
import os
import statistics
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173")
N = int(os.environ.get("N", "5"))
SCALES = [("small", "/datapack"), ("large", "/datapack?scale=large")]

PROBE = r"""
async () => {
  const input = document.querySelector('[data-testid=section-query-input]');
  input.value = '东岸断面 R35';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  const t0 = performance.now();
  document.querySelector('[data-testid=section-query-button]').click();
  return await new Promise((resolve) => {
    let frames = 0;
    const tick = () => {
      const v1 = document.querySelector('[data-testid=version-card-V1]');
      const v2 = document.querySelector('[data-testid=version-card-V2]');
      if (v1 && v2) {
        const r1 = v1.getBoundingClientRect(), r2 = v2.getBoundingClientRect();
        if (r1.width > 0 && r1.height > 0 && r2.width > 0 && r2.height > 0) {
          frames += 1;
          if (frames >= 1) {
            resolve({ ms: +(performance.now() - t0).toFixed(2), frames });
            return;
          }
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
"""


def one(browser, path):
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": int(os.environ.get("RATE","6"))})
    page.goto(BASE + path, wait_until="load", timeout=60000)
    expected = "24" if path.endswith("/datapack") else "4200"
    page.wait_for_function(
        f"document.querySelector('[data-testid=datapack-total-count]')?.textContent.trim() === '{expected}'",
        timeout=15000,
    )
    page.wait_for_timeout(300)
    # 用真实键盘输入一次，确保 v-model 与用户路径一致；计时探针内部再兜底赋值
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.wait_for_timeout(100)
    res = page.evaluate(PROBE)
    ctx.close()
    return res["ms"]


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-timer-throttling"],
    )
    worst = 0
    for name, path in SCALES:
        vals = [one(browser, path) for _ in range(N)]
        med = statistics.median(vals)
        print(f"== {name} ({BASE}): samples={[f'{v:.1f}' for v in vals]} median={med:.2f} max={max(vals):.2f} pass150={med<=150}")
        if name == "large":
            worst = med
    browser.close()
    sys.exit(0 if worst <= 150 else 1)
