/** The rules on the texts of the interface. They stop the test, except the last three, which are a matter of eye. */
export const RULES = {
  cut: { title: 'Text cut, or out of the screen', isBlocking: true },
  padding: { title: 'Text too close to the edge of its box', isBlocking: true },
  overlap: { title: 'Text over or under something else', isBlocking: true },
  small: { title: 'Text or touch target too small', isBlocking: true },
  balance: { title: 'Text off the centre of its button', isBlocking: false },
  baseline: { title: 'Neighbours on two baselines', isBlocking: false },
  wrap: { title: 'Bad line end', isBlocking: false },
}
export type RuleName = keyof typeof RULES

export interface Fault {
  rule: RuleName
  /** The Vue file. */
  component: string
  selector: string
  text: string
  /** How bad it is, to keep the worst case of each element. Mostly in pixels. */
  excess: number
  detail: string
}

/** Runs in the page: it can use nothing from outside, except its argument. `components` gives the Vue file of each data-v mark. */
export function measureTexts({ isTouch, components }: { isTouch: boolean; components: Record<string, string> }): Fault[] {
  /* ---------- limits, in pixels ---------- */

  const SIDE_GAP = 6
  /** For a number or a sign on its tag, and beside a line between two columns: one step of the common spacings. */
  const SMALL_SIDE_GAP = 4
  const SHORT_SIGN_LENGTH = 3
  /** Above the letters, without their accents, and under the baseline. */
  const LETTER_GAP = 3
  /** Above the accents and under the tails of the letters. */
  const TAIL_GAP = 2
  const SMALLEST_TEXT = 14
  const SMALLEST_TARGET = 44
  const LARGEST_IMBALANCE = 3
  const TALLEST_LABEL = 80
  /** A last word shorter than this part of the longest line looks lost. */
  const LOST_WORD_SHARE = 0.33

  /* ---------- the few drawn shapes that follow other rules ---------- */

  /** They move with the tower: they leave the screen with it, and pass under the panels. */
  const ON_TOWER = '.ruler, .marks .floor, .miniature'
  /** It stands over everything for a few seconds. */
  const PASSING_COVER = '[data-test="star-moment"], [data-test="feat-moment"]'
  /** The hole and the string of the leather label push its number down, on purpose. */
  const UNBALANCED_ON_PURPOSE = 'select, .key-tag'

  const BUTTONS = 'button, .button, select, label:has(input[type=checkbox])'
  const TARGETS = 'button, a[href], select, input[type=range], label:has(input[type=checkbox]), label:has(input[type=file])'

  type Side = 'left' | 'right' | 'top' | 'bottom'
  const SIDES: Side[] = ['left', 'right', 'top', 'bottom']
  type Box = Record<Side, number>
  /** One line of a text. Its box holds the letters as they are drawn, with accents and tails. */
  interface Line extends Box { element: Element; node: Text; text: string; words: number; capTop: number; baseline: number; isTilted: boolean }

  const root = document.querySelector('#ui')!
  const faults: Fault[] = []

  /* ---------- reading the page ---------- */

  const styles = new Map<Element, CSSStyleDeclaration>()
  function styleOf(element: Element): CSSStyleDeclaration {
    if (!styles.has(element)) styles.set(element, getComputedStyle(element))
    return styles.get(element)!
  }
  /** The element itself comes first. */
  function ancestorsOf(element: Element): Element[] {
    const ancestors: Element[] = []
    for (let current: Element | null = element; current && current !== root; current = current.parentElement) ancestors.push(current)
    return ancestors
  }
  function describe(element: Element): string {
    const parts: string[] = []
    for (const current of ancestorsOf(element)) {
      const name = current.getAttribute('data-test')
      parts.unshift(name ? `[${name}]` : [current.tagName.toLowerCase(), ...current.classList].join('.'))
      if (name || parts.length === 4) break
    }
    return parts.join(' > ')
  }
  function componentOf(element: Element): string {
    for (const current of ancestorsOf(element)) {
      const mark = current.getAttributeNames().find((name) => name.startsWith('data-v-'))
      if (mark) return components[mark.slice('data-v-'.length)] ?? mark
    }
    return ''
  }
  const round = (value: number) => Math.round(value * 10) / 10
  function report(rule: RuleName, element: Element, text: string, excess: number, detail: string): void {
    faults.push({ rule, component: componentOf(element), selector: describe(element), text: text.replace(/\s+/g, ' ').trim().slice(0, 90), excess: round(excess), detail })
  }

  const isClear = (color: string) => color === 'transparent' || /[,/]\s*0\)$/.test(color)
  const hasFill = (element: Element) => !isClear(styleOf(element).backgroundColor) || styleOf(element).backgroundImage !== 'none'
  const edgesByElement = new Map<Element, Record<Side, boolean>>()
  /** The sides on which the player sees an edge: a fill, a line or a shadow. */
  function edgesOf(element: Element): Record<Side, boolean> {
    if (edgesByElement.has(element)) return edgesByElement.get(element)!
    const style = styleOf(element)
    const isFilled = hasFill(element)
    const edges = { left: isFilled, right: isFilled, top: isFilled, bottom: isFilled }
    for (const side of SIDES) if (parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 && !isClear(style.getPropertyValue(`border-${side}-color`))) edges[side] = true
    for (const [, color, x, y, blur, spread, inset] of style.boxShadow.matchAll(/((?:rgba?|color)\([^)]*\)) (\S+)px (\S+)px (\S+)px (\S+)px( inset)?/g)) {
      if (isClear(color)) continue
      const isOneSided = inset && +blur === 0 && +spread === 0
      for (const side of SIDES) if (!isOneSided || { left: +x > 0, right: +x < 0, top: +y > 0, bottom: +y < 0 }[side]) edges[side] = true
    }
    edgesByElement.set(element, edges)
    return edges
  }

  /** What goes on under that edge comes on screen with a scroll. */
  function canScrollTo(element: Element, side: Side): boolean {
    const isVertical = side === 'top' || side === 'bottom'
    // CSS lets a part that scrolls one way scroll the other way too: a text too wide for a sheet would pass for a rail of cards.
    if (element.matches('.scrolls') !== isVertical) return false
    if (!/auto|scroll/.test(isVertical ? styleOf(element).overflowY : styleOf(element).overflowX)) return false
    const { scrollTop, scrollLeft, scrollHeight, scrollWidth, clientHeight, clientWidth } = element
    const away = scrollWidth - clientWidth
    // A row that starts from the right counts down from 0.
    const isReversed = styleOf(element).flexDirection === 'row-reverse'
    return { left: scrollLeft + (isReversed ? away : 0), right: (isReversed ? 0 : away) - scrollLeft, top: scrollTop, bottom: scrollHeight - clientHeight - scrollTop }[side] > 1
  }

  const pen = document.createElement('canvas').getContext('2d')!
  function linesOf(node: Text): Line[] {
    const element = node.parentElement!
    const { fontStyle, fontWeight, fontSize, fontFamily, textTransform } = styleOf(element)
    const lines: (Box & { text: string; words: number })[] = []
    const range = document.createRange()
    // The browser may also end a line after a hyphen.
    for (const { 0: word, index } of node.data.matchAll(/[^ \n\t-]+-?|-/g)) {
      range.setStart(node, index)
      range.setEnd(node, index + word.length)
      const [box] = [...range.getClientRects()].filter(({ width }) => width > 0)
      if (!box) continue
      const { left, right, top, bottom } = box
      const line = lines.at(-1)
      const separator = node.data[index - 1] === '-' ? '' : ' '
      if (line && Math.abs(line.top - top) < 2) Object.assign(line, { left: Math.min(line.left, left), right: Math.max(line.right, right), text: line.text + separator + word, words: line.words + 1 })
      else lines.push({ left, right, top, bottom, text: word, words: 1 })
    }
    pen.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
    const capHeight = pen.measureText('H').actualBoundingBoxAscent
    const isTilted = ancestorsOf(element).some((current) => !['none', '0deg'].includes(styleOf(current).rotate))
    return lines.map((line) => {
      const letters = pen.measureText(textTransform === 'uppercase' ? line.text.toUpperCase() : line.text)
      const scale = (line.bottom - line.top) / (letters.fontBoundingBoxAscent + letters.fontBoundingBoxDescent)
      const baseline = line.top + letters.fontBoundingBoxAscent * scale
      return {
        ...line, element, node, baseline, isTilted, capTop: baseline - capHeight * scale,
        top: baseline - letters.actualBoundingBoxAscent * scale, bottom: baseline + letters.actualBoundingBoxDescent * scale,
      }
    })
  }
  function linesOfPage(): Line[] {
    const found: Line[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      const element = node.parentElement!
      const isShown = node.data.trim() && !element.closest('.hidden-text, option, .symbols') && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      if (isShown) found.push(...linesOf(node))
    }
    return found
  }
  /** Signs drawn with a letter, like « ! », do not count. */
  const isWritten = ({ text }: Line) => /[\p{L}\p{N}]/u.test(text)
  const isOnTower = (line: Line) => line.element.closest(ON_TOWER) !== null

  /** How far the inner box passes one side of the outer one. */
  const passes = (inner: Box, outer: Box, side: Side) => (side === 'left' || side === 'top' ? outer[side] - inner[side] : inner[side] - outer[side])
  const sidesPassed = (inner: Box, outer: Box) => SIDES.filter((side) => passes(inner, outer, side) > 1)
  const mostPassed = (inner: Box, outer: Box) => Math.max(...SIDES.map((side) => passes(inner, outer, side)))

  /* ---------- cut ---------- */

  const cutLines = new Set<Line>()
  /** False when the line is not on screen: scrolled away, or gone with the tower. */
  function checkCut(line: Line): boolean {
    const ancestors = ancestorsOf(line.element)
    const cutters = ancestors.filter((current) => (styleOf(current).overflowX !== 'visible' || styleOf(current).overflowY !== 'visible') && sidesPassed(line, current.getBoundingClientRect()).length > 0)
    const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
    const sidesOut = [...cutters.flatMap((cutter) => sidesPassed(line, cutter.getBoundingClientRect())), ...sidesPassed(line, screen)]
    if (sidesOut.length === 0) return true
    const isScrolledAway = sidesOut.some((side) => ancestors.some((current) => canScrollTo(current, side)))
    if (isScrolledAway || isOnTower(line)) return false
    cutLines.add(line)
    if (cutters.length === 0) {
      const out = mostPassed(line, screen)
      report('cut', line.element, line.text, out, `${round(out)} px out of the screen`)
    } else {
      const [cutter] = cutters
      const hidden = mostPassed(line, cutter.getBoundingClientRect())
      report('cut', line.element, line.node.data, hidden, `${round(hidden)} px hidden by ${describe(cutter)}`)
    }
    return true
  }
  function checkSelect(select: HTMLSelectElement): void {
    const { paddingLeft, paddingRight, fontWeight, fontSize, fontFamily } = styleOf(select)
    const { text } = select.selectedOptions[0]
    pen.font = `${fontWeight} ${fontSize} ${fontFamily}`
    const hidden = pen.measureText(text).width - (select.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight))
    if (hidden > 1) report('cut', select, text, hidden, `${round(hidden)} px hidden in the list`)
  }

  /* ---------- overlap ---------- */

  const paints = (element: Element) => /^(img|canvas)$/i.test(element.tagName) || (element instanceof SVGElement && element.tagName !== 'svg') || hasFill(element)
  /** What is painted over a point of an element, from the top. */
  function coversAt(element: Element, x: number, y: number): Element[] {
    const stack = document.elementsFromPoint(x, y)
    const own = stack.findIndex((other) => other.contains(element) || element.contains(other))
    return stack.slice(0, own === -1 ? undefined : own).filter(paints)
  }
  /** False when the line is wholly under a panel: the player does not see it. Half of a line is a fault, and so is a line under a mere button. */
  function checkCovered(line: Line): boolean {
    const STEP = 6
    const points: Element[][] = []
    for (let x = line.left + 1; x < line.right; x += STEP) for (const share of [0.25, 0.75]) points.push(coversAt(line.element, x, line.top + (line.bottom - line.top) * share))
    const covered = points.filter((covers) => covers.length > 0)
    if (covered.length === 0) return true
    const [cover] = covered[0]
    const isUnderButton = covered.every((covers) => covers.every((other) => other.closest('button') !== null))
    const isPartly = covered.length < points.length
    if ((isPartly || isUnderButton) && isWritten(line) && !isOnTower(line) && !cover.closest(PASSING_COVER)) {
      const percent = round((covered.length / points.length) * 100)
      report('overlap', line.element, line.text, percent, `${percent} % under ${describe(cover)}`)
    }
    return false
  }
  function checkOverlaps(lines: Line[]): void {
    lines.forEach((one, index) => lines.slice(index + 1).forEach((two) => {
      if (one.element.contains(two.element) || two.element.contains(one.element)) return
      const across = Math.min(one.right, two.right) - Math.max(one.left, two.left)
      const upright = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top)
      if (across > 1 && upright > 1) report('overlap', one.element, `${one.text} / ${two.text}`, Math.min(across, upright), `${round(across)} x ${round(upright)} px shared with ${describe(two.element)}`)
    }))
  }

  /* ---------- padding ---------- */

  function wantedSideGap(line: Line, box: Element): number {
    const { left, right } = edgesOf(box)
    const isShortSign = line.text.length <= SHORT_SIGN_LENGTH && !/\p{L}{2}/u.test(line.text)
    const isDivider = left !== right
    return isShortSign || isDivider ? SMALL_SIDE_GAP : SIDE_GAP
  }
  /** On each side, the first edge met on the way out from the text. */
  function checkPadding(line: Line): void {
    if (line.isTilted || !isWritten(line) || cutLines.has(line)) return
    const waiting = new Set(isOnTower(line) ? SIDES.slice(0, 2) : SIDES)
    const letters = { ...line, top: Math.max(line.capTop, line.top), bottom: line.baseline }
    for (const current of ancestorsOf(line.element)) {
      const box = current.getBoundingClientRect()
      const edges = edgesOf(current)
      for (const side of waiting) {
        if (canScrollTo(current, side)) waiting.delete(side)
        if (!edges[side] || !waiting.delete(side)) continue
        const isUpright = side === 'top' || side === 'bottom'
        const checks = isUpright ? [[-passes(letters, box, side), LETTER_GAP], [-passes(line, box, side), TAIL_GAP]] : [[-passes(line, box, side), wantedSideGap(line, current)]]
        const failed = checks.find(([gap, wanted]) => round(gap) < wanted)
        if (failed) report('padding', line.element, line.text, failed[1] - failed[0], `${side} ${round(failed[0])} px instead of ${failed[1]} in ${describe(current)}`)
      }
    }
  }

  /* ---------- small ---------- */

  function checkSize(element: Element): void {
    const size = parseFloat(styleOf(element).fontSize)
    if (size < SMALLEST_TEXT) report('small', element, element.textContent, SMALLEST_TEXT - size, `text of ${size} px instead of ${SMALLEST_TEXT}`)
  }
  /** A small drawing is enough when the finger can also touch around it. */
  function checkTarget(target: Element): void {
    const { left, top, width, height } = target.getBoundingClientRect()
    const side = Math.min(width, height)
    if (side >= SMALLEST_TARGET - 0.5 || !target.checkVisibility()) return
    const [x, y] = [left + width / 2, top + height / 2]
    const isHitAt = (dx: number, dy: number) => target.contains(document.elementFromPoint(x + dx, y + dy))
    const reach = SMALLEST_TARGET / 2 - 1
    const isLargeEnough = isHitAt(-reach, 0) && isHitAt(reach, 0) && isHitAt(0, -reach) && isHitAt(0, reach)
    if (isHitAt(0, 0) && !isLargeEnough) report('small', target, target.textContent || target.ariaLabel || '', SMALLEST_TARGET - side, `target of ${round(width)} x ${round(height)} px instead of ${SMALLEST_TARGET}`)
  }

  /* ---------- balance ---------- */

  const areaOf = (boxes: Box[]): Box => ({
    left: Math.min(...boxes.map(({ left }) => left)), right: Math.max(...boxes.map(({ right }) => right)),
    top: Math.min(...boxes.map(({ top }) => top)), bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  })
  const isSingleLine = (own: Line[]) => own.some(isWritten) && own.every((line) => seen.has(line) && !line.isTilted && Math.abs(line.baseline - own[0].baseline) < 4)
  /** Buttons and labels of one line. Letters are centred between the top of a capital and the baseline. */
  function checkBalance(label: Element): void {
    const box = label.getBoundingClientRect()
    const own = lines.filter((line) => label.contains(line.element))
    if (!isSingleLine(own) || box.height > TALLEST_LABEL || label.matches(UNBALANCED_ON_PURPOSE) || own.some(isOnTower)) return
    const text = own.map((line) => line.text).join(' ')
    const letters = areaOf(own.map(({ left, right, capTop, baseline }) => ({ left, right, top: capTop, bottom: baseline })))
    const icons = [...label.querySelectorAll('svg, canvas, img')].filter((icon) => icon.checkVisibility() && styleOf(icon).position !== 'absolute').map((icon) => icon.getBoundingClientRect())
    const stacked = icons.filter(({ top, bottom }) => bottom <= letters.top + 2 || top >= letters.bottom - 2)
    const upright = areaOf([letters, ...stacked])
    const [top, bottom] = [upright.top - box.top, box.bottom - upright.bottom]
    if (Math.abs(top - bottom) > LARGEST_IMBALANCE) report('balance', label, text, Math.abs(top - bottom), `${round(top)} px above, ${round(bottom)} below`)

    const { paddingLeft, paddingRight, justifyContent, justifyItems, textAlign, display } = styleOf(label)
    const across = areaOf([letters, ...icons])
    const [left, right] = [across.left - box.left, box.right - across.right]
    // A refused button keeps its name in place, without its price.
    const isAlone = justifyContent === 'space-between' && label.childElementCount < 2 && !label.matches(':disabled, [aria-disabled=true]')
    const isCentred = justifyContent === 'center' || justifyItems === 'center' || isAlone || (textAlign === 'center' && !/flex|grid/.test(display))
    const isTight = left - parseFloat(paddingLeft) < 4 && right - parseFloat(paddingRight) < 4
    if ((isCentred || isTight) && Math.abs(left - right) > LARGEST_IMBALANCE) report('balance', label, text, Math.abs(left - right), `${round(left)} px on the left, ${round(right)} on the right`)
  }

  /* ---------- baseline ---------- */

  /** Neighbours of one line each, in the same row. */
  function checkBaselines(row: Element): void {
    const items = [...row.childNodes].map((child) => lines.filter(({ node, element }) => child === node || child.contains(element))).filter(isSingleLine)
    items.slice(1).forEach((own, index) => {
      const [before, after] = [items[index].filter(isWritten).at(-1)!, own.find(isWritten)!]
      if (before.element.closest(BUTTONS) !== after.element.closest(BUTTONS) || before.right > after.left + 1) return
      const gap = Math.abs(before.baseline - after.baseline)
      // Further apart than half a capital, they are not meant as one row.
      const furthest = Math.max(before.baseline - before.capTop, after.baseline - after.capTop) / 2
      // In a button, a large price is centred beside its label.
      const isCentred = row.matches('.button') && Math.abs(before.baseline + before.capTop - after.baseline - after.capTop) / 2 < 1.5
      if (gap > 1 && gap < furthest && !isCentred) report('baseline', after.element, `${before.text} / ${after.text}`, gap, `${round(gap)} px apart`)
    })
  }

  /* ---------- wrap ---------- */

  function checkWrap(node: Text): void {
    const own = lines.filter((line) => line.node === node)
    if (own.length < 2) return
    const longest = Math.max(...own.map(({ left, right }) => right - left))
    const last = own.at(-1)!
    // « la 2e étoile » is made of three texts.
    const goesOn = lines.some((other) => other.node !== node && Math.abs(other.baseline - last.baseline) < 8 && Math.abs(other.left - last.right) < 8)
    if (last.words === 1 && !goesOn && last.right - last.left < longest * LOST_WORD_SHARE) report('wrap', node.parentElement!, node.data, 1, `« ${last.text} » alone on line ${own.length}`)
    const broken = own.slice(0, -1).find(({ text }) => text.endsWith('-'))
    if (broken) report('wrap', node.parentElement!, node.data, 1, `line ${own.indexOf(broken) + 1} ends inside a word, « ${broken.text} »`)
  }

  /* ---------- the visit of the page ---------- */

  if (isTouch) root.querySelectorAll(TARGETS).forEach(checkTarget)
  // elementsFromPoint does not see what lets the fingers through.
  const override = document.createElement('style')
  override.textContent = '* { pointer-events: auto !important; }'
  document.head.append(override)

  const lines = linesOfPage()
  /** Those that the player can read. */
  const seen = new Set(lines.filter((line) => checkCut(line) && checkCovered(line)))
  const elements = [...new Set([...seen].map(({ element }) => element))]
  const ancestors = new Set(elements.flatMap(ancestorsOf))
  const isLabel = (element: Element) => element.matches(BUTTONS) || Object.values(edgesOf(element)).every(Boolean)
  const labels = new Set(elements.map((element) => ancestorsOf(element).find(isLabel)).filter((label) => label !== undefined))

  root.querySelectorAll('select').forEach(checkSelect)
  checkOverlaps([...seen])
  seen.forEach(checkPadding)
  elements.forEach(checkSize)
  labels.forEach(checkBalance)
  ancestors.forEach((row) => /flex|grid|table-row/.test(styleOf(row).display) && checkBaselines(row))
  new Set([...seen].map(({ node }) => node)).forEach(checkWrap)
  override.remove()
  return faults
}
