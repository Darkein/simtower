import { settings } from '../storage/settings.ts'

/** Asked by the player in the menu, or by the system. The style sheets only stop their own animations. */
export const isMotionReduced = () => settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
