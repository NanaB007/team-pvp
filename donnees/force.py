"""Force des persos (0 a 1) d'apres 5 classements, du plus fiable au moins fiable. Ecrit "force", "tiers" et "top20" dans meta_pvp.json.
python3 donnees/force.py        puis : python3 donnees/appliquer.py JJ/MM/AAAA

Reglages choisis en decembre 2026 : chaque team du haut du classement est notee SANS elle-meme, et on garde les poids qui retrouvent le mieux les vrais choix."""
import json, os
ICI = os.path.dirname(os.path.abspath(__file__))
M, E = os.path.join(ICI, "meta_pvp.json"), os.path.join(ICI, "equipes_meta.json")
c = lambda t: ["DBL" + x for x in t.split()]

# Festival Duel 2026 saison 2 : persos les plus joues par ceux qui les ont a 7 etoiles, rang Diamant et plus (dblegends.net/news/1628, 24/12/2026)
OFFICIEL = c("101-01L 102-01L 68-03U 67-01S 75-01S 101-02U 102-02L 36-01S 67-04S 41-01S 67-05S 99-01L 96-02L 50-01S 24-05S 100-02L 67-02S 94-01L 42-01U 97-01U")
# La saison d'avant (meme page, 10/12/2026)
OFFICIEL_AVANT = c("101-01L 67-01S 101-02U 67-05S 42-01U 68-03U 100-02L 99-01L 67-04S 36-01S 96-02L 24-05S 95-01U 50-01S 67-02S 95-02L 72-01S 97-02L 97-01U 66-01S")
# Classement PvP japonais (gameranbu.jp/dblegends/6e5c5772143f68097b6b, 30/12/2026)
JAPON = c("102-01L 102-04U 95-02L 98-03U 101-02U 102-02L 101-01L 68-03U 99-01L 42-01U 100-02L 67-05S 100-01L 99-04L 96-02L")
# Note des createurs sur 100 (dblegends.app, 26/12/2026) : (note - 70) / 30
CREATEURS = {**{x: 100 for x in c("92-03L 98-01L 92-01L 98-03U 88-01U 81-01U 102-04U 91-03U 89-01S 89-03S 77-05S 102-01L")}, "DBL68-03U": 98, "DBL101-01L": 96, "DBL90-03U": 95, "DBL101-02U": 93, "DBL78-05U": 92,
             "DBL102-02L": 92, "DBL97-01U": 90, "DBL67-01S": 88, "DBL94-01L": 87, "DBL100-02L": 87, "DBL67-05S": 85, "DBL99-01L": 85, "DBL78-01S": 85, "DBL69-03U": 84, "DBL66-01S": 82, "DBL81-02S": 82, "DBL24-05S": 82, "DBL97-02L": 80,
             "DBL39-03S": 80, "DBL42-01U": 78}
rang = lambda l: (lambda x: 1 - l.index(x) / (2 * len(l)) if x in l else 0)          # 1er = 1, dernier = 0.5, absent = 0
SOURCES = [("officiel", 1.5, rang(OFFICIEL)), ("officiel_avant", .2, rang(OFFICIEL_AVANT)), ("japon", .6, rang(JAPON)), ("createurs", .2, lambda x: max(0, (CREATEURS.get(x, 70) - 70) / 30))]
PODIUM, BANC, EXPO = .6, .3, .5         # teams du haut du classement : un remplacant compte 0.3 fois un combattant
# Un perso sorti (ou eveille) apres une liste n'est pas penalise par elle
TROP_RECENT = {"officiel": c("102-04U -EVT-116S 81-02S"), "officiel_avant": c("102-04U 102-01L 102-02L 102-03S 101-02U 101-01L -EVT-116S 81-02S"), "japon": c("-EVT-116S"), "createurs": c("-EVT-116S")}


def calculer(teams):
    vus = {}
    for t in teams:
        for k, x in enumerate(t):
            vus[x] = vus.get(x, 0) + (1 if k < 3 else BANC)
    maxi, f = max(vus.values()), {}
    for x in {*OFFICIEL, *OFFICIEL_AVANT, *JAPON, *CREATEURS, *vus}:
        l = [(p, n(x)) for s, p, n in SOURCES if x not in TROP_RECENT[s]] + [(PODIUM, (vus.get(x, 0) / maxi) ** EXPO)]
        f[x] = round(sum(p * v for p, v in l) / sum(p for p, _ in l), 3)
    return dict(sorted(f.items(), key=lambda x: (-x[1], x[0])))


def preuves(teams):
    """Qui se bat vraiment ? o = rang dans le Top 20 officiel (il ne compte que les persos mis au combat), a = la saison d'avant, j = classement japonais,
    v = fois vu en combat dans les teams du haut du classement, b = fois vu au banc."""
    p = {}
    for cle, l in (("o", OFFICIEL), ("a", OFFICIEL_AVANT), ("j", JAPON)):
        for k, x in enumerate(l): p.setdefault(x, {})[cle] = k + 1
    for t in teams:
        for k, x in enumerate(t): q = p.setdefault(x, {}); n = "v" if k < 3 else "b"; q[n] = q.get(n, 0) + 1
    return p


if __name__ == "__main__":
    m, e = json.load(open(M, encoding="utf8")), json.load(open(E, encoding="utf8"))
    f = calculer(e["top"]["teams"])
    m["force"], m["top20"], m["preuve"] = f, OFFICIEL, preuves(e["top"]["teams"] + e["top"].get("anciennes", {}).get("teams", []))
    m["terrain"] = e.get("terrain", {})
    m["tiers"] = {n: [x for x, v in f.items() if a <= v < b] for n, a, b in (("Z", .6, 9), ("S", .35, .6), ("A", .05, .35))}
    m["top20_source"] = "dblegends.net/news/1628 (Festival Duel 2026 saison 2, publie le 24/12/2026)"
    m["maj"] = "2026-12-31"
    m["note"] = "Score de 0 a 1 calcule par donnees/force.py : utilisation officielle saison 2 (poids 1,5), classement PvP japonais du 30/12 (0,6), teams du haut du classement depuis le 23/12 (0,6), saison d'avant (0,2), createurs (0,2)."
    m["sources"] = ["https://dblegends.net/news/1628 (Top 20 officiel, 24/12/2026)", "https://gameranbu.jp/dblegends/6e5c5772143f68097b6b (classement PvP, 30/12/2026)", "https://dblegends.app/tier-list (createurs, 26/12/2026)",
                    "https://dblegends.net/news/5937 (paliers de la saison, 31/12/2026)", "13 captures de joueurs classes, 23 et 31/12/2026"]
    json.dump(m, open(M, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(len(f), "persos classes ;", {k: len(v) for k, v in m["tiers"].items()})
    for x, v in list(f.items())[:16]: print(" ", x, v)
