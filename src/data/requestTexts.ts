import type { RequestTemplate } from '../sim/requestTypes.ts'
import { atFloor, floorName, ofFloor, theFloor } from './texts.ts'

interface RequestText {
  title: string
  /** {amount}, {rating}, {room}, {public}, {people}, {when}, {stopped}, {floor}, {theFloor}, {atFloor} and {ofFloor} are replaced by the details of the request. */
  body: string
  accept?: string
  decline?: string
}

export const REQUEST_TEXTS: Record<RequestTemplate, RequestText> = {
  cafeNearOffices: { title: 'Un café tout près', body: "Les bureaux {ofFloor} veulent un café à {amount} étages au plus." },
  shorterWait: { title: 'Moins de queue', body: 'Ramène l’attente moyenne des ascenseurs à {amount} min ou moins sur une journée.' },
  moreParking: { title: 'Où se garer ?', body: 'On tourne en rond tous les matins. Il faudrait {amount} parkings en tout.' },
  moreDesks: { title: 'Plus une table libre', body: "Le coworking déborde. Il en faudrait {amount} en tout." },
  highHotelRoom: { title: 'Une chambre avec vue', body: 'Il nous faut une chambre d’hôtel à l’étage {amount} ou plus haut.' },
  smallPrices: { title: 'Un geste commercial', body: 'Essaie le prix bas jusqu’à demain : {room}, {floor}.' },
  restaurantNearHotel: { title: 'Dîner sans traverser la tour', body: "Un restaurant à {amount} étages au plus des chambres {ofFloor}, ce serait parfait." },
  moreShops: { title: 'Des souvenirs à rapporter', body: 'Nos valises sont encore vides. Il faudrait {amount} boutiques en tout, grands magasins compris.' },
  departmentStore: { title: 'Tout sous le même toit', body: 'Des souvenirs, des chapeaux, des parfums… On viendrait de loin pour un grand magasin.' },
  betterHotel: { title: 'Un hôtel à la hauteur', body: 'On viendrait plus souvent si l’hôtel atteignait {rating} de moyenne.' },
  gardenNearHomes: { title: 'Un peu de verdure', body: "Un jardin à {amount} étages au plus {ofFloor} ferait des heureux." },
  oneMoreGallery: { title: 'On a déjà tout vu', body: 'Trois fois la même exposition, ça suffit. Il faudrait {amount} galeries en tout.' },
  moreCare: { title: 'Prendre rendez-vous', body: 'Quinze jours d’attente pour une ordonnance ! Il faudrait {amount} cabinets de médecin en tout.' },
  cleanTower: { title: 'Grand ménage', body: 'Il reste des pièces sales. On aimerait n’en voir plus aucune.' },
  cheapFlat: { title: 'Fin de mois difficile', body: 'Un loyer bas jusqu’à demain pour l’appartement {ofFloor}, et on tient bon.' },
  cafeNearFlats: { title: 'Réviser au café', body: 'Un café à {amount} étages au plus {ofFloor}. Notre plante verte n’aide pas à réviser.' },
  studyRoom: { title: 'Le silence est complet', body: 'Et la salle aussi. Il faudrait {amount} médiathèques en tout.' },
  cinemaNight: { title: 'Une toile ce soir ?', body: 'Un cinéma dans la tour, et on ne raterait plus une seule sortie.' },
  bakeryNearFlats: { title: 'Des croissants, vite', body: 'Une boulangerie à {amount} étages au plus {ofFloor}, et les enfants se lèveraient tout seuls.' },
  shopNearFlats: { title: 'Plus de couches !', body: "Une boutique à {amount} étages au plus {ofFloor} nous sauverait la soirée." },
  playGarden: { title: 'De la place pour jouer', body: 'Les enfants courent dans les couloirs. Il faudrait {amount} jardins en tout.' },
  familyParking: { title: 'Deux poussettes, un coffre', body: 'Les voitures familiales prennent de la place. Il faudrait {amount} parkings en tout.' },
  cheapStudio: { title: 'Vaches maigres', body: 'Un loyer bas jusqu’à demain pour l’atelier {ofFloor}. On te paiera en tableaux.' },
  galleryNearStudios: { title: 'Montrer notre travail', body: "Une galerie à {amount} étages au plus des ateliers {ofFloor}. Les toiles sont lourdes." },
  coolHotel: { title: 'Une chambre au frais', body: 'On a marché toute la journée sous le soleil. Rafraîchis d’abord les chambres, jusqu’à 100 % : ton choix compte au prochain lever du soleil, et pour toute la journée.' },
  coolHomes: { title: 'Un après-midi supportable', body: 'À nos âges, la chaleur ne pardonne pas. Rafraîchis d’abord les logements, jusqu’à 100 % : ton choix compte au prochain lever du soleil, et pour toute la journée.' },

  executiveCafe: { title: 'La pause en cinq minutes', body: 'Tous les cadres rêvent d’un café à {amount} étages au plus {ofFloor}.' },
  executiveWait: { title: 'Des matins sans file', body: 'Tous les cadres espèrent {amount} min d’attente moyenne, ou moins.' },
  touristView: { title: 'Toujours plus haut', body: 'Les touristes rêvent d’une chambre à l’étage {amount} ou plus haut.' },
  touristTable: { title: 'Une bonne table', body: 'Les touristes rêvent d’un restaurant à {amount} étages au plus des chambres {ofFloor}.' },
  retireeGarden: { title: 'Un banc au soleil', body: 'Les retraités rêvent d’un jardin à {amount} étages au plus {ofFloor}.' },
  retireeShow: { title: 'Une sortie le soir', body: 'Les retraités rêvent de {amount} salles de spectacle en tout.' },
  studentPrice: { title: 'Un coup de pouce', body: 'Les étudiants espèrent un prix bas jusqu’à demain : {room}, {floor}.' },
  studentWork: { title: 'Un vrai bureau', body: 'Les étudiants rêvent d’un coworking à {amount} étages au plus {ofFloor}.' },
  familyGarden: { title: 'Dehors, mais dedans', body: 'Les familles rêvent d’un jardin à {amount} étages au plus {ofFloor}.' },
  familyShop: { title: 'Les courses en chaussons', body: 'Les familles rêvent d’une boutique à {amount} étages au plus {ofFloor}.' },
  artistGarden: { title: 'De la lumière et des feuilles', body: 'Les artistes rêvent d’un jardin à {amount} étages au plus {ofFloor}.' },
  artistCafe: { title: 'Refaire le monde', body: 'Les artistes rêvent d’un café à {amount} étages au plus {ofFloor}.' },

  brokenCar: { title: 'Panne d’ascenseur', body: 'Une cabine est bloquée. Elle ne repart qu’une fois réparée.' },
  waterLeak: { title: 'Fuite d’eau', body: '{room}, {floor} : l’eau coule jusque dans le couloir. La pièce ferme jusqu’à la réparation.' },
  powerCut: { title: 'Coupure de courant', body: 'Plus une lampe {atFloor}. Tout y est fermé jusqu’à la réparation.' },
  noiseComplaint: { title: 'Tapage', body: 'À force de bruit, une dispute a éclaté : {theFloor} entier s’en plaint.' },
  lateDelivery: { title: 'Livraison en retard', body: "{room}, {floor} : les rayons sont vides. La pièce rouvre au passage du camion." },
  inspection: { title: 'Inspection d’hygiène', body: '{room}, {floor} : la cuisine était sale. La pièce ferme jusqu’au passage d’un agent d’entretien.' },
  crowd: { title: 'Affluence imprévue', body: 'Hier, la file à l’accueil a fait parler d’elle : {amount} curieux arrivent {atFloor}. Tout le monde râle.' },
  lostItem: { title: 'Objet perdu', body: 'Le chat de la tour a disparu. {public} : le moral est en berne.' },

  strikeNotice: { title: 'Préavis de grève', body: 'Les {people} s’arrêtent {when}, pour 3 jours. {stopped}' },
  strike: { title: 'Grève', body: 'Les {people} ont cessé le travail. {stopped}' },

  filmShoot: { title: 'Tournage de film', body: "Une équipe veut tourner un jour {atFloor}. Elle paie bien, mais fait du bruit.", accept: 'Accepter', decline: 'Refuser' },
  congress: { title: 'Congrès', body: "{amount} cadres viendraient demain matin {atFloor}, le plus haut occupé. Attention aux ascenseurs.", accept: 'Accepter', decline: 'Refuser' },
  sportsTeam: { title: 'Équipe en stage', body: 'Une équipe de rugby veut dormir ici. Les chambres et les restaurants se rempliront, {theFloor} ne dormira pas.', accept: 'Accepter', decline: 'Refuser' },
  exhibition: { title: 'Exposition itinérante', body: "{amount} artistes viendraient demain matin accrocher leurs œuvres {atFloor}. Les cafés en profiteront.", accept: 'Accepter', decline: 'Refuser' },
  schoolTrip: { title: 'Sortie scolaire', body: "{amount} élèves visiteraient {theFloor} demain matin, tous à la fois.", accept: 'Accepter', decline: 'Refuser' },
  fashionShow: { title: 'Défilé de mode', body: "Un créateur veut défiler {atFloor}. Les boutiques seront pleines, les voisins un peu moins ravis.", accept: 'Accepter', decline: 'Refuser' },
  tasting: { title: 'Dégustation', body: "{amount} gourmets viendraient demain matin {atFloor}. Les restaurants et les cafés se rempliront.", accept: 'Accepter', decline: 'Refuser' },
  familyDay: { title: 'Fête des familles', body: "{amount} parents et enfants viendraient demain matin {atFloor}. Prévois de la patience.", accept: 'Accepter', decline: 'Refuser' },

  malik1: { title: 'Un bureau pour ma start-up', body: 'Je lance ma boîte ! Il me faut un bureau occupé à l’étage {amount} ou plus haut.' },
  malik2: { title: 'L’équipe a besoin de café', body: "On code mieux avec un café à {amount} étages au plus {ofFloor}." },
  malik3: { title: 'Une vraie entreprise', body: 'On recrute ! Fais travailler {amount} cadres dans la tour et ma réussite sera la tienne.' },
  ines1: { title: 'Mes partiels approchent', body: "Chez moi, le voisin joue de la trompette. Un café à {amount} étages au plus {ofFloor}, et je révise." },
  ines2: { title: 'Une table, une lampe', body: 'Le café, c’est bien, mais il faut consommer. Ouvre un coworking ou une médiathèque.' },
  ines3: { title: 'Mon premier emploi', body: 'J’ai mon diplôme ! Si {amount} cadres travaillent ici, l’un d’eux voudra bien m’embaucher.' },
  bruno1: { title: 'Je commence au comptoir', body: 'Un chef débute toujours derrière un bar. Donne-moi {amount} cafés, je m’occupe du reste.' },
  bruno2: { title: 'Aux fourneaux', body: 'Mes tartes sont prêtes pour la grande salle. Il me faut {amount} restaurants.' },
  bruno3: { title: 'La grande table', body: 'Je veux un restaurant noté {rating}. Des couverts propres, pas de bruit de plomberie, et du beurre.' },
  tanaka1: { title: 'Premier voyage', body: 'Nous venons de loin pour la vue. Une chambre à l’étage {amount} ou plus haut, s’il te plaît.' },
  tanaka2: { title: 'Deuxième voyage', body: "Nous sommes revenus ! Cette fois, un restaurant à {amount} étages au plus {ofFloor}." },
  tanaka3: { title: 'Troisième voyage', body: 'Nous amenons toute la famille. L’hôtel aura bien {rating} de moyenne d’ici là ?' },
  salome1: { title: 'Du marbre dans l’ascenseur', body: "Je cherche un atelier et des voisins qui ne craignent pas la poussière. {amount} ateliers, ce serait une vraie colonie." },
  salome2: { title: 'Un modèle vivant', body: "Je sculpte des arbres, mais de mémoire. Un jardin à {amount} étages au plus {ofFloor}, et ils auront des feuilles." },
  salome3: { title: 'Ma première exposition', body: 'Douze statues et nulle part où les montrer. Ouvre une galerie !' },
  lopes1: { title: 'On cherche un toit', body: 'Deux enfants, un hamster, un piano. On viendra dès que {amount} personnes vivront ici en famille.' },
  lopes2: { title: 'Et bientôt trois', body: "Un bébé arrive ! Une boutique à {amount} étages au plus {ofFloor} nous changerait la vie." },
  lopes3: { title: 'On reste', body: "Les enfants veulent des copains. {amount} personnes en famille dans la tour, et on ne part plus jamais." },
  viktor1: { title: 'Une visite de courtoisie', body: "Je note les hôtels depuis trente ans. Le vôtre a-t-il au moins {rating} ? Nous verrons cela." },
  viktor2: { title: 'Le doigt sur la plinthe', body: 'J’inspecte la poussière. Pas une pièce sale dans toute la tour, je vous prie.' },
  viktor3: { title: 'Un client anonyme', body: 'Quelqu’un dormira ici incognito. Avec une fausse moustache. L’hôtel devra valoir {rating}.' },
  colette1: { title: 'Retrouver mon souffle', body: 'Ma voix a besoin d’air. Un jardin à {amount} étages au plus {ofFloor}, et je reprends mes gammes.' },
  colette2: { title: 'Un public', body: 'Je chanterais bien pour quelques amis. {amount} retraités dans la tour, c’est un bon début.' },
  colette3: { title: 'Une dernière fois', body: 'La robe est repassée. Il ne manque qu’une salle de spectacle.' },
  nour1: { title: 'Montre-moi tes câbles', body: 'Je répare des ascenseurs depuis l’enfance. Installe un local technique, et je m’occupe du graissage.' },
  nour2: { title: 'Premiers réglages', body: 'Avec de bons réglages, on descendrait à {amount} min d’attente moyenne. On essaie ?' },
  nour3: { title: 'L’ascenseur parfait', body: '{amount} min d’attente moyenne sur une journée. Après ça, je peux prendre ma retraite. À 34 ans.' },
}

/** The body of a request with its details, and « 1 boutique » rather than « 1 boutiques ». */
export function requestBody(template: RequestTemplate, { floor, ...details }: { floor: number } & Record<'amount' | 'rating' | 'room' | 'public' | 'people' | 'when' | 'stopped', string>): string {
  const words: Record<string, string> = { ...details, floor: floorName(floor).toLowerCase(), theFloor: theFloor(floor), atFloor: atFloor(floor), ofFloor: ofFloor(floor) }
  const text = REQUEST_TEXTS[template].body.replace(/\{(\w+)\}/g, (_, name: string) => words[name])
  const singular = text.replace(/(^|\s)1 (\p{L}+)s(?!\p{L})/gu, (_, before: string, noun: string) => `${before}1 ${noun}`)
  return singular.charAt(0).toUpperCase() + singular.slice(1)
}
