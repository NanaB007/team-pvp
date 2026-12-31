package fr.nanab.teampvp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Une seule page : l'interface et le calcul sont dans assets. Internet sert seulement a chercher les mises a jour : rien n'est envoye. */
public class Principale extends Activity {
    private static final int FICHIER = 1, DESSUS = 2, ECRAN = 3;
    private static final String MAJ = "https://raw.githubusercontent.com/NanaB007/team-pvp/main/telecharger/maj.json";
    private boolean page, cherche;
    private WebView vue;
    private ValueCallback<Uri[]> attente;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        vue = new WebView(this);
        vue.setBackgroundColor(0xFF0C0D11);
        WebSettings s = vue.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // pour garder tes persos
        s.setAllowFileAccess(true);             // les pages de l'application
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        vue.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:///android_asset/")) return false;
                if (url.startsWith("https://")) {       // liens des sources : dans le navigateur
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { /* pas de navigateur */ }
                }
                return true;
            }
        });
        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> retour, FileChooserParams p) {
                if (attente != null) attente.onReceiveValue(null);
                attente = retour;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Choisis ton fichier team-pvp"), FICHIER);
                } catch (ActivityNotFoundException e) {
                    attente = null;
                    return false;
                }
                return true;
            }
        });
        vue.addJavascriptInterface(new Object() {       // seulement nos pages : les liens s'ouvrent dans le navigateur
            @JavascriptInterface public void bulle() { runOnUiThread(new Runnable() { @Override public void run() { demander(); } }); }
            @JavascriptInterface public void placer(final String etapes) { getSharedPreferences("lecture", MODE_PRIVATE).edit().putString("guide", etapes).commit(); runOnUiThread(new Runnable() { @Override public void run() {
                if (Bulle.ouverte != null && Bulle.ouverte.lancerGuide()) ouvrirJeu(); else demander(); } }); }
            @JavascriptInterface public String lire(String k) { return getSharedPreferences("memoire", MODE_PRIVATE).getString(k, ""); }
            @JavascriptInterface public void garder(String k, String v) { getSharedPreferences("memoire", MODE_PRIVATE).edit().putString(k, v).commit(); }
            @JavascriptInterface public int version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (android.content.pm.PackageManager.NameNotFoundException e) { return Integer.MAX_VALUE; } }
            @JavascriptInterface public void partager(final String t) { runOnUiThread(new Runnable() { @Override public void run() { try { startActivity(android.content.Intent.createChooser(new android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain").putExtra(android.content.Intent.EXTRA_SUBJECT, "Sauvegarde Team PvP").putExtra(android.content.Intent.EXTRA_TEXT, t), "Garder ma sauvegarde")); } catch (RuntimeException e) { } } }); }
            @JavascriptInterface public void copier(final String t) { runOnUiThread(new Runnable() { @Override public void run() { ((android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("Team PvP", t)); } }); }
            @JavascriptInterface public void chercher() { runOnUiThread(new Runnable() { @Override public void run() { chercherMaj(); } }); }
            @JavascriptInterface public void pret() { runOnUiThread(new Runnable() { @Override public void run() { page = true; livrer(); } }); }
        }, "Android");
        setContentView(vue);
        vue.clearCache(true);           // apres une mise a jour, jamais d'ancienne page
        vue.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent donnees) {
        if (code == DESSUS) { if (Settings.canDrawOverlays(this)) demander(); return; }
        if (code == ECRAN) {
            if (resultat == RESULT_OK && donnees != null) {
                startService(new Intent(this, Bulle.class).putExtra(Bulle.CODE, resultat).putExtra(Bulle.DONNEES, donnees));
                ouvrirJeu();
            }
            return;
        }
        if (code != FICHIER || attente == null) return;
        Uri u = resultat == RESULT_OK && donnees != null ? donnees.getData() : null;
        attente.onReceiveValue(u == null ? null : new Uri[]{u});
        attente = null;
    }

    /** Lit le petit fichier des mises a jour, sans bloquer l'appli. La page verifie ce qu'il contient. */
    private void chercherMaj() {
        if (cherche) return; cherche = true;
        new Thread(new Runnable() { @Override public void run() {
            String t = null;
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(MAJ).openConnection();
                try {
                    c.setConnectTimeout(8000); c.setReadTimeout(15000);
                    if (c.getResponseCode() == 200) {
                        java.io.InputStream i = c.getInputStream(); java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] b = new byte[16384];
                        for (int n; (n = i.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > 4000000) throw new java.io.IOException("trop gros"); }
                        t = o.toString("UTF-8");
                    }
                } finally { c.disconnect(); }
            } catch (java.io.IOException e) { t = null; }        // pas d'Internet : l'appli marche quand meme
            final String r = t;
            runOnUiThread(new Runnable() { @Override public void run() {
                cherche = false; if (!isFinishing() && !isDestroyed()) vue.evaluateJavascript("majRecue(" + (r == null ? "null" : org.json.JSONObject.quote(r).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")) + ")", null);
            } });
        } }).start();
    }

    private void ouvrirJeu() {
        Intent jeu = getPackageManager().getLaunchIntentForPackage("com.bandainamcoent.dblegends_ww");
        if (jeu != null) startActivity(jeu); else moveTaskToBack(true);
    }

    /** Les 2 autorisations : se poser au-dessus du jeu, puis voir l'ecran. */
    private void demander() {
        if (!Settings.canDrawOverlays(this)) startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())), DESSUS);
        else startActivityForResult(((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).createScreenCaptureIntent(), ECRAN);
    }

    @Override
    protected void onResume() { super.onResume(); livrer(); }

    /** Ce que la bulle a lu : donne une seule fois a la page. */
    private void livrer() {
        android.content.SharedPreferences p = getSharedPreferences("lecture", MODE_PRIVATE); String r = p.getString("resultat", null);
        if (!page || r == null) return;
        p.edit().remove("resultat").apply(); vue.evaluateJavascript("lecture(" + r + ")", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
    }

    /** Retour : ferme la fiche ou revient a "Ma team" ; sinon quitte. */
    @Override
    public void onBackPressed() {
        vue.evaluateJavascript("window.retour ? retour() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String r) { if (!"true".equals(r)) finish(); }
        });
    }
}
