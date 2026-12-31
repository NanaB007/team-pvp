package fr.nanab.teampvp;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;

/** Reconnait les persos et les equipements sur une image du jeu (large de 1080 px). Du calcul pur : aucun acces au jeu.
 *  Memes mesures que scan_rapide.py : 4 colonnes de portraits, 5 colonnes d'equipements. */
final class Lecteur {
    static final int LARGE = 1080, ETOILE_X = 115, COLONNE = 253;
    static final double PAS = 20.8;
    static final boolean TRACE = Boolean.getBoolean("trace");
    /** Une chose reconnue. etoiles = -1 et zenkai = -1 : pas lisible. */
    static final class Vu {
        String code, pierres = ""; float note, second; int etoiles, zenkai, x, y;
        @Override public String toString() { return code + " " + etoiles + " z" + zenkai + " " + Math.round(note * 100) + "/" + Math.round(second * 100) + " @" + x + "," + y + " " + pierres; }
    }

    /** Un dessin, reduit : fin (4 px) et gros (8 px), avec 3 couleurs. */
    private static final class Dessin { String code; int couleur; Grille fin, gros; }

    /** Petite image en octets (peu de memoire). Les sommes ne sont gardees que pour les grosses cases, comparees des milliers de fois. */
    private static final class Grille {
        final int l, h; final byte[] v; final int[][] s; final int[] q;
        Grille(int l, int h, float[] f, boolean sommes) {
            this.l = l; this.h = h; v = new byte[f.length];
            for (int i = 0; i < f.length; i++) v[i] = (byte) Math.round(f[i]);
            s = sommes ? new int[3][(l + 1) * (h + 1)] : null; q = sommes ? new int[(l + 1) * (h + 1)] : null;
            if (sommes) for (int y = 0; y < h; y++) {
                int[] r = new int[3]; int rq = 0;
                for (int x = 0; x < l; x++) {
                    int i = (y + 1) * (l + 1) + x + 1;
                    for (int c = 0; c < 3; c++) { int a = v[(y * l + x) * 3 + c] & 255; r[c] += a; rq += a * a; s[c][i] = s[c][i - l - 1] + r[c]; }
                    q[i] = q[i - l - 1] + rq;
                }
            }
        }
        double somme(int[] t, int x, int y, int w, int g) {
            int a = l + 1; return t[(y + g) * a + x + w] - t[y * a + x + w] - t[(y + g) * a + x] + t[y * a + x];
        }
    }

    private final List<Dessin> persos = new ArrayList<>(), equips = new ArrayList<>();

    static float[] reduire(int[] p, int l, double x0, double y0, double pasX, double pasY, int w, int h, int fond) {
        // moyenne des pixels de chaque case ; hors de l'image : fond
        int haut = p.length / l; float[] v = new float[w * h * 3];
        for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
            int xa = (int) Math.round(x0 + i * pasX), xb = Math.max(xa + 1, (int) Math.round(x0 + (i + 1) * pasX));
            int ya = (int) Math.round(y0 + j * pasY), yb = Math.max(ya + 1, (int) Math.round(y0 + (j + 1) * pasY));
            int r = 0, g = 0, b = 0, n = 0;
            for (int y = ya; y < yb; y++) for (int x = xa; x < xb; x++) {
                int c = x < 0 || y < 0 || x >= l || y >= haut ? fond : p[y * l + x];
                r += c >> 16 & 255; g += c >> 8 & 255; b += c & 255; n++;
            }
            int k = (j * w + i) * 3; v[k] = (float) r / n; v[k + 1] = (float) g / n; v[k + 2] = (float) b / n;
        }
        return v;
    }

    /** Ajoute un dessin de la bibliotheque (pixels ARGB, carre ou presque). couleur : un bit par couleur possible (31 = toutes). */
    void ajouter(String code, int[] argb, int l, boolean equip, int couleur) {
        int fond = equip ? 128 : 225, h = argb.length / l; int[] p = new int[argb.length];
        for (int i = 0; i < p.length; i++) {
            int c = argb[i], a = c >>> 24;
            p[i] = ((c >> 16 & 255) * a + fond * (255 - a)) / 255 << 16 | ((c >> 8 & 255) * a + fond * (255 - a)) / 255 << 8 | ((c & 255) * a + fond * (255 - a)) / 255;
        }
        Dessin d = new Dessin(); d.code = code; d.couleur = couleur;
        d.fin = new Grille(64, 64, reduire(p, l, 0, 0, l / 64.0, h / 64.0, 64, 64, 0), false);
        d.gros = new Grille(32, 32, reduire(p, l, 0, 0, l / 32.0, h / 32.0, 32, 32, 0), true);
        (equip ? equips : persos).add(d);
    }

    /** Morceau d'ecran pret a comparer : moyenne enlevee, longueur 1. */
    private static final class Bout { int w, h; float[] v; boolean plat; }

    private static Bout bout(int[] img, double x, double y, double w, double h, double pas) {
        Bout b = new Bout(); b.w = Math.max(1, (int) (w / pas)); b.h = Math.max(1, (int) (h / pas));
        b.v = reduire(img, LARGE, x, y, pas, pas, b.w, b.h, 0);
        double[] m = new double[3]; int n = b.w * b.h; double t = 0;
        for (int i = 0; i < b.v.length; i++) m[i % 3] += b.v[i];
        for (int i = 0; i < b.v.length; i++) { b.v[i] -= (float) (m[i % 3] / n); t += b.v[i] * b.v[i]; }
        b.plat = t < n * 60; float r = (float) (1 / Math.sqrt(Math.max(t, 1)));
        for (int i = 0; i < b.v.length; i++) b.v[i] *= r;
        return b;
    }

    /** Ressemblance (-1 a 1) entre le bout et le dessin pose en (x, y). */
    private static float comparer(Bout b, Grille g, int x, int y) {
        if (x < 0 || y < 0 || x + b.w > g.l || y + b.h > g.h) return -1;
        int n = b.w * b.h, k = 0; double t; float p = 0; byte[] v = g.v;
        if (g.s != null) {
            t = g.somme(g.q, x, y, b.w, b.h);
            for (int c = 0; c < 3; c++) { double s = g.somme(g.s[c], x, y, b.w, b.h); t -= s * s / n; }
            if (t < n * 30) return -1;
            for (int j = 0; j < b.h; j++) { int i = ((y + j) * g.l + x) * 3; for (int e = 0; e < b.w * 3; e++) p += b.v[k++] * (v[i++] & 255); }
        } else {
            int r = 0, w = 0, u = 0, q = 0;
            for (int j = 0; j < b.h; j++) { int i = ((y + j) * g.l + x) * 3; for (int e = 0; e < b.w; e++) {
                int c = v[i++] & 255, d = v[i++] & 255, f = v[i++] & 255; r += c; w += d; u += f; q += c * c + d * d + f * f;
                p += b.v[k++] * c + b.v[k++] * d + b.v[k++] * f;
            } }
            t = q - ((double) r * r + (double) w * w + (double) u * u) / n;
            if (t < n * 30) return -1;
        }
        return (float) (p / Math.sqrt(t));
    }

    // ------------------------------------------------------------------ etoiles

    /** 0 grise, 1 jaune, 2 rouge, 3 arc-en-ciel, -1 autre (seuils de scan_rapide.py, teinte d'OpenCV 0-180). */
    static int classe(int c) {
        int r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, v = Math.max(r, Math.max(g, b)), d = v - Math.min(r, Math.min(g, b));
        if (v <= 90) return -1;
        int s = Math.round(255f * d / v); if (s < 45 && v < 235 ) { if (s <= 20 || v <= 150) return 0; }
        double h = d == 0 ? 0 : v == r ? 30.0 * (g - b) / d : v == g ? 60 + 30.0 * (b - r) / d : 120 + 30.0 * (r - g) / d;
        if (h < 0) h += 180;
        if (h >= 18 && h <= 34 && s > 90 && v > 150) return 1;
        if ((h <= 9 || h >= 168) && s > 45 && v > 130) return 2;
        if (h >= 36 && h <= 135 && s > 20 && v > 150) return s < 45 && v < 235 ? 4 : 3;       // 4 : gris ET arc-en-ciel
        if (h > 135 && h < 168 && s > 45 && v > 130) return 5;                                 // 5 : arc-en-ciel, du violet au rose
        return s < 45 && v < 235 ? 0 : -1;
    }

    /** {nombre d'etoiles, nettete x 1000} si une rangee de 7 etoiles commence vers (x0, y0), sinon null. */
    /** Un vrai arc-en-ciel change de teinte d'une etoile a l'autre ; un vetement vert ou violet, non. */
    private static boolean arcEnCiel(int[] img, int x, int y) {
        int vus = 0;
        for (int k = 0; k < 7; k++) {
            int o = y * LARGE + x + (int) Math.rint(PAS * k), r = 0, g = 0, b = 0;
            for (int j = 0; j < 9; j++) for (int i = 0; i < 9; i++) { int c = img[o + j * LARGE + i]; r += c >> 16 & 255; g += c >> 8 & 255; b += c & 255; }
            int v = Math.max(r, Math.max(g, b)), d = v - Math.min(r, Math.min(g, b)); if (d * 12 <= v) continue;
            double h = v == r ? 30.0 * (g - b) / d : v == g ? 60 + 30.0 * (b - r) / d : 120 + 30.0 * (r - g) / d; if (h < 0) h += 180;
            vus |= 1 << (int) (h / 30);
        }
        return Integer.bitCount(vus) >= 3;
    }
    private static int[] etoiles(int[] img, int haut, int x0, int y0, int marge, boolean vides) {
        int L = 150 + 2 * marge, H = 9 + 2 * marge, gx = x0 - 5 - marge, gy = y0 - 4 - marge;
        if (gy < 0 || gy + H >= haut || gx < 0 || gx + L >= LARGE) return null;
        int[][] cum = new int[5][(L + 1) * (H + 1)];
        for (int y = 0; y < H; y++) { int[] r = new int[5];
            for (int x = 0; x < L; x++) {
                int k = classe(img[(gy + y) * LARGE + gx + x]);
                if (k == 4) { r[0]++; r[3]++; } else if (k == 5) r[4]++; else if (k >= 0) r[k]++;
                for (int c = 0; c < 5; c++) cum[c][(y + 1) * (L + 1) + x + 1] = cum[c][y * (L + 1) + x + 1] + r[c];
            } }
        int[] mieux = null; int[] etat = new int[7];
        for (int dy = -marge; dy <= marge; dy += 2) for (int dx = -marge; dx <= marge; dx += 2) {
            int net = 0, arc = 0, zero = 0; boolean vide = false;
            for (int k = 0; k < 7; k++) {
                int x = (int) Math.rint(PAS * k + dx) + marge + 1, y = marge + dy, e = 0, m = -1, a = L + 1;
                int[] u = cum[4]; int f = u[(y + 9) * a + x + 9] - u[y * a + x + 9] - u[(y + 9) * a + x] + u[y * a + x];
                for (int c = 0; c < 4; c++) { int[] t = cum[c]; int n = t[(y + 9) * a + x + 9] - t[y * a + x + 9] - t[(y + 9) * a + x] + t[y * a + x] + (c == 3 ? f : 0); if (n > m) { m = n; e = c; } }
                net += m; if (m * 10 <= 81 * 3) { vide = true; break; }
                etat[k] = e; if (e == 3) arc++; if (e == 0) zero++;
            }
            if (vide) continue;
            if (arc >= 5 && zero == 0 && arcEnCiel(img, gx + marge + 1 + dx, gy + marge + dy)) java.util.Arrays.fill(etat, 2); else if (arc > 0) continue;
            int s = etat[0]; boolean ok = true;
            for (int k = 1; k < 7; k++) { s += etat[k]; ok &= etat[k] <= etat[k - 1]; }
            if (ok && (vides || s > 0) && (mieux == null || net > mieux[1])) mieux = new int[]{s, net, x0 + dx, y0 + dy};
        }
        return mieux;
    }

    // ------------------------------------------------------------------ persos

    private static final class Essai { Dessin d; float note; double pas; int x, y; }
    private static final Comparator<Essai> MIEUX = new Comparator<Essai>() { @Override public int compare(Essai p, Essai q) { return Float.compare(q.note, p.note); } };
    /** Dessins deja reconnus, avec leur taille et leur place : la liste defile, on les revoit plusieurs fois. */
    private final Map<String, Essai> connus = new ConcurrentHashMap<>();

    /** Couleurs de la barre sous le portrait, un bit chacune : rouge, jaune, violet, vert, bleu. 0 = pas de barre. */
    static int couleur(int[] img, int x, int y) {
        int[] n = new int[5]; int t = 0;
        for (int j = y + 33; j <= y + 46; j++) for (int i = Math.max(x - 65, 0); i < x + 125; i++) {
            int o = j * LARGE + i; if (o >= img.length) break;
            int c = img[o], r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, v = Math.max(r, Math.max(g, b)), d = v - Math.min(r, Math.min(g, b));
            if (v < 90 || d * 2 < v) continue;
            double h = v == r ? 30.0 * (g - b) / d : v == g ? 60 + 30.0 * (b - r) / d : 120 + 30.0 * (r - g) / d; if (h < 0) h += 180;
            int k = h < 8 || h > 168 ? 0 : h > 20 && h < 36 ? 1 : h > 40 && h < 85 ? 3 : h > 95 && h < 122 ? 4 : h > 125 && h < 160 ? 2 : -1;
            if (k >= 0) { n[k]++; t++; }
        }
        int m = 0; if (t < 120) return 0;
        for (int k = 0; k < 5; k++) if (n[k] > t * 0.2) m |= 1 << k;        // les duos ont une barre de deux couleurs
        return m;
    }

    /** Cherche le dessin du portrait dont la 1re etoile est en (x, y). moitie : cartes a deux persos. coul : couleurs possibles. */
    private Vu portrait(int[] img, int x, int y, boolean moitie, int coul) {
        double bx = x - 35, by = y - (moitie ? 95 : 105), bw = moitie ? 56 : 160, bh = moitie ? 75 : 87;
        Vu v = new Vu(); v.x = x; v.y = y; v.note = v.second = -1;
        List<Essai> l = new ArrayList<>();
        for (Essai k : connus.values()) {                       // deja vu ? reponse immediate
            if ((k.d.couleur & coul) == 0 || (k.x < 0) != moitie) continue;
            Bout f = bout(img, bx, by, bw, bh, k.pas / 64); int kx = Math.abs(k.x); float top = -1;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) top = Math.max(top, comparer(f, k.d.fin, kx + i, k.y + j));
            if (top > 0.88) { v.note = top; v.second = 0; v.code = k.d.code; return v; }
        }
        int[] tailles = moitie ? new int[]{232, 248, 264, 280, 296, 312, 328, 344, 360, 376} : new int[]{256, 268, 280, 292, 304, 316, 328, 340, 352};
        Bout[] b = new Bout[tailles.length];
        for (int i = 0; i < b.length; i++) b[i] = bout(img, bx, by, bw, bh, tailles[i] / 32.0);
        if (b[0].plat) return null;
        int gxa = moitie ? 4 : 7, gxb = moitie ? 20 : 14, gya = moitie ? 5 : 6, gyb = moitie ? 14 : 13;
        for (Dessin d : persos) {
            if ((d.couleur & coul) == 0) continue;
            Essai m = new Essai(); m.d = d; m.note = -1;
            for (int i = 0; i < b.length; i++) for (int gy = gya; gy <= gyb; gy++) for (int gx = gxa; gx <= gxb; gx++) {
                float n = comparer(b[i], d.gros, gx, gy);
                if (n > m.note) { m.note = n; m.pas = tailles[i]; m.x = gx; m.y = gy; }
            }
            l.add(m);
        }
        Collections.sort(l, MIEUX);
        Essai sur = null;
        for (Essai m : l.subList(0, Math.min(moitie ? 20 : 10, l.size()))) {        // les meilleurs, en detail
            Essai f = new Essai(); f.d = m.d; f.note = -1;
            for (double t = m.pas - 12; t <= m.pas + 12; t += 4) {
                Bout c = bout(img, bx, by, bw, bh, t / 64);
                for (int gy = m.y * 2 - 2; gy <= m.y * 2 + 3; gy++) for (int gx = m.x * 2 - 2; gx <= m.x * 2 + 3; gx++) {
                    float n = comparer(c, m.d.fin, gx, gy); if (n > f.note) { f.note = n; f.pas = t; f.x = gx; f.y = gy; }
                }
            }
            if (f.note > v.note) { v.second = v.note; v.note = f.note; v.code = f.d.code; sur = f; } else if (f.note > v.second) v.second = f.note;
        }
        if (sur != null && v.note > 0.88 && v.note - v.second > (moitie ? 0.12 : 0.05)) { if (moitie) sur.x = -sur.x; connus.put(v.code + moitie, sur); }
        return v;
    }

    /** Rang du badge Zenkai : 0 = pas de badge, 7 ou 4 = lu, -1 = badge dore mais chiffre pas reconnu. */
    private int zenkai(int[] img, int x0, int y0) {
        int or = 0, n = 0;
        for (int y = Math.max(y0 - 30, 0); y < y0 - 8; y++) for (int x = Math.max(x0 - 75, 0); x < x0 - 40; x++, n++) {
            int c = img[y * LARGE + x], r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, v = Math.max(r, Math.max(g, b)), d = v - Math.min(r, Math.min(g, b));
            if (v > 150 && v == r && g >= b && d * 255 > 60 * v && d * 255 < 190 * v) { double h = 30.0 * (g - b) / d; if (h >= 18 && h <= 32) or++; }
        }
        if (or < n * 0.3) return 0;
        float mx = 0, autre = 0; int rang = -1;
        for (int k = 0; k < badges.size(); k++) {
            int[] m = badges.get(k); int l = m[1], h = m[2]; float top = 0;
            for (int y = y0 - 36; y <= y0 - 29; y++) for (int x = Math.max(x0 - 80, 0); x <= x0 - 72; x++) {      // le badge est toujours la, a quelques pixels pres
                double si = 0, sm = 0, ii = 0, mm = 0, im = 0;
                for (int j = 0; j < h; j++) for (int i = 0; i < l; i++) {
                    int c = img[(y + j) * LARGE + x + i]; double a = (0.299 * (c >> 16 & 255) + 0.587 * (c >> 8 & 255) + 0.114 * (c & 255)), e = m[3 + j * l + i];
                    si += a; sm += e; ii += a * a; mm += e * e; im += a * e;
                }
                double q = l * h, t = (ii - si * si / q) * (mm - sm * sm / q); float s = t <= 0 ? 0 : (float) ((im - si * sm / q) / Math.sqrt(t));
                if (s > top) top = s;
            }
            if (top > mx) { autre = mx; mx = top; rang = m[0]; } else if (top > autre) autre = top;
        }
        return mx > 0.85 || mx > 0.7 && mx - autre > 0.15 ? rang : -1;      // un reflet passe parfois sur le badge : il reste loin devant les autres
    }

    private final List<int[]> badges = new ArrayList<>();

    /** Image d'un chiffre romain (gris). */
    void badge(int rang, int[] argb, int l) {
        int[] m = new int[3 + argb.length]; m[0] = rang; m[1] = l; m[2] = argb.length / l;
        for (int i = 0; i < argb.length; i++) m[3 + i] = argb[i] & 255;
        badges.add(m);
    }

    /** Hauteurs des lignes : elles sont toujours espacees pareil. {y, poids} -> toutes les lignes possibles. */
    private static List<Integer> lignes(List<int[]> vus, int ecart, int de, int a) {
        int ref = -1, top = 0;
        for (int[] v : vus) { int n = 0; for (int[] w : vus) if (loin(v[0], w[0], ecart) <= 7) n += w[1]; if (n > top) { top = n; ref = v[0]; } }
        List<Integer> out = new ArrayList<>(); if (ref < 0) return out;
        double d = 0; int n = 0;
        for (int[] w : vus) if (loin(ref, w[0], ecart) <= 7) { int e = Math.floorMod(w[0] - ref + ecart / 2, ecart) - ecart / 2; d += e; n++; }
        for (int y = de + Math.floorMod(ref + (int) Math.round(d / n) - de, ecart); y < a; y += ecart) out.add(y);
        return out;
    }
    private static int loin(int a, int b, int ecart) { return Math.abs(Math.floorMod(a - b + ecart / 2, ecart) - ecart / 2); }

    private List<Vu> ensemble(List<Callable<Vu>> l) {
        List<Vu> out = new ArrayList<>();
        try { for (Future<Vu> f : fils.invokeAll(l)) { Vu v = f.get(); if (v != null) out.add(v); } }
        catch (InterruptedException e) { Thread.currentThread().interrupt(); } catch (ExecutionException e) { throw new RuntimeException(e.getCause()); }
        return out;
    }
    private final ExecutorService fils = Executors.newFixedThreadPool(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() - 1)));
    void fermer() { fils.shutdownNow(); }

    /** Tous les portraits de la liste visible (4 colonnes). Un doute = on ne garde pas. */
    List<Vu> persos(final int[] img) {
        final int haut = img.length / LARGE; List<int[]> vus = new ArrayList<>();
        for (int k = 0; k < 4; k++) for (int y = haut * 2 / 5; y < haut * 0.93; y += 6) {
            int[] e = etoiles(img, haut, ETOILE_X + COLONNE * k, y, 6, false); if (e != null && couleur(img, ETOILE_X + COLONNE * k, e[3]) != 0) vus.add(new int[]{e[3], 1});
        }
        List<Callable<Vu>> l = new ArrayList<>();
        for (final int y : lignes(vus, 206, haut / 5, (int) (haut * 0.95))) for (int k = 0; k < 4; k++) { final int x = ETOILE_X + COLONNE * k;
            l.add(new Callable<Vu>() { @Override public Vu call() { return uneCase(img, haut, x, y); } }); }
        return liste(ensemble(l), 206);
    }

    /** Garde seulement une vraie liste : des lignes qui se suivent, au moins 3 cases, au moins 2 colonnes.
     *  Les 3 portraits de la team ou la fiche d'un autre joueur ne sont donc jamais pris. */
    private static List<Vu> liste(List<Vu> l, int ecart) {
        List<Vu> mieux = new ArrayList<>();
        for (Vu a : l) {                                    // groupe de lignes qui contient a (un trou d'une ligne au plus)
            List<Vu> g = new ArrayList<>(); g.add(a); boolean bouge = true;
            while (bouge) { bouge = false; for (Vu b : l) if (!g.contains(b)) for (Vu c : g) if (Math.abs(b.y - c.y) < ecart * 1.2) { g.add(b); bouge = true; break; } }
            if (g.size() > mieux.size()) mieux = g;
        }
        int x = -1; boolean colonnes = false; for (Vu v : mieux) { if (x >= 0 && v.x != x) colonnes = true; x = v.x; }
        return mieux.size() >= 3 && colonnes ? mieux : new ArrayList<Vu>();
    }

    /** Les 6 persos de la page « Statut de combat de joueur » : 2 lignes de 3. Tout est lu, ou rien. */
    List<Vu> team(final int[] img) {
        final int haut = img.length / LARGE; final int[] cx = {225, 496, 767}; List<int[]> vus = new ArrayList<>();
        for (int x : cx) for (int y = haut / 3; y < haut * 0.8; y += 6) {
            int[] e = etoiles(img, haut, x, y, 6, false); if (e != null && couleur(img, x, e[3]) != 0) vus.add(new int[]{e[3], 1});
        }
        List<Vu> mieux = new ArrayList<>();
        for (final int y : lignes(vus, 237, haut / 3, (int) (haut * 0.7))) {
            List<Callable<Vu>> l = new ArrayList<>();
            for (int r = 0; r < 2; r++) for (final int x : cx) { final int yy = y + 237 * r; l.add(new Callable<Vu>() { @Override public Vu call() { return uneCase(img, haut, x, yy); } }); }
            List<Vu> v = ensemble(l); if (v.size() == 6) return v; if (v.size() > mieux.size()) mieux = v;
        }
        if (TRACE) System.out.println("team incomplete " + mieux);
        return new ArrayList<>();
    }

    private Vu uneCase(int[] img, int haut, int x, int y) {
        int[] e = etoiles(img, haut, x, y, 8, true); int coul = couleur(img, x, y);
        if (TRACE && (e == null || coul == 0)) System.out.println("  rien " + x + "," + y + " " + (e == null) + " " + coul);
        if (e == null || coul == 0) return null;
        Vu v = portrait(img, x, e[3], false, coul); if (TRACE) System.out.println("  case " + x + "," + e[3] + " coul " + coul + " " + v);
        if (v == null) return null;
        if (v.note < 0.8 || v.note - v.second < 0.05) {
            if (v.note >= 0.8) return null;                 // deux dessins trop pareils : une autre image tranchera
            v = portrait(img, x, e[3], true, coul);
            if (TRACE) System.out.println("  moitie " + v);
            if (v == null || v.note < 0.82 || v.note - v.second < 0.12) return null;
        }
        v.etoiles = e[0]; v.zenkai = e[0] >= 7 ? zenkai(img, x, e[3]) : 0;
        return v;
    }

    // ------------------------------------------------------------------ equipements
    static final double EQUIP = 162;

    /** Les equipements visibles (liste de 5 colonnes). Ceux barres de rouge ne sont pas lisibles : ignores. */
    List<Vu> equips(final int[] img) {
        int haut = img.length / LARGE; List<int[]> vus = new ArrayList<>();
        for (int k = 0; k < 5; k++) {                       // entre deux lignes, le fond de la page est clair et uni
            int cx = 111 + 210 * k, debut = -1;
            for (int y = haut * 2 / 5; y < haut * 0.95; y++) {
                int clair = 0;
                for (int x = cx - 54; x < cx + 54; x += 4) { int c = img[y * LARGE + x], r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, v = Math.max(r, Math.max(g, b)); if (v > 165 && v - Math.min(r, Math.min(g, b)) < 26) clair++; }
                boolean fond = clair >= 24;
                if (!fond && debut < 0) debut = y;
                if (fond && debut >= 0) { int t = y - debut; if (t > 140 && t < 172) vus.add(new int[]{debut + t / 2, 1}); debut = -1; }
            }
        }
        // 2e repere, sans le fond (c'est le dessin du perso, parfois tres colore) : 3 pierres cote a cote, a 61 px sous le centre
        for (int k = 0; k < 5; k++) {
            int cx = 111 + 210 * k, debut = -1;
            for (int y = haut * 2 / 5; y < haut * 0.97; y++) {
                boolean oui = true; int plein = 0;
                for (int q : new int[]{-28, -1, 27}) { char c = pierre(img, cx + q, y); if (c == 0) { oui = false; break; } if (c != 'n') plein++; }
                if (oui) oui = plein > 0 && lumiere(img, cx - 15, y) < 120 && lumiere(img, cx + 13, y) < 120;      // un trait sombre separe les pierres
                if (oui && debut < 0) debut = y;
                if (!oui && debut >= 0) { int t = y - debut; if (t >= 2 && t < 14) vus.add(new int[]{debut + t / 2 - 61, 1}); debut = -1; }
            }
        }
        List<Callable<Vu>> l = new ArrayList<>();
        if (vus.size() < 2) return new ArrayList<>();
        for (final int y : lignes(vus, 210, haut * 2 / 5, (int) (haut * 0.92))) for (int k = 0; k < 5; k++) { final int x = 111 + 210 * k;
            l.add(new Callable<Vu>() { @Override public Vu call() { if (!possede(img, x, y)) return null; Vu v = unEquip(img, x, y, EQUIP); if (v != null) { if (eveille(img, x, y)) v.code += "+"; v.pierres = pierres(img, x, y); } return v; } }); }
        return liste(ensemble(l), 210);
    }

    /** Le panneau « Recommande » du jeu, s'il est ouvert : 5 cases dans un cadre orange. etoiles = 1 si le joueur a l'equipement, 0 si « Non possedes ». */
    List<Vu> recommandes(final int[] img) {
        int haut = img.length / LARGE, y1 = -1, y2 = -1;
        for (int y = (int) (haut * 0.4); y < haut * 0.68; y++) {
            int n = 0; for (int x = 30; x < LARGE - 30; x += 10) { int c = img[y * LARGE + x], r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; if (r > 215 && g > 85 && g < 175 && b > 60 && b < 160 && r - g > 70) n++; }
            if (n > 88) { if (y1 < 0) y1 = y; else if (y - y1 > 200 && y - y1 < 330) y2 = y; else if (y - y1 >= 330) break; }
        }
        if (y2 < 0) return new ArrayList<>();
        final int cy = y1 + 146; List<Callable<Vu>> l = new ArrayList<>();
        for (int k = 0; k < 5; k++) { final int x = (int) Math.round(127 + 208.5 * k); l.add(new Callable<Vu>() { @Override public Vu call() {
            Vu v = unEquip(img, x, cy, 150); if (v == null) return null; if (eveille(img, x, cy)) v.code += "+";
            int blanc = 0; for (int a = -40; a <= 40; a += 4) for (int j = 84; j <= 104; j += 4) { int c = img[(cy + j) * LARGE + x + a]; if ((c >> 16 & 255) > 150 && (c >> 8 & 255) > 150 && (c & 255) > 150) blanc++; }
            v.etoiles = blanc > 25 ? 0 : 1; return v; } }); }
        return ensemble(l);
    }

    /** Le perso dont on regarde les equipements : la pointe blanche du bandeau noir le montre. null = pas sur. */
    Vu quiReco(final int[] img) {
        int haut = img.length / LARGE;
        for (int y = haut / 8; y < haut * 0.45; y++) {
            int n = 0; for (int x = 5; x < LARGE; x += 10) if (clair(img[y * LARGE + x])) n++;
            if (n < 90 || n > 104) continue;                 // ligne blanche avec un trou : la pointe
            int noir = 0; for (int x = 5; x < LARGE; x += 10) { int c = img[(y + 9) * LARGE + x]; if ((c >> 16 & 255) + (c >> 8 & 255) + (c & 255) < 90) noir++; }
            if (noir < 100) continue;
            int a = -1, b = -1; for (int x = 100; x < LARGE - 100; x++) if (!clair(img[y * LARGE + x])) { if (a < 0) a = x; b = x; }
            if (a < 0 || b - a > 110 || b - a < 25) continue;
            Vu top = null; int accord = 0;                      // 3 essais : le meme perso doit sortir a chaque fois, loin devant le suivant
            for (int dy = -100; dy <= -92; dy += 4) {
                Vu v = portrait(img, (a + b) / 2 - 27, y + dy, false, 255); if (v == null) continue;
                if (TRACE) System.out.println("  reco " + dy + " " + v);
                if (v.note < 0.62 || v.note - v.second < 0.12) continue;
                if (top == null) { top = v; accord = 1; } else if (top.code.equals(v.code)) { accord++; if (v.note > top.note) top = v; } else return null;
            }
            return accord >= 2 ? top : null;
        }
        return null;
    }
    private static boolean clair(int c) { return (c >> 16 & 255) > 190 && (c >> 8 & 255) > 190 && (c & 255) > 190; }

    /** Couleur moyenne d'un petit carre 3 x 3. */
    private static int[] moyenne(int[] img, int x, int y) {
        int[] m = new int[3]; int haut = img.length / LARGE;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { int c = img[Math.max(0, Math.min(haut - 1, y + j)) * LARGE + Math.max(0, Math.min(LARGE - 1, x + i))]; m[0] += c >> 16 & 255; m[1] += c >> 8 & 255; m[2] += c & 255; }
        for (int k = 0; k < 3; k++) m[k] /= 9; return m;
    }
    private static int ecart(int[] a, int[] b) { return Math.max(Math.abs(a[0] - b[0]), Math.max(Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))); }

    /** Un equipement que le joueur possede montre ses pierres (2 ou 3, en bas) ou l'etoile jaune. Une image de boutique ou un « Non possedes » : jamais. */
    static boolean possede(int[] img, int x, int y) {
        int jaune = 0; for (int[] d : new int[][]{{59, 50}, {59, 68}, {50, 59}, {68, 59}}) { int[] c = moyenne(img, x + d[0], y + d[1]); if (c[0] > 200 && c[1] > 180 && c[2] < 90) jaune++; }
        if (jaune >= 3) return true;
        for (int dy = -4; dy <= 4; dy += 2) {
            int n = 0; int[] v = {-40, -13, 14, 40}, p = {-27, 0, 27};
            for (int k = 0; k < 3; k++) { int[] c = moyenne(img, x + p[k], y + 61 + dy); if (Math.min(ecart(c, moyenne(img, x + v[k], y + 61 + dy)), ecart(c, moyenne(img, x + v[k + 1], y + 61 + dy))) > 38) n++; }
            if (n >= 2) return true;
            n = 0; int[] w = {-27, 0, 27}, q = {-13, 14};
            for (int k = 0; k < 2; k++) { int[] c = moyenne(img, x + q[k], y + 61 + dy); if (Math.min(ecart(c, moyenne(img, x + w[k], y + 61 + dy)), ecart(c, moyenne(img, x + w[k + 1], y + 61 + dy))) > 38) n++; }
            if (n == 2) return true;
        }
        return false;
    }
    /** Le point le plus sombre autour de x, sur 5 px. */
    private static int lumiere(int[] img, int x, int y) { int m = 255; for (int i = -2; i <= 2; i++) { int c = img[y * LARGE + x + i]; m = Math.min(m, Math.max(c >> 16 & 255, Math.max(c >> 8 & 255, c & 255))); } return m; }
    /** Couleur d'une pierre : v = verte, j = doree, r = rouge, n = case fermee (noire), 0 = pas sur. Marche aussi sur les equipements assombris. */
    private static char pierre(int[] img, int x, int y) {
        int haut = img.length / LARGE; int[] n = new int[4]; int t = 0;
        for (int j = -2; j <= 2; j++) for (int i = -6; i <= 6; i++) {
            if (y + j < 0 || y + j >= haut) return 0;
            int c = img[(y + j) * LARGE + x + i], r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, v = Math.max(r, Math.max(g, b)), d = v - Math.min(r, Math.min(g, b)); t++;
            if (v < 62 && d < 34) { n[3]++; continue; }
            if (d * 100 < v * 30) continue;
            double h = v == r ? 30.0 * (g - b) / d : v == g ? 60 + 30.0 * (b - r) / d : 120 + 30.0 * (r - g) / d; if (h < 0) h += 180;
            if (h >= 45 && h <= 85) n[0]++; else if (h >= 10 && h <= 30) n[1]++; else if (h >= 155 || h <= 5) n[2]++;
        }
        for (int k = 0; k < 4; k++) if (n[k] * 100 > t * 60) return "vjrn".charAt(k);
        return 0;
    }
    /** Les pierres en bas de l'equipement, de gauche a droite. "" = pas lisible. La 1re case n'est jamais fermee. */
    static String pierres(int[] img, int x, int y) {
        int[][] places = {{-28, -1, 27}, {-14, 13}}; Map<String, Integer> vus = new java.util.HashMap<>(); String m = "";
        for (int[] p : places) {
            for (int dy = 57; dy <= 65; dy++) {
                StringBuilder b = new StringBuilder(); for (int q : p) { char c = pierre(img, x + q, y + dy); if (c == 0) break; b.append(c); }
                String s = b.toString(); if (s.length() < p.length || s.charAt(0) == 'n' || s.contains("nv") || s.contains("nj") || s.contains("nr")) continue;
                int k = vus.containsKey(s) ? vus.get(s) + 1 : 1; vus.put(s, k); if (m.isEmpty() || k > vus.get(m)) m = s;
            }
            if (!m.isEmpty()) return vus.get(m) >= 2 ? m : "";
        }
        return "";
    }
    /** Cadre « eveille » : deux coins deplies et une barre, en haut ou en bas. Meme dessin que l'equipement normal, mais effets bien plus forts. */
    static boolean eveille(int[] img, int x, int y) {
        int o = 0;                                          // equipement selectionne : le jeu l'entoure de 4 coins orange, qui ressemblent au cadre eveille
        for (int b = -1; b <= 1; b += 2) for (int a = -1; a <= 1; a += 2) { boolean oui = false; for (int e = 84; e <= 98; e += 2) { int[] c = moyenne(img, x + a * e, y + b * e); if (c[0] > 215 && c[1] > 115 && c[1] < 200 && c[2] < 95) oui = true; } if (oui) o++; }
        if (o >= 3) return false;
        for (int b = -1; b <= 1; b += 2) {
            int n = 0; int[] g = moyenne(img, x - 78, y + b * 78), d = moyenne(img, x + 78, y + b * 78);
            if (ecart(g, d) > 60 || g[1] < Math.min(g[0], g[2]) || d[1] < Math.min(d[0], d[2])) continue;      // coins differents ou violets : c'est le decor, pas le cadre
            for (int a = -1; a <= 1; a += 2) { int[] c = moyenne(img, x + a * 78, y + b * 78); if (Math.min(ecart(c, moyenne(img, x + a * 93, y + b * 78)), ecart(c, moyenne(img, x + a * 78, y + b * 93))) > 20) n++; }
            if (n < 2) continue;
            int barre = 0; for (int i = -20; i <= 20; i += 10) { int top = 0; for (int j = 80; j <= 88; j++) top = Math.max(top, ecart(moyenne(img, x + i, y + b * j), moyenne(img, x + i, y + b * 96))); if (top > 18) barre++; }
            if (barre >= 4) return true;
        }
        return false;
    }

    private Vu unEquip(int[] img, int cx, int cy, double EQUIP) {
        Bout b = bout(img, cx - 45, cy - 40, 100, 75, EQUIP / 32);
        if (b.plat) return null;
        int gx = (int) Math.round((EQUIP / 2 - 45) / (EQUIP / 32)), gy = (int) Math.round((EQUIP / 2 - 40) / (EQUIP / 32));
        List<Essai> l = new ArrayList<>();
        for (Dessin d : equips) { Essai m = new Essai(); m.d = d; m.note = -1; for (int j = -2; j <= 2; j++) for (int i = -1; i <= 1; i++) m.note = Math.max(m.note, comparer(b, d.gros, gx + i, gy + j)); l.add(m); }
        Collections.sort(l, MIEUX);
        Vu r = new Vu(); r.x = cx; r.y = cy; r.note = r.second = -1;
        for (Essai m : l.subList(0, Math.min(12, l.size()))) {
            float top = -1;
            for (double t = EQUIP - 8; t <= EQUIP + 8; t += 4) {
                Bout f = bout(img, cx - 45, cy - 40, 100, 75, t / 64);
                int fx = (int) Math.round((t / 2 - 45) / (t / 64)), fy = (int) Math.round((t / 2 - 40) / (t / 64));
                for (int j = -4; j <= 4; j++) for (int i = -3; i <= 3; i++) top = Math.max(top, comparer(f, m.d.fin, fx + i, fy + j));
            }
            if (top > r.note) { r.second = r.note; r.note = top; r.code = m.d.code; } else if (top > r.second) r.second = top;
        }
        if (TRACE) System.out.println("  equip " + r);
        return r.note > 0.8 && r.note - r.second > 0.15 || r.note > 0.68 && r.note - r.second > 0.24 ? r : null;
    }
}
