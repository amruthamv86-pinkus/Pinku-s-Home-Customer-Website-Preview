"""Offline Chromium layout checks. No calls to Maps, analytics or WhatsApp."""
import re, pathlib, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
base=pathlib.Path(__file__).resolve().parent.parent
root=base/'site' if (base/'site/index.html').exists() else base
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)
def serve(route):
 if not route.request.url.startswith(origin+'/'):return route.abort()
 if route.request.url.split('?')[0]==origin+'/settings.js':
  text=(root/'settings.js').read_text(encoding='utf8')
  return route.fulfill(content_type='application/javascript',body=re.sub(r"mapsBrowserKey:\s*['\"][\w-]*['\"]","mapsBrowserKey: ''",text))
 route.continue_()
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for w,h in [(320,640),(360,800),(390,844),(430,932),(1440,900)]:
  page=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<720,has_touch=w<720,reduced_motion='reduce')
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',serve)
  page.set_default_timeout(5000)
  page.goto(origin+'/')
  L=page.locator
  expect(L('#keyGate')).to_be_visible()
  L('#useSample').click()
  expect(L('#scene .pin')).to_have_count(6)
  expect(L('#minus,#plus')).to_have_count(0)
  page.evaluate('document.fonts.ready.then(()=>true)')
  for i in range(3):
   L('#scene .pin').nth(i).evaluate('b=>b.click()')
   expect(L('#tip')).to_be_visible()
   L('#tip').click()
   L('#heart' if i!=1 else '#addHome').click()
   L('#mapTab').evaluate('b=>b.click()')
  L('#list').evaluate('b=>b.click()')
  expect(L('.savedHome')).to_have_count(3)
  def row():
   btns=[L('#'+k) for k in ['explore','enquire','chat']]
   boxes=[b.bounding_box() for b in btns]
   assert all(b and b['height']>=43.9 and b['x']>=0 and b['x']+b['width']<=w+1 and b['y']+b['height']<=h for b in boxes),boxes
   assert all(abs(b['y']-boxes[0]['y'])<1 for b in boxes)
   assert all(a['x']+a['width']<=b['x'] for a,b in zip(boxes,boxes[1:]))
   assert all(b.evaluate('el=>el.scrollWidth<=el.clientWidth+1') for b in btns)
   return boxes
  initial=row()
  L('#items').evaluate('el=>el.scrollTop=el.scrollHeight')
  assert initial==row()
  L('#chat').click()
  assert L('#waText').input_value().count('Room rent')==3
  L('#waCancel').click()
  for _ in range(2):L('.delete').first.click()
  L('#chat').click()
  assert L('#waText').input_value().count('Room rent')==1
  L('#waCancel').click()
  L('#enquire').click()
  L('#mobile').fill('123')
  assert not L('#mobile').evaluate('e=>e.checkValidity()')
  L('#mobile').fill('9999999999')
  assert L('#mobile').evaluate('e=>e.checkValidity()')
  assert not L('#agree').evaluate('e=>e.checkValidity()')
  L('#cancelContact').click()
  L('#explore').click()
  expect(L('#pane')).to_be_hidden()
  assert not errors,errors
  print('PASS Chromium',w,h)
  page.close()
 browser.close()
server.shutdown()
