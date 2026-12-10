import statistics
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-dev-shm-usage"])
    for mode in ["trivial","heavy"]:
        vals=[]
        for i in range(5):
            ctx=b.new_context(viewport={"width":1280,"height":800})
            page=ctx.new_page()
            cdp=ctx.new_cdp_session(page)
            cdp.send("Network.setCacheDisabled",{"cacheDisabled":True})
            cdp.send("Emulation.setCPUThrottlingRate",{"rate":6})
            page.goto("file:///workspace/verify/calib.html")
            page.evaluate(f"window.__m={{}}; window.__armCalib('{mode}')")
            page.click("#go")
            page.wait_for_function("window.__m.done===true", timeout=10000)
            m=page.evaluate("window.__m")
            vals.append(m["first"])
            print(f"{mode} #{i+1}: first={m['first']} double={m['double']}")
            ctx.close()
        print(f"== {mode} median first={statistics.median(vals):.1f}")
    b.close()
