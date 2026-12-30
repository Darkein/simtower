import { expect, test } from 'vitest'
import { BAKERY_TEXTS, CLEAR_FIRST, GUIDE_TEXTS, GUIDE_WORDS, NOVELTY_TEXTS, STAR_ADVICE, STRANDED_TEXTS } from '../src/data/guideTexts.ts'
import { REQUEST_TEXTS, requestBody } from '../src/data/requestTexts.ts'
import { CAUSE_NAMES, CONTRACTOR_TEXTS, HALL_ABOUT, POLICY_TEXTS, PROJECT_ENDINGS, REGRET_TEXTS, RELAX_TEXTS, REVIEW_TEXTS, ROOM_TEXTS, STAIRS_TEXTS, TRADE_TEXTS, VOCATION_RULE, conditionText, entryText, floorsName, formatHour, newPayText, peaceText, resignedText, showsText } from '../src/data/texts.ts'
import type { RequestTemplate } from '../src/sim/requestTypes.ts'

const details = { floor: 12, amount: '1', rating: '4,2', room: 'café', public: 'touristes', people: 'serveurs', when: 'après-demain à 6 h', stopped: 'Cafés, restaurants et bars fermés.' }

test('a quantity of one is followed by a singular', () => {
  expect(requestBody('moreShops', details)).toContain('Il faudrait 1 boutique en tout, grands magasins compris.')
  expect(requestBody('retireeShow', details)).toContain('1 salle de spectacle en tout.')
  expect(requestBody('cafeNearOffices', details)).toBe('Les bureaux de l’étage 12 veulent un café à 1 étage au plus.')
  expect(requestBody('moreCare', details)).toContain('Il faudrait 1 cabinet de médecin en tout.')
  expect(requestBody('moreShops', { ...details, amount: '21' })).toContain('21 boutiques')
})

test('the floors of a tall room are named together', () => {
  expect([floorsName(4, 4), floorsName(4, 5), floorsName(0, 1), floorsName(70, 72), floorsName(-2, -1)]).toEqual(['Étage 4', 'Étages 4 et 5', 'Rez-de-chaussée et étage 1', 'Étages 70 à 72', 'Sous-sols 2 et 1'])
  expect([4, 0, -2].map(entryText)).toEqual(['On entre par l’étage 4 : c’est lui qu’il faut desservir.', 'On entre par le rez-de-chaussée.', 'On entre par le sous-sol 2 : c’est lui qu’il faut desservir.'])
})

test('a show is named by the hour of its start', () => {
  expect(showsText([[14, 15], [17, 18.5], [20, 21]]).replace(/\u00a0/g, ' ')).toBe('Séances à 15 h, 18 h 30 et 21 h.')
})

test('what stops during a strike keeps its place after a colon', () => {
  for (const { stopped } of Object.values(TRADE_TEXTS)) expect(stopped).not.toContain(' : ')
})

test('the ground floor and the basements have their own words', () => {
  const crowd = (floor: number) => requestBody('crowd', { ...details, amount: '60', floor })
  expect(crowd(5)).toContain('60 curieux arrivent à l’étage 5.')
  expect(crowd(0)).toContain('60 curieux arrivent au rez-de-chaussée.')
  expect(requestBody('lateDelivery', { ...details, room: 'boutique', floor: -2 })).toContain('Boutique, sous-sol 2 : les rayons')
})

test('every request text is complete once filled', () => {
  for (const template of Object.keys(REQUEST_TEXTS) as RequestTemplate[]) {
    const body = requestBody(template, details)
    expect(body).not.toMatch(/[{}]/)
    expect(body).not.toMatch(/(^|\s)1 \p{L}+s(?!\p{L})/u)
  }
})

test('the hours of the shifts are written in French', () => {
  expect([5.5, 14, 19.5, 17 + 5 / 60].map((hour) => formatHour(hour).replace(/\u00a0/g, ' '))).toEqual(['5 h 30', '14 h', '19 h 30', '17 h 05'])
})

test('the staff is counted in words, in one notice for all the trades', () => {
  const plain = (text: string) => text.replace(/\u00a0/g, ' ')
  expect(plain(resignedText([{ trade: 'service', count: 3 }, { trade: 'technical', count: 1 }]))).toBe('Démissions : 3 serveurs, 1 technicien.')
  const oneByOne = [{ trade: 'cleaning', count: 1 }, { trade: 'cleaning', count: 1 }, { trade: 'service', count: 1 }] as const
  expect(plain(resignedText([...oneByOne]))).toBe('Démissions : 2 agents d’entretien, 1 serveur.')
  expect(plain(peaceText({ trade: 'service', wasStrike: true, left: 4 }))).toBe('Fin de la grève des serveurs, 4 démissions.')
  expect(peaceText({ trade: 'cleaning', wasStrike: false, left: 0 })).toBe('Préavis levé : les agents d’entretien restent au travail.')
})

test('the price of the contractor never announces more than its limit', () => {
  expect(CONTRACTOR_TEXTS.dearer(1)).toContain('prix +50 %')
  expect(CONTRACTOR_TEXTS.dearer(20)).toContain('prix +900 %')
})

test('the hall says what it is for, and what a queue costs', () => {
  expect(HALL_ABOUT.ground).toMatch(/^Visiteurs et clients d’hôtel sont reçus ici avant de monter\./)
  expect(HALL_ABOUT.ground).toContain('ils se fâchent après 5 min et repartent après 30 min.')
})

test('a new pay says when it starts', () => {
  expect(newPayText(true)).toBe('Dès demain à 6\u00a0h')
  expect(newPayText(false)).toBe('Dès 6\u00a0h')
})

test('the staff of the tower is not promised in the population', () => {
  expect(conditionText({ name: 'population', value: 0, goal: 150, isDone: false }).about).not.toContain('employés')
})

test('no text read in every place says « la tour »: some have several buildings', () => {
  // The heat, the cold and the foundations are only told where there is a single one.
  const { heat: _heat, basement: _basement, ...notes } = NOVELTY_TEXTS
  const { cooling: _cooling, foundation: _foundation, ...rooms } = ROOM_TEXTS
  const texts = {
    GUIDE_TEXTS, GUIDE_WORDS, STAR_ADVICE, STRANDED_TEXTS, CLEAR_FIRST, BAKERY_TEXTS, REQUEST_TEXTS, CAUSE_NAMES, REVIEW_TEXTS, REGRET_TEXTS, POLICY_TEXTS, PROJECT_ENDINGS, VOCATION_RULE, HALL_ABOUT, STAIRS_TEXTS, notes, rooms,
    relax: [RELAX_TEXTS.name, RELAX_TEXTS.confirm, RELAX_TEXTS.about],
    conditions: (['population', 'floors', 'people', 'mood'] as const).map((name) => conditionText({ name, value: 0, goal: 1, isDone: false, public: 'artist' })),
  }
  for (const [name, text] of Object.entries(texts)) expect(JSON.stringify(text).match(/.{0,40}(?<!\p{L})tours?(?!\p{L}).{0,20}/iu), name).toBeNull()
})

test('the floors of several buildings are added up', () => {
  const floors = { name: 'floors', value: 12, goal: 20, isDone: false } as const
  expect(conditionText(floors, true).about).toContain('tous bâtiments additionnés')
  expect(conditionText(floors).about).not.toContain('bâtiments')
})
