import contextlib, functools, hashlib, http.server, json, pathlib, re, tempfile, threading
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).parent
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/"
results=[]
def check(name,condition):
    assert condition,name
    results.append(name)
try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,chromium_sandbox=True)
    ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,accept_downloads=True)
    page=ctx.new_page()
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(url)
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    check("service-worker",page.locator("#offline-state").inner_text().startswith("Đã tải"))
    check("mobile-layout",page.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    png=page.evaluate("""()=>{const c=document.createElement('canvas');c.width=80;c.height=120;const g=c.getContext('2d');g.fillStyle='#123c58';g.fillRect(0,0,80,120);return c.toDataURL('image/png').split(',')[1]}""")
    import base64
    pic=base64.b64decode(png)
    page.locator("#photos").set_input_files([{"name":"a.png","mimeType":"image/png","buffer":pic},{"name":"b.png","mimeType":"image/png","buffer":pic}])
    check("two-images",page.locator("#photos-list li").count()==2)
    page.get_by_role("button",name="Chuyển xuống 1",exact=True).click()
    check("reorder","b.png" in page.locator("#photos-list li").first.inner_text())
    page.locator("#make-pdf").click()
    page.wait_for_function("!document.getElementById('pdf-result').hidden")
    data=page.evaluate("""async()=>Array.from(new Uint8Array(await (await fetch(document.getElementById('pdf-download').href)).arrayBuffer()))""")
    pdf=bytes(data)
    check("pdf-header",pdf.startswith(b"%PDF-1.4") and b"/Count 2" in pdf and b"/DCTDecode" in pdf)
    xref=int(re.search(rb"startxref\n(\d+)",pdf).group(1))
    check("pdf-xref",pdf[xref:xref+4]==b"xref")
    lines=pdf[xref:].splitlines();n=int(lines[1].split()[1])
    for i,line in enumerate(lines[3:2+n],1):
        off=int(line[:10]);assert pdf[off:].startswith(f"{i} 0 obj".encode()),i
    check("pdf-object-offsets",n==9)
    # Independent parser when available.
    try:
        import pypdf,io
        reader=pypdf.PdfReader(io.BytesIO(pdf));check("pdf-parser",len(reader.pages)==2)
    except ImportError: pass
    page.locator("#paper").select_option("Letter")
    check("stale-output-hidden",page.locator("#pdf-result").is_hidden())
    page.locator('[data-tab="bill"]').click();page.locator("#bill-total").fill("100");page.locator("#bill-people").fill("3");page.locator("#bill-calc").click()
    check("bill-rounding","34" in page.locator("#bill-result").inner_text() and "33" in page.locator("#bill-result").inner_text())
    page.locator("#bill-people").fill("0");page.locator("#bill-calc").click();check("invalid-bill","không hợp lệ" in page.locator("#bill-result").inner_text())
    page.locator('[data-tab="unit"]').click();page.locator("#unit-type").select_option("temperature");page.locator("#unit-value").fill("32");page.locator("#unit-from").select_option("°F");page.locator("#unit-to").select_option("°C");page.locator("#unit-calc").click();check("temperature",page.locator("#unit-result").inner_text()=="0 °C")
    page.locator("#unit-value").fill("-500");page.locator("#unit-calc").click();check("absolute-zero","độ không tuyệt đối" in page.locator("#unit-result").inner_text())
    page.locator('[data-tab="notes"]').click();page.locator("#note-body").fill("HIEP test <script>");page.locator("#note-save").click()
    page.locator('[data-tab="check"]').click();page.locator("#check-text").fill("Test local");page.locator("#check-form button").click();page.locator("#check-list input").check()
    page.locator('[data-tab="timer"]').click();page.locator("#timer-min").fill("0");page.locator("#timer-sec").fill("1");page.locator("#timer-start").click();page.wait_for_function("document.getElementById('timer-display').textContent==='00:00'")
    check("timer-complete","hết giờ" in page.locator("#timer-status").inner_text())
    ctx.set_offline(True);page.reload(wait_until="domcontentloaded")
    check("offline-reload",page.locator("header strong").inner_text()=="HIEP Apps")
    page.locator('[data-tab="notes"]').click();check("note-persistence",page.locator("#note-body").input_value()=="HIEP test <script>")
    page.locator('[data-tab="check"]').click();check("check-persistence",page.locator("#check-list input").is_checked())
    check("no-js-errors",not errors)
    ctx.close();browser.close()
 finally_dummy=0
finally:
 server.shutdown();server.server_close()
print(json.dumps({"status":"PASS","browser":"Chrome mobile viewport; not physical iPhone","checks":results,"count":len(results)},ensure_ascii=True))
