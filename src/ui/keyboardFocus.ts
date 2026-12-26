import { nextTick } from 'vue'

/** A button that leaves the page once pressed takes the focus with it: from the keyboard, it goes on to this one. */
export function passFocus({ detail }: MouseEvent, selector: string): void {
  const isFromKeyboard = detail === 0
  if (isFromKeyboard) void nextTick(() => document.querySelector<HTMLElement>(selector)?.focus())
}
