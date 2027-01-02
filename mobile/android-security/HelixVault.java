package com.alan.helix.security;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import com.facebook.react.bridge.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.*;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

public final class HelixVault extends ReactContextBaseJavaModule {
  private static final String ALIAS="com.alan.helix.workspace.v1";
  // Serialize reads and writes even across React context recreation.
  private static final ExecutorService IO=Executors.newSingleThreadExecutor();
  private final AtomicFile store;
  public HelixVault(ReactApplicationContext c){
    super(c);
    store=new AtomicFile(new File(c.getNoBackupFilesDir(),"workspace.v1"));
  }
  @Override public String getName(){return "HelixVault";}
  private SecretKey key(boolean create)throws Exception{
    KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
    ks.load(null);
    if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
    if(!create)throw new IOException();
    KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
    gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setRandomizedEncryptionRequired(true).setKeySize(256).build());
    return gen.generateKey();
  }
  @ReactMethod public void protectEditor(boolean protect){
    UiThreadUtil.runOnUiThread(()->{
      android.app.Activity activity=getReactApplicationContext().getCurrentActivity();
      if(activity==null)return;
      int flag=android.view.WindowManager.LayoutParams.FLAG_SECURE;
      if(protect)activity.getWindow().addFlags(flag);
      else activity.getWindow().clearFlags(flag);
    });
  }
  @ReactMethod public void read(Promise result){
    IO.execute(()->{
      try{
        byte[] bytes;
        try{bytes=store.readFully();}
        catch(FileNotFoundException missing){
          if(store.getBaseFile().exists()||new File(store.getBaseFile()+".bak").exists())throw missing;
          result.resolve(null);return;
        }
        result.resolve(new String(WorkspaceCipher.open(key(false),bytes),StandardCharsets.UTF_8));
      }catch(Exception e){result.reject("READ_FAILED","Could not unlock saved data.");}
    });
  }
  @ReactMethod public void write(String json,Promise result){
    IO.execute(()->{
      try{
        byte[] bytes=WorkspaceCipher.seal(key(!store.getBaseFile().exists()),json.getBytes(StandardCharsets.UTF_8));
        FileOutputStream out=store.startWrite();
        try{out.write(bytes);store.finishWrite(out);}
        catch(Exception e){store.failWrite(out);throw e;}
        if(!java.util.Arrays.equals(bytes,store.readFully()))throw new IOException();
        result.resolve(null);
      }catch(Exception e){result.reject("WRITE_FAILED","Could not save private data.");}
    });
  }
}
