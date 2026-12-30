package com.sanmingfa.paipan;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * 三命法排盘 安卓壳：页面是打包在 APK 里的单文件网页（assets/www/index.html），
 * 用一个虚拟的 https 域提供给 WebView，排盘全部离线可用。
 * 仅启动时的版本检查与更新下载会访问 GitHub（AppUpdater），其余不联网、不上传任何数据。
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_FILE = 41;

    private WebView web;
    private ValueCallback<Uri[]> fileCb;
    private AppUpdater updater;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        setContentView(web);

        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(false);
        ws.setAllowFileAccessFromFileURLs(false);
        ws.setAllowUniversalAccessFromFileURLs(false);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        ws.setDisplayZoomControls(false);
        ws.setMediaPlaybackRequiresUserGesture(true);
        ws.setJavaScriptCanOpenWindowsAutomatically(false);
        ws.setSupportMultipleWindows(false);
        ws.setCacheMode(WebSettings.LOAD_NO_CACHE);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ws.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 26) ws.setSafeBrowsingEnabled(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req != null ? req.getUrl() : null;
                if (u != null && "https".equals(u.getScheme()) && HOST.equals(u.getHost())) {
                    return serveAsset(u.getPath());
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req != null ? req.getUrl() : null;
                if (u != null && HOST.equals(u.getHost())) return false;
                try {
                    if (u != null && ("http".equals(u.getScheme()) || "https".equals(u.getScheme()))) {
                        startActivity(new Intent(Intent.ACTION_VIEW, u));
                    }
                } catch (Exception e) {
                    // 没有浏览器可用时忽略
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCb != null) {
                    fileCb.onReceiveValue(null);
                    fileCb = null;
                }
                fileCb = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    startActivityForResult(i, REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCb = null;
                    return false;
                }
            }
        });

        web.addJavascriptInterface(new Bridge(), "SMF");
        applyBars(Color.WHITE);
        web.loadUrl(START_URL);
        updater = new AppUpdater(this);
        updater.checkOnLaunch();   // 启动时查一次新版本，有新版才提示
    }

    /** 把 https://HOST/xxx 映射到 APK 内 assets/www/xxx */
    private WebResourceResponse serveAsset(String path) {
        if (path == null || path.equals("/")) path = "/index.html";
        String rel = path.startsWith("/") ? path.substring(1) : path;
        String mime = "application/octet-stream";
        if (rel.endsWith(".html") || rel.endsWith(".htm")) mime = "text/html";
        else if (rel.endsWith(".js")) mime = "application/javascript";
        else if (rel.endsWith(".css")) mime = "text/css";
        else if (rel.endsWith(".svg")) mime = "image/svg+xml";
        else if (rel.endsWith(".png")) mime = "image/png";
        else if (rel.endsWith(".json")) mime = "application/json";
        try {
            InputStream in = getAssets().open("www/" + rel);
            return new WebResourceResponse(mime, "utf-8", in);   // 3 参构造即 200 OK
        } catch (IOException e) {
            WebResourceResponse miss = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            miss.setStatusCodeAndReasonPhrase(404, "Not Found");
            return miss;
        }
    }

    /** 状态栏、导航栏、页面底色跟随网页的日间 / 深夜模式 */
    @SuppressWarnings("deprecation")
    private void applyBars(int color) {
        Window w = getWindow();
        w.setStatusBarColor(color);
        w.setNavigationBarColor(color);
        if (web != null) web.setBackgroundColor(color);
        View d = w.getDecorView();
        int f = d.getSystemUiVisibility();
        boolean dark = (color & 0x00ffffff) == 0;
        if (dark) f &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        else f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) {
            if (dark) f &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            else f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        d.setSystemUiVisibility(f);
    }

    /** 网页通过 window.SMF 调用：保存文件、同步主题 */
    private class Bridge {
        @JavascriptInterface
        public String platform() {
            return "android";
        }

        @JavascriptInterface
        public void setTheme(final boolean dark) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    applyBars(dark ? 0xFF000000 : 0xFFFFFFFF);
                }
            });
        }

        /** 把文本存到「下载 / 三命法排盘」文件夹（Android 10 起用 MediaStore，无需存储权限） */
        @JavascriptInterface
        public boolean saveFile(String name, String text, String mime) {
            try {
                final String where = writeFile(safeName(name), text.getBytes(StandardCharsets.UTF_8), mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                if (where == null) return false;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(MainActivity.this, "已保存到 " + where, Toast.LENGTH_LONG).show();
                    }
                });
                return true;
            } catch (Throwable t) {
                return false;
            }
        }
    }

    private static String safeName(String name) {
        String n = name == null ? "" : name.trim();
        n = n.replaceAll("[\\\\/:*?\"<>|\\r\\n\\t]", "_");
        if (n.isEmpty()) n = "未命名";
        if (n.length() > 90) {
            int dot = n.lastIndexOf('.');
            String ext = dot > 0 && n.length() - dot <= 8 ? n.substring(dot) : "";
            n = n.substring(0, 90 - ext.length()) + ext;
        }
        return n;
    }

    private String writeFile(String name, byte[] data, String mime) throws IOException {
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/三命法排盘");
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (uri != null) {
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    if (os != null) {
                        try {
                            os.write(data);
                            os.flush();
                        } finally {
                            os.close();
                        }
                        return "下载/三命法排盘/" + name;
                    }
                }
            } catch (Exception e) {
                // 落到应用专属目录
            }
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = getFilesDir();
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("mkdirs failed");
        File f = new File(dir, name);
        FileOutputStream fo = new FileOutputStream(f);
        try {
            fo.write(data);
            fo.flush();
        } finally {
            fo.close();
        }
        return f.getAbsolutePath();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == AppUpdater.REQ_INSTALL_PERM) {
            if (updater != null) updater.onActivityResult(req, res);
            return;
        }
        if (req == REQ_FILE) {
            ValueCallback<Uri[]> cb = fileCb;
            fileCb = null;
            if (cb == null) return;
            Uri[] out = null;
            if (res == RESULT_OK && data != null && data.getData() != null) out = new Uri[]{data.getData()};
            cb.onReceiveValue(out);
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        // 先问网页：有弹窗就关弹窗、不在主页就回主页；返回 false 才退出 APP
        web.evaluateJavascript("(function(){try{return window.appBack?String(appBack()):'false'}catch(e){return 'false'}})()", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) finish();   // JS 返回 true 表示 APP 内已处理（关弹窗 / 回主页）
            }
        });
    }

    @Override
    protected void onDestroy() {
        AppUpdater.detach(this);
        if (web != null) {
            try {
                web.removeJavascriptInterface("SMF");
            } catch (Exception e) {
                // ignore
            }
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
