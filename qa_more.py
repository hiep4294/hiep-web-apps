import functools,http.server,json,pathlib,threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).parent
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"; checks=[]
def ck(n,v):
 assert v,n
 checks.append(n)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel="chrome",headless=True,chromium_sandbox=True)
  c=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
  page=c.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(url);page.wait_for_function("navigator.serviceWorker.controller!==null")
  page.locator('[data-tab="more"]').click()
  ck("tool-count",page.locator("#more-tool option").count()==24)
  def run(tool,values=None):
   page.locator("#more-tool").select_option(tool)
   for k,v in (values or {}).items():
    f=page.locator("#more-field-"+k)
    if f.evaluate("e=>e.tagName")== "SELECT":f.select_option(v)
    else:f.fill(str(v))
   page.locator("#more-run").click()
   return page.locator("#more-result").inner_text()
  cases=[
    ("discount",{},["720.000","280.000","28 %"]),
    ("unitprice",{},["25.000","30.000","A rẻ hơn"]),
    ("saving",{},["10.000.000","1.000.000"]),
    ("loan",{"principal":1200000,"rate":0,"months":12},["100.000","1.200.000","0"]),
    ("fuel",{},["7 L","161.000"]),
    ("energy",{},["60 kWh","180.000"]),
    ("water",{},["15 m³","225.000"]),
    ("paint",{},["22 L"]),
    ("tile",{},["20 m²","62 viên"]),
    ("recipe",{},["300"]),
    ("workpay",{},["8.000.000","750.000","8.750.000"]),
    ("pace",{},["6 phút 0 giây/km","10 km/h"]),
    ("travel",{},["2 giờ 15 phút 0 giây"]),
    ("ppi",{"w":300,"h":400,"inch":5},["100 PPI"]),
    ("aspect",{},["800 × 450 px"]),
    ("transfer",{},["0 giờ 1 phút 20 giây"]),
    ("dates",{"start":"2024-02-28","end":"2024-03-01"},["2 ngày"]),
    ("business",{},["5 ngày"]),
    ("grades",{},["8,6"]),
    ("words",{},["Từ: 4","Ký tự: 17","Dòng: 1"]),
    ("unique",{},["A\nB"]),
    ("url",{},["a%20b%2F%C4%91"]),
    ("base64",{},["SGVsbG8="]),
    ("tally",{"action":"plus","step":7},["Số đếm: 7"])
  ]
  for tool,values,expect in cases:
   s=run(tool,values);ck(tool,not s.startswith("Lỗi:") and all(x in s for x in expect))
  for tool,vals in [("discount",{"a":101}),("unitprice",{"qa":0}),("water",{"new":1}),("tile",{"tw":0}),("loan",{"months":0}),("dates",{"start":"2026-12-09","end":"2026-12-08"}),("grades",{"rows":"11;1"}),("url",{"mode":"decode","text":"%C3%28"}),("base64",{"mode":"decode","text":"AB=="}),("tally",{"action":"minus","step":8})]:
   s=run(tool,vals);ck(tool+"-invalid",s.startswith("Lỗi:") and page.locator("#more-copy").is_disabled())
  ck("loan-interest",all(x in run("loan",{"principal":1000000,"rate":12,"months":1}) for x in ["1.010.000","10.000"]))
  ck("url-roundtrip",run("url",{"mode":"decode","text":"a%20b%2F%C4%91"})=="a b/đ")
  ck("base64-utf8",run("base64",{"mode":"decode","text":"xJE="})=="đ")
  ck("tile-boundary","1 viên" in run("tile",{"l":600,"w":600,"tl":600,"tw":600,"extra":0}))
  ck("business-weekend","0 ngày" in run("business",{"start":"2026-12-05","end":"2026-12-07"}))
  run("energy");page.locator("#more-field-watts").fill("1200");ck("stale-result",page.locator("#more-result").inner_text()=="" and page.locator("#more-copy").is_disabled())
  page.locator("#more-category").select_option("Văn bản");ck("category",page.locator("#more-tool option").count()==4)
  page.locator("#more-search").fill("Base64");ck("search",page.locator("#more-tool option").count()==1)
  page.locator("#more-search").fill("no-match-123");ck("empty-search",page.locator("#more-run").is_disabled())
  c.set_offline(True);page.reload(wait_until="domcontentloaded");page.locator('[data-tab="more"]').click()
  ck("offline-tools",page.locator("#more-tool option").count()==24)
  ck("persist-tally",run("tally",{"action":"show"})=="Số đếm: 7")
  ck("offline-calculation","161.000" in run("fuel"))
  ck("mobile-layout",page.evaluate("document.documentElement.scrollWidth<=innerWidth"))
  ck("no-js-errors",not errors)
  c.close();b.close()
finally:
 server.shutdown();server.server_close()
print(json.dumps({"status":"PASS","count":len(checks),"tools":24,"checks":checks,"scope":"Chrome mobile viewport, not physical iPhone"},ensure_ascii=True))
