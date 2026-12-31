import type { WorldSize } from '../sim/commands.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'

/** From so many times wider than high on, a ground fits badly in what is made for a tower: a plan as high as the screen, labels at its side. */
const WIDE_FROM = 3

export const isWideGround = ({ width, floors, basements }: WorldSize): boolean => width * CELL_PX >= WIDE_FROM * (floors + basements) * LEVEL_PX
