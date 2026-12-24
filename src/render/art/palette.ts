import type { PlaceId } from '../../data/places.ts'

/** The 32 colors shared by every place. */
const COMMON = {
  ink: '#1b1726', night: '#2a2440', slate: '#443f5e', steel: '#6b6a86', silver: '#9c9db3', pearl: '#cfd0d6',
  cream: '#f4ecd8', white: '#fffaf0', wine: '#5a2337', red: '#a83444', coral: '#d9604f', peach: '#f0a07a',
  sand: '#f3cfa0', umber: '#3d2a2b', brown: '#6b4534', wood: '#9a6b43', tan: '#c79a63', straw: '#e8c983',
  orange: '#e08a35', amber: '#f2b542', lemon: '#f8e07a', forest: '#24443a', green: '#3b7350', leaf: '#6aa35a',
  lime: '#a9cc6e', navy: '#233a63', blue: '#3a66a0', sky: '#5fa0cf', ice: '#a5d8e6', plum: '#6a3c77',
  violet: '#9a62a5', pink: '#e394b0',
} as const

/** The 16 colors that change with the place: signs, road, three depths of landscape, windows, soil, weather and walls. */
const PLACE_COLORS = {
  city: {
    neonPink: '#ff4f9a', neonCyan: '#39e0e6', neonViolet: '#8d5bff', neonYellow: '#ffe95c',
    asphalt: '#33323f', kerb: '#7c7a88', far: '#8fa7bd', mid: '#6c809c', near: '#53617f',
    windowOn: '#ffd98a', windowOff: '#44506e', earth: '#4a3630', earthDark: '#372826', earthLight: '#5f473b',
    weather: '#b9cfe0', concrete: '#b3aca4',
  },
  sea: {
    neonPink: '#ff7f8f', neonCyan: '#4fe3cf', neonViolet: '#7f8cff', neonYellow: '#fff07a',
    asphalt: '#6f6258', kerb: '#efe0bd', far: '#7fb4cf', mid: '#3f97b4', near: '#eccf94',
    windowOn: '#ffe0a0', windowOff: '#4a7f95', earth: '#c9a066', earthDark: '#a98050', earthLight: '#e0bd84',
    weather: '#e8fbff', concrete: '#e2d8c4',
  },
  mountain: {
    neonPink: '#e86a78', neonCyan: '#7fd6f0', neonViolet: '#8a86d8', neonYellow: '#ffd766',
    asphalt: '#4d5566', kerb: '#e6eef6', far: '#9fb3cf', mid: '#7089ab', near: '#2f5a55',
    windowOn: '#ffcf7a', windowOff: '#4a3a34', earth: '#5a5663', earthDark: '#45424f', earthLight: '#726e7c',
    weather: '#f7fbff', concrete: '#a9a49f',
  },
} as const satisfies Record<PlaceId, Record<string, string>>

export type Color = keyof typeof COMMON | keyof (typeof PLACE_COLORS)['city']
export const colorsOf = (place: PlaceId): Record<Color, string> => ({ ...COMMON, ...PLACE_COLORS[place] })
export const COLOR_NAMES = Object.keys(colorsOf('city')) as Color[]

/** What each color becomes when the light goes down. */
export const SHADE: Partial<Record<Color, Color>> = {
  white: 'silver', cream: 'silver', pearl: 'steel', silver: 'steel', steel: 'slate', slate: 'night', night: 'ink',
  wine: 'night', red: 'wine', coral: 'wine', peach: 'brown', sand: 'steel', umber: 'ink', brown: 'umber',
  wood: 'brown', tan: 'brown', straw: 'wood', orange: 'brown', amber: 'wood', lemon: 'tan', forest: 'night',
  green: 'forest', leaf: 'green', lime: 'green', navy: 'night', blue: 'navy', sky: 'blue', ice: 'blue',
  plum: 'night', violet: 'plum', pink: 'plum', concrete: 'steel', neonPink: 'plum', neonCyan: 'blue',
  neonViolet: 'plum', neonYellow: 'tan', windowOn: 'tan',
}
