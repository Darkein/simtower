import { expect, test } from 'vitest'
import { sortItems } from '../src/ui/building.ts'

test('what can be built comes first, then the nearest star, and equal ones keep their order', () => {
  const items = [
    { name: 'closed by a policy', star: 1, lock: ['Politique'] }, { name: 'open, star 2', star: 2 }, { name: 'open, first', star: 1 },
    { name: 'closed, star 4', star: 4, lock: ['Dès la 4e étoile'] }, { name: 'open, second', star: 1 }, { name: 'closed, star 2', star: 2, lock: ['Dès la 2e étoile'] },
  ]
  expect(sortItems(items).map(({ name }) => name)).toEqual(['open, first', 'open, second', 'open, star 2', 'closed by a policy', 'closed, star 2', 'closed, star 4'])
})
