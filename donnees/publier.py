"""Fabrique telecharger/maj.json : ce qui a change depuis la 4.7, la premiere appli qui lit ce fichier. L'appli le telecharge toute seule.
python3 donnees/publier.py [--apk code nom lien "nouveaute" ...]
Les donnees de depart sont celles de la 4.7, prises dans l'historique git. Sans lui : python3 donnees/publier.py --base ancien_donnees.js"""
import base64, json, os, subprocess, sys
ICI = os.path.dirname(os.path.abspath(__file__))
V47 = "ac0f1b8990d029bac300135e75cd84553bcd2cd1"         # l'envoi (commit) de la 4.7. Ne pas changer : c'est ce qu'ont ceux qui ne l'ont jamais mise a jour
ASSETS = os.path.join(ICI, "..", "appli", "assets")
def texte(s): return json.JSONDecoder().raw_decode(s[s.index("{"):])[0]
def lire(f): return texte(open(f, encoding="utf8").read())
def bits(e, codes):
    if not e["p"]: return None
    b = bin(int(e["p"], 16))[3:]; return {c for c, x in zip(codes, b) if x == "1"}
def cles(l):
    """Une cle unique par equipement : nom, sorte, image, et un numero s'il y a des jumeaux (maj.js fait pareil)."""
    vus, out = {}, []
    for e in l:
        k = "%s|%s|%s" % (e["k"], e["g"], e["i"]); vus[k] = vus.get(k, 0) + 1; out.append("%s|%d" % (k, vus[k]))
    return out
def fabriquer(base, neuf, apk=None, images=os.path.join(ASSETS, "img"), couleurs=os.path.join(ASSETS, "lecture", "couleurs.txt")):
    cb, cn = list(base["persos"]), list(neuf["persos"]); neufs = [c for c in cn if c not in base["persos"]]
    persos = {c: p for c, p in neuf["persos"].items() if base["persos"].get(c) != p}
    be = dict(zip(cles(base["equip"]), base["equip"])); ib = {e["i"] for e in base["equip"]}; equip = []; pour = {c: [] for c in neufs}
    for cle, e in zip(cles(neuf["equip"]), neuf["equip"]):
        a, q = be.get(cle), bits(e, cn); sans = lambda x: {k: v for k, v in x.items() if k != "p"}
        if a is None or sans(a) != sans(e) or (bits(a, cb) if a["p"] else None) != (q & set(cb) if q is not None else None):
            equip.append({**sans(e), "cle": cle, "pc": sorted(q) if q is not None else None})
        elif q is not None:
            for c in neufs:
                if c in q: pour[c].append(cle)
    im = {}
    for c in neufs: im[c] = os.path.join(images, "p", c + ".webp")
    for e in neuf["equip"]:
        if e["i"] not in ib: im[e["i"].rsplit(".", 1)[0]] = os.path.join(images, "e", e["i"])
    im = {k: base64.b64encode(open(f, "rb").read()).decode() for k, f in im.items() if os.path.exists(f)}
    coul = dict(l.rsplit(" ", 1) for l in open(couleurs, encoding="utf8").read().split("\n") if " " in l)
    return {"format": 1, "version": neuf["version"], "date": neuf["date"], "meta": neuf["meta"], "paliers": neuf["paliers"], "teams": neuf["teams"], "persos": persos,
            "equip": equip, "pour": pour, "couleurs": {c: int(coul[c]) for c in neufs if c in coul}, "images": im, "apk": apk}
if __name__ == "__main__":
    a = sys.argv; apk = None; sortie = os.path.join(ICI, "..", "telecharger", "maj.json")
    if "--apk" in a: i = a.index("--apk"); apk = {"code": int(a[i + 1]), "nom": a[i + 2], "lien": a[i + 3], "nouveau": [x for x in a[i + 4:] if not x.startswith("--base")]}
    base = lire(a[a.index("--base") + 1]) if "--base" in a else texte(subprocess.run(["git", "-C", ICI, "show", V47 + ":appli/assets/donnees.js"], capture_output=True, text=True, encoding="utf8", check=True).stdout)
    m = fabriquer(base, lire(os.path.join(ASSETS, "donnees.js")), apk)
    json.dump(m, open(sortie, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print("maj.json :", os.path.getsize(sortie) // 1024, "Ko,", len(m["persos"]), "persos,", len(m["equip"]), "equipements,", len(m["images"]), "images")
