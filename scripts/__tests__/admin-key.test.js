import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

import { adminKeyProblem } from '../admin-key.mjs'

const run = promisify(execFile)
const MISSING_KEY = '/nonexistent/trip-fotos-admin.json'

const runScript = (script, args = []) =>
	run(process.execPath, [resolve('scripts', script), ...args], {
		env: {
			PATH: process.env.PATH,
			GOOGLE_APPLICATION_CREDENTIALS: MISSING_KEY,
			VITE_BACKEND_BASE_URL: 'https://example.invalid',
			VITE_FIREBASE_STORAGE_BUCKET: 'example.invalid',
		},
	})

describe('adminKeyProblem', () => {
	it('asks for GOOGLE_APPLICATION_CREDENTIALS when it is not set', () => {
		expect(adminKeyProblem('')).toMatch(/GOOGLE_APPLICATION_CREDENTIALS/)
	})

	it('accepts a key file that exists', () => {
		expect(adminKeyProblem(resolve('scripts', 'admin-key.mjs'))).toBeNull()
	})
})

describe.each([
	['delete-account.mjs', ['someone@example.com']],
	['backfill-public-trips.mjs', []],
])('%s', (script, args) => {
	it('stops before Firebase when the key file is missing, saying where to save it', async () => {
		const error = await runScript(script, args).catch((failure) => failure)

		expect(error.code).toBe(1)
		expect(error.stderr).toContain(
			`No service-account key at ${MISSING_KEY}`,
		)
		expect(error.stderr).toContain(
			'~/.config/trip-fotos/keys/trip-fotos-admin.json',
		)
	})
})
