from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page = ctx.new_page()
    page.goto("http://127.0.0.1:5173/", wait_until="networkidle")
    # 从左侧导航进入数据交付（模拟评测员真实路径）
    page.get_by_role("link", name="数据交付", exact=True).click()
    page.wait_for_url("**/datapack", timeout=10000)
    page.wait_for_selector("[data-testid=filter-交付内容]", timeout=10000)
    # 用通用筛选框输入断面词并点通用查询
    page.fill("[data-testid=filter-交付内容]", "东岸断面 R35")
    page.click("[data-testid=query]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']", timeout=10000)
    print("generic path -> parallel cards:",
          page.get_attribute("[data-testid=section-parallel-result]","data-version-count"),
          "excluded:", page.get_attribute("[data-testid=section-parallel-result]","data-excluded-same-name"))
    # 通用表格也应只留下两条 R35 行（分页内）
    rows = page.locator(".data-table tbody tr[data-testid^='row-']").count()
    print("generic table rows rendered:", rows)
    # 重置条件应清空联动并列视图
    page.click("[data-testid=reset]")
    page.wait_for_timeout(300)
    print("after reset panel result count:", page.locator("[data-testid=section-parallel-result]").count())
    b.close()
print("GENERIC PATH OK")
