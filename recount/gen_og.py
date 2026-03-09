from playwright.sync_api import sync_playwright

HTML = """<!DOCTYPE html>
<html><head>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1200px; height: 630px;
  background: #0a0a0a;
  font-family: 'IBM Plex Mono', monospace;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
}
.title { font-size: 72px; font-weight: bold; color: #7accc8; }
.sub { font-size: 22px; color: #6b7280; margin-top: 8px; }
.line { width: 600px; height: 1px; background: #3d7070; opacity: 0.6; margin: 20px 0; }
.desc { font-size: 16px; color: #5a6868; }
.detail { font-size: 14px; color: #3d5050; margin-top: 8px; }
.url { font-size: 14px; color: #3d5050; position: absolute; bottom: 40px; }
.brand { font-size: 14px; color: #2a3535; position: absolute; top: 30px; right: 40px; font-family: 'JetBrains Mono', monospace; }
</style></head><body>
<div class="brand">SYNESTHEIZURE</div>
<div class="title">Recount</div>
<div class="sub">personal data archaeology</div>
<div class="line"></div>
<div class="desc">activity heatmaps, timelines, word frequency, peak hours</div>
<div class="detail">client-side processing. your data never leaves your browser.</div>
<div class="url">synestheizure.com/recount</div>
</body></html>"""

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.set_content(HTML)
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(1000)
    page.screenshot(path='C:/Users/Jessh/r-suite/recount/dist/og-image.png')
    print("Recount OG image saved")
    browser.close()
