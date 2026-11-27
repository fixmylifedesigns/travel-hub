package com.fixmylife.travelhub;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/**
 * Travel Hub.
 *
 * The website (web/, a Next.js static export) is bundled in assets/www by CI and
 * served from https://app.travelhub.local/ through shouldInterceptRequest, so the
 * app opens and shows cached trips with no internet. Data syncs with the Netlify
 * API when online (see web/src/components/TravelHub.jsx).
 *
 * window.TravelApp gives the page: open links in other apps (Google Drive, Maps),
 * link files stored on the phone (persisted content:// permissions), copy,
 * app version and update checks. Updates come from GitHub releases (Updater).
 */
public class MainActivity extends Activity {
    static final int DIALOG_THEME = android.R.style.Theme_DeviceDefault_Dialog_Alert;
    private static final String HOST = "app.travelhub.local";
    private static final String ORIGIN = "https://" + HOST + "/";
    private static final int REQ_PICK = 41;

    private WebView web;
    private Updater updater;
    private String pickCallback;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "TravelApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return asset(u.getPath());
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                // Embedded maps load inside their frame; anything the user taps out to opens in its own app.
                if (!req.isForMainFrame()) return false;
                openExternal(u.toString());
                return true;
            }
        });

        if (state != null) web.restoreState(state);
        else web.loadUrl(ORIGIN);

        updater = new Updater(this);
        updater.check(false);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (updater != null) updater.onResume();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    // ---------- bundled site ----------

    private static final HashMap<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "application/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("txt", "text/plain");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("ico", "image/x-icon");
        MIME.put("woff2", "font/woff2");
        MIME.put("woff", "font/woff");
        MIME.put("webmanifest", "application/manifest+json");
    }

    private WebResourceResponse asset(String path) {
        String p = path == null ? "" : path;
        while (p.startsWith("/")) p = p.substring(1);
        if (p.isEmpty() || p.endsWith("/")) p = p + "index.html";
        if (p.contains("..")) return notFound();
        String name = p.substring(p.lastIndexOf('/') + 1);
        if (!name.contains(".")) p = p + ".html";
        String ext = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
        try {
            InputStream in = getAssets().open("www/" + p);
            WebResourceResponse r = new WebResourceResponse(mime, "utf-8", in);
            HashMap<String, String> h = new HashMap<>();
            h.put("Cache-Control", p.startsWith("_next/static/") ? "max-age=31536000" : "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
            new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    // ---------- helpers ----------

    void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_LONG).show();
    }

    private void openExternal(String url) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("No app can open this link");
        }
    }

    private String displayName(Uri uri) {
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null) return n;
            }
        } catch (Exception ignored) { }
        String last = uri.getLastPathSegment();
        return last != null ? last : "file";
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_PICK) return;
        String cb = pickCallback;
        pickCallback = null;
        if (cb == null || res != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (SecurityException e) {
            toast("This file can be opened now, but may need re-linking after a restart");
        }
        try {
            JSONObject o = new JSONObject();
            o.put("uri", uri.toString());
            o.put("name", displayName(uri));
            String js = "window." + cb + " && window." + cb + "(" + JSONObject.quote(o.toString()) + ")";
            web.evaluateJavascript(js, null);
        } catch (Exception e) {
            toast("Couldn't link file: " + e.getMessage());
        }
    }

    // ---------- JavaScript bridge ----------

    private class Bridge {
        @JavascriptInterface
        public String version() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public void checkUpdates() {
            runOnUiThread(() -> updater.check(true));
        }

        @JavascriptInterface
        public void openUrl(String url) {
            if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
            runOnUiThread(() -> openExternal(url));
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void pickFile(String callback) {
            if (callback == null || !callback.matches("[A-Za-z0-9_]{1,40}")) return;
            runOnUiThread(() -> {
                pickCallback = callback;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                try {
                    startActivityForResult(i, REQ_PICK);
                } catch (ActivityNotFoundException e) {
                    toast("No file picker on this phone");
                }
            });
        }

        @JavascriptInterface
        public void openFile(String uri) {
            if (uri == null || !uri.startsWith("content://")) return;
            runOnUiThread(() -> {
                Uri u = Uri.parse(uri);
                String type = null;
                try { type = getContentResolver().getType(u); } catch (Exception ignored) { }
                Intent v = new Intent(Intent.ACTION_VIEW);
                v.setDataAndType(u, type != null ? type : "*/*");
                v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try {
                    startActivity(Intent.createChooser(v, "Open with"));
                } catch (Exception e) {
                    toast("Couldn't open the file. It may have been moved — link it again.");
                }
            });
        }

        @JavascriptInterface
        public void releaseFile(String uri) {
            if (uri == null || !uri.startsWith("content://")) return;
            try {
                getContentResolver().releasePersistableUriPermission(Uri.parse(uri), Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Travel Hub", text));
            });
        }

        @JavascriptInterface
        public void toast(String msg) {
            runOnUiThread(() -> MainActivity.this.toast(msg));
        }
    }
}
