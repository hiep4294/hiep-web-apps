"use strict";
(()=>{
const $=id=>document.getElementById(id), key="hiep-records-v1", cap=200, maxBytes=1600000;
const nf=new Intl.NumberFormat("vi-VN",{maximumFractionDigits:4}), money=n=>nf.format(n)+" đ";
const fmt=n=>nf.format(n);
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
function days(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error("Ngày không hợp lệ.");const [y,m,d]=s.split("-").map(Number),t=new Date(Date.UTC(y,m-1,d));if(y<1900||y>2100||t.getUTCFullYear()!==y||t.getUTCMonth()!==m-1||t.getUTCDate()!==d)throw Error("Ngày không hợp lệ.");return t.getTime()/86400000}
const text=(id,label,limit=100,optional=false)=>({id,label,kind:"text",limit,optional});
const date=(id,label,optional=false)=>({id,label,kind:"date",optional});
const number=(id,label,min,max,integer=false,value=1)=>({id,label,kind:"number",min,max,integer,value});
const select=(id,label,options)=>({id,label,kind:"select",options});
const sum=(rows,id)=>rows.reduce((s,r)=>s+r.values[id],0);
const moneyField=(id,label,value=0)=>number(id,label,0,1e10,true,value);
function grouped(rows,id,value){const m=new Map();for(const r of rows){const k=r.values[id];m.set(k,(m.get(k)||0)+value(r.values))}return [...m].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([k,v])=>k+": "+fmt(v)).join("\n")}
const defs=[
 {id:"cards",title:"Thẻ hỏi đáp",desc:"Lưu câu hỏi và câu trả lời. Bấm hiện đáp án để tự kiểm tra.",fields:[text("q","Câu hỏi",250),text("a","Đáp án",500)],summary:r=>r.length+" thẻ"},
 {id:"habit",title:"Nhật ký thói quen",desc:"Ghi các ngày đã thực hiện. Đếm số ngày riêng biệt cho mỗi thói quen.",fields:[text("name","Thói quen"),date("day","Ngày thực hiện"),text("note","Ghi chú",200,true)],summary:r=>{const m=new Map();for(const x of r){const v=x.values;if(!m.has(v.name))m.set(v.name,new Set());m.get(v.name).add(v.day)}return [...m].slice(0,20).map(([n,s])=>n+": "+s.size+" ngày").join("\n")}},
 {id:"water",title:"Nhật ký nước uống",desc:"Ghi lượng nước đã uống, không phải mục tiêu hay tư vấn y tế.",fields:[date("day","Ngày"),number("ml","Thể tích (mL)",1,10000,true,250),text("note","Ghi chú",200,true)],summary:r=>"Hôm nay: "+fmt(sum(r.filter(x=>x.values.day===today()),"ml"))+" mL\nTất cả: "+fmt(sum(r,"ml"))+" mL"},
 {id:"grocery",title:"Giỏ hàng",desc:"Lập danh sách mua và tính tổng chi phí theo số lượng, đơn giá.",fields:[text("name","Tên hàng"),number("qty","Số lượng",.001,100000,false,1),number("price","Đơn giá (VND)",0,1e8,true,0),select("state","Trạng thái",[["need","Chưa mua"],["done","Đã mua"]])],summary:r=>"Tổng dự tính: "+money(r.reduce((a,b)=>a+Math.round(b.values.qty*b.values.price),0))+"\nChưa mua: "+r.filter(x=>x.values.state==="need").length+" mục"},
 {id:"stock",title:"Nhập xuất tồn",desc:"Nhật ký nhập/xuất theo mã hàng. Tồn âm cảnh báo thiếu dữ liệu nhập ban đầu.",fields:[text("code","Mã hàng"),date("day","Ngày"),select("dir","Giao dịch",[["in","Nhập"],["out","Xuất"]]),number("qty","Số lượng",.001,1e9,false),text("note","Ghi chú",200,true)],summary:r=>grouped(r,"code",v=>v.dir==="in"?v.qty:-v.qty)},
 {id:"reading",title:"Nhật ký đọc sách",desc:"Ghi số trang đọc mỗi lần và tổng số trang theo tên sách.",fields:[text("book","Tên sách"),date("day","Ngày"),number("pages","Số trang đã đọc",1,100000,true),text("note","Ghi chú",200,true)],summary:r=>"Tổng số trang: "+fmt(sum(r,"pages"))+"\n"+grouped(r,"book",v=>v.pages)},
 {id:"mileage",title:"Nhật ký quãng đường",desc:"Ghi quãng đường từng chuyến, không tự theo dõi GPS.",fields:[date("day","Ngày"),text("trip","Chuyến đi"),number("km","Quãng đường (km)",0,1e7,false),text("note","Ghi chú",200,true)],summary:r=>"Tổng: "+fmt(sum(r,"km"))+" km"},
 {id:"maintenance",title:"Nhật ký bảo trì",desc:"Theo dõi lần bảo trì đã làm và ngày dự kiến tiếp theo. Không tự gửi nhắc nhở nền.",fields:[text("asset","Tài sản / thiết bị"),date("day","Ngày thực hiện"),text("work","Nội dung",300),date("next","Ngày tiếp theo (tùy chọn)",true)],summary:r=>due(r,"asset","next")},
 {id:"warranty",title:"Theo dõi bảo hành",desc:"Ghi ngày hết bảo hành theo chứng từ, không tự xác định điều khoản bảo hành.",fields:[text("item","Sản phẩm"),date("bought","Ngày mua",true),date("until","Hết hạn"),text("note","Nơi mua / ghi chú",200,true)],summary:r=>due(r,"item","until")},
 {id:"subscription",title:"Chi phí định kỳ",desc:"Tính chi phí tương đương tháng/năm. Số tiền theo chu kỳ đã nhập, không tự gia hạn.",fields:[text("name","Dịch vụ"),moneyField("amount","Chi phí một kỳ (VND)"),select("period","Chu kỳ",[["month","Tháng"],["year","Năm"],["week","Tuần (52 kỳ/năm)"]]),date("next","Ngày thu tiếp (tùy chọn)",true)],summary:r=>{const y=r.reduce((a,x)=>a+x.values.amount*({month:12,year:1,week:52}[x.values.period]),0);return "Mỗi tháng (ước tính): "+money(Math.round(y/12))+"\nMỗi năm: "+money(y)}},
 {id:"pantry",title:"Theo dõi hạn dùng",desc:"Ghi ngày hạn sử dụng in trên bao bì. Thời gian còn lại không chứng minh thực phẩm an toàn.",fields:[text("item","Tên thực phẩm"),number("qty","Số lượng",.001,100000,false),date("until","Hạn dùng ghi trên bao bì"),text("note","Ghi chú",200,true)],summary:r=>due(r,"item","until")},
 {id:"gift",title:"Ngân sách quà tặng",desc:"So sánh dự toán và số tiền thực chi theo người nhận.",fields:[text("name","Người nhận / dịp"),moneyField("plan","Dự toán (VND)"),moneyField("actual","Thực chi (VND)"),text("note","Ghi chú",200,true)],summary:r=>"Dự toán: "+money(sum(r,"plan"))+"\nThực chi: "+money(sum(r,"actual"))+"\nCòn lại: "+money(sum(r,"plan")-sum(r,"actual"))},
 {id:"score",title:"Bảng điểm trò chơi",desc:"Cộng hoặc trừ điểm theo người chơi, xếp hạng theo tổng điểm.",fields:[text("name","Người chơi"),number("points","Điểm (+/-)",-1000000,1000000,true),text("note","Vòng / ghi chú",200,true)],summary:r=>grouped(r,"name",v=>v.points)},
 {id:"expense",title:"Sổ thu chi",desc:"Ghi thu và chi tại thiết bị; số dư chỉ dựa trên dữ liệu nhập, không kết nối ngân hàng.",fields:[date("day","Ngày"),select("dir","Loại",[["out","Chi"],["in","Thu"]]),text("category","Nhóm"),moneyField("amount","Số tiền (VND)"),text("note","Nội dung",200,true)],summary:r=>{const a=sum(r.filter(x=>x.values.dir==="in"),"amount"),b=sum(r.filter(x=>x.values.dir==="out"),"amount");return "Thu: "+money(a)+"\nChi: "+money(b)+"\nChênh lệch: "+money(a-b)}},
];
function due(rows,label,field){const t=days(today()),a=rows.filter(r=>r.values[field]).sort((a,b)=>a.values[field].localeCompare(b.values[field]));return a.slice(0,20).map(r=>{const d=days(r.values[field])-t;return r.values[label]+": "+(d<0?"quá "+(-d)+" ngày":d===0?"đến hạn hôm nay":"còn "+d+" ngày")}).join("\n")}
function validate(field,value,parse=false){
 if(field.kind==="number"){
  let n=value;if(parse){const s=String(value).trim();if(s.length>32||!/^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(s))throw Error("Số không hợp lệ.");n=Number(s.replace(",","."))}
  if(typeof n!=="number"||!Number.isFinite(n)||n<field.min||n>field.max||(field.integer&&!Number.isSafeInteger(n)))throw Error("Số ngoài giới hạn.");
  return n;
 }
 if(typeof value!=="string")throw Error("Dữ liệu không hợp lệ.");
 if(field.kind==="select"){if(!field.options.some(([k])=>k===value))throw Error("Lựa chọn không hợp lệ.");return value}
 if(field.kind==="date"){if(!value&&field.optional)return "";days(value);return value}
 const s=parse?value.trim():value;if(s.length>field.limit||(!field.optional&&!s.trim()))throw Error("Nội dung trống hoặc quá dài.");return s;
}
function blank(){return {schema:1,records:Object.fromEntries(defs.map(d=>[d.id,[]]))}}
function safeData(input){
 if(!input||typeof input!=="object"||Array.isArray(input)||input.schema!==1||Object.keys(input).length!==2||!input.records||typeof input.records!=="object"||Array.isArray(input.records))throw Error("Sai cấu trúc bản sao.");
 const keys=Object.keys(input.records);if(keys.length!==defs.length||keys.some(k=>!defs.some(d=>d.id===k)))throw Error("Sai danh mục sổ.");
 const out=blank();
 for(const d of defs){
  const a=input.records[d.id];if(!Array.isArray(a)||a.length>cap)throw Error("Số bản ghi vượt giới hạn: "+d.title);
  const ids=new Set();
  for(const r of a){
   if(!r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).length!==2||typeof r.id!=="string"||!/^[0-9a-f]{32}$/.test(r.id)||ids.has(r.id)||!r.values||typeof r.values!=="object"||Array.isArray(r.values)||Object.keys(r.values).length!==d.fields.length)throw Error("Bản ghi không hợp lệ: "+d.title);
   ids.add(r.id);const v={};for(const f of d.fields){if(!Object.hasOwn(r.values,f.id))throw Error("Thiếu trường dữ liệu.");v[f.id]=validate(f,r.values[f.id])}
   out.records[d.id].push({id:r.id,values:v});
  }
 }
 if(new TextEncoder().encode(JSON.stringify(out)).length>maxBytes)throw Error("Dữ liệu vượt giới hạn lưu trữ.");
 return out;
}
function uid(){return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("")}
let raw=null,data=blank(),ready=true,active=defs[0],edit=null;
const status=t=>$("records-status").textContent=t;
function load(){try{raw=localStorage.getItem(key);data=raw===null?blank():safeData(JSON.parse(raw));ready=true;return true}catch{ready=false;data=blank();status("Dữ liệu cũ lỗi hoặc không thể đọc. Không ghi đè. Có thể tải bản sao thô để phục hồi.");return false}}
function commit(next,expected=raw){
 if(!ready)throw Error("Lưu bị khóa để bảo toàn dữ liệu cũ.");
 const verified=safeData(next),serialized=JSON.stringify(verified);
 if(raw!==expected||localStorage.getItem(key)!==expected){load();edit=null;renderForm();renderList();throw Error("Dữ liệu đã thay đổi ở tab khác. Đã tải lại; hãy thực hiện lại.")}
 localStorage.setItem(key,serialized);
 raw=serialized;data=verified;
}
function withLock(fn){if(navigator.locks&&typeof navigator.locks.request==="function")return navigator.locks.request("hiep-records-v1-write",fn);return Promise.resolve().then(fn)}
function defaultValue(f){return f.kind==="date"?(f.optional?"":today()):f.kind==="select"?f.options[0][0]:f.kind==="number"?String(f.value):""}
function renderForm(values){
 const area=$("records-fields");area.replaceChildren();
 for(const f of active.fields){const l=document.createElement("label");l.textContent=f.label;let e;
  if(f.kind==="select"){e=document.createElement("select");e.replaceChildren(...f.options.map(([v,t])=>new Option(t,v)))}
  else if(f.kind==="text"&&f.limit>=250){e=document.createElement("textarea");e.rows=3;e.maxLength=f.limit}
  else{e=document.createElement("input");e.type=f.kind==="date"?"date":"text";if(f.kind==="number"){e.inputMode=f.integer?"numeric":"decimal";e.maxLength=32}else if(f.kind==="text")e.maxLength=f.limit}
  e.id="records-field-"+f.id;e.value=values?String(values[f.id]):defaultValue(f);l.append(e);area.append(l);
 }
 $("records-save").textContent=edit?"Cập nhật":"Thêm bản ghi";$("records-save").disabled=!ready;$("records-cancel").hidden=!edit;
}
function display(f,v){if(f.kind==="select")return f.options.find(a=>a[0]===v)?.[1]||"";if(f.kind==="number")return fmt(v);return v}
function renderList(){
 const rows=data.records[active.id],list=$("records-list");list.replaceChildren();
 $("records-summary").textContent=ready?("Số bản ghi: "+rows.length+" / "+cap+"\n"+(rows.length?active.summary(rows):"Chưa có dữ liệu.")):"Chưa thể đọc dữ liệu đã lưu.";
 for(const r of [...rows].reverse()){
  const li=document.createElement("li");li.className="record-card";li.dataset.record=r.id;
  const content=document.createElement("div");content.className="record-content";
  for(const f of active.fields){if(active.id==="cards"&&f.id==="a")continue;const p=document.createElement("p");p.textContent=f.label+": "+display(f,r.values[f.id]);content.append(p)}
  if(active.id==="cards"){const answer=document.createElement("p"),reveal=document.createElement("button");answer.textContent="Đáp án: "+r.values.a;answer.hidden=true;reveal.type="button";reveal.textContent="Hiện đáp án";reveal.onclick=()=>{answer.hidden=!answer.hidden;reveal.textContent=answer.hidden?"Hiện đáp án":"Ẩn đáp án"};content.append(reveal,answer)}
  const controls=document.createElement("div");controls.className="actions";
  const e=document.createElement("button");e.type="button";e.textContent="Sửa";e.disabled=!ready;e.onclick=()=>{edit=r.id;renderForm(r.values);status("Đang sửa bản ghi. Bấm Cập nhật để lưu.")};
  const del=document.createElement("button");del.type="button";del.textContent="Xóa";del.disabled=!ready;del.onclick=async()=>{const d=active.id,expected=raw;if(!confirm("Xóa bản ghi này?"))return;try{await withLock(()=>{const next=JSON.parse(JSON.stringify(data));next.records[d]=next.records[d].filter(x=>x.id!==r.id);commit(next,expected)});edit=null;renderForm();renderList();status("Đã xóa.")}catch(err){status("Lỗi: "+err.message)}};
  controls.append(e,del);li.append(content,controls);list.append(li);
 }
}
$("records-tool").replaceChildren(...defs.map(d=>new Option(d.title,d.id)));
$("records-tool").onchange=()=>{active=defs.find(d=>d.id===$("records-tool").value);edit=null;$("records-desc").textContent=active.desc;renderForm();renderList();if(ready)status("")};
$("records-cancel").onclick=()=>{edit=null;renderForm();status("Đã hủy sửa.")};
$("records-form").onsubmit=async e=>{
 e.preventDefault();if(!ready)return;
 const d=active,editing=edit,expected=raw,button=$("records-save");button.disabled=true;
 try{const v={};for(const f of d.fields){try{v[f.id]=validate(f,$("records-field-"+f.id).value,true)}catch(err){throw Error(f.label+": "+err.message)}}
  await withLock(()=>{const next=JSON.parse(JSON.stringify(data)),rows=next.records[d.id];if(editing){const i=rows.findIndex(r=>r.id===editing);if(i<0)throw Error("Bản ghi không còn tồn tại.");rows[i]={id:editing,values:v}}else{if(rows.length>=cap)throw Error("Đã đủ 200 bản ghi; sao lưu rồi xóa mục cũ.");rows.push({id:uid(),values:v})}commit(next,expected)});
  edit=null;renderForm();renderList();status("Đã lưu trên thiết bị.");
 }catch(err){status("Lỗi: "+err.message)}finally{button.disabled=!ready}
};
function download(content,name){const u=URL.createObjectURL(new Blob([content],{type:"application/json;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
$("records-export").onclick=()=>{try{const s=localStorage.getItem(key);if(!ready&&s!==null){download(s,"HIEP-records-recovery.json");status("Đã tải dữ liệu thô. Không chỉnh sửa dữ liệu gốc.");return}const d=s===null?blank():safeData(JSON.parse(s));download(JSON.stringify(d,null,2),"HIEP-records-"+today()+".json");status("Đã tạo bản sao JSON của 14 sổ.")}catch(err){status("Lỗi sao lưu: "+err.message)}};
$("records-import").onchange=async()=>{const input=$("records-import"),file=input.files[0],expected=raw;input.value="";if(!file)return;try{if(file.size>maxBytes*2)throw Error("Tệp sao lưu quá lớn.");const next=safeData(JSON.parse(await file.text()));const n=Object.values(next.records).reduce((s,a)=>s+a.length,0);if(!ready)throw Error("Dữ liệu gốc lỗi. Hãy tải bản sao thô và phục hồi thủ công trước khi nhập.");if(!confirm("Thay thế toàn bộ 14 sổ bằng bản sao "+n+" bản ghi? Hãy xuất bản sao hiện tại trước.")){status("Đã hủy nhập.");return}await withLock(()=>commit(next,expected));edit=null;renderForm();renderList();status("Đã phục hồi "+n+" bản ghi.")}catch(err){status("Lỗi nhập: "+err.message)}};
window.addEventListener("storage",e=>{if(e.key===key||e.key===null){edit=null;load();renderForm();renderList();status(ready?"Dữ liệu từ tab khác đã thay đổi; danh sách được cập nhật.":"Dữ liệu lưu trữ không đọc được.")}});
load();$("records-desc").textContent=active.desc;renderForm();renderList();
})();