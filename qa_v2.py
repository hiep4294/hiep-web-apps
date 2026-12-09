import base64, functools, http.server, io, json, pathlib, re, struct, threading, wave
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).parent
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
checks=[]
def ck(n,v):
 assert v,n
 checks.append(n)
def wav_data():
 b=io.BytesIO()
 with wave.open(b,"wb") as f:
  f.setnchannels(1);f.setsampwidth(2);f.setframerate(8000);f.writeframes(b"\0\0"*8000)
 return b.getvalue()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel="chrome",headless=True,chromium_sandbox=True)
  c=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,accept_downloads=True)
  page=c.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto(url);page.wait_for_function("navigator.serviceWorker.controller!==null")
  page.locator('[data-tab="advanced"]').click()
  ck("advanced-count",page.locator("#advanced-tool option").count()==14)
  def run(tool,values=None):
   page.locator("#advanced-tool").select_option(tool)
   for k,v in (values or {}).items():
    f=page.locator("#advanced-field-"+k)
    if f.evaluate("e=>e.tagName")=="SELECT":f.select_option(v)
    else:f.fill(str(v))
   page.locator("#advanced-run").click()
   expect(page.locator("#advanced-result")).not_to_have_text("")
   return page.locator("#advanced-result").inner_text()
  cases=[
   ("timezone",{},["19:00","Asia/Ho_Chi_Minh"]),
   ("sort",{},["mục 1\nmục 2\nmục 10"]),
   ("case",{},["XIN CHÀO VIỆT NAM"]),
   ("csv",{},["Dòng: 3","Cột tối đa: 2","Bút, xanh"]),
   ("hex",{"text":"đ"},["c491"]),
   ("hash",{},["ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"]),
   ("html",{},["&lt;b&gt;","&amp;","&quot;"]),
   ("compare",{},["Khác nhau: 1 / 3","Dòng 2"]),
   ("replace",{},["X B X"]),
   ("choice",{"text":"Chỉ một"},["Chỉ một"]),
   ("calculator",{},["30"])
  ]
  for tool,vals,expected in cases:
   s=run(tool,vals);ck("advanced-"+tool,not s.startswith("Lỗi:") and all(x in s for x in expected))
  secret=run("password",{"length":32})
  ck("password-policy",len(secret)==32 and all(re.search(r,secret) for r in [r"[A-Z]",r"[a-z]",r"\d",r"[^A-Za-z0-9]"]) and page.locator("#advanced-copy").is_hidden())
  page.locator('[data-tab="more"]').click()
  ck("password-cleared",page.locator("#advanced-result").inner_text()=="")
  page.locator('[data-tab="advanced"]').click()
  ck("password-not-stored",page.evaluate("s=>!Object.values(localStorage).some(v=>v.includes(s))",secret))
  s=run("dice",{"count":20,"sides":6});a=list(map(int,re.findall(r"\d+",s)))
  ck("dice",len(a)==21 and all(1<=x<=6 for x in a[:-1]) and sum(a[:-1])==a[-1])
  s=run("shuffle",{"text":"A\nB\nC\nD\nE","groups":2})
  ck("shuffle-balanced",sorted(re.findall(r"\((\d+)\)",s))==["2","3"] and all(len(re.findall(r"\b"+x+r"\b",s))==1 for x in "ABCDE"))
  invalid=[("timezone",{"utc":"2026-02-30 12:00"}),("csv",{"text":'"abc'}),("hex",{"mode":"decode","text":"ff"}),("replace",{"find":""}),("choice",{"text":""}),("password",{"length":11}),("dice",{"count":0}),("shuffle",{"groups":6}),("calculator",{"text":"1/0"}),("calculator",{"text":"1 2"})]
  for i,(tool,v) in enumerate(invalid):
   ck("invalid-"+tool+"-"+str(i),run(tool,v).startswith("Lỗi:") and page.locator("#advanced-copy").is_disabled())
  ck("csv-quoted-newline", "Dòng: 2" in run("csv",{"text":'A,B\r\n"line\nnext","a""b"'}))
  ck("hex-roundtrip",run("hex",{"mode":"decode","text":"c4 91"})=="đ")
  ck("calc-precedence",run("calculator",{"text":"2+3*4-(-2)"})=="16")
  page.locator("#advanced-field-text").fill("1+1")
  ck("advanced-stale",page.locator("#advanced-result").inner_text()=="" and page.locator("#advanced-copy").is_disabled())
  page.locator('[data-tab="records"]').click()
  ck("records-count",page.locator("#records-tool option").count()==14)
  def select(tool):page.locator("#records-tool").select_option(tool)
  def fill(fields):
   for k,v in fields.items():
    f=page.locator("#records-field-"+k)
    if f.evaluate("e=>e.tagName")=="SELECT":f.select_option(str(v))
    else:f.fill(str(v))
  def add(tool,fields,expected):
   select(tool);fill(fields);page.locator("#records-save").click()
   expect(page.locator("#records-status")).to_have_text("Đã lưu trên thiết bị.")
   ck("record-"+tool,expected in page.locator("#records-summary").inner_text() and page.locator("#records-list li").count()>=1)
  add("cards",{"q":"2+2?","a":"4"},"1 thẻ")
  ck("flashcard-answer-hidden",page.locator("#records-list p").filter(has_text="Đáp án: 4").is_hidden())
  page.get_by_role("button",name="Hiện đáp án").click()
  ck("flashcard-reveal",page.locator("#records-list p").filter(has_text="Đáp án: 4").is_visible())
  add("habit",{"name":"Đọc","day":"2026-12-08"},"Đọc: 1 ngày")
  add("water",{"day":"2026-12-08","ml":250},"250 mL")
  add("grocery",{"name":"Bút","qty":3,"price":5000},"15.000 đ")
  add("stock",{"code":"A01","day":"2026-12-08","dir":"in","qty":10},"A01: 10")
  add("stock",{"code":"A01","day":"2026-12-08","dir":"out","qty":3},"A01: 7")
  add("reading",{"book":"Sách A","day":"2026-12-08","pages":10},"10")
  add("mileage",{"trip":"Đi làm","day":"2026-12-08","km":"12,5"},"12,5 km")
  add("maintenance",{"asset":"Máy A","day":"2026-12-08","work":"Thay dầu","next":"2027-12-08"},"Máy A:")
  add("warranty",{"item":"Máy B","until":"2027-12-08"},"Máy B:")
  add("subscription",{"name":"Dịch vụ","amount":1200000,"period":"year"},"100.000 đ")
  add("pantry",{"item":"Gạo","qty":2,"until":"2027-12-08"},"Gạo:")
  add("gift",{"name":"Quà A","plan":300000,"actual":250000},"50.000 đ")
  add("score",{"name":"A","points":-2},"A: -2")
  add("expense",{"day":"2026-12-08","dir":"in","category":"Lương","amount":100000},"100.000 đ")
  add("expense",{"day":"2026-12-08","dir":"out","category":"Ăn","amount":30000},"70.000 đ")
  # Validate stored record data, edit/delete, restore exact export.
  select("grocery");page.get_by_role("button",name="Sửa",exact=True).click();fill({"qty":4});page.locator("#records-save").click()
  expect(page.locator("#records-summary")).to_contain_text("20.000 đ");ck("record-edit",True)
  fill({"name":"Không hợp lệ","qty":0});page.locator("#records-save").click()
  expect(page.locator("#records-status")).to_contain_text("Lỗi:")
  ck("record-invalid-preserves",page.locator("#records-list li").count()==1)
  page.on("dialog",lambda d:d.accept())
  with page.expect_download() as d:page.locator("#records-export").click()
  export=pathlib.Path(d.value.path()).read_bytes();obj=json.loads(export);ck("record-backup-schema",obj["schema"]==1 and len(obj["records"])==14 and obj["records"]["grocery"][0]["values"]["qty"]==4)
  page.get_by_role("button",name="Xóa",exact=True).click();expect(page.locator("#records-list li")).to_have_count(0);ck("record-delete",True)
  page.locator("#records-import").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":export})
  expect(page.locator("#records-status")).to_contain_text("Đã phục hồi")
  ck("record-restore",page.locator("#records-list li").count()==1 and "20.000 đ" in page.locator("#records-summary").inner_text())
  old=page.evaluate("localStorage.getItem('hiep-records-v1')")
  page.locator("#records-import").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"schema":2}'})
  expect(page.locator("#records-status")).to_contain_text("Lỗi nhập:")
  ck("invalid-backup-no-overwrite",page.evaluate("localStorage.getItem('hiep-records-v1')")==old)
  page.reload(wait_until="domcontentloaded");page.locator('[data-tab="records"]').click();select("grocery")
  ck("record-persistence","20.000 đ" in page.locator("#records-summary").inner_text())
  page.locator('[data-tab="media"]').click()
  ck("media-count",page.locator("#media-tool option").count()==3)
  page.locator("#display-text").fill("HIEP <script>")
  page.locator("#display-size").fill("80")
  page.locator("#display-style").select_option("dark")
  ck("large-display",page.locator("#display-preview").inner_text()=="HIEP <script>" and page.locator("#display-preview").evaluate("e=>getComputedStyle(e).fontSize")=="80px" and "dark-display" in page.locator("#display-preview").get_attribute("class"))
  page.locator("#media-tool").select_option("audio")
  page.locator("#audio-file").set_input_files({"name":"test.wav","mimeType":"audio/wav","buffer":wav_data()})
  page.wait_for_function("document.getElementById('audio-player').readyState>=1")
  ck("audio-load",abs(page.locator("#audio-player").evaluate("e=>e.duration")-1)<0.05)
  page.locator("#audio-clear").click();ck("audio-clear",page.locator("#audio-player").get_attribute("src") is None)
  page.locator("#media-tool").select_option("compress")
  png=page.evaluate("""()=>{const c=document.createElement('canvas');c.width=1200;c.height=800;const g=c.getContext('2d');g.fillStyle='#123c58';g.fillRect(0,0,1200,800);return c.toDataURL('image/png').split(',')[1]}""")
  pic=base64.b64decode(png)
  page.locator("#compress-file").set_input_files({"name":"sample.png","mimeType":"image/png","buffer":pic})
  page.locator("#compress-size").select_option("800");page.locator("#compress-run").click()
  expect(page.locator("#compress-result")).to_be_visible()
  ck("compress-size","800 × 533 px" in page.locator("#compress-status").inner_text())
  jpeg=bytes(page.evaluate("""async()=>Array.from(new Uint8Array(await (await fetch(document.getElementById('compress-save').href)).arrayBuffer()))"""))
  ck("compress-jpeg",jpeg.startswith(b"\xff\xd8") and jpeg.endswith(b"\xff\xd9"))
  page.locator("#compress-quality").select_option("0.55")
  ck("compress-stale",page.locator("#compress-result").is_hidden())
  c.set_offline(True);page.reload(wait_until="domcontentloaded")
  page.locator('[data-tab="advanced"]').click();ck("offline-advanced",run("calculator",{"text":"7*8"})=="56")
  page.locator('[data-tab="records"]').click();select("grocery")
  ck("offline-records","20.000 đ" in page.locator("#records-summary").inner_text())
  page.locator('[data-tab="media"]').click()
  ck("offline-media",page.locator("#media-tool option").count()==3)
  ck("mobile-layout",page.evaluate("document.documentElement.scrollWidth<=innerWidth"))
  ck("no-js-errors",not errors)
  c.close();b.close()
finally:
 server.shutdown();server.server_close()
print(json.dumps({"status":"PASS","count":len(checks),"added":31,"checks":checks,"scope":"desktop Chrome mobile viewport; not real iPhone"},ensure_ascii=True))
