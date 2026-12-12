import { describe, expect, it } from 'vitest'

import { MOCK_THREADS } from '@/constants/test/mock-data/mock-messages'
import { FILE_UPLOAD } from '@/constants/validation'
import { TONE_COUNT, getToneIndex } from '@/utils/getToneIndex'

import { decodePng } from '../../.claude/skills/ui-check/compare.mjs'
import {
	SEED_FORMER_ID,
	SEED_USERS,
	assertEmulatorsOnly,
	buildConversations,
	buildTravellerPrivate,
	buildTravellers,
	extraUids,
	needsFullSeed,
	solidPng,
	storageObjects,
} from '../seed-emulators.mjs'

describe('seed-emulators', () => {
	describe('assertEmulatorsOnly', () => {
		const hosts = {
			FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
			FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000',
			FIREBASE_STORAGE_EMULATOR_HOST: '127.0.0.1:9199',
		}

		it('passes when every emulator host is set', () => {
			expect(() => assertEmulatorsOnly(hosts)).not.toThrow()
		})

		it.each(Object.keys(hosts))('refuses when %s is missing', (name) => {
			const env = { ...hosts, [name]: undefined }

			expect(() => assertEmulatorsOnly(env)).toThrow(
				new RegExp(`${name}.*live project`),
			)
		})

		it('refuses when none is set', () => {
			expect(() => assertEmulatorsOnly({})).toThrow(
				/AUTH.*DATABASE.*STORAGE/,
			)
		})
	})

	describe('seeded data', () => {
		const travellers = buildTravellers()
		const [withPhotos, withoutPhotos] = [
			travellers[SEED_USERS.TRAVELLER_ONE.uid],
			travellers[SEED_USERS.TRAVELLER_TWO.uid],
		]

		it('keeps each surname in the owner-only node, with only its initial on the record', () => {
			const surnames = buildTravellerPrivate()
			Object.entries(travellers).forEach(([uid, traveller]) => {
				expect(traveller).not.toHaveProperty('lastName')
				expect(traveller.lastInitial).toBe(surnames[uid].lastName[0])
			})
		})

		it('has one traveller with several photos and one with none', () => {
			expect(withPhotos.files.length).toBeGreaterThan(1)
			expect(withoutPhotos.files ?? []).toHaveLength(0)
		})

		it('gives every photo the width and height the database rules require', () => {
			expect(withPhotos.fileDimensions).toHaveLength(
				withPhotos.files.length,
			)
			withPhotos.fileDimensions.forEach(({ width, height }) => {
				expect(width).toBeGreaterThan(0)
				expect(height).toBeGreaterThan(0)
			})
		})

		it('describes every photo, within the database rules limit', () => {
			expect(withPhotos.fileAlts).toHaveLength(withPhotos.files.length)
			withPhotos.fileAlts.forEach((alt) => {
				expect(alt.trim()).not.toBe('')
				expect(alt.length).toBeLessThanOrEqual(
					FILE_UPLOAD.ALT_MAX_LENGTH,
				)
			})
		})

		it("places every photo in one of the trip's cities", () => {
			expect(withPhotos.fileCities).toHaveLength(withPhotos.files.length)
			withPhotos.fileCities.forEach((cityId) => {
				expect(withPhotos.cities).toContain(cityId)
			})
		})

		it('points every photo and thumbnail at a Storage emulator object, never an inline data: URL', () => {
			const urls = new Set(storageObjects().map(({ url }) => url))
			const thumbnails = withPhotos.fileThumbnails.flatMap((sizes) =>
				sizes.map(({ url }) => url),
			)

			expect(withPhotos.fileThumbnails).toHaveLength(
				withPhotos.files.length,
			)
			;[...withPhotos.files, ...thumbnails].forEach((url) => {
				expect(url).toMatch(
					/^http:\/\/127\.0\.0\.1:9199\/v0\/b\/demo-trip-fotos\.appspot\.com\/o\/images%2Fseed-traveller-one%2F.+\?alt=media&token=/,
				)
				expect(urls.has(url)).toBe(true)
			})
			expect(urls.size).toBe(storageObjects().length)
		})

		it('sizes each thumbnail with its shortest side at its width, never larger than the photo', () => {
			const [file, ...thumbnails] = storageObjects().slice(0, 3)

			expect([file.width, file.height]).toEqual([640, 480])
			expect(
				thumbnails.map(({ width, height }) => [width, height]),
			).toEqual([
				[427, 320],
				[640, 480],
			])
		})

		it('uses tripDescription and covers all eight badge tones', () => {
			expect(withPhotos.tripDescription).toBeTruthy()
			const tones = new Set(withPhotos.cities.map(getToneIndex))

			expect(tones.size).toBe(TONE_COUNT)
		})

		it('only creates travellers for the traveller users', () => {
			expect(Object.keys(travellers).sort()).toEqual(
				[
					SEED_USERS.TRAVELLER_ONE.uid,
					SEED_USERS.TRAVELLER_TWO.uid,
				].sort(),
			)
		})
	})

	describe('buildConversations', () => {
		const now = Date.UTC(2026, 5, 15, 12)
		const one = SEED_USERS.TRAVELLER_ONE.uid
		const two = SEED_USERS.TRAVELLER_TWO.uid
		const twoSidedId = [one, two].sort().join('_')
		const formerId = [one, SEED_FORMER_ID].sort().join('_')
		const { conversations, userConversations, legacyMessages } =
			buildConversations(now)

		it('stores a thread both travellers wrote in, with the fields the rules require of a message', () => {
			const messages = Object.values(conversations[twoSidedId].messages)

			expect(messages.map(({ senderId }) => senderId)).toEqual([
				two,
				one,
				two,
				one,
				one,
				two,
				one,
				two,
				two,
				two,
			])
			messages.forEach((message) =>
				expect(Object.keys(message).sort()).toEqual([
					'createdAt',
					'message',
					'senderId',
				]),
			)
		})

		it('dates the last message from the clock it is given', () => {
			const last = MOCK_THREADS.TWO_SIDED.at(-1)

			expect(userConversations[one][twoSidedId].lastAt).toBe(
				now - last.ago,
			)
		})

		it('leaves the last messages unread for the first traveller, whom the second wrote to last', () => {
			const entry = userConversations[one][twoSidedId]
			const readThrough = MOCK_THREADS.TWO_SIDED.find(
				({ id }) => id === MOCK_THREADS.TWO_SIDED_READ_THROUGH,
			)

			expect(entry.lastSenderId).toBe(two)
			expect(entry.readAt).toBe(now - readThrough.ago)
			expect(entry.lastAt).toBeGreaterThan(entry.readAt)
			expect(userConversations[two][twoSidedId].otherId).toBe(one)
		})

		it('keeps a read thread from a former traveller, with no entry of their own', () => {
			expect(userConversations[one][formerId].readAt).toBe(
				userConversations[one][formerId].lastAt,
			)
			expect(userConversations[SEED_FORMER_ID]).toBeUndefined()
		})

		it('keeps one email-only message apart from the threads', () => {
			expect(legacyMessages[one][MOCK_THREADS.LEGACY.id]).toEqual({
				userEmail: MOCK_THREADS.LEGACY.userEmail,
				message: MOCK_THREADS.LEGACY.message,
			})
		})
	})

	it('writes a PNG of the given size and colour', () => {
		const image = decodePng(solidPng('3b82f6', 5, 3))

		expect([image.width, image.height]).toEqual([5, 3])
		expect([...image.data.subarray(0, 4)]).toEqual([0x3b, 0x82, 0xf6, 255])
		expect([...image.data.subarray(-4)]).toEqual([0x3b, 0x82, 0xf6, 255])
	})

	describe('needsFullSeed', () => {
		const seeded = Object.values(SEED_USERS).map(({ uid }) => ({ uid }))

		it('keeps the accounts when every seeded user exists, extra users or not', () => {
			expect(needsFullSeed(seeded)).toBe(false)
			expect(needsFullSeed([...seeded, { uid: 'registered' }])).toBe(
				false,
			)
		})

		it('reseeds when a seeded user has deleted their account', () => {
			const withoutTraveller = seeded.filter(
				({ uid }) => uid !== SEED_USERS.TRAVELLER_ONE.uid,
			)

			expect(needsFullSeed(withoutTraveller)).toBe(true)
			expect(needsFullSeed([])).toBe(true)
		})
	})

	describe('extraUids', () => {
		const seeded = Object.values(SEED_USERS).map(({ uid }) => ({ uid }))

		it('names only the accounts the seed does not make', () => {
			expect(extraUids(seeded)).toEqual([])
			expect(extraUids([...seeded, { uid: 'capture-gate-390' }])).toEqual(
				['capture-gate-390'],
			)
		})
	})
})
