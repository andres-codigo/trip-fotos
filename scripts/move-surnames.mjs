#!/usr/bin/env node
import { pathToFileURL } from 'node:url'

import { lastInitialOf } from '../src/utils/publicTrip/index.js'
import { DATABASE_PATHS } from '../src/constants/api/databasePaths.js'
import { adminKeyProblem } from './admin-key.mjs'

const USAGE =
	'Usage: GOOGLE_APPLICATION_CREDENTIALS=<key.json> npm run surnames:move [-- --remove] [-- --write]'

// Copy runs before the merge and leaves each surname on the record, as the live app still shows it from there; the record's value wins, as the live app may have changed it since an earlier copy
export const toCopyUpdate = (travellers = {}, surnames = {}) => {
	const update = {}
	for (const [uid, traveller] of Object.entries(travellers ?? {})) {
		const lastName = traveller?.lastName
		if (typeof lastName !== 'string' || !lastName.trim()) continue
		if (surnames?.[uid]?.lastName !== lastName) {
			update[DATABASE_PATHS.TRAVELLER_LAST_NAME(uid)] = lastName
		}
		const lastInitial = lastInitialOf(lastName)
		if (traveller.lastInitial !== lastInitial) {
			update[DATABASE_PATHS.TRAVELLER_FIELD(uid, 'lastInitial')] =
				lastInitial
		}
	}
	return update
}

// Remove runs after the merge, and only where the owner-only copy exists, so no surname is lost
export const toRemoveUpdate = (travellers = {}, surnames = {}) => {
	const update = {}
	const skipped = []
	for (const [uid, traveller] of Object.entries(travellers ?? {})) {
		if (traveller?.lastName === undefined) continue
		if (surnames?.[uid]?.lastName) {
			update[DATABASE_PATHS.TRAVELLER_FIELD(uid, 'lastName')] = null
		} else {
			skipped.push(uid)
		}
	}
	return { update, skipped }
}

const run = async () => {
	const args = process.argv.slice(2)
	const write = args.includes('--write')
	const remove = args.includes('--remove')
	const databaseURL = process.env.VITE_BACKEND_BASE_URL

	const keyProblem = adminKeyProblem()

	if (keyProblem || !databaseURL) {
		console.error(
			keyProblem ??
				'VITE_BACKEND_BASE_URL (from .env) must point to the database.',
		)
		console.error(USAGE)
		process.exit(1)
	}

	const { applicationDefault, initializeApp } =
		await import('firebase-admin/app')
	const { getDatabase } = await import('firebase-admin/database')
	initializeApp({ credential: applicationDefault(), databaseURL })

	try {
		const db = getDatabase()
		const [travellers, surnames] = await Promise.all(
			[DATABASE_PATHS.TRAVELLERS, DATABASE_PATHS.TRAVELLERS_PRIVATE].map(
				async (path) => (await db.ref(path).get()).val(),
			),
		)

		if (remove) {
			const { update, skipped } = toRemoveUpdate(travellers, surnames)
			const count = Object.keys(update).length
			if (skipped.length) {
				console.log(
					`${skipped.length} records have no owner-only copy yet and keep their surname: run without --remove first.`,
				)
			}
			if (write) {
				await db.ref().update(update)
				console.log(`Removed ${count} surnames from /travellers.`)
			} else {
				console.log(
					`${count} surnames would be removed from /travellers. Re-run with -- --remove --write to remove them.`,
				)
			}
		} else {
			const update = toCopyUpdate(travellers, surnames)
			const count = Object.keys(update).length
			if (write) {
				await db.ref().update(update)
				console.log(`Wrote ${count} paths.`)
			} else {
				console.log(
					`${count} paths would be written (owner-only surnames and initials). Re-run with -- --write to write them.`,
				)
			}
		}
		process.exit(0)
	} catch (error) {
		console.error(error.message)
		process.exit(1)
	}
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	await run()
}
