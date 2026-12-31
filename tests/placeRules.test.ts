import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PLACES, PLACE_IDS, SUN_HOURS, hasRoomType, type Place, type PlaceId } from '../src/data/places.ts'
import { newPlacesText } from '../src/data/texts.ts'
import { Game } from '../src/game.ts'
import type { ViewApi } from '../src/render/viewApi.ts'
import { sunCourse } from '../src/render/places/scenery.ts'
import { isUnlocked } from '../src/sim/progress.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import type { SavedGame } from '../src/storage/saves.ts'
import { settings } from '../src/storage/settings.ts'
import { useBuildItems } from '../src/ui/building.ts'
import LedgerTable from '../src/ui/content/LedgerTable.vue'
import PlaceCard from '../src/ui/content/PlaceCard.vue'
import RelaxRow from '../src/ui/content/RelaxRow.vue'
import StrictnessChoice from '../src/ui/content/StrictnessChoice.vue'
import { provideUi } from '../src/ui/context.ts'
import TitleScreen from '../src/ui/desktop/TitleScreen.vue'
import TopBar from '../src/ui/desktop/TopBar.vue'
import { useGuide } from '../src/ui/guide/guide.ts'
import { useOpening } from '../src/ui/opening.ts'
import PhoneHeader from '../src/ui/phone/PhoneHeader.vue'
import PhoneTitle from '../src/ui/phone/PhoneTitle.vue'
import { describeSave } from '../src/ui/saves.ts'
import type { GameStatus } from '../src/worker/protocol.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'

const preview = vi.hoisted(() => ({ isOn: false }))
vi.mock('../src/storage/storageName.ts', () => ({ get isPreview() { return preview.isOn }, storageName: (name: string) => name }))
vi.mock('../src/storage/settings.ts', () => ({ settings: { reduceMotion: true, finishedTowers: 0, demandingPlaces: [], hasTutorial: true } }))
vi.mock('../src/ui/install.ts', async () => ({ installWay: (await import('vue')).ref(), askToInstall() {} }))
vi.mock('../src/ui/layout.ts', () => ({ layout: { kind: 'desktop', isLandscape: false } }))

const newGame = (place: PlaceId) => Simulation.create({ ...defaultConfig(1, place), hasTutorial: false })
const statusOf = (place: PlaceId) => gameStatus(newGame(place), undefined, 'none')

function render(component: Component, props: object = {}, status: Partial<GameStatus> = {}, context: object = {}): Promise<string> {
  const game = { status: { value: { ...statusOf('city'), ...status } }, building: { value: undefined }, ui: { overlay: 'none', newRequests: [] } } as unknown as Game
  const view = { input: { value: 'mouse' }, problems: { value: [] }, repairs: { value: [] }, placement: { value: undefined } } as unknown as ViewApi
  return renderToString(createSSRApp({
    setup() {
      provideUi({ game, view, ...context } as unknown as Parameters<typeof provideUi>[0])
      return () => h(component, props)
    },
  }))
}

/** What a composable gives with this status. */
async function use<Result>(read: () => Result, status: Partial<GameStatus> = {}): Promise<Result> {
  let result: Result | undefined
  await render({
    setup() {
      result = read()
      return () => ''
    },
  }, {}, status)
  return result!
}

const usual = structuredClone(PLACES)
const change = (id: PlaceId, changes: Partial<Place>) => (PLACES[id] = { ...usual[id], ...changes })
afterEach(() => {
  Object.assign(PLACES, structuredClone(usual))
  settings.finishedTowers = 0
  settings.demandingPlaces = []
  preview.isOn = false
})

describe('a room that a place keeps for itself', () => {
  const cafe = { type: 'buildRoom', room: 'cafe', x: 40, floor: 0 } as const

  it('is locked everywhere else, whatever the star', () => {
    expect(PLACE_IDS.map((id) => hasRoomType(PLACES[id], 'cafe'))).toEqual([true, true, true, true, true])
    change('sea', { ownRooms: ['cafe'] })
    expect(PLACE_IDS.map((id) => hasRoomType(PLACES[id], 'cafe'))).toEqual([false, true, false, false, false])
    for (const id of PLACE_IDS) expect(hasRoomType(PLACES[id], 'shop')).toBe(true)
    const [city, sea] = [newGame('city'), newGame('sea')]
    city.world.star = 5
    expect([isUnlocked(city.world, 'cafe'), isUnlocked(sea.world, 'cafe')]).toEqual([false, true])
    expect([city.quote(cafe).error, city.apply(cafe), sea.quote(cafe).error]).toEqual(['locked', 'locked', undefined])
  })

  it('still waits for its star at home', () => {
    change('sea', { ownRooms: ['parking'] })
    const { world } = newGame('sea')
    expect(isUnlocked(world, 'parking')).toBe(false)
    world.star = 2
    expect(isUnlocked(world, 'parking')).toBe(true)
  })

  it('is only listed at home', async () => {
    change('sea', { ownRooms: ['cafe'] })
    const listed = async (place: PlaceId) => (await use(() => useBuildItems().families.value, statusOf(place))).flatMap(({ items }) => items).map(({ id }) => id)
    expect(statusOf('city').unlocked).not.toContain('cafe')
    expect(await listed('city')).not.toContain('cafe')
    expect(await listed('city')).toContain('shop')
    expect(await listed('sea')).toContain('cafe')
  })
})

it('the express elevator is only listed where a building can have a hall upstairs', async () => {
  const listed = async (place: PlaceId) => (await use(() => useBuildItems().families.value, statusOf(place))).flatMap(({ items }) => items).map(({ id }) => id)
  expect(await listed('sea')).toContain('express')
  const outline = { x: 0, width: 60, basements: 1, doorX: 5 }
  change('sea', { outlines: [{ ...outline, floors: 14 }, { ...outline, x: 70, floors: 9 }] })
  expect(await listed('sea')).not.toContain('express')
  expect(await listed('sea')).toEqual(expect.arrayContaining(['standard', 'service', 'hall']))
  change('sea', { outlines: [{ ...outline, floors: 14 }, { ...outline, x: 70, floors: 15 }] })
  expect(await listed('sea')).toContain('express')
})

it('the services say which rooms of the place never link', async () => {
  const advice = (place: PlaceId) => use(() => {
    const items = useBuildItems()
    items.family.value = 'service'
    return items.advice.value
  }, statusOf(place))
  const rule = 'Côte à côte ou superposées, deux pièces identiques se relient'
  expect([await advice('city'), await advice('desert')]).toEqual([`${rule}.`, `${rule}, sauf climatisations et fondations.`])
})

describe('the opening of the places', () => {
  const card = (place: PlaceId, props: object = {}) => render(PlaceCard, { place, isLeaving: false, ...props })
  const newPlaces = async () => (await use(useOpening)).newPlaces.value

  it('gives the three first ones from the first game', async () => {
    for (const place of PLACE_IDS.filter((id) => id !== 'desert' && id !== 'oldTown')) {
      const html = await card(place)
      expect(html).toContain(`data-test="new-${place}"`)
      expect(html).not.toContain('Difficile')
    }
  })

  it('gives the desert, a hard one, after a finished tower', async () => {
    const closed = await card('desert')
    expect(closed).toContain('data-test="locked-desert"')
    expect(closed).toContain('Difficile')
    settings.finishedTowers = 1
    expect(await card('desert')).toContain('data-test="new-desert"')
    expect(await newPlaces()).toBe('De nouveaux lieux s’ouvrent : désert et vieille ville.')
  })

  it('gives the old town, a hard one, after a finished tower', async () => {
    const closed = await card('oldTown')
    expect(closed).toContain('data-test="locked-oldTown"')
    expect(closed).toContain('Difficile')
    settings.finishedTowers = 1
    expect(await card('oldTown')).toContain('data-test="new-oldTown"')
  })

  it('gives them all at once in the preview, which announces none', async () => {
    preview.isOn = true
    for (const place of PLACE_IDS) expect(await card(place)).toContain(`data-test="new-${place}"`)
    settings.finishedTowers = 1
    expect(await newPlaces()).toBeUndefined()
  })

  it('announces no place that was already open', async () => {
    for (settings.finishedTowers = 2; settings.finishedTowers < 6; settings.finishedTowers++) expect(await newPlaces()).toBeUndefined()
  })

  it('keeps a hard one closed until a tower is finished, which announces it once', async () => {
    change('sea', { opensAfter: 1, isHard: true })
    const closed = await card('sea')
    expect(closed).toContain('data-test="locked-sea"')
    expect(closed).toContain('S’ouvre après une tour terminée')
    expect(closed).toContain('Difficile')
    settings.finishedTowers = 1
    expect(await card('sea')).toContain('data-test="new-sea"')
    expect(await newPlaces()).toBe('De nouveaux lieux s’ouvrent : bord de mer, désert et vieille ville.')
    expect(newPlacesText(['sea'])).toBe('Un nouveau lieu s’ouvre : bord de mer.')
    settings.finishedTowers = 2
    expect(await newPlaces()).toBeUndefined()
  })

  it('tells on the card the rules of the game to start', async () => {
    expect(await card('city')).toContain(' au 5<')
    expect(await card('city', { isDemanding: true })).toContain(' au 10<')
  })
})

describe('a demanding game', () => {
  it('is offered beside Odette on both title screens, the usual one being chosen', async () => {
    const chosen = (html: string) => [...html.matchAll(/aria-pressed="(true|false)"[^>]*data-test="choose-(\w+)"/g)].map(([, isChosen, name]) => [name, isChosen])
    for (const screen of [TitleScreen, PhoneTitle]) {
      const html = await render(screen)
      expect(chosen(html)).toEqual([['relaxed', 'true'], ['demanding', 'false']])
      expect(html).toContain('Les règles habituelles')
    }
    expect(await render(StrictnessChoice, { modelValue: true })).toContain('Les erreurs coûtent plus cher')
  })

  it('leaves a mark on the card of the place, and on no other', async () => {
    const card = (place: PlaceId) => render(PlaceCard, { place, isLeaving: false })
    expect(await card('sea')).not.toContain('Fini en exigeante')
    settings.demandingPlaces = ['sea']
    expect(await card('sea')).toContain('Fini en exigeante')
    expect(await card('city')).not.toContain('Fini en exigeante')
  })

  it('leaves it once its great project opens, unless it was relaxed before', () => {
    const finish = (place: PlaceId, isDemanding: boolean) =>
      Game.prototype['finish'].call({ status: { value: { place, isDemanding } }, ui: {}, setSpeed() {} } as unknown as Game)
    finish('city', false)
    expect([settings.finishedTowers, settings.demandingPlaces]).toEqual([1, []])
    for (const place of ['desert', 'desert', 'sea'] as const) finish(place, true)
    finish('sea', false)
    expect([settings.finishedTowers, settings.demandingPlaces]).toEqual([5, ['desert', 'sea']])
  })

  it('is named at the top of the screen, and may be relaxed from the menu', async () => {
    const vCover = {}
    for (const bar of [TopBar, PhoneHeader]) {
      expect(await render(bar, {}, { isDemanding: false }, { vCover })).not.toContain('Partie exigeante')
      expect(await render(bar, {}, { isDemanding: true }, { vCover })).toContain('Partie exigeante')
    }
    expect(await render(RelaxRow)).not.toContain('data-test="relax"')
    expect(await render(RelaxRow, {}, { isDemanding: true })).toContain('data-test="relax"')
  })

  it('is named among the saves', () => {
    const saved = (isDemanding?: boolean) => ({ summary: { place: 'desert', tick: 0, star: 2, money: 0, population: 0, isDemanding }, savedAt: 0 }) as unknown as SavedGame
    expect(describeSave(saved(true)).summary).toMatch(/^Désert, exigeante, jour/)
    expect(describeSave(saved()).summary).toMatch(/^Désert, jour/)
  })
})

describe('what is read during a demanding game', () => {
  it('names its storms in the notes of Odette', async () => {
    const note = (isDemanding: boolean) => use(() => useGuide().card.value, { isDemanding, guide: { note: 'storm', isStopped: false } as GameStatus['guide'] })
    expect(await note(false)).toMatchObject({ reminder: 'Demain, moitié moins de visiteurs.', todo: expect.stringMatching(/^Demain, moitié moins de visiteurs\. /) })
    expect(await note(true)).toMatchObject({ reminder: 'Demain, 65 % de visiteurs en moins.', todo: expect.stringMatching(/^Demain, 65 % de visiteurs en moins\. /) })
  })

  it('and what the loan costs in the ledger', async () => {
    const ledgers = [...statusOf('city').ledgers, ...statusOf('city').ledgers]
    expect(await render(LedgerTable, {}, { debt: 1000, ledgers })).toContain('(20 % des revenus')
    expect(await render(LedgerTable, {}, { debt: 1000, ledgers, isDemanding: true })).toContain('(35 % des revenus')
  })
})

it('the sun of the sky rises and sets at the hours of the rules', () => {
  expect([SUN_HOURS.rise, SUN_HOURS.set].map(sunCourse)).toEqual([0, 1])
})
