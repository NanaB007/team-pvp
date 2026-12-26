package fr.nanab.teampvp;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.view.View;

/** Le dessin de la bulle : le logo dans un anneau. Dore = au repos, vert = elle lit.
 *  Pendant la lecture rien ne bouge : une animation ferait relire l'ecran sans arret. */
final class Rond extends View {
    static final int CHARGE = 0, REPOS = 1, LIT = 2;
    private int etat = CHARGE, nombre;
    private float part;
    private final Bitmap logo;
    private final float d;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final RectF r = new RectF();
    private final Rect source;

    Rond(Context c, Bitmap logo) {
        super(c); this.logo = logo; d = c.getResources().getDisplayMetrics().density;
        int l = logo.getWidth(), m = Math.round(l * 0.165f);        // le logo occupe le centre de l'image
        source = new Rect(m, m, l - m, l - m);
        setLayerType(LAYER_TYPE_SOFTWARE, null);                    // pour les ombres
    }

    void montrer(int etat, int nombre) { this.etat = etat; this.nombre = nombre; setContentDescription(etat == LIT ? nombre + " lus, touche pour arrêter" : etat == REPOS ? "Bulle Team PvP" : "Chargement"); invalidate(); }
    void avancer(float part) { this.part = part; invalidate(); }

    @Override
    protected void onDraw(Canvas c) {
        float l = getWidth(), x = l / 2, y = l / 2, ray = l / 2 - 7 * d; boolean lit = etat == LIT;
        // ombre, puis disque sombre
        p.reset(); p.setAntiAlias(true); p.setFilterBitmap(true); p.setColor(0xFF101216); p.setShadowLayer(5 * d, 0, 2.5f * d, 0xB0000000); c.drawCircle(x, y, ray, p); p.clearShadowLayer();
        p.setShader(new RadialGradient(x, y - ray * .35f, ray * 1.35f, lit ? new int[]{0xFF1E5A38, 0xFF0F1D16, 0xFF0B0C0F} : new int[]{0xFF4B4738, 0xFF1D2027, 0xFF0B0C0F}, new float[]{0, .55f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(x, y, ray, p); p.setShader(null);
        // logo, plus discret quand le nombre est affiche dessus
        float t = ray * 1.62f / 2; r.set(x - t, y - t, x + t, y + t); p.setAlpha(lit ? 70 : etat == CHARGE ? 110 : 255); c.drawBitmap(logo, source, r, p); p.setAlpha(255);
        // anneau en relief
        float e = 4 * d; p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(e); r.set(x - ray + e / 2, y - ray + e / 2, x + ray - e / 2, y + ray - e / 2);
        p.setShader(new LinearGradient(0, y - ray, l * .4f, y + ray, lit ? new int[]{0xFFD6FFE6, 0xFF3FCB78, 0xFF126B38} : etat == CHARGE ? new int[]{0xFF555A66, 0xFF343945, 0xFF1D2027} : new int[]{0xFFFFF6D6, 0xFFECC767, 0xFF8A6216}, new float[]{0, .5f, 1}, Shader.TileMode.CLAMP));
        c.drawArc(r, 0, 360, false, p); p.setShader(null);
        if (etat == CHARGE) { p.setColor(0xFFECC767); p.setStrokeCap(Paint.Cap.ROUND); c.drawArc(r, -90, 360 * part, false, p); }
        p.setStyle(Paint.Style.FILL); p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextAlign(Paint.Align.CENTER);
        if (lit) {
            String s = String.valueOf(nombre); p.setTextSize((s.length() > 2 ? 21 : 25) * d); p.setColor(0xFFFFFFFF); p.setShadowLayer(3 * d, 0, d, 0xFF000000);
            c.drawText(s, x, y - (p.ascent() + p.descent()) / 2, p); p.clearShadowLayer();
        } else if (etat == REPOS && nombre > 0) {                   // pastille : ce qui est deja lu
            String s = String.valueOf(nombre); p.setTextSize(13 * d); float w = Math.max(22 * d, p.measureText(s) + 12 * d), h = 22 * d, a = l - w - d, b = d;
            r.set(a, b, a + w, b + h); p.setColor(0xFF1F9E55); p.setShadowLayer(3 * d, 0, d, 0xA0000000); c.drawRoundRect(r, h / 2, h / 2, p); p.clearShadowLayer();
            p.setColor(0xFFFFFFFF); c.drawText(s, a + w / 2, b + h / 2 - (p.ascent() + p.descent()) / 2, p);
        }
    }
}
