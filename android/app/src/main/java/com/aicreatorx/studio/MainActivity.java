package com.aicreatorx.studio;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private static final int REQ_PICK_VIDEO = 1001;
    private static final int REQ_VOICE_INPUT = 1002;
    private static final int REQ_AUDIO_PERM = 1003;

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private Uri selectedVideoUri = null;
    private String selectedVideoName = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getWindow() != null) {
            getWindow().setStatusBarColor(Color.parseColor("#101214"));
            getWindow().setNavigationBarColor(Color.parseColor("#101214"));
        }

        tts = new TextToSpeech(this, this);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#101214"));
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
                if (selectedVideoUri != null) {
                    notifyVideoSelected();
                }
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
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {}

                @Override
                public void onDone(String utteranceId) {
                    callJs("window.__onNativeTtsDone && window.__onNativeTtsDone(" + JSONObject.quote(utteranceId) + ");");
                }

                @Override
                public void onError(String utteranceId) {
                    callJs("window.__onNativeTtsError && window.__onNativeTtsError(" + JSONObject.quote("TTS error on " + utteranceId) + ");");
                }
            });
            ttsReady = true;
            callJs("window.__onNativeTtsReady && window.__onNativeTtsReady(true);");
        } else {
            ttsReady = false;
            callJs("window.__onNativeTtsReady && window.__onNativeTtsReady(false);");
        }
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
                callJs("window.__onNativeSpeechResult && window.__onNativeSpeechResult(" + JSONObject.quote(results.get(0)) + ");");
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
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public boolean isTtsReady() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(String text, float pitch, float rate, String langTag, String utterId) {
            if (!ttsReady || tts == null) {
                callJs("window.__onNativeTtsError && window.__onNativeTtsError('Android TTS not ready');");
                return;
            }
            runOnUiThread(() -> {
                try {
                    Locale loc = (langTag != null && langTag.startsWith("hi"))
                            ? new Locale("hi", "IN")
                            : new Locale("en", "IN");
                    int avail = tts.isLanguageAvailable(loc);
                    if (avail >= TextToSpeech.LANG_AVAILABLE) {
                        tts.setLanguage(loc);
                    }
                    tts.setPitch(Math.max(0.55f, Math.min(1.65f, pitch)));
                    tts.setSpeechRate(Math.max(0.65f, Math.min(1.6f, rate)));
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
                    Toast.makeText(MainActivity.this, "Mic permission allow karo, phir dubara tap karo!", Toast.LENGTH_SHORT).show();
                    return;
                }
                try {
                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag != null ? langTag : "hi-IN");
                    intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "AI CreatorX Squad se boliye...");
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
        public void copyText(String label, String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText(label != null ? label : "Caption", text != null ? text : ""));
                    Toast.makeText(MainActivity.this, "Copied: " + (label != null ? label : "text"), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void shareToPlatform(String pkg, String label, String caption) {
            runOnUiThread(() -> {
                if (selectedVideoUri == null) {
                    Toast.makeText(MainActivity.this, "Pehle upar se 1 video select karo!", Toast.LENGTH_LONG).show();
                    return;
                }
                if (caption != null && !caption.isEmpty()) {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) {
                        cm.setPrimaryClip(ClipData.newPlainText("AI CreatorX Caption", caption));
                    }
                }

                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType("video/*");
                shareIntent.putExtra(Intent.EXTRA_STREAM, selectedVideoUri);
                shareIntent.putExtra(Intent.EXTRA_TEXT, caption != null ? caption : "");
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                if (pkg != null && !pkg.isEmpty() && !pkg.equals("all")) {
                    shareIntent.setPackage(pkg);
                    try {
                        startActivity(shareIntent);
                        Toast.makeText(MainActivity.this, label + " opened! Caption clipboard mein copy hai — paste & post!", Toast.LENGTH_LONG).show();
                        return;
                    } catch (Exception ignored) {
                        shareIntent.setPackage(null);
                        Toast.makeText(MainActivity.this, label + " app nahi mila — share menu khol rahe hain!", Toast.LENGTH_SHORT).show();
                    }
                }
                startActivity(Intent.createChooser(shareIntent, "Share video to all platforms"));
            });
        }

        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(i);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Could not open link.", Toast.LENGTH_SHORT).show();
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
                    BufferedReader br = new BufferedReader(new InputStreamReader(
                            code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream(),
                            StandardCharsets.UTF_8
                    ));
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                    br.close();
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
