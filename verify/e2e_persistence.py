from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page = ctx.new_page()
    page.goto("http://127.0.0.1:5173/datapack", wait_until="networkidle")
    page.fill("[data-testid=section-query-input]","东岸断面 R35")
    page.click("[data-testid=section-query-button]")
    page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']")
    # 安排二完整办理
    page.click("[data-testid=goto-qa-r35]")
    page.wait_for_selector('tr[data-qa-code="QA-R35"]')
    page.locator('tr[data-qa-code="QA-R35"]').get_by_role("button", name="确认记录", exact=True).click()
    page.wait_for_selector("[data-testid=qa-confirm-modal]")
    page.check("[data-testid=scope-field-resurvey]")
    page.click("[data-testid=qa-confirm-submit]")
    page.wait_for_selector("[data-testid=qa-confirm-success]")
    page.click("[data-testid=qa-success-close]")
    page.locator('tr[data-qa-code="QA-R35-C"]').get_by_role("button", name="确认记录", exact=True).click()
    page.wait_for_selector("[data-testid=qa-confirm-modal]")
    page.click("[data-testid=qa-confirm-submit]")
    page.wait_for_selector("[data-testid=qa-confirm-success]")
    page.click("[data-testid=qa-success-close]")
    # 整页重开（模拟重开浏览器/记录）
    page.goto("http://127.0.0.1:5173/qacheck", wait_until="networkidle")
    page.wait_for_selector("[data-testid=qa-r35-panel]")
    assert page.locator('[data-testid=qa-ticket-QA-R35-C]').get_attribute("data-status") == "已确认"
    assert page.locator('[data-testid=qa-ticket-QA-R35-C]').get_attribute("data-closed") == "true"
    page.click("[data-testid=qa-detail-QA-R35-C]")
    page.wait_for_selector("[data-testid=qa-detail-modal]")
    d = page.locator("[data-testid=qa-detail-modal]").inner_text()
    assert "SGN-R35C-001" in d and "OBS-R35-1" in d and "OBS-R35-2" in d and "独立现场复测签认" in d
    page.click("[data-testid=qa-detail-ok]")
    page.click("[data-testid=qa-detail-QA-R35]")
    page.wait_for_selector("[data-testid=qa-detail-modal]")
    d35 = page.locator("[data-testid=qa-detail-modal]").inner_text()
    assert "SGN-R35-001" in d35 and "DP-R35-V1" in d35 and "DP-R35-V2" in d35
    print("PERSISTENCE/REOPEN OK: 重开后两笔签认范围、交付与测次均可查清")
    ctx.close(); b.close()
