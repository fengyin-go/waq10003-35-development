import sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
scale = sys.argv[1] if len(sys.argv) > 1 else "small"
url = f"{BASE}/datapack?scale={scale}" if scale == "large" else f"{BASE}/datapack"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox", "--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))
    page.goto(url, wait_until="networkidle")
    page.wait_for_selector("[data-testid=section-query-input]", timeout=15000)
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.click("[data-testid=section-query-button]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']", timeout=10000)
    page.wait_for_timeout(300)
    print("total count:", page.inner_text("[data-testid=datapack-total-count]"))
    print("result attrs:", page.get_attribute("[data-testid=section-parallel-result]", "data-version-count"),
          page.get_attribute("[data-testid=section-parallel-result]", "data-excluded-same-name"))
    for t in ["version-card-V1", "version-card-V2", "point-correspondence", "section-verdicts", "section-isolation-note"]:
        el = page.query_selector(f"[data-testid={t}]")
        print(f"--- {t}:", "OK" if el else "MISSING", (el.inner_text()[:160].replace("\n", " | ") if el else ""))
    print("V1 point/session:", page.get_attribute("[data-testid=version-card-V1]", "data-point"),
          page.get_attribute("[data-testid=version-card-V1]", "data-session"))
    print("V2 point/session:", page.get_attribute("[data-testid=version-card-V2]", "data-point"),
          page.get_attribute("[data-testid=version-card-V2]", "data-session"))
    page.screenshot(path=f"/workspace/verify/shots/{scale}-parallel.png", full_page=False)
    print("ERRORS:", errors[:10] if errors else "none")
    b.close()
