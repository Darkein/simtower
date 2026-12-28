# Retours 7 : sept nouveaux locaux, plus de locaux reliés

Demande du joueur : plus de locaux, dont certains sur plusieurs étages, et plus de locaux qui se relient. Choix faits en interview, puis plan relu contre le code. Les chiffres sont un point de départ : les robots d'équilibrage les règlent.

## Trois livraisons
Chacune est complète, équilibrée, et ouvre les anciennes parties.
1. **Locaux reliés**, avec les 15 types existants.
2. **Boulangerie, cabinet médical, duplex**, et la base des locaux sur plusieurs étages.
3. **Exploits, cinéma, piscine, grand magasin, musée.** Si c'est trop long, le cinéma et les exploits partent d'abord.

## 1. Locaux reliés, sur le côté et en hauteur
- 16 types : café, restaurant, boutique, boulangerie, spa, coworking, médiathèque, galerie, bar panoramique, bureau, jardin, parking, local d'entretien, local technique, poste de sécurité, salle de repos.
- Sur le côté : voisins de même type et de même prix, 3 au plus.
- En hauteur : deux locaux de même type et de même prix, exactement l'un au-dessus de l'autre, relient leurs deux étages. 2 étages, donc 6 locaux au plus par bloc.
- Sans prix (jardin, parking, locaux du personnel) : deux voisins identiques se relient toujours.
- Un étage ne se relie qu'à un seul autre. Les groupes se forment du local le plus ancien au plus récent : construire ne défait jamais un bloc.
- Aucun bonus. Équipe, propreté, usure, panne et avis restent propres à chaque local.
- Ne se relient pas : logements, chambres, cabinet médical, très grandes salles, locaux de plusieurs étages.

### Escalier intérieur
- C'est une volée comme les autres : il dessert **tout l'étage, pour tout le monde**, compte dans la limite de 3 volées par trajet et permet de changer d'ascenseur. Il est gratuit et silencieux.
- Celui d'un local du personnel ne sert qu'au personnel. Jardin : pas d'escalier.
- Un seul par bloc. Il suit les règles des volées (aucun croisement, empilable au même x) et prend la première place libre, dans un ordre fixe. Si une volée payante relie déjà ces deux étages devant le bloc, elle sert et il n'y en a pas d'autre. Il s'écarte quand le joueur pose une volée payante à sa place ; elle est refusée seulement si elle ne lui laisse aucune place. Un bloc né sans place libre garde son prix commun, sans escalier.
- Un local fermé laisse passer ceux qui montent.
- Son dessin se distingue de l'escalier payant, en quelques styles. Parking : le même, en béton et jaune.
- Jardin : le plancher reste ; un décor de verre et de plantes grimpantes relie les deux niveaux.

### Ce que voit le joueur
- L'aperçu calcule l'accès, le lien et le prix comme si le local était posé : « Relié au café du dessous, prix élevé ». Au doigt, cette place peut être proposée.
- Un local neuf prend le prix du voisin auquel il se relie (gauche, droite, dessous, dessus). Changer un prix vaut pour tout le bloc.
- **Démolir ou changer un prix** : si une pièce desservie ne le serait plus, où qu'elle soit, le jeu le dit et demande un second appui.
- Les détails de la fiche disent « Même prix pour les 6 cafés reliés », sous le prix ; rien dans la fiche courte, ni pour les locaux sans prix. Une annonce unique explique les liens à l'ouverture d'une ancienne partie.
- Spa, bar panoramique et salle de repos reçoivent un second plan, en miroir, pour ne pas répéter la même image.

## 2. Locaux sur plusieurs étages
- On entre par l'étage du bas : la fiche et l'aperçu disent « On entre par l'étage 4 : c'est lui qu'il faut desservir ».
- Au rez-de-chaussée ou au-dessus, jamais en sous-sol.
- Bruit, coupures de courant, étages occupés, saleté, rideaux fermés et cloisons comptent à chaque étage du local.
- L'escalier intérieur fait partie du dessin. Les gens apparaissent directement à l'étage : on ne les voit pas monter.
- Ni ascenseur ni escalier ne passe devant. Le plancher qui manque est construit avec le local.

## 3. Les sept locaux
| Local | Étoile | Cases × étages | Prix | Entretien par jour | Clients par jour | Prix par client | Bruit | Public |
|---|---|---|---|---|---|---|---|---|
| Boulangerie | 1★ | 4 × 1 | 26 000 € | 450 € | 110 | 22 € | moyen | visiteurs dès 7 h, habitants dès 9 h |
| Cabinet médical | 2★ | 5 × 1 | 45 000 € | 800 € | 50 | 75 € | faible | retraités, familles |
| Duplex | 3★ | 4 × 2 | 52 000 € | 450 € | 5 habitants | loyer 4 000 € | faible | familles, retraités |
| Cinéma | 3★ + exploit | 12 × 2 | 170 000 € | 3 400 € | 220 | 60 € | fort | étudiants, familles, le soir |
| Piscine | 4★ + exploit | 12 × 2 | 190 000 € | 4 200 € | 200 | 75 € | moyen | familles, retraités |
| Grand magasin | 4★ + exploit | 10 × 3 | 220 000 € | 4 000 € | 380 | 48 € | moyen | touristes, familles |
| Musée | 4★ + exploit | 14 × 2 | 240 000 € | 3 600 € | 240 | 72 € | faible | touristes, retraités, familles |

- La demande de départ remplit 1,3 à 2 locaux à l'étoile de déblocage.
- Cabinet médical : le bruit d'un voisin le gêne. Piscine : pannes d'eau plus fréquentes.
- Cinéma : séances à 15 h, 18 h et 21 h, d'1 h 40. Les portes ouvrent une heure avant ; tout le monde sort en même temps, et l'équipe reste jusqu'à la fin.
- Goûts : la boulangerie compte comme un café, le grand magasin comme une boutique. Le cinéma n'est pas un « spectacle » : ce goût est celui des retraités et reste au théâtre.

## 4. Exploits
| Lieu | Condition |
|---|---|
| Cinéma | 150 étudiants et membres de familles |
| Piscine | 250 retraités et membres de familles |
| Grand magasin | 700 clients en boutique dans la même journée |
| Musée | 15 demandes satisfaites à partir de la 4e étoile |

- Règle de réglage : un joueur appliqué réussit chaque exploit 5 à 40 jours après l'étoile du lieu.
- Les clients des chambres familiales et des auberges comptent. Le compte se fait chaque soir à minuit ; la carte montre celui de la veille. Pour le musée, seules les demandes satisfaites depuis la 4e étoile comptent : avant, on ne saurait dire quand l'exploit arrive.
- Carte verrouillée : l'étoile si elle manque, et l'avancement (« Exploit : 52 sur 100 »). La condition entière est dans la description.
- Un exploit réussi avant l'étoile est gardé, et un lieu débloqué le reste. Une carte de fête l'annonce ; une seule pour tous à l'ouverture d'une ancienne partie.
- La fête d'une étoile n'annonce que ce qui est vraiment débloqué.

## 5. Demandes
- Quatre nouvelles : boulangerie près des appartements (familles), cabinet médical (retraités), cinéma (étudiants), grand magasin (touristes). Les deux dernières n'arrivent que si le lieu est débloqué et absent de la tour, avec 4 à 6 jours pour y répondre.
- Une demande accepte les mêmes locaux que le goût correspondant : café ou boulangerie, boutique ou grand magasin.
- Toujours 3 demandes ou opportunités ouvertes au plus.

## 6. Équilibre et parties en cours
- Même durée de partie : joueur appliqué entre les jours 133 et 163. Aucun nouveau local ne domine, seul ou en masse. Vérifié à la fin de chaque livraison.
- Les robots apprennent à construire chaque grand lieu, puis beaucoup de grands lieux. Un autre se sert des escaliers intérieurs pour sauter des étages et remplacer des halls.
- Si ce dernier finit nettement plus tôt, les blocs passent à 4 locaux au plus.
- Les parties en cours s'ouvrent. Les voisins au même prix se relient, sur le côté et en hauteur : aspect et trajets peuvent changer, aucun accès n'est perdu.
- Le grand projet, les étoiles et les politiques ne changent pas.
