"""Fabrique assets/index.html : la page (interface.html), avec la police et le numero de version."""
import base64, os, re
ICI = os.path.dirname(os.path.abspath(__file__))
def lire(f, mode="r"):
    with open(os.path.join(ICI, f), mode, **({} if "b" in mode else {"encoding": "utf8"})) as h:
        return h.read()
version = re.search('versionName="(.*?)"', lire("AndroidManifest.xml"))[1]
page = lire("interface.html").replace("@@VERSION@@", version)
page = page.replace("@@FONT@@", base64.b64encode(lire("police/lexend-latin-wght-normal.woff2", "rb")).decode())
page = page.replace("<!--MOTEUR-->", '<script src="donnees.js"></script><script src="maj.js"></script><script src="moteur.js"></script>')
with open(os.path.join(ICI, "assets", "index.html"), "w", encoding="utf8") as h:
    h.write(page)
print("Page prete, version", version)
