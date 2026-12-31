const $=id=>document.getElementById(id), buttons=[...document.querySelectorAll('nav button')], c=document.querySelector('canvas').getContext('2d')
let db,d={id:Date.now(),name:'',txt:['','','']},n=0,rec,ctx,lock,interval,url,busy=false
const statusMsg=s=>$('state').textContent=s
const req=indexedDB.open('ghi-hop',1)
req.onupgradeneeded=()=>req.result.createObjectStore('items',{keyPath:'id'})
const store=()=>db.transaction('items','readwrite').objectStore('items')
function menu(){if(!db)return;
 let list=$('historyList')
 list.replaceChildren(new Option('Đã lưu',''))
 let r=store().openCursor(null,'prev')
 r.onsuccess=()=>{let cur=r.result;if(cur){let v=cur.value;list.add(new Option(v.name||new Date(v.id).toLocaleString('vi'),v.id));cur.continue()}}
}
function save(){if(!db)return
 try{let s=store();s.transaction.onabort=()=>statusMsg('Chưa lưu được. Hãy xuất tệp ngay.');s.put(d)}catch{statusMsg('Lỗi lưu. Hãy xuất tệp ngay.')}}
function tab(i){n=i;buttons.forEach((b,j)=>b.classList.toggle('on',i===j));$('editor').value=d.txt[n];$('editor').placeholder=['Ghi nhanh ý chính, quyết định hoặc việc cần làm…','Ghi âm hoặc nhập tệp để chép lời. Bạn cũng có thể dán văn bản tại đây.','Nhấn Tóm tắt để chọn các câu quan trọng.'][i]}
buttons.forEach((b,i)=>b.onclick=()=>tab(i))
function audioView(){if(url)URL.revokeObjectURL(url);$('player').hidden=!d.audio;if(d.audio)$('player').src=url=URL.createObjectURL(d.audio);else $('player').removeAttribute('src');$('trans').disabled=busy||!d.audio;$('sound').disabled=!d.audio}
function openItem(v){d=v||{id:Date.now(),name:'',txt:['','','']};$('titleBox').value=d.name;tab(0);audioView();$('timer').textContent='00:00:00';statusMsg('Tiếng Việt · Xử lý trên thiết bị');menu()}
req.onsuccess=()=>{db=req.result;openItem()}
req.onerror=()=>{tab(0);statusMsg('Không lưu tự động được. Hãy xuất tệp.');for(let id of ['add','historyList','del'])document.getElementById(id).disabled=true}
$('historyList').onchange=e=>{if(e.target.value){let r=store().get(+e.target.value);r.onsuccess=()=>openItem(r.result)}}
$('add').onclick=()=>openItem()
$('del').onclick=()=>{if(confirm('Xoá cả âm thanh và văn bản của bản này?')){store().delete(d.id);openItem()}}
$('editor').oninput=e=>{d.txt[n]=e.target.value;save()}
$('titleBox').oninput=e=>{d.name=e.target.value;save()}
$('titleBox').onchange=menu
function setBusy(v){busy=v;for(let id of ['add','historyList','del','upload','record','sum'])$(id).disabled=v;$('trans').disabled=v||!d.audio}
function wave(a){let data=new Uint8Array(128);a?.getByteFrequencyData(data);c.clearRect(0,0,1100,146);c.lineCap='round';c.lineWidth=7
for(let i=0;i<85;i++){let h=a?2+data[i]/4:3+52*Math.pow(Math.sin(i*.14),2)*(.25+.75*Math.abs(Math.cos(i*1.32)));c.strokeStyle=i%9===0?'#91b3fd':'#72e2ce';c.beginPath();c.moveTo(4+i*13,73-h);c.lineTo(4+i*13,73+h);c.stroke()}}
wave()
function finish(){clearInterval(interval);rec?.stream.getTracks().forEach(t=>t.stop());rec=null;ctx?.close();ctx=null;lock?.release();wave();$('label').textContent='Ghi âm';setBusy(false)}
function replaceOK(){return !d.audio||confirm('Thay âm thanh của bản này? Chọn Huỷ rồi bấm + Mới để giữ bản cũ.')}
$('record').onclick=async()=>{
 if(rec){$('record').disabled=true;rec.stop();return}
 if(!replaceOK())return
 setBusy(true);$('player').pause();let stream
 try{
 stream=await navigator.mediaDevices.getUserMedia({audio:true})
 rec=new MediaRecorder(stream);let parts=[],start=Date.now()
 rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
 rec.onstop=()=>{let blob=new Blob(parts,{type:rec.mimeType||parts[0]?.type||'audio/mp4'});finish();if(blob.size)accept(blob);else statusMsg('Không có âm thanh. Hãy thử lại.')}
 ctx=new AudioContext();let a=ctx.createAnalyser();a.fftSize=256;ctx.createMediaStreamSource(stream).connect(a)
 rec.start(5000);$('label').textContent='Dừng ghi';$('record').disabled=false;statusMsg('Đang ghi · Giữ màn hình sáng')
 interval=setInterval(()=>{wave(a);$('timer').textContent=new Date(Date.now()-start).toISOString().slice(11,19)},100)
 navigator.wakeLock?.request('screen').then(l=>{if(rec)lock=l;else l.release()}).catch(()=>{})
 }catch{stream?.getTracks().forEach(t=>t.stop());finish();statusMsg('Hãy cho phép mic trong Safari hoặc nhập tệp.')}}
$('upload').onclick=()=>{if(replaceOK())$('pick').click()}
$('pick').onchange=e=>{let f=e.target.files[0];if(f){if(!d.name)$('titleBox').value=d.name=f.name;accept(f)}e.target.value=''}
function accept(b){d.audio=b;save();menu();audioView();transcribe()}
const bytes=async p=>{let r=await fetch(p);if(!r.ok)throw Error(p);return r.arrayBuffer()}
async function transcribe(){
 if(!d.audio||busy)return
 if(d.txt[1]&&!confirm('Thay bản chép hiện tại?'))return
 setBusy(true);statusMsg('Đang đọc âm thanh…');let worker
 try{
 let ac=new OfflineAudioContext(1,1,16000),buf=await ac.decodeAudioData(await d.audio.arrayBuffer())
 let x=buf.getChannelData(0).slice();buf=null
 statusMsg('Đang mở TinyASR…')
 let [wasm,vad,...parts]=await Promise.all(['tinyasr.wasm','silero_vad.onnx0.bin','vi.tzf0.bin','vi.tzf1.bin','vi.tzf2.bin'].map(bytes))
 let model=await new Blob(parts).arrayBuffer();parts.length=0
 let file='vi.tzf',lines=[]
 await new Promise((resolve,reject)=>{
 worker=new Worker('worker.js');worker.onerror=reject
 worker.onmessage=({data:m})=>{
 if(m.type==='ready')worker.postMessage({type:'model',file,buf:model},[model])
 if(m.type==='loaded'){statusMsg('Đang chép lời…');worker.postMessage({type:'file',lang:'vi',file,x},[x.buffer])}
 if(m.type==='events')for(let ev of m.ev)lines.push(ev.words.map((w,i)=>(i&&!w.join?' ':'')+w.text).join(''))
 if(m.type==='progress')statusMsg('Đang chép · '+Math.round(m.done*100)+'%')
 if(m.type==='error')reject(Error(m.text))
 if(m.type==='filedone')resolve()}
 worker.postMessage({type:'init',wasm,vad},[wasm,vad])})
 let result=lines.join('\n').trim()
 if(result){d.txt[1]=result;save();tab(1);statusMsg('Đã chép lời · Hãy kiểm tra lại')}else statusMsg('Không nhận ra lời nói. Hãy nghe lại bản ghi.')
 }catch(e){console.error(e);statusMsg('Chưa chép được. Kiểm tra mạng hoặc thử tệp ngắn hơn.')}
 finally{worker?.terminate();setBusy(false)}}
$('trans').onclick=transcribe
function summary(text){
 let rows=text.split(/\n+|[.!?]\s+/).flatMap(s=>s.trim().match(/(?:\S+\s*){1,38}/g)||[])
 let freq=new Map(),words=s=>[...new Set(s.toLowerCase().match(/[\p{L}\d]{3,}/gu)||[])]
 rows.forEach(s=>words(s).forEach(w=>freq.set(w,(freq.get(w)||0)+1)))
 let ranked=rows.map((s,i)=>{let w=words(s);return {s:s.trim(),i,score:w.reduce((a,k)=>a+freq.get(k),0)/Math.sqrt(1+w.length)+(/thống nhất|quyết định|chốt|đồng ý|cần|phụ trách|hạn|sẽ |giao cho|trước ngày/i.test(s)?12:0)}})
 return ranked.sort((a,b)=>b.score-a.score).slice(0,Math.min(6,Math.ceil(rows.length*.5)+1)).sort((a,b)=>a.i-b.i).map(r=>'• '+r.s).join('\n\n')}
$('sum').onclick=()=>{let s=summary(d.txt.slice(0,2).join('\n'));if(!s)return statusMsg('Thêm ghi chú hoặc bản chép trước.');if(d.txt[2]&&!confirm('Tạo lại phần tóm tắt?'))return;d.txt[2]=s;save();tab(2);statusMsg('Đã chọn các câu nổi bật')}
function download(b,ext){let a=document.createElement('a');a.download=(d.name||'Ghi họp')+'.'+ext;a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('out').onclick=()=>download(new Blob(['\ufeff',d.name||'Ghi họp',...d.txt.map((t,i)=>'\n\n'+buttons[i].textContent+'\n'+t)],{type:'text/plain;charset=utf-8'}),'txt')
$('sound').onclick=()=>download(d.audio,d.audio.name?.split('.').pop()||(/webm/.test(d.audio.type)?'webm':'m4a'))
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')


