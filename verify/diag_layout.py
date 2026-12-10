from playwright.sync_api import sync_playwright
PROBE = r"""async (hide) => {
  if (hide) {
    const css=document.createElement('style');
    css.textContent='.table-scroll,.stat-row,.status-legend,.filter-bar,.page-head,.pager,.page-foot{display:none !important}';
    document.head.appendChild(css);
  }
  const t0=performance.now();
  document.querySelector('[data-testid=section-query-button]').click();
  return await new Promise(res=>{
    const tick=()=>{
      const v1=document.querySelector('[data-testid=version-card-V1]'),v2=document.querySelector('[data-testid=version-card-V2]');
      if(v1&&v2){const r1=v1.getBoundingClientRect(),r2=v2.getBoundingClientRect();
        if(r1.width&&r2.width){res(+(performance.now()-t0).toFixed(1));return;}}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--disable-dev-shm-usage"])
    for hide in [False, True]:
        vals=[]
        for i in range(5):
            ctx=b.new_context(viewport={"width":1280,"height":800},locale="zh-CN")
            page=ctx.new_page()
            cdp=ctx.new_cdp_session(page); cdp.send("Emulation.setCPUThrottlingRate",{"rate":6})
            cdp.send("Network.setCacheDisabled",{"cacheDisabled":True})
            page.goto("http://127.0.0.1:4173/datapack?scale=large",wait_until="load")
            page.wait_for_selector("[data-testid=section-query-input]")
            page.wait_for_function("document.querySelector('[data-testid=datapack-total-count]').textContent.trim()==='4200'")
            page.wait_for_timeout(300)
            page.fill("[data-testid=section-query-input]","东岸断面 R35"); page.wait_for_timeout(100)
            vals.append(page.evaluate(PROBE, hide))
            ctx.close()
        import statistics
        print(f"hide_chrome={hide}: samples={vals} median={statistics.median(vals):.1f}")
    b.close()
