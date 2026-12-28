/* Where the seats of the cinemas are: painted by cinema.ts, taken by the audience in people/spots.ts. */

/** The middle of the seat, and the floor under it. */
export interface Seat { x: number; y: number }

const SEAT_WIDTH = 22
const seats = (count: number, x: number, y: number): Seat[] => Array.from({ length: count }, (_, index) => ({ x: x + index * SEAT_WIDTH, y }))

const PALACE_MIDDLE = 134
/** The ends of a row are closer to the screen. */
const bent = (row: Seat[]): Seat[] => row.map(({ x, y }) => ({ x, y: y - Math.round(((x - PALACE_MIDDLE) / 88) ** 2 * 5) }))

/** From the screen to us: each row hides the feet of the one before it, and heads show between two others. */
export const PALACE_ROWS = [bent(seats(8, 57, 95)), bent(seats(9, 46, 108)), bent(seats(8, 57, 121))]
export const PALACE_BALCONY = seats(4, 252, 57)
export const PALACE_AISLE_END: Seat = { x: 242, y: 121 }

export const MODERN_ROWS = [
  [...seats(4, 163, 95), ...seats(4, 279, 95)],
  [...seats(4, 152, 108), ...seats(4, 290, 108)],
  [...seats(4, 163, 121), ...seats(3, 279, 121)],
]
export const MODERN_BALCONY = seats(3, 66, 57)
export const MODERN_AISLE_END: Seat = { x: 348, y: 121 }
