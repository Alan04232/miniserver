package com.alan.helix.security;

import java.security.GeneralSecurityException;
import java.nio.charset.StandardCharsets;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Versioned local file. The provider generates a fresh IV for every write. */
final class WorkspaceCipher {
  private static final byte VERSION=1;
  private static final int HEADER=13;
  private static final byte[] DOMAIN="com.alan.helix.workspace.v1".getBytes(StandardCharsets.UTF_8);
  static byte[] seal(SecretKey key,byte[] data)throws GeneralSecurityException{
    Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.ENCRYPT_MODE,key);
    cipher.updateAAD(DOMAIN);
    byte[] iv=cipher.getIV();
    if(iv.length!=12)throw new GeneralSecurityException();
    byte[] body=cipher.doFinal(data);
    byte[] file=new byte[HEADER+body.length];
    file[0]=VERSION;
    System.arraycopy(iv,0,file,1,12);
    System.arraycopy(body,0,file,HEADER,body.length);
    return file;
  }
  static byte[] open(SecretKey key,byte[] file)throws GeneralSecurityException{
    if(file.length<HEADER+16||file[0]!=VERSION)throw new GeneralSecurityException();
    Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,file,1,12));
    cipher.updateAAD(DOMAIN);
    return cipher.doFinal(file,HEADER,file.length-HEADER);
  }
}
