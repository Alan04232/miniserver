package com.alan.helix.security;

import java.io.*;
import java.security.MessageDigest;
import java.util.zip.GZIPInputStream;

/** Reconstruct a candidate in cache. Nothing here loads or executes APK contents. */
public final class ApkDelta {
  public static final int LIMIT=64*1024*1024;
  public static byte[] digest(File file)throws Exception{
    MessageDigest md=MessageDigest.getInstance("SHA-256");
    try(InputStream in=new FileInputStream(file)){
      byte[] buf=new byte[65536];int n;
      while((n=in.read(buf))!=-1)md.update(buf,0,n);
    }
    return md.digest();
  }
  public static void rebuild(File installed,File patch,File output,int expected)throws Exception{
    if(expected<1||expected>LIMIT||patch.length()>LIMIT)throw new IOException();
    try(DataInputStream in=new DataInputStream(new GZIPInputStream(new BufferedInputStream(new FileInputStream(patch))));
        RandomAccessFile base=new RandomAccessFile(installed,"r");
        OutputStream out=new BufferedOutputStream(new FileOutputStream(output))){
      if(in.readLong()!=0x485841504b303031L)throw new IOException();
      byte[] sourceHash=new byte[32];in.readFully(sourceHash);
      if(!MessageDigest.isEqual(sourceHash,digest(installed))||in.readInt()!=expected)throw new IOException();
      byte[] buf=new byte[65536];int count=0,remaining=expected;
      while(remaining>0){
        int offset=in.readInt(),length=in.readInt();
        if(++count>20000||length<=0||length>remaining||offset< -1||
          (offset>=0&&(long)offset+length>base.length()))throw new IOException();
        if(offset>=0)base.seek(offset);
        remaining-=length;
        while(length>0){
          int chunk=Math.min(length,buf.length);
          if(offset==-1)in.readFully(buf,0,chunk);else base.readFully(buf,0,chunk);
          out.write(buf,0,chunk);length-=chunk;
        }
      }
      if(in.read()!=-1)throw new IOException();
    }
  }
}
