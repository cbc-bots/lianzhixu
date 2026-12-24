const fs=require('fs')
for(let f of ['index.html','style.css','mobile.css','app.js','via.js','icons.js','sample.png']){
 let bytes=fs.readFileSync('../'+f)
 if(f==='index.html') bytes=bytes.toString().replace('<script src="app.js">','<script src="jsQR.js"></script><script src="mobile-app.js"></script><script src="app.js">').replace('<meta charset','<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; media-src blob:; frame-src \'none\'"><meta charset')
 if(f==='via.js')bytes=bytes.toString().replace('async function api(path, body)', 'async function webApi(path, body)').replace('$("#connection").textContent = t;', '$("#connection").textContent = pairLink ? t+" ›" : "连接电脑 ›";')
 if(f==='app.js')bytes=bytes.toString().replace('双端共享 · 共 ', '" + (pairLink?"双端共享":"本机记录")+" · 共 ').replace('在本机提取信息','在电脑端提取信息')
 if(f==='mobile.css')bytes=bytes.toString()+'\n#connection{cursor:pointer;color:#2059ea;font-size:13px;padding:12px 0}#connection:before{display:none} #connection:empty{display:none}'
 fs.writeFileSync('out/assets/'+f,bytes)
}
fs.copyFileSync('mobile-app.js','out/assets/mobile-app.js')
fs.copyFileSync('.tools/package/dist/jsQR.js','out/assets/jsQR.js')
fs.copyFileSync('.tools/package/LICENSE','out/assets/LICENSE-jsQR.txt')
fs.copyFileSync('../LICENSE-lucide.txt','out/assets/LICENSE-lucide.txt')
