import { PARKING_PLACES } from './balance.ts'
import { DESERT_ADVICE, type GuideStep, type Novelty } from './guide.ts'
import { PLACES } from './places.ts'

interface GuideStepText {
  title: string
  /** What to do. {goal} is the floor or the quantity to reach. */
  todo: string
  /** The same with fingers, when the gesture differs. */
  touchTodo?: string
  /** Said instead while the player can only let the time run, and the same in one short line. */
  waiting?: string
  touchWaiting?: string
  waitingReminder?: string
  why: string
  /** One line kept in sight while the player builds, or while a panel hides the card. */
  reminder: string
  touchReminder?: string
  /** Said with the stamp. */
  done: string
  /** Said when the step was done before Odette asked for it. */
  already: string
}

export const GUIDE_TEXTS: Record<GuideStep, GuideStepText> = {
  lift: {
    title: 'Il faut monter !',
    todo: 'Pose un ascenseur à côté du hall, du rez-de-chaussée à l’étage 3 au moins.',
    why: 'Bonjour ! Je suis Odette, la concierge. Ici, personne ne monte à pied : sans ascenseur, une pièce reste vide.',
    reminder: 'Un ascenseur, jusqu’à l’étage 3 au moins.',
    done: 'Et voilà, ça monte tout seul.',
    already: 'Ton ascenseur monte déjà.',
  },
  tenants: {
    title: 'Des locataires',
    todo: 'Installe 3 bureaux ou appartements, près de l’ascenseur.',
    why: 'Ils paient un loyer chaque nuit. Un immeuble vide, quelle tristesse.',
    reminder: 'Des bureaux ou des appartements.',
    done: 'Te voilà propriétaire. Félicitations !',
    already: 'Tu as déjà tes premiers locataires.',
  },
  time: {
    title: 'Ouvre les portes',
    todo: 'Fais passer le temps, et regarde les gens arriver.',
    why: 'Tu bâtis en pause si tu veux, mais rien ne vit tant que l’horloge est arrêtée. Les cadres arrivent vers 8 h.',
    waiting: 'Les gens arrivent vers 8 h. Pour aller plus vite, clique sur ×6, sous l’horloge.',
    touchWaiting: 'Les gens arrivent vers 8 h. Pour aller plus vite, touche ×1, puis choisis ×6.',
    waitingReminder: 'Ils arrivent vers 8 h. Plus vite : ×6.',
    reminder: 'Fais passer le temps.',
    done: 'Les voilà ! Dis bonjour, ils apprécient.',
    already: 'Tes portes sont déjà ouvertes.',
  },
  cafe: {
    title: 'Un café en bas',
    todo: 'Construis un café au rez-de-chaussée.',
    why: 'Il attire du monde de toute la ville, et les cadres y déjeunent. En bas, son bruit ne dérange personne.',
    reminder: 'Un café, au rez-de-chaussée.',
    done: 'Ses serveurs arrivent. Ça sentira bientôt bon dans le hall.',
    already: 'Ton café sert déjà.',
  },
  janitor: {
    title: 'Un coup de balai',
    todo: 'Construis un local d’entretien.',
    why: 'Après deux jours, une pièce est sale et les avis s’en ressentent. Les agents viennent de la ville, prennent l’ascenseur et font une quinzaine de pièces chacun par jour.',
    reminder: 'Un local d’entretien.',
    done: 'Tes agents arrivent. Regarde-les passer.',
    already: 'Tu as déjà pensé au ménage.',
  },
  sheet: {
    title: 'Qui vit ici ?',
    todo: 'Clique sur une pièce occupée pour ouvrir sa fiche.',
    touchTodo: 'Touche une pièce occupée pour ouvrir sa fiche.',
    why: 'Tu y lis l’humeur des gens, et ce qui la fait monter ou baisser.',
    reminder: 'Ouvre la fiche d’une pièce.',
    done: 'Tu connais tes gens, c’est le début du métier.',
    already: 'Tu sais déjà lire une fiche.',
  },
  reviews: {
    title: 'Ce qu’on dit de toi',
    todo: 'Clique sur ta note, en haut, et lis le premier avis.',
    touchTodo: 'Touche ta note, en haut, et lis le premier avis.',
    waiting: 'Laisse passer le temps : tes premiers clients donneront leur avis.',
    waitingReminder: 'Un avis arrive : laisse passer le temps.',
    why: 'Les avis font ta réputation, et la réputation fait venir les gens. Chacun dit pourquoi il est content, ou non.',
    reminder: 'Lis un avis.',
    done: 'On apprend plus d’un avis que d’un miroir.',
    already: 'Tu as déjà lu tes avis.',
  },
  stretch: {
    title: 'Plus haut',
    todo: 'Saisis le haut de l’ascenseur et tire-le jusqu’à l’étage {goal}.',
    touchTodo: 'Touche l’ascenseur, puis tire sa poignée du haut jusqu’à l’étage {goal}.',
    why: 'Un ascenseur s’étire dans les deux sens : pas besoin d’en bâtir un autre à chaque étage.',
    reminder: 'Tire le haut de l’ascenseur à l’étage {goal}.',
    touchReminder: 'Touche l’ascenseur, puis tire sa poignée.',
    done: 'On prend de la hauteur.',
    already: 'Ton ascenseur monte déjà bien haut.',
  },
  car: {
    title: 'Trop d’attente',
    todo: 'Clique sur l’ascenseur et ajoute une cabine : il en faut 3.',
    touchTodo: 'Touche l’ascenseur et ajoute une cabine : il en faut 3.',
    why: 'Après 5 minutes d’attente, les gens râlent. Plus de cabines, moins de file, surtout le matin.',
    reminder: '3 cabines dans un ascenseur.',
    done: 'Les matins seront plus doux.',
    already: 'Tu as déjà assez de cabines.',
  },
  hotel: {
    title: 'Des voyageurs',
    todo: 'Construis 3 chambres d’hôtel, le plus haut possible.',
    why: 'Les touristes paient chaque nuit, même le week-end quand les bureaux sont vides. Ils aiment la hauteur et le calme.',
    reminder: '3 chambres d’hôtel, en hauteur.',
    done: 'Les valises arrivent dès ce soir.',
    already: 'Ton hôtel est déjà ouvert.',
  },
  noise: {
    title: 'Chut !',
    todo: 'Ouvre les vues, puis choisis « Bruit ».',
    why: 'Un café s’entend à cinq cases, et juste au-dessus ou au-dessous. La vue montre qui en souffre.',
    reminder: 'Regarde la vue « Bruit ».',
    done: 'Tu entends ? Justement, non.',
    already: 'Tu connais déjà la vue du bruit.',
  },
  price: {
    title: 'Le juste prix',
    todo: 'Ouvre la fiche de la pièce encadrée et change son prix.',
    why: 'Bas, il attire du monde et fait plaisir. Élevé, il rapporte plus, mais on vient moins et on râle.',
    reminder: 'Change le prix d’une pièce.',
    done: 'On verra demain ce qu’ils en disent.',
    already: 'Tu as déjà réglé un prix.',
  },
  requests: {
    title: 'On te réclame',
    todo: 'Ouvre les demandes et lis la première.',
    why: 'Les habitants te disent ce qui leur manque. Tu gagnes de l’argent et leur bonne humeur, mais ils n’attendent pas toujours.',
    reminder: 'Lis une demande.',
    done: 'Écouter, c’est la moitié du travail.',
    already: 'Tu as déjà lu les demandes.',
  },
  star: {
    title: 'Vise la 2e étoile',
    todo: 'Fais vivre 150 personnes chez toi, avec 3 de réputation.',
    why: 'La population est une moyenne sur 3 jours : laisse le temps passer. Chaque étoile ouvre des pièces nouvelles.',
    reminder: 'Il faut 150 personnes chez toi.',
    done: 'Une 2e étoile ! Je le savais.',
    already: 'Tu as déjà ta 2e étoile.',
  },
  policy: {
    title: 'Choisis ta voie',
    todo: 'Choisis ta première politique.',
    waiting: 'Ta première politique s’ouvre avec la 2e étoile.',
    waitingReminder: 'Elle s’ouvre avec la 2e étoile.',
    why: 'Affaires, tourisme ou culture : elle ouvre une pièce et attire un public. Prends ton temps, c’est définitif.',
    reminder: 'Choisis une politique.',
    done: 'Beau choix. Tu as trouvé ta voie.',
    already: 'Tu as déjà choisi ta politique.',
  },
}

/** What Odette adds before the second star. {room} is a room with its article. */
export const STAR_ADVICE = {
  build: 'Ce qui manque le plus : {room}.',
  full: 'Tout est plein : étire l’ascenseur.',
  /** The elevator is already as high as the ground carries, then as high as the place allows. */
  foundation: 'Tout est plein : il te faut une fondation.',
  wide: 'Tout est plein : ajoute un ascenseur.',
  /** Where there is rubble, or several buildings. */
  clear: 'Tout est plein : déblaie un autre coin.',
  elsewhere: 'Tout est plein : équipe un autre bâtiment.',
  save: 'Garde un peu d’argent : à minuit, tu touches les loyers et tu paies les salaires.',
  wait: 'Tout le monde a sa place : laisse le temps passer.',
}
/** A room built where the elevator does not go. {floor} is « au sous-sol 1 » or « à l’étage 4 ». */
export const STRANDED_TEXTS = {
  todo: 'Personne ne peut entrer dans cette pièce : étire l’ascenseur jusqu’{floor}.',
  touchTodo: 'Personne ne peut entrer dans cette pièce : touche l’ascenseur, puis tire sa poignée jusqu’{floor}.',
  reminder: 'Étire l’ascenseur jusqu’{floor}.',
}
/** The room that a step asks for has no place yet. */
export const CLEAR_FIRST = { todo: 'Il faut d’abord y déblayer un tas.', reminder: 'Déblaie d’abord un tas, près de l’ascenseur.' }
export const MARK_LABELS = { here: 'Ici, par exemple', clear: 'Déblaie ici, par exemple' }
/** The café has not come yet, and a bakery has. */
export const BAKERY_TEXTS = { todo: 'Une boulangerie, bonne idée ! Construis aussi un café au rez-de-chaussée.', reminder: 'Un café aussi, au rez-de-chaussée.' }
export const ADVISED_ROOM_NAMES: Partial<Record<string, string>> = {
  office: 'un bureau', apartment: 'un appartement', hotelRoom: 'une chambre d’hôtel', shop: 'une boutique', cafe: 'un café', bakery: 'une boulangerie', studio: 'un atelier',
}

const { foundations, cars } = PLACES.desert
/** `line` is what a folded card says. {fewerVisitors} depends on the game, {gift} on the place. */
export const NOVELTY_TEXTS: Record<Novelty, { title: string; line: string; body: string }> = {
  heat: { title: 'Quelle chaleur !', line: 'Pas de climatisation le premier jour.', body: `Le jour, on étouffe dans toute la tour. L’après-midi, des clients renoncent à venir. Une climatisation aide, mais achetée trop tôt, elle te ruine. Une petite tour vit bien sans : attends d’avoir environ ${DESERT_ADVICE.roomsBeforeCooling} pièces.` },
  basement: { title: 'Un sous-sol à partager', line: 'Pas de fondations avant d’en avoir besoin.', body: `Fondations, climatisations et parkings vont tous en dessous, et il n’y a pas la place pour tout. Rien ne presse : le sable porte déjà ${foundations!.freeFloors} étages. Achète ta première fondation quand la tour s’en approche, pas avant.` },
  rubble: { title: 'Des étages à déblayer', line: 'Déblaie d’abord, construis ensuite.', body: 'Choisis un tas et déblaie-le : la place est libre aussitôt. Plus c’est haut, plus c’est cher. Un tas gêne les pièces à côté, à gauche et à droite : évite d’en laisser un entre deux pièces.' },
  finds: { title: 'Que cachent ces tas ?', line: 'Une trouvaille se garde ou se cède.', body: `Fresque, cheminée ou voûte : il en dort une sous certains tas. Garde-la là où tu veux des commerces : proches d’elle, sur le même étage, ils gagnent bien plus. Ailleurs, cède-la à la ville, pour {gift}. Au début surtout, cet argent compte. Mais creuser au hasard coûte plus que cela ne rapporte.` },
  crampedPlace: { title: 'La place est comptée', line: 'Les visiteurs comptent aussi.', body: 'Ici, on ne pousse pas les murs, et les logements prennent toute la place. Or les visiteurs comptent aussi : à place égale, un café ou une boutique amène bien plus de monde.' },
  farewell: { title: 'Tu n’as plus besoin de moi', line: 'Je reviens s’il se passe du nouveau.', body: 'Tu sais tout ce que je sais. Je retourne à ma loge, et je reviens s’il se passe du nouveau.' },
  policy: { title: 'Ta première politique', line: 'Une pièce nouvelle t’attend.', body: 'Une pièce nouvelle t’attend dans « Construire ». Deux politiques de la même vocation décident de ton grand projet.' },
  overdraft: { title: 'La caisse est vide', line: 'Plus de travaux avant les loyers.', body: 'Tant que tu es à découvert, plus de travaux. Attends les loyers de minuit, ou accepte le prêt de relance.' },
  breakdown: { title: 'Une cabine en panne', line: 'Il faut un technicien ou un prestataire.', body: 'Elle ne repart qu’une fois réparée. Les techniciens d’un local technique s’en chargent, et entretiennent le reste avant la panne. Un prestataire coûte cher, et de plus en plus.' },
  reception: { title: 'Ça bouchonne à l’accueil', line: 'Ajoute un réceptionniste au hall.', body: 'Tes visiteurs passent d’abord à l’accueil. Un réceptionniste en reçoit 700 par jour : ouvre la fiche du hall et ajoutes-en un. Au-delà de 30 minutes de file, ils repartent.' },
  morale: { title: 'Ça grogne en coulisses', line: 'Un métier a le moral bas.', body: 'Ouvre « Demandes », puis « Personnel » : tu y vois ce qui pèse sur chaque métier. L’argent ne règle pas tout : une salle de repos ou une personne de plus aide aussi.' },
  strikeNotice: { title: 'Un préavis de grève', line: 'Remonte leur moral prévu à 50.', body: 'Tu as un jour et demi. Ouvre « Demandes », puis « Personnel », et remonte leur moral prévu à 50 : ils renoncent aussitôt. Le préavis dit ce qui pèse, et ce qui aiderait.' },
  secondHall: { title: 'Pense au deuxième hall', line: 'Garde 10 cases libres en bas.', body: 'Un hall complet suffit pour 2 800 visiteurs par jour, et il en viendra davantage. Garde 10 cases libres au rez-de-chaussée, ou démolis-y une pièce, pour un deuxième hall.' },
  queue: { title: 'On fait la queue', line: 'Ajoute une cabine ou un ascenseur.', body: 'Le bon remède : une cabine de plus, ou un deuxième ascenseur. Le matin, tu peux aussi donner la priorité à la montée.' },
  dirt: { title: 'Une pièce sale', line: 'Il manque un agent, ou un local plus proche.', body: 'Un agent fait une quinzaine de pièces par jour, moins s’il va loin. Ajoute un agent au local, construis-en un autre près d’ici, ou un ascenseur de service.' },
  storm: { title: 'Une tempête arrive', line: 'Demain, {fewerVisitors}.', body: 'Demain, {fewerVisitors}. Mais ceux qui vivent ici restent au chaud et dépensent double.' },
  season: { title: 'Les saisons', line: 'Haute et basse se suivent, tous les 15 jours.', body: 'La haute et la basse saison se suivent tous les 15 jours. Garde un peu d’argent pour les jours creux.' },
  project: { title: 'Ton grand projet', line: 'Le voilà débloqué, dans « Construire ».', body: 'Le voilà débloqué, dans « Construire ». Garde-lui 3 étages et de bonnes conditions pendant 9 jours, et tu entres dans l’histoire.' },
  keepPlace: { title: 'Garde une grande place', line: '10 cases de large, sur 3 étages.', body: 'Ton grand projet prendra 10 cases de large sur 3 étages, au-dessus du rez-de-chaussée. Ici, on ne monte pas plus haut : choisis l’endroit maintenant, et n’y mets rien d’autre.' },
  parking: { title: 'Tes cadres tournent en rond', line: 'Il manque des parkings.', body: `Ici, on vient en voiture. Un cadre qui ne trouve pas de place perd ${cars!.mood} points d’humeur, et le fait savoir. Un parking en gare ${PARKING_PLACES}. Construis-en en sous-sol, mais garde de la place pour le froid.` },
  lastStar: { title: 'Presque la 5e étoile', line: 'Il ne manque qu’un peu de réputation.', body: 'Il ne manque qu’un peu de réputation, et ta caisse déborde. Ouvre « Demandes », puis « Personnel », et passe « Service » et « Commerces et loisirs » en paie haute : bien payé, on est plus aimable. Tu peux aussi changer, dans la vue « Fraîcheur », ceux que tu rafraîchis d’abord.' },
}

export const GUIDE_WORDS = {
  why: 'Pourquoi ?',
  skip: 'Passer',
  stop: 'Arrêter le guide',
  stopShort: 'Arrêter',
  show: 'Montre-moi',
  close: 'Compris',
  stopped: 'Entendu. Tu me retrouves dans le menu.',
  resume: 'Reprendre le guide d’Odette',
  about: 'Odette t’explique tout, pas à pas.',
}
export const OUTCOME_WORDS = {
  done: 'Réussi', expired: 'Expirée', answered: 'Le gain arrive quand le temps repart.', recent: 'Dernières demandes', expiredGain: 'Trop tard pour cette fois.',
}
