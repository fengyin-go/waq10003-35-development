from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    ctx=b.new_context()
    pg=ctx.new_page()
    pg.goto("http://127.0.0.1:5173/datapack?scale=large",wait_until="load")
    pg.wait_for_function("document.querySelector('[data-testid=datapack-total-count]')?.textContent.trim()==='4200'")
    size=pg.evaluate("new Blob([localStorage.getItem('survey-station:entries')]).size")
    print("localStorage entries JSON bytes:", size, f"({size/1024/1024:.2f} MiB)")
    b.close()
