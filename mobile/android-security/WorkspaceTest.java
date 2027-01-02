package com.alan.helix.security;

import javax.crypto.KeyGenerator;
import java.util.Arrays;

public final class WorkspaceTest {
 public static void main(String[] args)throws Exception{
   KeyGenerator gen=KeyGenerator.getInstance("AES");gen.init(256);
   var key=gen.generateKey();
   byte[] data=new byte[1024*1024];Arrays.fill(data,(byte)42);
   byte[] file=WorkspaceCipher.seal(key,data);
   if(!Arrays.equals(data,WorkspaceCipher.open(key,file)))throw new AssertionError();
   if(Arrays.equals(file,WorkspaceCipher.seal(key,data)))throw new AssertionError();
   try{WorkspaceCipher.open(gen.generateKey(),file);throw new AssertionError();}
   catch(java.security.GeneralSecurityException expected){}
   file[file.length-1]^=1;
   try{WorkspaceCipher.open(key,file);throw new AssertionError();}
   catch(java.security.GeneralSecurityException expected){}
   System.out.println("Encrypted workspace round trip and integrity checks passed");
 }
}
