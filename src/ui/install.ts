import { computed, shallowRef } from 'vue'

/** Chrome and Edge only: it opens the question of the browser, once. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

const question = shallowRef<InstallPromptEvent>()
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  question.value = event as InstallPromptEvent
})
window.addEventListener('appinstalled', () => (question.value = undefined))

/** An iPad says it is a Mac. */
const isApplePhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
const isInstalled = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches

/** Missing when the game cannot be installed, or already is. On an iPhone, only the player can do it. */
export const installWay = computed(() => {
  if (question.value) return 'question'
  return isApplePhone && !isInstalled ? 'steps' : undefined
})

export function askToInstall(): void {
  void question.value?.prompt()
  question.value = undefined
}
