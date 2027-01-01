package com.alan.helix.security;
import java.nio.charset.StandardCharsets;
public class FeedTest {
 public static void main(String[] args)throws Exception{
  String item="<item><pubDate>Sat, 02 Jan 2027 00:00:00 +0000</pubDate><title>Space &amp; AI</title><link>https://www.nasa.gov/x</link><description><![CDATA[<b>news</b>]]></description><media:thumbnail url='https://www.nasa.gov/photo.jpg'/></item>";
  var rows=FeedReader.parse(("<rss xmlns:media='urn:media'><channel>"+item.repeat(15)+"</channel></rss>").getBytes(StandardCharsets.UTF_8));
  if(!"2027-01-02T00:00:00Z".equals(rows.get(0).get("pubDate"))||rows.size()!=10||!"Space & AI".equals(rows.get(0).get("title"))||!rows.get(0).containsKey("image"))throw new AssertionError();
  try{FeedReader.parse("<!DOCTYPE rss><rss/>".getBytes(StandardCharsets.UTF_8));throw new AssertionError();}catch(org.xml.sax.SAXException ok){}
  for(String file:args){
    var articles=FeedReader.parse(java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(file)));
    System.out.println(file+" parsed items "+articles.size());
    if(articles.isEmpty())throw new AssertionError();
  }
 }
}
