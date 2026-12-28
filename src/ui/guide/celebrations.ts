import { computed, ref, shallowRef } from 'vue'
import type { GuideStep } from '../../data/guide.ts'
import { GUIDE_TEXTS, OUTCOME_WORDS } from '../../data/guideTexts.ts'
import { REQUEST_TEXTS } from '../../data/requestTexts.ts'
import type { Target } from '../../sim/commands.ts'
import type { Request } from '../../sim/requestTypes.ts'
import type { GameEvent } from '../../sim/world.ts'
import { settings } from '../../storage/settings.ts'
import { useStatus } from '../context.ts'
import type { IconName } from '../icons.ts'
import { KIND_ICONS, rewardOf, senderOf } from '../requests.ts'

/** `answered`: kept in pause, it pays once the time runs again. */
export type CelebratedEvent = Extract<GameEvent, { type: 'success' | 'expired' | 'guideStep' }> | { type: 'answered'; request: Request }

export interface Celebration {
  id: number
  event: CelebratedEvent
  icon: IconName
  from: string
  title: string
  /** A kind word, or what the success brings besides money. */
  note?: string
  gain: number
  /** The gain has not reached the till on screen yet. */
  isFlying: boolean
  target?: Target
  /** Set for a step of the guide: its own card gets the stamp when it is on screen. */
  step?: GuideStep
}

const SHOWN_MS = 2800
/** Several in a row follow each other faster, and can still be read. */
const SHOWN_IN_A_ROW_MS = 1900
/** The money leaves once the stamp has been read, then the counter goes up. */
export const FLIGHT = { startMs: 900, durationMs: 650 }
/** Behind so many others, an expired request would come too late: the board remembers it. */
const LONGEST_QUEUE = 3
const COUNT_MS = 700
const COUNT_STEPS = 14

const queue = ref<Celebration[]>([])
/** Money already in the till of the game, but not yet arrived on screen. */
const moneyOnTheWay = ref(0)
/** A star, or great places that open. */
type GreatEvent = Extract<GameEvent, { type: 'star' | 'feat' }>
const moments = shallowRef<{ id: number; event: GreatEvent }[]>([])
/** The great moment on screen, until the player closes it. Another one may wait behind. */
export const moment = computed(() => moments.value.at(0))
let nextId = 1
let timers: number[] = []
const isShowing = ref(false)

export const celebration = computed(() => (isShowing.value ? queue.value[0] : undefined))

const later = (action: () => void, delay: number) => timers.push(window.setTimeout(action, delay))

function describe(event: CelebratedEvent): Omit<Celebration, 'id' | 'event' | 'isFlying'> {
  if (event.type === 'guideStep') {
    const { step, money, isAlready, target } = event
    return { icon: 'story', from: 'Odette', title: GUIDE_TEXTS[step].title, note: isAlready ? GUIDE_TEXTS[step].already : GUIDE_TEXTS[step].done, gain: money, target, step }
  }
  const { request } = event
  const title = REQUEST_TEXTS[request.template].title
  if (event.type === 'answered') return { icon: KIND_ICONS[request.kind], from: senderOf(request), title, note: OUTCOME_WORDS.answered, gain: 0 }
  const isDone = event.type === 'success'
  const hasOnlyMoney = !request.reward.mood && !request.reward.attendance
  const rest = hasOnlyMoney ? undefined : rewardOf({ ...request, reward: { ...request.reward, money: 0 } })?.replace('Gain : ', '')
  return {
    icon: KIND_ICONS[request.kind], from: senderOf(request), title,
    note: isDone ? rest && rest.charAt(0).toUpperCase() + rest.slice(1) : OUTCOME_WORDS.expiredGain,
    gain: isDone ? request.reward.money : 0, target: isDone ? event.target : undefined,
  }
}

/** Called for each success, each step and each request that expires. They are shown one after the other. */
export function celebrate(event: CelebratedEvent): void {
  const described = describe(event)
  const last = queue.value.at(-1)
  // Behind a great moment, it would stay on its way for too long.
  const isFlying = described.gain > 0 && !settings.reduceMotion && moment.value === undefined
  // Steps done before Odette asked: one card says them all.
  if (event.type === 'guideStep' && event.isAlready && last?.event.type === 'guideStep' && last.event.isAlready && last !== queue.value[0]) {
    last.note = `${last.note} ${described.note}`
    last.gain += described.gain
    last.title = 'Déjà fait !'
    if (last.isFlying) moneyOnTheWay.value += described.gain
  } else if (event.type !== 'expired' || queue.value.length < LONGEST_QUEUE) {
    queue.value.push({ ...described, id: nextId++, event, isFlying })
    if (isFlying) moneyOnTheWay.value += described.gain
  }
  if (!isShowing.value) showNext()
}

function showNext(): void {
  if (queue.value.length === 0 || moment.value !== undefined) return
  isShowing.value = true
  const [shown] = queue.value
  if (shown.isFlying) later(() => land(shown), FLIGHT.startMs + FLIGHT.durationMs)
  later(() => {
    isShowing.value = false
    queue.value = queue.value.slice(1)
    showNext()
  }, queue.value.length > 1 ? SHOWN_IN_A_ROW_MS : SHOWN_MS)
}

/** The counter goes up step by step. */
function land(celebration: Celebration): void {
  if (!celebration.isFlying) return
  celebration.isFlying = false
  const { gain } = celebration
  let left = gain
  for (let step = 1; step <= COUNT_STEPS; step++) {
    later(() => {
      const target = step === COUNT_STEPS ? 0 : Math.round(gain * (1 - step / COUNT_STEPS))
      moneyOnTheWay.value -= left - target
      left = target
    }, (COUNT_MS * step) / COUNT_STEPS)
  }
}

/** A great moment opens: the money it shows must be right. */
export function settleGains(): void {
  for (const waiting of queue.value) {
    if (waiting.isFlying) moneyOnTheWay.value -= waiting.gain
    waiting.isFlying = false
  }
}

export function openMoment(event: GreatEvent): void {
  settleGains()
  moments.value = [...moments.value, { id: nextId++, event }]
}
let lastHeard = 0
/** A moment that comes back from behind a dialog has already been heard. */
export function isHeardFirst(): boolean {
  const { id } = moment.value!
  const isFirst = id !== lastHeard
  lastHeard = id
  return isFirst
}
export function closeMoment(): void {
  moments.value = moments.value.slice(1)
  if (!isShowing.value) showNext()
}

/** Another game starts: nothing is left to celebrate. */
export function forgetCelebrations(): void {
  timers.forEach(clearTimeout)
  timers = []
  queue.value = []
  isShowing.value = false
  moneyOnTheWay.value = 0
  moments.value = []
}

/** What the header writes: the money, minus what is still flying to it. */
export function useShownMoney() {
  const status = useStatus()
  return computed(() => status.value.money - moneyOnTheWay.value)
}

/** Guide cards on screen: a step is stamped there rather than in a ticket of its own. */
export const guideCardCount = ref(0)
