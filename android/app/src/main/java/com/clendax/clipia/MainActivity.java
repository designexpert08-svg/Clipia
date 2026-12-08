package com.clendax.clipia;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.hardware.camera2.CameraManager;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.Settings;
import android.telephony.SmsManager;
import androidx.core.content.FileProvider;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.media.AudioManager;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Set;

/**
 * Clipia pour Android.
 *
 * La page de Clipia est affichee dans une WebView, et l'application lui prete
 * la voix d'Android : la reconnaissance vocale et la synthese vocale du
 * telephone, qui ne sont pas disponibles autrement dans une WebView.
 */
public class MainActivity extends AppCompatActivity {

    private static final String HOTE = "designexpert08-svg.github.io";
    private static final String CHEMIN = "/Clipia/";                     // seul ce dossier du site a droit au pont
    private static final String ACCUEIL = "https://" + HOTE + CHEMIN + "app/?source=android";
    private static final int VERSION_PONT = 2;
    private static final String VERSION_APPLI = "10.2.0";

    // Cle de session : donnee UNIQUEMENT au cadre principal de notre page (evaluateJavascript ne
    // s'execute que dans ce cadre). Les iframes, meme sandbox, voient l'objet ClipiaAndroid mais pas
    // cette cle : elles ne peuvent donc appeler aucune fonction sensible (SMS, contacts, reseau...).
    private final String cleSession = nouvelleCle();
    private volatile String urlCourante = "";

    private static String nouvelleCle() {
        byte[] b = new byte[32];
        new java.security.SecureRandom().nextBytes(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    private static boolean estNotreSite(Uri u) {
        if (u == null) return false;
        String p = u.getPath() == null ? "" : u.getPath();
        return "https".equals(u.getScheme()) && HOTE.equals(u.getHost()) && p.startsWith(CHEMIN) && !p.contains("..");
    }

    /** Vrai seulement si l'appel vient de notre page (cle de session) et que la page affichee est bien la notre. */
    private boolean autorise(String cle) {
        if (cle == null || !estNotreSite(Uri.parse(urlCourante))) return false;
        return java.security.MessageDigest.isEqual(cle.getBytes(StandardCharsets.UTF_8), cleSession.getBytes(StandardCharsets.UTF_8));
    }

    /** Boite de dialogue Android bloquante (appelee depuis le fil du pont, jamais depuis le fil principal). */
    private boolean confirmerNatif(final String titre, final String message, final String bouton) {
        if (Looper.myLooper() == Looper.getMainLooper()) return false;
        final java.util.concurrent.CountDownLatch fin = new java.util.concurrent.CountDownLatch(1);
        final boolean[] ok = { false };
        principal.post(() -> {
            try {
                new android.app.AlertDialog.Builder(MainActivity.this)
                    .setTitle(titre).setMessage(message).setCancelable(true)
                    .setPositiveButton(bouton, (d, w) -> { ok[0] = true; })
                    .setNegativeButton("Annuler", (d, w) -> { ok[0] = false; })
                    .setOnDismissListener(d -> fin.countDown())
                    .show();
            } catch (Exception e) { fin.countDown(); }
        });
        try { fin.await(120, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignore) {}
        return ok[0];
    }
    private static final int DEMANDE_MICRO = 4201;
    private static final int DEMANDE_PERM = 4202;
    private boolean assistEnAttente = false;
    private String pairFrag = null;   // lien clipia://pair?... reçu en scannant le QR code du PC

    private boolean capterPair(Intent in) {
        if (in == null) return false;
        Uri d = in.getData();
        if (d != null && "clipia".equals(d.getScheme()) && "pair".equals(d.getHost())) {
            String frag = d.getEncodedQuery() != null ? d.getEncodedQuery() : (d.getFragment() == null ? "" : d.getFragment());
            pairFrag = frag;
            if (vue != null) versJs("window.__clipiaPair&&window.__clipiaPair(" + org.json.JSONObject.quote(frag) + ")");
            return true;
        }
        return false;
    }

    private WebView vue;
    private View horsLigne;
    private final Handler principal = new Handler(Looper.getMainLooper());

    private SpeechRecognizer micro;
    private TextToSpeech voix;
    private boolean voixPrete = false;
    private boolean ecouteEnCours = false;
    /* veille : l'appli guette « Clipia » en silence (bip de la reconnaissance coupé) */
    private boolean bipCoupe = false;
    private boolean couperAuDemarrage = false;
    private boolean auPremierPlan = false;
    private static final int[] FLUX_BIP = {AudioManager.STREAM_MUSIC, AudioManager.STREAM_NOTIFICATION, AudioManager.STREAM_SYSTEM};
    private boolean microDemandeApresPermission = false;
    private ValueCallback<Uri[]> choixCb;
    private final ActivityResultLauncher<Intent> choixFichier = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(), r -> {
            if (choixCb == null) return;
            Uri[] res = null;
            Intent d = r.getData();
            if (r.getResultCode() == RESULT_OK && d != null) {
                if (d.getClipData() != null) {
                    int n = d.getClipData().getItemCount();
                    res = new Uri[n];
                    for (int i = 0; i < n; i++) res[i] = d.getClipData().getItemAt(i).getUri();
                } else if (d.getData() != null) {
                    res = new Uri[]{ d.getData() };
                }
            }
            choixCb.onReceiveValue(res);
            choixCb = null;
        });
    private float vitesseVoix = 1.0f;
    private float hauteurVoix = 1.0f;
    private String uaWeb = "";
    private final HashMap<String, File> synthFichiers = new HashMap<>();
    private String voixChoisie = null;

    // ------------------------------------------------------------------
    // Cycle de vie
    // ------------------------------------------------------------------
    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        setContentView(R.layout.activity_main);

        vue = findViewById(R.id.vue);
        horsLigne = findViewById(R.id.horsLigne);
        findViewById(R.id.bReessayer).setOnClickListener(v -> recharger());

        WebSettings s = vue.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);   // images, vidéos et sons du PC (réseau local, http) dans la discussion « Mon PC »
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        uaWeb = s.getUserAgentString();
        s.setUserAgentString(uaWeb + " ClipiaAndroid/" + VERSION_APPLI);

        vue.setBackgroundColor(0xFF080A1C);
        WebView.setWebContentsDebuggingEnabled(false);

        vue.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (estNotreSite(u)) return false;               // notre site (dossier /clipia/ seulement) : on reste dedans
                ouvrirDehors(u);                                 // le reste : navigateur du telephone
                return true;
            }

            @Override
            public void onPageStarted(WebView w, String url, android.graphics.Bitmap icone) {
                urlCourante = url == null ? "" : url;
            }

            @Override
            public void doUpdateVisitedHistory(WebView w, String url, boolean recharge) {
                urlCourante = url == null ? "" : url;
            }

            @Override
            public void onPageFinished(WebView w, String url) {
                urlCourante = url == null ? "" : url;
                injecterPont();
                if (assistEnAttente) { assistEnAttente = false; versJs("setTimeout(function(){window.__clipiaAssist&&window.__clipiaAssist()},600)"); }
            }

            @Override
            public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) {
                if (r != null && r.isForMainFrame()) montrerHorsLigne(true);
            }
        });

        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (choixCb != null) choixCb.onReceiveValue(null);
                choixCb = cb;
                try {
                    Intent i = p.createIntent();
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    choixFichier.launch(i);
                } catch (Exception e) { choixCb = null; return false; }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest demande) {
                principal.post(() -> {
                    for (String res : demande.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                            if (microAutorise()) { demande.grant(demande.getResources()); return; }
                        }
                    }
                    demande.deny();
                });
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) { return true; }
        });

        // Le bouton retour remonte l'historique de la page avant de quitter.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (vue.canGoBack()) vue.goBack();
                else finish();
            }
        });

        vue.addJavascriptInterface(new Pont(), "ClipiaAndroid");

        preparerVoix();
        recharger();
    }

    @Override
    protected void onDestroy() {
        libererMicro();
        if (voix != null) { voix.stop(); voix.shutdown(); voix = null; }
        if (vue != null) vue.destroy();
        super.onDestroy();
    }

    @Override
    protected void onPause() {
        super.onPause();
        auPremierPlan = false;
        if (voix != null) voix.stop();
        arreterEcouteInterne();
        rendreBip();
    }

    @Override
    protected void onResume() {
        super.onResume();
        auPremierPlan = true;
    }

    private void couperBip() {
        if (bipCoupe) return;
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            for (int f : FLUX_BIP) { try { am.adjustStreamVolume(f, AudioManager.ADJUST_MUTE, 0); } catch (Exception ignore) {} }
            bipCoupe = true;
        } catch (Exception ignore) {}
    }

    private void rendreBip() {
        if (!bipCoupe) return;
        bipCoupe = false;
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            for (int f : FLUX_BIP) { try { am.adjustStreamVolume(f, AudioManager.ADJUST_UNMUTE, 0); } catch (Exception ignore) {} }
        } catch (Exception ignore) {}
    }

    // ------------------------------------------------------------------
    // Chargement de la page
    // ------------------------------------------------------------------
    private void recharger() {
        if (!reseauPresent()) { montrerHorsLigne(true); return; }
        montrerHorsLigne(false);
        if (estAssist(getIntent())) assistEnAttente = true;
        capterPair(getIntent());
        lireAgentNotif(getIntent());
        vue.loadUrl(ACCUEIL);
    }

    private void montrerHorsLigne(boolean oui) {
        horsLigne.setVisibility(oui ? View.VISIBLE : View.GONE);
        vue.setVisibility(oui ? View.GONE : View.VISIBLE);
    }

    private boolean reseauPresent() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (cm == null) return true;
        NetworkCapabilities c = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void ouvrirDehors(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignore) {}
    }

    /** Previent la page qu'elle tourne dans l'application Android. */
    private void injecterPont() {
        // La cle n'est donnee qu'a notre page ; evaluateJavascript ne touche que le cadre principal.
        if (estNotreSite(Uri.parse(urlCourante))) versJs("window.__clipiaCle=" + texteJs(cleSession) + ";");
        versJs("window.dispatchEvent(new Event('clipia-android-pret'))");
    }

    private void versJs(final String code) {
        principal.post(() -> {
            if (vue != null) vue.evaluateJavascript(code, null);
        });
    }

    private static String texteJs(String t) {
        return JSONObject.quote(t == null ? "" : t);
    }

    // ------------------------------------------------------------------
    // Permission micro
    // ------------------------------------------------------------------
    private boolean microAutorise() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] perms, @NonNull int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == DEMANDE_PERM) {
            boolean tous = res.length > 0;
            for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) tous = false;
            versJs("window.__clipiaPerm&&window.__clipiaPerm(" + tous + ")");
            return;
        }
        if (code != DEMANDE_MICRO) return;
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (ok && microDemandeApresPermission) demarrerEcouteInterne();
        else if (!ok) versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur('not-allowed')");
        microDemandeApresPermission = false;
    }

    // ------------------------------------------------------------------
    // Reconnaissance vocale
    // ------------------------------------------------------------------
    private void demarrerEcouteInterne() {
        if (ecouteEnCours) return;

        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur('indisponible')");
            return;
        }
        if (!microAutorise()) {
            microDemandeApresPermission = true;
            ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.RECORD_AUDIO}, DEMANDE_MICRO);
            return;
        }
        if (voix != null && !garderVoix) voix.stop();
        garderVoix = false;

        libererMicro();
        if (couperAuDemarrage) { couperAuDemarrage = false; couperBip(); }
        micro = SpeechRecognizer.createSpeechRecognizer(this);
        micro.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle b) {
                ecouteEnCours = true;
                if (bipCoupe) principal.postDelayed(MainActivity.this::rendreBip, 500);
                versJs("window.__clipiaVoix&&window.__clipiaVoix.debut()");
            }
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float v) { versJs("window.__clipiaVoix&&window.__clipiaVoix.niveau&&window.__clipiaVoix.niveau(" + v + ")"); }
            @Override public void onBufferReceived(byte[] b) {}
            @Override public void onEndOfSpeech() {}

            @Override public void onError(int code) {
                ecouteEnCours = false;
                rendreBip();
                versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur(" + texteJs(nomErreur(code)) + ")");
            }

            @Override public void onResults(Bundle b) {
                ecouteEnCours = false;
                rendreBip();
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                String t = (l != null && !l.isEmpty()) ? l.get(0) : "";
                versJs("window.__clipiaVoix&&window.__clipiaVoix.final(" + texteJs(t) + ")");
            }

            @Override public void onPartialResults(Bundle b) {
                ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (l != null && !l.isEmpty()) {
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.partiel(" + texteJs(l.get(0)) + ")");
                }
            }

            @Override public void onEvent(int i, Bundle b) {}
        });

        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR");
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1300L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1300L);
        try { micro.startListening(i); }
        catch (Exception e) {
            ecouteEnCours = false;
            versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur('demarrage')");
        }
    }

    private void arreterEcouteInterne() {
        if (micro != null) { try { micro.stopListening(); } catch (Exception ignore) {} }
        ecouteEnCours = false;
    }

    private void libererMicro() {
        rendreBip();
        if (micro != null) {
            try { micro.cancel(); micro.destroy(); } catch (Exception ignore) {}
            micro = null;
        }
        ecouteEnCours = false;
    }

    private static String nomErreur(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "not-allowed";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "reseau";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no-speech";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "no-speech";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "occupe";
            default: return "inconnu";
        }
    }

    // ------------------------------------------------------------------
    // Synthese vocale
    // ------------------------------------------------------------------
    private void preparerVoix() {
        voix = new TextToSpeech(this, statut -> {
            voixPrete = (statut == TextToSpeech.SUCCESS);
            if (!voixPrete) {
                if (paroleEnAttente != null) { paroleEnAttente = null; versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleFin()"); }
                voix = null;
                return;
            }
            try { voix.setLanguage(Locale.FRENCH); } catch (Exception ignore) {}
            voix.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) {
                    if (id != null && id.startsWith("synth:")) return;
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleDebut()");
                }
                @Override public void onDone(String id) {
                    if (id != null && id.startsWith("synth:")) { synthTermine(id, true); return; }
                    if (id != null && id.startsWith("clipia:")) return;   // un morceau : la suite arrive
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleFin()");
                }
                @Override public void onError(String id) {
                    if (id != null && id.startsWith("synth:")) { synthTermine(id, false); return; }
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleFin()");
                }
            });
            versJs("window.dispatchEvent(new Event('clipia-voix-prete'))");
            if (paroleEnAttente != null) { final String t = paroleEnAttente; paroleEnAttente = null; principal.post(() -> parlerInterne(t)); }
        });
    }

    private String permDe(String nom) {
        return "sms".equals(nom) ? Manifest.permission.SEND_SMS : Manifest.permission.READ_CONTACTS;
    }

    private void retourInstall(String id, String etat, String msg) {
        versJs("window.__clipiaInstall&&window.__clipiaInstall(" + texteJs(id) + "," + texteJs(etat) + "," + texteJs(msg) + ")");
    }

    private boolean estAssist(Intent i) {
        if (i == null || i.getAction() == null) return false;
        String a = i.getAction();
        return a.equals("com.clendax.clipia.ASSIST") || a.equals(Intent.ACTION_ASSIST);
    }

    // ------------------------------------------------------------------
    // Notifications des agents (« Clipia Chat »)
    // ------------------------------------------------------------------
    private volatile String agentNotif = "";
    private static final String CANAL_AGENTS = "clipia_agents";
    private static final int DEMANDE_NOTIF = 4711;

    private boolean lireAgentNotif(Intent i) {
        if (i == null) return false;
        String a = i.getStringExtra("clipia_agent");
        if (a == null || a.isEmpty()) return false;
        i.removeExtra("clipia_agent");
        agentNotif = a;
        if (vue != null) versJs("window.__clipiaAgent&&window.__clipiaAgent(" + org.json.JSONObject.quote(a) + ")");
        return true;
    }

    /** valeur = JSON {id, titre, texte}. Affiche une notification ; la toucher ouvre la discussion de l'agent. */
    private String notifier(String valeur) {
        try {
            org.json.JSONObject o = new org.json.JSONObject(valeur == null ? "{}" : valeur);
            String id = o.optString("id", "clipia"), titre = o.optString("titre", "Clipia"), texte = o.optString("texte", "");
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, "android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                principal.post(() -> androidx.core.app.ActivityCompat.requestPermissions(this, new String[]{"android.permission.POST_NOTIFICATIONS"}, DEMANDE_NOTIF));
                return "permission";
            }
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CANAL_AGENTS) == null) {
                android.app.NotificationChannel c = new android.app.NotificationChannel(CANAL_AGENTS, "Messages des agents", android.app.NotificationManager.IMPORTANCE_HIGH);
                c.setDescription("Clipia et ses agents te posent une question ou te donnent un résultat.");
                nm.createNotificationChannel(c);
            }
            Intent ouvrir = new Intent(this, MainActivity.class).putExtra("clipia_agent", id).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            android.app.PendingIntent pi = android.app.PendingIntent.getActivity(this, id.hashCode(), ouvrir,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
            androidx.core.app.NotificationCompat.Builder b = new androidx.core.app.NotificationCompat.Builder(this, CANAL_AGENTS)
                    .setSmallIcon(R.mipmap.ic_launcher).setContentTitle(titre).setContentText(texte)
                    .setStyle(new androidx.core.app.NotificationCompat.BigTextStyle().bigText(texte))
                    .setPriority(androidx.core.app.NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(pi);
            androidx.core.app.NotificationManagerCompat.from(this).notify(id.hashCode(), b.build());
            return "ok";
        } catch (SecurityException e) { return "permission"; }
        catch (Exception e) { return String.valueOf(e.getMessage()); }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (lireAgentNotif(intent)) return;
        if (capterPair(intent)) return;
        Uri d = intent.getData();
        if (d != null && "clipia".equals(d.getScheme()) && "oauth".equals(d.getHost()) && vue != null) {
            String frag = d.getFragment() == null ? "" : d.getFragment();
            versJs("window.__clipiaOAuth&&window.__clipiaOAuth(" + org.json.JSONObject.quote(frag) + ")");
            return;
        }
        if (estAssist(intent)) {
            if (vue != null) versJs("window.__clipiaAssist&&window.__clipiaAssist()");
            else assistEnAttente = true;
        }
    }

    /** Écoute pendant que Clipia parle (pour entendre « stop ») : la voix n'est pas coupée. */
    private volatile boolean garderVoix = false;
    /** Texte demandé avant que la synthèse vocale soit prête : dit dès qu'elle l'est. */
    private String paroleEnAttente = null;

    private void parlerInterne(String texte) {
        if (texte == null || texte.trim().isEmpty()) {
            versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleFin()");
            return;
        }
        if (!voixPrete || voix == null) {
            if (voix != null) { paroleEnAttente = texte; return; }   // moteur en cours de démarrage
            versJs("window.__clipiaVoix&&window.__clipiaVoix.paroleFin()");
            return;
        }
        arreterEcouteInterne();
        voix.setSpeechRate(vitesseVoix);
        voix.setPitch(hauteurVoix);
        if (voixChoisie != null) appliquerVoix(voixChoisie);
        // Le moteur refuse les textes trop longs (souvent 4000 caractères) : on découpe en morceaux de phrases.
        int max = 3000;
        try { max = Math.min(3000, TextToSpeech.getMaxSpeechInputLength() - 100); } catch (Exception ignore) {}
        ArrayList<String> morceaux = new ArrayList<>();
        StringBuilder cour = new StringBuilder();
        for (String ph : texte.split("(?<=[.!?…;:])\\s+")) {
            while (ph.length() > max) { if (cour.length() > 0) { morceaux.add(cour.toString()); cour.setLength(0); } morceaux.add(ph.substring(0, max)); ph = ph.substring(max); }
            if (cour.length() + ph.length() + 1 > max && cour.length() > 0) { morceaux.add(cour.toString()); cour.setLength(0); }
            if (cour.length() > 0) cour.append(' ');
            cour.append(ph);
        }
        if (cour.length() > 0) morceaux.add(cour.toString());
        for (int k = 0; k < morceaux.size(); k++) {
            HashMap<String, String> p = new HashMap<>();
            p.put(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, k == morceaux.size() - 1 ? "clipia" : "clipia:" + k);
            voix.speak(morceaux.get(k), k == 0 ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, p);
        }
    }

    /** Fin de la synthese vers un fichier : renvoie le WAV en base64 a la page. */
    private void synthTermine(String id, boolean ok) {
        File f = synthFichiers.remove(id);
        String b64 = "";
        try {
            if (ok && f != null && f.exists()) {
                java.io.FileInputStream in = new java.io.FileInputStream(f);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                in.close();
                b64 = Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
            }
        } catch (Exception e) { ok = false; }
        if (f != null) f.delete();
        versJs("window.__clipiaSynth&&window.__clipiaSynth(" + texteJs(id.substring(6)) + "," + (ok && !b64.isEmpty()) + "," + texteJs(b64) + ")");
    }

    private void appliquerVoix(String nom) {
        try {
            Set<Voice> dispo = voix.getVoices();
            if (dispo == null) return;
            for (Voice v : dispo) {
                if (nom.equals(v.getName())) { voix.setVoice(v); return; }
            }
        } catch (Exception ignore) {}
    }

    private java.io.OutputStream flux; private Uri fluxUri; private String fluxNom = "", fluxMime = "", fluxChemin = "";
    private int fluxCompteur = 0;
    private final HashMap<String, Uri> fichiers = new HashMap<>();
    private void fermerFlux() { try { if (flux != null) flux.close(); } catch (Exception ignore) {} flux = null; }
    private String mimeDe(Uri u) { try { String t = getContentResolver().getType(u); return t == null ? "*/*" : t; } catch (Exception e) { return "*/*"; } }

    // ------------------------------------------------------------------
    // Pont expose a la page
    // ------------------------------------------------------------------
    private class Pont {

        @JavascriptInterface
        public String pairEnAttente() { String f = pairFrag; pairFrag = null; return f == null ? "" : f; }

        @JavascriptInterface
        public String version() { return VERSION_APPLI; }

        @JavascriptInterface
        public int pont() { return VERSION_PONT; }

        /** Empreinte ou visage disponibles ? « ok », « aucune » (rien d'enregistré dans le téléphone) ou « non ». */
        @JavascriptInterface
        public String biometrieDispo(final String cle) {
            if (!autorise(cle)) return "non";
            int r = BiometricManager.from(MainActivity.this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
            if (r == BiometricManager.BIOMETRIC_SUCCESS) return "ok";
            if (r == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED) return "aucune";
            return "non";
        }

        /** Demande l'empreinte ou le visage. Résultat rendu à la page par __clipiaBio(id, etat, message) : ok, annule, echec, erreur. */
        @JavascriptInterface
        public void biometrie(final String cle, final String id, final String titre, final String sousTitre) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                try {
                    BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(titre == null || titre.isEmpty() ? "Clipia" : titre)
                        .setSubtitle(sousTitre == null ? "" : sousTitre)
                        .setNegativeButtonText("Utiliser mon mot de passe")
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                        .build();
                    BiometricPrompt bp = new BiometricPrompt(MainActivity.this, ContextCompat.getMainExecutor(MainActivity.this), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { versJs("window.__clipiaBio&&__clipiaBio(" + texteJs(id) + ",'ok','')"); }
                        @Override public void onAuthenticationError(int code, CharSequence msg) {
                            String etat = (code == BiometricPrompt.ERROR_NEGATIVE_BUTTON || code == BiometricPrompt.ERROR_USER_CANCELED || code == BiometricPrompt.ERROR_CANCELED) ? "annule" : "erreur";
                            versJs("window.__clipiaBio&&__clipiaBio(" + texteJs(id) + "," + texteJs(etat) + "," + texteJs(msg == null ? "" : msg.toString()) + ")");
                        }
                        @Override public void onAuthenticationFailed() { versJs("window.__clipiaBioEssai&&__clipiaBioEssai(" + texteJs(id) + ")"); }
                    });
                    bp.authenticate(info);
                } catch (Exception e) {
                    versJs("window.__clipiaBio&&__clipiaBio(" + texteJs(id) + ",'erreur'," + texteJs(String.valueOf(e.getMessage())) + ")");
                }
            });
        }

        @JavascriptInterface
        public boolean voixNative() { return true; }

        @JavascriptInterface
        public void ecouter(final String cle) {
            if (!autorise(cle)) return; principal.post(MainActivity.this::demarrerEcouteInterne); }

        @JavascriptInterface
        public void guetter(final String cle) {
            if (!autorise(cle)) return;
            principal.post(() -> { if (ecouteEnCours) return; garderVoix = true; demarrerEcouteInterne(); });
        }

        /** Veille : écoute discrète pour entendre « Clipia » (sans bip), seulement appli ouverte. */
        @JavascriptInterface
        public void veiller(final String cle) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                if (ecouteEnCours || !auPremierPlan || !microAutorise()) {
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur('occupe')");
                    return;
                }
                if (voix != null && voix.isSpeaking()) {
                    versJs("window.__clipiaVoix&&window.__clipiaVoix.erreur('occupe')");
                    return;
                }
                couperAuDemarrage = true;
                garderVoix = true;
                demarrerEcouteInterne();
            });
        }

        @JavascriptInterface
        public void annulerEcoute() { principal.post(MainActivity.this::libererMicro); }

        @JavascriptInterface
        public void stopEcoute() { principal.post(MainActivity.this::arreterEcouteInterne); }

        @JavascriptInterface
        public void parler(final String texte) { principal.post(() -> parlerInterne(texte)); }

        @JavascriptInterface
        public void stopParole() {
            principal.post(() -> { if (voix != null) voix.stop(); });
        }

        @JavascriptInterface
        public void reglerVitesse(final float v) {
            vitesseVoix = (v < 0.5f) ? 0.5f : (v > 2.0f ? 2.0f : v);
        }

        @JavascriptInterface
        public void reglerHauteur(final float v) {
            hauteurVoix = (v < 0.5f) ? 0.5f : (v > 2.0f ? 2.0f : v);
        }

        /** Fabrique un fichier WAV de narration. Reponse : __clipiaSynth(id, ok, base64). */
        @JavascriptInterface
        public void synthetiser(final String id, final String texte, final String nomVoix, final float vitesse, final float hauteur) {
            principal.post(() -> {
                if (!voixPrete || voix == null || texte == null || texte.trim().isEmpty()) {
                    versJs("window.__clipiaSynth&&window.__clipiaSynth(" + texteJs(id) + ",false,\"\")");
                    return;
                }
                try {
                    voix.setSpeechRate(vitesse < 0.5f ? 0.5f : (vitesse > 2f ? 2f : vitesse));
                    voix.setPitch(hauteur < 0.5f ? 0.5f : (hauteur > 2f ? 2f : hauteur));
                    if (nomVoix != null && !nomVoix.isEmpty()) appliquerVoix(nomVoix);
                    File f = new File(getCacheDir(), "synth-" + id + ".wav");
                    synthFichiers.put("synth:" + id, f);
                    Bundle b = new Bundle();
                    int r = voix.synthesizeToFile(texte, b, f, "synth:" + id);
                    if (r != TextToSpeech.SUCCESS) synthTermine("synth:" + id, false);
                } catch (Exception e) { synthTermine("synth:" + id, false); }
            });
        }

        @JavascriptInterface
        public void choisirVoix(final String nom) {
            voixChoisie = (nom == null || nom.isEmpty()) ? null : nom;
        }

        @JavascriptInterface
        public String listeVoix() {
            JSONArray out = new JSONArray();
            try {
                if (voix != null && voixPrete && voix.getVoices() != null) {
                    for (Voice v : voix.getVoices()) {
                        String langue = v.getLocale() != null ? v.getLocale().toString() : "";
                        if (!langue.toLowerCase(Locale.ROOT).startsWith("fr")) continue;
                        JSONObject o = new JSONObject();
                        o.put("nom", v.getName());
                        o.put("langue", langue);
                        out.put(o);
                    }
                }
            } catch (Exception ignore) {}
            return out.toString();
        }

        /** Appel vers Clipia sur le PC de la personne (adresse locale en http possible). Reponse rendue a la page par __clipiaPC(id, ok, texte). */
        @JavascriptInterface
        public void requetePC(final String cle, final String id, final String url, final String jeton, final String corps) {
            if (!autorise(cle)) return;
            new Thread(() -> {
                boolean ok = false; String texte;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestMethod("POST");
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(120000);
                    c.setDoOutput(true);
                    c.setRequestProperty("Content-Type", "application/json");
                    c.setRequestProperty("Accept", "application/json");
                    if (jeton != null && !jeton.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + jeton);
                    byte[] b = corps.getBytes(StandardCharsets.UTF_8);
                    try (OutputStream o = c.getOutputStream()) { o.write(b); }
                    int code = c.getResponseCode();
                    java.io.InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    StringBuilder sb = new StringBuilder();
                    if (in != null) {
                        try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                            String l; while ((l = r.readLine()) != null) sb.append(l).append('\n');
                        }
                    }
                    ok = code < 400;
                    texte = ok ? sb.toString() : ("HTTP " + code + " " + sb);
                } catch (Exception e) {
                    texte = String.valueOf(e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
                final boolean fok = ok; final String ft = texte;
                versJs("window.__clipiaPC&&window.__clipiaPC(" + texteJs(id) + "," + fok + "," + texteJs(ft) + ")");
            }).start();
        }

        /** Requete HTTP native (sans restriction CORS). Reponse : __clipiaHttp(id, ok, statut, mime, donnees) ; donnees en base64 si mode = "binaire". */
        @JavascriptInterface
        public void http(final String cle, final String id, final String methode, final String url, final String entetes, final String corpsB64, final String mode) {
            if (!autorise(cle)) return;
            new Thread(() -> {
                boolean ok = false; int code = 0; String mime = ""; String data = "";
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestMethod(methode == null || methode.isEmpty() ? "GET" : methode);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(240000);
                    c.setInstanceFollowRedirects(true);
                    c.setRequestProperty("User-Agent", uaWeb.isEmpty() ? "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" : uaWeb);
                    c.setRequestProperty("Accept", "*/*");
                    if (entetes != null && !entetes.isEmpty()) {
                        JSONObject h = new JSONObject(entetes);
                        java.util.Iterator<String> it = h.keys();
                        while (it.hasNext()) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
                    }
                    if (corpsB64 != null && !corpsB64.isEmpty()) {
                        c.setDoOutput(true);
                        byte[] b = Base64.decode(corpsB64, Base64.DEFAULT);
                        try (OutputStream o = c.getOutputStream()) { o.write(b); }
                    }
                    code = c.getResponseCode();
                    mime = c.getContentType() == null ? "" : c.getContentType();
                    java.io.InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    if (in != null) {
                        byte[] buf = new byte[16384]; int n;
                        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                        in.close();
                    }
                    byte[] rep = bo.toByteArray();
                    ok = code < 400;
                    data = "binaire".equals(mode) ? Base64.encodeToString(rep, Base64.NO_WRAP) : new String(rep, StandardCharsets.UTF_8);
                } catch (Exception e) {
                    data = String.valueOf(e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
                versJs("window.__clipiaHttp&&window.__clipiaHttp(" + texteJs(id) + "," + ok + "," + code + "," + texteJs(mime) + "," + texteJs(data) + ")");
            }).start();
        }

        /** Enregistrement d'un fichier dans Telechargements/Clipia, par morceaux base64. */
        @JavascriptInterface
        public boolean ecrireDebut(final String cle, final String nom, final String mime) {
            if (!autorise(cle)) return false;
            try {
                fermerFlux();
                fluxNom = nom; fluxMime = mime; fluxUri = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, nom);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Clipia");
                    fluxUri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (fluxUri == null) return false;
                    flux = getContentResolver().openOutputStream(fluxUri);
                } else {
                    File d = new File(getExternalFilesDir(null), "Clipia"); d.mkdirs();
                    flux = new FileOutputStream(new File(d, nom));
                    fluxChemin = new File(d, nom).getAbsolutePath();
                }
                return flux != null;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean ecrireMorceau(final String cle, final String b64) {
            if (!autorise(cle)) return false;
            try { flux.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public String ecrireFin(final String cle) {
            if (!autorise(cle)) return "{\"ok\":false}";
            JSONObject o = new JSONObject();
            try {
                fermerFlux();
                String id = "f" + (++fluxCompteur);
                if (fluxUri != null) fichiers.put(id, fluxUri);
                o.put("ok", true); o.put("id", id);
                o.put("chemin", fluxUri != null ? ("Téléchargements/Clipia/" + fluxNom) : fluxChemin);
            } catch (Exception e) { try { o.put("ok", false); } catch (Exception ignore) {} }
            return o.toString();
        }

        @JavascriptInterface
        public void ouvrirFichier(final String cle, final String id) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                Uri u = fichiers.get(id); if (u == null) return;
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, mimeDe(u)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignore) {}
            });
        }

        @JavascriptInterface
        public void partagerFichier(final String cle, final String id) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                Uri u = fichiers.get(id); if (u == null) return;
                try {
                    Intent i = new Intent(Intent.ACTION_SEND).setType(mimeDe(u)).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(i, "Partager").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception ignore) {}
            });
        }

        // ---------------- Systeme : contacts, SMS, applications, installation ----------------
        @JavascriptInterface
        public boolean aPermission(final String nom) {
            return ContextCompat.checkSelfPermission(MainActivity.this, permDe(nom)) == PackageManager.PERMISSION_GRANTED;
        }

        /** Demande une permission (contacts, sms). Reponse : __clipiaPerm(ok). */
        @JavascriptInterface
        public void demanderPermission(final String cle, final String nom) {
            if (!autorise(cle)) return;
            principal.post(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{permDe(nom)}, DEMANDE_PERM));
        }

        /** Cherche dans les contacts : [{nom, numero}] (5 resultats maximum). */
        @JavascriptInterface
        public String contacts(final String cle, final String requete) {
            if (!autorise(cle)) return "{\"permission\":false,\"refuse\":true}";
            JSONArray out = new JSONArray();
            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return "{\"permission\":false}";
            Cursor c = null;
            try {
                String q = requete == null ? "" : requete.trim();
                c = getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                    new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER},
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?", new String[]{"%" + q + "%"},
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC");
                java.util.HashSet<String> vus = new java.util.HashSet<>();
                while (c != null && c.moveToNext() && out.length() < 5) {
                    String nom = c.getString(0), num = c.getString(1);
                    if (num == null) continue;
                    String cleVue = nom + "|" + num.replaceAll("[^0-9+]", "");
                    if (!vus.add(cleVue)) continue;
                    JSONObject o = new JSONObject();
                    o.put("nom", nom); o.put("numero", num);
                    out.put(o);
                }
            } catch (Exception ignore) {
            } finally { if (c != null) c.close(); }
            return out.toString();
        }

        /** Envoie un SMS (apres confirmation dans la page). Retourne "ok" ou un message d'erreur. */
        @JavascriptInterface
        public String envoyerSMS(final String cle, final String numero, final String texte) {
            if (!autorise(cle)) return "refuse";
            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) return "permission";
            // Confirmation NATIVE obligatoire : la page ne peut pas envoyer un SMS sans un appui de la personne.
            if (!confirmerNatif("Envoyer un SMS ?", "À : " + numero + "\n\n" + texte, "Envoyer")) return "annule";
            try {
                SmsManager sm = Build.VERSION.SDK_INT >= 31 ? getSystemService(SmsManager.class) : SmsManager.getDefault();
                ArrayList<String> parts = sm.divideMessage(texte);
                sm.sendMultipartTextMessage(numero, null, parts, null, null);
                return "ok";
            } catch (Exception e) { return String.valueOf(e.getMessage()); }
        }

        /** Ouvre WhatsApp avec le message pre-rempli (la personne appuie sur Envoyer). */
        @JavascriptInterface
        public void ouvrirWhatsApp(final String cle, final String numero, final String texte) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                try {
                    String n = numero.replaceAll("[^0-9]", "");
                    if (n.startsWith("0")) n = "33" + n.substring(1);
                    ouvrirDehors(Uri.parse("https://wa.me/" + n + "?text=" + Uri.encode(texte)));
                } catch (Exception ignore) {}
            });
        }

        @JavascriptInterface
        public String listeApps(final String cle) {
            if (!autorise(cle)) return "[]";
            JSONArray out = new JSONArray();
            try {
                PackageManager pm = getPackageManager();
                Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                ArrayList<JSONObject> l = new ArrayList<>();
                for (ResolveInfo r : pm.queryIntentActivities(i, 0)) {
                    JSONObject o = new JSONObject();
                    o.put("nom", String.valueOf(r.loadLabel(pm)));
                    o.put("pkg", r.activityInfo.packageName);
                    l.add(o);
                }
                java.util.Collections.sort(l, (a, b) -> a.optString("nom").compareToIgnoreCase(b.optString("nom")));
                for (JSONObject o : l) out.put(o);
            } catch (Exception ignore) {}
            return out.toString();
        }

        @JavascriptInterface
        public String iconeApp(final String cle, final String pkg) {
            if (!autorise(cle)) return "";
            try {
                Drawable d = getPackageManager().getApplicationIcon(pkg);
                int t = 96;
                Bitmap b = Bitmap.createBitmap(t, t, Bitmap.Config.ARGB_8888);
                Canvas c = new Canvas(b);
                d.setBounds(0, 0, t, t);
                d.draw(c);
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.PNG, 90, bo);
                return Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public boolean lancerApp(final String cle, final String pkg) {
            if (!autorise(cle)) return false;
            try {
                Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
                if (i == null) return false;
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                final Intent f = i;
                principal.post(() -> startActivity(f));
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean appInstallee(final String cle, final String pkg) {
            if (!autorise(cle)) return false;
            try { getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
        }

        /** Telecharge un APK, verifie son SHA-256, puis ouvre l'installateur Android. Etat : __clipiaInstall(id, etat, message). */
        @JavascriptInterface
        public void installerApk(final String cle, final String id, final String url, final String sha256) {
            if (!autorise(cle)) return;
            new Thread(() -> {
                HttpURLConnection c = null;
                try {
                    if (url == null || !url.startsWith("https://")) { retourInstall(id, "erreur", "Adresse non sécurisée (https obligatoire)."); return; }
                    retourInstall(id, "telechargement", "Téléchargement…");
                    File d = new File(getCacheDir(), "apks"); d.mkdirs();
                    File f = new File(d, "app-" + System.currentTimeMillis() + ".apk");
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(15000); c.setReadTimeout(120000); c.setInstanceFollowRedirects(true);
                    java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                    try (java.io.InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(f)) {
                        byte[] buf = new byte[32768]; int n;
                        while ((n = in.read(buf)) > 0) { o.write(buf, 0, n); md.update(buf, 0, n); }
                    }
                    StringBuilder h = new StringBuilder();
                    for (byte b : md.digest()) h.append(String.format("%02x", b));
                    if (sha256 == null || !h.toString().equalsIgnoreCase(sha256.trim())) { f.delete(); retourInstall(id, "erreur", "Empreinte SHA-256 différente : installation refusée par sécurité."); return; }
                    final File fin = f;
                    principal.post(() -> {
                        try {
                            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                                retourInstall(id, "autorisation", "Autorise Clipia à installer des applications, puis réessaie.");
                                return;
                            }
                            Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fichiers", fin);
                            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(i);
                            retourInstall(id, "ok", "Installateur Android ouvert.");
                        } catch (Exception e) { retourInstall(id, "erreur", String.valueOf(e.getMessage())); }
                    });
                } catch (Exception e) {
                    retourInstall(id, "erreur", String.valueOf(e.getMessage()));
                } finally { if (c != null) c.disconnect(); }
            }).start();
        }

        // ---------------- Fonctions du telephone ----------------
        @JavascriptInterface
        public void appeler(final String cle, final String numero) {
            if (!autorise(cle)) return;
            principal.post(() -> {
                try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(numero))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignore) {}
            });
        }

        /** Actions systeme : camera, reglages, wifi, bluetooth, son, luminosite, alarme (HH:MM), minuteur (secondes), telephone, contacts, messages, galerie, calculatrice, agenda, navigateur, musique, carte. */
        @JavascriptInterface
        public String action(final String cle, final String nom, final String valeur) {
            if (!autorise(cle)) return "refuse";
            if ("quitter".equals(nom)) { principal.post(() -> finishAndRemoveTask()); return "ok"; }
            if ("notifier".equals(nom)) return notifier(valeur);
            try {
                Intent i = null;
                switch (nom) {
                    case "camera": i = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE); break;
                    case "reglages": i = new Intent(Settings.ACTION_SETTINGS); break;
                    case "wifi": i = new Intent(Settings.ACTION_WIFI_SETTINGS); break;
                    case "bluetooth": i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS); break;
                    case "son": i = new Intent(Settings.ACTION_SOUND_SETTINGS); break;
                    case "luminosite": i = new Intent(Settings.ACTION_DISPLAY_SETTINGS); break;
                    case "telephone": i = new Intent(Intent.ACTION_DIAL); break;
                    case "accueil_defaut": i = new Intent(Settings.ACTION_HOME_SETTINGS); break;
                    case "assistant_defaut": i = new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS); break;
                    case "alarme": {
                        String[] hm = valeur.split(":");
                        i = new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, Integer.parseInt(hm[0].trim())).putExtra(AlarmClock.EXTRA_MINUTES, Integer.parseInt(hm[1].trim())).putExtra(AlarmClock.EXTRA_SKIP_UI, false);
                        break; }
                    case "minuteur":
                        i = new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, Integer.parseInt(valeur.trim())).putExtra(AlarmClock.EXTRA_SKIP_UI, false); break;
                    case "contacts": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CONTACTS); break;
                    case "messages": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MESSAGING); break;
                    case "galerie": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_GALLERY); break;
                    case "calculatrice": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALCULATOR); break;
                    case "agenda": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALENDAR); break;
                    case "navigateur": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER); break;
                    case "musique": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MUSIC); break;
                    case "carte": i = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MAPS); break;
                    default: return "inconnu";
                }
                final Intent f = i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                principal.post(() -> { try { startActivity(f); } catch (Exception ignore) {} });
                return "ok";
            } catch (Exception e) { return String.valueOf(e.getMessage()); }
        }

        /** Agent dont la notification a ouvert l'application (vide sinon) ; lu une seule fois. */
        @JavascriptInterface
        public String agentEnAttente() { String a = agentNotif; agentNotif = ""; return a == null ? "" : a; }

        @JavascriptInterface
        public String lampe(final String cle, final boolean on) {
            if (!autorise(cle)) return "refuse";
            try {
                CameraManager cm = (CameraManager) getSystemService(CAMERA_SERVICE);
                cm.setTorchMode(cm.getCameraIdList()[0], on);
                return "ok";
            } catch (Exception e) { return String.valueOf(e.getMessage()); }
        }

        @JavascriptInterface
        public void ouvrirLien(final String cle, final String url) {
            if (!autorise(cle)) return;
            principal.post(() -> ouvrirDehors(Uri.parse(url)));
        }
    }
}
