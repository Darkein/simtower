import { reactive, watch } from 'vue'
import type { PlaceId } from '../data/places.ts'
import { storageName } from './storageName.ts'

const KEY = storageName('tower-game-settings')

const DEFAULTS = {
  musicVolume: 0.4,
  effectsVolume: 0.7,
  reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  slowOnIncident: false,
  hasTutorial: true,
  /** The pay and the morale of the staff, told once to those who come back to an older game. */
  isStaffPayNewsRead: false,
  /** The same for the rooms that link two floors. */
  isLinkNewsRead: false,
  /** Kept from one game to the next. */
  isRequestBoardOpen: false,
  isPlanOpen: true,
  /** Opens the other places. */
  finishedTowers: 0,
  /** Where a tower was finished in a demanding game: their cards keep a golden mark. */
  demandingPlaces: [] as PlaceId[],
}

function readStored(): Partial<typeof DEFAULTS> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<typeof DEFAULTS>
  } catch {
    return {}
  }
}

export const settings = reactive({ ...DEFAULTS, ...readStored() })
watch(settings, (value) => localStorage.setItem(KEY, JSON.stringify(value)))
