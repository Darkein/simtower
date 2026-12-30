/** The title screen: every place can be started at every size. Then a demanding game, from its choice to its mark. */
import assert from 'node:assert/strict'
import { PLACE_IDS } from '../../src/data/places.ts'
import { openGame } from '../bench/openGame.ts'

const { page, errors, close } = await openGame()
const part = (name: string) => page.locator(`[data-test="${name}"]`)
/** Out of the window, or cut by what scrolls around them. */
const hiddenPlaces = () => page.evaluate((places) => {
  const box = document.querySelector('.places')!.getBoundingClientRect()
  return places.filter((place) => {
    const { left, top, right, bottom } = document.querySelector(`:is([data-test="new-${place}"], [data-test="locked-${place}"])`)!.getBoundingClientRect()
    return left < box.left || right > Math.min(box.right, innerWidth) || top < box.top || bottom > Math.min(box.bottom, innerHeight)
  })
}, PLACE_IDS)

for (const finishedTowers of [0, 1]) {
  await page.evaluate((count) => localStorage.setItem('tower-game-settings', JSON.stringify({ finishedTowers: count, reduceMotion: true })), finishedTowers)
  await page.reload()
  await part('new-city').waitFor()
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1600, 960], [1920, 1080]]) {
    await page.setViewportSize({ width, height })
    assert.deepEqual(await hiddenPlaces(), [], `${width} x ${height}, ${finishedTowers} finished`)
  }
  // Too narrow for four: the last one comes when the row slides.
  await page.setViewportSize({ width: 1100, height: 700 })
  await part(finishedTowers === 0 ? 'locked-desert' : 'new-desert').scrollIntoViewIfNeeded()
  assert.ok(!(await hiddenPlaces()).includes('desert'))
}

await page.setViewportSize({ width: 1600, height: 960 })
const isDemanding = () => page.evaluate(() => window.testApi.game.status.value?.isDemanding)
await part('choose-demanding').click()
await part('new-city').click()
await part('demanding').waitFor()
assert.equal(await isDemanding(), true)
await part('open-menu').click()
await part('relax').click()
assert.equal(await isDemanding(), true, 'only asked')
await part('relax-confirm').click()
await part('demanding').waitFor({ state: 'detached' })
assert.equal(await isDemanding(), false)
assert.equal(await part('relax').count(), 0, 'nothing leads back')

await page.evaluate(() => {
  const { game } = window.testApi
  const react = (game as unknown as { react(event: { type: 'finished' }): void }).react.bind(game)
  react({ type: 'finished' })
  game.status.value = { ...game.status.value!, place: 'desert', isDemanding: true }
  react({ type: 'finished' })
  game.showTitle()
})
await part('mark-desert').waitFor()
assert.equal(await part('mark-city').count(), 0, 'relaxed before its end')
await page.reload()
await part('mark-desert').waitFor()
await close()
assert.deepEqual(errors, [])
console.log('passed')
