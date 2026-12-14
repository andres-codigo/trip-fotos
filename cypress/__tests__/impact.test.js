import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { CAPTURES, E2E_SPECS, affectedCaptures, affectedSpecs } from '../impact'

const root = path.resolve(import.meta.dirname, '../..')

describe('the impact manifest', () => {
	it('names every capture in capture.cy.js, and nothing else', () => {
		const script = fs.readFileSync(
			path.join(root, 'cypress/ui-check/capture.cy.js'),
			'utf8',
		)
		const ids = [...script.matchAll(/^\t\tcapture\(\s*'([\w-]+)'/gm)].map(
			([, id]) => id,
		)

		expect(ids.sort()).toEqual(Object.keys(CAPTURES).sort())
	})

	// A capture that shows the Travellers list is retaken when the list changes, or main keeps an old shot of it
	it('gives every capture that visits the Travellers list the travellers area', () => {
		const script = fs.readFileSync(
			path.join(root, 'cypress/ui-check/capture.cy.js'),
			'utf8',
		)
		const blocks = script.split(/^\t\tcapture\(\s*'/m).slice(1)
		const visiting = blocks
			.filter((block) => /visit\(PATHS\.TRAVELLERS\)/.test(block))
			.map((block) => block.match(/^[\w-]+/)[0])
		const missing = visiting.filter(
			(id) => !CAPTURES[id].areas.includes('travellers'),
		)

		expect(visiting.length).toBeGreaterThan(0)
		expect(missing).toEqual([])
	})

	it('names every E2E spec, and nothing else', () => {
		const specs = fs
			.globSync('cypress/e2e/**/*.cy.js', { cwd: root })
			.sort()

		expect(Object.keys(E2E_SPECS).sort()).toEqual(specs)
	})
})

describe('affectedCaptures', () => {
	it('runs only the captures of the page a change touches', () => {
		// verify-gate shows the thread's verify note in place of the reply box
		expect(affectedCaptures(['src/pages/messages/Messages.jsx'])).toEqual([
			'verify-gate',
			'messages-states',
			'messages-fallback',
			'messages-empty',
			'message-too-soon',
			'landscape-phones',
		])
	})

	it('reads a component folder as the area that owns it', () => {
		const ids = affectedCaptures([
			'src/components/forms/trip-photos/TripPhotos.jsx',
		])

		expect(ids).toContain('edit-states')
		expect(ids).not.toContain('messages-states')
		expect(ids).not.toContain('register-files')
	})

	it('runs every capture for a shared file no area claims', () => {
		for (const file of [
			'src/components/ui/button/BaseButton.jsx',
			'src/styles/index.css',
			'src/components/layout/footer/Footer.jsx',
		]) {
			expect(affectedCaptures([file])).toEqual(Object.keys(CAPTURES))
		}
	})

	it('runs the captures that show the header for a header, main nav or tab bar change', () => {
		for (const file of [
			'src/components/layout/header/Header.jsx',
			'src/components/layout/main-nav/MainNav.jsx',
			'src/components/layout/tab-bar/TabBar.jsx',
		]) {
			expect(affectedCaptures([file])).toEqual([
				'public-pages',
				'account-menu',
				'landscape-phones',
			])
		}
	})

	it('runs every capture when the capture script or the seed changes', () => {
		expect(affectedCaptures(['scripts/seed-emulators.mjs'])).toHaveLength(
			Object.keys(CAPTURES).length,
		)
	})

	it('ignores tests, test ids and files outside the app', () => {
		expect(
			affectedCaptures([
				'src/pages/messages/__tests__/Messages.test.jsx',
				'src/components/ui/button/__tests__/BaseButton.cy.jsx',
				'src/constants/test/ui-constants.js',
				'README.md',
			]),
		).toEqual([])
	})

	it('ignores docs and Vitest helpers in src, and the tooling no capture loads', () => {
		expect(
			affectedCaptures([
				'src/constants/README.md',
				'src/testUtils/vitest/failOnConsole.js',
				'src/testUtils/configureTestStore.js',
				'cypress/support/component.js',
				'cypress/support/component-index.html',
				'cypress/support/utils/__tests__/animations.test.js',
				'cypress/ui-check/__tests__/selection.test.js',
			]),
		).toEqual([])
	})

	it('runs every capture when the selectors the specs read change', () => {
		expect(
			affectedCaptures(['src/testUtils/cypress/selectors.js']),
		).toHaveLength(Object.keys(CAPTURES).length)
	})
})

describe('affectedSpecs', () => {
	it('runs the specs for the page a change touches', () => {
		// EmailVerification checks the edit page's verify note
		expect(affectedSpecs(['src/pages/edit-trip/EditTrip.jsx'])).toEqual([
			'cypress/e2e/app/EmailVerification.cy.js',
			'cypress/e2e/pages/EditTrip.cy.js',
		])
	})

	it('runs a changed spec even when no app file changed', () => {
		expect(affectedSpecs(['cypress/e2e/pages/Privacy.cy.js'])).toEqual([
			'cypress/e2e/pages/Privacy.cy.js',
		])
	})

	it('runs every spec when the support code or a shared file changes', () => {
		const all = Object.keys(E2E_SPECS)

		expect(affectedSpecs(['cypress/support/commands.js'])).toEqual(all)
		expect(affectedSpecs(['cypress/support/component.js'])).toEqual([])
		expect(affectedSpecs(['src/app/App.jsx'])).toEqual(all)
		expect(
			affectedSpecs(['src/components/layout/header/Header.jsx']),
		).toEqual(all)
	})
})
