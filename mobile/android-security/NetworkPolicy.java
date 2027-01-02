package com.alan.helix.security;

import java.net.URI;
import java.util.Locale;

/** Exact outbound API routes; no arbitrary URLs, userinfo, ports or redirects. */
public final class NetworkPolicy {
  private NetworkPolicy() {}
  private static URI https(String value) {
    try {
      URI uri = new URI(value);
      if (value.length() > 4096 || !"https".equals(uri.getScheme()) || uri.getHost() == null
          || uri.getRawUserInfo() != null || uri.getRawFragment() != null || uri.getPort() != -1
          || value.indexOf('\\') >= 0) throw new IllegalArgumentException();
      return uri;
    } catch (Exception e) { throw new IllegalArgumentException("Unapproved network destination."); }
  }
  public static URI feed(String value){
    switch(value){
      case "https://www.nasa.gov/feed/":
      case "https://blog.github.com/feed/":
      case "https://rss.arxiv.org/rss/cs.AI":
      case "https://rss.arxiv.org/rss/cs.RO":
      case "https://rss.arxiv.org/rss/cs.AR":return https(value);
      default:throw new IllegalArgumentException("Unknown feed");
    }
  }
  public static URI api(String value, String method, boolean bearer) {
    URI uri = https(value); String host = uri.getHost().toLowerCase(Locale.ROOT); String path = uri.getRawPath();
    String query = uri.getRawQuery();
    boolean approved = (host.equals("ldgvcemolcadgeztjxbl.supabase.co") && method.equals("POST") &&
        ((!bearer && path.equals("/auth/v1/token") && ("grant_type=password".equals(query)||"grant_type=refresh_token".equals(query))) ||
         (bearer && path.equals("/rest/v1/rpc/sync_helix_news") && query==null)))
      || (host.equals("openrouter.ai") && query == null &&
        ((path.equals("/api/v1/models") && method.equals("GET") && !bearer) ||
         (path.equals("/api/v1/chat/completions") && method.equals("POST") && bearer)))
      || (host.equals("api.github.com") && path.equals("/repos/Alan04232/miniserver/releases/latest") && method.equals("GET") && !bearer && query == null)
      || (host.equals("identitytoolkit.googleapis.com") && path.equals("/v1/accounts:signInWithPassword") && method.equals("POST") && !bearer && keyQuery(query))
      || (host.equals("securetoken.googleapis.com") && path.equals("/v1/token") && method.equals("POST") && !bearer && keyQuery(query))
      || (host.equals("firestore.googleapis.com") && path.matches("/v1/projects/[a-z0-9-]{6,30}/databases/\\(default\\)/documents/users/[A-Za-z0-9_-]{1,128}/news") && method.equals("GET") && bearer && query != null && query.matches("pageSize=100(&pageToken=[A-Za-z0-9_%.-]{1,2000})?"));
    if (!approved) throw new IllegalArgumentException("Unapproved API route or credential scope.");
    return uri;
  }
  private static boolean keyQuery(String q) {return q != null && q.matches("key=[A-Za-z0-9_-]{20,128}");}
  private static boolean under(String host, String domain) {return host.equals(domain) || host.endsWith("."+domain);}
  public static URI image(String value) {
    URI uri=https(value);String h=uri.getHost().toLowerCase(Locale.ROOT);
    if (!(under(h,"nasa.gov") || under(h,"github.blog") || under(h,"blog.github.com") || under(h,"arxiv.org") || under(h,"githubusercontent.com"))) throw new IllegalArgumentException("Image host is not approved.");
    return uri;
  }

  public static URI releaseAsset(String version,String name){
    if(!version.matches("[0-9]{1,9}([.][0-9]{1,9}){2}")||
       !(name.equals("HELIX-arm64.apk")||name.matches("HELIX-from-[0-9]{1,9}([.][0-9]{1,9}){2}[.]delta")))throw new IllegalArgumentException();
    return https("https://github.com/Alan04232/miniserver/releases/download/v"+version+"/"+name);
  }
  public static URI releaseRedirect(String location){
    URI uri=https(location);
    if(!"release-assets.githubusercontent.com".equals(uri.getRawAuthority())||
       !uri.getRawPath().matches("/github-production-release-asset/1512426818/[a-fA-F0-9-]+"))throw new IllegalArgumentException();
    return uri;
  }
}
