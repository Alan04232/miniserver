package com.alan.helix.security;

import android.app.Activity;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.facebook.react.bridge.*;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import java.io.*;
import java.net.URI;
import java.util.Arrays;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

public final class HelixUpdates extends ReactContextBaseJavaModule {
  private final ReactApplicationContext context;
  private final ExecutorService worker=Executors.newSingleThreadExecutor();
  public HelixUpdates(ReactApplicationContext c){
    super(c);context=c;
    worker.execute(()->{File f=new File(context.getCacheDir(),"helix-install");
      if(f.isDirectory()){new File(f,"candidate.apk").delete();new File(f,"changes.gz").delete();}});
  }
  @Override public String getName(){return "HelixUpdates";}
  @Override public void invalidate(){worker.shutdownNow();super.invalidate();}
  private void progress(int value){
    context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class).emit("helixUpdateProgress",value);
  }
  private static boolean matches(File file,String hash)throws Exception{
    if(!hash.matches("[a-f0-9]{64}"))return false;
    StringBuilder b=new StringBuilder();
    for(byte v:ApkDelta.digest(file))b.append(String.format(java.util.Locale.ROOT,"%02x",v&255));
    return hash.equals(b.toString());
  }
  private void download(String version,String name,int size,String hash,File file)throws Exception{
    if(size<1||size>ApkDelta.LIMIT)throw new IOException();
    URI uri=NetworkPolicy.releaseAsset(version,name);
    for(int hop=0;hop<2;hop++){
      HttpsURLConnection c=(HttpsURLConnection)uri.toURL().openConnection();
      try{
        c.setInstanceFollowRedirects(false);c.setUseCaches(false);
        c.setConnectTimeout(15000);c.setReadTimeout(20000);
        c.setRequestProperty("Cookie","");c.setRequestProperty("Accept-Encoding","identity");
        c.setRequestProperty("User-Agent","HELIX-Android");
        int status=c.getResponseCode();
        if(hop==0&&(status==302||status==307)){
          uri=NetworkPolicy.releaseRedirect(c.getHeaderField("Location"));continue;
        }
        if(status!=200)throw new IOException();
        try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(file)){
          byte[] buf=new byte[65536];int total=0,prior=-1,n;
          long start=System.nanoTime();
          while((n=in.read(buf))!=-1){
            total+=n;
            if(total>size||System.nanoTime()-start>300000000000L||Thread.currentThread().isInterrupted())throw new IOException();
            out.write(buf,0,n);
            int pct=(int)(100L*total/size);
            if(pct!=prior){progress(pct);prior=pct;}
          }
          if(total!=size)throw new IOException();
        }
        if(!matches(file,hash))throw new IOException();
        return;
      }finally{c.disconnect();}
    }
    throw new IOException();
  }
  private void verify(File file,String version,String hash)throws Exception{
    if(!matches(file,hash))throw new IOException();
    PackageManager pm=context.getPackageManager();
    PackageInfo current=pm.getPackageInfo(context.getPackageName(),PackageManager.GET_SIGNATURES);
    PackageInfo next=pm.getPackageArchiveInfo(file.getAbsolutePath(),PackageManager.GET_SIGNATURES);
    if(next==null||!current.packageName.equals(next.packageName)||!version.equals(next.versionName)
       ||next.versionCode<=current.versionCode||current.signatures==null||current.signatures.length!=1
       ||!Arrays.equals(current.signatures,next.signatures)||(next.applicationInfo.flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0)throw new IOException();
  }
  @ReactMethod public void update(String version,int apkSize,String apkHash,int deltaSize,String deltaHash,Promise promise){
    worker.execute(()->{
      File root=new File(context.getCacheDir(),"helix-install");
      File apk=new File(root,"candidate.apk"),patch=new File(root,"changes.gz");
      try{
        if(!root.isDirectory()&&!root.mkdirs())throw new IOException();
        if(apkSize<1||apkSize>ApkDelta.LIMIT)throw new IOException();
        if(apk.length()!=apkSize||!matches(apk,apkHash)){
          apk.delete();
          if(deltaSize>0&&deltaSize<apkSize){
            String old=context.getPackageManager().getPackageInfo(context.getPackageName(),0).versionName;
            download(version,"HELIX-from-"+old+".delta",deltaSize,deltaHash,patch);
            ApkDelta.rebuild(new File(context.getApplicationInfo().sourceDir),patch,apk,apkSize);
          }else download(version,"HELIX-arm64.apk",apkSize,apkHash,apk);
        }
        verify(apk,version,apkHash);
        Activity activity=context.getCurrentActivity();
        if(activity==null)throw new IOException();
        activity.runOnUiThread(()->{
          try{
            if(activity.isFinishing()||activity.isDestroyed()||!activity.hasWindowFocus())throw new IOException();
            if(Build.VERSION.SDK_INT>=26&&!context.getPackageManager().canRequestPackageInstalls()){
              activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+context.getPackageName())));
              promise.resolve("permission");return;
            }
            Uri uri=FileProvider.getUriForFile(context,context.getPackageName()+".updates",apk);
            Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(intent);promise.resolve("opened");
          }catch(Exception e){promise.reject("INSTALL","Return to HELIX and try Update again.");}
        });
      }catch(Exception e){apk.delete();promise.reject("DOWNLOAD","Could not download or verify this update.");}
      finally{patch.delete();}
    });
  }
}
