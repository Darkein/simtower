import { expect, test } from 'vitest'
import { REQUEST_TEXTS, requestBody } from '../src/data/requestTexts.ts'
import type { RequestTemplate } from '../src/sim/requestTypes.ts'

const details = { floor: 12, amount: '1', rating: '4,2', room: 'café', public: 'touristes' }

test('a quantity of one is followed by a singular', () => {
  expect(requestBody('moreShops', details)).toContain('Il faudrait 1 boutique en tout.')
  expect(requestBody('retireeShow', details)).toContain('1 salle de spectacle en tout.')
  expect(requestBody('cafeNearOffices', details)).toBe('Les bureaux de l’étage 12 veulent un café à 1 étage au plus.')
  expect(requestBody('moreShops', { ...details, amount: '21' })).toContain('21 boutiques')
})

test('the ground floor and the basements have their own words', () => {
  const crowd = (floor: number) => requestBody('crowd', { ...details, amount: '60', floor })
  expect(crowd(5)).toContain('60 curieux arrivent à l’étage 5.')
  expect(crowd(0)).toContain('60 curieux arrivent au rez-de-chaussée.')
  expect(requestBody('lateDelivery', { ...details, room: 'boutique', floor: -2 })).toContain('Boutique, sous-sol 2 : les rayons')
})

test('every request text is complete once filled', () => {
  for (const template of Object.keys(REQUEST_TEXTS) as RequestTemplate[]) {
    const body = requestBody(template, details)
    expect(body).not.toMatch(/[{}]/)
    expect(body).not.toMatch(/(^|\s)1 \p{L}+s(?!\p{L})/u)
  }
})
