package tj.studentai.free;
import android.app.Activity; import android.content.ActivityNotFoundException; import android.content.Intent; import android.graphics.Color; import android.net.Uri; import android.os.Bundle; import android.view.ViewGroup; import android.webkit.*; import android.widget.FrameLayout;
import java.io.*; import java.util.*;
/** Барнома аз assets/www бор мешавад; ягон сервер лозим нест. */
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net", START = "https://" + HOST + "/index.html"; private WebView w; private ValueCallback<Uri[]> pick; private static final Map<String, String> M = new HashMap<String, String>();
  static { String[] t = {"html","text/html","js","text/javascript","mjs","text/javascript","css","text/css","png","image/png","wasm","application/wasm","json","application/json","webmanifest","application/manifest+json","woff2","font/woff2","ttf","font/ttf"}; for (int i = 0; i < t.length; i += 2) M.put(t[i], t[i + 1]); }
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // танҳо дар APK-и санҷишӣ
    w = new WebView(this); w.setBackgroundColor(Color.rgb(6, 16, 44)); FrameLayout f = new FrameLayout(this); f.addView(w, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)); setContentView(f);
    WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setSupportMultipleWindows(false);
    w.addJavascriptInterface(new Bridge(this), "TJNative");
    w.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { Uri u = r.getUrl(); if (!HOST.equals(u.getHost())) return null; String p = u.getPath(); if (p == null || p.equals("/")) p = "/index.html"; String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT); String m = M.containsKey(e) ? M.get(e) : "text/plain"; boolean tx = m.startsWith("text") || m.contains("json");
        Map<String, String> h = new HashMap<String, String>(); h.put("Cache-Control", "no-cache"); h.put("Cross-Origin-Opener-Policy", "same-origin"); h.put("Cross-Origin-Embedder-Policy", "require-corp"); h.put("Cross-Origin-Resource-Policy", "same-origin");
        try { return new WebResourceResponse(m, tx ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p)); } catch (IOException x) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0])); } }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { Uri u = r.getUrl(); if (HOST.equals(u.getHost())) return false; try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException x) { } return true; }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; } // хотира намерасад (модели калон): барнома аз нав кушода мешавад
    });
    w.setWebChromeClient(new WebChromeClient() { @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) { if (pick != null) pick.onReceiveValue(null); pick = cb; Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE); try { startActivityForResult(i, 1); return true; } catch (ActivityNotFoundException x) { pick = null; return false; } } });
    java.util.regex.Matcher c = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString()); if (c.find() && Integer.parseInt(c.group(1)) < 100) { w.loadDataWithBaseURL(null, "<body style='background:#06102c;color:#fff;font:18px sans-serif;padding:32px'><h2>TJ STUDENT AI FREE</h2>Android System WebView кӯҳна аст. Онро дар Play Market навсозӣ кунед ва барномаро аз нав кушоед.</body>", "text/html", "utf-8", null); return; }
    if (b == null || w.restoreState(b) == null) w.loadUrl(START);
  }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
  @Override protected void onActivityResult(int q, int r, Intent d) { if (q != 1 || pick == null) return; Uri[] u = null; if (r == RESULT_OK && d != null) { if (d.getClipData() != null) { u = new Uri[d.getClipData().getItemCount()]; for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri(); } else if (d.getData() != null) u = new Uri[]{d.getData()}; } pick.onReceiveValue(u); pick = null; }
  @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else super.onBackPressed(); }
  @Override protected void onDestroy() { ((ViewGroup) w.getParent()).removeView(w); w.destroy(); super.onDestroy(); }
}
