import subprocess, time
from playwright.sync_api import sync_playwright

proc = subprocess.Popen(
    'npx vite --port 5175 --strictPort',
    cwd='C:/Users/Jessh/r-suite/resound',
    stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    text=True, shell=True
)

for line in iter(proc.stdout.readline, ''):
    print(line.rstrip())
    if 'ready in' in line or 'Local:' in line:
        break

time.sleep(1)

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1536, "height": 776})

        page.goto('http://localhost:5175/resound/')
        page.wait_for_load_state('networkidle')
        page.wait_for_timeout(3000)
        page.screenshot(path='C:/Users/Jessh/r-suite/resound/screenshot_empty.png', full_page=False)
        title = page.title()
        print(f"Empty state saved. Title: {title}")

        # List buttons
        for b in page.locator('button').all():
            print(f"  btn: {b.text_content()}")

        # Click Sonnet 18
        sonnet = page.locator('button:has-text("Sonnet")')
        if sonnet.count() > 0:
            sonnet.first.click()
            page.wait_for_timeout(500)

            for label in ['ANALYZE', 'Analyze', 'analyze']:
                btn = page.locator(f'button:has-text("{label}")')
                if btn.count() > 0:
                    btn.first.click()
                    page.wait_for_timeout(5000)
                    page.screenshot(path='C:/Users/Jessh/r-suite/resound/screenshot_analyzed.png', full_page=False)
                    print("Analyzed screenshot saved")
                    break

        browser.close()
finally:
    proc.terminate()
    proc.wait()
