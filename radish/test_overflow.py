import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    # Use headed mode to see actual scrollbars
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.goto('http://localhost:5174')
    page.wait_for_load_state('networkidle')

    # Check computed styles on html/body/#root
    info = page.evaluate('''() => {
        const html = document.documentElement;
        const body = document.body;
        const root = document.getElementById('root');
        const cs = (el) => {
            const s = window.getComputedStyle(el);
            return {
                overflow: s.overflow,
                overflowX: s.overflowX,
                overflowY: s.overflowY,
                width: s.width,
                maxWidth: s.maxWidth,
                scrollW: el.scrollWidth,
                clientW: el.clientWidth,
            };
        };
        return {
            html: cs(html),
            body: cs(body),
            root: cs(root),
            appDiv: root.firstElementChild ? cs(root.firstElementChild) : null,
        };
    }''')
    print("=== Computed styles ===")
    for k, v in info.items():
        print(f"  {k}: {v}")

    browser.close()
