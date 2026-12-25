/**
 * Opens every screen at every size and checks the texts: none cut, too close to an edge, covered or too small.
 * Usage: node tools/e2e/texts.ts [360x645 1366x768 ...]. With CAPTURES=<folder>, also keeps the pictures and all the measures.
 * The rules are in textRules.ts, the way to each screen in textScreens.ts.
 */
import { createHash } from 'node:crypto'
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import type { Browser } from '@playwright/test'
import { openGame } from '../bench/openGame.ts'
import { RULES, type RuleName } from './textRules.ts'
import { visitEveryScreen } from './textScreens.ts'
import { openStage, prepareBrowser, type Measure } from './textStage.ts'
import { richSave } from './textValues.ts'

const { CAPTURES } = process.env
/** From the longest visit to the shortest. */
const SIZES = ['780x300', '320x568', '360x645', '844x390', '393x740', '412x915', '1024x700', '1366x768', '1920x1080']
const VISITS_AT_ONCE = 3
const TOUCH_UNDER_PX = 1000
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

/** Vue marks the elements of a component with a hash of its path and of its source. A file changed since the build shows its mark instead of its name. */
const COMPONENTS = Object.fromEntries(globSync('src/ui/**/*.vue').map((file) => [
  createHash('sha256').update(file + readFileSync(file, 'utf8')).digest('hex').slice(0, 8), file.replace('src/ui/', ''),
]))

const errors: string[] = []
async function visit(browser: Browser, address: string, size: string, save: string): Promise<Measure[]> {
  const startedAt = performance.now()
  const [width, height] = size.split('x').map(Number)
  const isTouch = width < TOUCH_UNDER_PX
  const context = await browser.newContext({ viewport: { width, height }, ...(isTouch && { deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: IPHONE }) })
  await context.addInitScript(prepareBrowser)
  const page = await context.newPage()
  page.on('pageerror', ({ message }) => errors.push(`${size} ${message}`))
  await page.goto(address)
  await page.waitForFunction(() => window.testApi !== undefined)
  const stage = await openStage(page, { size, isTouch, components: COMPONENTS, captures: CAPTURES && `${CAPTURES}/${size}` })
  await visitEveryScreen(stage, save)
  await context.close()
  console.log(size, `${Math.round((performance.now() - startedAt) / 1000)} s`)
  return stage.measures
}

/** The cards of a list share their faults. */
const elementOf = ({ component, selector }: Measure) => `${component}  ${selector.replace(/\[(build|request|key|load|save)-[^\]]+\]/, '[$1-…]')}`

/** One paragraph for each element, with its worst case at each size. */
function printReport(measures: Measure[], rule: RuleName): void {
  const { title, isBlocking } = RULES[rule]
  const elements = new Map<string, Map<string, Measure>>()
  for (const measure of measures.filter((other) => other.rule === rule)) {
    const element = elementOf(measure)
    const worstBySize = elements.get(element) ?? new Map<string, Measure>()
    elements.set(element, worstBySize)
    if (measure.excess > (worstBySize.get(measure.size)?.excess ?? 0)) worstBySize.set(measure.size, measure)
  }
  console.log(`\n${title}: ${elements.size} elements${isBlocking ? '' : ' (for information)'}`)
  for (const [element, worstBySize] of elements) {
    console.log(`  ${element}`)
    const [{ text, detail }] = worstBySize.values()
    if (isBlocking) for (const [size, worst] of worstBySize) console.log(`    ${size.padEnd(9)} ${worst.screen}: « ${worst.text} », ${worst.detail}`)
    else console.log(`    « ${text} », ${detail} (${[...worstBySize.keys()].join(', ')})`)
  }
}

const asked = process.argv.slice(2)
const waiting = asked.length > 0 ? [...asked] : [...SIZES]
const save = richSave()
const { browser, page, close } = await openGame()
const address = page.url()
await page.close()
const measures: Measure[] = []
await Promise.all(Array.from({ length: VISITS_AT_ONCE }, async () => {
  for (let size = waiting.shift(); size; size = waiting.shift()) measures.push(...(await visit(browser, address, size, save)))
}))
await close()
measures.sort((one, two) => SIZES.indexOf(one.size) - SIZES.indexOf(two.size))

if (CAPTURES) writeFileSync(`${CAPTURES}/measures.json`, JSON.stringify(measures, null, 1))
for (const rule of Object.keys(RULES) as RuleName[]) printReport(measures, rule)
errors.forEach((error) => console.error(error))
if (errors.length > 0 || measures.some(({ rule }) => RULES[rule].isBlocking)) {
  console.error('\nTexts to correct: see above')
  process.exit(1)
}
console.log('\npassed')
