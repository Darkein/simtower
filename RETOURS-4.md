# Retours 4 : employés, hall et difficulté

## Demandes du joueur
- Je n'arrive pas à savoir à quoi sert le hall.
- Une gestion plus poussée des employés : les voir arriver puis repartir, faire grève s'ils ne sont pas assez payés.
- Le jeu est trop simple : il suffit souvent d'appuyer sur un bouton, en payant, pour régler un problème.
- Choix : tout ensemble, un seul réglage, plus dur qu'aujourd'hui.

## Avant
- Hall : point d'entrée, et arrêt des express aux étages 15, 30, 45…
- Agents et techniciens vivent dans leur local, sans salaire. Les autres pièces n'ont que des employés de décor.
- 8 incidents tirés au sort, réglés en 20 minutes pour 2 000 à 7 000 €. Un robot passif finit 6 à 11 jours après un robot appliqué, sur 135.

Règle de cette vague : **l'argent seul ne règle rien**. Chaque problème a une cause visible, et un remède qui dure.

## 1. Équipes
| Fonction | Pièce | Équipe | Horaires |
|---|---|---|---|
| Agent d'entretien | local d'entretien | 3, réglable de 1 à 4 | 5 h 30–14 h, 11 h–19 h 30 |
| Technicien | local technique | 2, réglable de 1 à 3 | 7 h–15 h, 14 h–22 h |
| Agent de sécurité | poste de sécurité | 2 | 7 h–15 h, 14 h–22 h |
| Réceptionniste | hall du rez-de-chaussée | 1, réglable de 0 à 4 | 7 h–15 h, 12 h–21 h |
| Serveur | café 2, restaurant 4, bar panoramique 4 | fixe | 30 min avant la première ouverture, jusqu'à la dernière fermeture |
| Vendeur ou hôte | boutique 2, coworking 2, spa 3, galerie 2, conférences 4, médiathèque 2, spectacle 6 | fixe | pareil |

- Un employé vient de dehors par le hall, prend l'ascenseur (ou celui de service), travaille, prend une pause de 30 minutes, repart. Tous les jours. Son horaire ne change pas ; l'équipe se répartit entre les horaires, le premier d'abord.
- Pause : dans la salle de repos la plus proche, sinon sur place. Commerces : au premier creux entre deux ouvertures (aucune sans creux). Autres : 4 heures après l'arrivée, une fois la tâche finie. Elle ne ferme jamais une place.
- Places d'un commerce = `places × présents ÷ équipe`. Personne : fermé.
- Pièce neuve : l'équipe arrive dans les 10 à 50 minutes, et la pièce ouvre à l'arrivée du premier. D'ici là elle « attend son équipe » : ni client, ni refus, ni avis.
- Poste vacant : remplacé en 1 jour, 3 si la paie du métier est basse. Un remplaçant commence à 54 de moral.
- Siège social, grand projet et artistes sur scène : personnel de décor, comme avant.

## 2. Paie et moral, par métier
Cinq métiers : accueil et sécurité, entretien, technique, service, vente.

- **Paie** : Basse 85 %, Normale 100 %, Haute 120 % du tarif. Même geste que les prix. Un changement s'applique au prochain 6 h ; le moral prévu, lui, change tout de suite.
- Tarif par jour à 1 étoile : entretien 210, technicien 320, réceptionniste 200, sécurité 260, serveur 180, vendeur 200 €. Il suit les étoiles : 100, 120, 150, 190, 220 %. L'annonce d'une étoile le dit, en euros par jour.
- **Moral** de chaque employé, de 0 à 100. À chaque fin de service, il fait un tiers du chemin vers : 54 + paie (−25 / 0 / +12) + charge de travail (0 à −25) + attente aux ascenseurs (0 à −15) + salle de repos (0 ou +16) + salaire impayé (−30).
- **Charge** = (travail d'hier + travail resté à faire) ÷ travail normal de l'équipe. Reste à faire : pièces sales, ou à entretenir, partagées entre les locaux du métier. À partir du préavis, elle ne bouge plus : un jour plus léger n'est pas un remède, un local ou une personne de plus en est un. 0 jusqu'à 100 %, −25 à 150 %. Normal par personne et par jour : 15 pièces nettoyées, 6 réparations ou entretiens, 700 visiteurs reçus. Commerce : clients ÷ capacité × équipe ÷ employés. Sécurité : aucune.
- **Accueil et sécurité** : le moral du métier est celui des réceptionnistes, celui des agents de sécurité s'il n'y en a pas.
- **Un seul seuil, 40.** Dessous : 15 % de risque de démission par jour (une par pièce au plus), et préavis. Personne ne démissionne entre un préavis et la fin de sa grève : la paix se gagne, elle ne vient pas des départs.
- **Salle de repos** : 4 cases, dès la 2e étoile, 30 000 €, 400 € par jour. 40 employés, à 15 étages au plus, par équipe entière.
- Salaires versés à minuit, après les loyers et avant les charges. Ce qui dépasserait le découvert n'est pas versé.

## 3. Grève
- 20 h : un métier de 3 employés ou plus dont le moral moyen est sous 40 dépose un **préavis**. Un seul par soir dans la tour. La grève commence 34 heures plus tard, à 6 h, pour 3 jours.
- Une seule sortie : un **moral prévu de 50**. Il annule le préavis aussitôt, ou met fin à la grève au matin suivant. Le préavis dit les causes, avec leurs points, et mène aux remèdes : paie, salle de repos, ascenseurs, une personne ou un local de plus. Le moral prévu partage la charge entre tous les locaux accessibles du même type, commerces exceptés : un local neuf compte dès qu'il est construit, avec tous ses postes.
- Pas de bouton « accorder ». La paie haute ne donne que +12 : elle ne sauve pas une équipe débordée.
- Pendant la grève : aucun travail du métier, aucun salaire, un piquet dans le hall de 8 h à 18 h, humeur −4 pour tous (une fois, même à plusieurs métiers).
- Menée à son terme, un quart du métier démissionne. Ensuite, pas de préavis de ce métier pendant 10 jours.
- À 20 h, un métier de 3 employés ou plus sous 40 (préavis ou non) : ni sa paie ni ses équipes ne baissent plus pendant 12 jours. Une promesse ne se reprend pas la minute d'après. Sauf si des salaires sont impayés ce soir-là : il faut pouvoir économiser pour les verser.

## 4. Hall
- **Accueillir** : visiteurs et clients d'hôtel passent à la réception. 3 personnes par minute et par réceptionniste en poste, 1 par minute sans personne. Repère affiché : 1 réceptionniste pour 700 visiteurs par jour.
- **Un seul réceptionniste au départ**, de 7 h à 15 h : les premières files (de 6 à 17 minutes dès les premiers jours ; à la mer, jusqu'à 31, et une dizaine de visiteurs repartent) apprennent à quoi sert le hall et comment y ajouter quelqu'un.
- Plus de 5 minutes de file : −2 d'humeur par minute, −20 au plus, cause « attente à l'accueil ». Plus de 30 minutes à l'arrivée : ils repartent, parfois avec un avis.
- Un 2e hall au rez-de-chaussée ajoute un accueil ; chacun prend la file la plus courte. Il se démolit, pas le premier.
- **Changer d'ascenseur** et **arrêter les express**, comme avant. Pas de réception aux étages.

## 5. Usure, pannes et incidents
- **Usure**, dès la 2e étoile et la fin des jours calmes. Pièce occupée +4 par jour ; commerce +4 × clients ÷ capacité ; ascenseur + trajets par cabine ÷ 90.
- Au-dessus de 50, un technicien libre l'entretient (30 minutes, usure à 0), la plus usée d'abord, trajet déduit. Au-dessus de 55, panne avec une chance de (usure − 55) % par jour. Repère : 1 local technique pour 120 pièces et 10 cabines.
- Une panne dure jusqu'à la réparation. Une petite panne négligée plus d'un jour a 30 % de chance par jour de devenir fuite ou coupure, sauf si l'étage a déjà un incident.
- Pièce fermée par une fuite ou une coupure : pas de loyer, et humeur −4 comme une petite panne. Une pièce construite à un étage sans courant est fermée aussi.
- La cabine en panne ne se vend pas.
- **Prestataire**, pour ce qui est cassé seulement : arrive 3 heures plus tard, laisse la moitié de l'usure. Prix = base (petite panne 500, fuite 4 000, coupure 7 000, ascenseur 6 000) × prix des travaux × (1 + 0,5 par appel des 9 derniers jours, ×10 au plus).
- **Tapage** : seulement là où il y a du bruit. **Foule** : seulement si on a trop attendu à l'accueil la veille. Un agent de sécurité va sur place, 30 minutes. Sinon l'incident dure son temps. Pas de prestataire.
- **Contrôle d'hygiène** : seulement dans une cuisine sale. La pièce ferme jusqu'à ce qu'un agent l'ait nettoyée. Seul incident possible à 1 étoile. Plusieurs cuisines peuvent être fermées à la fois, et cela n'empêche ni tapage ni foule.
- Livraison en retard et objet perdu ne sont plus tirés. La sécurité ne divise plus les durées.

## 6. Étoiles et jours calmes
- Moral moyen du personnel : 50 pour la 4e étoile, 60 pour la 5e.
- **Jours calmes** : 6 jours après la 2e étoile, et au premier chargement d'une ancienne partie. Ni préavis, ni démission, ni usure, ni incident nouveau (sauf hygiène), et la file de l'accueil ne fait repartir personne ni ne pèse sur l'humeur.

## 7. Parties déjà commencées
- Toutes les équipes sont là aussitôt, paie normale ; hall : visiteurs d'hier ÷ 700, de 1 à 4 réceptionnistes. Usure de départ de 0 à 49, différente pour chaque pièce.
- Un bandeau l'annonce et ouvre « Personnel ».

## 8. Interface
- « Personnel » : 3e onglet à côté de « Demandes » et « Avis ». Ordinateur : une porte dans la barre du haut, « Avis » s'ouvre depuis la réputation. Téléphone : l'onglet, et une ligne du menu.
- Contenu : préavis ou grève ; salaires par jour et nombre d'employés ; employés sans salle de repos ; puis chaque métier (nombre, postes vacants en rouge, moral › moral prévu, première cause, trois boutons de paie en euros, comptés sur les postes tant que personne n'est embauché).
- « Voir le personnel », sur un préavis ou une grève, mène à la ligne du métier, où se choisit sa paie. La salle de repos n'est citée qu'une fois débloquée.
- Fiche d'une pièce : équipe, horaires et présents, effet (places ouvertes, visiteurs par minute), postes vacants, usure en mots. − et + pour le hall, l'entretien et la technique ; − est grisé, avec sa raison, tant que la paie du métier ne peut plus baisser. Une équipe attendue : ni délai promis, ni places servies ; la fiche repliée du téléphone dit quand même à quoi sert la pièce.
- Fiche repliée du téléphone : le prestataire n'est proposé qu'à côté de la panne.
- Fiche d'un ascenseur : − est grisé s'il ne restait que des cabines en panne.
- Fiche du hall : à quoi il sert et ce que coûte la file, en deux phrases, puis file, reçus, repartis, visiteurs conseillés par jour. Elle conseille selon la file du moment et la journée en cours, pas selon la veille. Équipe au complet : elle propose un autre hall en bas, quitte à y démolir une pièce. Pendant une grève de l'accueil, aucun de ces conseils. Plusieurs grèves : toutes sont nommées.
- Problème « Personnel » : pendant les heures d'ouverture, personne depuis 60 minutes ou moins de la moitié de l'équipe. Une grève : un seul signe, au hall.
- Bilan : ligne « Salaires ».
- Dans la tour : uniformes, vrais employés à leur poste, file à l'accueil, piquet avec pancartes, salle de repos. Dans la rue, ni bus ni camionnette : ils cachaient le hall.
- Odette : quatre nouveautés (file à l'accueil, moral bas, préavis, garder 10 cases pour un 2e hall à la 3e étoile, ou démolir une pièce du bas). Elle-même laisse libre la place à droite du hall. Aucune étape de plus.

## 9. Robots et équilibre
| Joueur simulé | Attendu |
|---|---|
| Appliqué | finit entre les jours 120 et 240, sans grève ; vocations à 25 % près |
| Hésitant (joue 4 fois par jour) | 3★ avant le jour 90, finit avant le jour 300 |
| Passif (ni demandes, ni paie, ni équipes, ni salle de repos, ni 2e hall) | jamais 5★ |
| Payeur (prestataires, sans local technique tant que l'étoile ne l'exige pas) | fin au moins 15 % plus tard, ou jamais |
| Sans réparation (le même, sans prestataire) | fin au moins 10 % plus tard, en médiane |
| Indifférent (n'ouvre jamais « Personnel », réagit un jour trop tard) | au moins un préavis dans la plupart des parties |
| Avare (paie basse pour tous, le reste bien fait) | des grèves, jamais 5★ |
| Négligent | 2★ au plus |
| Casseur pendant 60 jours, puis appliqué | argent positif et réputation de 3 en 45 jours |
| Débutant qui suit Odette | 2★ avant le jour 8, sans pauvreté ni grève |
