package com.aicreatorx.studio;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private static final int REQ_PICK_VIDEO = 1001;
    private static final int REQ_VOICE_INPUT = 1002;
    private static final int REQ_AUDIO_PERM = 1003;

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean firstResume = true;
    private Uri selectedVideoUri = null;
    private String selectedVideoName = "";
    private List<Voice> indianVoices = new ArrayList<>();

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
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> request.grant(request.getResources()));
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
        // Notify JS when user returns from another social app during Multi-Post Queue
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
        String result = "selected-video.mp4";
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

                // Keep clean app label rather than raw share activity name when possible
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

        @JavascriptInterface
        public String getInstalledShareApps() {
            JSONArray arr = new JSONArray();
            for (JSONObject o : scanShareTargets()) {
                arr.put(o);
            }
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
                    // Try exact share activity first if discovered by scanner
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
                    // Fallback to package-scoped share
                    shareIntent.setPackage(pkg);
                    try {
                        startActivity(shareIntent);
                        Toast.makeText(MainActivity.this, label + " khul gaya! Caption copy hai — paste & post!", Toast.LENGTH_LONG).show();
                        return;
                    } catch (Exception ignored) {
                        shareIntent.setPackage(null);
                    }
                    // If app isn't installed and fallbackUrl exists, open official web upload page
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
                    if (is != null) {
                        BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
                        while (br.readLine() != null) {}
                        br.close();
                    }
                    conn.disconnect();
                    boolean ok = code >= 200 && code < 300;
                    String msg = ok ? ("Webhook OK (HTTP " + code + ")!") : ("Webhook error (HTTP " + code + ")");
                    callJs("window.__onWebhookResult && window.__onWebhookResult(" + ok + "," + JSONObject.quote(msg) + ");");
                } catch (Exception e) {
                    callJs("window.__onWebhookResult && window.__onWebhookResult(false," + JSONObject.quote("Webhook failed: " + e.getMessage()) + ");");
                }
            }).start();
        }
    }
}
