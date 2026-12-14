#!/usr/bin/env node
import { pathToFileURL } from 'node:url'
import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getDatabase } from 'firebase-admin/database'
import { getStorage } from 'firebase-admin/storage'

import { DATABASE_PATHS } from '../src/constants/api/databasePaths.js'
import { adminKeyProblem } from './admin-key.mjs'

const USAGE =
	'Usage: GOOGLE_APPLICATION_CREDENTIALS=<key.json> npm run account:delete -- <email> [--write]'

// The same data Delete account removes in the app; messages the account sent stay with the other traveller
export const accountDataPaths = (uid) => [
	DATABASE_PATHS.TRAVELLER(uid),
	DATABASE_PATHS.TRAVELLER_PRIVATE(uid),
	DATABASE_PATHS.PUBLIC_TRIP(uid),
	DATABASE_PATHS.USER_CONVERSATIONS(uid),
	DATABASE_PATHS.LEGACY_MESSAGES(uid),
	DATABASE_PATHS.MESSAGE_SENT_AT(uid),
]

export const photoFolder = (uid) => `images/${uid}/`

// Data first and the account last, as in the app, so a failure part-way leaves an account the script can be run on again
export const deleteAccountData = async ({ uid, db, bucket, auth }) => {
	await db
		.ref()
		.update(
			Object.fromEntries(
				accountDataPaths(uid).map((path) => [path, null]),
			),
		)
	await bucket.deleteFiles({ prefix: photoFolder(uid) })
	await auth.deleteUser(uid)
}

const run = async () => {
	const args = process.argv.slice(2)
	const write = args.includes('--write')
	const email = args.find((arg) => !arg.startsWith('--'))
	const databaseURL = process.env.VITE_BACKEND_BASE_URL
	const storageBucket = process.env.VITE_FIREBASE_STORAGE_BUCKET

	const keyProblem = adminKeyProblem()

	if (!email || keyProblem || !databaseURL || !storageBucket) {
		console.error(
			keyProblem ??
				'Give the account email. VITE_BACKEND_BASE_URL and VITE_FIREBASE_STORAGE_BUCKET (from .env) must point to the database and bucket.',
		)
		console.error(USAGE)
		process.exit(1)
	}

	initializeApp({
		credential: applicationDefault(),
		databaseURL,
		storageBucket,
	})

	try {
		const auth = getAuth()
		const { uid } = await auth.getUserByEmail(email)
		const bucket = getStorage().bucket()

		if (!write) {
			const [photos] = await bucket.getFiles({ prefix: photoFolder(uid) })
			console.log(
				`Would delete ${email} (${uid}): ${accountDataPaths(uid).join(', ')}, ${photos.length} photo files, then the account. Re-run with -- --write to delete.`,
			)
			process.exit(0)
		}

		await deleteAccountData({ uid, db: getDatabase(), bucket, auth })
		console.log(`Deleted ${email} (${uid}) and its data.`)
		process.exit(0)
	} catch (error) {
		console.error(error.message)
		process.exit(1)
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) run()
