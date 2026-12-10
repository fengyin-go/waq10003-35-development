from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    ctx = b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Network.enable"); cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    page.goto("http://127.0.0.1:5173/datapack", wait_until="load")
    page.wait_for_selector("[data-testid=section-query-input]")
    for rate in [1, 6]:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": rate})
        # measure 10 rAF intervals
        intervals = page.evaluate("""async () => {
          const ts = [];
          for (let i=0;i<12;i++){ await new Promise(r=>requestAnimationFrame(r)); ts.push(performance.now()); }
          return ts.slice(1).map((t,i)=>+(t-ts[i]).toFixed(1));
        }""")
        print(f"rate={rate} rAF intervals ms:", intervals)
    # Now measure real query DOM insertion via MutationObserver + click capture, rate 6
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
    page.fill("[data-testid=section-query-input]", "东岸断面 R35")
    meas = page.evaluate("""() => new Promise(resolve => {
      const out = {};
      let clickT = null;
      const btn = document.querySelector('[data-testid=section-query-button]');
      btn.addEventListener('click', () => { clickT = performance.now(); }, {capture:true});
      const mo = new MutationObserver(() => {
        const v1 = document.querySelector('[data-testid=version-card-V1]');
        if (v1 && !out.domInsert) { out.domInsert = performance.now() - clickT; }
      });
      mo.observe(document.body, {childList:true, subtree:true});
      requestAnimationFrame(function f1(t){
        const v1 = document.querySelector('[data-testid=version-card-V1]');
        if (v1 && clickT) { out.firstRafAfterDom = performance.now() - clickT; }
        requestAnimationFrame(function f2(){
          const r = document.querySelector('[data-testid=version-card-V1]').getBoundingClientRect();
          out.layoutRead = performance.now() - clickT; out.rect = [r.width|0, r.height|0];
          mo.disconnect(); resolve(out);
        });
      });
      setTimeout(()=>resolve(out), 5000);
    })""")
    page.click("[data-testid=section-query-button]")
    print("large? no small page; measurement:", meas)
    b.close()
