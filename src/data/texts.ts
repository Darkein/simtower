import type { CommandError, Priority } from '../sim/commands.ts'
import type { Condition } from '../sim/progress.ts'
import type { RepairState } from '../sim/repairs.ts'
import type { Breakdown, LedgerLine, MoodCause } from '../sim/world.ts'
import type { Advice } from '../sim/advisor.ts'
import type { Overlay } from '../worker/protocol.ts'
import type { Price, StaffRoomType } from './balance.ts'
import type { Public, RoomType, ShaftKind } from './catalog.ts'
import type { FigureName } from './figures.ts'
import type { PlaceId } from './places.ts'
import type { PolicyId, Vocation } from './policies.ts'

/** Every text of the game. */
export const GAME_NAME = 'Gratte-ciel'
export const TAGLINE = 'Bâtis une tour. Fais-la vivre. Soigne sa réputation.'

export const ROOM_TEXTS: Record<RoomType, { name: string; plural: string; about: string }> = {
  hall: { name: 'Hall', plural: 'Halls', about: 'Entrée de la tour, puis correspondance entre ascenseurs tous les 15 étages.' },
  janitor: { name: 'Local d’entretien', plural: 'Locaux d’entretien', about: 'Ses agents nettoient 40 à 60 pièces par jour, selon les trajets.' },
  technical: { name: 'Local technique', plural: 'Locaux techniques', about: 'Ses techniciens réparent gratuitement fuites, coupures et pannes. Un local pour 10 cabines : 4 fois moins de pannes d’ascenseur.' },
  security: { name: 'Poste de sécurité', plural: 'Postes de sécurité', about: 'Divise par 2 la durée des incidents. Exigé pour la 3e étoile.' },
  garden: { name: 'Jardin intérieur', plural: 'Jardins intérieurs', about: 'Apaise jusqu’à 5 étages au-dessus et au-dessous. Plaît aux retraités, aux familles et aux artistes.' },
  parking: { name: 'Parking', plural: 'Parkings', about: '8 places pour les cadres et les familles. En sous-sol seulement.' },
  office: { name: 'Bureau', plural: 'Bureaux', about: '6 cadres. Ils détestent l’attente et le bruit.' },
  apartment: { name: 'Appartement', plural: 'Appartements', about: '3 habitants : retraités, étudiants ou famille, selon la demande.' },
  headquarters: { name: 'Siège d’entreprise', plural: 'Sièges d’entreprise', about: '40 cadres au même étage. Prévois les ascenseurs.' },
  studio: { name: 'Atelier d’artiste', plural: 'Ateliers d’artistes', about: '2 artistes. Ils font un peu de bruit et fuient les loyers élevés.' },
  hotelRoom: { name: 'Chambre d’hôtel', plural: 'Chambres d’hôtel', about: '2 touristes par nuit. Ils aiment les étages 10 et plus.' },
  suite: { name: 'Suite', plural: 'Suites', about: '2 touristes fortunés par nuit. Compte dans la note de l’hôtel.' },
  cafe: { name: 'Café', plural: 'Cafés', about: 'Repas rapides. Plaît aux cadres, étudiants et artistes à 10 étages au plus.' },
  restaurant: { name: 'Restaurant', plural: 'Restaurants', about: 'Très bruyant, mais les touristes en raffolent.' },
  shop: { name: 'Boutique', plural: 'Boutiques', about: 'Attire surtout touristes et familles.' },
  coworking: { name: 'Coworking', plural: 'Coworkings', about: 'De longues visites de cadres et d’étudiants.' },
  spa: { name: 'Spa', plural: 'Spas', about: 'Peu de clients, mais très rentables.' },
  gallery: { name: 'Galerie', plural: 'Galeries', about: 'Beaucoup de visiteurs, tarif modeste. Plaît aux artistes.' },
  conference: { name: 'Centre de conférences', plural: 'Centres de conférences', about: '120 cadres par jour, presque tous à la même heure.' },
  library: { name: 'Médiathèque', plural: 'Médiathèques', about: 'Du calme et des livres. Les étudiants y passent leurs journées.' },
  skyBar: { name: 'Bar panoramique', plural: 'Bars panoramiques', about: 'Ouvert le soir. Très bruyant, très prisé des touristes.' },
  theater: { name: 'Salle de spectacle', plural: 'Salles de spectacle', about: '200 spectateurs par jour, qui repartent tous ensemble.' },
  worldSeat: { name: 'Siège mondial', plural: 'Sièges mondiaux', about: 'Le grand projet d’une tour d’affaires. Occupe 3 étages.' },
  palace: { name: 'Palace panoramique', plural: 'Palaces panoramiques', about: 'Le grand projet d’une tour de tourisme. Occupe 3 étages.' },
  opera: { name: 'Opéra', plural: 'Opéras', about: 'Le grand projet d’une tour de culture. Occupe 3 étages.' },
}

export const SHAFT_NAMES: Record<ShaftKind, string> = { standard: 'Ascenseur', express: 'Ascenseur express', service: 'Ascenseur de service' }
const SHAFT_LIMIT_RULE = 'Un ascenseur dessert 31 étages au plus.'
const SERVICE_LIMIT_RULE = 'Un ascenseur de service dessert 46 étages au plus.'
export const shaftLimitRule = (kind: ShaftKind) => (kind === 'service' ? SERVICE_LIMIT_RULE : SHAFT_LIMIT_RULE)
export const SHAFT_SHORTEST_RULE = 'Un ascenseur relie au moins 2 étages.'
export const STAFF_ONLY = 'Réservé aux agents et aux techniciens.'
const SERVICE_ABOUT = `${STAFF_ONLY} Deux fois plus rapide qu’un ascenseur, il dessert 46 étages au plus.`
/** The gesture is not the same with a mouse and with a finger. */
export const SHAFT_ABOUT: Record<ShaftKind, Record<'mouse' | 'touch', string>> = {
  standard: {
    mouse: `Glisse de bas en haut pour choisir les étages desservis. ${SHAFT_LIMIT_RULE}`,
    touch: `Tire les poignées rondes pour choisir les étages desservis. ${SHAFT_LIMIT_RULE}`,
  },
  express: {
    mouse: 'Rapide et sans limite d’étages, mais ne s’arrête qu’aux halls : 0, 15, 30… Glisse d’un hall à l’autre.',
    touch: 'Rapide et sans limite d’étages, mais ne s’arrête qu’aux halls : 0, 15, 30… Tire les poignées rondes d’un hall à l’autre.',
  },
  service: { mouse: SERVICE_ABOUT, touch: SERVICE_ABOUT },
}
export const STAIRS_TEXTS = { name: 'Escalier', about: 'Relie deux étages. On en prend 3 au plus par trajet.' }
export const OUT_OF_REACH = 'Aucun ascenseur ne dessert cet étage.'
export const UNREACHABLE_TEXTS = {
  nothing: 'Personne ne peut venir ici : il manque un ascenseur ou un escalier.',
  staffOnly: 'L’ascenseur de service est réservé au personnel : il manque un ascenseur ou un escalier.',
}
/** A service elevator never replaces the others: said for a room, then for the elevator itself. */
export const STAFF_ONLY_REACH = { room: 'Ascenseur de service seul : personne ne viendra.', shaft: 'Réservé au personnel : il faut aussi un ascenseur.' }
export const cutOffText = (rooms: number) => (rooms < 2 ? '1 pièce ne serait plus desservie.' : `${plural(rooms, 'pièce')} ne seraient plus desservies.`)
export const DEMOLISH_TEXTS = { name: 'Démolir', about: 'Rembourse la moitié du prix de base.' }

export const PUBLIC_NAMES: Record<Public, string> = { 
  executive: 'Cadres', tourist: 'Touristes', retiree: 'Retraités', student: 'Étudiants', family: 'Familles', artist: 'Artistes',
}
export const PRICE_NAMES: Record<Price, string> = { low: 'Bas', normal: 'Normal', high: 'Élevé' }
export const PRICE_ABOUT: Record<Price, string> = {
  low: 'Fréquentation +40 %, revenu −30 %, humeur +8',
  normal: 'Tarif de référence',
  high: 'Fréquentation −30 %, revenu +35 %, humeur −8',
}
/** Small breakdowns: the room stays open. */
export const BREAKDOWN_NAMES: Record<Breakdown['kind'], string> = {
  tap: 'Robinet qui goutte', bulb: 'Ampoule grillée', socket: 'Prise en panne', heating: 'Chauffage en panne',
}
export const STAFF_NEWS = 'Du nouveau : des agents font le ménage. L’ascenseur de service les aide.'
/** What is being done about a breakdown or an incident. */
export const REPAIR_NAMES: Record<RepairState, string> = {
  nobody: 'Personne ne s’en occupe', planned: 'Un technicien passera', coming: 'Un technicien arrive', repairing: 'Réparation en cours',
}
export const TECHNICIAN_WORDS = {
  free: 'c’est gratuit.',
  wanted: 'Un local technique réparerait gratuitement.',
  locked: 'Dès la 2e étoile, un local technique s’en chargera.',
}
/** What the people of a staff room are called, and what they do. */
export const CREW_TEXTS: Record<StaffRoomType, { worker: string; job: [string, string] }> = {
  janitor: { worker: 'agent', job: ['pièce faite', 'pièces faites'] },
  technical: { worker: 'technicien', job: ['réparation', 'réparations'] },
}
export const longTravelText = (type: StaffRoomType, percent: number) =>
  `Les ${CREW_TEXTS[type].worker}s passent ${percent} % de leur temps en trajet. Un local plus proche ou un ascenseur de service les aiderait.`
export const PROBLEM_NAMES = { breakdown: 'Panne', wait: 'Attente', noise: 'Bruit', dirt: 'Saleté' }
export const SLOT_NAMES = ['Matin', 'Midi', 'Soir', 'Nuit']
export const SLOT_HOURS = ['5 h à 11 h', '11 h à 15 h', '15 h à 21 h', '21 h à 5 h']
export const PRIORITY_NAMES: Record<Priority, string> = { up: 'Montée', down: 'Descente', balanced: 'Équilibré' }
export const OVERLAY_TEXTS: Record<Overlay, { name: string; levels: [string, string, string] }> = {
  none: { name: 'Normale', levels: ['', '', ''] },
  traffic: { name: 'Circulation', levels: ['Attente courte', 'Plus de 5 min', 'Plus de 10 min'] },
  mood: { name: 'Humeur', levels: ['Contents', 'Mitigés', 'Mécontents'] },
  noise: { name: 'Bruit', levels: ['Calme', 'Bruit moyen', 'Bruit fort'] },
  dirt: { name: 'Propreté', levels: ['Propre', 'À nettoyer bientôt', 'Sale'] },
}

export const VOCATION_NAMES: Record<Vocation, string> = { business: 'Affaires', tourism: 'Tourisme', culture: 'Culture' }
export const VOCATION_RULE = 'Deux politiques de la même vocation fixent le grand projet de la tour. Si les trois sont différentes, la dernière choisie décide.'
export const POLICY_TEXTS: Record<PolicyId, { name: string; about: string }> = {
  innovation: { name: 'Pôle d’innovation', about: 'Des idées, du café et beaucoup de tableaux blancs.' },
  wellness: { name: 'Bien-être', about: 'On vient ici pour se reposer du monde.' },
  openTower: { name: 'Tour ouverte', about: 'Tout le monde entre, et chacun repart avec une image.' },
  connectedTower: { name: 'Tour connectée', about: 'Les grands rendez-vous du secteur se tiennent chez toi.' },
  grandStanding: { name: 'Grand standing', about: 'L’hôtel vise une clientèle qui ne regarde pas l’addition.' },
  sharedKnowledge: { name: 'Savoir pour tous', about: 'Des livres, des tables et du silence.' },
  businessDistrict: { name: 'Quartier d’affaires', about: 'Des entreprises entières emménagent.' },
  skyView: { name: 'Vue imprenable', about: 'Le soir, on vient de loin pour regarder par la fenêtre.' },
  livingStage: { name: 'Scène vivante', about: 'Chaque soir, le rideau se lève.' },
}
export const PROJECT_ENDINGS: Record<Vocation, string> = {
  business: 'Les drapeaux de trente pays flottent dans le hall. Le siège mondial est inauguré, et tes ascenseurs arrivent à l’heure.',
  tourism: 'Le palace ouvre ses portes. Les réservations sont complètes pour les deux prochaines années, et la vue y est pour quelque chose.',
  culture: 'Le rideau se lève sur la première. Toute la tour est dans la salle, et ceux qui n’ont pas de place écoutent dans les couloirs.',
}

export const PLACE_TEXTS: Record<PlaceId, { name: string; about: string; perks: string[] }> = {
  city: {
    name: 'Centre-ville', about: 'Néons, pluie et circulation. Un terrain étroit où tout se joue en hauteur.',
    perks: ['80 étages, 10 sous-sols', 'Cadres et étudiants : +30 %', 'Pièces d’affaires : revenus +25 %', 'Bruit de la rue du 1er au 5e étage'],
  },
  sea: {
    name: 'Bord de mer', about: 'Une plage, des mouettes et une tour basse, mais très large.',
    perks: ['30 étages, 2 sous-sols', 'Touristes et familles : +30 %', 'Pièces de tourisme : revenus +25 %', 'Vue mer dès le 10e étage : humeur +8 à l’hôtel', 'Haute saison, puis basse saison, tous les 15 jours'],
  },
  mountain: {
    name: 'Montagne', about: 'De la neige, des sapins et un air qui fait du bien.',
    perks: ['45 étages, 5 sous-sols', 'Artistes et retraités : +30 %', 'Pièces de culture : revenus +25 %', 'Air pur : humeur +5 pour les habitants', 'Charges +15 %, et des tempêtes'],
  },
}
export const PLACE_LOCKS: Record<PlaceId, string> = {
  city: '', sea: 'S’ouvre après une tour terminée', mountain: 'S’ouvre après deux tours terminées',
}
export const SEASON_TEXTS = {
  high: { name: 'Haute saison', short: 'Haute saison : touristes 40 % plus nombreux.', about: 'Les touristes viennent 40 % plus nombreux.' },
  low: { name: 'Basse saison', short: 'Basse saison : touristes 40 % moins nombreux.', about: 'Les touristes sont 40 % moins nombreux.' },
}
export const STORM_TEXTS = {
  coming: { name: 'Tempête demain', short: 'Tempête demain : moitié moins de visiteurs.', about: 'Moitié moins de visiteurs demain. Les occupants resteront et dépenseront deux fois plus sur place.' },
  now: { name: 'Tempête', short: 'Tempête : moitié moins de visiteurs.', about: 'Moitié moins de visiteurs. Les occupants restent et dépensent deux fois plus sur place.' },
}

export const LEDGER_NAMES: Record<LedgerLine, string> = {
  rents: 'Loyers', hotel: 'Hôtel', clients: 'Clients', rewards: 'Récompenses', loan: 'Prêt', upkeep: 'Charges et réparations',
  construction: 'Travaux', repayment: 'Remboursement du prêt',
}
export const ESTABLISHMENT_NAMES: Record<string, string> = { offices: 'Bureaux', residence: 'Résidence', hotel: 'Hôtel', studios: 'Ateliers' }

export const ERROR_TEXTS: Record<CommandError, string> = {
  'out-of-bounds': 'Hors du terrain.',
  occupied: 'La place est déjà prise.',
  'invalid-floor': 'Impossible à cet étage.',
  'invalid-shaft': 'Un ascenseur relie 2 étages au moins et 31 au plus, ou 46 pour un ascenseur de service.',
  'invalid-target': 'Impossible ici.',
  'too-many-shafts': 'Trop d’ascenseurs.',
  'too-many-rooms': 'Trop de pièces.',
  locked: 'Pas encore débloqué.',
  'not-enough-money': 'Pas assez d’argent.',
  'nothing-to-undo': 'Rien à défaire. On défait la dernière construction en pause, ou un ascenseur que tu viens d’étirer.',
  unavailable: 'Ce n’est pas possible maintenant.',
}
export const HALL_FLOOR_RULE = 'Un hall se place aux étages 0, 15, 30, 45…'
export const BASEMENT_RULE = 'En sous-sol seulement.'
export const ABOVE_RULE = 'Au-dessus du rez-de-chaussée seulement.'

export const CAUSE_NAMES: Record<MoodCause, string> = {
  wait: 'Attente à l’ascenseur', walk: 'Trop de marche', dirt: 'Saleté', noise: 'Bruit', highPrice: 'Prix élevé', lowPrice: 'Petit prix',
  shortTrips: 'Trajets courts', cafe: 'Café proche', parking: 'Place de parking', highRoom: 'Chambre en hauteur',
  restaurant: 'Restaurant dans la tour', calm: 'Calme', garden: 'Jardin accessible', shop: 'Boutique accessible',
  workspace: 'Un lieu pour travailler', gallery: 'Galerie dans la tour', skyBar: 'Bar panoramique', show: 'Spectacles dans la tour',
  seaView: 'Vue sur la mer', cleanAir: 'Air pur', event: 'Promesse tenue', trouble: 'Panne ou incident', full: 'Complet', neutral: 'Rien à signaler',
}

/** {minutes} is replaced by the longest wait of the day. */
export const REVIEW_TEXTS: Record<MoodCause, [string, string, ...string[]]> = {
  wait: ['{minutes} minutes devant l’ascenseur. J’ai eu le temps de lire un roman.', '{minutes} minutes d’attente, on aurait pu monter à pied.', 'L’ascenseur ? {minutes} minutes. Plus jamais.'],
  walk: ['Trop de couloirs, j’ai fait mon sport du mois.', 'Il faut traverser tout le bâtiment à chaque fois.'],
  dirt: ['La poussière avait l’air plus installée que moi.', 'Personne ne passe donc le balai ici ?', 'C’était sale, et on ne pouvait pas le rater.'],
  noise: ["Le bruit des voisins fait partie du décor, hélas.", 'Impossible de s’entendre penser.', 'Prévoyez des bouchons pour les oreilles.'],
  highPrice: ['Correct, mais on paie surtout la façade.', 'À ce tarif, j’attendais des dorures.'],
  lowPrice: ['Une vraie bonne affaire !', 'À ce prix-là, je reviens les yeux fermés.'],
  shortTrips: ['Tout est à deux minutes, un bonheur.', 'Jamais loin, jamais longtemps. J’adore.'],
  cafe: ['Le café juste à côté change la vie.', 'Un expresso à deux étages, que demander de plus ?'],
  parking: ['Ma place de parking au sous-sol : le luxe.', 'Garé en deux minutes, là-haut en cinq.'],
  highRoom: ['Quelle vue ! On voit toute la ville.', 'Réveil au-dessus des toits, magique.'],
  restaurant: ['Dîner sans sortir de l’immeuble, parfait.', 'Le restaurant à lui seul vaut le détour.'],
  calm: ['Un calme incroyable pour une tour aussi vivante.', 'On n’entend que les oiseaux. Enfin, presque.'],
  garden: ['Le jardin est mon coin préféré.', "Un jardin dans une tour, il fallait y penser."],
  shop: ['Tout ce qu’il faut en bas de chez soi.', "Je descends pour du pain, je remonte avec trois sacs."],
  workspace: ['Une table, une prise, du silence : mes partiels sont sauvés.', 'Enfin un endroit où travailler sans mon colocataire.'],
  gallery: ['Une galerie dans l’immeuble, et je crée deux fois plus.', 'Je croise des tableaux en allant chercher mon courrier.'],
  skyBar: ['Un verre là-haut au coucher du soleil, et tout va mieux.', 'Le bar vaut le voyage à lui seul.'],
  show: ["Au spectacle en pantoufles, ou presque.", 'Trois rappels hier soir. Et mon lit à dix étages.'],
  seaView: ['La mer au réveil. Je ne veux plus partir.', 'J’ai compté les voiliers depuis mon lit.'],
  cleanAir: ['Cet air ! J’ai dix ans de moins.', 'On respire, enfin.'],
  trouble: ['Encore un contretemps, et personne pour l’expliquer.', 'Journée agitée. On fera mieux demain, paraît-il.'],
  full: ['Complet. Je suis reparti comme je suis venu.', 'Pas une place de libre. Un deuxième, ce serait trop demander ?'],
  event: ['La direction écoute ses habitants, ça se sent.', 'Ils avaient promis, ils ont tenu parole.'],
  neutral: ['Rien à redire, rien à applaudir.', 'Une tour comme une autre.'],
}

const FIRST_NAMES: Record<Public, string[]> = {
  executive: ['Claire', 'Hugo', 'Samira', 'Thomas', 'Julie', 'Karim', 'Élodie', 'Marc', 'Nadia', 'Vincent'],
  tourist: ['Emma', 'Lars', 'Yuki', 'Carlos', 'Greta', 'Paolo', 'Mei', 'Liam', 'Sofia', 'Anders'],
  retiree: ['Jacqueline', 'Roger', 'Monique', 'André', 'Yvette', 'Gérard', 'Simone', 'Bernard', 'Lucette', 'Marcel'],
  student: ['Léa', 'Noah', 'Amina', 'Théo', 'Chloé', 'Rayan', 'Zoé', 'Lucas', 'Fatou', 'Enzo'],
  family: ['Sophie', 'Mehdi', 'Caroline', 'Olivier', 'Aïcha', 'Benoît', 'Laura', 'Stéphane', 'Priya', 'Damien'],
  artist: ['Ada', 'Félix', 'Romane', 'Gaspard', 'Lila', 'Oscar', 'Suzanne', 'Milo', 'Irène', 'Basile'],
}
/** In the order of FIGURES. */
export const FIGURE_TEXTS: Record<FigureName, { name: string; bonus: string }> = {
  odette: { name: 'Odette, concierge', bonus: 'Bonus permanent : ménage +10 %' },
  malik: { name: 'Malik, fondateur de start-up', bonus: 'Bonus permanent : loyers des bureaux +5 %' },
  ines: { name: 'Inès, étudiante', bonus: 'Bonus permanent : étudiants +10 %' },
  bruno: { name: 'Bruno, chef cuisinier', bonus: 'Bonus permanent : les nouveaux restaurants partent avec une note de 4' },
  tanaka: { name: 'Les Tanaka, voyageurs', bonus: 'Bonus permanent : touristes +10 %' },
  salome: { name: 'Salomé, sculptrice', bonus: 'Bonus permanent : galeries et ateliers +5 %' },
  lopes: { name: 'La famille Lopes', bonus: 'Bonus permanent : familles +10 %' },
  viktor: { name: 'Viktor, critique d’hôtel', bonus: 'Bonus permanent : ses bons avis comptent triple' },
  colette: { name: 'Colette, ex-cantatrice', bonus: 'Bonus permanent : retraités +10 %' },
  nour: { name: 'Nour, ascensoriste', bonus: 'Bonus permanent : pannes −25 %' },
}
const FIGURE_NAMES = Object.values(FIGURE_TEXTS).map(({ name }) => name.split(',')[0])
export const reviewerName = (audience: Public, figure: number, variant: number) =>
  figure > 0 ? FIGURE_NAMES[figure - 1] : `${FIRST_NAMES[audience][variant % 10]} ${'ABCDEFGHLMPRST'[Math.floor(variant / 10) % 14]}.`

export interface ConditionText {
  label: string
  /** Missing when only a presence is asked. */
  value?: string
  /** What is still needed, in words: a quantity to reach reads differently from a threshold to hold. */
  goal: string
  about: string
}

export function conditionText({ name, value, goal, isDone, public: audience, room }: Condition): ConditionText {
  const group = audience ? PUBLIC_NAMES[audience] : ''
  const quantity = (unit = '') => ({ value: formatCount(Math.floor(value)), goal: isDone ? `il en fallait ${formatCount(goal)}` : `sur ${formatCount(goal)}${unit}` })
  const threshold = (format: (amount: number) => string) => ({ value: format(value), goal: `il faut ${format(goal)}` })
  const presence = { goal: value > 0 ? 'en place' : 'à construire' }
  switch (name) {
    case 'population':
      return { label: 'Population', ...quantity(), about: 'Habitants, employés, artistes, clients d’hôtel et un quart des visiteurs, en moyenne sur 3 jours' }
    case 'reputation':
      return { label: 'Réputation', ...threshold(formatRating), about: 'Moyenne des notes, pondérée par la fréquentation des 3 derniers jours' }
    case 'security':
      return { label: 'Poste de sécurité', ...presence, about: 'Un poste de sécurité accessible' }
    case 'maintenance':
      return { label: 'Cabines entretenues', ...quantity(), about: '1 local technique pour 10 cabines' }
    case 'floors':
      return { label: 'Étages occupés', ...quantity(), about: 'Étages au-dessus du sol avec au moins une pièce utilisée' }
    case 'people':
      return { label: group, ...quantity(), about: `${group} installés dans la tour` }
    case 'mood':
      return { label: `Humeur, ${group.toLowerCase()}`, ...threshold((mood) => formatCount(Math.floor(mood))), about: `Humeur moyenne sur 100 : ${group.toLowerCase()} installés dans la tour` }
    case 'hotelGuests':
      return { label: 'Clients d’hôtel', ...quantity(), about: 'Nuits d’hôtel vendues sur les 3 derniers jours' }
    case 'hotelRating':
      return { label: 'Note de l’hôtel', ...threshold(formatRating), about: 'Chambres et suites réunies' }
    case 'room':
      return { label: ROOM_TEXTS[room!].name, ...presence, about: 'Une pièce débloquée par tes politiques, à construire au moins une fois' }
  }
}

export function adviceText({ kind, currentMinutes, expectedMinutes, cost }: Advice): string {
  const [from, to] = [currentMinutes, expectedMinutes].map((minutes) => `${formatMinutes(minutes)} min`)
  if (!kind) return `Aucun réglage testé ne ferait vraiment mieux que ${from} d’attente moyenne.`
  const change = {
    addCar: `Ajouter une cabine (${formatMoney(cost)})`,
    morningUp: 'Donner la priorité à la montée le matin',
    eveningDown: 'Donner la priorité à la descente le soir',
  }[kind]
  return `${change} : l’attente moyenne passerait de ${from} à ${to}.`
}

const NO_BREAK_SPACE = '\u00a0'
const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
/** A real minus sign, and spaces that never break the number. */
export const formatCount = (amount: number) => integer.format(amount).replace(/\s/g, NO_BREAK_SPACE).replace(/^-/, '−')
export const formatMoney = (amount: number) => `${formatCount(amount)}${NO_BREAK_SPACE}€`
export const formatSigned = (amount: number) => `${amount > 0 ? '+' : ''}${formatCount(amount)}`
export const formatRating = (rating: number) => rating.toFixed(1).replace('.', ',')
export const formatMinutes = (minutes: number) => minutes.toFixed(1).replace('.', ',')
export const formatFloor = (floor: number) => (floor < 0 ? `−${-floor}` : String(floor))
export const floorName = (floor: number) => (floor === 0 ? 'Rez-de-chaussée' : floor < 0 ? `Sous-sol ${-floor}` : `Étage ${floor}`)
/** « l’étage 5 », « le rez-de-chaussée », « le sous-sol 2 », then the same after « à » and « de ». */
export const theFloor = (floor: number) => (floor > 0 ? `l’étage ${floor}` : `le ${floorName(floor).toLowerCase()}`)
export const atFloor = (floor: number) => (floor > 0 ? `à l’étage ${floor}` : `au ${floorName(floor).toLowerCase()}`)
export const ofFloor = (floor: number) => (floor > 0 ? `de l’étage ${floor}` : `du ${floorName(floor).toLowerCase()}`)
/** plural(3, 'pièce') gives « 3 pièces »; French uses the singular below 2. */
export const plural = (count: number, singular: string, many = `${singular}s`) => `${formatCount(count)}${NO_BREAK_SPACE}${count < 2 ? singular : many}`
