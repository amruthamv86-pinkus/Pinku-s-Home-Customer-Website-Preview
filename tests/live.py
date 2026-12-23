"""Optional public Pages check. Opens one Google map. Never enters credentials or submits enquiries."""
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 browser=p.chromium.launch()
 page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 page.goto('https://amruthamv86-pinkus.github.io/Pinku-s-Home-Customer-Website-Preview/',wait_until='domcontentloaded')
 L=page.locator
 expect(L('#keyGate')).to_be_hidden()
 expect(L('#mapMode')).to_have_text('Google Maps · Demo homes',timeout=75000)
 expect(L('#mapProblem')).to_be_hidden()
 expect(L('#googleCanvas')).to_be_visible()
 expect(L('#welcome')).to_have_count(0,timeout=8000)
 expect(L('#minus,#plus')).to_have_count(0)
 expect(L('#real .pin').first).to_be_visible(timeout=15000)
 expect(L('#shortlistFooter')).to_have_count(1)
 print('PASS public entry, Google tile event and rendered pin at mobile viewport')
 browser.close()
