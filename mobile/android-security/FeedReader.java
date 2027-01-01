package com.alan.helix.security;

import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;

/** Bounded RSS 2.0 reader. Article markup is plain text to the UI. */
public final class FeedReader extends DefaultHandler {
  private final List<Map<String,String>> items=new ArrayList<>();
  private Map<String,String> item;
  private int depth,root;
  private String field;
  private final StringBuilder value=new StringBuilder();
  public static List<Map<String,String>> parse(byte[] bytes)throws Exception{
    String xml=new String(bytes,StandardCharsets.UTF_8);
    if(xml.contains("<!DOCTYPE")||xml.contains("<!ENTITY"))throw new SAXException("DTD disabled");
    FeedReader handler=new FeedReader();
    SAXParserFactory.newInstance().newSAXParser().parse(new InputSource(new StringReader(xml)),handler);
    return handler.items;
  }
  @Override public InputSource resolveEntity(String p,String s)throws SAXException {throw new SAXException("External entity");}
  @Override public void startElement(String uri,String local,String tag,Attributes attrs)throws SAXException{
    if(++depth>64)throw new SAXException("Deep XML");
    if(item==null){
      if(tag.equals("item")&&items.size()<10){root=depth;item=new HashMap<>();}
      return;
    }
    if(depth!=root+1)return;
    if(tag.equals("title")||tag.equals("link")||tag.equals("description")||tag.equals("pubDate")||tag.equals("content:encoded")){
      field=tag;value.setLength(0);
    }
    if(tag.equals("media:thumbnail")||tag.equals("media:content")||tag.equals("enclosure")){
      String url=attrs.getValue("url"),type=attrs.getValue("type");
      if(url!=null&&(type==null||type.startsWith("image/")))item.put("image",url);
    }
  }
  @Override public void characters(char[] ch,int start,int length){
    if(field!=null)value.append(ch,start,Math.min(length,8192-value.length()));
  }
  @Override public void endElement(String uri,String local,String tag){
    if(item!=null){
      if(depth==root+1&&field!=null){
        String text=value.toString().trim();
        if(field.equals("pubDate")){
          try{
            java.text.SimpleDateFormat fmt=new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US);
            fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
            text=fmt.format(new java.text.SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z",Locale.US).parse(text));
          }catch(java.text.ParseException ignored){}
        }
        item.put(field,text);field=null;
      }
      if(depth==root){
        if(item.containsKey("title")&&item.containsKey("link"))items.add(item);
        item=null;
      }
    }
    depth--;
  }
}
