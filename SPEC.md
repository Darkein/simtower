# SPEC : jeu de gestion de tour en 2D

Jeu de gestion en vue de coupe, inspiré de SimTower : on construit une tour, des gens y vivent, y travaillent et la visitent. Le style reste rétro, les mécaniques sont modernisées. Nom du jeu : à définir.

Projet personnel, qui sert aussi de test de **développement entièrement autonome par une IA**. La version 1.0 doit être complète, équilibrée et finie.

## 1. Décisions

### Issues de l'interview

| Sujet | Décision |
|---|---|
| À corriger dans SimTower | L'attente passive et la tour optimale unique |
| Rythme | Temps réel avec pause et accélération, sollicitations régulières, ambiance détendue |
| Échec | Pas de game over. Mal gérer coûte des opportunités, toujours rattrapables |
| Rejouabilité | Vocations de tour + lieux aux contraintes différentes ; politiques exclusives à chaque étoile |
| Visiteurs | Groupes aux aspirations collectives, figures nommées, demandes ponctuelles |
| Réputation | Humeur → avis notés → fréquentation, par établissement et pour la tour |
| Ascenseurs | Casse-tête central, mais lisible et simple à régler |
| But | 5 étoiles, puis un grand projet propre à la vocation. Finir ouvre un nouveau lieu |
| Technique | Navigateur, TypeScript + PixiJS, plusieurs milliers de personnes simulées |
| Sprites et sons | Produits par du code |
| Style | Rétro ravivé, avec palette et décor propres à chaque lieu |
| Contenu 1.0 | 3 vocations × 3 lieux, 25 pièces, 6 publics, 10 figures |
| Intervention humaine | Deux points d'arrêt : tranche jouable, version finale |

### Hypothèses à confirmer

- Interface en français uniquement, textes regroupés dans un seul fichier.
- Ordinateur, souris et clavier, écran d'au moins 1280 × 720. Pas de tactile.
- Aucun serveur, compte ni collecte de données : site statique, sauvegardes locales.
- Vue 3 pour les panneaux d'interface.
- Les chiffres des sections 3 à 7 sont des valeurs de départ, non calibrées. Les bots (section 10) servent à les ajuster.

### Hors périmètre 1.0

Multijoueur, mobile, traduction, éditeur de lieux, mods, succès en ligne, quartier de plusieurs tours.

## 2. Boucle de jeu

1. **Observer** : files d'attente, avis, envies des publics.
2. **Décider** : construire, régler un ascenseur ou un prix, répondre à une demande.
3. **Voir l'effet** : l'humeur, les notes et la fréquentation bougent dans la journée.
4. **Franchir une étoile** : choisir une politique exclusive, qui oriente la vocation.

### Temps

- 1 tick = 1 minute de jeu. 1 jour = 1 440 ticks = 6 min réelles en ×1.
- Vitesses : pause, ×1, ×3, ×6. Toutes les actions restent possibles en pause.
- 1 cycle = 3 jours : deux jours ouvrés, un jour de week-end.
- Durée visée d'une partie : 120 à 240 jours, soit 4 à 8 h en ×3 hors pauses.

## 3. Construction

- Grille : 1 case = 16 × 32 px ; un étage fait 1 case de haut.
- Une case au-dessus du sol doit reposer sur une case construite. La dalle manquante est ajoutée automatiquement (500 € par case).
- Construction immédiate, si la trésorerie couvre le coût.
- Démolition toujours possible, remboursée à 50 %. Les occupants partent sans laisser d'avis.
- Annulation gratuite de la dernière construction tant que le jeu est resté en pause.
- Chaque établissement a trois prix : bas, normal, élevé.

### Catalogue

Budget de départ : 500 000 €. Le hall d'entrée du rez-de-chaussée est offert. Règle de calibrage : une pièce rentable à pleine occupation et prix normal se rembourse en 20 à 30 jours.

**Infrastructures**

| Pièce | Cases | Coût | Charges/jour | ★ | Rôle |
|---|---|---|---|---|---|
| Hall | 10 | 60 000 | 400 | 1 | Entrée au rez-de-chaussée ; correspondance aux étages multiples de 15 |
| Escalier | 2 | 5 000 | 20 | 1 | Relie 2 étages ; un trajet en emprunte 3 au plus |
| Ascenseur standard | 2 | 40 000 + 2 000/étage + 15 000/cabine | 200/cabine | 1 | 30 étages, 8 cabines de 20 places au plus |
| Ascenseur express | 4 | 120 000 + 5 000/étage + 40 000/cabine | 500/cabine | 3 | Dessert uniquement les halls et le rez-de-chaussée, 8 cabines de 40 places au plus |
| Local d'entretien | 4 | 30 000 | 800 | 1 | Nettoie 40 pièces par jour |
| Local technique | 4 | 40 000 | 900 | 2 | Couvre 10 cabines ; divise par 4 leur risque de panne |
| Poste de sécurité | 4 | 50 000 | 1 000 | 2 | Divise par 2 la durée des incidents |
| Jardin intérieur | 6 | 45 000 | 300 | 1 | Calme et agrément sur 5 étages alentour |
| Parking (sous-sol) | 4 | 20 000 | 100 | 2 | 8 places ; attire cadres et familles |

**Pièces de base**

| Pièce | Cases | Coût | Revenu à plein | Charges/jour | Occupation | Bruit |
|---|---|---|---|---|---|---|
| Bureau | 4 | 40 000 | 1 900/jour | 300 | 6 salariés | faible |
| Appartement | 4 | 36 000 | 1 650/jour | 200 | 3 résidents | faible |
| Chambre d'hôtel | 3 | 30 000 | 800/client | 350 | 2 clients | faible |
| Atelier d'artiste | 4 | 32 000 | 1 450/jour | 150 | 2 artistes | moyen |
| Café | 4 | 45 000 | 30/client | 500 | 80 clients/jour | moyen |
| Restaurant (2★) | 8 | 110 000 | 70/client | 1 200 | 80 clients/jour | fort |
| Boutique | 6 | 80 000 | 45/client | 850 | 90 clients/jour | moyen |

**Pièces de vocation**, débloquées par une politique (section 6)

| Pièce | Cases | Coût | Revenu à plein | Charges/jour | Occupation | Bruit |
|---|---|---|---|---|---|---|
| Coworking | 8 | 120 000 | 60/client | 1 200 | 100 clients/jour | faible |
| Centre de conférences | 16 | 300 000 | 120/client | 2 400 | 120 clients/jour | moyen |
| Siège d'entreprise | 12 | 260 000 | 12 500/jour | 2 000 | 40 salariés | faible |
| Spa | 8 | 130 000 | 110/client | 1 400 | 60 clients/jour | faible |
| Suite | 5 | 70 000 | 1 700/client | 600 | 2 clients | faible |
| Bar panoramique | 10 | 200 000 | 100/client | 2 000 | 100 clients/jour | fort |
| Galerie | 8 | 110 000 | 45/client | 1 000 | 120 clients/jour | faible |
| Médiathèque | 10 | 120 000 | 35/client | 1 150 | 170 clients/jour | faible |
| Salle de spectacle | 20 | 420 000 | 110/client | 5 200 | 200 clients/jour | fort |

### Trésorerie sans game over

- Seules les charges peuvent rendre la trésorerie négative. Le découvert s'arrête à −50 000 € ; au-delà, les charges sont annulées et le ménage n'est plus fait.
- Trésorerie négative : construction bloquée, **prêt de relance** proposé. Il ramène la caisse à +40 000 €, sans intérêt, remboursé par 20 % des revenus.
- Le prêt est renouvelable 3 cycles après le précédent, même non remboursé. La dette due est plafonnée à 90 000 €, le surplus est effacé. Le joueur n'est donc jamais bloqué durablement, et le délai empêche d'enchaîner les prêts pour financer sa croissance.

## 4. Circulation

- **Ascenseur standard** : 2 étages par tick. **Express** : 4 étages par tick. Un arrêt dure 1 tick. **Marche** : 4 cases par tick. **Escalier** : 3 ticks par étage.
- Un trajet comporte 2 correspondances au plus. Les itinéraires sont mis en cache et recalculés quand la circulation change.
- Les cabines suivent une règle collective : elles servent tous les appels dans leur sens, puis repartent.
- Trois réglages par gaine : étages desservis, nombre de cabines, priorité (montée, descente, équilibré) pour chacune des quatre plages matin, midi, soir, nuit.

**Lisibilité**

- Les personnes en attente changent de couleur **et** d'icône : normal, impatient après 5 min, excédé après 10 min.
- Une vue « circulation » colore chaque étage selon l'attente moyenne du dernier jour.
- Cliquer sur une gaine montre l'attente par plage horaire, l'étage le plus chargé et **une suggestion chiffrée** (« +1 cabine : attente du matin estimée de 9 à 6 min »).

## 5. Publics, humeur et avis

### Six publics

| Public | Occupe | Recherche | Rejette | Penche vers |
|---|---|---|---|---|
| Cadres (tous les salariés) | Bureaux, sièges | Trajets courts, café à moins de 10 étages, parking | Attente, bruit | Affaires |
| Étudiants | Appartements | Prix bas, coworking ou médiathèque, café | Prix élevés | Affaires, culture |
| Touristes | Chambres, suites | Chambre haute, restaurants, bar panoramique | Saleté | Tourisme |
| Familles | Appartements | Jardin, boutiques, parking | Bruit | Tourisme |
| Artistes | Ateliers | Galerie, café, jardin | Prix élevés | Culture |
| Retraités | Appartements | Calme, spectacles, jardin | Attente, longue marche | Culture |

- **Trajets courts** : aucun trajet du jour de plus de 15 min, attente comprise.
- **Chambre haute** : 10e étage ou plus.
- **Calme** : aucun malus de bruit.
- Une pièce recherchée compte si elle est atteignable en moins de 15 min ; un parking, s'il reste une place.

**Envies collectives** : à chaque cycle, deux publics expriment une envie vérifiable (« un jardin à moins de 5 étages des appartements »). Satisfaite dans les 2 cycles, elle donne à ce public +15 % de fréquentation et +5 d'humeur pendant 3 cycles. Ignorée, elle disparaît sans malus.

### Humeur

Chaque personne a une humeur de 0 à 100. Elle repart de 60 à chaque visite et, pour les résidents, salariés et artistes, chaque matin. L'attente compte à chaque trajet ; les autres facteurs, une fois par jour.

| Facteur | Effet |
|---|---|
| Attente d'ascenseur au-delà de 5 min | −2 par minute, −40 au plus par trajet |
| Marche au-delà de 40 cases, sur le plus long trajet du jour | −1 par tranche de 5 cases, −15 au plus |
| Pièce sale | −15 |
| Voisinage bruyant (moyen / fort, à moins de 5 cases ou 1 étage) | −5 / −12 pour les pièces au bruit faible |
| Prix bas / élevé | +8 / −8 |
| Élément recherché par son public présent et accessible | +8 chacun, +24 au plus |
| Équipe d'une pièce à clients au-dessus / au-dessous du moral habituel (54) | +1 / −1 par tranche de 2 points de moral, 8 au plus |
| Élément rejeté par son public | effet négatif ci-dessus × 1,5 |

Pour les étudiants, un prix bas compte à la fois comme prix et comme élément recherché.

### Avis et notes

- Clients : avis possible en partant. Résidents, salariés et artistes : une fois par cycle, sur la moyenne de leurs humeurs de fin de journée.
- Probabilité de laisser un avis : 20 %, ou 40 % si l'humeur est sous 40.
- Note de 1 à 5 : `1 + humeur / 25`, sans arrondi dans les calculs, affichée à une décimale. Le texte cite **la cause dominante** (« 12 minutes devant l'ascenseur… »). Un avis plutôt content ajoute un regret : ce qui a gêné, sinon ce qui manquait, sinon le service ou le prix.
- À prix normal, 4,4 au plus sans une équipe heureuse, 4,7 avec ; 5 si le prix est bas aussi.
- Note d'un établissement : départ à 3,5, puis `note += 0,08 × (avis − note)`. Les avis récents pèsent donc davantage.
- Les chambres et suites forment un seul établissement « Hôtel », les bureaux et sièges « Bureaux », les appartements et les duplex « Résidence », les ateliers « Ateliers ». Tout le reste est noté pièce par pièce.
- **Réputation de la tour** : moyenne des notes, pondérée par la fréquentation du dernier cycle. Sans fréquentation, elle vaut 3,5.

### Fréquentation

`demande = base × note × réputation × prix × lieu × bonus`

- **`base` est un vivier partagé** : le nombre de personnes d'un public qui veulent un type de pièce, **pour toute la tour**. Il grandit à chaque étoile et se divise à parts égales entre les pièces de ce type. Ouvrir un dixième café ne crée donc pas de clients.
- Il est élevé pour les pièces recherchées, faible pour les autres, nul pour celles qu'occupe un autre public.
- **Règle de calibrage** : à chaque étoile, les viviers réunis permettent 1,5 fois la population de l'étoile suivante, mais aucun type de pièce n'en permet seul plus de 40 %. C'est ce qui impose la diversité.
- **Clients** : la demande est un nombre de personnes par jour, réparti selon l'heure. Au-delà de la capacité, elle est perdue.
- **Pièces louées** (bureau, siège, appartement, atelier) : elle donne le nombre d'occupants visé. Chaque matin, des occupants arrivent ou partent pour s'en rapprocher, et le loyer suit l'occupation. Une mauvaise note vide donc aussi les bureaux.
- `bonus` regroupe les effets des politiques, envies, figures et sollicitations.

| Facteur | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Note de l'établissement | 0,4 | 0,65 | 1 | 1,3 | 1,6 |
| Réputation de la tour | 0,7 | 0,85 | 1 | 1,15 | 1,3 |

Interpolation linéaire entre deux notes. Prix : bas ×1,4 (revenu −30 %), élevé ×0,7 (revenu +35 %). La demande n'atteint jamais zéro : c'est le garde-fou contre la spirale des mauvaises notes.

## 6. Progression

### Étoiles

Population = résidents + salariés + artistes + clients d'hôtel + un quart des visiteurs du jour, en moyenne sur le dernier cycle. Les occupants installés comptent même absents ; un visiteur compte une fois par jour.

| Étoile | Population | Réputation | Autre condition |
|---|---|---|---|
| 2★ | 150 | 3,0 | |
| 3★ | 500 | 3,3 | Un poste de sécurité |
| 4★ | 1 200 | 3,6 | Au moins une cabine, toutes couvertes par un local technique |
| 5★ | 2 500 | 4,0 | 20 étages occupés au-dessus du sol |

Une étoile acquise n'est jamais perdue.

### Politiques et vocation

À 2★, 3★ et 4★, le joueur choisit **une** politique parmi trois. Le choix est définitif pour la partie.

| | Affaires | Tourisme | Culture |
|---|---|---|---|
| 2★ | Pôle d'innovation → coworking | Bien-être → spa | Portes ouvertes → galerie |
| 3★ | Carnet d'adresses → centre de conférences | Grand standing → suite | Savoir pour tous → médiathèque |
| 4★ | Quartier d'affaires → siège d'entreprise | Vue imprenable → bar panoramique | Scène vivante → salle de spectacle |

Chaque politique débloque sa pièce et augmente de 10 % la fréquentation des publics de sa colonne. La **vocation** est la colonne majoritaire ; en cas d'égalité, celle choisie à 4★. Les tours hybrides sont donc possibles.

### Grand projet final (5★)

| Vocation | Projet | Coût | Condition |
|---|---|---|---|
| Affaires | Siège mondial | 3 M€ | Humeur moyenne des cadres ≥ 75 |
| Tourisme | Palace panoramique | 3 M€ | Note de l'hôtel ≥ 4,0 |
| Culture | Opéra | 3 M€ | Humeur moyenne ≥ 75, chez les artistes et chez les retraités |

Dans tous les cas, chaque pièce débloquée par les politiques de la vocation doit être construite au moins une fois, et chaque public cité compter au moins 100 personnes (100 clients d'hôtel par cycle pour le tourisme).

Le projet occupe 10 cases de large sur 3 étages. Le chantier, visible, demande 9 jours et **n'avance que les jours où la condition est remplie**. À l'inauguration : écran de bilan, lieu suivant débloqué, puis jeu libre.

## 7. Lieux

| | Centre-ville | Bord de mer | Montagne |
|---|---|---|---|
| Largeur × étages | 64 × 80 | 140 × 30 | 100 × 45 |
| Sous-sols | 10 | 2 | 5 |
| Publics favorisés (+30 %) | Cadres, étudiants | Touristes, familles | Artistes, retraités |
| Contrainte | Terrain étroit : chaque gaine coûte de la place ; bruit de rue moyen du 1er au 5e étage | Tour basse et large : longues marches ; saisons de 5 cycles : touristes ×1,2 puis ×0,4 ; charges +20 % | Charges +15 % ; tempêtes |
| Atout | Forte densité | Vue mer dès le 10e étage : +8 d'humeur à l'hôtel | Air pur : +5 d'humeur aux résidents |
| Décor | Néons, pluie, circulation | Plage, mouettes, couchers de soleil | Neige, sapins, brume |
| Ouverture | Dès le départ | Après une tour finie | Après deux tours finies |

Tempête : environ une tous les 4 cycles, annoncée un jour avant. Pendant un jour, les visiteurs extérieurs sont divisés par 2, mais les occupants restent et consomment deux fois plus sur place.

## 8. Sollicitations

**Cadence** : 2 à 4 nouvelles par jour de jeu tant qu'une place est libre, 3 actives au plus, jamais deux incidents à la fois. Chaque modèle varie (public, pièce, étage, seuil) et ne revient pas avant 10 jours. Elles s'affichent en marge, sans fenêtre bloquante. Option : retour automatique en ×1 lors d'un incident.

- **Demandes ponctuelles** (20 modèles) : un public ou une figure demande une chose précise sous 2 jours. Récompense : argent, humeur ou fréquentation. Refuser ou ignorer ne coûte rien d'autre.
- **Incidents** (8) : panne de cabine, fuite d'eau, coupure de courant, plainte pour bruit, livraison en retard, inspection d'hygiène, affluence imprévue, objet perdu. Deux réponses possibles, l'une payante et rapide, l'autre gratuite et lente. Ignoré, l'incident suit la réponse lente.
- **Opportunités** (8) : tournage, congrès, équipe sportive, exposition itinérante… Un gain contre une contrainte temporaire. L'offre reste ouverte 1 jour.

Une envie, une demande ou une étape d'histoire n'est proposée que si les pièces qu'elle exige sont débloquées. Selon les politiques choisies, certaines figures ne vont donc pas au bout de leur histoire : c'est une raison de rejouer.

### Figures nommées

Chacune a une silhouette reconnaissable et une histoire en 3 étapes, chaque étape étant une demande. La mener à terme donne un bonus permanent. Une étape manquée est reproposée 3 cycles plus tard.

| Figure | Public | Histoire | Bonus |
|---|---|---|---|
| Odette, concierge | Retraités | Présente la tour et sert de tutoriel | Ménage +10 % |
| Malik, fondateur de start-up | Cadres | D'un bureau à une vraie entreprise | Loyers des bureaux +5 % |
| Inès, étudiante | Étudiants | Cherche où réviser, puis un premier emploi | Étudiants +10 % |
| Bruno, chef cuisinier | Artistes | Du café à la grande table | Restaurants : note de départ 4 |
| Les Tanaka | Touristes | Trois séjours, trois exigences | Touristes +10 % |
| Salomé, sculptrice | Artistes | De l'atelier à l'exposition | Galeries et ateliers +5 % |
| La famille Lopes | Familles | S'installe, s'agrandit, reste | Familles +10 % |
| Viktor, critique d'hôtel | Touristes | Trois visites, dont une anonyme | Ses avis positifs comptent triple |
| Colette, ex-cantatrice | Retraités | Rêve de rechanter en public | Retraités +10 % |
| Nour, technicienne d'ascenseurs | Cadres | Modernise les gaines | Pannes −25 % |

## 9. Présentation

### Image

- Pixel art en vue de coupe, zoom entier ×1, ×2, ×3, sans lissage.
- Palette commune de 32 couleurs + 16 par lieu. Le générateur de sprites **échoue** si une couleur sort de la palette.
- Personnages de 8 × 16 px, 4 images de marche, une silhouette par public.
- Chaque pièce a quatre états : vide, occupée, sale, nuit. Les pièces occupées ont au moins une animation.
- Cycle jour/nuit, fenêtres éclairées la nuit, météo propre au lieu.

### Interface

Moderne et sobre autour d'un jeu rétro : barre haute (argent, heure, étoiles, réputation), barre de construction, panneau de détail, flux d'avis et de sollicitations. Vues superposables : circulation, humeur, notes, rentabilité, bruit, propreté. Bilan consultable à la fin de chaque cycle, jamais imposé.

- Raccourcis : espace (pause), 1/2/3 (vitesse), Échap (annuler), Ctrl/Cmd+Z.
- Aucune information portée par la couleur seule. Texte d'au moins 14 px. Option pour réduire les animations.
- Tutoriel : trois demandes d'Odette dans les 10 premières minutes, désactivable.

### Son

Produit par code avec Web Audio : ambiance selon le lieu, l'heure et le remplissage ; bruitages de construction, d'ascenseur, d'avis et d'étoile ; une boucle musicale discrète par lieu. Volumes séparés pour musique et effets.

### Sauvegarde

IndexedDB, automatique à chaque jour de jeu, 3 emplacements, export et import en fichier. Chaque sauvegarde porte un numéro de version ; un fichier invalide est refusé avec un message clair, sans abîmer l'existant.

## 10. Technique

### Architecture

| Dossier | Contenu | Règle |
|---|---|---|
| `src/sim` | Simulation | TypeScript pur : ni DOM, ni PixiJS, ni horloge, ni `Math.random` |
| `src/worker` | Exécution de la simulation dans un Web Worker | Reçoit des commandes, envoie des instantanés |
| `src/render` | Affichage PixiJS | Ne modifie jamais la simulation ; interpole entre deux ticks |
| `src/ui` | Panneaux Vue 3 | Agit uniquement par commandes |
| `src/data` | Pièces, publics, lieux, politiques, textes | Toute valeur d'équilibrage est ici |
| `tools/sprites`, `tools/bots` | Générateur de sprites, bots | |

- TypeScript strict, Vite, Vitest, Playwright. Node.js sert à compiler et à tester, pas à faire tourner le jeu.
- **Déterminisme** : même graine et mêmes commandes donnent le même état, vérifié par empreinte. Argent en entiers. Pas de fonctions trigonométriques ni exponentielles dans `src/sim`.
- **Mode test** : la page expose l'envoi de commandes, la lecture de l'état et une vitesse sans limite, pour que Playwright puisse jouer. Absent de la version livrée.
- Personnes stockées en tableaux typés, sans allocation par tick. Instantanés envoyés par tampons transférables.

### Performance

Mesurée sur le Mac de développement, dans Chrome avec fenêtre et carte graphique : le Chrome sans écran dessine souvent en logiciel, ses images/s ne prouvent rien.

| Mesure, avec 10 000 personnes simulées | Seuil |
|---|---|
| Durée moyenne d'un tick sur une journée | ≤ 1 ms |
| Durée d'un tick, 95e centile | ≤ 4 ms |
| Affichage avec 2 000 personnes visibles | 60 images/s : travail par image ≤ 8 ms au 95e centile, moins de 1 % d'images au-delà de 25 ms |
| Mémoire après 86 400 ticks (1 h en ×6), passés en accéléré | stable à ±10 % |

Le banc d'essai fait tourner tous les systèmes existants et est rejoué à chaque jalon. 10 000 est une marge : une tour à 5★ devrait compter quelques milliers de personnes présentes. Si les seuils de tick échouent après trois optimisations documentées, `src/sim` passe en Rust/WebAssembly derrière la même interface de commandes. Cette décision se prend au plus tard à la fin de M2.

### Équilibrage par bots

Les bots jouent sans affichage, par les mêmes commandes que le joueur. Matrice : 3 vocations × 3 lieux × 5 graines. Une partie s'arrête au jour 300 ; non finie, elle compte comme la plus lente.

| Bot | Critère |
|---|---|
| Spécialiste (un par vocation) | Finit le grand projet entre les jours 120 et 240 dans les 45 parties |
| Spécialiste | Sur un même lieu, la vocation la plus lente met au plus 25 % de temps de plus que la plus rapide (médianes) |
| Spécialiste | La vocation la plus rapide n'est pas la même sur les trois lieux |
| Spécialiste | Aucun type de pièce ne dépasse 35 % des cases de pièces à revenu |
| Spécialiste | **Attente** : jamais plus de 3 jours de suite (6 min réelles en ×3) sans pouvoir payer une pièce à revenu débloquée, ni plus d'un jour sans sollicitation active |
| Monoculture (une seule pièce de base rentable, plus les infrastructures ; une série par pièce) | Ne dépasse jamais 3★ |
| Passif (ignore toutes les sollicitations) | Atteint 3★ avant le jour 240 ; finit plus tard que le spécialiste |
| Naufrageur (60 jours en prix élevés, sans entretien, une cabine par gaine, puis spécialiste) | Trésorerie positive et réputation ≥ 3 sous 30 jours |

## 11. Développement autonome

### Règles pour l'agent

1. Avancer jalon par jalon. Un jalon n'est fini que si **tous** ses critères passent (sauf réserve, règle 3), preuves à l'appui dans `PROGRESS.md` (commande, résultat, captures).
2. Trancher seul ce que la spec ne dit pas, au plus simple, et noter le choix dans `DECISIONS.md`.
3. Les valeurs de `src/data` sont libres. Les **seuils de la section 10 et les critères des jalons ne se modifient pas** ; si l'un d'eux échoue encore après trois approches documentées, noter la valeur mesurée, clore le jalon « avec réserve » et continuer. Le propriétaire tranche au prochain arrêt.
4. Après deux échecs de la même approche, en changer. Après trois approches, prendre la solution de repli la plus simple, la noter et continuer.
5. Vérifier l'image en la regardant : captures de scènes fixes (jour, nuit, foule, tour vide, chaque lieu) à chaque jalon.
6. Aucun élément repris de SimTower : ni nom, ni sprite, ni son, ni texte.
7. Ne rien publier en ligne.

### Jalons

| Jalon | Contenu | Critères de fin |
|---|---|---|
| **M0 Socle** | Projet, simulation minimale, ascenseurs, affichage de sprites provisoires | Seuils de performance atteints ; test de déterminisme sur 30 jours |
| **M1 Tranche jouable** | Centre-ville, de 1★ à 3★ : infrastructures 1★ et 2★, pièces de base sauf l'atelier, politiques 2★ et leurs pièces ; cadres, touristes et retraités ; Odette et Malik ; 5 demandes, 3 incidents, 2 opportunités ; humeur et avis ; sauvegardes ; style définitif, premiers sons | Playwright mène une partie de 1★ à 3★ dans le navigateur, dont une construction, un réglage d'ascenseur et un choix de politique à la souris ; un bot atteint 3★ ; captures conformes à la section 9 |
| **Arrêt 1** | Le propriétaire joue 30 min : un début de partie, puis une sauvegarde fournie juste avant 2★ | Validation du style, du rythme et du plaisir de jeu |
| **M2 Systèmes** | Retours de l'arrêt 1 d'abord. Puis toutes les étoiles, politiques, vocations et grands projets, le reste des sollicitations, les 25 pièces et les six publics (sprites provisoires admis) | Un spécialiste par vocation finit une partie en centre-ville |
| **M3 Contenu** | Trois lieux, dix figures, tous les textes, sprites et sons définitifs | Chaque élément des tableaux existe, avec son image et son texte ; les 9 combinaisons se terminent |
| **M4 Équilibrage** | Réglage de `src/data` | Tous les critères de bots passent |
| **M5 Finitions** | Tutoriel, accessibilité, performance, correction des défauts | Critères de bots toujours atteints ; aucun bug connu bloquant ou majeur ; seuils de performance tenus sur une tour 5★ réelle ; aucune erreur en console sur une partie complète |
| **Arrêt 2** | Le propriétaire joue une partie et tranche les réserves | Accord pour la 1.0 |

## 12. Risques

| Risque | Réponse |
|---|---|
| Le jeu passe tous les tests sans être amusant | Arrêt 1 placé tôt, avant de produire le contenu |
| Sprites générés trop pauvres | Style définitif dès M1 ; repli : packs libres de droits adaptés à la palette |
| Équilibrage trop long (240 parties par passe, au pire 29 h de calcul, soit 3 à 4 h sur 8 cœurs) | Bots en parallèle ; 1 graine par combinaison pendant le réglage, 5 pour valider |
| Un bot médiocre fait croire à un mauvais équilibrage | Le propriétaire joue aux deux arrêts ; comparer ses durées à celles des bots |
| Trop de sollicitations pour un jeu détendu | Plafonds de la section 8 ; ressenti vérifié à l'arrêt 1 |
