"""Fabrique la version iPhone : la bibliotheque du lecteur (dessins.webp, dessins.json), la page et sw.js.
A relancer apres chaque changement dans appli/. Puis : python3 -m http.server a la racine du depot, et /iphone/ dans le navigateur."""
import base64, hashlib, json, os, re
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(ICI, "..", "appli", "assets")
coul = {}
for s in open(os.path.join(A, "lecture", "couleurs.txt"), encoding="utf8"):
    k, _, v = s.strip().rpartition(" ")
    if k: coul[k] = int(v)
l, t = [], []
for d, fond in (("p", 225), ("e", 128)):
    for f in sorted(os.listdir(os.path.join(A, "img", d))):
        i = Image.open(os.path.join(A, "img", d, f)).convert("RGBA")
        b = Image.new("RGBA", i.size, (fond, fond, fond, 255)); b.alpha_composite(i)
        c = f.rsplit(".", 1)[0]; l.append([c, int(d == "e"), coul.get(c, 31)]); t.append(b.convert("RGB").resize((64, 64), Image.BOX))
PAR = 38; m = Image.new("RGB", (PAR * 64, -(-len(t) // PAR) * 64))
for n, i in enumerate(t): m.paste(i, (n % PAR * 64, n // PAR * 64))
m.save(os.path.join(ICI, "dessins.webp"), quality=94, method=4)
badges = []
for r in (7, 6, 5, 4, 3, 2, 1):
    i = Image.open(os.path.join(A, "lecture", f"{r}.png")).convert("RGB")
    badges.append({"rang": r, "l": i.width, "h": i.height, "v": list(i.getchannel("B").tobytes())})
json.dump({"l": l, "badges": badges}, open(os.path.join(ICI, "dessins.json"), "w"), separators=(",", ":"))
print(len(t), "dessins", m.size, os.path.getsize(os.path.join(ICI, "dessins.webp")) // 1024, "Ko")

B = os.path.join(ICI, "..", "appli")
def lire(*f): return open(os.path.join(*f), encoding="utf8").read()
version = re.search('versionName="(.*?)"', lire(B, "AndroidManifest.xml"))[1]
page = lire(B, "interface.html").replace("@@VERSION@@", version)
page = page.replace("@@FONT@@", base64.b64encode(open(os.path.join(B, "police", "lexend-latin-wght-normal.woff2"), "rb").read()).decode())
R = "../appli/assets/"
tete = """<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icone.png"><link rel="icon" href="icone.png"><meta name="theme-color" content="#0c0d11"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Team PvP"><meta name="description" content="Ta meilleure team PvP Dragon Ball Legends, avec les persos que tu as.">
<style>.pas{display:grid;gap:8px;margin:12px 0}.pas>div{display:flex;gap:10px;align-items:center;background:var(--bloc2);border-radius:16px;padding:7px 10px}.pas p{font-size:14.5px;line-height:1.35;color:var(--gris)}.pas b{display:block;color:var(--texte);font-size:17px}.pas-image{width:66px;flex:none;color:#d9dce1}
.compteur{display:flex;gap:12px;margin:16px 0}.compteur div{flex:1;text-align:center;background:var(--bloc2);border-radius:18px;padding:10px;font-size:15px;color:var(--gris)}.compteur b{display:block;font-size:34px;line-height:1.2;color:var(--or)}.cadre-video video{display:block;height:150px;max-width:100%;margin:0 auto 14px;border-radius:14px}
input,textarea{font-size:17px}</style></head>"""
page = page.replace("</head>", tete, 1)
page = page.replace("<!--MOTEUR-->", f'<script>const TEAMPVP_WEB={{racine:"{R}"}};</script><script src="{R}donnees.js"></script><script src="{R}maj.js"></script><script src="{R}moteur.js"></script><script src="lecteur.js"></script>')
page = page.replace("</body>", '<script src="iphone.js"></script></body>', 1)
open(os.path.join(ICI, "index.html"), "w", encoding="utf8").write(page)
i = Image.open(os.path.join(B, "res", "mipmap-xxxhdpi", "icone.png")).convert("RGBA").resize((512, 512), Image.LANCZOS)
f = Image.new("RGBA", i.size, (22, 24, 29, 255)); f.alpha_composite(i); f.convert("RGB").save(os.path.join(ICI, "icone.png"))
h = hashlib.sha256()
for x in ["index.html", "iphone.js", "lecteur.js", "compare.wasm", "dessins.json", "dessins.webp"]: h.update(open(os.path.join(ICI, x), "rb").read())
for x in ["donnees.js", "maj.js", "moteur.js"]: h.update(open(os.path.join(A, x), "rb").read())
sw = lire(ICI, "sw.js"); sw = re.sub(r'^const V="[^"]*"', 'const V="teampvp-' + version + "-" + h.hexdigest()[:10] + '"', sw, flags=re.M)
open(os.path.join(ICI, "sw.js"), "w", encoding="utf8").write(sw)
print("Page iPhone prete, version", version)
