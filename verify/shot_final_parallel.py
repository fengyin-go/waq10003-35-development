from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx=b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page=ctx.new_page()
    page.goto("http://127.0.0.1:5173/datapack", wait_until="networkidle")
    page.wait_for_selector("[data-testid=section-query-input]")
    page.fill("[data-testid=section-query-input]","东岸断面 R35")
    page.click("[data-testid=section-query-button]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']")
    page.wait_for_timeout(300)
    page.screenshot(path="/workspace/verify/shots/final-parallel-full.png", full_page=True)
    # also viewport shot after scrolling to verdicts
    page.locator("[data-testid=section-verdicts]").scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    page.screenshot(path="/workspace/verify/shots/final-parallel-verdicts.png")
    b.close()
print("ok")
