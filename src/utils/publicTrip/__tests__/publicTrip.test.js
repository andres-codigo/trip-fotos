import { describe, expect, it } from 'vitest'

import {
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_PHOTO_ALTS,
	MOCK_TRIP_DATES,
} from '@/constants/test'
import {
	byNewestTrip,
	lastInitialOf,
	PUBLIC_EXCERPT_LIMIT,
	publicName,
	toPublicTrip,
	toPublicTrips,
} from '@/utils/publicTrip'

const record = {
	firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
	lastName: 'okafor',
	title: ' Old Prague, then Tokyo night markets ',
	tripDescription: 'Eight slow days in Prague.',
	tripStart: MOCK_TRIP_DATES.START,
	tripEnd: MOCK_TRIP_DATES.END,
	cities: [MOCK_LEGACY_CITIES.PRAGUE.id, MOCK_LEGACY_CITIES.TOKYO.id],
	files: ['photo-1', 'photo-2', 'photo-3', 'photo-4'],
	fileDimensions: [
		{ width: 4, height: 3 },
		{ width: 3, height: 4 },
		{ width: 1, height: 1 },
		{ width: 2, height: 1 },
	],
	fileThumbnails: [
		[{ width: 320, url: 'photo-1-320' }],
		null,
		[{ width: 320, url: 'photo-3-320' }],
		[{ width: 320, url: 'photo-4-320' }],
	],
	fileAlts: [
		MOCK_PHOTO_ALTS.PRAGUE_AT_DUSK,
		'Tokyo at night',
		null,
		'Kyoto in snow',
	],
	registered: '2025-03-20T10:00:00.000Z',
}

describe('toPublicTrip', () => {
	it('keeps only the public fields and the first three photos, in upload order', () => {
		expect(toPublicTrip(record)).toEqual({
			firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
			lastInitial: 'O',
			title: 'Old Prague, then Tokyo night markets',
			tripExcerpt: 'Eight slow days in Prague.',
			cities: [MOCK_LEGACY_CITIES.PRAGUE.id, MOCK_LEGACY_CITIES.TOKYO.id],
			tripStart: MOCK_TRIP_DATES.START,
			tripEnd: MOCK_TRIP_DATES.END,
			daysInCity: null,
			photos: [
				{
					url: 'photo-1',
					dimensions: { width: 4, height: 3 },
					thumbnails: [{ width: 320, url: 'photo-1-320' }],
					alt: MOCK_PHOTO_ALTS.PRAGUE_AT_DUSK,
				},
				{
					url: 'photo-2',
					dimensions: { width: 3, height: 4 },
					thumbnails: null,
					alt: 'Tokyo at night',
				},
				{
					url: 'photo-3',
					dimensions: { width: 1, height: 1 },
					thumbnails: [{ width: 320, url: 'photo-3-320' }],
					alt: null,
				},
			],
		})
	})

	it('cuts the excerpt at the limit, on one line, trimmed', () => {
		const excerptOf = (tripDescription) =>
			toPublicTrip({ ...record, tripDescription }).tripExcerpt

		expect(excerptOf('  Day one.\n\nDay  two.  ')).toBe('Day one. Day two.')
		expect(excerptOf('a'.repeat(PUBLIC_EXCERPT_LIMIT + 50))).toBe(
			'a'.repeat(PUBLIC_EXCERPT_LIMIT),
		)
		expect(excerptOf(`${'a'.repeat(PUBLIC_EXCERPT_LIMIT - 1)} b`)).toBe(
			'a'.repeat(PUBLIC_EXCERPT_LIMIT - 1),
		)
	})

	it('keeps a whole emoji rather than half of one at the cut', () => {
		const excerpt = toPublicTrip({
			...record,
			tripDescription: `${'a'.repeat(PUBLIC_EXCERPT_LIMIT - 1)}🌸 more`,
		}).tripExcerpt

		expect(excerpt).toBe('a'.repeat(PUBLIC_EXCERPT_LIMIT - 1))
	})

	it.each([
		['no description', undefined],
		['a blank description', '   '],
	])('leaves the excerpt null for %s', (_, tripDescription) => {
		expect(
			toPublicTrip({ ...record, tripDescription }).tripExcerpt,
		).toBeNull()
	})

	it('keeps every photo of a trip with three or fewer', () => {
		const photoUrls = (files) =>
			toPublicTrip({ ...record, files }).photos.map(({ url }) => url)

		expect(photoUrls(['photo-1'])).toEqual(['photo-1'])
		expect(photoUrls(['photo-1', 'photo-2', 'photo-3'])).toEqual([
			'photo-1',
			'photo-2',
			'photo-3',
		])
	})

	it.each([
		['no list', undefined],
		['an empty list', []],
	])('keeps no photos for %s', (_, files) => {
		expect(toPublicTrip({ ...record, files }).photos).toBeNull()
	})

	it('never copies the description past the excerpt, the full last name, a fourth photo or the registration time', () => {
		const json = JSON.stringify(
			toPublicTrip({
				...record,
				tripDescription: `${'a'.repeat(PUBLIC_EXCERPT_LIMIT)} Private words.`,
			}),
		)

		for (const secret of [
			'Private words',
			'okafor',
			'photo-4',
			'Kyoto in snow',
			'2025-03-20T10',
		]) {
			expect(json).not.toContain(secret)
		}
	})

	// The database drops null entries, so photo 2's missing alt leaves key 1 out
	it('matches each photo to its own fields in lists the database stored as objects', () => {
		const { photos } = toPublicTrip({
			...record,
			files: { 0: 'photo-1', 1: 'photo-2', 2: 'photo-3' },
			fileThumbnails: { 2: [{ width: 320, url: 'photo-3-320' }] },
			fileAlts: { 0: MOCK_PHOTO_ALTS.PRAGUE_AT_DUSK, 2: 'Kyoto in snow' },
		})

		expect(photos.map(({ alt }) => alt)).toEqual([
			MOCK_PHOTO_ALTS.PRAGUE_AT_DUSK,
			null,
			'Kyoto in snow',
		])
		expect(photos.map(({ thumbnails }) => thumbnails)).toEqual([
			null,
			null,
			[{ width: 320, url: 'photo-3-320' }],
		])
	})

	it.each([
		[' Ørsted', 'Ø'],
		['𝒜da', '𝒜'],
		['okafor', 'O'],
		['  ', null],
		[undefined, null],
	])(
		'takes the initial of %j as %j, a whole character',
		(lastName, initial) => {
			expect(lastInitialOf(lastName)).toBe(initial)
		},
	)

	it('keeps the initial of a record that no longer holds the surname', () => {
		expect(toPublicTrip({ lastInitial: 'O' }).lastInitial).toBe('O')
	})

	it('leaves out what the record does not have', () => {
		expect(
			toPublicTrip({
				firstName: MOCK_PEOPLE.KOFI.FIRST_NAME,
				daysInCity: 8,
			}),
		).toEqual({
			firstName: MOCK_PEOPLE.KOFI.FIRST_NAME,
			lastInitial: null,
			title: null,
			tripExcerpt: null,
			cities: null,
			tripStart: null,
			tripEnd: null,
			daysInCity: 8,
			photos: null,
		})
	})
})

describe('publicName', () => {
	it('shows the first name and last initial', () => {
		expect(
			publicName({
				firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
				lastInitial: 'O',
			}),
		).toBe('Amara O.')
	})

	it('shows the first name alone with no initial', () => {
		expect(
			publicName({
				firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
				lastInitial: null,
			}),
		).toBe(MOCK_PEOPLE.AMARA.FIRST_NAME)
	})
})

describe('byNewestTrip', () => {
	it('puts the latest start first and undated trips last', () => {
		const trips = [
			{ id: 'old', tripStart: '2024-01-01' },
			{ id: 'undated' },
			{ id: 'new', tripStart: '2025-06-01' },
		]

		expect(trips.sort(byNewestTrip).map(({ id }) => id)).toEqual([
			'new',
			'old',
			'undated',
		])
	})
})

describe('toPublicTrips', () => {
	it('keys each summary by its traveller', () => {
		expect(toPublicTrips({ amara: record })).toEqual({
			amara: toPublicTrip(record),
		})
	})

	it('returns no summaries for no travellers', () => {
		expect(toPublicTrips(null)).toEqual({})
	})
})
