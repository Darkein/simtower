import { computed, shallowRef, watch } from 'vue'
import { SHAFTS } from '../data/catalog.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import { PROBLEM_NAMES, formatFloor, plural } from '../data/texts.ts'
import { PROBLEM_KINDS, type Problem, type ProblemGroup, type ProblemKind } from '../render/viewApi.ts'
import type { Target } from '../sim/commands.ts'
import type { ShaftView } from '../worker/protocol.ts'
import { useUi } from './context.ts'

/** What is wrong, said once for the whole group: « 5 pièces sales ». */
function describeGroup({ kind, problems: [first, ...others] }: ProblemGroup): string {
  const count = others.length + 1
  if (kind === 'dirt') return plural(count, 'pièce sale', 'pièces sales')
  if (kind === 'wait' && count === 1) return first.minutes ? `${plural(first.minutes, 'minute')} d'attente` : 'trop longue'
  if (kind === 'wait') return `trop longue à ${count} étages`
  if (kind === 'noise' && !first.incident) return plural(count, 'pièce mécontente du bruit', 'pièces mécontentes du bruit')
  return count === 1 && first.incident ? REQUEST_TEXTS[first.incident.template].title : plural(count, 'problème')
}

/** Two or three words, for the labels of the whole tower. */
export function describeShortly({ kind, problems }: ProblemGroup): string {
  const [first] = problems
  if (kind === 'wait' && first.minutes) return `${first.minutes} min`
  if (problems.length === 1 && first.incident) return REQUEST_TEXTS[first.incident.template].title
  return plural(problems.length, kind === 'breakdown' || kind === 'wait' ? 'problème' : 'pièce')
}

const PATH_WORDS = { up: 'plus haut', down: 'plus bas', left: 'plus à gauche', right: 'plus à droite' }

function pathOf({ direction, distance }: ProblemGroup): string {
  if (!direction) return "à l'écran"
  const isVertical = direction === 'up' || direction === 'down'
  return isVertical ? `${plural(distance, 'étage')} ${PATH_WORDS[direction]}` : PATH_WORDS[direction]
}

/** Everything the key shows, for screen readers. */
export function groupLabel(group: ProblemGroup, shown: Problem): string {
  const isOneOfMany = group.problems.length > 1
  const floor = shown.floor < 0 ? `moins ${-shown.floor}` : String(shown.floor)
  return [PROBLEM_NAMES[group.kind], group.isUrgent && 'urgent', describeGroup(group), `étage ${floor}${isOneOfMany ? " d'abord" : ''}`, pathOf(group)].filter(Boolean).join(', ')
}

export const problemTitle = ({ kind, floor }: Problem) => `${PROBLEM_NAMES[kind]}, étage ${formatFloor(floor)}`

/** The problem the player was last taken to, and what was selected for it. Shared by the keys and by « Problème suivant ». */
const shown = shallowRef<{ key: string; target?: Target }>()
const shownKey = computed(() => shown.value?.key)

const byFloor = (one: Problem, two: Problem) => one.level - two.level || one.x - two.x

/** People who wait stand before a lift: its sheet has the remedies. */
function liftNear({ x, level }: Problem, shafts: ShaftView[]): Target | undefined {
  const distance = (shaft: ShaftView) => Math.abs(shaft.x + SHAFTS[shaft.kind].width / 2 - x)
  const [nearest] = shafts.filter(({ served }) => served[level]).toSorted((one, two) => distance(one) - distance(two))
  return nearest && { kind: 'shaft', id: nearest.id }
}

function goTo(problem: Problem, { game, view, lookAt }: ReturnType<typeof useUi>): void {
  game.openPanel(undefined)
  lookAt(() => view.showProblem(problem))
  const target = problem.target ?? (problem.kind === 'wait' ? liftNear(problem, game.building.value?.shafts ?? []) : undefined)
  game.select(target)
  shown.value = { key: problem.key, target }
}

export function useProblems() {
  const ui = useUi()
  const { game, view } = ui
  /** Forgotten as soon as the player looks at something else. */
  watch(() => game.ui.panel, (panel) => panel && (shown.value = undefined))
  watch(() => game.ui.selected, (selected) => {
    const target = shown.value?.target
    if (selected?.kind !== target?.kind || selected?.id !== target?.id) shown.value = undefined
  })

  const groups = view.problems
  const hooks = computed(() => PROBLEM_KINDS.map((kind) => ({ kind, group: groups.value.find((group) => group.kind === kind) })))
  const shownKind = computed(() => groups.value.find(({ problems }) => problems.some(({ key }) => key === shownKey.value))?.kind)
  /** Urgent ones first, then in the order of the hooks. */
  const next = computed(() => {
    const sorted = groups.value.toSorted((one, two) => Number(two.isUrgent) - Number(one.isUrgent)).flatMap(({ problems }) => problems.toSorted(byFloor))
    const index = sorted.findIndex(({ key }) => key === shownKey.value)
    const following = sorted[(index + 1) % sorted.length]
    return following?.key === shownKey.value ? undefined : following
  })

  /** The first touch goes to the nearest problem, the following ones go round the others. */
  function showKind(kind: ProblemKind): void {
    const group = groups.value.find((other) => other.kind === kind)
    if (!group) return
    const sorted = group.problems.toSorted(byFloor)
    const index = sorted.findIndex(({ key }) => key === shownKey.value)
    goTo(index === -1 ? group.problems[0] : sorted[(index + 1) % sorted.length], ui)
  }

  return { hooks, groups, shownKind, next, showKind, show: (problem: Problem) => goTo(problem, ui) }
}

/** The problem shown on a key: the one the player was taken to, otherwise the nearest. */
export const problemOnKey = ({ problems }: ProblemGroup) => problems.find(({ key }) => key === shownKey.value) ?? problems[0]
