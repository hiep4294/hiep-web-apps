"use strict";
(()=>{
const $=id=>document.getElementById(id), defs=[];
const txt=(id,label,value="",max=50000)=>({id,label,value,kind:"text",max});
const num=(id,label,value,min,max)=>({id,label,value:String(value),kind:"number",min,max});
const sel=(id,label,options)=>({id,label,value:options[0][0],kind:"select",options});
const add=(id,title,desc,fields,run,sensitive=false)=>defs.push({id,title,desc,fields,run,sensitive});
const lines=s=>s.split(/\r\n|\r|\n/), nonempty=s=>lines(s).map(x=>x.trim()).filter(Boolean);
const mode=sel("mode","Thao tác",[["encode","Mã hóa"],["decode","Giải mã"]]);
function randomInt(n){if(!Number.isInteger(n)||n<1||n>1000000)throw Error("Giới hạn ngẫu nhiên không hợp lệ.");if(!globalThis.crypto?.getRandomValues)throw Error("Trình duyệt thiếu bộ sinh ngẫu nhiên an toàn.");const a=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n}
function shuffled(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function parseCSV(s){
 if(!s.length)return [];
 let rows=[],row=[],value="",state=0;
 const cell=()=>{if(row.length>=100)throw Error("CSV tối đa 100 cột.");row.push(value);value="";state=0};
 const end=()=>{cell();if(rows.length>=2000)throw Error("CSV tối đa 2.000 dòng.");rows.push(row);row=[]};
 for(let i=0;i<s.length;i++){const c=s[i];
  if(state===2){if(c==='"'){if(s[i+1]==='"'){value+='"';i++}else state=3}else value+=c;continue}
  if(c===","){cell();continue}
  if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;end();continue}
  if(state===3)throw Error("Ký tự sau dấu ngoặc kép đóng không hợp lệ.");
  if(c==='"'){if(state!==0)throw Error("Dấu ngoặc kép không hợp lệ.");state=2;continue}
  value+=c;state=1;
 }
 if(state===2)throw Error("CSV thiếu dấu ngoặc kép đóng.");
 if(state!==0||row.length||!/\r?\n$|\r$/.test(s))end();
 return rows;
}
const zones=[["Asia/Ho_Chi_Minh","Việt Nam"],["Asia/Tokyo","Tokyo"],["Asia/Singapore","Singapore"],["Asia/Kolkata","Ấn Độ"],["Europe/London","London"],["Europe/Paris","Paris"],["America/New_York","New York"],["America/Los_Angeles","Los Angeles"],["Australia/Sydney","Sydney"],["UTC","UTC"]];
add("timezone","Đổi múi giờ","Nhập ngày giờ UTC; chuyển sang múi giờ đích, có xét giờ mùa hè theo dữ liệu trình duyệt.",[txt("utc","Ngày giờ UTC (YYYY-MM-DD HH:mm)","2026-12-08 12:00",16),sel("zone","Múi giờ đích",zones)],v=>{const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(v.utc.trim());if(!m)throw Error("Định dạng ngày giờ không hợp lệ.");const [y,mo,d,h,mi]=m.slice(1).map(Number),t=new Date(Date.UTC(y,mo-1,d,h,mi));if(y<1900||y>2100||t.getUTCFullYear()!==y||t.getUTCMonth()!==mo-1||t.getUTCDate()!==d||t.getUTCHours()!==h||t.getUTCMinutes()!==mi)throw Error("Ngày giờ không hợp lệ.");return new Intl.DateTimeFormat("vi-VN",{timeZone:v.zone,dateStyle:"medium",timeStyle:"short",hourCycle:"h23"}).format(t)+"\n"+v.zone});
add("sort","Sắp xếp dòng","Sắp xếp tự nhiên theo tiếng Việt, không phân biệt hoa/thường. Giữ dòng trống.",[sel("dir","Thứ tự",[["asc","Tăng dần"],["desc","Giảm dần"]]),txt("text","Văn bản","mục 10\nmục 2\nmục 1")],v=>{const c=new Intl.Collator("vi",{numeric:true,sensitivity:"base"});return lines(v.text).sort((a,b)=>(v.dir==="asc"?1:-1)*c.compare(a,b)).join("\n")});
add("case","Đổi kiểu chữ","Xử lý Unicode; viết hoa đầu từ dựa trên khoảng trắng.",[sel("mode","Kiểu chữ",[["upper","CHỮ HOA"],["lower","chữ thường"],["title","Viết Hoa Đầu Từ"]]),txt("text","Văn bản","xin chào Việt Nam")],v=>v.mode==="upper"?v.text.toLocaleUpperCase("vi"):v.mode==="lower"?v.text.toLocaleLowerCase("vi"):v.text.toLocaleLowerCase("vi").replace(/(^|\s)(\S)/gu,(_,a,b)=>a+b.toLocaleUpperCase("vi")));
add("csv","Xem CSV","CSV dấu phẩy, hỗ trợ ô có ngoặc kép, xuống dòng và dấu phẩy. Hiển thị 50 dòng đầu dưới dạng bảng văn bản.",[txt("text","CSV","Tên,Giá\n\"Bút, xanh\",5000\nVở,10000")],v=>{const r=parseCSV(v.text.replace(/^\uFEFF/,""));const cols=Math.max(0,...r.map(x=>x.length));return "Dòng: "+r.length+" · Cột tối đa: "+cols+"\n"+r.slice(0,50).map((a,i)=>(i+1)+" | "+a.map(x=>JSON.stringify(x)).join(" | ")).join("\n")+(r.length>50?"\n… chỉ xem 50 dòng đầu.":"")});
add("hex","UTF-8 ↔ Hex","Mã hóa văn bản UTF-8 hoặc giải mã chuỗi hex. Không phải mã hóa bảo mật.",[mode,txt("text","Văn bản / hex","Việt Nam")],v=>{if(v.mode==="encode")return [...new TextEncoder().encode(v.text)].map(x=>x.toString(16).padStart(2,"0")).join("");const s=v.text.replace(/\s/g,"");if(!/^(?:[0-9a-fA-F]{2})*$/.test(s))throw Error("Hex phải gồm các cặp ký tự 0–9, A–F.");return new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16)))});
add("hash","SHA-256 văn bản","Tính băm SHA-256 UTF-8 tại máy. Không dùng để lưu mật khẩu.",[txt("text","Văn bản","abc")],async v=>{if(!crypto?.subtle)throw Error("Cần HTTPS để tính SHA-256.");const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v.text));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")});
add("html","Thoát ký tự HTML","Biến &, <, >, dấu ngoặc kép và nháy đơn thành entity. Chỉ dùng cho ngữ cảnh văn bản HTML.",[txt("text","Văn bản","<b>Việt Nam & \"A\"</b>")],v=>v.text.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]));
add("compare","So sánh dòng","So sánh đúng vị trí, không phải thuật toán diff. Chỉ liệt kê tối đa 200 dòng khác nhau.",[txt("a","Văn bản A","A\nB\nC"),txt("b","Văn bản B","A\nX\nC")],v=>{const a=lines(v.a),b=lines(v.b),n=Math.max(a.length,b.length);if(n>5000)throw Error("Tối đa 5.000 dòng mỗi bên.");let dif=0,out=[];for(let i=0;i<n;i++)if(a[i]!==b[i]){dif++;if(out.length<200)out.push("Dòng "+(i+1)+": "+JSON.stringify(a[i]??"(không có)")+" → "+JSON.stringify(b[i]??"(không có)"))}return "Khác nhau: "+dif+" / "+n+" dòng\n"+out.join("\n")+(dif>200?"\n… còn "+(dif-200)+" dòng khác.":"")});
add("replace","Tìm và thay thế","Thay toàn bộ chuỗi nguyên văn, không dùng biểu thức chính quy; phân biệt hoa/thường.",[txt("text","Văn bản","A B A"),txt("find","Tìm","A",1000),txt("with","Thay bằng","X",1000)],v=>{if(!v.find)throw Error("Chuỗi tìm không được rỗng.");const a=v.text.split(v.find);if(a.length>50001||(a.length-1)*v.with.length+a.reduce((s,x)=>s+x.length,0)>200000)throw Error("Kết quả quá dài.");return a.join(v.with)});
add("choice","Chọn ngẫu nhiên","Một mục mỗi dòng; dòng trùng được tính như nhiều lượt.",[txt("text","Danh sách","Cơm\nBún\nPhở")],v=>{const a=nonempty(v.text);if(!a.length||a.length>2000)throw Error("Cần 1–2.000 mục.");return a[randomInt(a.length)]});
add("password","Tạo mật khẩu mạnh","12–128 ký tự, đủ chữ hoa, thường, số và ký hiệu. Tạo bằng Web Crypto; không lưu, không tự sao chép. Xóa kết quả khi rời ứng dụng.",[num("length","Độ dài",20,12,128)],v=>{const groups=["ABCDEFGHJKLMNPQRSTUVWXYZ","abcdefghijkmnopqrstuvwxyz","23456789","!@#$%&*+-_=?"],chars=groups.join("");for(let n=0;n<10000;n++){let s="";for(let i=0;i<v.length;i++)s+=chars[randomInt(chars.length)];if(groups.every(g=>[...s].some(c=>g.includes(c))))return s}throw Error("Không tạo được mật khẩu.");},true);
add("dice","Tung xúc xắc","Mô phỏng xúc xắc ngẫu nhiên cho trò chơi, không phục vụ đặt cược.",[num("count","Số viên",2,1,100),num("sides","Số mặt",6,2,1000)],v=>{const a=Array.from({length:v.count},()=>randomInt(v.sides)+1);return "Kết quả: "+a.join(", ")+"\nTổng: "+a.reduce((s,x)=>s+x,0)});
add("shuffle","Chia nhóm","Chia danh sách ngẫu nhiên thành các nhóm cân bằng về số người. Mỗi dòng là một người.",[txt("text","Danh sách","An\nBình\nChi\nDũng\nHà"),num("groups","Số nhóm",2,1,100)],v=>{const a=nonempty(v.text);if(!a.length||a.length>1000||v.groups>a.length)throw Error("Số người hoặc nhóm không hợp lệ.");const g=Array.from({length:v.groups},()=>[]);shuffled(a).forEach((x,i)=>g[i%g.length].push(x));return g.map((x,i)=>"Nhóm "+(i+1)+" ("+x.length+"): "+x.join(", ")).join("\n")});
function calculator(raw){
 if(/\d\s+[\d.]|\.\s+\d/.test(raw))throw Error("Không chèn khoảng trắng vào số.");const s=raw.replace(/\s/g,"").replace(/,/g,".");if(!s||s.length>160)throw Error("Biểu thức phải có 1–160 ký tự.");
 const tokens=s.match(/\d+(?:\.\d*)?|\.\d+|[()+\-*/]/g)||[];
 if(tokens.join("")!==s||tokens.length>150)throw Error("Chỉ dùng số, +, -, *, /, ngoặc.");
 let i=0,depth=0;
 function guard(v){if(!Number.isFinite(v)||Math.abs(v)>1e15)throw Error("Kết quả ngoài giới hạn.");return v}
 function atom(){if(++depth>40)throw Error("Biểu thức quá sâu.");try{const t=tokens[i++];if(t==="+")return atom();if(t==="-")return guard(-atom());if(t==="("){const v=expr();if(tokens[i++]!==")")throw Error("Thiếu ngoặc đóng.");return v}if(!t||!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t))throw Error("Thiếu số hoặc toán hạng.");return guard(Number(t))}finally{depth--}}
 function term(){let v=atom();while(tokens[i]==="*"||tokens[i]==="/"){const op=tokens[i++],b=atom();if(op==="/"&&b===0)throw Error("Không chia cho 0.");v=guard(op==="*"?v*b:v/b)}return v}
 function expr(){let v=term();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],b=term();v=guard(op==="+"?v+b:v-b)}return v}
 const v=expr();if(i!==tokens.length)throw Error("Biểu thức không hợp lệ.");return String(Number(v.toPrecision(14)));
}
add("calculator","Máy tính biểu thức","Phép cộng, trừ, nhân, chia và ngoặc; thứ tự ưu tiên chuẩn. Không thực thi mã.",[txt("text","Biểu thức","(12+8)*3/2",160)],v=>calculator(v.text));
const select=$("advanced-tool"),form=$("advanced-form"),fields=$("advanced-fields"),result=$("advanced-result"),copy=$("advanced-copy");
let epoch=0,current=null,valid=false;
function clear(){epoch++;valid=false;result.textContent="";copy.disabled=true;$("advanced-status").textContent="";}
function render(){clear();fields.replaceChildren();current=defs.find(d=>d.id===select.value);$("advanced-description").textContent=current?.desc||"";if(!current)return;for(const f of current.fields){const label=document.createElement("label");label.textContent=f.label;let e;if(f.kind==="select"){e=document.createElement("select");e.replaceChildren(...f.options.map(([v,t])=>new Option(t,v)))}else if(f.kind==="number"){e=document.createElement("input");e.type="number";e.inputMode="numeric";e.min=f.min;e.max=f.max;e.step=1}else{e=document.createElement("textarea");e.rows=f.max<=160?2:4;e.maxLength=f.max}e.id="advanced-field-"+f.id;e.value=f.value;label.append(e);fields.append(label);e.addEventListener("input",clear);e.addEventListener("change",clear)}copy.hidden=current.sensitive;}
select.replaceChildren(...defs.map(d=>new Option(d.title,d.id)));select.onchange=render;
form.onsubmit=async e=>{e.preventDefault();clear();const token=epoch,tool=current;if(!tool)return;try{const v={};for(const f of tool.fields){const s=$("advanced-field-"+f.id).value;if(f.kind==="number"){const n=Number(s);if(!s.trim()||!Number.isSafeInteger(n)||n<f.min||n>f.max)throw Error(f.label+": số ngoài giới hạn.");v[f.id]=n}else if(f.kind==="text"){if(s.length>f.max)throw Error("Văn bản quá dài.");v[f.id]=s}else{if(!f.options.some(a=>a[0]===s))throw Error("Lựa chọn không hợp lệ.");v[f.id]=s}}const out=String(await tool.run(v));if(token!==epoch)return;if(out.length>250000)throw Error("Kết quả quá dài.");result.textContent=out;valid=true;copy.disabled=tool.sensitive;}catch(err){if(token===epoch)result.textContent="Lỗi: "+(err.message||"Không xử lý được.")}};
copy.onclick=async()=>{if(!valid||current?.sensitive)return;const token=epoch;try{await navigator.clipboard.writeText(result.textContent);if(token===epoch)$("advanced-status").textContent="Đã sao chép."}catch{if(token===epoch)$("advanced-status").textContent="Chọn kết quả và sao chép thủ công."}};
function clearSecret(){if(current?.sensitive)clear()}
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearSecret()});window.addEventListener("pagehide",clearSecret);for(const t of document.querySelectorAll("[data-tab]"))t.addEventListener("click",()=>{if(t.dataset.tab!=="advanced")clearSecret()});
$("advanced-count").textContent=String(defs.length);render();
})();