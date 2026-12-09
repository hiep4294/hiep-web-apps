import functools,http.server,json,pathlib,threading
from playwright.sync_api import sync_playwright
old=pathlib.Path(r"D:\HIEP-Web-Apps-v1")
new=pathlib.Path(r"D:\HIEP-Web-Apps-v2-stage")
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(server.root),**kw)
 def log_message(self,*a):pass
 def end_headers(self):
  self.send_header("Cache-Control","no-store")
  super().end_headers()
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler);server.root=old
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/";checks=[]
def ck(name,value):
 assert value,name
 checks.append(name)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel="chrome",headless=True,chromium_sandbox=True)
  ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
  page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(url);page.wait_for_function("navigator.serviceWorker.controller!==null")
  ck("baseline","Web 1.1.0" in page.locator("footer").inner_text())
  page.locator('[data-tab="notes"]').click();page.locator("#note-body").fill("Nội dung kiểm thử cũ");page.locator("#note-save").click()
  page.locator('[data-tab="check"]').click();page.locator("#check-text").fill("Mục kiểm thử");page.locator("#check-form button[type=submit]").click();page.locator("#check-list input").check()
  page.locator('[data-tab="more"]').click();page.locator("#more-tool").select_option("tally");page.locator("#more-field-step").fill("19");page.locator("#more-run").click()
  before=page.evaluate("Object.fromEntries(Object.entries(localStorage))")
  ck("old-saved",before.get("hiep-note-v1")=="Nội dung kiểm thử cũ" and before.get("hiep-tally-v1")=="19" and json.loads(before["hiep-check-v1"])[0]["done"]==True)
  page.evaluate("window.__qaOldController=navigator.serviceWorker.controller")
  server.root=new
  page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()}")
  page.wait_for_function("navigator.serviceWorker.controller!==null && navigator.serviceWorker.controller!==window.__qaOldController && navigator.serviceWorker.controller.state==='activated'",timeout=30000)
  page.wait_for_function("async()=>{const keys=await caches.keys();return keys.includes('hiep-web-apps-v2.0.0')&&!keys.includes('hiep-web-apps-v1.1.0')}",timeout=20000)
  ck("new-cache-content",page.evaluate("async()=>{const c=await caches.open('hiep-web-apps-v2.0.0');const r=await c.match(location.href);return !!r && (await r.text()).includes('Web 2.0.0')}"))
  page.reload(wait_until="domcontentloaded")
  ck("new-version","Web 2.0.0" in page.locator("footer").inner_text())
  after=page.evaluate("Object.fromEntries(Object.entries(localStorage))")
  ck("all-old-keys",all(after.get(k)==v for k,v in before.items()))
  page.locator('[data-tab="notes"]').click();ck("notes-retained",page.locator("#note-body").input_value()=="Nội dung kiểm thử cũ")
  page.locator('[data-tab="check"]').click();ck("checklist-retained",page.locator("#check-list input").is_checked())
  page.locator('[data-tab="more"]').click();page.locator("#more-tool").select_option("tally");page.locator("#more-field-action").select_option("show");page.locator("#more-run").click();ck("tally-retained",page.locator("#more-result").inner_text()=="Số đếm: 19")
  ctx.set_offline(True);page.reload(wait_until="domcontentloaded");page.locator('[data-tab="records"]').click();ck("offline-v2",page.locator("#records-tool option").count()==14)
  ck("no-errors",not errors)
  ctx.close();browser.close()
finally:
 server.shutdown();server.server_close()
print(json.dumps({"status":"PASS","from":"1.1.0","to":"2.0.0","checks":checks,"count":len(checks),"browser":"isolated local Chrome mobile viewport","physicalIphone":False},ensure_ascii=True))
