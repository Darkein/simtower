/** Engraved pictograms: the strokes, then the finer hatching. */
const STROKES = {
  pause: ['<path d="M8.5 6v12M15.5 6v12" stroke-width="2.6"/>'],
  plus: ['<path d="M12 4.5v15M4.5 12h15" stroke-width="1.9"/>'],
  minus: ['<path d="M4.5 12h15" stroke-width="1.9"/>'],
  close: ['<path d="M6 6l12 12M18 6 6 18"/>'],
  views: ['<path d="M2.5 12.5S6 6.5 12 6.5s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12.5" r="3"/>', 'M4 8.5 5.5 10M8 5.5l.8 1.7M12 4.5v2M16 5.5l-.8 1.7M20 8.5 18.5 10'],
  requests: ['<path d="M4 17a8 8 0 0 1 16 0zM2.5 20h19M12 9V6.5M10 6.5h4"/>', 'M15 11.5a6 6 0 0 1 2.5 4M13.5 12.5a4 4 0 0 1 1.5 3'],
  reviews: ['<path d="M12 6.5C9.5 4.7 6.5 4.5 3 5v13.5c3.5-.5 6.5-.3 9 1.5 2.5-1.8 5.5-2 9-1.5V5c-3.5-.5-6.5-.3-9 1.5zM12 6.5V20"/>', 'M5.5 9c1.5-.2 3 0 4.2.6M5.5 12c1.5-.2 3 0 4.2.6M14.3 9.6c1.2-.6 2.7-.8 4.2-.6M14.3 12.6c1.2-.6 2.7-.8 4.2-.6'],
  menu: ['<path d="M4 7h16M4 12h16M4 17h10"/>'],
  tower: ['<path d="M7 21V6l5-3 5 3v15M4 21h16"/>', 'M10 9h4M10 12h4M10 15h4M10 18h4'],
  right: ['<path d="m9 5 7 7-7 7"/>'],
  left: ['<path d="m15 5-7 7 7 7"/>'],
  down: ['<path d="m5 9 7 7 7-7"/>'],
  up: ['<path d="m5 15 7-7 7 7"/>'],
  undo: ['<path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>'],
  check: ['<path d="m5 12.5 4.5 4.5L19 7.5" stroke-width="2.2"/>'],
  demolish: ['<path d="m4 20 9-9M10 5l4-2 7 7-2 4z"/>', 'M12.5 6.5l5 5M14.5 5.2l5 5'],
  key: ['<circle cx="8" cy="8" r="4.5"/><path d="m11.2 11.2 8.8 8.8M16 16l2.5-2.5M18.5 18.5l2-2"/>'],
  move: ['<path d="M5 3h14v18H5zM12 3v18M9 10l-1.5-2L6 10M15 13.5l1.5 2 1.5-2"/>'],
  live: ['<path d="M3 6v13M3 15.5h18V19M21 15.5V13a3 3 0 0 0-3-3h-7v5.5"/><circle cx="7" cy="11.5" r="1.8"/>', 'M13.5 12.5h5'],
  shops: ['<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6"/>', 'M8 4.5 7 9.5M12 4.5v5M16 4.5l1 5'],
  services: ['<path d="M4 20l8-8M14 4a5 5 0 0 0-2 7 5 5 0 0 0 7 1.5 5 5 0 0 0 1.7-5.5L17 10l-3-3 3-3.5a5 5 0 0 0-3 .5z"/>'],
  project: ['<path d="M3 20h18M5 20v-7h14v7M7 13a5 5 0 0 1 10 0M12 8V4l3.5 1.2L12 6.5"/>', 'M8.5 15.5V18M12 15.5V18M15.5 15.5V18'],
  desire: ['<path d="M12 20C6 15.5 3.5 12.4 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 3.4-2.5 6.5-8.5 11z"/>', 'M6.2 9.5A2 2 0 0 1 8 7.5M15.5 13.5c1.2-1.2 2-2.3 2.3-3.5'],
  opportunity: ['<path d="M3 6.5h18v12H3zM3 7l9 7 9-7"/><circle cx="12" cy="14.5" r="2.6" fill="currentColor"/>', 'M5 16.5l3-3M19 16.5l-3-3'],
  story: ['<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20.5c.6-4.2 3.5-6.3 7.5-6.3s6.9 2.1 7.5 6.3z"/>', 'M10 17.5l2 2 2-2M9.5 6.2c1.5-.6 3.5-.6 5 .3'],
  duration: ['<path d="M6.5 3h11M6.5 21h11M8 3c0 5 3 6 4 9-1 3-4 4-4 9M16 3c0 5-3 6-4 9 1 3 4 4 4 9"/>', 'M10 19h4M10.5 17.5h3M11 7h2'],
  season: ['<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>'],
  storm: ['<path d="M7 14.5a4 4 0 0 1 .3-8A5.5 5.5 0 0 1 17.8 8a3.3 3.3 0 0 1 0 6.5z"/>', 'M8 17.5l-1.5 3M12 17.5l-1.5 3M16 17.5l-1.5 3'],
  closed: ['<path d="M3.5 10.5h17v9h-17zM5.5 10.5 12 4.5l6.5 6"/><circle cx="12" cy="3.6" r="1.1"/><path d="M8 15h8" stroke-width="2.4"/>'],
  warning: ['<circle cx="12" cy="12" r="9.2"/><path d="M12 6.8v6.4M12 16.6v.3" stroke-width="2.4"/>'],
  play: ['<path d="M8 5.5v13l10.5-6.5z"/>'],
  stairs: ['<path d="M3 20h5v-4h4v-4h4V8h5M4 13 15 3"/>'],
  arrow: ['<path d="M12 20V4M5 11l7-7 7 7" stroke-width="3.4"/>'],
  mood: ['<circle cx="12" cy="12" r="8.5"/><path d="M8.5 9.5v1M15.5 9.5v1M8 14.2c2.2 2.6 5.8 2.6 8 0"/>'],
  noise: ['<path d="M3.5 9.5v5h3.5l5 4v-13l-5 4zM15.5 9.5v5M19 7v10"/>'],
  cleanliness: ['<path d="M19.5 4l-6.5 7M10 9.5l5 4.5c-.5 3-2 5-4 6.5-2.5-.3-5-1.5-7-3.5 2.5-1.5 4.5-4 6-7.5zM7.5 17.5l2-2.5M10.5 19l1.5-2.5"/>'],
  magnifier: ['<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/>'],
  handle: ['<path d="M12 3v18M7.5 7.5 12 3l4.5 4.5M7.5 16.5 12 21l4.5-4.5"/>'],
  door: ['<path d="M6 21V3.5h12V21M3 21h18M14.5 12.5v.5M8.5 8h7"/>'],
  report: ['<path d="M4 20.5h16M6 17v-5M10 17V7M14 17v-7M18 17V4"/>'],
} as const satisfies Record<string, readonly [string, string?]>

export type IconName = keyof typeof STROKES

const SIGN_OUTLINES = {
  breakdown: '<path d="M14 1.5 27.5 26H.5z"/>',
  wait: '<circle cx="14" cy="14" r="12.5"/>',
  noise: '<path d="M14 .5 27.5 14 14 27.5 .5 14z"/>',
  dirt: '<path d="M2.5 2.5h23v23h-23z"/>',
}
const SIGN_DRAWINGS = {
  breakdown: 'M15.5 8.5 8.5 18h4.5L11.5 24l7.5-9h-4.5l3-6.5z',
  wait: 'M12.6 6.5h2.8v6.7l4.6 2.7-1.4 2.4-6-3.5z',
  noise: 'M6.5 11.5h3l5-4v13l-5-4h-3zM16.5 10.5h2v7h-2zM20 8.5h2v11h-2z',
  dirt: 'M19.5 5 22 7l-5 6 2 2-3 8L6 18l7-5.5 1.5.5z',
}
type SignName = keyof typeof SIGN_OUTLINES

const KEY_SHAPE = 'M22 1C36 1 42.5 14.5 42.5 23.8V60q0 5-5 5H6.5q-5 0-5-5V23.8C1.5 14.5 8 1 22 1z'
const KEY_HOLE = 'M19 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0z'
const DIAL_MARKS = Array.from({ length: 12 }, (_, hour) => {
  const isQuarter = hour % 3 === 0
  return `<path d="M32 6.5V${isQuarter ? 13 : 9.5}" transform="rotate(${hour * 30} 32 32)" stroke="#2b2118" stroke-width="${isQuarter ? 2.2 : 1.2}" stroke-linecap="round"/>`
}).join('')
/** The keys behind the first one: only their edges show. */
const KEY_PILE = [{ y: 6, width: 38, shade: 38 }, { y: 3, width: 41, shade: 20 }].map(({ y, width, shade }) =>
  `<path transform="translate(${1 + (44 - width) / 2} ${19 + y})" d="M0 30H${width}V60q0 5-5 5H5q-5 0-5-5z" style="fill:color-mix(in srgb, var(--tag), #2b120c ${shade}%);stroke:#2b120c" stroke-width=".8"/>`).join('')
const HOOK = '<circle cx="23" cy="7" r="4" style="fill:var(--hook)"/>'

/** Colours come from the page: --tag, --key-rim for urgent keys and --key-ring for the chosen one. */
const OBJECTS = {
  'object-key': ['0 0 46 96', `<g transform="translate(1 19)"><path d="${KEY_SHAPE}${KEY_HOLE}" fill-rule="evenodd" paint-order="stroke" style="fill:var(--tag);stroke:var(--key-ring, none)" stroke-width="3.5"/><path d="M22 4.5C33 4.5 39 15.5 39 24V59q0 2.5-2.5 2.5h-29Q5 61.5 5 59V24C5 15.5 11 4.5 22 4.5z" fill="none" style="stroke:var(--key-rim, none)" stroke-width="1.3"/></g><path d="M20 6Q17 18 23 28Q29 18 26 6" fill="none" style="stroke:var(--cord)" stroke-width="2.4" stroke-linecap="round"/>${HOOK}`],
  'object-key-pile': ['0 0 46 96', KEY_PILE],
  'object-hook': ['0 0 46 96', HOOK],
  'object-dial': ['0 0 64 64', `<circle cx="32" cy="32" r="31" fill="#efe2c4"/><circle cx="32" cy="32" r="28.5" fill="none" stroke="#a67c38" stroke-width=".9"/>${DIAL_MARKS}`],
  'object-star': ['0 0 24 24', '<path style="fill:var(--star-fill, currentColor);stroke:currentColor;stroke-width:var(--star-line, 0)" stroke-linejoin="round" d="M12 1.5 14.7 9l7.9.3-6.2 4.9 2.1 7.6L12 17.4l-6.5 4.4 2.1-7.6L1.4 9.3 9.3 9z"/>'],
} as const

function signSymbol(name: SignName, isSmall: boolean): string {
  const drawing = isSmall ? '' : `<path style="fill:var(--alert-ink)" d="${SIGN_DRAWINGS[name]}"/>`
  return `<symbol id="sign-${name}${isSmall ? '-small' : ''}" viewBox="-3 -3 34 34"><g style="fill:var(--alert);stroke:var(--rim)" stroke-linejoin="round" stroke-width="${isSmall ? 4 : 3}" paint-order="stroke">${SIGN_OUTLINES[name]}</g>${drawing}</symbol>`
}

const iconSymbols = Object.entries(STROKES).map(([name, [strokes, hatching]]: [string, readonly [string, string?]]) =>
  `<symbol id="icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${strokes}${hatching ? `<path d="${hatching}" stroke-width=".9"/>` : ''}</symbol>`)
const signSymbols = (Object.keys(SIGN_OUTLINES) as SignName[]).flatMap((name) => [signSymbol(name, false), signSymbol(name, true)])
const objectSymbols = Object.entries(OBJECTS).map(([id, [box, drawing]]) => `<symbol id="${id}" viewBox="${box}" overflow="visible">${drawing}</symbol>`)

/** Every drawing of the interface, for one hidden svg at the top of the page. */
export const ICON_SYMBOLS = [...iconSymbols, ...signSymbols, ...objectSymbols].join('')
