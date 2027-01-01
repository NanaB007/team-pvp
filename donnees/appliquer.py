"""Met la meta (meta_pvp.json et equipes_meta.json) dans l'appli : python3 donnees/appliquer.py JJ/MM/AAAA"""
import datetime, json, os, sys
ICI = os.path.dirname(os.path.abspath(__file__)); CIBLE = os.path.join(ICI, "..", "appli", "assets", "donnees.js")
charger = lambda f: json.load(open(os.path.join(ICI, f), encoding="utf8"))
s = open(CIBLE, encoding="utf8").read(); d = json.loads(s[s.index("{"):].rstrip().rstrip(";")); m, e = charger("meta_pvp.json"), charger("equipes_meta.json")
codes = set(m["force"]) | {c for l in m["tiers"].values() for c in l} | {c for t in e["teams"] for c in t["trio"] + t["banc"]}
inconnus = sorted(codes - set(d["persos"]))
if inconnus: sys.exit("Persos inconnus de l'appli : " + ", ".join(inconnus))
d["meta"] = {c: t for t, l in m["tiers"].items() for c in l}
d["teams"] = {**e, "top20": m["top20"], "force": m["force"], "preuve": m.get("preuve", {}), "terrain": m.get("terrain", {})}
d["version"] = int(datetime.datetime.now().strftime("%y%m%d%H%M"))
if len(sys.argv) > 1: d["date"] = sys.argv[1]
open(CIBLE, "w", encoding="utf8").write("const DONNEES=" + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";")
print("Meta mise a jour :", len(e["teams"]), "teams,", len(m["force"]), "persos classes.")
