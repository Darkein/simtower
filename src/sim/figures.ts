import { PUBLICS } from '../data/catalog.ts'
import { FIGURES, FIGURE_SPECS } from '../data/figures.ts'
import { PersonState, Role } from './people.ts'
import { tenantsOf } from './progress.ts'
import type { World } from './world.ts'

const GUEST_VISIT_PERCENT = 35

/** Every morning: a figure whose story has begun shows up among the tenants, or the guests for the tourists. */
export function settleFigures(world: World): void {
  const { people, rng } = world
  for (const figure of world.figures) {
    const kind = FIGURES.indexOf(figure.name) + 1
    const audience = FIGURE_SPECS[figure.name].public
    const isHere = figure.person !== -1 && people.state[figure.person] !== PersonState.Free && people.figure[figure.person] === kind
    if (figure.step === 0 || isHere) continue
    const isTourist = audience === 'tourist'
    if (isTourist ? !rng.chance(GUEST_VISIT_PERCENT) : tenantsOf(world, audience) === 0) continue
    figure.person = findPerson(world, PUBLICS.indexOf(audience), isTourist)
    if (figure.person !== -1) people.figure[figure.person] = kind
  }
}

function findPerson(world: World, publicIndex: number, isTourist: boolean): number {
  const { people } = world
  for (let person = 0; person < people.count; person++) {
    const { [person]: role } = people.role
    const hasRole = isTourist ? role === Role.Guest && people.phase[person] === 0 : role === Role.Employee || role === Role.Resident
    if (hasRole && people.public[person] === publicIndex && people.figure[person] === 0 && people.state[person] !== PersonState.Free) return person
  }
  return -1
}
