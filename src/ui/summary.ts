import { computed } from 'vue'
import { PLACES } from '../data/places.ts'
import { PROJECT_DAYS } from '../data/policies.ts'
import { PLACE_TEXTS, ROOM_TEXTS, conditionText, formatCount, formatRating, plural, seasonText, stormText } from '../data/texts.ts'
import { dayOf, isWeekend, timeOfDay } from '../sim/time.ts'
import type { GameStatus } from '../worker/protocol.ts'
import { useStatus } from './context.ts'
import type { IconName } from './icons.ts'

export interface GoalLine {
  label: string
  value?: string
  goal: string
  about: string
  isDone: boolean
}

/** The title of the aims, and its shorter form for the header of the phone. */
interface Aim {
  title: string
  short: string
  details: string[]
  /** Set when every condition holds. */
  isReady: boolean
}

/** No visitor has given an opinion yet: the starting reputation would look like a real one. */
const hasReviews = (status: GameStatus) => status.establishments.some(({ reviewCount }) => reviewCount > 0)

const goalLines = (status: GameStatus): GoalLine[] => status.conditions.map((condition) => {
  const hasSeveralBuildings = (PLACES[status.place].outlines?.length ?? 1) > 1
  const line = { ...conditionText(condition, hasSeveralBuildings), isDone: condition.isDone }
  if (condition.name !== 'reputation' || hasReviews(status)) return line
  return { ...line, value: undefined, goal: `pas encore d’avis, ${line.goal}`, isDone: false }
})

function aimOf(status: GameStatus, goals: GoalLine[]): Aim {
  const { star, project, isFinished, population } = status
  if (isFinished) return { title: 'Grand projet achevé, jeu libre', short: 'Projet achevé', details: [`Population ${formatCount(population)}`], isReady: false }
  if (star < 5) return { title: `Vers la ${star + 1}e étoile`, short: `Vers la ${star + 1}e étoile`, details: [], isReady: false }
  if (!project) return { title: 'Grand projet', short: 'Grand projet', details: ['Choisis tes trois politiques pour le lancer.'], isReady: false }
  const { name } = ROOM_TEXTS[project.room]
  const done = goals.filter(({ isDone }) => isDone).length
  const conditions = `${plural(done, 'condition')} sur ${goals.length}`
  if (!project.isStarted) return { title: name, short: `${name.split(' ')[0]}, à construire`, details: ['À construire, onglet Grand projet.', conditions], isReady: done === goals.length }
  return { title: name, short: `${name.split(' ')[0]}, ${plural(project.days, 'jour')} sur ${PROJECT_DAYS}`, details: [`Travaux, ${plural(project.days, 'jour')} sur ${PROJECT_DAYS}`, conditions], isReady: done === goals.length }
}

/** What the player reads at rest, in words. */
export function useSummary() {
  const status = useStatus()
  const goals = computed(() => goalLines(status.value))
  return {
    clock: computed(() => {
      const time = timeOfDay(status.value.tick)
      return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`
    }),
    day: computed(() => dayOf(status.value.tick) + 1),
    place: computed(() => PLACE_TEXTS[status.value.place].name),
    weekPart: computed(() => (isWeekend(dayOf(status.value.tick)) ? 'week-end' : 'semaine')),
    weather: computed((): { icon: IconName; name: string; short: string; about: string } | undefined => {
      const { storm, season } = status.value
      if (storm) return { icon: 'storm', ...stormText(storm, status.value) }
      return season && { icon: 'season', ...seasonText(season, status.value) }
    }),
    /** Result of the last full day, works excluded. */
    dailyResult: computed(() => {
      const ledger = status.value.ledgers[1]
      return ledger && ledger.rents + ledger.hotel + ledger.clients + ledger.wages + ledger.upkeep
    }),
    reputation: computed(() => (hasReviews(status.value) ? formatRating(status.value.reputation) : undefined)),
    neededReputation: computed(() => {
      const condition = status.value.conditions.find(({ name }) => name === 'reputation')
      return condition && formatRating(condition.goal)
    }),
    goals,
    aim: computed(() => aimOf(status.value, goals.value)),
  }
}
