#!/usr/bin/env node
import { pathToFileURL } from 'node:url'
import zlib from 'node:zlib'
import { initializeApp, deleteApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getDatabase } from 'firebase-admin/database'
import { getStorage } from 'firebase-admin/storage'

import {
	MOCK_LEGACY_CITIES,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRAVELLERS,
	MOCK_TRIP_TAGS,
	MOCK_TRIP_TAGS_SOLO,
} from '../src/constants/test/mock-data/mock-travellers.js'
import {
	MOCK_OTHER_USER,
	MOCK_USER,
} from '../src/constants/test/mock-data/mock-user.js'
import { MOCK_THREADS } from '../src/constants/test/mock-data/mock-messages.js'
import { toPublicTrips } from '../src/utils/publicTrip/index.js'
import { conversationId } from '../src/utils/conversationId/index.js'

const PROJECT_ID = 'demo-trip-fotos'
const DATABASE_URL = `https://${PROJECT_ID}-default-rtdb.firebaseio.com`
const BUCKET = `${PROJECT_ID}.appspot.com`
const STORAGE_ORIGIN = 'http://127.0.0.1:9199'
// The REST endpoint an upload goes to, for the specs that test the Storage rules directly
export const STORAGE_OBJECTS_URL = `${STORAGE_ORIGIN}/v0/b/${BUCKET}/o`
const REQUIRED_HOSTS = [
	'FIREBASE_AUTH_EMULATOR_HOST',
	'FIREBASE_DATABASE_EMULATOR_HOST',
	'FIREBASE_STORAGE_EMULATOR_HOST',
]

const PASSWORD = 'seed-password-1'

export const SEED_USERS = Object.freeze({
	STANDARD: { uid: 'seed-standard', email: 'standard@example.com' },
	TRAVELLER_ONE: { uid: 'seed-traveller-one', email: 'one@example.com' },
	TRAVELLER_TWO: { uid: 'seed-traveller-two', email: 'two@example.com' },
})
export const SEED_PASSWORD = PASSWORD
// No account or card: a traveller who has since deleted their profile
export const SEED_FORMER_ID = 'seed-former'

// Legacy city ids: the app's own from the mock data, the rest ids an older record could hold, which formatCity capitalises
const CITY = Object.freeze({
	PRAGUE: MOCK_LEGACY_CITIES.PRAGUE.id,
	TOKYO: MOCK_LEGACY_CITIES.TOKYO.id,
	VIENNA: 'vienna',
	KRAKOW: 'krakow',
	PARIS: 'paris',
	LISBON: 'lisbon',
	ROME: 'rome',
	OSLO: 'oslo',
})

// One city per badge tone (see getToneIndex), so every tone renders
const CITIES_ALL_TONES = [
	CITY.VIENNA,
	CITY.PRAGUE,
	CITY.KRAKOW,
	CITY.PARIS,
	CITY.LISBON,
	CITY.ROME,
	CITY.TOKYO,
	CITY.OSLO,
]

const WIDTH = 640
const HEIGHT = 480
// GLOBAL.IMAGE_THUMBNAIL_WIDTHS; the app never upscales, so a thumbnail wider than the photo keeps its size
const THUMBNAIL_WIDTHS = [320, 640]
const PHOTO_COLOURS = ['3b82f6', '10b981', 'f59e0b', 'ef4444']
// One description per photo, in the trip's cities, so the Reorder list and the alt text read as real places
const PHOTO_ALTS = [
	'Charles Bridge at sunrise',
	'Schönbrunn Palace gardens',
	'Tram 28 climbing through Alfama',
	'Trevi Fountain at night',
]
// The city each description is in, by position, so the detail captions and the Edit selects have something to show
const PHOTO_CITIES = [CITY.PRAGUE, CITY.VIENNA, CITY.LISBON, CITY.ROME]

// A solid-colour PNG, so the seeded photos are real Storage objects that delete and edit like uploaded ones
export const solidPng = (hex, width, height) => {
	const pixel = Buffer.from(hex, 'hex')
	const line = Buffer.concat([Buffer.alloc(1), Buffer.alloc(width * 3)])
	for (let x = 0; x < width; x++) pixel.copy(line, 1 + x * 3)
	const chunk = (type, body) => {
		const length = Buffer.alloc(4)
		length.writeUInt32BE(body.length)
		const typed = Buffer.concat([Buffer.from(type, 'latin1'), body])
		const crc = Buffer.alloc(4)
		crc.writeUInt32BE(zlib.crc32(typed))
		return Buffer.concat([length, typed, crc])
	}
	const header = Buffer.alloc(13)
	header.writeUInt32BE(width, 0)
	header.writeUInt32BE(height, 4)
	header[8] = 8
	header[9] = 2
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk('IHDR', header),
		chunk(
			'IDAT',
			zlib.deflateSync(Buffer.concat(Array(height).fill(line))),
		),
		chunk('IEND', Buffer.alloc(0)),
	])
}

// Fixed paths and tokens, so the download URLs (and the captures that show them) are the same on every seed
const storageObject = (index, colour, variant, width, height) => {
	const name = `seed-${index}-${variant}${colour}.png`
	const path = `images/${SEED_USERS.TRAVELLER_ONE.uid}/${name}`
	const token = `seed-${index}-${variant.replace(/-$/, '') || 'full'}`
	return {
		path,
		token,
		colour,
		width,
		height,
		url: `${STORAGE_ORIGIN}/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`,
	}
}

export const buildPhotos = () =>
	PHOTO_COLOURS.map((colour, index) => ({
		file: storageObject(index, colour, '', WIDTH, HEIGHT),
		thumbnails: THUMBNAIL_WIDTHS.map((width) => {
			const scale = Math.min(1, width / Math.min(WIDTH, HEIGHT))
			return {
				width,
				...storageObject(
					index,
					colour,
					`${width}w-`,
					Math.round(WIDTH * scale),
					Math.round(HEIGHT * scale),
				),
			}
		}),
	}))

export const storageObjects = () =>
	buildPhotos().flatMap(({ file, thumbnails }) => [file, ...thumbnails])

export const buildTravellers = () => {
	const photos = buildPhotos()
	return {
		[SEED_USERS.TRAVELLER_ONE.uid]: {
			firstName: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
			lastInitial: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.lastInitial,
			title: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.title,
			tripDescription:
				MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripDescription,
			tripStart: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripStart,
			tripEnd: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripEnd,
			cities: CITIES_ALL_TONES,
			...MOCK_TRIP_TAGS,
			...MOCK_TRAVELLER_PROFILE,
			files: photos.map(({ file }) => file.url),
			fileDimensions: photos.map(() => ({
				width: WIDTH,
				height: HEIGHT,
			})),
			fileThumbnails: photos.map(({ thumbnails }) =>
				thumbnails.map(({ width, url }) => ({ width, url })),
			),
			fileAlts: PHOTO_ALTS,
			fileCities: PHOTO_CITIES,
			registered: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.registered,
		},
		[SEED_USERS.TRAVELLER_TWO.uid]: {
			firstName: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.firstName,
			lastInitial: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.lastInitial,
			title: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.title,
			tripDescription:
				MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.tripDescription,
			daysInCity: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.daysInCity,
			cities: [CITY.TOKYO],
			...MOCK_TRIP_TAGS_SOLO,
			registered: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO.registered,
		},
	}
}

// The surnames only their owners may read
export const buildTravellerPrivate = () => ({
	[SEED_USERS.TRAVELLER_ONE.uid]: {
		lastName: MOCK_USER.LAST_NAME,
	},
	[SEED_USERS.TRAVELLER_TWO.uid]: {
		lastName: MOCK_OTHER_USER.LAST_NAME,
	},
})

const thread = (me, other, messages, now, { readThrough }) => {
	const cid = conversationId(me, other)
	const stored = messages.map(({ id, fromOther, message, ago }) => ({
		id,
		senderId: fromOther ? other : me,
		message,
		createdAt: now - ago,
	}))
	const last = stored.at(-1)
	const summary = (otherId) => ({
		otherId,
		lastId: last.id,
		lastMessage: last.message,
		lastSenderId: last.senderId,
		lastAt: last.createdAt,
	})
	return {
		cid,
		messages: Object.fromEntries(
			stored.map(({ id, ...message }) => [id, message]),
		),
		[me]: {
			...summary(other),
			readAt: stored.find(({ id }) => id === readThrough).createdAt,
		},
		[other]: summary(me),
	}
}

// `now` lets /ui-check seed against the clock it freezes, so "12 min ago" reads the same in every run. One thread both seeded travellers wrote in (its last messages unread for the first), one from a former traveller, and one email-only message
export const buildConversations = (now = Date.now()) => {
	const one = SEED_USERS.TRAVELLER_ONE.uid
	const two = SEED_USERS.TRAVELLER_TWO.uid
	const twoSided = thread(one, two, MOCK_THREADS.TWO_SIDED, now, {
		readThrough: MOCK_THREADS.TWO_SIDED_READ_THROUGH,
	})
	const former = thread(one, SEED_FORMER_ID, MOCK_THREADS.FORMER, now, {
		readThrough: MOCK_THREADS.FORMER.at(-1).id,
	})
	const { id, ...legacy } = MOCK_THREADS.LEGACY
	return {
		conversations: {
			[twoSided.cid]: { messages: twoSided.messages },
			[former.cid]: { messages: former.messages },
		},
		// The former traveller's own entries went with their profile
		userConversations: {
			[one]: { [twoSided.cid]: twoSided[one], [former.cid]: former[one] },
			[two]: { [twoSided.cid]: twoSided[two] },
		},
		legacyMessages: { [one]: { [id]: legacy } },
	}
}

export const assertEmulatorsOnly = (env = process.env) => {
	const missing = REQUIRED_HOSTS.filter((name) => !env[name])
	if (missing.length > 0) {
		throw new Error(
			`Refusing to seed: ${missing.join(' and ')} must be set, so this can never write to the live project.`,
		)
	}
}

// A fresh app each call, deleted after, so the database connection never
// keeps the process alive or leaks between cy.task calls
const withEmulators = async (work) => {
	assertEmulatorsOnly()
	const app = initializeApp(
		{ projectId: PROJECT_ID, databaseURL: DATABASE_URL },
		`seed-${Date.now()}`,
	)
	try {
		return await work(
			getAuth(app),
			getDatabase(app),
			getStorage(app).bucket(BUCKET),
		)
	} finally {
		await deleteApp(app)
	}
}

// Every image goes first, so a photo a capture uploaded or deleted is back to the seed too
const writePhotos = async (bucket) => {
	await bucket.deleteFiles({ prefix: 'images/' })
	await Promise.all(
		storageObjects().map(({ path, token, colour, width, height }) =>
			bucket.file(path).save(solidPng(colour, width, height), {
				contentType: 'image/png',
				metadata: {
					metadata: {
						firebaseStorageDownloadTokens: token,
						userId: SEED_USERS.TRAVELLER_ONE.uid,
					},
				},
			}),
		),
	)
}

const writeData = async (db, bucket, now) => {
	await writePhotos(bucket)
	const travellers = buildTravellers()
	await db.ref().set({
		travellers,
		travellerPrivate: buildTravellerPrivate(),
		publicTrips: toPublicTrips(travellers),
		...buildConversations(now),
	})
}

const seed = async (auth, db, bucket, now) => {
	// Clear first so a re-run always starts from the same state
	const { users } = await auth.listUsers(1000)
	if (users.length > 0) {
		await auth.deleteUsers(users.map(({ uid }) => uid))
	}

	for (const { uid, email } of Object.values(SEED_USERS)) {
		await auth.createUser({
			uid,
			email,
			password: PASSWORD,
			emailVerified: true,
		})
	}

	await writeData(db, bucket, now)
}

export const seedEmulators = ({ now } = {}) =>
	withEmulators(async (auth, db, bucket) => {
		await seed(auth, db, bucket, now)
		return null
	})

// A capture that deletes its own account leaves the seeded users incomplete
export const needsFullSeed = (users) => {
	const uids = new Set(users.map(({ uid }) => uid))
	return Object.values(SEED_USERS).some(({ uid }) => !uids.has(uid))
}

// Accounts a capture signed up, which the next one could otherwise meet under the same fixed email
export const extraUids = (users) => {
	const seeded = new Set(Object.values(SEED_USERS).map(({ uid }) => uid))
	return users.map(({ uid }) => uid).filter((uid) => !seeded.has(uid))
}

// The database, photos and extra accounts only, so cy.session stays valid; a full seed when a seeded account is gone, which the caller must follow by clearing the saved sessions
export const resetEmulatorData = ({ now } = {}) =>
	withEmulators(async (auth, db, bucket) => {
		const { users } = await auth.listUsers(1000)
		if (needsFullSeed(users)) {
			await seed(auth, db, bucket, now)
			return { reseeded: true }
		}
		const extra = extraUids(users)
		if (extra.length > 0) await auth.deleteUsers(extra)
		await writeData(db, bucket, now)
		return { reseeded: false }
	})

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		await seedEmulators()
		console.log('Seeded the Firebase emulators.')
	} catch (error) {
		console.error(error.message)
		process.exit(1)
	}
}
