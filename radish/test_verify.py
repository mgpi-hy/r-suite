import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)

    # Test GUI: search "maison" (French, non-English)
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    page.goto('http://localhost:5174')
    page.wait_for_load_state('networkidle')
    page.fill('input[placeholder*="Look up"]', 'maison')
    page.keyboard.press('Enter')
    page.wait_for_timeout(4000)
    page.screenshot(path='/tmp/verify_maison.png', full_page=False)

    # Test Root Forge: no definitions on tiles
    page2 = browser.new_page(viewport={"width": 1366, "height": 768})
    page2.goto('http://localhost:5174')
    page2.wait_for_load_state('networkidle')
    page2.click('text=Root Forge')
    page2.wait_for_timeout(1000)
    page2.screenshot(path='/tmp/verify_rootforge.png', full_page=False)

    # Multi-hop test: democracy → democratie → dēmocratia
    page3 = browser.new_page(viewport={"width": 1366, "height": 768})
    page3.goto('http://localhost:5174')
    page3.wait_for_load_state('networkidle')
    page3.fill('input[placeholder*="Look up"]', 'democracy')
    page3.keyboard.press('Enter')
    page3.wait_for_timeout(4000)

    # Click Middle French
    mf = page3.locator('section button').filter(has_text='Middle French').first
    if mf.is_visible():
        mf.click()
        page3.wait_for_timeout(5000)

    # Click Medieval Latin
    ml = page3.locator('section button').filter(has_text='Medieval Latin').first
    if ml.is_visible():
        ml.click()
        page3.wait_for_timeout(5000)
        page3.screenshot(path='/tmp/verify_multihop.png', full_page=False)
        print("=== dēmocratia multi-hop chain ===")
        for btn in page3.locator('section button').all():
            print(f"  {btn.inner_text()}")

    browser.close()
