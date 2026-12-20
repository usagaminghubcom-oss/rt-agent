package com.rtagent.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity {

    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final int PERMISSIONS_REQUEST = 1002;
    private static final String APP_URL = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String APP_HOST = "appassets.androidplatform.net";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private SpeechRecognizer recognizer = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(0xFFF5F6FB);
        window.setNavigationBarColor(0xFFF8F9FC);
        if (Build.VERSION.SDK_INT >= 23) {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(0xFFF5F6FB);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        try {
            tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    ttsReady = (status == TextToSpeech.SUCCESS);
                }
            });
        } catch (Exception ignored) {
            tts = null;
        }

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClientCompat() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request != null && !request.isForMainFrame()) {
                    return false;
                }
                Uri url = request == null ? null : request.getUrl();
                if (url != null && APP_HOST.equals(url.getHost())) {
                    return false;
                }
                openExternalUrl(url);
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            boolean needsMic = false;
                            for (String r : request.getResources()) {
                                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                                    needsMic = true;
                                }
                            }
                            if (needsMic && Build.VERSION.SDK_INT >= 23
                                    && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                request.deny();
                                return;
                            }
                            request.grant(request.getResources());
                        } catch (Exception ignored) {
                        }
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);

                List<String> mimes = new ArrayList<>();
                String[] accept = params.getAcceptTypes();
                if (accept != null) {
                    for (String a : accept) {
                        if (a == null) {
                            continue;
                        }
                        for (String part : a.split(",")) {
                            String m = part.trim().toLowerCase();
                            int semi = m.indexOf(';');
                            if (semi >= 0) {
                                m = m.substring(0, semi).trim();
                            }
                            if (!m.isEmpty() && !mimes.contains(m)) {
                                mimes.add(m);
                            }
                        }
                    }
                }
                String type = "*/*";
                if (mimes.size() == 1) {
                    type = mimes.get(0);
                } else if (mimes.size() > 1) {
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                }
                intent.setType(type);
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, getString(R.string.file_chooser_title)), FILE_CHOOSER_REQUEST);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        webView.addJavascriptInterface(new RtAgentBridge(), "RtAgent");

        if (Build.VERSION.SDK_INT >= 23) {
            List<String> need = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                need.add(Manifest.permission.RECORD_AUDIO);
            }
            if (Build.VERSION.SDK_INT <= 28
                    && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                need.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
            if (!need.isEmpty()) {
                requestPermissions(need.toArray(new String[0]), PERMISSIONS_REQUEST);
            }
        }

        webView.loadUrl(APP_URL);
    }

    private void openExternalUrl(Uri url) {
        if (url == null) {
            return;
        }
        try {
            String scheme = url.getScheme();
            if (url.getHost() != null && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            }
        } catch (Exception ignored) {
        }
    }

    private void initRecognizer() {
        if (recognizer != null) {
            return;
        }
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {
            }

            @Override
            public void onBeginningOfSpeech() {
            }

            @Override
            public void onRmsChanged(float rmsdB) {
            }

            @Override
            public void onBufferReceived(byte[] buffer) {
            }

            @Override
            public void onEndOfSpeech() {
            }

            @Override
            public void onError(int error) {
                sendSpeechText("");
            }

            @Override
            public void onResults(Bundle results) {
                String text = "";
                if (results != null) {
                    ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (list != null && !list.isEmpty()) {
                        text = list.get(0);
                    }
                }
                sendSpeechText(text);
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
            }

            @Override
            public void onEvent(int eventType, Bundle params) {
            }
        });
    }

    private void sendSpeechText(final String text) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    String quoted = JSONObject.quote(text == null ? "" : text);
                    webView.evaluateJavascript("window.RT && window.RT.onSpeechResult && window.RT.onSpeechResult(" + quoted + ")", null);
                } catch (Exception ignored) {
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getClipData() != null) {
                        int n = data.getClipData().getItemCount();
                        results = new Uri[n];
                        for (int i = 0; i < n; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[]{data.getData()};
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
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
        if (recognizer != null) {
            try {
                recognizer.destroy();
            } catch (Exception ignored) {
            }
            recognizer = null;
        }
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private class RtAgentBridge {

        @JavascriptInterface
        public void openExternal(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Uri uri = Uri.parse(url);
                        String scheme = uri.getScheme();
                        if (uri.getHost() != null && ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
                            startActivity(new Intent(Intent.ACTION_VIEW, uri));
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void copyText(final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("RT Agent", text == null ? "" : text));
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void speak(final String text, final String lang, final float rate) {
            if (tts == null || text == null) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (!ttsReady) {
                            return;
                        }
                        Locale loc = new Locale(lang == null || lang.isEmpty() ? "mr" : lang);
                        int res = tts.setLanguage(loc);
                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                            tts.setLanguage(Locale.ENGLISH);
                        }
                        tts.setSpeechRate(rate <= 0 ? 1f : rate);
                        tts.stop();
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "rtagent");
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            if (tts == null) {
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        tts.stop();
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void startListening(final String lang) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= 23
                                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, PERMISSIONS_REQUEST);
                            sendSpeechText("");
                            return;
                        }
                        if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) {
                            sendSpeechText("");
                            return;
                        }
                        initRecognizer();
                        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                        String l = (lang == null || lang.isEmpty()) ? "mr-IN" : lang;
                        if ("mr".equals(l)) {
                            l = "mr-IN";
                        } else if ("hi".equals(l)) {
                            l = "hi-IN";
                        } else if ("en".equals(l)) {
                            l = "en-IN";
                        }
                        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, l);
                        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, l);
                        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                        recognizer.startListening(i);
                    } catch (Exception e) {
                        sendSpeechText("");
                    }
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (recognizer != null) {
                            recognizer.cancel();
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void saveFile(final String base64, final String filename, final String mime) {
            saveBytes(base64, filename, mime);
        }

        @JavascriptInterface
        public void saveVideo(final String base64, final String filename, final String mime) {
            saveBytes(base64, filename, mime);
        }

        private void saveBytes(final String base64, final String filename, final String mime) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String res = "fail";
                    try {
                        if (base64 == null || filename == null) {
                            throw new IllegalArgumentException("bad args");
                        }
                        byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                        if (bytes == null || bytes.length == 0) {
                            throw new IllegalArgumentException("empty");
                        }
                        String safeName = filename.replaceAll("[^A-Za-z0-9._-]", "_");
                        if (safeName.isEmpty()) {
                            safeName = "rt-agent-file";
                        }
                        String m = (mime == null || mime.isEmpty()) ? "application/octet-stream" : mime;
                        if (Build.VERSION.SDK_INT >= 29) {
                            ContentValues values = new ContentValues();
                            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                            values.put(MediaStore.Downloads.MIME_TYPE, m);
                            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/RT Agent");
                            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                            if (uri == null) {
                                throw new IllegalStateException("insert failed");
                            }
                            OutputStream out = getContentResolver().openOutputStream(uri);
                            if (out == null) {
                                throw new IllegalStateException("no stream");
                            }
                            try {
                                out.write(bytes);
                                out.flush();
                            } finally {
                                try {
                                    out.close();
                                } catch (Exception ignored) {
                                }
                            }
                        } else {
                            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "RT Agent");
                            if (!dir.exists() && !dir.mkdirs()) {
                                throw new IllegalStateException("mkdir failed");
                            }
                            File file = new File(dir, safeName);
                            FileOutputStream out = new FileOutputStream(file);
                            try {
                                out.write(bytes);
                                out.flush();
                            } finally {
                                try {
                                    out.close();
                                } catch (Exception ignored) {
                                }
                            }
                        }
                        res = "ok";
                    } catch (Exception e) {
                        res = "fail";
                    }
                    final String result = res;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            String msg = "ok".equals(result)
                                    ? "Downloads → RT Agent मध्ये सेव्ह झालं"
                                    : "फाइल सेव्ह नाही झाली";
                            Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }).start();
        }
    }
}
