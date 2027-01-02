package com.alan.helix.security;
public class NetworkPolicyTest {
 static void denied(Runnable action){try{action.run();}catch(IllegalArgumentException expected){return;}throw new AssertionError("Unsafe request accepted");}
 public static void main(String[] args){
  NetworkPolicy.api("https://openrouter.ai/api/v1/models","GET",false);
  NetworkPolicy.api("https://openrouter.ai/api/v1/chat/completions","POST",true);
  denied(()->NetworkPolicy.api("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=ABCDEFGHIJKLMNOPQRST","POST",false));
  denied(()->NetworkPolicy.api("https://firestore.googleapis.com/v1/projects/helix-test/databases/(default)/documents/users/abc/news?pageSize=100","GET",true));
  denied(()->NetworkPolicy.api("http://openrouter.ai/api/v1/chat/completions","POST",true));
  denied(()->NetworkPolicy.api("https://openrouter.ai.evil.example/api/v1/chat/completions","POST",true));
  denied(()->NetworkPolicy.api("https://openrouter.ai@evil.example/api/v1/chat/completions","POST",true));
  denied(()->NetworkPolicy.api("https://openrouter.ai:8443/api/v1/chat/completions","POST",true));
  denied(()->NetworkPolicy.api("https://openrouter.ai/api/v1/models","GET",true));
  denied(()->NetworkPolicy.api("https://firestore.googleapis.com/v1/projects/helix-test/databases/(default)/documents/users/abc/news?pageSize=100","GET",false));
  denied(()->NetworkPolicy.image("https://127.0.0.1/test.png"));
  denied(()->NetworkPolicy.image("https://nasa.gov.evil.example/test.png"));
  NetworkPolicy.image("https://www.nasa.gov/photo.jpg");
  NetworkPolicy.api("https://api.github.com/repos/Alan04232/miniserver/releases/latest","GET",false);
  denied(()->NetworkPolicy.api("https://api.github.com/repos/other/miniserver/releases/latest","GET",false));
  denied(()->NetworkPolicy.api("https://api.github.com/repos/Alan04232/miniserver/releases/latest","GET",true));
  denied(()->NetworkPolicy.api("https://api.github.com/repos/Alan04232/miniserver/releases/latest?x=1","GET",false));
  denied(()->NetworkPolicy.api("https://api.github.com/repos/Alan04232/miniserver/releases/latest","POST",false));
  NetworkPolicy.feed("https://www.nasa.gov/feed/");
  denied(()->NetworkPolicy.feed("https://www.nasa.gov/feed/?extra=1"));
  denied(()->NetworkPolicy.api("https://www.nasa.gov/feed/","GET",true));
  String supa="https://ldgvcemolcadgeztjxbl.supabase.co";
  NetworkPolicy.api(supa+"/auth/v1/token?grant_type=password","POST",false);
  NetworkPolicy.api(supa+"/auth/v1/token?grant_type=refresh_token","POST",false);
  NetworkPolicy.api(supa+"/rest/v1/rpc/sync_helix_news","POST",true);
  denied(()->NetworkPolicy.api(supa+"/rest/v1/rpc/sync_helix_news","POST",false));
  denied(()->NetworkPolicy.api(supa+"/auth/v1/token?grant_type=password","POST",true));
  denied(()->NetworkPolicy.api(supa+"/rest/v1/rpc/other","POST",true));
  denied(()->NetworkPolicy.api("https://other.supabase.co/rest/v1/rpc/sync_helix_news","POST",true));
  System.out.println("28 Android network policy checks passed");
 }
}
