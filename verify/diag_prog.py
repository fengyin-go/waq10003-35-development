from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    for path,label in [("/datapack","small"),("/datapack?scale=large","large")]:
        ctx=b.new_context(viewport={"width":1280,"height":800}, locale="zh-CN")
        page=ctx.new_page()
        cdp=ctx.new_cdp_session(page)
        cdp.send("Network.setCacheDisabled",{"cacheDisabled":True})
        cdp.send("Emulation.setCPUThrottlingRate",{"rate":6})
        page.goto("http://127.0.0.1:4173"+path, wait_until="load")
        page.wait_for_selector("[data-testid=section-query-input]")
        page.wait_for_function("document.querySelector('[data-testid=datapack-total-count]').textContent.trim()==='"+("24" if label=="small" else "4200")+"'")
        page.wait_for_timeout(400)
        page.fill("[data-testid=section-query-input]","东岸断面 R35")
        page.wait_for_timeout(150)
        out = page.evaluate(r"""async () => {
          const lt=[];
          new PerformanceObserver(l=>{for(const e of l.getEntries())lt.push(+e.duration.toFixed(1));}).observe({entryTypes:['longtask']});
          const t0=performance.now(); let dom=null;
          const mo=new MutationObserver(()=>{ if(document.querySelector('[data-testid=version-card-V2]')&&dom==null) dom=+(performance.now()-t0).toFixed(1); });
          mo.observe(document.querySelector('[data-testid=section-parallel-panel]'),{childList:true,subtree:true});
          document.querySelector('[data-testid=section-query-button]').click();
          await new Promise(r=>setTimeout(r,800));
          const ev=window.__sectionParallelLast;
          return {dom, longtasks:lt, compute:ev?.computeMs, paintEvent:ev?.paintMs,
                  tableRows: document.querySelectorAll('.data-table tbody tr[data-testid^=row-]').length};
        }""")
        print(label, out)
        ctx.close()
    b.close()
