<div align="center">

![Team PvP](docs/images/banniere.png)

# Team PvP

**Crée ta meilleure team PvP pour Dragon Ball Legends, avec les persos que tu as vraiment.**

![Version](https://img.shields.io/badge/version-4.6-f0c95f?style=for-the-badge&labelColor=16181d)
![Android](https://img.shields.io/badge/Android-7_et_plus-30a46c?style=for-the-badge&labelColor=16181d&logo=android&logoColor=white)
![Langue](https://img.shields.io/badge/langue-fran%C3%A7ais-3b82f6?style=for-the-badge&labelColor=16181d)
![Prix](https://img.shields.io/badge/gratuit-sans_pub-9b5de5?style=for-the-badge&labelColor=16181d)

### [📲 Android : télécharger](https://github.com/NanaB007/team-pvp/raw/main/telecharger/TeamPvP-4.6.apk) &nbsp;·&nbsp; [🍎 iPhone : ouvrir](https://nanab007.github.io/team-pvp/iphone/)

[Installer sur Android](docs/INSTALLER.md) · [Installer sur iPhone](docs/IPHONE.md) · [Ce qui a changé](CHANGELOG.md) · [Signaler un problème](https://github.com/NanaB007/team-pvp/issues)

<sub>Projet de fan, non officiel. *Unofficial fan app that builds your best PvP team from the characters you own. French only.*</sub>

</div>

---

## Comment ça marche

![Lis, calcule, joue](docs/images/etapes.png)

1. **Lis** : une petite bulle se pose sur le jeu. Elle lit tes persos et tes équipements.
2. **Calcule** : l'appli cherche les teams les plus fortes que tu peux faire.
3. **Joue** : l'appli te guide pour refaire la team dans le jeu.

## Les pages

### Ma team
Ta meilleure team, avec les équipements à mettre.

![La page Ma team](docs/images/ma-team.png)

### À farmer
Les équipements à améliorer, les persos à monter et les Zenkai.

![La page À farmer](docs/images/a-farmer.png)

### Méta
Les teams les plus fortes du moment, et la plus proche de tes persos.

![La page Méta](docs/images/meta.png)

### Et aussi

![Créer une team, fiche d'un perso, Vérifier, Persos](docs/images/galerie.png)

- **Créer une team** : plusieurs teams au choix, en Normale ou en PROUD.
- **Vérifier** : analyse n'importe quelle team et dit quoi améliorer.
- **Persos** : ta collection, avec Sauvegarder et Restaurer.

## Installer sur Android en 3 étapes

1. Télécharge l'APK sur ton téléphone et ouvre-le.
2. Accepte l'installation, puis ouvre **Team PvP**.
3. Touche **Lire mon écran** et laisse-toi guider.

Besoin d'aide ? Le [guide complet](docs/INSTALLER.md) explique tout.

## Et sur iPhone ?

Pas de bulle : Apple l'interdit. À la place, tu filmes ton écran en faisant défiler tes persos, et l'appli lit la vidéo.

![Team PvP sur iPhone](docs/images/iphone.png)

C'est tout nouveau, et pas encore testé sur un vrai iPhone. [Le guide iPhone](docs/IPHONE.md) explique tout.

## Comment l'appli choisit

| Elle regarde | Pourquoi |
|---|---|
| Les boosts entre persos | C'est ce qui rend une team forte |
| La méta | Top 20 officiel, joueurs classés et sites spécialisés |
| Les bonus de la saison | Ils changent à chaque saison |
| Les étoiles et le Zenkai | Un perso à 1 ou 2 étoiles perd beaucoup |
| Les couleurs | 3 couleurs différentes, c'est plus sûr |
| Les équipements et leurs pastilles | Verte : faible. Dorée : fort. Rouge : maximum |

### Est-ce fiable ?

Test : on cache un perso d'une vraie team. L'appli doit le remettre dans ses 10 premiers choix.

| 22 vraies teams | Combattants | Banc |
|---|---|---|
| 8 joueurs classés (22/12/2026) | 75 % | 75 % |
| 4 joueurs classés (23/12/2026) | 8 sur 12 | 4 sur 12 |
| 10 teams d'un site japonais | 70 % | 40 % |

Ces teams ont aussi servi à régler le calcul. En vrai, le résultat peut être un peu moins bon. **Le banc est le point faible.** Les pourcentages de force sont des estimations.

## Ce que l'appli ne fait pas

- Elle ne touche pas au jeu et ne joue pas à ta place : la bulle **regarde** seulement.
- Elle n'envoie pas tes persos : ils restent sur ton téléphone. Elle regarde seulement sur Internet s'il existe une mise à jour.
- Elle ne va jamais dans la boutique et ne fait aucun achat.

## Pour les curieux

```
appli/         le code de l'appli
  interface.html       les pages
  assets/moteur.js     le calcul des teams
  assets/donnees.js    persos, équipements, méta
  src/                 la bulle et la lecture de l'écran (Java)
  construire.sh        fabrique l'APK
donnees/       la méta, facile à modifier
docs/          les guides et les images
telecharger/   l'APK
```

Pour fabriquer l'appli ou changer la méta : [docs/FABRIQUER.md](docs/FABRIQUER.md)

## À savoir

- Projet de fan, **non officiel**. Il n'est lié ni à Bandai Namco, ni à Toei Animation, ni à Shueisha.
- Dragon Ball, Dragon Ball Legends et les images des persos et des équipements appartiennent à leurs propriétaires.
- Tu es ayant droit et quelque chose te gêne ? [Ouvre un ticket](https://github.com/NanaB007/team-pvp/issues), ce sera retiré.
- Le logo et les dessins de l'interface sont faits pour ce projet.
- Police : [Lexend](appli/police/LICENCE-Lexend.txt), pensée pour être facile à lire.
- Le code est visible pour que chacun puisse vérifier ce que fait l'appli. Pour le réutiliser, demande d'abord.
