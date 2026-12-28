import { computed, nextTick, ref, watch } from 'vue'
import { useUi } from './context.ts'
import { passFocus } from './keyboardFocus.ts'
import { useRequests } from './requests.ts'
import { reveal } from './reveal.ts'

/** The list of the requests: one ticket is unfolded at a time, and only that one counts as read. */
export function useRequestList() {
  const { game } = useUi()
  const { cards, newCards } = useRequests()
  const opened = ref<number>()
  const isListed = (id: number | undefined) => cards.value.some((card) => card.id === id)
  const nameOf = (id: number) => `[data-test="request-${id}"]`

  function open(id: number | undefined): void {
    opened.value = id
    if (id === undefined) return
    game.readRequest(id)
    void nextTick(() => reveal(document.querySelector(nameOf(id))))
  }

  const isShown = computed(() => game.ui.panel === 'requests')
  watch(isShown, (isNowShown) => {
    if (!isNowShown) return
    game.ui.announcedRequests = []
    if (game.ui.askedRequest === undefined) open((newCards.value[0] ?? cards.value[0])?.id)
  }, { immediate: true })
  /** From its notice, or from its place beside the tower. */
  watch(() => game.ui.askedRequest, (asked) => {
    if (asked === undefined) return
    open(asked)
    game.ui.askedRequest = undefined
  }, { immediate: true })
  /** The unfolded one is over: the next one takes its place, but a new one waits for the player. */
  watch(cards, () => {
    if (opened.value !== undefined && !isListed(opened.value)) opened.value = cards.value.find(({ isNew }) => !isNew)?.id
  })

  return {
    opened,
    unfold(event: MouseEvent, id: number): void {
      open(id)
      passFocus(event, `${nameOf(id)} button`)
    },
  }
}
