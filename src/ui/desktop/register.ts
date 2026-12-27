import type { Panel } from '../../game.ts'

/** What the register shows, one tab each. */
export const REGISTER_TABS = [
  { panel: 'requests', name: 'Demandes' },
  { panel: 'reviews', name: 'Avis' },
  { panel: 'staff', name: 'Personnel' },
] as const satisfies { panel: Panel; name: string }[]

export const isRegisterOpen = (panel: Panel | undefined) => REGISTER_TABS.some((tab) => tab.panel === panel)
