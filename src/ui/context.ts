import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { Game } from '../game.ts'
import type { ViewApi } from '../render/viewApi.ts'
import type { GameStatus } from '../worker/protocol.ts'
import type { Covers } from './covers.ts'

/** `v-cover="'right'"` goes on a panel that hides the tower along one side of the window. */
interface UiContext extends Covers {
  game: Game
  view: ViewApi
}

const KEY: InjectionKey<UiContext> = Symbol('ui')

export const provideUi = (context: UiContext) => provide(KEY, context)
export const useUi = () => inject(KEY)!

/** Only for components shown during a game. */
export function useStatus(): ComputedRef<GameStatus> {
  const { game } = useUi()
  return computed(() => game.status.value!)
}
