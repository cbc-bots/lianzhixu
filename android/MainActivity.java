package cn.lianzhixu.mobile;

import android.app.Activity;
import android.os.Bundle;
import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    static final String ROOT="https://appassets.androidplatform.net/";
    WebView web;
    PermissionRequest permission;
    ValueCallback<Uri[]> file;
    final ExecutorService pool=Executors.newFixedThreadPool(2);

    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().setStatusBarColor(0xff1646bd);
        web=new WebView(this);
        setContentView(web);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                String link=req.getUrl().toString();
                if(link.startsWith(ROOT)){
                    String name=link.substring(ROOT.length());
                    if(name.matches("[a-zA-Z0-9-]+\\.(html|js|css|png)")){
                        String type=name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":name.endsWith(".png")?"image/png":"text/html";
                        try{return new WebResourceResponse(type,"UTF-8",getAssets().open(name));}
                        catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r){
                if(!"https://appassets.androidplatform.net".equals(r.getOrigin().toString().replaceFirst("/$",""))||permission!=null||r.getResources().length!=1){r.deny();return;}
                String resource=r.getResources()[0];
                String p;
                if(resource.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE))p=Manifest.permission.CAMERA;
                else if(resource.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE))p=Manifest.permission.RECORD_AUDIO;
                else {r.deny();return;}
                if(checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED)r.grant(r.getResources());
                else {permission=r;requestPermissions(new String[]{p},7);}
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){if(permission==r)permission=null;}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(file!=null)file.onReceiveValue(null);
                file=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                String[] types=params.getAcceptTypes();
                i.setType(types.length==1&&types[0].contains("/")?types[0]:"*/*");
                try{startActivityForResult(i,8);}catch(Exception e){cb.onReceiveValue(null);file=null;}
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(),"LX");
        web.loadUrl(ROOT+"index.html");
    }
    @Override public void onRequestPermissionsResult(int request,String[] names,int[] results){
        super.onRequestPermissionsResult(request,names,results);
        if(request==7&&permission!=null){
            PermissionRequest p=permission; permission=null;
            if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)p.grant(p.getResources());else p.deny();
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent intent){
        super.onActivityResult(request,result,intent);
        if(request==8&&file!=null){
            Uri u=result==RESULT_OK&&intent!=null?intent.getData():null;
            file.onReceiveValue(u!=null&&"content".equals(u.getScheme())?new Uri[]{u}:null);file=null;
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("window.goBack ? goBack() : false",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onDestroy(){pool.shutdownNow();web.destroy();super.onDestroy();}
    class Bridge {
        @JavascriptInterface public void request(int id,String link,String path,String payload,boolean binary){
            pool.execute(()->{
                try{send(id,fetch(link,path,payload,binary),"");}
                catch(Exception e){send(id,"",e.getMessage()==null?"无法连接电脑":e.getMessage());}
            });
        }
    }
    void send(int id,String data,String error){
        runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("finishRequest("+id+","+JSONObject.quote(data)+","+JSONObject.quote(error)+")",null);});
    }
    String fetch(String link,String path,String payload,boolean binary)throws Exception{
        if(!link.matches("http://(?:10\\.[0-9]{1,3}|192\\.168|172\\.(?:1[6-9]|2[0-9]|3[01]))\\.[0-9]{1,3}\\.[0-9]{1,3}:[0-9]{1,5}/#[a-f0-9]{48}")||
          !path.matches("state|save|ocr|audio|sheet|ai"))throw new IOException("请使用电脑端的配对码");
        URL url=new URL(link);
        for(String n:url.getHost().split("\\."))if(Integer.parseInt(n)>255)throw new IOException("地址无效");
        String origin="http://"+url.getAuthority();
        HttpURLConnection con=(HttpURLConnection)new URL(origin+"/"+path).openConnection(Proxy.NO_PROXY);
        try{
            con.setConnectTimeout(5000);con.setReadTimeout(65000);con.setInstanceFollowRedirects(false);
            con.setRequestProperty("X-LX",url.getRef());con.setRequestProperty("Origin",origin);
            if(!path.equals("state")){
                byte[] data=binary?Base64.decode(payload,Base64.DEFAULT):payload.getBytes("UTF-8");
                con.setDoOutput(true);con.setFixedLengthStreamingMode(data.length);
                try(OutputStream out=con.getOutputStream()){out.write(data);}
            }
            int code=con.getResponseCode();
            if(code==401)throw new IOException("请重新扫码连接电脑");
            try(InputStream input=code>=400?con.getErrorStream():con.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int n;
                while((n=input.read(buffer))!=-1){out.write(buffer,0,n);if(out.size()>16000000)throw new IOException("数据量过大");}
                String result=out.toString("UTF-8");
                if(code!=200)throw new IOException(new JSONObject(result).optString("error","连接失败"));
                return result;
            }
        }finally{con.disconnect();}
    }
}

