const pairLink=localStorage.getItem('paired')
let counter=0, stream, scanning=false
const requests=new Map()
function finishRequest(id,data,error){
 const pending=requests.get(id)
 if(!pending)return
 requests.delete(id)
 if(error)return pending.reject(Error(error))
 try{pending.resolve(JSON.parse(data))}catch{pending.reject(Error('电脑响应格式错误'))}
}
async function callPC(link,path,body=''){
 let binary=body instanceof Blob
 if(binary)body=await new Promise((resolve,reject)=>{
 const reader=new FileReader()
 reader.onload=()=>resolve(reader.result.split(',')[1])
 reader.onerror=reject;reader.readAsDataURL(body)
 })
 return new Promise((resolve,reject)=>{
 const id=++counter
 requests.set(id,{resolve,reject})
 LX.request(id,link,path,body,binary)
 })
}
async function api(path,body){
 if(pairLink)return callPC(pairLink,path,body)
 if(path==='state')return JSON.parse(localStorage.getItem('phoneData'))||{items:seed,logs:[],version:1}
 if(path==='save'){
 const next=JSON.parse(body);next.version++
 localStorage.setItem('phoneData',JSON.stringify(next));return next
 }
 if(path==='ai')return {}
 throw Error('此功能需要先连接电脑')
}
function stopCamera(){
 scanning=false
 stream?.getTracks().forEach(t=>t.stop());stream=null
}
function pairPanel(){
 modal('电脑连接', '<p class="box">'+(pairLink?'当前使用电脑共享记录。切回本机后，电脑数据将留在电脑上。':'本机记录只保存在这台手机上。连接后切换到电脑共享工作区，不会合并本机记录。')+'</p><p>在同一可信 Wi-Fi 下打开电脑端「连接手机」，扫描二维码或粘贴配对链接。</p><video hidden autoplay playsinline style="width:100%;max-height:32vh"></video>'+btn('扫描电脑二维码','scanQR()','wifi','primary wide')+'<input id=address style="width:100%;margin:14px 0" type=password autocomplete=off placeholder="粘贴电脑端复制的完整链接"><p id=msg role=status></p><div class=actions>'+(pairLink?btn('切回本机','unpair()'):'')+btn('确认连接','linkPC()','','primary')+'</div>')
}
function unpair(){localStorage.removeItem('paired');location.reload()}
async function linkPC(){
 const address=$('#address').value.trim()
 const msg=$('#msg')
 if(!/^http:\/\/[\d.]+:\d+\/#[a-f0-9]{48}$/.test(address)){msg.textContent='请粘贴完整配对链接或重新扫码';return}
 msg.textContent='连接中…'
 try{
 const d=await callPC(address,'state')
 if(!d?.items)throw Error('请先打开电脑工作台')
 if(!msg.isConnected)return
 localStorage.setItem('paired',address);location.reload()
 }catch{msg.textContent='连接失败，请检查 Wi-Fi 并在电脑端重新生成配对码。'}
}
async function scanQR(){
 if(scanning)return
 const v=$('video'),msg=$('#msg')
 scanning=true
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:960}},audio:false})
 if(!scanning||!v.isConnected){stopCamera();return}
 v.hidden=false;v.srcObject=stream;await v.play()
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 const tick=()=>{
 if(!scanning||!v.isConnected)return
 const size=Math.min(v.videoWidth,v.videoHeight)
 if(size){
 canvas.width=canvas.height=500
 ctx.drawImage(v,(v.videoWidth-size)/2,(v.videoHeight-size)/2,size,size,0,0,500,500)
 const result=jsQR(ctx.getImageData(0,0,500,500).data,500,500)
 if(result){stopCamera();v.hidden=true;$('#address').value=result.data;linkPC();return}
 }
 setTimeout(tick,200)
 }
 tick()
 }catch{stopCamera();v.hidden=true;msg.textContent='相机不可用，请粘贴配对链接。'}
}
function goBack(){
 if(dlg.open){dlg.close();return true}
 if(page!==0){go(0);return true}
 return false
}
window.addEventListener('DOMContentLoaded',()=>{
 $('#connection').onclick=pairPanel
 dlg.addEventListener('close',stopCamera)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()})
 if(!pairLink){
 const baseCreate=create
 create=(...args)=>{
 baseCreate(...args)
 $('.sources').innerHTML=btn('导入 TXT / CSV',"document.getElementById('doc').click()",'file-text')+btn('连接电脑','pairPanel()','wifi')
 $('#doc').accept='.txt,.md,.csv'
 const captions=$('#intake').querySelectorAll('.caption')
 captions[0].textContent='输入业务描述或导入一条记录，确认后保存到本机。'
 captions[1].textContent='截图、录音、Excel 与 AI 提取需连接电脑。'
 $('#hint').textContent='当前为本机模式，采用关键词提取。'
 $('#intake .row button').remove()
 }
 }
})
