package fr.nanab.teampvp;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.json.JSONArray;
import org.json.JSONObject;

/** La bulle posee sur le jeu. Elle REGARDE l'ecran (seulement quand elle est verte) et compte les persos reconnus.
 *  Elle ne touche jamais au jeu, n'enregistre aucune image et n'envoie rien : l'application n'a pas Internet. */
public class Bulle extends Service {
    static final String CODE = "code", DONNEES = "donnees";
    private static final int OR = 0xFFECC767, GRIS = 0xFFB9BDC8, BLANC = 0xFFF6F4EE;

    private final Handler ecran = new Handler(Looper.getMainLooper());
    private HandlerThread fil;
    private Handler fond;
    private WindowManager fenetres;
    private WindowManager.LayoutParams place;
    private LinearLayout boite, menu;
    private Rond rond;
    private TextView texte, voir, astuce, nPersos, nEquips, nJoueurs;
    private int large, haute, avantX = -1, avantY;
    private MediaProjection projection;
    private VirtualDisplay miroir;
    private ImageReader images;
    private Lecteur lecteur;
    private volatile boolean lit, pret, fini;
    private int sautees;
    static Bulle ouverte;                                       // la bulle en cours, ou null
    // le guide : il montre ou toucher pour refaire la team dans le jeu. Il ne touche jamais lui-meme.
    private JSONArray guide;
    private volatile int pas;
    private volatile boolean guideActif;
    private volatile java.util.Set<String> cible = new java.util.HashSet<>();
    private volatile boolean cibleEquip;
    private int[] derniere;
    private LinearLayout barre;
    private android.widget.ImageView gVisage;
    private TextView gTitre, gNom, gAide, gSuivant;
    private View cadre;
    private WindowManager.LayoutParams placeCadre;
    private int restaurerX, restaurerY, decalX, decalY;
    private final Map<String, Map<Integer, Integer>> etoiles = new HashMap<>(), zenkai = new HashMap<>();
    private final Map<String, Integer> equips = new HashMap<>();
    private final Map<String, JSONArray> recos = new java.util.LinkedHashMap<>();         // perso -> equipements conseilles par le jeu
    private final Map<String, JSONArray> inconnus = new java.util.LinkedHashMap<>();       // listes dont le perso n'est pas reconnu : l'application le trouvera
    private final Map<String, Integer> vusInconnus = new HashMap<>(), pierres = new java.util.LinkedHashMap<>(), vusPierres = new HashMap<>();   // pierres : "code|vjr" -> nombre
    private final Map<String, String> panneaux = new HashMap<>();                          // panneau deja lu -> perso
    private final Map<String, Integer> vusEquips = new HashMap<>(), vusPersos = new HashMap<>();   // il faut voir 2 fois avant de croire
    private final Map<String, List<Lecteur.Vu>> equipes = new java.util.LinkedHashMap<>();            // les teams des autres joueurs (page de profil), une par joueur

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent i, int drapeaux, int id) {
        if (i == null || projection != null) return START_NOT_STICKY;
        ouverte = this; startForeground(1, notification());
        fenetres = (WindowManager) getSystemService(WINDOW_SERVICE);
        fil = new HandlerThread("lecture"); fil.start(); fond = new Handler(fil.getLooper());
        try {
            projection = ((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).getMediaProjection(i.getIntExtra(CODE, 0), (Intent) i.getParcelableExtra(DONNEES));
            projection.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { ecran.post(new Runnable() { @Override public void run() { stopSelf(); } }); } }, ecran);
            DisplayMetrics m = new DisplayMetrics(); fenetres.getDefaultDisplay().getRealMetrics(m);
            int l = Math.min(m.widthPixels, m.heightPixels), h = Math.max(m.widthPixels, m.heightPixels);
            int haut = Math.round((float) h * Lecteur.LARGE / l);
            images = ImageReader.newInstance(Lecteur.LARGE, haut, PixelFormat.RGBA_8888, 2);
            miroir = projection.createVirtualDisplay("team-pvp", Lecteur.LARGE, haut, m.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, images.getSurface(), null, fond);
            dessiner();
        } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        fond.post(new Runnable() { @Override public void run() { charger(); } });
        return START_NOT_STICKY;
    }

    private Notification notification() {
        PendingIntent ouvrir = PendingIntent.getActivity(this, 0, new Intent(this, Principale.class), Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = new Notification.Builder(this);
        if (Build.VERSION.SDK_INT >= 26) try {             // les canaux n'existent pas dans la vieille bibliotheque de compilation
            Class<?> c = Class.forName("android.app.NotificationChannel");
            Object canal = c.getConstructor(String.class, CharSequence.class, int.class).newInstance("bulle", "Bulle de lecture", 2);
            android.app.NotificationManager.class.getMethod("createNotificationChannel", c).invoke(getSystemService(NOTIFICATION_SERVICE), canal);
            Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, "bulle");
        } catch (Exception e) { throw new RuntimeException(e); }
        return b.setSmallIcon(R.drawable.notif).setContentTitle("La bulle Team PvP est ouverte").setContentText("Elle lit l'écran seulement quand elle est verte.").setContentIntent(ouvrir).setOngoing(true).build();
    }

    // ---------------------------------------------------------------- dessin
    private int dp(float x) { return Math.round(x * getResources().getDisplayMetrics().density); }

    private GradientDrawable forme(int[] fond, int bord, float rayon) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, fond); g.setCornerRadius(dp(rayon)); if (bord != 0) g.setStroke(dp(1.5f), bord); return g;
    }

    private TextView ecrire(String t, float taille, int couleur, boolean gras) {
        TextView v = new TextView(this); v.setText(t); v.setTextSize(taille); v.setTextColor(couleur); if (gras) v.setTypeface(null, android.graphics.Typeface.BOLD); return v;
    }

    private TextView bouton(String t, boolean dore, View.OnClickListener f) {
        TextView v = ecrire(t, 16, dore ? 0xFF1B1304 : BLANC, true); v.setGravity(Gravity.CENTER); v.setPadding(dp(14), dp(13), dp(14), dp(13));
        GradientDrawable fond = dore ? forme(new int[]{0xFFFFECB3, 0xFFE3BB58, 0xFFBE8C27}, 0xFFFFF3CF, 16) : forme(new int[]{0xFF3B404C, 0xFF23262E}, 0xFF4A505E, 16);
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x66FFFFFF), fond, null)); v.setOnClickListener(f);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(9); v.setLayoutParams(p); return v;
    }

    /** Une petite case : un nombre en grand, son nom dessous. */
    private TextView nombre(LinearLayout ligne, String nom) {
        LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setGravity(Gravity.CENTER); c.setPadding(dp(2), dp(9), dp(2), dp(9)); c.setBackground(forme(new int[]{0xFF0D0F13, 0xFF14161B}, 0xFF3A3F4B, 13));
        TextView n = ecrire("0", 23, OR, true); n.setGravity(Gravity.CENTER); c.addView(n); TextView t = ecrire(nom, 12, GRIS, false); t.setGravity(Gravity.CENTER); t.setSingleLine(true); c.addView(t);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); if (ligne.getChildCount() > 0) p.leftMargin = dp(7); ligne.addView(c, p); return n;
    }

    private void dessiner() {
        DisplayMetrics m = new DisplayMetrics(); fenetres.getDefaultDisplay().getRealMetrics(m); large = m.widthPixels; haute = m.heightPixels;
        boite = new LinearLayout(this); boite.setOrientation(LinearLayout.VERTICAL);
        LinearLayout haut = new LinearLayout(this); haut.setGravity(Gravity.CENTER_VERTICAL);
        rond = new Rond(this, BitmapFactory.decodeResource(getResources(), R.drawable.avant)); haut.addView(rond, new LinearLayout.LayoutParams(dp(76), dp(76)));
        astuce = ecrire("", 14, BLANC, true); astuce.setPadding(dp(13), dp(8), dp(13), dp(8)); astuce.setBackground(forme(new int[]{0xF02C3039, 0xF014161B}, 0xFF5A5130, 14)); astuce.setVisibility(View.GONE);
        haut.addView(astuce, new LinearLayout.LayoutParams(-2, -2)); boite.addView(haut);

        menu = new LinearLayout(this); menu.setOrientation(LinearLayout.VERTICAL); menu.setBackground(forme(new int[]{0xFA2E323C, 0xFA1B1E25, 0xFA121418}, 0xFF6B5A2A, 22)); menu.setPadding(dp(15), dp(14), dp(15), dp(16)); menu.setVisibility(View.GONE);
        texte = ecrire("", 16, BLANC, true); menu.addView(texte);
        LinearLayout ligne = new LinearLayout(this); LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(-1, -2); pl.topMargin = dp(11);
        nPersos = nombre(ligne, "Persos"); nEquips = nombre(ligne, "Équipements"); nJoueurs = nombre(ligne, "Joueurs"); menu.addView(ligne, pl);
        voir = bouton("Voir ma team", true, new View.OnClickListener() { @Override public void onClick(View v) { rendre(); } }); menu.addView(voir);
        menu.addView(bouton("Continuer", false, new View.OnClickListener() { @Override public void onClick(View v) { commencer(); } }));
        TextView f = ecrire("Fermer la bulle", 15, GRIS, false); f.setGravity(Gravity.CENTER); f.setPadding(dp(10), dp(16), dp(10), dp(10)); f.setMinHeight(dp(48)); f.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { stopSelf(); } }); menu.addView(f);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(286), -2); p.topMargin = dp(4); boite.addView(menu, p);

        place = new WindowManager.LayoutParams(-2, -2, Build.VERSION.SDK_INT >= 26 ? 2038 : WindowManager.LayoutParams.TYPE_PHONE, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        place.gravity = Gravity.TOP | Gravity.START; place.x = dp(4); place.y = dp(112);     // en haut : elle ne cache pas la liste
        rond.setOnTouchListener(new View.OnTouchListener() {
            float x, y; int px, py; boolean glisse;
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN: x = e.getRawX(); y = e.getRawY(); px = place.x; py = place.y; glisse = false; break;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - x, dy = e.getRawY() - y;
                        if (!glisse && Math.hypot(dx, dy) > dp(8)) { glisse = true; dire(null); }
                        if (glisse) { place.x = Math.max(0, Math.min(large - dp(76), px + Math.round(dx))); place.y = Math.max(0, Math.min(haute - dp(110), py + Math.round(dy))); placer(); }
                        break;
                    case MotionEvent.ACTION_UP: if (glisse) avantX = -1; else toucher(); break;
                    default: break;
                }
                return true;
            }
        });
        dessinerGuide(); etat(); fenetres.addView(boite, place);
    }

    // ---------------------------------------------------------------- guide
    private void dessinerGuide() {
        barre = new LinearLayout(this); barre.setGravity(Gravity.CENTER_VERTICAL); barre.setPadding(dp(8), dp(6), dp(6), dp(6)); barre.setVisibility(View.GONE);
        barre.setBackground(forme(new int[]{0xFA2E323C, 0xFA16191F}, 0xFFECC767, 18));
        gVisage = new android.widget.ImageView(this); gVisage.setBackground(forme(new int[]{0xFF0D0F13, 0xFF1D2027}, 0xFF6B5A2A, 11)); gVisage.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);
        barre.addView(gVisage, new LinearLayout.LayoutParams(dp(50), dp(50)));
        LinearLayout t = new LinearLayout(this); t.setOrientation(LinearLayout.VERTICAL); t.setPadding(dp(9), 0, dp(4), 0);
        gTitre = ecrire("", 12, OR, true); gNom = ecrire("", 15, BLANC, true); gAide = ecrire("", 12, GRIS, false);
        for (TextView v : new TextView[]{gTitre, gNom, gAide}) { v.setSingleLine(true); v.setEllipsize(android.text.TextUtils.TruncateAt.END); t.addView(v); }
        barre.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        TextView avant = petit("‹", false, "Étape d'avant"), ferme = petit("✕", false, "Fermer le guide"); gSuivant = petit("›", true, "Étape suivante");
        avant.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { if (pas > 0) { pas--; etape(); } } });
        gSuivant.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { if (guide != null && pas < guide.length() - 1) { pas++; etape(); } else finirGuide(); } });
        ferme.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { finirGuide(); } });
        barre.addView(avant); barre.addView(gSuivant); barre.addView(ferme);
        t.setOnTouchListener(new View.OnTouchListener() {       // la barre glisse de haut en bas
            float y; int py;
            @Override public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { y = e.getRawY(); py = place.y; }
                else if (e.getAction() == MotionEvent.ACTION_MOVE) { place.y = Math.max(0, Math.min(haute - dp(90), py + Math.round(e.getRawY() - y))); placer(); }
                return true;
            }
        });
        boite.addView(barre, new LinearLayout.LayoutParams(large - dp(12), -2));

        cadre = new View(this); GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(9)); g.setStroke(dp(4), 0xFFFFC83C); cadre.setBackground(g); cadre.setVisibility(View.GONE);
        placeCadre = new WindowManager.LayoutParams(1, 1, place.type, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.TRANSLUCENT);
        placeCadre.gravity = Gravity.TOP | Gravity.START; placeCadre.alpha = 0.79f;     // au-dela de 0.8, Android 12 bloque les touches a travers
        fenetres.addView(cadre, placeCadre);
    }

    private TextView petit(String t, boolean dore, String nom) {
        TextView v = ecrire(t, 21, dore ? 0xFF1B1304 : BLANC, true); v.setGravity(Gravity.CENTER); v.setContentDescription(nom);
        v.setBackground(dore ? forme(new int[]{0xFFFFECB3, 0xFFBE8C27}, 0xFFFFF3CF, 13) : forme(new int[]{0xFF3B404C, 0xFF23262E}, 0xFF4A505E, 13));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(43), dp(48)); p.leftMargin = dp(5); v.setLayoutParams(p); return v;
    }

    /** Demarre le guide si l'appli en a prepare un. */
    boolean lancerGuide() {
        if (!pret) return false;
        android.content.SharedPreferences p = getSharedPreferences("lecture", Context.MODE_PRIVATE); String s = p.getString("guide", null);
        if (s == null) return false; p.edit().remove("guide").apply();
        try { guide = new JSONArray(s); } catch (org.json.JSONException e) { return false; }
        if (guide.length() == 0) return false;
        lit = false; fermerMenu(); dire(null); etat();
        if (!guideActif) { restaurerX = place.x; restaurerY = place.y; }
        rond.setVisibility(View.GONE); barre.setVisibility(View.VISIBLE); place.x = dp(6); place.y = Math.round(haute * 0.338f); placer();   // sur la ligne de l'assistant : rien d'utile dessous
        pas = 0; guideActif = true; sautees = 1; etape(); return true;
    }

    private void finirGuide() {
        guideActif = false; montrerCadre(null); barre.setVisibility(View.GONE); rond.setVisibility(View.VISIBLE); place.x = restaurerX; place.y = restaurerY; placer(); etat(); dire("Vérifie, puis touche Régler");
    }

    private void etape() {
        montrerCadre(null);
        try {
            JSONObject e = guide.getJSONObject(pas); JSONArray c = e.getJSONArray("codes"); java.util.Set<String> s = new java.util.HashSet<>(); for (int k = 0; k < c.length(); k++) s.add(c.getString(k));
            cibleEquip = e.optBoolean("equip"); cible = s;
            gTitre.setText((pas + 1) + "/" + guide.length() + "  " + e.getString("titre")); gNom.setText(e.getString("nom")); aider(0);
            Bitmap b = null; try { b = dessin("img/" + (cibleEquip ? "e/" : "p/") + c.getString(0) + ".webp"); } catch (java.io.IOException x) { b = null; }
            gVisage.setImageBitmap(b); gSuivant.setText(pas == guide.length() - 1 ? "✓" : "›");
        } catch (org.json.JSONException x) { finirGuide(); return; }
        fond.removeCallbacks(viser); fond.post(new Runnable() { @Override public void run() { if (derniere != null) chercherCible(derniere); viser.run(); } });
    }

    private void aider(int vu) {        // 0 = pas de liste, 1 = liste sans la cible, 2 = trouve
        try { gAide.setText(vu == 2 ? "Touche le cadre doré" : vu == 1 ? "Fais défiler la liste" : guide.getJSONObject(pas).getString("aide")); } catch (org.json.JSONException x) { gAide.setText(""); }
    }

    private final Runnable viser = new Runnable() {
        @Override public void run() {
            if (!guideActif || fini) return;
            try { int[] p = image(); if (p != null) { derniere = p; chercherCible(p); } } catch (RuntimeException e) { if (!fini) android.util.Log.w("TeamPvP", "image ignoree", e); }
            fond.removeCallbacks(this); if (guideActif && !fini) fond.postDelayed(this, 150);
        }
    };

    private void chercherCible(int[] p) {
        final java.util.Set<String> voulu = cible; final boolean eq = cibleEquip;
        List<Lecteur.Vu> v = eq ? lecteur.equips(p) : lecteur.persos(p); Lecteur.Vu t = null; for (Lecteur.Vu x : v) if (voulu.contains(x.code)) { t = x; break; }
        final Lecteur.Vu trouve = t; final boolean liste = !v.isEmpty();
        ecran.post(new Runnable() { @Override public void run() {
            if (!guideActif || fini || voulu != cible) return;
            aider(trouve != null ? 2 : liste ? 1 : 0);
            montrerCadre(trouve == null ? null : eq ? new int[]{trouve.x - 92, trouve.y - 90, 184, 180} : new int[]{trouve.x - 90, trouve.y - 150, 238, 204});
        } });
    }

    /** r = x, y, largeur, hauteur dans l'image de 1080 px. null = cache. */
    private void montrerCadre(int[] r) {
        if (cadre == null || !cadre.isAttachedToWindow()) return;
        if (r == null) { if (cadre.getVisibility() != View.GONE) cadre.setVisibility(View.GONE); return; }
        float f = (float) large / Lecteur.LARGE; final int x = Math.round(r[0] * f), y = Math.round(r[1] * f), l = Math.round(r[2] * f), h = Math.round(r[3] * f);
        if (placeCadre.x != x - decalX || placeCadre.y != y - decalY || placeCadre.width != l || placeCadre.height != h) { placeCadre.x = x - decalX; placeCadre.y = y - decalY; placeCadre.width = l; placeCadre.height = h; fenetres.updateViewLayout(cadre, placeCadre); }
        if (cadre.getVisibility() != View.VISIBLE) cadre.setVisibility(View.VISIBLE);
        cadre.post(new Runnable() { @Override public void run() {       // selon les telephones, la barre du haut decale les fenetres : on mesure et on corrige
            if (fini || cadre.getVisibility() != View.VISIBLE) return; int[] o = new int[2]; cadre.getLocationOnScreen(o); int dx = o[0] - x, dy = o[1] - y;
            if (o[0] >= 0 && o[1] > 0 && Math.abs(dx) + Math.abs(dy) > 2 && Math.abs(dy) < dp(120) && Math.abs(dx) < dp(60)) { decalX += dx; decalY += dy; placeCadre.x = x - decalX; placeCadre.y = y - decalY; fenetres.updateViewLayout(cadre, placeCadre); }
        } });
    }

    private void placer() { if (boite.isAttachedToWindow()) fenetres.updateViewLayout(boite, place); }

    private final Runnable taire = new Runnable() { @Override public void run() { if (!fini) dire(null); } };
    /** Petit mot a cote de la bulle, qui part tout seul. null = rien. */
    private void dire(String t) {
        ecran.removeCallbacks(taire);
        if (t == null || place.x > large / 3) { astuce.setVisibility(View.GONE); return; }     // pas la place a droite
        astuce.setText(t); astuce.setVisibility(View.VISIBLE); ecran.postDelayed(taire, 3500);
    }

    private void etat() {
        if (rond == null) return;
        int n = etoiles.size() + nbEquips(); if (n == 0) n = equipes.size();
        rond.montrer(!pret ? Rond.CHARGE : lit ? Rond.LIT : Rond.REPOS, n);
    }

    private int nbEquips() { int n = 0; for (int e : equips.values()) n += e; return n; }

    private void toucher() {
        if (!pret) { dire("Je me prépare…"); return; }
        if (lit) arreter();
        else if (menu.getVisibility() == View.VISIBLE) fermerMenu();
        else if (etoiles.isEmpty() && equips.isEmpty() && equipes.isEmpty()) commencer();
        else ouvrirMenu();
    }

    private void fermerMenu() {
        menu.setVisibility(View.GONE);
        if (avantX >= 0) { place.x = avantX; place.y = avantY; avantX = -1; placer(); }
    }

    private void ouvrirMenu() {
        dire(null);
        int p = etoiles.size(), e = nbEquips(), nt = equipes.size(); boolean joueurs = p + e == 0 && nt > 0;
        nPersos.setText(String.valueOf(p)); nEquips.setText(String.valueOf(e)); nJoueurs.setText(String.valueOf(nt));
        voir.setText(!joueurs ? "Voir ma team" : nt > 1 ? "Voir les statistiques" : "Voir la team"); voir.setVisibility(p + e + nt == 0 ? View.GONE : View.VISIBLE);
        texte.setText(p + e + nt == 0 ? "Rien reconnu. Ouvre ta liste de persos, ou le profil d'un joueur." : joueurs && nt == 1 ? "La team est lue !" : p > 0 && e == 0 ? "Persos lus ! Pour tes équipements : ouvre leur liste, puis touche « Continuer »." : "C'est lu !");
        // le menu doit tenir dans l'ecran : la bulle se decale, puis revient a sa place
        int x = Math.max(0, Math.min(place.x, large - dp(286) - dp(8))), y = Math.max(0, Math.min(place.y, haute - dp(480)));
        if (x != place.x || y != place.y) { avantX = place.x; avantY = place.y; place.x = x; place.y = y; placer(); }
        menu.setVisibility(View.VISIBLE);
    }

    private void commencer() { fermerMenu(); lit = true; sautees = 0; etat(); dire("Fais défiler doucement"); fond.post(boucle); }

    private void arreter() { lit = false; etat(); ouvrirMenu(); }

    // ---------------------------------------------------------------- lecture
    private void charger() {
        try {
            Lecteur l = new Lecteur(); Map<String, Integer> coul = new HashMap<>();
            BufferedReader r = new BufferedReader(new InputStreamReader(getAssets().open("lecture/couleurs.txt"), "UTF-8"));
            for (String s; (s = r.readLine()) != null; ) { int k = s.lastIndexOf(' '); if (k > 0) coul.put(s.substring(0, k), Integer.parseInt(s.substring(k + 1).trim())); }
            r.close();
            for (int rang : new int[]{7, 6, 5, 4, 3, 2, 1}) { Bitmap b = dessin("lecture/" + rang + ".png"); l.badge(rang, pixels(b), b.getWidth()); }
            final int total = getAssets().list("img/p").length + getAssets().list("img/e").length; int fait = 0;
            for (String d : new String[]{"p", "e"}) for (String f : getAssets().list("img/" + d)) {
                if (fini) { l.fermer(); return; }
                if (++fait % 40 == 0) { final float part = (float) fait / total; ecran.post(new Runnable() { @Override public void run() { if (!fini) rond.avancer(part); } }); }
                Bitmap b = dessin("img/" + d + "/" + f); if (b == null) continue;
                String c = f.substring(0, f.lastIndexOf('.')); Integer k = coul.get(c);
                l.ajouter(c, pixels(b), b.getWidth(), d.equals("e"), k == null ? 31 : k); b.recycle();
            }
            // les nouveaux persos arrives par une mise a jour
            String m = getSharedPreferences("memoire", Context.MODE_PRIVATE).getString("maj", "");
            if (!m.isEmpty()) try {
                JSONObject o = new JSONObject(m), im = o.getJSONObject("images"), co = o.optJSONObject("couleurs"), ps = o.getJSONObject("persos");
                java.util.HashSet<String> deja = new java.util.HashSet<>(java.util.Arrays.asList(getAssets().list("img/p"))); deja.addAll(java.util.Arrays.asList(getAssets().list("img/e")));
                for (java.util.Iterator<String> q = im.keys(); q.hasNext(); ) {
                    String c = q.next(); if (deja.contains(c + ".webp")) continue;
                    byte[] d = android.util.Base64.decode(im.getString(c), 0); Bitmap b = BitmapFactory.decodeByteArray(d, 0, d.length); if (b == null) continue;
                    l.ajouter(c, pixels(b), b.getWidth(), !ps.has(c), co == null ? 31 : co.optInt(c, 31)); b.recycle();
                }
            } catch (org.json.JSONException | IllegalArgumentException e) { android.util.Log.w("TeamPvP", "mise a jour ignoree", e); }
            lecteur = l; pret = true;
        } catch (Exception e) { ecran.post(new Runnable() { @Override public void run() { stopSelf(); } }); return; }
        ecran.post(new Runnable() { @Override public void run() { if (!fini) { etat(); if (!lancerGuide()) dire("Touche-moi pour lire"); } } });
    }

    private Bitmap dessin(String f) throws java.io.IOException { InputStream i = getAssets().open(f); try { return BitmapFactory.decodeStream(i); } finally { i.close(); } }
    private static int[] pixels(Bitmap b) { int[] p = new int[b.getWidth() * b.getHeight()]; b.getPixels(p, 0, b.getWidth(), 0, 0, b.getWidth(), b.getHeight()); return p; }

    private final Runnable boucle = new Runnable() {
        @Override public void run() {
            if (!lit || fini) return;
            try {
                int[] p = image();
                if (p != null) {
                    List<Lecteur.Vu> v = lecteur.persos(p); boolean eq = v.isEmpty();
                    if (eq) {
                        final List<Lecteur.Vu> t = lecteur.team(p);
                        if (!t.isEmpty()) { ecran.post(new Runnable() { @Override public void run() { if (!fini && lit) { StringBuilder k = new StringBuilder(); for (Lecteur.Vu x : t) k.append(x.code).append(x.etoiles).append(' '); equipes.put(k.toString(), t); etat(); } } }); v = t; }
                        else { final List<Lecteur.Vu> r = lecteur.recommandes(p); if (!r.isEmpty()) noterReco(p, r); v = lecteur.equips(p); }
                        if (v == t) { fond.removeCallbacks(this); if (lit && !fini) fond.postDelayed(this, 400); return; }
                    }
                    if (!v.isEmpty() && lit) noter(v, eq);
                }
            } catch (RuntimeException e) { if (!fini) android.util.Log.w("TeamPvP", "image ignoree", e); }
            fond.removeCallbacks(this); if (lit && !fini) fond.postDelayed(this, 120);
        }
    };

    /** Derniere image de l'ecran, 1080 px de large. null = rien de nouveau. */
    private int[] image() {
        Image i = images.acquireLatestImage(); if (i == null) return null;
        try {
            if (sautees++ == 0) return null;                    // la 1re peut etre une vieille image
            Image.Plane pl = i.getPlanes()[0]; ByteBuffer b = pl.getBuffer(); int l = i.getWidth(), h = i.getHeight(), saut = pl.getRowStride();
            int[] p = new int[l * h]; byte[] ligne = new byte[l * 4];
            for (int y = 0; y < h; y++) {
                b.position(y * saut); b.get(ligne, 0, l * 4);
                for (int x = 0, k = 0; x < l; x++, k += 4) p[y * l + x] = 0xFF000000 | (ligne[k] & 255) << 16 | (ligne[k + 1] & 255) << 8 | (ligne[k + 2] & 255);
            }
            return p;
        } finally { i.close(); }
    }

    /** Panneau « Recommande » du jeu : on retient les conseils, et les equipements que le joueur a deja. */
    private void noterReco(int[] p, final List<Lecteur.Vu> r) {
        final StringBuilder k = new StringBuilder(); for (Lecteur.Vu x : r) k.append(x.code).append(' ');
        String deja = r.size() == 5 ? panneaux.get(k.toString()) : null;
        if (deja == null && r.size() >= 4) { Lecteur.Vu q = lecteur.quiReco(p); if (q != null) deja = q.code; }
        final String qui = deja;
        ecran.post(new Runnable() { @Override public void run() {
            if (fini) return;
            for (Lecteur.Vu x : r) if (x.etoiles == 1 && !equips.containsKey(x.code) && points(vusEquips, x.code + "#1", sur(x) ? 2 : 1) >= 2) equips.put(x.code, 1);
            if (qui == null) {
                if (r.size() < 5 || inconnus.containsKey(k.toString())) return;
                if (points(vusInconnus, k.toString(), 1) < 3) { dire("Reste sur « Recommandé »…"); return; }
                JSONArray u = new JSONArray(); for (Lecteur.Vu x : r) u.put(x.code); inconnus.put(k.toString(), u); dire("Recommandés : liste gardée"); return;
            }
            inconnus.remove(k.toString());
            JSONArray a = new JSONArray(); for (Lecteur.Vu x : r) a.put(x.code);
            boolean neuf = !recos.containsKey(qui); if (neuf || recos.get(qui).length() < a.length()) recos.put(qui, a);
            if (r.size() == 5) panneaux.put(k.toString(), qui);
            if (neuf) dire("Recommandés : " + recos.size() + (recos.size() > 1 ? " persos" : " perso")); etat();
        } });
    }

    private static boolean sur(Lecteur.Vu x) { return x.note > 0.85 && x.note - x.second > 0.3; }
    private static int points(Map<String, Integer> m, String k, int n) { int t = (m.containsKey(k) ? m.get(k) : 0) + n; m.put(k, t); return t; }

    private void noter(final List<Lecteur.Vu> v, final boolean eq) {
        ecran.post(new Runnable() { @Override public void run() {
            if (fini) return;
            Map<String, Integer> page = new HashMap<>(), pp = new HashMap<>(); Map<String, Boolean> surs = new HashMap<>();
            for (Lecteur.Vu x : v) {
                if (eq) { if (!x.pierres.isEmpty()) { String q = x.code + "|" + x.pierres; pp.put(q, pp.containsKey(q) ? pp.get(q) + 1 : 1); } page.put(x.code, page.containsKey(x.code) ? page.get(x.code) + 1 : 1); surs.put(x.code, sur(x) && !Boolean.FALSE.equals(surs.get(x.code))); }
                else { points(vusPersos, x.code, x.note > 0.9 && x.note - x.second > 0.2 ? 2 : 1); voter(etoiles, x.code, x.etoiles); voter(zenkai, x.code, x.zenkai); }
            }
            for (Map.Entry<String, Integer> e : pp.entrySet()) for (int j = 1; j <= e.getValue(); j++)
                if (points(vusPierres, e.getKey() + "#" + j, 1) >= 2 && (!pierres.containsKey(e.getKey()) || pierres.get(e.getKey()) < j)) pierres.put(e.getKey(), j);
            for (Map.Entry<String, Integer> e : page.entrySet()) for (int j = 1; j <= e.getValue(); j++)
                if (points(vusEquips, e.getKey() + "#" + j, surs.get(e.getKey()) ? 2 : 1) >= 2 && (!equips.containsKey(e.getKey()) || equips.get(e.getKey()) < j)) equips.put(e.getKey(), j);
            etat();
        } });
    }

    private static void voter(Map<String, Map<Integer, Integer>> m, String c, int n) {
        Map<Integer, Integer> v = m.get(c); if (v == null) m.put(c, v = new HashMap<>());
        v.put(n, v.containsKey(n) ? v.get(n) + 1 : 1);
    }
    private static int gagnant(Map<Integer, Integer> v) { int r = 0, m = -1; for (Map.Entry<Integer, Integer> e : v.entrySet()) if (e.getValue() > m) { m = e.getValue(); r = e.getKey(); } return r; }

    /** Donne le resultat a l'application et ferme la bulle. */
    private void rendre() {
        try {
            JSONObject p = new JSONObject(), e = new JSONObject();
            for (String c : etoiles.keySet()) if (vusPersos.get(c) >= 2) p.put(c, new JSONArray().put(gagnant(etoiles.get(c))).put(gagnant(zenkai.get(c))));
            for (Map.Entry<String, Integer> x : equips.entrySet()) e.put(x.getKey(), x.getValue());
            JSONArray t = new JSONArray();
            for (List<Lecteur.Vu> q : equipes.values()) { JSONArray u = new JSONArray(); for (Lecteur.Vu v : q) u.put(new JSONArray().put(v.code).put(v.etoiles).put(v.zenkai)); t.put(u); }
            getSharedPreferences("lecture", Context.MODE_PRIVATE).edit().putString("resultat", new JSONObject().put("persos", p).put("equips", e).put("teams", t).put("recos", new JSONObject(recos)).put("pierres", new JSONObject(pierres)).put("inconnus", new JSONArray(inconnus.values())).toString()).commit();
        } catch (org.json.JSONException x) { throw new RuntimeException(x); }
        startActivity(new Intent(this, Principale.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        stopSelf();
    }

    @Override
    public void onDestroy() {
        fini = true; lit = false; guideActif = false; if (ouverte == this) ouverte = null;
        if (cadre != null && cadre.isAttachedToWindow()) fenetres.removeView(cadre);
        if (boite != null && boite.isAttachedToWindow()) fenetres.removeView(boite);
        if (miroir != null) miroir.release();
        if (projection != null) projection.stop();
        if (fond != null) fond.post(new Runnable() { @Override public void run() { if (images != null) images.close(); if (lecteur != null) lecteur.fermer(); fil.quitSafely(); } });
        super.onDestroy();
    }
}
