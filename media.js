"use strict";
(()=>{
const $=id=>document.getElementById(id);
let audioUrl=null,imageUrl=null,outputUrl=null,epoch=0,imageFile=null,busy=false;
function revoke(u){if(u)URL.revokeObjectURL(u)}
function showTool(){const id=$("media-tool").value;for(const k of ["display","audio","compress"])$("media-"+k).hidden=k!==id}
$("media-tool").onchange=showTool;
function textPreview(){const n=Number($("display-size").value);$("display-preview").style.fontSize=Math.max(24,Math.min(120,n))+"px";$("display-preview").textContent=$("display-text").value||"Nội dung hiển thị";$("display-size-label").textContent=n+" px"}
$("display-text").oninput=textPreview;$("display-size").oninput=textPreview;
$("display-style").onchange=()=>{$("display-preview").classList.toggle("dark-display",$("display-style").value==="dark")};
function audioClear(){const a=$("audio-player");a.pause();a.removeAttribute("src");a.load();revoke(audioUrl);audioUrl=null;$("audio-status").textContent=""}
$("audio-file").onchange=()=>{const file=$("audio-file").files[0];$("audio-file").value="";if(!file)return;audioClear();if(!file.size||file.size>150*1024*1024||(!file.type.startsWith("audio/")&&!/\.(mp3|m4a|wav|aac|ogg|flac)$/i.test(file.name))){$("audio-status").textContent="Tệp âm thanh không hợp lệ hoặc lớn hơn 150 MB.";return}audioUrl=URL.createObjectURL(file);$("audio-player").src=audioUrl;$("audio-status").textContent="Đã chọn: "+file.name};
$("audio-player").addEventListener("error",()=>{if(audioUrl)$("audio-status").textContent="Định dạng không phát được trên trình duyệt này."});
$("audio-clear").onclick=audioClear;
function resetOutput(){epoch++;revoke(outputUrl);outputUrl=null;$("compress-save").removeAttribute("href");$("compress-result").hidden=true;$("compress-status").textContent=""}
function clearImage(){resetOutput();revoke(imageUrl);imageUrl=null;imageFile=null;$("compress-preview").removeAttribute("src");$("compress-preview").hidden=true;$("compress-run").disabled=true}
$("compress-file").onchange=()=>{const f=$("compress-file").files[0];$("compress-file").value="";if(!f)return;clearImage();if(!["image/jpeg","image/png","image/webp"].includes(f.type)||!f.size||f.size>20*1024*1024){$("compress-status").textContent="Chọn ảnh JPEG, PNG hoặc WebP không quá 20 MB.";return}imageFile=f;imageUrl=URL.createObjectURL(f);$("compress-preview").src=imageUrl;$("compress-preview").hidden=false;$("compress-run").disabled=busy;$("compress-status").textContent="Ảnh nguồn: "+f.name};
for(const id of ["compress-size","compress-quality"])$(id).onchange=resetOutput;
$("compress-clear").onclick=clearImage;
$("compress-run").onclick=async()=>{
 if(!imageFile||busy)return;
 resetOutput();const token=epoch,source=imageFile,url=imageUrl,size=Number($("compress-size").value),q=Number($("compress-quality").value);busy=true;$("compress-run").disabled=true;
 let canvas=null;
 try{if(![800,1280,1800,2400].includes(size)||![.55,.75,.9].includes(q))throw Error("Thông số không hợp lệ.");const im=new Image();im.src=url;await im.decode();if(token!==epoch)return;if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>50e6)throw Error("Ảnh không đọc được hoặc vượt 50 megapixel.");const scale=Math.min(1,size/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.max(1,Math.round(im.naturalWidth*scale)),h=Math.max(1,Math.round(im.naturalHeight*scale));
 canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const g=canvas.getContext("2d",{alpha:false});if(!g)throw Error("Không có bộ xử lý ảnh.");g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(im,0,0,w,h);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Không mã hóa được JPEG.")),"image/jpeg",q));if(token!==epoch)return;if(blob.type!=="image/jpeg")throw Error("Không hỗ trợ mã hóa JPEG.");outputUrl=URL.createObjectURL(blob);const a=$("compress-save");a.href=outputUrl;a.download="HIEP-compressed.jpg";$("compress-result").hidden=false;const n=x=>(x/1024).toFixed(1)+" KB";$("compress-status").textContent=w+" × "+h+" px · "+n(source.size)+" → "+n(blob.size)+(blob.size>=source.size?" (không nhỏ hơn ảnh gốc)":" (giảm "+((1-blob.size/source.size)*100).toFixed(1)+"%)");
 }catch(err){if(token===epoch)$("compress-status").textContent="Lỗi: "+err.message}finally{if(canvas)canvas.width=canvas.height=1;busy=false;$("compress-run").disabled=!imageFile}
};
showTool();textPreview();
})();