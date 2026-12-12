import { describe, expect, it } from 'vitest'

import { toCopyUpdate, toRemoveUpdate } from '../move-surnames.mjs'

const RECORD = { firstName: 'Amara', lastName: 'okafor' }

describe('toCopyUpdate', () => {
	it('copies the surname to the owner-only node and adds its initial, leaving the record', () => {
		expect(toCopyUpdate({ u1: RECORD })).toEqual({
			'travellerPrivate/u1/lastName': 'okafor',
			'travellers/u1/lastInitial': 'O',
		})
	})

	it('writes nothing for a record already copied', () => {
		expect(
			toCopyUpdate(
				{ u1: { ...RECORD, lastInitial: 'O' } },
				{ u1: { lastName: 'okafor' } },
			),
		).toEqual({})
	})

	it("takes the record's surname over an older copy", () => {
		expect(
			toCopyUpdate(
				{ u1: { ...RECORD, lastName: 'Silva', lastInitial: 'O' } },
				{ u1: { lastName: 'okafor' } },
			),
		).toEqual({
			'travellerPrivate/u1/lastName': 'Silva',
			'travellers/u1/lastInitial': 'S',
		})
	})

	it.each([[undefined], ['  ']])(
		'skips a record whose surname is %j',
		(lastName) => {
			expect(
				toCopyUpdate({ u1: { firstName: 'Ada', lastName } }),
			).toEqual({})
		},
	)
})

describe('toRemoveUpdate', () => {
	it('removes a surname that has its owner-only copy', () => {
		expect(
			toRemoveUpdate({ u1: RECORD }, { u1: { lastName: 'okafor' } }),
		).toEqual({ update: { 'travellers/u1/lastName': null }, skipped: [] })
	})

	it('keeps a surname with no copy and names its record', () => {
		expect(toRemoveUpdate({ u1: RECORD }, {})).toEqual({
			update: {},
			skipped: ['u1'],
		})
	})

	it('ignores a record that holds no surname', () => {
		expect(
			toRemoveUpdate({ u1: { firstName: 'Ada', lastInitial: 'L' } }, {}),
		).toEqual({ update: {}, skipped: [] })
	})
})
