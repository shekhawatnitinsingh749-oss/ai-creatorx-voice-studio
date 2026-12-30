package com.aicreatorx.studio;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.StatFs;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private static final int REQ_PICK_VIDEO = 1001;
    private static final int REQ_VOICE_INPUT = 1002;
    private static final int REQ_AUDIO_PERM = 1003;
    private static final int REQ_PICK_APK = 1004;

    private static final Set<String> HIGH_RISK_PERMS = new HashSet<>(Arrays.asList(
            "android.permission.READ_SMS",
            "android.permission.SEND_SMS",
            "android.permission.RECEIVE_SMS",
            "android.permission.READ_CALL_LOG",
            "android.permission.WRITE_CALL_LOG",
            "android.permission.BIND_ACCESSIBILITY_SERVICE",
            "android.permission.SYSTEM_ALERT_WINDOW",
            "android.permission.READ_CONTACTS",
            "android.permission.REQUEST_INSTALL_PACKAGES"
    ));

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean firstResume = true;
    private Uri selectedVideoUri = null;
    private String selectedVideoName = "";
    private List<Voice> indianVoices = new ArrayList<>();
    private final List<String> nativeDiagLogs = Collections.synchronizedList(new ArrayList<>());

    private void addNativeLog(String level, String msg) {
        String safe = String.valueOf(msg == null ? "" : msg)
                .replaceAll("https://hooks\\.zapier\\.com/hooks/catch/[^\\s\"')]+", "https://hooks.zapier.com/hooks/catch/[REDACTED]")
                .replaceAll("AIza[0-9A-Za-z_\\-]{20,}", "[REDACTED_KEY]")
                .replaceAll("sk-[0-9A-Za-z_\\-]{16,}", "[REDACTED_KEY]")
                .replaceAll("EAA[0-9A-Za-z]{20,}", "[REDACTED_META_TOKEN]")
                .replaceAll("ya29\\.[0-9A-Za-z_\\-]{20,}", "[REDACTED_OAUTH_TOKEN]")
                .replaceAll("(ghp_|github_pat_)[0-9A-Za-z_]{16,}", "[REDACTED_GH_TOKEN]");
        if (safe.length() > 260) safe = safe.substring(0, 260) + "...";
        String entry = "[" + level + "] " + safe;
        synchronized (nativeDiagLogs) {
            nativeDiagLogs.add(entry);
            while (nativeDiagLogs.size() > 35) nativeDiagLogs.remove(0);
        }
        if (webView != null) {
            callJs("window.__onNativeDiagLog && window.__onNativeDiagLog(" + JSONObject.quote(level) + "," + JSONObject.quote(safe) + ");");
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getWindow() != null) {
            getWindow().setStatusBarColor(Color.parseColor("#0f1114"));
            getWindow().setNavigationBarColor(Color.parseColor("#0f1114"));
        }

        tts = new TextToSpeech(this, this);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0f1114"));
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidNative");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (selectedVideoUri != null) notifyVideoSelected();
                if (ttsReady) pushVoicesToJs();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                try {
                    String err = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && error != null)
                            ? (error.getErrorCode() + " " + error.getDescription())
                            : "WebView error";
                    String u = (request != null && request.getUrl() != null) ? request.getUrl().toString() : "";
                    addNativeLog("WEBERR", err + (u.isEmpty() ? "" : " @ " + u));
                } catch (Exception ignored) {}
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> request.grant(request.getResources()));
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                if (cm != null && (cm.messageLevel() == ConsoleMessage.MessageLevel.ERROR || cm.messageLevel() == ConsoleMessage.MessageLevel.WARNING)) {
                    addNativeLog("JS-" + cm.messageLevel().name(), cm.message() + " (line " + cm.lineNumber() + ")");
                }
                return super.onConsoleMessage(cm);
            }
        });

        setContentView(webView);
        handleIncomingIntent(getIntent());
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (firstResume) {
            firstResume = false;
            return;
        }
        if (webView != null) {
            callJs("window.__onAppResumed && window.__onAppResumed();");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_SEND.equals(intent.getAction()) && intent.getType() != null && intent.getType().startsWith("video/")) {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) {
                selectedVideoUri = uri;
                selectedVideoName = resolveDisplayName(uri);
                if (webView != null) notifyVideoSelected();
            }
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS) {
            int res = tts.setLanguage(new Locale("hi", "IN"));
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(new Locale("en", "IN"));
            }
            indexVoices();
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    callJs("window.__onNativeTtsDone && window.__onNativeTtsDone(" + JSONObject.quote(utteranceId) + ");");
                }

                @Override
                public void onError(String utteranceId) {
                    callJs("window.__onNativeTtsError && window.__onNativeTtsError(" + JSONObject.quote("TTS error: " + utteranceId) + ");");
                }
            });
            ttsReady = true;
            pushVoicesToJs();
        } else {
            ttsReady = false;
            callJs("window.__onNativeTtsReady && window.__onNativeTtsReady(false, []);");
        }
    }

    private void indexVoices() {
        indianVoices.clear();
        try {
            Set<Voice> all = tts.getVoices();
            if (all == null) return;
            for (Voice v : all) {
                if (v == null || v.getLocale() == null) continue;
                String lang = v.getLocale().toLanguageTag().toLowerCase();
                if (lang.startsWith("hi") || lang.equals("en-in") || lang.startsWith("en-")) {
                    indianVoices.add(v);
                }
            }
            indianVoices.sort(Comparator.comparingInt((Voice v) -> {
                String l = v.getLocale().toLanguageTag().toLowerCase();
                if (l.startsWith("hi-in")) return 0;
                if (l.equals("en-in")) return 1;
                if (l.startsWith("en-")) return 2;
                return 3;
            }).thenComparing(Voice::getName));
        } catch (Exception ignored) {}
    }

    private void pushVoicesToJs() {
        JSONArray arr = new JSONArray();
        for (int i = 0; i < Math.min(indianVoices.size(), 40); i++) {
            Voice v = indianVoices.get(i);
            try {
                JSONObject o = new JSONObject();
                o.put("name", v.getName());
                o.put("lang", v.getLocale().toLanguageTag());
                o.put("offline", !v.isNetworkConnectionRequired());
                arr.put(o);
            } catch (Exception ignored) {}
        }
        callJs("window.__onNativeTtsReady && window.__onNativeTtsReady(true, " + arr.toString() + ");");
    }

    private void callJs(String script) {
        if (webView == null) return;
        runOnUiThread(() -> webView.evaluateJavascript(script, null));
    }

    private String resolveDisplayName(Uri uri) {
        String result = "selected-file";
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) result = cursor.getString(idx);
            }
        } catch (Exception ignored) {}
        return result;
    }

    private void notifyVideoSelected() {
        String name = selectedVideoName.isEmpty() ? "selected-video.mp4" : selectedVideoName;
        String uriStr = selectedVideoUri != null ? selectedVideoUri.toString() : "";
        callJs("window.__onVideoPicked && window.__onVideoPicked(" + JSONObject.quote(name) + "," + JSONObject.quote(uriStr) + ");");
    }

    private void copyToClipboard(String label, String text) {
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText(label != null ? label : "Text", text != null ? text : ""));
        }
    }

    private void inspectApkUri(Uri uri) {
        new Thread(() -> {
            File tmp = new File(getCacheDir(), "raksha_inspect.apk");
            JSONObject report = new JSONObject();
            try {
                String displayName = resolveDisplayName(uri);
                long sizeBytes = 0;
                try (InputStream is = getContentResolver().openInputStream(uri);
                     FileOutputStream fos = new FileOutputStream(tmp)) {
                    if (is == null) throw new Exception("APK file open nahi ho payi");
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = is.read(buf)) != -1) {
                        fos.write(buf, 0, n);
                        sizeBytes += n;
                    }
                }
                PackageManager pm = getPackageManager();
                PackageInfo pi = pm.getPackageArchiveInfo(tmp.getAbsolutePath(), PackageManager.GET_PERMISSIONS);
                if (pi == null) throw new Exception("Valid Android APK nahi hai (corrupted ya incomplete download ho sakta hai).");

                if (pi.applicationInfo != null) {
                    pi.applicationInfo.sourceDir = tmp.getAbsolutePath();
                    pi.applicationInfo.publicSourceDir = tmp.getAbsolutePath();
                }
                String label = displayName;
                int minSdk = 0;
                int targetSdk = 0;
                if (pi.applicationInfo != null) {
                    try { label = String.valueOf(pm.getApplicationLabel(pi.applicationInfo)); } catch (Exception ignored) {}
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) minSdk = pi.applicationInfo.minSdkVersion;
                    targetSdk = pi.applicationInfo.targetSdkVersion;
                }
                long vCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? pi.getLongVersionCode() : pi.versionCode;
                boolean compatible = (minSdk <= Build.VERSION.SDK_INT);

                JSONArray risky = new JSONArray();
                JSONArray allPerms = new JSONArray();
                if (pi.requestedPermissions != null) {
                    for (String perm : pi.requestedPermissions) {
                        allPerms.put(perm);
                        if (HIGH_RISK_PERMS.contains(perm)) {
                            risky.put(perm.replace("android.permission.", ""));
                        }
                    }
                }

                report.put("ok", true);
                report.put("fileName", displayName);
                report.put("appLabel", label);
                report.put("packageName", pi.packageName);
                report.put("versionName", pi.versionName != null ? pi.versionName : "?");
                report.put("versionCode", vCode);
                report.put("minSdk", minSdk);
                report.put("targetSdk", targetSdk);
                report.put("phoneSdk", Build.VERSION.SDK_INT);
                report.put("compatible", compatible);
                report.put("sizeKb", Math.round(sizeBytes / 1024.0));
                report.put("permCount", allPerms.length());
                report.put("riskyPerms", risky);
            } catch (Exception e) {
                try {
                    report.put("ok", false);
                    report.put("error", String.valueOf(e.getMessage()));
                } catch (Exception ignored) {}
            } finally {
                if (tmp.exists()) tmp.delete();
            }
            callJs("window.__onApkInspected && window.__onApkInspected(" + report.toString() + ");");
        }).start();
    }

    private List<JSONObject> scanShareTargets() {
        Map<String, JSONObject> byPkg = new LinkedHashMap<>();
        PackageManager pm = getPackageManager();
        String selfPkg = getPackageName();
        String[] mimes = new String[]{"video/*", "text/plain"};

        for (String mime : mimes) {
            Intent probe = new Intent(Intent.ACTION_SEND);
            probe.setType(mime);
            List<ResolveInfo> resolved;
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    resolved = pm.queryIntentActivities(probe, PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_DEFAULT_ONLY));
                } else {
                    resolved = pm.queryIntentActivities(probe, PackageManager.MATCH_DEFAULT_ONLY);
                }
            } catch (Exception e) {
                resolved = Collections.emptyList();
            }

            for (ResolveInfo ri : resolved) {
                if (ri == null || ri.activityInfo == null) continue;
                String pkg = ri.activityInfo.packageName;
                if (pkg == null || pkg.equals(selfPkg)) continue;

                String appLabel;
                try {
                    appLabel = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
                } catch (Exception e) {
                    appLabel = String.valueOf(ri.loadLabel(pm));
                }

                try {
                    JSONObject obj = byPkg.get(pkg);
                    if (obj == null) {
                        obj = new JSONObject();
                        obj.put("pkg", pkg);
                        obj.put("label", appLabel);
                        obj.put("videoActivity", "");
                        obj.put("textActivity", "");
                        obj.put("video", false);
                        obj.put("text", false);
                        byPkg.put(pkg, obj);
                    }
                    if ("video/*".equals(mime) && !obj.optBoolean("video", false)) {
                        obj.put("video", true);
                        obj.put("videoActivity", ri.activityInfo.name);
                    } else if ("text/plain".equals(mime) && !obj.optBoolean("text", false)) {
                        obj.put("text", true);
                        obj.put("textActivity", ri.activityInfo.name);
                    }
                } catch (Exception ignored) {}
            }
        }

        List<JSONObject> list = new ArrayList<>(byPkg.values());
        list.sort(Comparator.comparing(o -> o.optString("label", "").toLowerCase()));
        return list;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK_VIDEO && resultCode == RESULT_OK && data != null && data.getData() != null) {
            selectedVideoUri = data.getData();
            try {
                getContentResolver().takePersistableUriPermission(selectedVideoUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored) {}
            selectedVideoName = resolveDisplayName(selectedVideoUri);
            notifyVideoSelected();
            Toast.makeText(this, "Video ready: " + selectedVideoName, Toast.LENGTH_SHORT).show();
        } else if (requestCode == REQ_PICK_APK && resultCode == RESULT_OK && data != null && data.getData() != null) {
            inspectApkUri(data.getData());
            Toast.makeText(this, "Raksha APK check kar raha hai...", Toast.LENGTH_SHORT).show();
        } else if (requestCode == REQ_VOICE_INPUT && resultCode == RESULT_OK && data != null) {
            ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (results != null && !results.isEmpty()) {
                JSONArray arr = new JSONArray();
                for (int i = 0; i < Math.min(results.size(), 3); i++) {
                    arr.put(results.get(i));
                }
                callJs("window.__onNativeSpeechCandidates && window.__onNativeSpeechCandidates(" + arr.toString() + ");");
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        super.onDestroy();
    }

    public class AndroidBridge {
        @JavascriptInterface
        public boolean isAvailable() { return true; }

        @JavascriptInterface
        public boolean isTtsReady() { return ttsReady; }

        @JavascriptInterface
        public boolean hasVideoSelected() { return selectedVideoUri != null; }

        // ---------- RAKSHA PHONE INFO, APK CHECKER & DOWNLOAD MANAGER ----------
        @JavascriptInterface
        public String getDeviceInfo() {
            JSONObject o = new JSONObject();
            try {
                o.put("model", Build.MANUFACTURER + " " + Build.MODEL);
                o.put("android", Build.VERSION.RELEASE);
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("abi", (Build.SUPPORTED_ABIS != null && Build.SUPPORTED_ABIS.length > 0) ? Build.SUPPORTED_ABIS[0] : "unknown");
                o.put("allAbis", Build.SUPPORTED_ABIS != null ? TextUtilsJoin(Build.SUPPORTED_ABIS) : "unknown");

                ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
                if (am != null) {
                    ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                    am.getMemoryInfo(mi);
                    o.put("ramTotalGb", String.format(Locale.US, "%.1f", mi.totalMem / (1024.0 * 1024.0 * 1024.0)));
                    o.put("ramFreeGb", String.format(Locale.US, "%.1f", mi.availMem / (1024.0 * 1024.0 * 1024.0)));
                }
                StatFs sf = new StatFs(Environment.getDataDirectory().getAbsolutePath());
                o.put("storageFreeGb", String.format(Locale.US, "%.1f", sf.getAvailableBytes() / (1024.0 * 1024.0 * 1024.0)));

                boolean canInstall = true;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    canInstall = getPackageManager().canRequestPackageInstalls();
                }
                o.put("canInstallUnknown", canInstall);
            } catch (Exception ignored) {}
            return o.toString();
        }

        private String TextUtilsJoin(String[] arr) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < arr.length; i++) {
                if (i > 0) sb.append(", ");
                sb.append(arr[i]);
            }
            return sb.toString();
        }

        @JavascriptInterface
        public String startApkDownload(String urlStr, String filename) {
            JSONObject res = new JSONObject();
            try {
                if (urlStr == null || (!urlStr.startsWith("https://") && !urlStr.startsWith("http://"))) {
                    throw new Exception("Valid http/https URL chahiye.");
                }
                String safeName = (filename == null || filename.trim().isEmpty())
                        ? "raksha-download-" + System.currentTimeMillis() + ".apk"
                        : filename.replaceAll("[^a-zA-Z0-9._-]", "_");
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm == null) throw new Exception("DownloadManager unavailable");

                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(urlStr));
                req.setTitle(safeName);
                req.setDescription("Downloading via Raksha Guard (AI CreatorX)");
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setAllowedOverMetered(true);
                req.setAllowedOverRoaming(true);
                req.setMimeType(safeName.endsWith(".zip") ? "application/zip" : "application/vnd.android.package-archive");
                try {
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName);
                } catch (Exception e) {
                    req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, safeName);
                }
                long id = dm.enqueue(req);
                res.put("ok", true);
                res.put("id", String.valueOf(id));
                res.put("fileName", safeName);
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Download shuru: " + safeName, Toast.LENGTH_SHORT).show());
            } catch (Exception e) {
                try {
                    res.put("ok", false);
                    res.put("error", String.valueOf(e.getMessage()));
                } catch (Exception ignored) {}
            }
            return res.toString();
        }

        @JavascriptInterface
        public String startMediaDownload(String urlStr, String filename, String mimeType) {
            JSONObject res = new JSONObject();
            try {
                if (urlStr == null || (!urlStr.startsWith("https://") && !urlStr.startsWith("http://"))) {
                    throw new Exception("Valid http/https URL chahiye.");
                }
                String safeName = (filename == null || filename.trim().isEmpty())
                        ? "aicreatorx-media-" + System.currentTimeMillis() + ".mp4"
                        : filename.replaceAll("[^a-zA-Z0-9._-]", "_");
                String mime = (mimeType == null || mimeType.trim().isEmpty())
                        ? (safeName.endsWith(".png") ? "image/png" : safeName.endsWith(".jpg") ? "image/jpeg" : "video/mp4")
                        : mimeType.trim();
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm == null) throw new Exception("DownloadManager unavailable");

                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(urlStr));
                req.setTitle(safeName);
                req.setDescription("AI CreatorX Studio media download");
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setAllowedOverMetered(true);
                req.setAllowedOverRoaming(true);
                req.setMimeType(mime);
                try {
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName);
                } catch (Exception e) {
                    req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, safeName);
                }
                long id = dm.enqueue(req);
                res.put("ok", true);
                res.put("id", String.valueOf(id));
                res.put("fileName", safeName);
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Media download shuru: " + safeName, Toast.LENGTH_SHORT).show());
            } catch (Exception e) {
                try {
                    res.put("ok", false);
                    res.put("error", String.valueOf(e.getMessage()));
                } catch (Exception ignored) {}
            }
            return res.toString();
        }

        @JavascriptInterface
        public boolean cancelApkDownload(String idStr) {
            try {
                long id = Long.parseLong(idStr);
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    int removed = dm.remove(id);
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, removed > 0 ? "Download band kar diya!" : "Active download nahi mila.", Toast.LENGTH_SHORT).show());
                    return removed > 0;
                }
            } catch (Exception ignored) {}
            return false;
        }

        @JavascriptInterface
        public String getDownloadStatus(String idStr) {
            JSONObject o = new JSONObject();
            try {
                long id = Long.parseLong(idStr);
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm == null) return o.put("status", "UNKNOWN").toString();
                DownloadManager.Query q = new DownloadManager.Query().setFilterById(id);
                try (Cursor c = dm.query(q)) {
                    if (c != null && c.moveToFirst()) {
                        int st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        long done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                        long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                        String stName = st == DownloadManager.STATUS_SUCCESSFUL ? "SUCCESS"
                                : st == DownloadManager.STATUS_FAILED ? "FAILED"
                                : st == DownloadManager.STATUS_PAUSED ? "PAUSED"
                                : st == DownloadManager.STATUS_RUNNING ? "RUNNING" : "PENDING";
                        o.put("status", stName);
                        o.put("done", done);
                        o.put("total", total);
                        return o.toString();
                    }
                }
                o.put("status", "STOPPED");
            } catch (Exception e) {
                try { o.put("status", "ERROR"); o.put("error", e.getMessage()); } catch (Exception ignored) {}
            }
            return o.toString();
        }

        @JavascriptInterface
        public void openDownloads() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Phone ka Files / Downloads app kholo.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void openInstallSettings() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()));
                        startActivity(i);
                        return;
                    }
                } catch (Exception ignored) {}
                try {
                    startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Settings -> Apps -> Install unknown apps kholo.", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void openAppInfo(String pkg) {
            runOnUiThread(() -> {
                String target = (pkg == null || pkg.isEmpty()) ? getPackageName() : pkg;
                try {
                    Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + target));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "App Info nahi khul paya.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void pickApkToInspect() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/vnd.android.package-archive", "application/octet-stream", "*/*"});
                startActivityForResult(Intent.createChooser(intent, "APK file chuno (Raksha Check)"), REQ_PICK_APK);
            });
        }

        // ---------- UNIVERSAL SOCIAL APPS ----------
        @JavascriptInterface
        public String getInstalledShareApps() {
            JSONArray arr = new JSONArray();
            for (JSONObject o : scanShareTargets()) arr.put(o);
            return arr.toString();
        }

        @JavascriptInterface
        public boolean isAppInstalled(String pkg) {
            if (pkg == null || pkg.isEmpty()) return false;
            try {
                getPackageManager().getPackageInfo(pkg, 0);
                return true;
            } catch (Exception e) {
                return getPackageManager().getLaunchIntentForPackage(pkg) != null;
            }
        }

        @JavascriptInterface
        public void openApp(String pkg, String fallbackUrl) {
            runOnUiThread(() -> {
                if (pkg != null && !pkg.isEmpty()) {
                    try {
                        Intent launch = getPackageManager().getLaunchIntentForPackage(pkg);
                        if (launch != null) {
                            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(launch);
                            return;
                        }
                    } catch (Exception ignored) {}
                }
                if (fallbackUrl != null && !fallbackUrl.isEmpty()) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)));
                        return;
                    } catch (Exception ignored) {}
                }
                Toast.makeText(MainActivity.this, "App installed nahi hai aur URL bhi empty hai.", Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface
        public void refreshVoices() {
            runOnUiThread(() -> {
                if (ttsReady) {
                    indexVoices();
                    pushVoicesToJs();
                }
            });
        }

        @JavascriptInterface
        public void speak(String text, float pitch, float rate, String langTag, String voiceName, String utterId) {
            if (!ttsReady || tts == null) {
                callJs("window.__onNativeTtsError && window.__onNativeTtsError('Android TTS not ready');");
                return;
            }
            runOnUiThread(() -> {
                try {
                    Voice selected = null;
                    if (voiceName != null && !voiceName.isEmpty()) {
                        for (Voice v : indianVoices) {
                            if (v.getName().equals(voiceName)) {
                                selected = v;
                                break;
                            }
                        }
                    }
                    if (selected != null) {
                        tts.setVoice(selected);
                    } else {
                        Locale loc = (langTag != null && langTag.startsWith("hi"))
                                ? new Locale("hi", "IN")
                                : new Locale("en", "IN");
                        int avail = tts.isLanguageAvailable(loc);
                        if (avail >= TextToSpeech.LANG_AVAILABLE) {
                            tts.setLanguage(loc);
                        }
                    }
                    tts.setPitch(Math.max(0.55f, Math.min(1.65f, pitch)));
                    tts.setSpeechRate(Math.max(0.7f, Math.min(1.55f, rate)));
                    Bundle params = new Bundle();
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utterId != null ? utterId : "msg");
                } catch (Exception e) {
                    callJs("window.__onNativeTtsError && window.__onNativeTtsError(" + JSONObject.quote(String.valueOf(e.getMessage())) + ");");
                }
            });
        }

        @JavascriptInterface
        public void stopSpeech() {
            runOnUiThread(() -> {
                if (tts != null) tts.stop();
            });
        }

        @JavascriptInterface
        public void startMic(String langTag) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M &&
                        checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO_PERM);
                    Toast.makeText(MainActivity.this, "Mic permission Allow karo, phir dubara tap karo!", Toast.LENGTH_SHORT).show();
                    return;
                }
                try {
                    String lang = (langTag != null && !langTag.isEmpty()) ? langTag : "en-IN";
                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
                    intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
                    intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1800L);
                    intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "AI CreatorX Head sun raha hai (" + lang + ")...");
                    startActivityForResult(intent, REQ_VOICE_INPUT);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Voice input unavailable on this phone.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void pickVideo() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("video/*");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                startActivityForResult(Intent.createChooser(intent, "1 Video chuno (AI CreatorX)"), REQ_PICK_VIDEO);
            });
        }

        @JavascriptInterface
        public void savePngToGallery(String dataUrl, String filename) {
            new Thread(() -> {
                try {
                    String b64 = dataUrl.contains(",") ? dataUrl.substring(dataUrl.indexOf(",") + 1) : dataUrl;
                    byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                    String safeName = (filename == null || filename.isEmpty()) ? "aicreatorx-thumb.png" : filename;
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    cv.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AICreatorX");
                    }
                    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) throw new Exception("MediaStore returned null");
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) throw new Exception("Output stream null");
                        os.write(bytes);
                    }
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Gallery: Pictures/AICreatorX/" + safeName, Toast.LENGTH_LONG).show());
                    callJs("window.__onPngSaved && window.__onPngSaved(true," + JSONObject.quote(safeName) + ");");
                } catch (Exception e) {
                    callJs("window.__onPngSaved && window.__onPngSaved(false," + JSONObject.quote(String.valueOf(e.getMessage())) + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void copyText(String label, String text) {
            runOnUiThread(() -> {
                copyToClipboard(label, text);
                Toast.makeText(MainActivity.this, "Copied: " + (label != null ? label : "text"), Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface
        public void shareToPlatform(String pkg, String label, String caption) {
            shareMediaToTarget(pkg, "", label, caption, "", false);
        }

        @JavascriptInterface
        public void shareMediaToTarget(String pkg, String activity, String label, String caption, String fallbackUrl, boolean textOnly) {
            runOnUiThread(() -> {
                boolean sendText = textOnly || (selectedVideoUri == null);
                if (!textOnly && selectedVideoUri == null) {
                    Toast.makeText(MainActivity.this, "Video nahi chuna — caption/link share kar rahe hain!", Toast.LENGTH_SHORT).show();
                }
                if (caption != null && !caption.isEmpty()) {
                    copyToClipboard("AI CreatorX Caption", caption);
                }

                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                if (!sendText && selectedVideoUri != null) {
                    shareIntent.setType("video/*");
                    shareIntent.putExtra(Intent.EXTRA_STREAM, selectedVideoUri);
                    shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } else {
                    shareIntent.setType("text/plain");
                }
                shareIntent.putExtra(Intent.EXTRA_TEXT, caption != null ? caption : "");

                if (pkg != null && !pkg.isEmpty() && !pkg.equals("all")) {
                    if (activity != null && !activity.isEmpty()) {
                        try {
                            shareIntent.setComponent(new ComponentName(pkg, activity));
                            startActivity(shareIntent);
                            Toast.makeText(MainActivity.this, label + " khul gaya! Caption copy hai — paste & post!", Toast.LENGTH_LONG).show();
                            return;
                        } catch (Exception ignored) {
                            shareIntent.setComponent(null);
                        }
                    }
                    shareIntent.setPackage(pkg);
                    try {
                        startActivity(shareIntent);
                        Toast.makeText(MainActivity.this, label + " khul gaya! Caption copy hai — paste & post!", Toast.LENGTH_LONG).show();
                        return;
                    } catch (Exception ignored) {
                        shareIntent.setPackage(null);
                    }
                    if (fallbackUrl != null && !fallbackUrl.isEmpty() && !isAppInstalled(pkg)) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)));
                            Toast.makeText(MainActivity.this, label + " app nahi mila — web upload page khola! Caption copy hai.", Toast.LENGTH_LONG).show();
                            return;
                        } catch (Exception ignored) {}
                    }
                }
                startActivity(Intent.createChooser(shareIntent, "Share to " + (label != null && !label.isEmpty() ? label : "any app")));
            });
        }

        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Link nahi khul paya.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void triggerWebhook(String webhookUrl, String jsonPayload) {
            new Thread(() -> {
                try {
                    URL url = new URL(webhookUrl);
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(15000);
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    byte[] bytes = jsonPayload.getBytes(StandardCharsets.UTF_8);
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(bytes);
                    }
                    int code = conn.getResponseCode();
                    InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                    StringBuilder snippet = new StringBuilder();
                    if (is != null) {
                        BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
                        String line;
                        while ((line = br.readLine()) != null) {
                            if (snippet.length() < 160) snippet.append(line);
                        }
                        br.close();
                    }
                    conn.disconnect();
                    boolean ok = code >= 200 && code < 300;
                    String host = url.getHost();
                    addNativeLog(ok ? "WEBHOOK" : "WEBHOOK-ERR", host + " -> HTTP " + code + (ok ? "" : (" " + snippet)));
                    String msg = ok ? ("Webhook OK (HTTP " + code + ")!") : ("Webhook error (HTTP " + code + ")");
                    callJs("window.__onWebhookResult && window.__onWebhookResult(" + ok + "," + JSONObject.quote(msg) + ");");
                } catch (Exception e) {
                    addNativeLog("WEBHOOK-ERR", String.valueOf(e.getMessage()));
                    callJs("window.__onWebhookResult && window.__onWebhookResult(false," + JSONObject.quote("Webhook failed: " + e.getMessage()) + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public String getNativeDiagLogs() {
            JSONArray arr = new JSONArray();
            synchronized (nativeDiagLogs) {
                for (String s : nativeDiagLogs) arr.put(s);
            }
            return arr.toString();
        }

        @JavascriptInterface
        public void clearNativeDiagLogs() {
            nativeDiagLogs.clear();
        }

        @JavascriptInterface
        public void sharePlainText(String subject, String text) {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_SEND);
                    intent.setType("text/plain");
                    if (subject != null && !subject.isEmpty()) {
                        intent.putExtra(Intent.EXTRA_SUBJECT, subject);
                    }
                    intent.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
                    startActivity(Intent.createChooser(intent, "Share Report"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Share sheet nahi khul paya.", Toast.LENGTH_SHORT).show();
                }
            });
        }

        // ---------- v5.0 ZERO-ZAPIER DIRECT CONNECT & AUTO-CAPTION STREAMING BRIDGES ----------
        private long resolveUriSize(Uri uri) {
            try (Cursor c = getContentResolver().query(uri, null, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int idx = c.getColumnIndex(OpenableColumns.SIZE);
                    if (idx >= 0 && !c.isNull(idx)) return c.getLong(idx);
                }
            } catch (Exception ignored) {}
            try (android.content.res.AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(uri, "r")) {
                if (afd != null && afd.getLength() > 0) return afd.getLength();
            } catch (Exception ignored) {}
            return -1;
        }

        private String readStream(InputStream is) throws Exception {
            if (is == null) return "";
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line).append('\n');
            }
            return sb.toString();
        }

        private void emitProgress(String tag, int pct, String msg) {
            callJs("window.__onDirectProgress && window.__onDirectProgress("
                    + JSONObject.quote(tag) + "," + pct + "," + JSONObject.quote(msg) + ");");
        }

        @JavascriptInterface
        public String getSelectedVideoMeta() {
            JSONObject o = new JSONObject();
            try {
                if (selectedVideoUri == null) {
                    o.put("ok", false);
                    return o.toString();
                }
                long sz = resolveUriSize(selectedVideoUri);
                String mime = getContentResolver().getType(selectedVideoUri);
                o.put("ok", true);
                o.put("name", selectedVideoName.isEmpty() ? "video.mp4" : selectedVideoName);
                o.put("sizeBytes", sz);
                o.put("mime", mime != null ? mime : "video/mp4");
            } catch (Exception e) {
                try { o.put("ok", false); o.put("error", e.getMessage()); } catch (Exception ignored) {}
            }
            return o.toString();
        }

        @JavascriptInterface
        public void saveTextFileToDownloads(String filename, String content, String mimeType) {
            new Thread(() -> {
                try {
                    String safeName = (filename == null || filename.trim().isEmpty())
                            ? "aicreatorx-captions.srt"
                            : filename.replaceAll("[^a-zA-Z0-9._-]", "_");
                    String mime = (mimeType == null || mimeType.trim().isEmpty()) ? "application/x-subrip" : mimeType.trim();
                    byte[] data = (content != null ? content : "").getBytes(StandardCharsets.UTF_8);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/AICreatorX");
                        Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (uri == null) throw new Exception("MediaStore Downloads null");
                        try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                            if (os == null) throw new Exception("OutputStream null");
                            os.write(data);
                        }
                    } else {
                        File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "AICreatorX");
                        if (!dir.exists()) dir.mkdirs();
                        try (FileOutputStream fos = new FileOutputStream(new File(dir, safeName))) {
                            fos.write(data);
                        }
                    }
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved: Downloads/AICreatorX/" + safeName, Toast.LENGTH_LONG).show());
                    addNativeLog("SRT", "Saved " + safeName + " (" + data.length + " bytes)");
                } catch (Exception e) {
                    addNativeLog("SRT-ERR", String.valueOf(e.getMessage()));
                    runOnUiThread(() -> Toast.makeText(MainActivity.this, "Save failed: " + e.getMessage(), Toast.LENGTH_LONG).show());
                }
            }).start();
        }

        @JavascriptInterface
        public void uploadAndCaptionViaGemini(String apiKey, String hintTopic) {
            new Thread(() -> {
                try {
                    if (selectedVideoUri == null) throw new Exception("Pehle phone se 1 video select karo!");
                    if (apiKey == null || apiKey.trim().length() < 15) throw new Exception("Valid Gemini API Key (AIza...) Direct Connect mein save karo!");
                    String mime = getContentResolver().getType(selectedVideoUri);
                    if (mime == null || mime.isEmpty()) mime = "video/mp4";
                    long size = resolveUriSize(selectedVideoUri);
                    if (size <= 0) throw new Exception("Video size read nahi ho paya — gallery se dobara select karo.");

                    emitProgress("caption", 5, "Gemini Files resumable session start ho rahi hai...");
                    URL initUrl = new URL("https://generativelanguage.googleapis.com/upload/v1beta/files?key=" + Uri.encode(apiKey.trim()));
                    HttpURLConnection initConn = (HttpURLConnection) initUrl.openConnection();
                    initConn.setRequestMethod("POST");
                    initConn.setDoOutput(true);
                    initConn.setConnectTimeout(15000);
                    initConn.setReadTimeout(30000);
                    initConn.setRequestProperty("X-Goog-Upload-Protocol", "resumable");
                    initConn.setRequestProperty("X-Goog-Upload-Command", "start");
                    initConn.setRequestProperty("X-Goog-Upload-Header-Content-Length", String.valueOf(size));
                    initConn.setRequestProperty("X-Goog-Upload-Header-Content-Type", mime);
                    initConn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    JSONObject meta = new JSONObject().put("file", new JSONObject().put("display_name", selectedVideoName.isEmpty() ? "video.mp4" : selectedVideoName));
                    try (OutputStream os = initConn.getOutputStream()) {
                        os.write(meta.toString().getBytes(StandardCharsets.UTF_8));
                    }
                    int initCode = initConn.getResponseCode();
                    String uploadUrl = initConn.getHeaderField("X-Goog-Upload-URL");
                    if (uploadUrl == null) uploadUrl = initConn.getHeaderField("x-goog-upload-url");
                    String initErr = (initCode >= 400) ? readStream(initConn.getErrorStream()) : "";
                    initConn.disconnect();
                    if (initCode < 200 || initCode >= 300 || uploadUrl == null || uploadUrl.isEmpty()) {
                        throw new Exception("Gemini upload init HTTP " + initCode + " " + initErr);
                    }

                    // Stream video in 64KB chunks (safe even for 200MB+ videos!)
                    HttpURLConnection upConn = (HttpURLConnection) new URL(uploadUrl).openConnection();
                    upConn.setRequestMethod("POST");
                    upConn.setDoOutput(true);
                    upConn.setFixedLengthStreamingMode(size);
                    upConn.setConnectTimeout(20000);
                    upConn.setReadTimeout(300000);
                    upConn.setRequestProperty("Content-Length", String.valueOf(size));
                    upConn.setRequestProperty("X-Goog-Upload-Offset", "0");
                    upConn.setRequestProperty("X-Goog-Upload-Command", "upload, finalize");
                    byte[] buf = new byte[65536];
                    long sent = 0;
                    int lastPct = 5;
                    try (InputStream is = getContentResolver().openInputStream(selectedVideoUri);
                         OutputStream os = upConn.getOutputStream()) {
                        if (is == null) throw new Exception("Video stream open nahi ho paya.");
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            os.write(buf, 0, n);
                            sent += n;
                            int pct = 10 + (int) Math.min(55, (sent * 55) / size);
                            if (pct >= lastPct + 4) {
                                lastPct = pct;
                                emitProgress("caption", pct, "Video Gemini ko stream ho raha hai... " + (sent / (1024 * 1024)) + " / " + Math.max(1, size / (1024 * 1024)) + " MB");
                            }
                        }
                    }
                    int upCode = upConn.getResponseCode();
                    String upBody = readStream(upCode < 300 ? upConn.getInputStream() : upConn.getErrorStream());
                    upConn.disconnect();
                    if (upCode < 200 || upCode >= 300) throw new Exception("Gemini video upload HTTP " + upCode + " " + upBody);

                    JSONObject fileObj = new JSONObject(upBody).optJSONObject("file");
                    if (fileObj == null) throw new Exception("Gemini file metadata missing");
                    String fileName = fileObj.optString("name");
                    String fileUri = fileObj.optString("uri");
                    String state = fileObj.optString("state", "PROCESSING");

                    // Wait for ACTIVE processing
                    int polls = 0;
                    while ("PROCESSING".equalsIgnoreCase(state) && polls < 45) {
                        emitProgress("caption", 68 + Math.min(12, polls / 3), "AI video sun aur samajh raha hai...");
                        Thread.sleep(3000);
                        polls++;
                        HttpURLConnection pollConn = (HttpURLConnection) new URL("https://generativelanguage.googleapis.com/v1beta/" + fileName + "?key=" + Uri.encode(apiKey.trim())).openConnection();
                        pollConn.setConnectTimeout(10000);
                        pollConn.setReadTimeout(15000);
                        String pBody = readStream(pollConn.getResponseCode() < 300 ? pollConn.getInputStream() : pollConn.getErrorStream());
                        pollConn.disconnect();
                        JSONObject pObj = new JSONObject(pBody);
                        state = pObj.optString("state", "FAILED");
                        fileUri = pObj.optString("uri", fileUri);
                    }
                    if (!"ACTIVE".equalsIgnoreCase(state)) {
                        throw new Exception("Video processing state: " + state);
                    }

                    emitProgress("caption", 84, "Katha + Synco + Rango + Aaroh sab milkar pack bana rahe hain...");
                    String prompt = "Watch and listen to this entire video carefully. Hint topic (optional): "
                            + (hintTopic == null ? "" : hintTopic) + ".\n"
                            + "Act as AI CreatorX's 4 specialists collaborating together:\n"
                            + "1. Synco: Accurate timestamped transcript & valid SRT subtitle file matching the spoken words (keep natural Hindi/Hinglish/English language as spoken).\n"
                            + "2. Katha: Scroll-stopping 1-line opening hook + engaging social caption + 6 hashtags including #AICreatorX.\n"
                            + "3. Rango: Punchy thumbnail badge (<=22 chars), line1 (<=16 chars), line2 (<=16 chars).\n"
                            + "4. Aaroh: Clickable honest YouTube title (<=95 chars) + comma-separated tags string.\n"
                            + "Return ONLY valid JSON:\n"
                            + "{\"detected_lang\":\"hi\",\"transcript\":\"...\",\"srt\":\"1\\n00:00:00,000 --> 00:00:03,000\\n...\",\"hook\":\"...\",\"title\":\"...\",\"caption\":\"...\",\"tags\":\"AI CreatorX, tag2, tag3\",\"thumb_badge\":\"...\",\"thumb_line1\":\"...\",\"thumb_line2\":\"...\"}";

                    JSONObject reqBody = new JSONObject();
                    JSONArray parts = new JSONArray();
                    parts.put(new JSONObject().put("file_data", new JSONObject().put("mime_type", mime).put("file_uri", fileUri)));
                    parts.put(new JSONObject().put("text", prompt));
                    reqBody.put("contents", new JSONArray().put(new JSONObject().put("parts", parts)));
                    reqBody.put("generationConfig", new JSONObject().put("responseMimeType", "application/json"));

                    HttpURLConnection genConn = (HttpURLConnection) new URL("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + Uri.encode(apiKey.trim())).openConnection();
                    genConn.setRequestMethod("POST");
                    genConn.setDoOutput(true);
                    genConn.setConnectTimeout(20000);
                    genConn.setReadTimeout(180000);
                    genConn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    try (OutputStream os = genConn.getOutputStream()) {
                        os.write(reqBody.toString().getBytes(StandardCharsets.UTF_8));
                    }
                    int genCode = genConn.getResponseCode();
                    String genBody = readStream(genCode < 300 ? genConn.getInputStream() : genConn.getErrorStream());
                    genConn.disconnect();
                    if (genCode < 200 || genCode >= 300) throw new Exception("Gemini generate HTTP " + genCode + " " + genBody);

                    String rawText = new JSONObject(genBody)
                            .getJSONArray("candidates").getJSONObject(0)
                            .getJSONObject("content").getJSONArray("parts").getJSONObject(0)
                            .getString("text")
                            .replaceAll("```json|```", "").trim();

                    JSONObject outObj = new JSONObject(rawText);
                    outObj.put("ok", true);
                    emitProgress("caption", 100, "Auto-caption + Hook + Thumbnail + SEO Ready!");
                    addNativeLog("AUTOCAP", "Gemini video pack ready (" + (size / 1024) + " KB)");
                    callJs("window.__onAutoCaptionDone && window.__onAutoCaptionDone(" + outObj.toString() + ");");
                } catch (Exception e) {
                    addNativeLog("AUTOCAP-ERR", String.valueOf(e.getMessage()));
                    JSONObject err = new JSONObject();
                    try { err.put("ok", false); err.put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onAutoCaptionDone && window.__onAutoCaptionDone(" + err.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void uploadVideoDirectYouTube(String bearerToken, String title, String description, String tagsCsv, String privacy, String categoryId) {
            new Thread(() -> {
                try {
                    if (selectedVideoUri == null) throw new Exception("Pehle phone se 1 video select karo!");
                    if (bearerToken == null || bearerToken.trim().length() < 20) throw new Exception("YouTube OAuth Bearer Token Direct Connect mein save karo!");
                    long size = resolveUriSize(selectedVideoUri);
                    if (size <= 0) throw new Exception("Video size read nahi ho paya.");
                    String mime = getContentResolver().getType(selectedVideoUri);
                    if (mime == null || mime.isEmpty()) mime = "video/mp4";

                    JSONObject snippet = new JSONObject();
                    snippet.put("title", title != null && !title.trim().isEmpty() ? title.trim() : "AI CreatorX Video");
                    snippet.put("description", description != null ? description : "");
                    snippet.put("categoryId", (categoryId != null && !categoryId.isEmpty()) ? categoryId : "28");
                    if (tagsCsv != null && !tagsCsv.trim().isEmpty()) {
                        JSONArray tags = new JSONArray();
                        for (String t : tagsCsv.split(",")) {
                            String ct = t.trim();
                            if (!ct.isEmpty()) tags.put(ct);
                        }
                        snippet.put("tags", tags);
                    }
                    JSONObject status = new JSONObject();
                    status.put("privacyStatus", (privacy != null && !privacy.isEmpty()) ? privacy : "private");
                    status.put("selfDeclaredMadeForKids", false);
                    JSONObject body = new JSONObject().put("snippet", snippet).put("status", status);

                    emitProgress("youtube", 5, "YouTube Data API v3 resumable session shuru...");
                    HttpURLConnection init = (HttpURLConnection) new URL("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers=true").openConnection();
                    init.setRequestMethod("POST");
                    init.setDoOutput(true);
                    init.setConnectTimeout(15000);
                    init.setReadTimeout(30000);
                    init.setRequestProperty("Authorization", "Bearer " + bearerToken.trim());
                    init.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    init.setRequestProperty("X-Upload-Content-Type", mime);
                    init.setRequestProperty("X-Upload-Content-Length", String.valueOf(size));
                    try (OutputStream os = init.getOutputStream()) {
                        os.write(body.toString().getBytes(StandardCharsets.UTF_8));
                    }
                    int ic = init.getResponseCode();
                    String loc = init.getHeaderField("Location");
                    String iErr = (ic >= 400) ? readStream(init.getErrorStream()) : "";
                    init.disconnect();
                    if (ic < 200 || ic >= 300 || loc == null || loc.isEmpty()) {
                        throw new Exception("YouTube init HTTP " + ic + " " + iErr);
                    }

                    HttpURLConnection put = (HttpURLConnection) new URL(loc).openConnection();
                    put.setRequestMethod("PUT");
                    put.setDoOutput(true);
                    put.setFixedLengthStreamingMode(size);
                    put.setConnectTimeout(20000);
                    put.setReadTimeout(600000);
                    put.setRequestProperty("Content-Type", mime);
                    put.setRequestProperty("Content-Length", String.valueOf(size));
                    byte[] buf = new byte[65536];
                    long sent = 0;
                    int lastPct = 5;
                    try (InputStream is = getContentResolver().openInputStream(selectedVideoUri);
                         OutputStream os = put.getOutputStream()) {
                        if (is == null) throw new Exception("Video file read failed.");
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            os.write(buf, 0, n);
                            sent += n;
                            int pct = 8 + (int) Math.min(90, (sent * 90) / size);
                            if (pct >= lastPct + 3) {
                                lastPct = pct;
                                emitProgress("youtube", pct, "YouTube uploading... " + pct + "% (" + (sent / (1024 * 1024)) + " MB)");
                            }
                        }
                    }
                    int pc = put.getResponseCode();
                    String pBody = readStream(pc < 300 ? put.getInputStream() : put.getErrorStream());
                    put.disconnect();
                    if (pc < 200 || pc >= 300) throw new Exception("YouTube upload HTTP " + pc + " " + pBody);

                    JSONObject res = new JSONObject(pBody);
                    String vid = res.optString("id");
                    JSONObject out = new JSONObject()
                            .put("ok", true)
                            .put("platform", "youtube")
                            .put("videoId", vid)
                            .put("url", "https://www.youtube.com/watch?v=" + vid);
                    emitProgress("youtube", 100, "YouTube LIVE: " + vid);
                    addNativeLog("YT-DIRECT", "Uploaded " + vid);
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                } catch (Exception e) {
                    addNativeLog("YT-DIRECT-ERR", String.valueOf(e.getMessage()));
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("platform", "youtube").put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void uploadThumbDirectYouTube(String bearerToken, String videoId, String pngDataUrl) {
            new Thread(() -> {
                try {
                    if (videoId == null || videoId.isEmpty() || bearerToken == null || bearerToken.trim().length() < 20) {
                        throw new Exception("Missing YouTube videoId or token");
                    }
                    String b64 = pngDataUrl.contains(",") ? pngDataUrl.substring(pngDataUrl.indexOf(",") + 1) : pngDataUrl;
                    byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                    HttpURLConnection c = (HttpURLConnection) new URL("https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=" + Uri.encode(videoId)).openConnection();
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setFixedLengthStreamingMode(bytes.length);
                    c.setRequestProperty("Authorization", "Bearer " + bearerToken.trim());
                    c.setRequestProperty("Content-Type", "image/png");
                    try (OutputStream os = c.getOutputStream()) { os.write(bytes); }
                    int code = c.getResponseCode();
                    String resp = readStream(code < 300 ? c.getInputStream() : c.getErrorStream());
                    c.disconnect();
                    boolean ok = code >= 200 && code < 300;
                    addNativeLog(ok ? "YT-THUMB" : "YT-THUMB-ERR", "HTTP " + code);
                    JSONObject out = new JSONObject().put("ok", ok).put("platform", "youtube_thumb").put("videoId", videoId).put("error", ok ? "" : resp);
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                } catch (Exception e) {
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("platform", "youtube_thumb").put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void publishInstagramDirect(String accessToken, String igUserId, String publicVideoUrl, String coverUrl, String caption) {
            new Thread(() -> {
                try {
                    if (accessToken == null || accessToken.trim().length() < 20) throw new Exception("Meta Graph Token Direct Connect mein daalo!");
                    if (igUserId == null || igUserId.trim().isEmpty()) throw new Exception("IG User ID missing hai!");
                    if (publicVideoUrl == null || !publicVideoUrl.startsWith("https://")) throw new Exception("Instagram API ke liye public https:// MP4 URL chahiye!");

                    emitProgress("instagram", 15, "Instagram container create ho raha hai...");
                    StringBuilder form = new StringBuilder();
                    form.append("media_type=REELS");
                    form.append("&video_url=").append(Uri.encode(publicVideoUrl.trim()));
                    form.append("&caption=").append(Uri.encode(caption != null ? caption : ""));
                    if (coverUrl != null && coverUrl.startsWith("https://")) {
                        form.append("&cover_url=").append(Uri.encode(coverUrl.trim()));
                    }
                    form.append("&access_token=").append(Uri.encode(accessToken.trim()));

                    HttpURLConnection c1 = (HttpURLConnection) new URL("https://graph.facebook.com/v21.0/" + Uri.encode(igUserId.trim()) + "/media").openConnection();
                    c1.setRequestMethod("POST");
                    c1.setDoOutput(true);
                    c1.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                    try (OutputStream os = c1.getOutputStream()) { os.write(form.toString().getBytes(StandardCharsets.UTF_8)); }
                    int code1 = c1.getResponseCode();
                    String b1 = readStream(code1 < 300 ? c1.getInputStream() : c1.getErrorStream());
                    c1.disconnect();
                    if (code1 < 200 || code1 >= 300) throw new Exception("IG create HTTP " + code1 + " " + b1);
                    String creationId = new JSONObject(b1).getString("id");

                    String status = "IN_PROGRESS";
                    int tries = 0;
                    while (!"FINISHED".equalsIgnoreCase(status) && !"ERROR".equalsIgnoreCase(status) && tries < 36) {
                        emitProgress("instagram", 30 + Math.min(55, tries * 2), "Instagram video process kar raha hai... (" + (tries * 5) + "s)");
                        Thread.sleep(5000);
                        tries++;
                        HttpURLConnection st = (HttpURLConnection) new URL("https://graph.facebook.com/v21.0/" + creationId + "?fields=status_code&access_token=" + Uri.encode(accessToken.trim())).openConnection();
                        String sb = readStream(st.getResponseCode() < 300 ? st.getInputStream() : st.getErrorStream());
                        st.disconnect();
                        status = new JSONObject(sb).optString("status_code", "ERROR");
                    }
                    if (!"FINISHED".equalsIgnoreCase(status)) throw new Exception("IG container status: " + status);

                    emitProgress("instagram", 90, "Instagram Reel publish ho raha hai...");
                    HttpURLConnection pub = (HttpURLConnection) new URL("https://graph.facebook.com/v21.0/" + Uri.encode(igUserId.trim()) + "/media_publish").openConnection();
                    pub.setRequestMethod("POST");
                    pub.setDoOutput(true);
                    pub.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                    String pf = "creation_id=" + Uri.encode(creationId) + "&access_token=" + Uri.encode(accessToken.trim());
                    try (OutputStream os = pub.getOutputStream()) { os.write(pf.getBytes(StandardCharsets.UTF_8)); }
                    int pc = pub.getResponseCode();
                    String pb = readStream(pc < 300 ? pub.getInputStream() : pub.getErrorStream());
                    pub.disconnect();
                    if (pc < 200 || pc >= 300) throw new Exception("IG publish HTTP " + pc + " " + pb);
                    String mediaId = new JSONObject(pb).getString("id");

                    String permalink = "";
                    try {
                        HttpURLConnection pm = (HttpURLConnection) new URL("https://graph.facebook.com/v21.0/" + mediaId + "?fields=permalink&access_token=" + Uri.encode(accessToken.trim())).openConnection();
                        permalink = new JSONObject(readStream(pm.getInputStream())).optString("permalink", "");
                        pm.disconnect();
                    } catch (Exception ignored) {}

                    emitProgress("instagram", 100, "Instagram Reel LIVE!");
                    addNativeLog("IG-DIRECT", "Published " + mediaId);
                    JSONObject out = new JSONObject().put("ok", true).put("platform", "instagram").put("mediaId", mediaId).put("url", permalink);
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                } catch (Exception e) {
                    addNativeLog("IG-DIRECT-ERR", String.valueOf(e.getMessage()));
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("platform", "instagram").put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void publishFacebookDirect(String pageToken, String pageId, String publicVideoUrl, String title, String description) {
            new Thread(() -> {
                try {
                    if (pageToken == null || pageToken.trim().length() < 20) throw new Exception("Facebook Page Token Direct Connect mein daalo!");
                    if (pageId == null || pageId.trim().isEmpty()) throw new Exception("Facebook Page ID missing hai!");
                    if (publicVideoUrl == null || !publicVideoUrl.startsWith("https://")) throw new Exception("Public https:// MP4 URL chahiye!");

                    String form = "file_url=" + Uri.encode(publicVideoUrl.trim())
                            + "&title=" + Uri.encode(title != null ? title : "")
                            + "&description=" + Uri.encode(description != null ? description : "")
                            + "&access_token=" + Uri.encode(pageToken.trim());
                    HttpURLConnection c = (HttpURLConnection) new URL("https://graph.facebook.com/v21.0/" + Uri.encode(pageId.trim()) + "/videos").openConnection();
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                    try (OutputStream os = c.getOutputStream()) { os.write(form.getBytes(StandardCharsets.UTF_8)); }
                    int code = c.getResponseCode();
                    String resp = readStream(code < 300 ? c.getInputStream() : c.getErrorStream());
                    c.disconnect();
                    if (code < 200 || code >= 300) throw new Exception("FB publish HTTP " + code + " " + resp);
                    String id = new JSONObject(resp).optString("id");
                    addNativeLog("FB-DIRECT", "Published " + id);
                    JSONObject out = new JSONObject().put("ok", true).put("platform", "facebook").put("mediaId", id).put("url", "https://www.facebook.com/" + id);
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                } catch (Exception e) {
                    addNativeLog("FB-DIRECT-ERR", String.valueOf(e.getMessage()));
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("platform", "facebook").put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onDirectPublishResult && window.__onDirectPublishResult(" + out.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void dispatchCloudRender(String ghToken, String repo, String inputsJson) {
            new Thread(() -> {
                try {
                    if (ghToken == null || ghToken.trim().length() < 12) throw new Exception("GitHub PAT Direct Connect mein daalo!");
                    String r = (repo == null || repo.trim().isEmpty()) ? "shekhawatnitinsingh749-oss/ai-creatorx-voice-studio" : repo.trim();
                    JSONObject body = new JSONObject().put("ref", "main").put("inputs", new JSONObject(inputsJson));
                    HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + r + "/actions/workflows/cloud-render-pipeline.yml/dispatches").openConnection();
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setRequestProperty("Authorization", "Bearer " + ghToken.trim());
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
                    c.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream os = c.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    int code = c.getResponseCode();
                    String resp = code == 204 ? "" : readStream(code < 300 ? c.getInputStream() : c.getErrorStream());
                    c.disconnect();
                    boolean ok = (code == 204 || (code >= 200 && code < 300));
                    addNativeLog(ok ? "CLOUD-RENDER" : "CLOUD-RENDER-ERR", "HTTP " + code);
                    JSONObject out = new JSONObject().put("ok", ok).put("http", code).put("repo", r).put("error", ok ? "" : resp);
                    callJs("window.__onCloudRenderDispatched && window.__onCloudRenderDispatched(" + out.toString() + ");");
                } catch (Exception e) {
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onCloudRenderDispatched && window.__onCloudRenderDispatched(" + out.toString() + ");");
                }
            }).start();
        }

        @JavascriptInterface
        public void pollCloudRender(String ghToken, String repo) {
            new Thread(() -> {
                try {
                    String r = (repo == null || repo.trim().isEmpty()) ? "shekhawatnitinsingh749-oss/ai-creatorx-voice-studio" : repo.trim();
                    HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + r + "/actions/workflows/cloud-render-pipeline.yml/runs?per_page=3").openConnection();
                    c.setRequestProperty("Authorization", "Bearer " + ghToken.trim());
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    c.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
                    int code = c.getResponseCode();
                    String body = readStream(code < 300 ? c.getInputStream() : c.getErrorStream());
                    c.disconnect();
                    if (code < 200 || code >= 300) throw new Exception("GitHub poll HTTP " + code);
                    JSONArray runs = new JSONObject(body).optJSONArray("workflow_runs");
                    JSONObject first = (runs != null && runs.length() > 0) ? runs.getJSONObject(0) : null;
                    JSONObject out = new JSONObject().put("ok", true);
                    if (first != null) {
                        out.put("id", first.optLong("id"));
                        out.put("status", first.optString("status"));
                        out.put("conclusion", first.optString("conclusion"));
                        out.put("htmlUrl", first.optString("html_url"));
                        out.put("releaseUrl", "https://github.com/" + r + "/releases/tag/render-" + first.optLong("id"));
                    } else {
                        out.put("status", "none");
                    }
                    callJs("window.__onCloudRenderStatus && window.__onCloudRenderStatus(" + out.toString() + ");");
                } catch (Exception e) {
                    JSONObject out = new JSONObject();
                    try { out.put("ok", false).put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {}
                    callJs("window.__onCloudRenderStatus && window.__onCloudRenderStatus(" + out.toString() + ");");
                }
            }).start();
        }
    }
}
