package com.alan.helix.security;

import android.graphics.BitmapFactory;
import android.util.Base64;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

/** Android-only transport: system TLS, no redirects, no incoming listener. */
public class HelixNetworkModule extends ReactContextBaseJavaModule {
  private static final int JSON_LIMIT = 2 * 1024 * 1024;
  private static final int IMAGE_LIMIT = 2 * 1024 * 1024;
  private final ExecutorService pool = Executors.newFixedThreadPool(2);
  public HelixNetworkModule(ReactApplicationContext context) {super(context);}
  @Override public String getName() {return "HelixNetwork";}
  private final ExecutorService feeds = Executors.newFixedThreadPool(2);
  @ReactMethod public void rss(String url,Promise promise){
    feeds.execute(()->{
      HttpsURLConnection c=null;
      try{
        long start=System.nanoTime();
        c=open(NetworkPolicy.feed(url),"GET");
        c.setRequestProperty("Accept","application/rss+xml, application/xml, text/xml");
        c.setRequestProperty("User-Agent","HELIX/0.9 (Android RSS reader; +https://github.com/Alan04232/miniserver)");
        if(c.getResponseCode()!=200)throw new IllegalStateException();
        com.facebook.react.bridge.WritableArray rows=Arguments.createArray();
        for(java.util.Map<String,String> entry:FeedReader.parse(boundedRead(c,JSON_LIMIT,start))){
          WritableMap row=Arguments.createMap();
          for(java.util.Map.Entry<String,String> e:entry.entrySet())row.putString(e.getKey(),e.getValue());
          rows.pushMap(row);
        }
        promise.resolve(rows);
      }catch(Exception e){promise.reject("RSS","Feed unavailable");}
      finally{if(c!=null)c.disconnect();}
    });
  }
  @Override public void invalidate() {feeds.shutdownNow();pool.shutdownNow();super.invalidate();}
  private HttpsURLConnection open(URI uri, String method) throws Exception {
    HttpsURLConnection c = (HttpsURLConnection)uri.toURL().openConnection();
    c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setRequestProperty("Cookie", "");c.setConnectTimeout(10000);c.setReadTimeout(15000);c.setRequestMethod(method);
    return c; // Never override hostname checking or system trust.
  }
  private byte[] boundedRead(HttpsURLConnection c, int limit, long start) throws Exception {
    if (c.getContentLengthLong() > limit) throw new IllegalStateException("Response too large.");
    try (InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()) {
      byte[] buf=new byte[8192];int count;
      while ((count=in.read(buf))!=-1) {if (out.size()+count>limit || System.nanoTime()-start>45_000_000_000L) throw new IllegalStateException("Response limit exceeded.");out.write(buf,0,count);}
      return out.toByteArray();
    }
  }
  @ReactMethod public void request(String url,String method,String contentType,String authorization,String body,Promise promise) {
    pool.execute(()->{HttpsURLConnection c=null;try{
      boolean bearer=!authorization.isEmpty();URI uri=NetworkPolicy.api(url,method,bearer);
      if(bearer && (!authorization.startsWith("Bearer ") || authorization.length()>8192 || authorization.indexOf('\r')>=0 || authorization.indexOf('\n')>=0))throw new IllegalArgumentException();
      byte[] bytes=body.getBytes(StandardCharsets.UTF_8);if(bytes.length>256*1024)throw new IllegalArgumentException();
      long start=System.nanoTime();c=open(uri,method);c.setRequestProperty("Accept","application/json");c.setRequestProperty("User-Agent","HELIX-Android");
      if("ldgvcemolcadgeztjxbl.supabase.co".equals(uri.getHost()))
        c.setRequestProperty("apikey","sb_publishable_2Xl7fsQRxD0llGBgfkPbeg_jbd11LJ7");
      if(bearer)c.setRequestProperty("Authorization",authorization);
      if(method.equals("POST")){if(!contentType.equals("application/json")&&!contentType.equals("application/x-www-form-urlencoded"))throw new IllegalArgumentException();c.setRequestProperty("Content-Type",contentType);c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);try(java.io.OutputStream out=c.getOutputStream()){out.write(bytes);}}
      int status=c.getResponseCode();WritableMap result=Arguments.createMap();result.putInt("status",status);
      if(status>=300&&status<400)throw new IllegalStateException("Redirect blocked.");
      String content=c.getContentType();
      if(status>=200&&status<300){if(content==null||!content.toLowerCase(Locale.ROOT).startsWith("application/json"))throw new IllegalStateException();result.putString("body",new String(boundedRead(c,JSON_LIMIT,start),StandardCharsets.UTF_8));}else result.putString("body","");
      promise.resolve(result);
    }catch(Exception e){promise.reject("HELIX_NETWORK","Secure network request failed. Check the connection and configuration.");}finally{if(c!=null)c.disconnect();}});
  }
  @ReactMethod public void image(String url,Promise promise){pool.execute(()->{HttpsURLConnection c=null;try{
    URI uri=NetworkPolicy.image(url);long start=System.nanoTime();c=open(uri,"GET");c.setRequestProperty("Accept","image/jpeg,image/png,image/webp");if(c.getResponseCode()!=200)throw new IllegalStateException();String mime=c.getContentType();if(mime==null)throw new IllegalStateException();mime=mime.split(";")[0].trim().toLowerCase(Locale.ROOT);if(!mime.equals("image/jpeg")&&!mime.equals("image/png")&&!mime.equals("image/webp"))throw new IllegalStateException();
    byte[] bytes=boundedRead(c,IMAGE_LIMIT,start);BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);if(bounds.outWidth<1||bounds.outHeight<1||(long)bounds.outWidth*bounds.outHeight>12_000_000L||!mime.equals(bounds.outMimeType))throw new IllegalStateException();
    promise.resolve("data:"+mime+";base64,"+Base64.encodeToString(bytes,Base64.NO_WRAP));
  }catch(Exception e){promise.reject("HELIX_IMAGE","Image unavailable or blocked by network policy.");}finally{if(c!=null)c.disconnect();}});}
}
