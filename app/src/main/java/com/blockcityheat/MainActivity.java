package com.blockcityheat;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.View;
import android.view.WindowManager;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import java.io.File;
import java.net.URL;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private long downloadId = -1;
    private boolean installWhenAllowed = false;

    private final BroadcastReceiver downloadReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
            long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
            if (id != downloadId) return;
            DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            DownloadManager.Query q = new DownloadManager.Query().setFilterById(downloadId);
            try (android.database.Cursor c = dm.query(q)) {
                if (c != null && c.moveToFirst() &&
                    c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) == DownloadManager.STATUS_SUCCESSFUL) {
                    installDownloadedApk();
                } else {
                    runOnUiThread(() -> new AlertDialog.Builder(MainActivity.this)
                        .setMessage("The update download failed. Please try again later.")
                        .setPositiveButton("OK", null).show());
                }
            }
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        IntentFilter completed = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(downloadReceiver, completed, Context.RECEIVER_EXPORTED);
        else registerReceiver(downloadReceiver, completed);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        web.setBackgroundColor(0xff000000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setLoadsImagesAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, android.webkit.WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return loader.shouldInterceptRequest(Uri.parse(url));
            }
            @Override public void onReceivedError(WebView view, android.webkit.WebResourceRequest request, android.webkit.WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    final String detail = "Android WebView could not load the game page: " + error.getDescription();
                    view.post(() -> view.evaluateJavascript(
                        "(()=>{const p=document.getElementById('loadError'),t=document.getElementById('loadErrorText');if(p&&t){t.textContent=" + org.json.JSONObject.quote(detail) + ";p.style.display='grid'}})()", null));
                }
            }
        });
        setContentView(web);
        web.loadUrl("https://appassets.androidplatform.net/assets/game/index.html");
        checkForUpdate();
    }

    private void checkForUpdate() {
        new Thread(() -> {
            try {
                java.net.HttpURLConnection conn = (java.net.HttpURLConnection)
                    new URL("https://api.github.com/repos/muttyklein11/blockcity/releases/latest").openConnection();
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                StringBuilder body = new StringBuilder();
                try (java.io.BufferedReader reader = new java.io.BufferedReader(
                    new java.io.InputStreamReader(conn.getInputStream(), "UTF-8"))) {
                    String line; while ((line = reader.readLine()) != null) body.append(line);
                } finally { conn.disconnect(); }
                JSONObject release = new JSONObject(body.toString());
                String tag = release.optString("tag_name", "");
                java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("(?i)^rev(\\d+)-").matcher(tag);
                if (!matcher.find()) return;
                int latest = Integer.parseInt(matcher.group(1));
                if (latest <= getPackageManager().getPackageInfo(getPackageName(), 0).versionCode) return;
                JSONObject apk = null;
                org.json.JSONArray assets = release.optJSONArray("assets");
                if (assets != null) for (int i = 0; i < assets.length(); i++) {
                    JSONObject item = assets.optJSONObject(i);
                    if (item != null && item.optString("name", "").toLowerCase().endsWith(".apk")) { apk = item; break; }
                }
                if (apk == null) return;
                String apkUrl = apk.optString("browser_download_url", "");
                if (apkUrl.startsWith("https://")) {
                    final String version = "REV" + latest;
                    runOnUiThread(() -> new AlertDialog.Builder(this)
                        .setTitle("Update available")
                        .setMessage(version + " is ready. Download and install it?")
                        .setNegativeButton("Later", null)
                        .setPositiveButton("UPDATE", (d, w) -> downloadUpdate(apkUrl, version))
                        .show());
                }
            } catch (Exception ignored) { }
        }).start();
    }

    private void downloadUpdate(String url, String version) {
        try {
            File folder = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (folder == null) throw new IllegalStateException("Download folder unavailable");
            File apk = new File(folder, "BlockCityHeat-update.apk");
            if (apk.exists()) apk.delete();
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                .setTitle("Block City Heat " + version)
                .setDescription("Downloading game update")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "BlockCityHeat-update.apk");
            downloadId = ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
        } catch (Exception e) {
            new AlertDialog.Builder(this).setMessage("Couldn't start the update download.")
                .setPositiveButton("OK", null).show();
        }
    }

    private void installDownloadedApk() {
        File apk = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "BlockCityHeat-update.apk");
        if (!apk.exists()) return;
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            installWhenAllowed = true;
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getPackageName()));
            startActivity(settings);
            return;
        }
        Uri contentUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
        Intent install = new Intent(Intent.ACTION_INSTALL_PACKAGE);
        install.setData(contentUri);
        install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(install);
    }

    @Override protected void onResume() {
        super.onResume();
        if (installWhenAllowed) { installWhenAllowed = false; installDownloadedApk(); }
    }
    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() {
        try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) { }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
