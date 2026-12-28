/** What stays free around it: the edge of a panel fades out. */
const MARGIN = 12

/** Scrolls its panel just enough to show it, from its top when it is too tall. scrollIntoView would also push the whole page. */
export function reveal(element: Element | null | undefined): void {
  const panel = element?.closest('.scrolls')
  if (!element || !panel) return
  const [box, frame] = [element.getBoundingClientRect(), panel.getBoundingClientRect()]
  const above = box.top - MARGIN - frame.top
  const below = box.bottom + MARGIN - frame.bottom
  if (above < 0) panel.scrollTop += above
  else if (below > 0) panel.scrollTop += Math.min(above, below)
}
