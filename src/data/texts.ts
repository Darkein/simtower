import type { CommandError, Priority } from '../sim/commands.ts'
import type { Condition } from '../sim/progress.ts'
import type { LinkSide } from '../sim/links.ts'
import type { RepairState } from '../sim/repairs.ts'
import type { Season } from '../sim/weather.ts'
import type { Breakdown, LedgerLine, MoodCause } from '../sim/world.ts'
import type { Advice } from '../sim/advisor.ts'
import type { MoraleFactor, Overlay } from '../worker/protocol.ts'
import { MOOD, type Price } from './balance.ts'
import type { Sought } from './tastes.ts'
import { ROOMS, type Public, type RoomType, type ShaftKind } from './catalog.ts'
import { FEATS, type FeatRoom } from './feats.ts'
import { rulesOf, type Strictness } from './demanding.ts'
import type { FigureName } from './figures.ts'
import { COOLING_CELLS, PLACES, type CoolingGroup, type FindKind, type PlaceId } from './places.ts'
import type { PolicyId, Vocation } from './policies.ts'
import { BREAK_ROOM, CONTRACTOR, MORALE, PAY_CHANGE_HOUR, RECEPTION, STRIKE, WEAR, type Job, type Pay, type Trade } from './staff.ts'

/** Every text of the game. */
export const GAME_NAME = 'Gratte-ciel'
export const TAGLINE = 'Bâtis une tour. Fais-la vivre. Soigne sa réputation.'

export const ROOM_TEXTS: Record<RoomType, { name: string; plural: string; about: string }> = {
  hall: { name: 'Hall', plural: 'Halls', about: 'En bas, un accueil de plus. Aux étages 15, 30, 45…, on y change d’ascenseur et les express s’y arrêtent.' },
  janitor: { name: 'Local d’entretien', plural: 'Locaux d’entretien', about: 'Ses agents nettoient 15 pièces chacun par jour, davantage si elles sont proches.' },
  technical: { name: 'Local technique', plural: 'Locaux techniques', about: `Ses techniciens entretiennent ce qui s’use et réparent ce qui casse. Un local pour ${WEAR.roomsPerTechnicalRoom} pièces et 10 cabines.` },
  security: { name: 'Poste de sécurité', plural: 'Postes de sécurité', about: 'Ses agents vont sur place en cas de tapage ou de foule. Exigé pour la 3e étoile.' },
  breakRoom: { name: 'Salle de repos', plural: 'Salles de repos', about: `${BREAK_ROOM.people} employés y prennent leur pause, à ${BREAK_ROOM.floors} étages au plus : moral +${MORALE.breakRoom}.` },
  garden: { name: 'Jardin intérieur', plural: 'Jardins intérieurs', about: 'Apaise jusqu’à 5 étages au-dessus et au-dessous. Plaît aux retraités, aux familles et aux artistes.' },
  parking: { name: 'Parking', plural: 'Parkings', about: '8 places pour les cadres et les familles. En sous-sol seulement.' },
  cooling: { name: 'Climatisation', plural: 'Climatisations', about: `Du froid pour ${COOLING_CELLS} cases de pièces, partout dans la tour. En sous-sol seulement, et il faut pouvoir y accéder.` },
  foundation: { name: 'Fondations', plural: 'Fondations', about: `Le sable porte ${PLACES.desert.foundations!.freeFloors} étages, chaque fondation ${PLACES.desert.foundations!.floorsEach} de plus. En sous-sol seulement, sans ascenseur ni escalier au travers.` },
  office: { name: 'Bureau', plural: 'Bureaux', about: '6 cadres. Ils détestent l’attente et le bruit.' },
  apartment: { name: 'Appartement', plural: 'Appartements', about: '3 habitants : retraités, étudiants ou famille, selon la demande.' },
  headquarters: { name: 'Siège d’entreprise', plural: 'Sièges d’entreprise', about: '40 cadres au même étage. Prévois les ascenseurs.' },
  duplex: { name: 'Duplex', plural: 'Duplex', about: '5 habitants sur deux étages : une famille ou des retraités.' },
  studio: { name: 'Atelier d’artiste', plural: 'Ateliers d’artistes', about: '2 artistes. Ils font un peu de bruit et fuient les loyers élevés.' },
  hotelRoom: { name: 'Chambre d’hôtel', plural: 'Chambres d’hôtel', about: '2 touristes par nuit. Ils aiment les étages 10 et plus.' },
  suite: { name: 'Suite', plural: 'Suites', about: '2 touristes fortunés par nuit. Compte dans la note de l’hôtel.' },
  familyRoom: { name: 'Chambre familiale', plural: 'Chambres familiales', about: '4 personnes, surtout le week-end. Les familles veulent du calme, un jardin, une boutique et un parking.' },
  hostel: { name: 'Auberge de jeunesse', plural: 'Auberges de jeunesse', about: '10 étudiants, qui arrivent en groupe : garde un réceptionniste le soir. Bruyante, longue à nettoyer.' },
  cafe: { name: 'Café', plural: 'Cafés', about: 'Repas rapides. Plaît aux cadres, étudiants et artistes à 10 étages au plus.' },
  bakery: { name: 'Boulangerie', plural: 'Boulangeries', about: 'Attire surtout familles et retraités. Vaut un café pour ceux qui en cherchent un, à 10 étages au plus.' },
  restaurant: { name: 'Restaurant', plural: 'Restaurants', about: 'Très bruyant, mais les touristes en raffolent.' },
  shop: { name: 'Boutique', plural: 'Boutiques', about: 'Attire surtout touristes et familles.' },
  clinic: { name: 'Cabinet médical', plural: 'Cabinets médicaux', about: 'Soigne les retraités et les familles. Un voisin bruyant le gêne.' },
  coworking: { name: 'Coworking', plural: 'Coworkings', about: 'De longues visites de cadres et d’étudiants.' },
  spa: { name: 'Spa', plural: 'Spas', about: 'Peu de clients, mais très rentables.' },
  gallery: { name: 'Galerie', plural: 'Galeries', about: 'Beaucoup de visiteurs, tarif modeste. Plaît aux artistes.' },
  conference: { name: 'Centre de conférences', plural: 'Centres de conférences', about: '120 cadres par jour, presque tous à la même heure.' },
  library: { name: 'Médiathèque', plural: 'Médiathèques', about: 'Du calme et des livres. Les étudiants y passent leurs journées.' },
  skyBar: { name: 'Bar panoramique', plural: 'Bars panoramiques', about: 'On y vient le soir. Très bruyant, très prisé des touristes.' },
  theater: { name: 'Salle de spectacle', plural: 'Salles de spectacle', about: '200 spectateurs par jour, qui repartent tous ensemble.' },
  cinema: { name: 'Cinéma', plural: 'Cinémas', about: 'Plaît aux étudiants et aux familles. À la fin du film, toute la salle sort.' },
  pool: { name: 'Piscine', plural: 'Piscines', about: 'Plaît aux familles et aux retraités. L’eau use tout plus vite : garde un technicien.' },
  departmentStore: { name: 'Grand magasin', plural: 'Grands magasins', about: 'Attire touristes et familles. Vaut une boutique pour ceux qui en cherchent une.' },
  museum: { name: 'Musée', plural: 'Musées', about: 'Touristes, retraités et familles viennent de loin pour ses collections.' },
  worldSeat: { name: 'Siège mondial', plural: 'Sièges mondiaux', about: 'Le grand projet d’un lieu d’affaires. Occupe 3 étages.' },
  palace: { name: 'Palace panoramique', plural: 'Palaces panoramiques', about: 'Le grand projet d’un lieu de tourisme. Occupe 3 étages.' },
  opera: { name: 'Opéra', plural: 'Opéras', about: 'Le grand projet d’un lieu de culture. Occupe 3 étages.' },
}

/** In the sheet of a hall: what it does there. */
export const HALL_ABOUT = {
  ground: `Visiteurs et clients d’hôtel sont reçus ici avant de monter. S’il manque des réceptionnistes, ils font la queue : ils se fâchent après ${RECEPTION.freeMinutes} min et repartent après ${RECEPTION.leaveAfterMinutes} min.`,
  upper: 'On y change d’ascenseur, et les express s’y arrêtent.',
}

export const SHAFT_NAMES: Record<ShaftKind, string> = { standard: 'Ascenseur', express: 'Ascenseur express', service: 'Ascenseur de service' }
const SHAFT_LIMIT_RULE = 'Un ascenseur dessert 31 étages au plus.'
const SERVICE_LIMIT_RULE = 'Un ascenseur de service dessert 46 étages au plus.'
export const shaftLimitRule = (kind: ShaftKind) => (kind === 'service' ? SERVICE_LIMIT_RULE : SHAFT_LIMIT_RULE)
export const SHAFT_SHORTEST_RULE = 'Un ascenseur relie au moins 2 étages.'
export const STAFF_ONLY = 'Réservé au personnel.'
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
export const STAIRS_TEXTS = {
  name: 'Escalier',
  about: 'Ni attente ni panne, 3 volées au plus par trajet. Se pose devant les pièces : son bruit gêne bureaux, appartements et chambres.',
  /** In its sheet only. */
  tip: 'Astuce : un ascenseur qui saute des étages fait moins attendre, si un escalier les dessert.',
}
/** A tall room that people come into: in its preview while its lower floor is not served, and in its sheet. */
export const entryText = (floor: number) => (floor !== 0 ? `On entre par ${theFloor(floor)} : c’est lui qu’il faut desservir.` : `On entre par ${theFloor(floor)}.`)
export const OUT_OF_REACH = 'Il faut un ascenseur, ou 3 volées d’escalier au plus.'
export const UNREACHABLE_TEXTS = {
  nothing: 'Personne ne peut venir ici : il faut un ascenseur, ou 3 volées d’escalier au plus.',
  staffOnly: 'L’ascenseur de service est réservé au personnel : il faut un ascenseur, ou 3 volées d’escalier au plus.',
}
/** A service elevator never replaces the others: said for a room, then for the elevator itself. */
export const STAFF_ONLY_REACH = { room: 'Ascenseur de service seul : personne ne viendra.', shaft: 'Réservé au personnel : il faut aussi un ascenseur.' }
export const cutOffText = (rooms: number) => (rooms < 2 ? '1 pièce ne serait plus desservie.' : `${plural(rooms, 'pièce')} ne seraient plus desservies.`)
/** An end of an elevator was released, and nothing was built. */
export const PULL_TEXTS = {
  interrupted: 'Geste interrompu : l’ascenseur n’a pas changé.',
  unconfirmed: (rooms: number) => `L’ascenseur n’a pas changé : ${cutOffText(rooms)}`,
}
/** Under the prices, after the one above. */
export const priceDoubtText = (price: Price, input: 'mouse' | 'touch') => `${input === 'mouse' ? 'Clique' : 'Touche'} encore « ${PRICE_NAMES[price]} » pour confirmer.`
export const DEMOLISH_TEXTS = {
  name: 'Démolir', about: 'Rembourse la moitié du prix de base.',
  /** Where there is rubble. */
  rubble: 'Sur un tas de déblais, il déblaie.',
  confirm: 'Clique encore pour démolir.',
  what: 'Choisis quoi démolir.',
  touch: 'Touche une pièce, un ascenseur ou un escalier.', touchRubble: 'Touche une pièce, un ascenseur, un escalier ou des déblais.',
}
export const RUBBLE_TEXTS = {
  name: 'Déblais', action: 'Déblayer', mark: 'À déblayer',
  /** Said before it is cleared. */
  bothers: (rooms: number) => (rooms === 0 ? 'Ne gêne aucune pièce.' : `Gêne ${plural(rooms, 'pièce')} à côté.`),
}
/** `of` goes after « Près ». */
export const FIND_TEXTS: Record<FindKind, { name: string; of: string; found: string }> = {
  fresco: { name: 'Fresque', of: 'd’une fresque', found: 'Une fresque' },
  fireplace: { name: 'Vieille cheminée', of: 'd’une vieille cheminée', found: 'Une vieille cheminée' },
  vault: { name: 'Vieille voûte', of: 'd’une vieille voûte', found: 'Une vieille voûte' },
}
export const nearFinds = (finds: readonly FindKind[]): string => `Près ${enumerate([...new Set(finds)].map((find) => FIND_TEXTS[find].of))}`
export const foundText = (find: FindKind): string => `${FIND_TEXTS[find].found} sous les déblais ! Garde-la, ou cède-la dans sa fiche.`
export const KEEP_FIND = 'La garder'
export const GIVE_FIND = { action: 'La céder', mark: 'À céder', about: 'Cédée à la ville, elle laisse la place libre. C’est définitif.', confirm: 'Clique encore pour la céder à la ville. C’est définitif.' }
/** What a find does to the rooms in its reach, in its sheet. */
export const findAboutText = (cells: number, mood: number, moreSales: number) => `Gardée, elle profite aux pièces de son étage, jusqu’à ${cells} cases à gauche et à droite : humeur${NO_BREAK_SPACE}${formatSigned(mood)}, et revenus${NO_BREAK_SPACE}${formatSigned(moreSales)}${NO_BREAK_SPACE}% pour les commerces. On ne construit rien à sa place.`
export const findNeighboursText = (rooms: number, shops: number) =>
  rooms === 0 ? 'Aucune pièce n’en profite pour l’instant.' : `${plural(rooms, 'pièce en profite', 'pièces en profitent')}, ${shops === 0 ? 'mais aucun commerce' : `dont ${plural(shops, 'commerce')}`}.`
export const findSalesText = (money: number) => `Hier, elle a rapporté ${formatMoney(money)} de plus.`
/** In the sheet of a room, under its revenue. */
export const FIND_SALES = 'Gagnés hier grâce à la trouvaille'
/** Before a room is built. */
export const touchText = (cause: string, mood: number, moreSales = 0) =>
  `${cause} : humeur${NO_BREAK_SPACE}${formatSigned(mood)}${moreSales === 0 ? '' : `, revenus${NO_BREAK_SPACE}${formatSigned(moreSales)}${NO_BREAK_SPACE}%`}`
export const cellsLeftText = (cells: number) => (cells === 0 ? 'Il ne restera aucune case libre dans ce bâtiment.' : `Il restera ${plural(cells, 'case libre', 'cases libres')} dans ce bâtiment.`)

export const PUBLIC_NAMES: Record<Public, string> = { 
  executive: 'Cadres', tourist: 'Touristes', retiree: 'Retraités', student: 'Étudiants', family: 'Familles', artist: 'Artistes',
}
export const PRICE_NAMES: Record<Price, string> = { low: 'Bas', normal: 'Normal', high: 'Élevé' }
export const PRICE_ABOUT: Record<Price, string> = {
  low: 'Fréquentation +40 %, revenu −30 %, humeur +8',
  normal: 'Tarif de référence',
  high: 'Fréquentation −30 %, revenu +35 %, humeur −8',
}
const FEMININE_ROOMS: RoomType[] = ['shop', 'bakery', 'gallery', 'library', 'theater', 'pool', 'breakRoom']
const LINK_PLACES: Record<LinkSide, string> = { beside: 'd’à côté', below: 'du dessous', above: 'du dessus' }
/** « Relié au café du dessous, prix élevé », before the room is built. */
export function linkText(room: RoomType, { side, price }: { side: LinkSide; price: Price }): string {
  const name = `${FEMININE_ROOMS.includes(room) ? 'Reliée à la' : 'Relié au'} ${ROOM_TEXTS[room].name.toLowerCase()} ${LINK_PLACES[side]}`
  return price === 'normal' ? name : `${name}, prix${NO_BREAK_SPACE}${PRICE_NAMES[price].toLowerCase()}`
}
/** « Même prix pour les 3 cafés reliés. » `others` are linked to the room. */
export function linkedPriceText(room: RoomType, others: number): string {
  const { name, plural: many } = ROOM_TEXTS[room]
  return `Même prix pour les ${plural(others + 1, name.toLowerCase(), many.toLowerCase())} ${FEMININE_ROOMS.includes(room) ? 'reliées' : 'reliés'}.`
}
/** Beside the name of a room where clients come. */
export const openTag = (room: RoomType, isOpen: boolean) => `${isOpen ? 'Ouvert' : 'Fermé'}${FEMININE_ROOMS.includes(room) ? 'e' : ''}`
/** « Ouvert de 8 h à 10 h, de 12 h à 14 h et de 15 h à 18 h. » */
export function openingsText(room: RoomType, openings: readonly (readonly [number, number])[]): string {
  const periods = openings.map(([from, to]) => `de ${formatHour(from)} à ${formatHour(to)}`)
  return `${openTag(room, true)} ${enumerate(periods)}.`
}
/** « Séances à 15 h, 18 h et 21 h. » The doors close when the film starts. */
export const showsText = (openings: readonly (readonly [number, number])[]) => `Séances à ${enumerate(openings.map(([, to]) => formatHour(to)))}.`
/** The doors are closed, and the audience is still there. */
export const SHOW_TAG = 'En séance'
/** Small breakdowns: the room stays open. */
const BREAKDOWN_NAMES: Record<Breakdown['kind'], string> = {
  tap: 'Robinet qui goutte', bulb: 'Ampoule grillée', socket: 'Prise en panne', heating: 'Chauffage en panne',
}
/** A machine has no tap nor heating of its own: it is the whole of it that stops. */
export const breakdownName = (kind: Breakdown['kind'], room: RoomType) => (room === 'cooling' ? 'Machine en panne' : BREAKDOWN_NAMES[kind])
export const STAFF_NEWS = 'Du nouveau : tes employés ont une paie et un moral.'
export const LINK_NEWS = 'Du nouveau : des pièces relient deux étages.'
/** While no card is chosen, for the families that have such rooms. */
const LINK_RULES = {
  client: 'Au même prix, deux cafés voisins ou superposés se relient.',
  service: 'Côte à côte ou superposées, deux pièces identiques se relient.',
}
/** The same, where rooms of the place never link: « …, sauf climatisations et fondations. » */
export const linkRule = (family: keyof typeof LINK_RULES, unlinked: readonly RoomType[]): string =>
  unlinked.length === 0 ? LINK_RULES[family] : LINK_RULES[family].replace(/\.$/, `, sauf ${enumerate(unlinked.map((type) => ROOM_TEXTS[type].plural.toLowerCase()))}.`)
const WORKER_NAMES: Record<Job, string> = { cleaner: 'agent', technician: 'technicien', guard: 'agent', receptionist: 'réceptionniste', server: 'serveur', clerk: 'hôte' }
/** Where « hôte » would be the wrong word. */
const WORKERS_OF_ROOM: Partial<Record<RoomType, string>> = {
  shop: 'vendeur', bakery: 'vendeur', departmentStore: 'vendeur', clinic: 'soignant', cinema: 'ouvreur', pool: 'sauveteur', museum: 'gardien',
}
export const workerName = (job: Job, room: RoomType) => WORKERS_OF_ROOM[room] ?? WORKER_NAMES[job]
/** What they have done in a day, for those who are counted. */
export const WORK_NAMES: Partial<Record<Job, [string, string]>> = {
  cleaner: ['pièce faite', 'pièces faites'], technician: ['intervention', 'interventions'],
}
/** « 45 pièces », then « 12 réparations ou entretiens ». */
export const NORMAL_WORK_NAMES: Record<'cleaner' | 'technician', [string, string]> = {
  cleaner: ['pièce', 'pièces'], technician: ['réparation ou entretien', 'réparations ou entretiens'],
}
export const longTravelText = (job: Job, percent: number) =>
  `Les ${WORKER_NAMES[job]}s passent ${percent} % de leur temps en trajet. Un local plus proche ou un ascenseur de service les aiderait.`

/** What is being done about a breakdown or an incident, and by whom. */
export function repairText(state: RepairState, job: Job): string {
  if (state === 'nobody') return 'Personne ne s’en occupe'
  if (state === 'repairing') return job === 'technician' ? 'Réparation en cours' : job === 'cleaner' ? 'Nettoyage en cours' : 'Intervention en cours'
  return `Un ${WORKER_NAMES[job]} ${state === 'planned' ? 'passera' : 'arrive'}`
}
export const NOTHING_TO_PAY = 'rien de plus à payer.'
/** For a trouble that nobody takes care of. */
export const neededRoomText = (room: RoomType, isLocked: boolean) => {
  const name = `un ${ROOM_TEXTS[room].name.toLowerCase()}`
  return isLocked ? `Dès la 2e étoile, ${name} s’en chargera.` : `Il faut ${name}.`
}
export const CONTRACTOR_TEXTS = {
  call: `Prestataire, dans ${CONTRACTOR.hours} h`,
  wear: 'Il laisse la moitié de l’usure.',
  expected: (time: string) => `Prestataire attendu ${time}.`,
  dearer: (calls: number) => `Déjà ${plural(calls, 'appel')} en ${CONTRACTOR.memoryDays} jours : prix +${Math.min(CONTRACTOR.maxPercent - 100, calls * CONTRACTOR.morePerCallPercent)} %.`,
}
export const wearText = (wear: number) => (wear > WEAR.breakFrom ? 'Panne possible' : wear > WEAR.maintainFrom ? 'À entretenir' : 'Bon état')

/** `stopped` is what the tower lacks while they are on strike. */
export const TRADE_TEXTS: Record<Trade, { name: string; worker: [string, string]; stopped: string }> = {
  front: { name: 'Accueil et sécurité', worker: ['agent d’accueil et de sécurité', 'agents d’accueil et de sécurité'], stopped: 'Plus personne à l’accueil ni à la sécurité.' },
  cleaning: { name: 'Entretien', worker: ['agent d’entretien', 'agents d’entretien'], stopped: 'Plus de ménage.' },
  technical: { name: 'Technique', worker: ['technicien', 'techniciens'], stopped: 'Plus d’entretien ni de réparations.' },
  service: { name: 'Service', worker: ['serveur', 'serveurs'], stopped: 'Cafés, restaurants et bars fermés.' },
  sales: { name: 'Commerces et loisirs', worker: ['employé des commerces', 'employés des commerces'], stopped: 'Boutiques, cabinets médicaux et lieux de culture ou de loisirs fermés.' },
}
export const PAY_NAMES: Record<Pay, string> = { low: 'Basse', normal: 'Normale', high: 'Haute' }
export const newPayText = (isTomorrow: boolean) => `Dès ${isTomorrow ? 'demain à ' : ''}${formatHour(PAY_CHANGE_HOUR)}`
export const payLockText = (days: number) => `Ne peut plus baisser, encore ${plural(days, 'jour')}`
export const teamLockText = (days: number) => `Moral passé sous ${MORALE.angry} : aucun retrait avant ${plural(days, 'jour')}.`
const MORALE_CAUSES: Record<MoraleFactor['cause'], string> = {
  pay: 'Paie haute', load: 'Trop de travail', waits: 'Attente aux ascenseurs', breakRoom: 'Salle de repos', unpaid: 'Salaires impayés',
}
export const moraleCauseName = ({ cause, points }: MoraleFactor) => (cause === 'pay' && points < 0 ? 'Paie basse' : MORALE_CAUSES[cause])
/** What the player can do about each thing that weighs on a trade. */
export const MORALE_REMEDIES: Record<Exclude<MoraleFactor['cause'], 'breakRoom' | 'load'>, string> = {
  pay: 'Choisis une paie plus haute.', waits: 'Ajoute une cabine ou un ascenseur de service.', unpaid: 'Garde de quoi payer à minuit.',
}
/** In service and sales, the clients never outnumber the places. */
export const LOAD_REMEDIES: Partial<Record<Trade, string>> = {
  front: 'Ajoute des réceptionnistes, au besoin dans un autre hall en bas.', cleaning: 'Ajoute des agents, au besoin dans un autre local.', technical: 'Ajoute des techniciens, au besoin dans un autre local.',
}
export const PEACE_TEXTS = {
  notice: `À ${STRIKE.peace}, ils renoncent aussitôt.`,
  strike: (end: string) => `À ${STRIKE.peace}, ils reprennent le matin suivant. Sinon, ils reviennent ${end}, mais un quart démissionne.`,
  calledOff: 'C’est gagné : ils renoncent à la grève.',
  won: `C’est gagné : ils reprennent le travail à ${PAY_CHANGE_HOUR}\u00a0h.`,
}
export const UNPAID_TEXT = 'Salaires impayés : le moral de tous baisse.'
/** « 3 serveurs », then the same for several trades at once. */
export function resignedText(resigned: { trade: Trade; count: number }[]): string {
  const counts = new Map<Trade, number>()
  for (const { trade, count } of resigned) counts.set(trade, (counts.get(trade) ?? 0) + count)
  return `Démissions : ${Array.from(counts, ([trade, count]) => plural(count, ...TRADE_TEXTS[trade].worker)).join(', ')}.`
}
export const strikeText = (trade: Trade) => `Les ${TRADE_TEXTS[trade].worker[1]} sont en grève.`
export function peaceText({ trade, wasStrike, left }: { trade: Trade; wasStrike: boolean; left: number }): string {
  const people = TRADE_TEXTS[trade].worker[1]
  if (!wasStrike) return `Préavis levé : les ${people} restent au travail.`
  return `Fin de la grève des ${people}${left > 0 ? `, ${plural(left, 'démission')}` : ''}.`
}
export const wageRiseText = (more: number) => `Les salaires suivent : ${formatMoney(more)} de plus par jour.`

export const PROBLEM_NAMES = { breakdown: 'Panne', wait: 'Attente', staff: 'Personnel', noise: 'Bruit', dirt: 'Saleté' }
export const SLOT_NAMES = ['Matin', 'Midi', 'Soir', 'Nuit']
export const SLOT_HOURS = ['5 h à 11 h', '11 h à 15 h', '15 h à 21 h', '21 h à 5 h']
export const PRIORITY_NAMES: Record<Priority, string> = { up: 'Montée', down: 'Descente', balanced: 'Équilibré' }
export const OVERLAY_TEXTS: Record<Overlay, { name: string; levels: [string, string, string] }> = {
  none: { name: 'Normale', levels: ['', '', ''] },
  traffic: { name: 'Circulation', levels: ['Attente courte', 'Plus de 5 min', 'Plus de 10 min'] },
  mood: { name: 'Humeur', levels: ['Contents', 'Mitigés', 'Mécontents'] },
  rating: { name: 'Notes', levels: ['4 et plus', 'De 3 à 4', 'Moins de 3'] },
  profit: { name: 'Rentabilité', levels: ['Rentable', 'Rapporte peu', 'À perte'] },
  noise: { name: 'Bruit', levels: ['Calme', 'Bruit moyen', 'Bruit fort'] },
  dirt: { name: 'Propreté', levels: ['Propre', 'À nettoyer bientôt', 'Sale'] },
  cool: { name: 'Fraîcheur', levels: ['Frais', 'Tiède', 'Trop chaud'] },
}

/* The cold and the ground of the desert, where the player steers them. */
type Percents = Record<CoolingGroup, number>
export const COOLING_GROUP_NAMES: Record<CoolingGroup, string> = { clients: 'Commerces', offices: 'Bureaux et sièges', hotel: 'Chambres', homes: 'Logements et ateliers' }
export const EVERYBODY_ALIKE = 'Tout le monde pareil'
export const COOLING_TITLE = 'Qui rafraîchir d’abord ?'
export const COOLING_NOW = 'En ce moment'
export const COOLING_LATER = 'Au lever du soleil'
export const NOTHING_TO_COOL = 'Aucune pièce à rafraîchir pour l’instant.'
export const NO_COLD = 'Aucune climatisation en marche : 0\u00a0% partout.'
const percent = (value: number) => `${value}\u00a0%`
/** The group served first, then one of the others that has rooms: they all have the same. */
function sharersOf(cells: Percents, first: CoolingGroup | undefined): { first?: CoolingGroup; other?: CoolingGroup } {
  const others = (Object.keys(cells) as CoolingGroup[]).filter((group) => group !== first)
  return { first, other: others.find((group) => cells[group] > 0) ?? (first && cells[first] > 0 ? undefined : others[0]) }
}
/** « Chambres 100 %, le reste 39 % », or « 52 % partout ». */
export function shareText(coolness: Percents, cells: Percents, first: CoolingGroup | undefined): string {
  const { other } = sharersOf(cells, first)
  const everybody = first ?? other!
  if (!first || (other && coolness[other] === coolness[first])) return `${percent(coolness[everybody])} partout`
  return [`${COOLING_GROUP_NAMES[first]} ${percent(coolness[first])}`, other && `le reste ${percent(coolness[other])}`].filter(Boolean).join(', ')
}
const changeText = (before: number, after: number) => (before === after ? percent(after) : `de ${before} à ${percent(after)}`)
/** What one more cooling changes: « de 39 à 48 % », or « Chambres 100 %, le reste de 0 à 12 % ». */
export function shareChangeText(before: Percents, after: Percents, cells: Percents, first: CoolingGroup | undefined): string {
  const { other } = sharersOf(cells, first)
  if (!first) return changeText(before[other!], after[other!])
  return [`${COOLING_GROUP_NAMES[first]} ${changeText(before[first], after[first])}`, other && `le reste ${changeText(before[other], after[other])}`].filter(Boolean).join(', ')
}
export const coolnessText = (coolness: number, later?: number) => `Fraîcheur : ${percent(coolness)}${later === undefined || later === coolness ? '' : `, puis ${percent(later)} au lever du soleil`}`
export const COOLNESS_LABEL = 'Fraîcheur'
export const formatPercent = percent
export const hotText = (coolness: number) => `Trop chaud, fraîcheur ${percent(coolness)}`
export const USELESS_COOLING = { nothing: 'Aucune pièce à rafraîchir : elle ne servirait à rien.', full: 'Tout est déjà à 100\u00a0% : elle ne servirait à rien.' }
/** Most of its cold would be lost. */
export const partlyUsedText = (cells: number) => `Elle n’aurait que ${plural(cells, 'case')} à rafraîchir, sur ${COOLING_CELLS}.`
export const basementLeftText = (cells: number) => (cells === 0 ? 'Il ne restera aucune case en sous-sol.' : `Il restera ${plural(cells, 'case')} en sous-sol.`)
export function lostToHeatText(today: number, yesterday: number): string {
  const lost = (count: number) => plural(count, 'client perdu', 'clients perdus')
  const cause = 'à cause de la chaleur'
  if (today === 0) return `${lost(yesterday)} hier après-midi, ${cause}.`
  return `${lost(today)} aujourd’hui${yesterday > 0 ? `, ${formatCount(yesterday)} hier après-midi` : ''}, ${cause}.`
}
export const MACHINE_TAGS = { isRunning: 'En marche', isStopped: 'Arrêtée' }
export const STOPPED_COOLING = 'À l’arrêt : elle ne donne aucun froid.'
export const COLD_FIGURES = { supply: 'Froid, en cases', needed: 'Cases à rafraîchir' }
export const groundLimitText = (floor: number) => `Le sable ne porte que jusqu’${atFloor(floor)} : il faut une fondation.`
export const groundLineText = (floor: number) => `${floorName(floor)}, le plus haut permis`
export const BUILD_FOUNDATION = 'Construire une fondation'
export const holdsTowerText = (floor: number) => `Cette fondation porte la tour. Pour la démolir, redescends d’abord ${atFloor(floor)}.`
export const FOUNDATION_FACTS = { highest: 'Étage permis', without: 'Sans celle-ci' }
export const foundationText = (floor: number, isNeeded: boolean) => (isNeeded ? `La tour dépasse ${theFloor(floor)} : elle ne tiendrait pas sans elle.` : `La tour ne dépasse pas ${theFloor(floor)} : elle tiendrait sans elle.`)
/** The same as ERROR_TEXTS, with the floor when the ground is what refuses. */
export function refusalText(error: CommandError, ground: { highestFloor: number; highestFloorWithoutOne: number } | undefined): string {
  if (ground && error === 'needs-foundation') return groundLimitText(ground.highestFloor)
  return ground && error === 'holds-tower' ? holdsTowerText(ground.highestFloorWithoutOne) : ERROR_TEXTS[error]
}

export const VOCATION_NAMES: Record<Vocation, string> = { business: 'Affaires', tourism: 'Tourisme', culture: 'Culture' }
export const VOCATION_RULE = 'Deux politiques de la même vocation fixent ton grand projet. Si les trois sont différentes, la dernière choisie décide.'
export const POLICY_TEXTS: Record<PolicyId, { name: string; about: string }> = {
  innovation: { name: 'Pôle d’innovation', about: 'Des idées, du café et beaucoup de tableaux blancs.' },
  wellness: { name: 'Bien-être', about: 'On vient ici pour se reposer du monde.' },
  openTower: { name: 'Portes ouvertes', about: 'Tout le monde entre, et chacun repart avec une image.' },
  connectedTower: { name: 'Carnet d’adresses', about: 'Les grands rendez-vous du secteur se tiennent chez toi.' },
  grandStanding: { name: 'Grand standing', about: 'L’hôtel vise une clientèle qui ne regarde pas l’addition.' },
  sharedKnowledge: { name: 'Savoir pour tous', about: 'Des livres, des tables et du silence.' },
  businessDistrict: { name: 'Quartier d’affaires', about: 'Des entreprises entières emménagent.' },
  skyView: { name: 'Vue imprenable', about: 'Le soir, on vient de loin pour regarder par la fenêtre.' },
  livingStage: { name: 'Scène vivante', about: 'Chaque soir, le rideau se lève.' },
}
export const PROJECT_ENDINGS: Record<Vocation, string> = {
  business: 'Les drapeaux de trente pays flottent dans le hall. Le siège mondial est inauguré, et tes ascenseurs arrivent à l’heure.',
  tourism: 'Le palace ouvre ses portes. Les réservations sont complètes pour les deux prochaines années, et la vue y est pour quelque chose.',
  culture: 'Le rideau se lève sur la première. Tout le monde est dans la salle, et ceux qui n’ont pas de place écoutent dans les couloirs.',
}

export const PLACE_TEXTS: Record<PlaceId, { name: string; about: string; perks: string[] }> = {
  city: {
    name: 'Centre-ville', about: 'Néons, pluie et circulation. Un terrain étroit où tout se joue en hauteur.',
    perks: ['80 étages, 10 sous-sols', 'Cadres et étudiants : +30 %', 'Pièces d’affaires : revenus +25 %', 'Bruit de la rue du 1er au {streetNoiseUpTo}e étage'],
  },
  sea: {
    name: 'Bord de mer', about: 'Une plage, des mouettes et une tour basse, mais très large.',
    perks: ['30 étages, 2 sous-sols', 'Touristes et familles : +30 %', 'Pièces de tourisme : revenus +25 %', 'Vue mer dès le 10e étage : humeur +8 à l’hôtel', 'Charges +20 %, et des saisons de 15 jours'],
  },
  mountain: {
    name: 'Montagne', about: 'De la neige, des sapins et un air qui fait du bien.',
    perks: ['45 étages, 5 sous-sols', 'Artistes et retraités : +30 %', 'Pièces de culture : revenus +25 %', 'Air pur : humeur +5 pour les habitants', 'Charges +15 %, et des tempêtes'],
  },
  desert: {
    name: 'Désert', about: 'Du sable, un soleil de plomb et un sous-sol trop petit pour tout ce qu’il faudrait y mettre.',
    perks: ['60 étages, 4 sous-sols', 'Cadres et touristes : +30 %', 'Pièces d’affaires : revenus +25 %', 'Trop chaud le jour : il faut des climatisations', `Du sable : il faut des fondations dès le ${PLACES.desert.foundations!.freeFloors + 1}e étage`, 'Cadres et familles en voiture : il faut des parkings'],
  },
  oldTown: {
    name: 'Vieille ville', about: 'Des palais ocre sous des siècles de poussière. On ne construit rien hors des murs.',
    perks: [`${PLACES.oldTown.outlines!.length} bâtiments de 4 à 14 étages`, 'Touristes et artistes : +30 %', 'Pièces de culture : revenus +25 %', 'Étages pleins de déblais : on déblaie avant de construire', 'Des trouvailles à céder, ou à garder près des commerces'],
  },
}
export const placePerks = (place: PlaceId, game: Strictness): string[] =>
  PLACE_TEXTS[place].perks.map((perk) => perk.replace('{streetNoiseUpTo}', String(rulesOf(game).streetNoiseUpTo)))
export const placeLock = (towers: number) => `S’ouvre après ${towers === 1 ? 'une tour terminée' : `${towers} tours terminées`}`
export const HARD_PLACE = 'Difficile'
/** « De nouveaux lieux s’ouvrent : désert et vieille ville. » */
export const newPlacesText = (places: readonly PlaceId[]) =>
  `${places.length === 1 ? 'Un nouveau lieu s’ouvre' : 'De nouveaux lieux s’ouvrent'} : ${enumerate(places.map((place) => PLACE_TEXTS[place].name.toLowerCase()))}.`

/** The choice before a new game, with what it changes. */
export const STRICTNESS_TEXTS = {
  relaxed: { name: 'Détendue', about: 'Les règles habituelles : une erreur se rattrape.' },
  demanding: { name: 'Exigeante', about: 'Les erreurs coûtent plus cher, et les lieux sont plus rudes.' },
}
/** At the top of the screen, then inside a list. */
export const DEMANDING_GAME = { name: 'Partie exigeante', short: 'exigeante' }
/** The golden mark on the card of a place. */
export const DEMANDING_MARK = 'Fini en exigeante'
export const RELAX_TEXTS = {
  name: 'Passer en partie détendue…',
  confirm: 'Confirmer : passer en détendue',
  about: `Les règles s’adoucissent aussitôt, ta dette reste. Tu ne pourras pas revenir en arrière, et cette partie ne donnera plus la marque « ${DEMANDING_MARK} ».`,
}

interface WeatherText {
  name: string
  short: string
  about: string
}
export function seasonText(season: Season, game: Strictness): WeatherText {
  if (season === 'high') return { name: 'Haute saison', short: 'Haute saison : touristes 20 % plus nombreux.', about: 'Les touristes viennent 20 % plus nombreux.' }
  const fewer = `${100 - rulesOf(game).lowSeasonPercent} % moins nombreux.`
  return { name: 'Basse saison', short: `Basse saison : touristes ${fewer}`, about: `Les touristes sont ${fewer}` }
}
/** « moitié moins de visiteurs », « 65 % de visiteurs en moins ». */
export function fewerVisitors(game: Strictness): string {
  const lost = 100 - rulesOf(game).stormVisitorsPercent
  return lost === 50 ? 'moitié moins de visiteurs' : `${lost} % de visiteurs en moins`
}
export function stormText(storm: 'coming' | 'now', game: Strictness): WeatherText {
  const fewer = fewerVisitors(game)
  const start = fewer[0].toUpperCase() + fewer.slice(1)
  if (storm === 'now') return { name: 'Tempête', short: `Tempête : ${fewer}.`, about: `${start}. Les occupants restent et dépensent deux fois plus sur place.` }
  return { name: 'Tempête demain', short: `Tempête demain : ${fewer}.`, about: `${start} demain. Les occupants resteront et dépenseront deux fois plus sur place.` }
}

export const loanText = (game: Strictness) => `Prêt de relance : revenir à ${formatMoney(rulesOf(game).loanTarget)}`
export const debtText = (debt: string, game: Strictness) => `Dette restante : ${debt} (${rulesOf(game).loanRepayPercent} % des revenus la remboursent).`

export const LEDGER_NAMES: Record<LedgerLine, string> = {
  rents: 'Loyers', hotel: 'Hôtel', clients: 'Clients', rewards: 'Récompenses', loan: 'Prêt', wages: 'Salaires', upkeep: 'Charges et réparations',
  construction: 'Travaux', repayment: 'Remboursement du prêt',
}
export const ESTABLISHMENT_NAMES: Record<string, string> = { offices: 'Bureaux', residence: 'Résidence', hotel: 'Hôtel', hostel: 'Auberge', studios: 'Ateliers' }

export const ERROR_TEXTS: Record<CommandError, string> = {
  'out-of-bounds': 'Hors du terrain.',
  'outside-walls': 'Hors des murs.',
  occupied: 'La place est déjà prise.',
  rubble: 'Déblaie d’abord.',
  'invalid-floor': 'Impossible à cet étage.',
  'invalid-shaft': 'Un ascenseur relie 2 étages au moins et 31 au plus, ou 46 pour un ascenseur de service.',
  'invalid-target': 'Impossible ici.',
  'too-many-shafts': 'Trop d’ascenseurs.',
  'too-many-rooms': 'Trop de pièces.',
  locked: 'Pas encore débloqué.',
  'needs-foundation': 'Le sable ne porte pas si haut : il faut une fondation.',
  'holds-tower': 'Cette fondation porte les étages du haut : démolis-les d’abord.',
  'not-enough-money': 'Pas assez d’argent.',
  'nothing-to-undo': 'Rien à défaire. On défait la dernière construction en pause, ou un ascenseur que tu viens d’étirer.',
  unavailable: 'Ce n’est pas possible maintenant.',
}
export const HALL_FLOOR_RULE = 'Un hall se place aux étages 0, 15, 30, 45…'
export const BASEMENT_RULE = 'En sous-sol seulement.'
export const ABOVE_RULE = 'Au-dessus du rez-de-chaussée seulement.'
export const GROUND_RULE = 'Jamais en sous-sol.'

export const CAUSE_NAMES: Record<MoodCause, string> = {
  wait: 'Attente à l’ascenseur', walk: 'Trop de marche', dirt: 'Saleté', noise: 'Bruit', highPrice: 'Prix élevé', lowPrice: 'Petit prix',
  shortTrips: 'Trajets courts', cafe: 'Café ou boulangerie', parking: 'Parking', highRoom: 'Chambre en hauteur',
  restaurant: 'Restaurant sur place', calm: 'Calme', garden: 'Jardin accessible', shop: 'Boutique ou grand magasin',
  workspace: 'Un lieu pour travailler', gallery: 'Galerie sur place', skyBar: 'Bar panoramique', show: 'Spectacles sur place',
  heat: 'Trop chaud', cool: 'Fraîcheur', seaView: 'Vue sur la mer', cleanAir: 'Air pur', rubble: 'Déblais à côté', find: 'Près d’une trouvaille', event: 'Promesse tenue', trouble: 'Panne ou incident', full: 'Complet', reception: 'Attente à l’accueil', strike: 'Grève du personnel', service: 'Service', neutral: 'Rien à signaler',
}

/** {minutes} is replaced by the longest wait of the day. */
export const REVIEW_TEXTS: Record<MoodCause, [string, string, ...string[]]> = {
  wait: ['{minutes} minutes devant l’ascenseur. J’ai eu le temps de lire un roman.', '{minutes} minutes d’attente, on aurait pu monter à pied.', 'L’ascenseur ? {minutes} minutes. Plus jamais.'],
  walk: ['Trop de couloirs, j’ai fait mon sport du mois.', 'Il faut traverser tout le bâtiment à chaque fois.'],
  dirt: ['La poussière avait l’air plus installée que moi.', 'Personne ne passe donc le balai ici ?', 'C’était sale, et on ne pouvait pas le rater.'],
  noise: ['Ici, on entend vivre tous les voisins, hélas.', 'Impossible de s’entendre penser.', 'Prévoyez des bouchons pour les oreilles.'],
  highPrice: ['Correct, mais on paie surtout la façade.', 'À ce tarif, j’attendais des dorures.'],
  lowPrice: ['Une vraie bonne affaire !', 'À ce prix-là, je reviens les yeux fermés.'],
  shortTrips: ['Tout est à deux minutes, un bonheur.', 'Jamais loin, jamais longtemps. J’adore.'],
  cafe: ['Un café chaud juste à côté, ça change la vie.', 'Un expresso à deux étages, que demander de plus ?'],
  parking: ['Ma place de parking au sous-sol : le luxe.', 'Garé en deux minutes, là-haut en cinq.'],
  highRoom: ['Quelle vue ! On voit toute la ville.', 'Réveil au-dessus des toits, magique.'],
  restaurant: ['Dîner à deux pas de sa chambre, parfait.', 'Le restaurant à lui seul vaut le détour.'],
  calm: ['Un calme incroyable pour un lieu aussi vivant.', 'On n’entend que les oiseaux. Enfin, presque.'],
  garden: ['Le jardin est mon coin préféré.', 'Un jardin à l’intérieur, il fallait y penser.'],
  shop: ['Tout ce qu’il faut en bas de chez soi.', "Je descends pour une ampoule, je remonte avec trois sacs."],
  workspace: ['Une table, une prise, du silence : mes partiels sont sauvés.', 'Enfin un endroit où travailler sans mon colocataire.'],
  gallery: ['Une galerie à deux pas, et je crée deux fois plus.', 'Je croise des tableaux en allant chercher mon courrier.'],
  skyBar: ['Un verre là-haut au coucher du soleil, et tout va mieux.', 'Le bar vaut le voyage à lui seul.'],
  show: ["Au spectacle en pantoufles, ou presque.", 'Trois rappels hier soir. Et mon lit à dix étages.'],
  heat: [
    'J’ai fondu avant d’avoir fini ma phrase.', 'Il fait plus chaud dedans que dehors, et dehors c’est le désert.', 'J’ai demandé un verre d’eau. Puis la carafe. Puis la sortie.',
    'Mes chaussures ont collé au sol, je crois.', 'On se croirait dans un four, l’odeur du pain en moins.', 'Un éventail à l’entrée, ce serait un début.',
  ],
  cool: ['Dehors, on cuit. Ici, j’ai gardé mon gilet.', 'De l’air frais en plein désert : je ne bouge plus.', 'Enfin un endroit où le chocolat reste en tablette.'],
  seaView: ['La mer au réveil. Je ne veux plus partir.', 'J’ai compté les voiliers depuis mon lit.'],
  cleanAir: ['Cet air ! J’ai dix ans de moins.', 'On respire, enfin.'],
  rubble: ['Derrière la cloison, un tas de gravats. J’ai de la poussière jusque dans le café.', 'Vivre à côté d’un chantier qui n’avance pas, quelle aventure.', 'Un caillou a roulé jusqu’à mes pieds. Il se plaît ici, lui.'],
  find: ['Un morceau d’histoire à mon étage. J’ai pris douze photos.', 'Trois siècles sur un mur, et personne pour me presser.', 'On vient pour le lieu, on reste pour les vieilles pierres.'],
  trouble: ['Encore un contretemps, et personne pour l’expliquer.', 'Journée agitée. On fera mieux demain, paraît-il.'],
  full: ['Complet. Je suis reparti comme je suis venu.', 'Pas une place de libre. Un deuxième, ce serait trop demander ?'],
  reception: ['Une demi-heure à l’accueil. Je connais le tapis par cœur.', 'La file de l’accueil sortait du bâtiment. Moi aussi, du coup.'],
  strike: ['Des pancartes dans le hall, et personne à son poste.', 'Ils ont sûrement raison, mais je suis venu pour rien.'],
  service: ['Accueilli avec un soupir. Un très long soupir.', 'Le personnel avait l’air plus fatigué que moi.'],
  event: ['La direction écoute ses habitants, ça se sent.', 'Ils avaient promis, ils ont tenu parole.'],
  neutral: ['Rien à redire, rien à applaudir.', 'Un endroit comme un autre.'],
}

/** Of a team in good spirits. */
export const GOOD_SERVICE_TEXTS = ['Accueilli avec le sourire, et un vrai.', 'Une équipe adorable, ça change tout.']
/** Of somebody who came by car, for nothing. */
export const NO_PARKING_TEXTS = ['Pas une place au sous-sol. Ma voiture cuit au soleil, et moi avec.', 'Trois tours du parking, puis trois tours de la dune. Et je suis en retard.']
/** Added to a rather good review: what this person noticed, never what to do about it. */
export const REGRET_TEXTS: Partial<Record<MoodCause, string>> = {
  wait: 'Mais l’ascenseur se fait désirer.', walk: 'Mais que de couloirs !', dirt: 'Mais mes doigts ont laissé des traces partout.', noise: 'Mais quel vacarme, par moments.',
  highPrice: 'Mais mon portefeuille s’en souvient.', heat: 'Mais quelle chaleur !', lowPrice: 'Mais ce n’est pas donné.', shortTrips: 'Mais quel voyage pour venir jusqu’ici.',
  cafe: 'Mais j’ai cherché un café en vain.', restaurant: 'Mais il a fallu sortir pour dîner.', parking: 'Mais j’ai tourné une heure pour me garer.', highRoom: 'Mais ma fenêtre donnait sur le mur d’en face.',
  calm: 'Mais on n’y est jamais vraiment tranquille.', garden: 'Mais pas un brin de verdure.', shop: 'Mais pas une vitrine à regarder.', workspace: 'Mais nulle part où ouvrir mes cahiers.',
  gallery: 'Mais nulle part où accrocher mes toiles.', skyBar: 'Mais où voir le soleil se coucher ?', show: 'Mais les soirées sont longues, sans spectacle.',
  rubble: 'Mais il reste des gravats juste à côté.', trouble: 'Mais tout ne marchait pas.', reception: 'Mais la file à l’accueil n’avançait pas.', strike: 'Mais il y avait des pancartes dans le hall.', service: 'Mais le personnel avait la tête ailleurs.',
}
/** What people inside look for: « Ils cherchent : un café, où se garer. » */
const SOUGHT_NAMES: Record<Sought, string> = {
  cafe: 'un café', restaurant: 'un restaurant', garden: 'un jardin', shop: 'une boutique', workspace: 'où travailler', gallery: 'une galerie', skyBar: 'un bar avec vue', show: 'une salle de spectacle',
  shortTrips: 'des trajets courts', parking: 'où se garer', highRoom: 'une chambre en hauteur', calm: 'du calme', lowPrice: 'un petit prix',
}
export const missingText = (missing: readonly Sought[]) => `Ils cherchent : ${missing.map((sought) => SOUGHT_NAMES[sought]).join(', ')}.`
/** From the best to the worst. */
const TEAM_MOODS: [number, string][] = [[MORALE.start + MOOD.service.max * MOOD.service.moralePerPoint, 'Excellent'], [60, 'Bon'], [50, 'Moyen'], [MORALE.angry, 'Pas très bon']]
export const teamMoodText = (morale: number) => TEAM_MOODS.find(([from]) => morale >= from)?.[1] ?? 'Mauvais'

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

export function conditionText({ name, value, goal, isDone, public: audience, room }: Condition, hasSeveralBuildings = false): ConditionText {
  const group = audience ? PUBLIC_NAMES[audience] : ''
  const quantity = (unit = '') => ({ value: formatCount(Math.floor(value)), goal: isDone ? `il en fallait ${formatCount(goal)}` : `sur ${formatCount(goal)}${unit}` })
  const threshold = (format: (amount: number) => string) => ({ value: format(value), goal: `il faut ${format(goal)}` })
  const presence = { goal: value > 0 ? 'en place' : 'à construire' }
  switch (name) {
    case 'population':
      return { label: 'Population', ...quantity(), about: 'Habitants, cadres, artistes, clients d’hôtel et un quart des visiteurs, en moyenne sur 3 jours' }
    case 'reputation':
      return { label: 'Réputation', ...threshold(formatRating), about: 'Moyenne des notes, pondérée par la fréquentation des 3 derniers jours' }
    case 'security':
      return { label: 'Poste de sécurité', ...presence, about: 'Un poste de sécurité accessible' }
    case 'maintenance':
      return { label: 'Cabines entretenues', ...quantity(), about: '1 local technique pour 10 cabines' }
    case 'staffMorale':
      return { label: 'Moral du personnel', ...threshold((morale) => formatCount(Math.floor(morale))), about: 'Moyenne de tous tes employés, sur 100' }
    case 'floors':
      return { label: 'Étages occupés', ...quantity(), about: `Étages au-dessus du sol avec au moins une pièce utilisée${hasSeveralBuildings ? ', tous bâtiments additionnés' : ''}` }
    case 'people':
      return { label: group, ...quantity(), about: `${group} qui vivent ou travaillent chez toi` }
    case 'mood':
      return { label: `Humeur, ${group.toLowerCase()}`, ...threshold((mood) => formatCount(Math.floor(mood))), about: `Humeur moyenne sur 100 : ${group.toLowerCase()} qui vivent ou travaillent chez toi` }
    case 'hotelGuests':
      return { label: 'Clients d’hôtel', ...quantity(), about: 'Nuits d’hôtel vendues sur les 3 derniers jours' }
    case 'hotelRating':
      return { label: 'Note de l’hôtel', ...threshold(formatRating), about: 'Toutes les chambres, sauf les auberges' }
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

const FEAT_TEXTS: Record<FeatRoom, { goal: string; done: string }> = {
  cinema: {
    goal: `loger ${FEATS.cinema.goal} étudiants ou membres de familles, auberges et chambres familiales comprises`,
    done: `${FEATS.cinema.goal} étudiants ou membres de familles logent chez toi.`,
  },
  pool: {
    goal: `loger ${FEATS.pool.goal} retraités ou membres de familles, chambres familiales comprises`,
    done: `${FEATS.pool.goal} retraités ou membres de familles logent chez toi.`,
  },
  departmentStore: {
    goal: `servir ${formatCount(FEATS.departmentStore.goal)} clients dans tes boutiques en une journée`,
    done: `Tes boutiques ont servi ${formatCount(FEATS.departmentStore.goal)} clients en une journée.`,
  },
  museum: {
    goal: `satisfaire ${FEATS.museum.goal} demandes à partir de la ${ROOMS.museum.star}e étoile`,
    done: `Tu as satisfait ${FEATS.museum.goal} demandes depuis ta ${ROOMS.museum.star}e étoile.`,
  },
}
/** What opens a great place, in its description. */
export const featText = (room: FeatRoom) => `Exploit, compté à minuit : ${FEAT_TEXTS[room].goal}.`
/** In the card of the feat, beside the place that it opens. */
export const featDoneText = (room: FeatRoom) => FEAT_TEXTS[room].done
export const FEAT_DONE = 'Exploit réussi'
/** Before the list, in the card of a star and of a feat. */
export const openingsTitle = (count: number) => (count > 1 ? 'S’ouvrent maintenant' : 'S’ouvre maintenant')
/** « Exploit : 52 sur 100 », on its card. */
export const featProgressText = ({ value, goal }: { value: number; goal: number }) => `Exploit : ${formatCount(Math.min(value, goal))} sur ${formatCount(goal)}`
export const formatMinutes = (minutes: number) => minutes.toFixed(1).replace('.', ',')
export const formatFloor = (floor: number) => (floor < 0 ? `−${-floor}` : String(floor))
export const floorName = (floor: number) => (floor === 0 ? 'Rez-de-chaussée' : floor < 0 ? `Sous-sol ${-floor}` : `Étage ${floor}`)
/** Of a room: « Étages 4 et 5 », « Rez-de-chaussée et étage 1 », « Étages 70 à 72 », « Sous-sols 4 et 3 ». */
export function floorsName(bottom: number, top: number): string {
  if (top <= bottom) return floorName(bottom)
  if (bottom < 0 && top >= 0) return `${floorName(bottom)} ${top === bottom + 1 ? 'et' : 'à'} ${floorName(top).toLowerCase()}`
  if (bottom < 0) return `Sous-sols ${-bottom} ${top === bottom + 1 ? 'et' : 'à'} ${-top}`
  if (top === bottom + 1) return bottom === 0 ? 'Rez-de-chaussée et étage 1' : `Étages ${bottom} et ${top}`
  return `${bottom === 0 ? 'Rez-de-chaussée à étage' : `Étages ${bottom} à`} ${top}`
}
/** « l’étage 5 », « le rez-de-chaussée », « le sous-sol 2 », then the same after « à » and « de ». */
export const theFloor = (floor: number) => (floor > 0 ? `l’étage ${floor}` : `le ${floorName(floor).toLowerCase()}`)
export const atFloor = (floor: number) => (floor > 0 ? `à l’étage ${floor}` : `au ${floorName(floor).toLowerCase()}`)
export const ofFloor = (floor: number) => (floor > 0 ? `de l’étage ${floor}` : `du ${floorName(floor).toLowerCase()}`)
/** « 5 h 30 », from 5.5. */
export function formatHour(hour: number): string {
  const minutes = Math.round((hour % 1) * 60)
  return `${Math.floor(hour)}${NO_BREAK_SPACE}h${minutes === 0 ? '' : `${NO_BREAK_SPACE}${String(minutes).padStart(2, '0')}`}`
}
/** The day of a date, seen from today. */
export const dayWord = (days: number) => ['aujourd’hui', 'demain', 'après-demain'][days] ?? `dans ${days} jours`
/** « 15 h, 18 h et 21 h ». */
const enumerate = (words: string[]) => [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' et ')
/** plural(3, 'pièce') gives « 3 pièces »; French uses the singular below 2. */
export const plural = (count: number, singular: string, many = `${singular}s`) => `${formatCount(count)}${NO_BREAK_SPACE}${count < 2 ? singular : many}`
