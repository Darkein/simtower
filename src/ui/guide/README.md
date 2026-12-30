# Guide d’Odette et réussites : mode d’emploi pour les autres équipes

Tenu par l’équipe Odette. Le guide n’est **plus une demande** : `status.requests` ne contient plus jamais `odette1..3`, et `useRequests().odette` disparaît. Tout vient de `status.guide`.

## Ce que le téléphone doit monter

| Composant | Où | Remarques |
|---|---|---|
| `<GuideCard is-compact />` | en bas, au-dessus de la barre | Deux lignes ; se déplie et se replie seule au toucher. Prend 100 % de la largeur de son parent. Ne rend rien quand Odette n’a rien à dire. Aucun événement à écouter. |
| `<GuideMarks />` | dans la couche de la tour, comme l’ancien `FirstLiftHint` | `position: absolute; inset: 0`, sans clic. À garder **aussi pendant la construction** (`panel === 'build'`), masquée seulement en vue « Tour entière ». Remplace `FirstLiftHint`, supprimé. |
| `<PastRequests />` | en bas de la liste des demandes | Dernières réussies et expirées. Ne rend rien quand la liste est vide. |
| `<GuideMenuItem />` | dans le menu | « Arrêter » ou « Reprendre le guide ». Ne rend rien quand le guide est fini. |

```ts
import { useGuide } from '../guide/guide.ts'
import { useShownMoney } from '../guide/celebrations.ts'

const { card, reminder } = useGuide() // refs
card.value     // undefined quand Odette se tait : { title, todo, why, progress?, ... }
reminder.value // { text, progress } : une ligne à montrer tant que le tiroir, une fiche ou une vue cache la carte, undefined quand il n’y a pas d’étape ou qu’une réussite s’affiche
const money = useShownMoney() // ref du montant à écrire dans l’en-tête à la place de status.money : il monte quand un gain arrive
```

## Monté une fois dans `App.vue` par l’équipe Odette (rien à faire)

- `GuideReports` : dit à la simulation ce que le joueur a regardé (fiche, avis, vue « Bruit », demandes).
- `GuideSpotlight` : l’anneau doré autour du bouton utile.
- `CelebrationLayer` : tampon « Réussi », gain qui s’envole, demandes expirées.
- `StarMoment` et `FeatMoment` : le moment d’une étoile, et celui des grands lieux qu’un exploit ouvre. Le cadre, le son et la fermeture sont dans `MomentSheet`. Deux moments du même soir se suivent.

Elles trouvent les boutons par leur `data-test`. **Merci de garder ces noms** (un bouton absent est ignoré, sans erreur) :
`money`, `open-build`, `tab-move`, `tab-rental`, `tab-client`, `tab-service`, `build-*`, `ghost-confirm`, `ghost-cancel`, `close-sheet`, `shaft-top`, `shaft-bottom`, `price`, `speed`, `speed-1`, `speed-6`, `open-reviews`, `tab-reviews`, `open-requests`, `tab-requests`, `open-views`, `view-noise`, `open-goals`, `open-policy`, `add-car`, `request-count`.
Le bouton le plus précis présent à l’écran gagne : `build-cafe`, sinon `tab-client`, sinon `open-build`.

## Équipe ascenseurs

L’étape « étirer » réussit dès qu’un ascenseur atteint l’étage demandé, par n’importe quel moyen (`resizeShaft`, nouvel ascenseur). Rien à appeler : `Simulation.apply` vérifie le guide après chaque commande.

## Dans le désert

Deux mots d’Odette ouvrent la partie, avant la première étape (`OPENING_NOTES`) : la chaleur, puis le sous-sol. Deux autres viennent plus tard (`parking`, `lastStar`), aux seuils de `DESERT_ADVICE`. Tous dépendent des champs du lieu, jamais de son nom. Quand la tour est pleine, `floorToRaise` ne dépasse jamais ce que le sable porte : Odette conseille alors une fondation.

## Où rien ne s’ajoute

Quand aucun bâtiment du lieu ne peut grandir (`isFixed`), Odette dit après le café que les visiteurs comptent autant que les logements (`crampedPlace`), puis, à la 4e étoile, de garder la place du grand projet (`keepPlace`).

Ses phrases, comme tous les textes lus partout, ne disent jamais « la tour » : un lieu peut avoir plusieurs bâtiments.

## Marques communes

`view.glow(target)` fait briller une pièce ou un ascenseur 2,6 s après une réussite. `view.pointAt(place)` encadre 4 s une pièce, un ascenseur ou tout un étage, pour dire duquel on parle : le bouton « Voir » d’une demande s’en sert. `<StampMark word="Réussi" />` est le tampon ; `is-late` pour une demande expirée, `is-small` dans une liste.
Les réussites se lisent dans `game.ts` (`react`) : `success`, `expired` et `guideStep` passent par `celebrate()`, une étoile et un exploit par `openMoment()`.
