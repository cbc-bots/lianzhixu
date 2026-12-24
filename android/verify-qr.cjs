const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true})
 p.setDefaultTimeout(4500)
 const url='http://192.168.1.20:5180/#'+'a'.repeat(48)
 const image=await require('qrcode').toDataURL(url,{width:240,margin:1})
 await p.route('https://appassets.androidplatform.net/**',r=>r.fulfill({path:path.resolve(__dirname,'out/assets',path.basename(r.request().url()))}))
 await p.goto('https://appassets.androidplatform.net/index.html')
 const decoded=await p.evaluate(async image=>{
 const img=new Image;img.src=image;await img.decode()
 const c=document.createElement('canvas');c.width=c.height=500;const ctx=c.getContext('2d')
 ctx.drawImage(img,0,0,500,500)
 return jsQR(ctx.getImageData(0,0,500,500).data,500,500).data
 },image)
 assert.equal(decoded,url)
 await p.addInitScript(()=>{window.LX={request(id,link,path){finishRequest(id,JSON.stringify({items:seed,logs:[],version:2}),'')}}})
 await p.reload()
 await p.getByText('连接电脑 ›').click()
 await p.fill('#address',decoded)
 await p.getByText('确认连接').click()
 await p.getByText('已同步 ›').waitFor()
 await p.getByText('已同步 ›').click()
 await p.getByText('切回本机',{exact:true}).click()
 await p.getByText('连接电脑 ›').waitFor()
 console.log('QR + mock bridge PASS')
 }finally{await b.close()}
})()

