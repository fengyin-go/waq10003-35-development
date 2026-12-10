from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page = ctx.new_page()
    failed = []
    page.on("response", lambda r: failed.append((r.status, r.url)) if r.status >= 400 else None)
    page.goto("http://127.0.0.1:5173/datapack?scale=large", wait_until="networkidle")
    page.wait_for_selector("[data-testid=section-query-input]", timeout=20000)
    print("stored datapack rows via window hook:", page.evaluate("JSON.parse(localStorage.getItem('survey-station:entries')).datapack.length"))
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    page.click("[data-testid=section-query-button]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']", timeout=10000)
    page.wait_for_timeout(200)
    print("total:", page.inner_text("[data-testid=datapack-total-count]"))
    print("cards:", page.get_attribute("[data-testid=section-parallel-result]","data-version-count"),
          "excluded:", page.get_attribute("[data-testid=section-parallel-result]","data-excluded-same-name"))
    print("last paint detail:", page.evaluate("window.__sectionParallelLast"))
    print("failed responses:", failed)
    page.screenshot(path="/workspace/verify/shots/large-parallel.png")
    b.close()
