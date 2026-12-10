"""端到端业务复核：两个规模(24/4200) × 两种安排(仅资料勘对 / 含独立复测签认)。"""
import json
import sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"


def dp_originals(page):
    return page.evaluate(
        "() => JSON.parse(localStorage.getItem('survey-station:entries')).datapack"
        ".filter(r => r['交付原号'] === 'DP-R35').map(r => ({id:r.id, 登记编号:r['登记编号'], "
        "status:r.status, 交付内容:r['交付内容'], 原始测次:r['原始测次'], 点位:r['点位'], 版次:r['版次']}))"
    )


def run_combo(browser, scale, arrangement):
    path = "/datapack" if scale == "small" else "/datapack?scale=large"
    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, locale="zh-CN")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    tag = f"{scale}/{arrangement}"
    try:
        page.goto(BASE + path, wait_until="networkidle", timeout=60000)
        page.wait_for_selector("[data-testid=section-query-input]", timeout=30000)
        before = dp_originals(page)
        assert len(before) == 2, f"{tag}: DP-R35 原件应为 2 条，实际 {len(before)}"
        assert {r["版次"] for r in before} == {"V1", "V2"}

        # 1) 并列查询
        page.fill("[data-testid=section-query-input]", "东岸断面 R35")
        page.click("[data-testid=section-query-button]")
        page.wait_for_selector("[data-testid=section-parallel-result][data-ready='true']", timeout=10000)
        result = page.locator("[data-testid=section-parallel-result]")
        assert result.get_attribute("data-version-count") == "2"
        assert result.get_attribute("data-excluded-same-name") == "4"
        page.wait_for_selector("[data-testid=version-card-V1]", timeout=5000)
        page.wait_for_selector("[data-testid=version-card-V2]", timeout=5000)
        assert page.get_attribute("[data-testid=version-card-V1]", "data-session") == "OBS-R35-1"
        assert page.get_attribute("[data-testid=version-card-V2]", "data-session") == "OBS-R35-2"
        # 西岸原号不得出现在并列结果容器内
        assert "DP-WR" not in result.inner_text(), f"{tag}: 西岸记录混入并列视图"
        assert "MAP-R35-01" in page.inner_text("[data-testid=point-correspondence]")
        print(f"[{tag}] 并列视图 OK（2 版、2 测次、排除 4 条同名、无西岸混入）")

        # 2) 从并列视图定位 QA-R35
        page.click("[data-testid=goto-qa-r35]")
        page.wait_for_url("**/qacheck?qa=QA-R35**", timeout=10000)
        page.wait_for_selector('tr[data-qa-code="QA-R35"]', timeout=10000)
        page.wait_for_selector("[data-testid=qa-r35-panel]")
        hint = page.query_selector("[data-testid=qa-locate-hint]")
        assert hint is not None and "QA-R35" in hint.inner_text()

        # 3) QA-R35 确认记录 + 签认范围
        page.locator('tr[data-qa-code="QA-R35"]').get_by_role("button", name="确认记录", exact=True).click()
        page.wait_for_selector("[data-testid=qa-confirm-modal]", timeout=5000)
        page.wait_for_selector("[data-testid=qa-compare-recap]")
        if arrangement == "field":
            page.check("[data-testid=scope-field-resurvey]")
            assert page.is_checked("[data-testid=scope-field-resurvey]")
        page.click("[data-testid=qa-confirm-submit]")
        page.wait_for_selector("[data-testid=qa-confirm-success]", timeout=8000)
        success = page.locator("[data-testid=qa-confirm-success]")
        sign_id = success.get_attribute("data-sign-id")
        assert sign_id.startswith("SGN-R35-"), sign_id
        assert success.locator("[data-scope=data-crosscheck]").count() == 1
        if arrangement == "field":
            assert success.locator("[data-scope=field-resurvey]").count() == 1
        else:
            assert success.locator("[data-scope=field-resurvey]").count() == 0
        page.click("[data-testid=qa-success-close]")
        page.wait_for_selector("[data-testid=qa-confirm-modal]", state="detached", timeout=5000)
        # 台账行与面板反映已确认 + 范围
        row35 = page.locator('tr[data-qa-code="QA-R35"]')
        assert "已确认" in row35.inner_text()
        assert page.locator('[data-testid=qa-ticket-QA-R35]').get_attribute("data-status") == "已确认"
        print(f"[{tag}] QA-R35 签认 OK（{sign_id}，arrangement={arrangement}）")

        # 4) 接班人在 QA-R35-C 确认记录
        page.locator('tr[data-qa-code="QA-R35-C"]').get_by_role("button", name="确认记录", exact=True).click()
        page.wait_for_selector("[data-testid=qa-confirm-modal]", timeout=5000)
        page.wait_for_selector("[data-testid=closure-prereqs]")
        page.click("[data-testid=qa-confirm-submit]")

        if arrangement == "data":
            err = page.wait_for_selector("[data-testid=closure-error]", timeout=8000)
            msg = err.inner_text()
            assert "保留待办" in msg and "独立现场复测" in msg, msg
            # 弹窗仍在、可关闭
            page.click("[data-testid=qa-dialog-close]")
            page.wait_for_selector("[data-testid=qa-confirm-modal]", state="detached", timeout=5000)
            # QA-R35-C 仍是待确认 / 待核
            c_row = page.locator('tr[data-qa-code="QA-R35-C"]')
            assert "待确认" in c_row.inner_text()
            assert page.inner_text("[data-testid=qa-conclusion-QA-R35-C]").strip() == "待核"
            card_c = page.locator('[data-testid=qa-ticket-QA-R35-C]')
            assert card_c.get_attribute("data-status") == "待确认"
            assert page.wait_for_selector("[data-testid=qa-closure-todo]", timeout=5000)
            # 重开 QA-R35-C 详情：无销项签认（空态）
            page.click("[data-testid=qa-detail-QA-R35-C]")
            page.wait_for_selector("[data-testid=qa-detail-modal]", timeout=5000)
            assert page.wait_for_selector("[data-testid=qa-detail-empty]", timeout=5000)
            page.click("[data-testid=qa-detail-ok]")
            print(f"[{tag}] QA-R35-C 销项按规则失败并保留待办 OK")
        else:
            page.wait_for_selector("[data-testid=qa-confirm-success]", timeout=8000)
            cs = page.locator("[data-testid=qa-confirm-success]")
            cid = cs.get_attribute("data-sign-id")
            assert cid.startswith("SGN-R35C-"), cid
            receipt = cs.inner_text()
            assert "OBS-R35-1" in receipt and "OBS-R35-2" in receipt
            page.click("[data-testid=qa-success-close]")
            page.wait_for_selector("[data-testid=qa-confirm-modal]", state="detached", timeout=5000)
            c_row = page.locator('tr[data-qa-code="QA-R35-C"]')
            assert "已确认" in c_row.inner_text()
            conclusion = page.inner_text("[data-testid=qa-conclusion-QA-R35-C]")
            assert "销项已办成" in conclusion and "OBS-R35-1" in conclusion and "OBS-R35-2" in conclusion
            card_c = page.locator('[data-testid=qa-ticket-QA-R35-C]')
            assert card_c.get_attribute("data-status") == "已确认"
            assert card_c.get_attribute("data-closed") == "true"
            # 重开 QA-R35-C 详情能查清实际范围与两份测次
            page.click("[data-testid=qa-detail-QA-R35-C]")
            page.wait_for_selector("[data-testid=qa-detail-modal]", timeout=5000)
            detail = page.locator("[data-testid=qa-detail-modal]").inner_text()
            assert "SGN-R35C-" in detail and "OBS-R35-1" in detail and "OBS-R35-2" in detail
            assert "独立现场复测签认" in detail
            page.click("[data-testid=qa-detail-ok]")
            print(f"[{tag}] QA-R35-C 销项办成 OK（{cid}，含两份测次，重开可查范围）")

        # 5) 重开 QA-R35 详情：实际范围 + 两份交付 + 测次
        page.click("[data-testid=qa-detail-QA-R35]")
        page.wait_for_selector("[data-testid=qa-detail-modal]", timeout=5000)
        d35 = page.locator("[data-testid=qa-detail-modal]").inner_text()
        assert "DP-R35-V1" in d35 and "DP-R35-V2" in d35
        assert "东17" in d35 and "东41" in d35
        assert "OBS-R35-1" in d35 and "OBS-R35-2" in d35
        assert "资料勘对" in d35
        if arrangement == "field":
            assert "独立现场复测签认" in d35
        page.click("[data-testid=qa-detail-ok]")

        # 6) 已交付原件未被改写
        after = dp_originals(page)
        assert after == before, f"{tag}: DP-R35 原件发生改写\n before={before}\n after={after}"
        assert all(r["status"] == "已确认" for r in after)
        assert not errors, f"{tag}: 页面错误 {errors[:3]}"
        print(f"[{tag}] 交付原件保持不变 OK；无页面错误")
        return True
    finally:
        ctx.close()


def main():
    combos = [(s, a) for s in ("small", "large") for a in ("data", "field")]
    only = sys.argv[1:] if len(sys.argv) > 1 else None
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/chromium",
            args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-timer-throttling"],
        )
        failed = []
        for scale, arrangement in combos:
            if only and f"{scale}-{arrangement}" not in only:
                continue
            try:
                run_combo(browser, scale, arrangement)
            except Exception as e:
                failed.append(f"{scale}/{arrangement}: {e}")
                print(f"[{scale}/{arrangement}] FAIL: {e}")
        browser.close()
    if failed:
        print("\nFAILED:", json.dumps(failed, ensure_ascii=False, indent=2))
        sys.exit(1)
    print("\nALL E2E COMBOS PASSED")


if __name__ == "__main__":
    main()
