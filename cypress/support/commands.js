import { mount } from 'cypress/react'
import { configureStore } from '@reduxjs/toolkit'

import { mountWithProviders } from './commands-support-files/mountWithProviders'
import { animationsSettled } from './utils/animations'
import { successOutcome } from './utils/waitForSuccess'
import { sdkSessionOf } from './utils/authHelpers'

import {
	HEADER_SELECTORS,
	AUTHENTICATION_FORM_SELECTORS,
	COMBOBOX_SELECTORS,
	PHOTO_REORDER_SELECTORS,
	TRAVELLER_REGISTRATION_FORM_SELECTORS,
} from '../../src/constants/test/selectors/components'
import { middleware } from '../../src/store/middleware'
import { MOCK_PHOTON_TOKYO_RESPONSE } from '../../src/constants/test/mock-data/mock-travellers'
import { TEST_USERS } from '../../src/constants/config/users'
import { VIEWPORTS } from '../../src/constants/config/viewports'
import { GLOBAL } from '../../src/constants/ui/global'
import { DATABASE_PATHS } from '../../src/constants/api/databasePaths'
import { EMULATOR_OWNER_AUTH } from '../../src/constants/test/mock-data/mock-api'
import { REQUEST_STATUS } from '../../src/constants/api/status'

////
// HELPERS
////
// A truthy argument signs the mock store in
Cypress.Commands.add('createMockStore', (signedIn = null) => {
	return configureStore({
		middleware,
		reducer: {
			authentication: (state = {}) => state,
			travellers: (state = {}) => state,
			messages: (state = {}) => state,
		},
		preloadedState: {
			authentication: {
				userId: signedIn ? TEST_USERS.STANDARD.ID : null,
				userName: TEST_USERS.STANDARD.NAME,
				userEmail: TEST_USERS.STANDARD.EMAIL,
				emailVerified: Boolean(signedIn),
				sessionChecked: true,
			},
			travellers: {
				travellerName: '',
				isTraveller: false,
				travellers: [],
				lastFetch: null,
				status: REQUEST_STATUS.IDLE,
				error: null,
			},
			messages: {
				conversations: [],
				legacyMessages: [],
				threads: {},
			},
		},
	})
})

Cypress.Commands.add('mountWithProviders', (ui, store, options) => {
	mount(mountWithProviders(ui, store, options))
})

////
// LOGIN
////
Cypress.Commands.add('login', (email, password) => {
	cy.get(AUTHENTICATION_FORM_SELECTORS.EMAIL_INPUT).type(email)
	cy.get(AUTHENTICATION_FORM_SELECTORS.PASSWORD_INPUT).type(password)
	cy.get(AUTHENTICATION_FORM_SELECTORS.LOGIN_SIGNUP_SUBMIT_BUTTON).click()
})

////
//INTERCEPTORS
////

// The app checks traveller registration against the database; specs sign in as a seeded account, so only a spec that needs another answer pins it
Cypress.Commands.add('stubTravellerCheck', (isTraveller = false) => {
	cy.intercept(
		{
			method: 'GET',
			pathname: `/${DATABASE_PATHS.TRAVELLER('*')}.json`,
			query: { shallow: 'true' },
		},
		isTraveller ? { body: { registered: true } } : 'null',
	).as('travellerCheck')
})

// Intercept successful login requests
Cypress.Commands.add('interceptLogin', (method, url) => {
	cy.intercept(method, url).as('loginRequest')
})

////
// CITY SEARCH
////
// Stubs the city search API so tests do not depend on Photon's live results
Cypress.Commands.add(
	'selectCity',
	(query = 'tok', response = MOCK_PHOTON_TOKYO_RESPONSE) => {
		cy.intercept(
			{ method: 'GET', hostname: 'photon.komoot.io' },
			{ statusCode: 200, body: response },
		).as('citySearch')
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.CITY_SEARCH)
			.find(COMBOBOX_SELECTORS.INPUT)
			.type(query)
		cy.wait('@citySearch')
		cy.get(COMBOBOX_SELECTORS.OPTION).first().click()
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.SELECTED_CITY).should(
			'exist',
		)
	},
)

////
// STORAGE CLEANUP
////
// Uploads get a unique path per run, so each test must remove its own;
// the signed-in user's ID token satisfies the owner-delete Storage rule
Cypress.Commands.add('deleteStorageObject', (downloadUrl) => {
	const { origin, pathname } = new URL(downloadUrl)

	cy.window().then((win) => {
		cy.request({
			method: 'DELETE',
			url: `${origin}${pathname}`,
			headers: {
				Authorization: `Firebase ${sdkSessionOf(win).token}`,
			},
		})
			.its('status')
			.should('eq', 204)
	})
})

// Back to the seed data for specs that write
Cypress.Commands.add('resetEmulators', () => {
	cy.task('seedEmulators')
	// The seed recreates the users, which invalidates their cached sessions
	Cypress.session.clearAllSavedSessions()
})

// Waits for `success(win)` but fails as soon as an error dialog shows, rather than running out the timeout
Cypress.Commands.add(
	'waitForSuccess',
	(success, { timeout = 10000, interval = 100 } = {}) => {
		const deadline = Date.now() + timeout
		const poll = () =>
			cy.window({ log: false }).then((win) => {
				const outcome = successOutcome(win, success)
				if (outcome?.error) {
					throw new Error(
						`An error dialog showed instead of success: ${outcome.error}`,
					)
				}
				if (outcome?.done) return
				if (Date.now() > deadline) {
					throw new Error(`No success within ${timeout}ms`)
				}
				cy.wait(interval, { log: false }).then(poll)
			})
		poll()
	},
)

// Reads the record back from the emulator, so a pass means the write reached the database
Cypress.Commands.add('assertTravellerPersisted', (uid, expected) => {
	// The emulator's owner token reads past the rules, which keep traveller records behind sign-in
	cy.request({
		url: `${Cypress.expose('VITE_DATABASE_URL')}/travellers/${uid}.json?ns=${Cypress.expose('VITE_DATABASE_NAMESPACE')}`,
		headers: { Authorization: EMULATOR_OWNER_AUTH },
	})
		.its('body')
		.should('deep.include', expected)
})

////
// VIEWPORTS
////
Cypress.Commands.add('setViewportToMobile', () => {
	cy.window().then((win) => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, win.innerHeight)
	})
})

Cypress.Commands.add('setViewportToLaptop', () => {
	cy.window().then((win) => {
		cy.viewport(VIEWPORTS.LAPTOP.WIDTH, win.innerHeight)
	})
})

Cypress.Commands.add('setViewportToDesktop', () => {
	cy.window().then((win) => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, win.innerHeight)
	})
})

////
// HEADER
////
Cypress.Commands.add('assertHeaderTitleLink', () => {
	cy.get(HEADER_SELECTORS.SITE_HEADER_TITLE_LINK)
		.find('a')
		.then(($siteHeaderTitleLink) => {
			expect($siteHeaderTitleLink.text()).to.equal(GLOBAL.SITE_NAME)
		})
})

////
// ACCESSIBILITY
////
const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

// Read from disk, not imported: the E2E bundler breaks axe's source ("exports is not defined").
// Injected into the app's window so axe audits the app's own document
Cypress.Commands.add('checkA11y', (context, options = {}) => {
	cy.readFile('node_modules/axe-core/axe.min.js', null, { log: false })
		.then((source) =>
			cy.window({ log: false }).then((win) => {
				if (!win.axe) win.eval(Cypress.Buffer.from(source).toString())
				return win
			}),
		)
		// Mid-fade, text blends with what is behind it and fails colour contrast
		.then((win) => animationsSettled(win.document).then(() => win))
		.then((win) =>
			win.axe.run(context ?? win.document, {
				runOnly: { type: 'tag', values: WCAG_AA_TAGS },
				...options,
			}),
		)
		.then(({ violations }) => {
			const summary = violations
				.map(
					({ id, impact, help, nodes }) =>
						`${id} (${impact}): ${help} — ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
				)
				.join('\n')
			expect(violations, summary).to.have.length(0)
		})
})

// Presses a Reorder grip and moves the pointer by dy in steps, as a finger would; release: false keeps holding it
Cypress.Commands.add(
	'dragReorderGrip',
	(index, dy, { release = true } = {}) => {
		cy.get(PHOTO_REORDER_SELECTORS.GRIP)
			.eq(index)
			.then(($grip) => {
				const { left, top, width, height } =
					$grip[0].getBoundingClientRect()
				const y = top + height / 2
				const at = (clientY) => ({
					pointerId: 1,
					pointerType: 'touch',
					isPrimary: true,
					button: 0,
					clientX: left + width / 2,
					clientY,
				})
				cy.wrap($grip).trigger('pointerdown', at(y))
				;[0.25, 0.5, 0.75, 1].forEach((part) =>
					cy.wrap($grip).trigger('pointermove', at(y + dy * part)),
				)
				if (release) cy.wrap($grip).trigger('pointerup', at(y + dy))
			})
	},
)
