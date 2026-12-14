import { API_DATABASE, DATABASE_PATHS } from '../../../src/constants/api'
import {
	REPLY_BOX_SELECTORS,
	TRAVELLER_REGISTRATION_FORM_SELECTORS,
	VERIFY_EMAIL_NOTE_SELECTORS,
	VERIFY_EMAIL_STRIP_SELECTORS,
} from '../../../src/constants/test/selectors/components'
import { TEST_USERS } from '../../../src/constants/config/users'
import { PATHS } from '../../../src/constants/ui/paths'
import { conversationId } from '../../../src/utils/conversationId'

import {
	performLogin,
	sdkSessionOf,
	signUp,
	verifyByLink,
} from '../../support/utils/authHelpers'
import { MOCK_LEGACY_CITIES } from '../../../src/constants/test/mock-data/mock-travellers'
import { EMULATOR_OWNER_AUTH } from '../../../src/constants/test/mock-data/mock-api'

const REQUEST_TIMEOUT = 10000
const PROJECT = () => Cypress.expose('FIREBASE_PROJECT_ID')
const AUTH_EMULATOR = () => new URL(Cypress.expose('API_URL')).origin
const STORAGE_ORIGIN = 'http://127.0.0.1:9199'
const BUCKET = () => `${PROJECT()}.appspot.com`

const ME = () => TEST_USERS.TRAVELLER.ID
const OTHER = () => TEST_USERS.OTHER_TRAVELLER.ID

// The emulator's admin API, as an account made before verification was asked for would be
const markUnverified = (uid) =>
	cy.request({
		method: 'POST',
		url: `${AUTH_EMULATOR()}/identitytoolkit.googleapis.com/v1/projects/${PROJECT()}/accounts:update`,
		headers: { Authorization: EMULATOR_OWNER_AUTH },
		body: { localId: uid, emailVerified: false },
	})

const signInUnverifiedTraveller = () => {
	cy.resetEmulators()
	markUnverified(ME())
	performLogin(TEST_USERS.TRAVELLER.EMAIL, TEST_USERS.TRAVELLER.PASSWORD)
}

// The unverified traveller's saved session would otherwise serve a later spec that signs in as them without re-seeding
after(() => Cypress.session.clearAllSavedSessions())

// Talks to the emulators directly, as a script could, so a pass proves the rules and not just the notices
describe('Verified email rules', () => {
	const database = (method, path, token, body) =>
		cy.request({
			method,
			url: `${Cypress.expose('VITE_DATABASE_URL')}/${path}.json`,
			qs: { ns: Cypress.expose('VITE_DATABASE_NAMESPACE'), auth: token },
			body,
			failOnStatusCode: false,
		})
	const upload = (uid, token) =>
		cy.request({
			method: 'POST',
			url: `${STORAGE_ORIGIN}/v0/b/${BUCKET()}/o`,
			qs: { name: `images/${uid}/rules-test.png` },
			headers: {
				Authorization: `Firebase ${token}`,
				'Content-Type': 'image/png',
			},
			body: 'png',
			failOnStatusCode: false,
		})
	const signedIn = (callback) =>
		cy.window().then((win) => callback(sdkSessionOf(win)))
	const trip = {
		firstName: 'Rules',
		lastInitial: 'T',
		title: 'Rules test',
		tripDescription: 'Checking the verified email rules.',
		cities: [MOCK_LEGACY_CITIES.TOKYO.id],
		files: ['https://example.com/photo.jpg'],
	}
	const PUSH_ID = '-ORulesTest000000002'
	const cid = () => conversationId(ME(), OTHER())
	// The message with the send stamp the rules require beside it, as the app sends them
	const message = (userId) => ({
		[DATABASE_PATHS.CONVERSATION_MESSAGE(cid(), PUSH_ID)]: {
			senderId: userId,
			message: 'Hello from rules.',
			createdAt: API_DATABASE.SERVER_TIMESTAMP,
		},
		[DATABASE_PATHS.MESSAGE_SENT_AT(userId)]: API_DATABASE.SERVER_TIMESTAMP,
	})

	describe('unverified', () => {
		beforeEach(signInUnverifiedTraveller)

		it('refuses a trip and its public summary', () => {
			signedIn(({ userId, token }) => {
				database(
					API_DATABASE.PUT,
					DATABASE_PATHS.TRAVELLER(userId),
					token,
					trip,
				)
					.its('status')
					.should('be.oneOf', [401, 403])
				database(
					API_DATABASE.PUT,
					DATABASE_PATHS.PUBLIC_TRIP(userId),
					token,
					{
						firstName: 'Rules',
						title: 'Rules test',
						cities: { tokyo: true },
					},
				)
					.its('status')
					.should('be.oneOf', [401, 403])
			})
		})

		it('refuses a message', () => {
			signedIn(({ userId, token }) =>
				database(API_DATABASE.PATCH, '', token, message(userId))
					.its('status')
					.should('be.oneOf', [401, 403]),
			)
		})

		it('refuses a photo upload', () => {
			signedIn(({ userId, token }) =>
				upload(userId, token).its('status').should('eq', 403),
			)
		})

		it('still lets them delete their trip', () => {
			signedIn(({ userId, token }) => {
				database(
					API_DATABASE.DELETE,
					DATABASE_PATHS.TRAVELLER(userId),
					token,
				)
					.its('status')
					.should('eq', 200)
				database(
					API_DATABASE.DELETE,
					DATABASE_PATHS.PUBLIC_TRIP(userId),
					token,
				)
					.its('status')
					.should('eq', 200)
			})
		})
	})

	describe('verified', () => {
		beforeEach(() => {
			cy.resetEmulators()
			performLogin(
				TEST_USERS.TRAVELLER.EMAIL,
				TEST_USERS.TRAVELLER.PASSWORD,
			)
		})

		it('accepts the same message and upload', () => {
			signedIn(({ userId, token }) => {
				database(API_DATABASE.PATCH, '', token, message(userId))
					.its('status')
					.should('eq', 200)
				upload(userId, token)
					.then(({ status, body }) => {
						expect(status).to.equal(200)
						return body.name
					})
					.then((name) =>
						cy.request({
							method: 'DELETE',
							url: `${STORAGE_ORIGIN}/v0/b/${BUCKET()}/o/${encodeURIComponent(name)}`,
							headers: { Authorization: `Firebase ${token}` },
						}),
					)
			})
		})
	})
})

describe('Unverified traveller', () => {
	beforeEach(signInUnverifiedTraveller)

	it('shows the verify strip on signed-in pages', () => {
		cy.visit(PATHS.TRAVELLERS)

		cy.get(VERIFY_EMAIL_STRIP_SELECTORS.ROOT, { timeout: REQUEST_TIMEOUT })
			.should('be.visible')
			.and('contain', TEST_USERS.TRAVELLER.EMAIL)
		cy.checkA11y()
	})

	it('shows a note in place of the reply box and the Edit trip form', () => {
		cy.visit(`${PATHS.MESSAGES}/${conversationId(ME(), OTHER())}`)

		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.ROOT, {
			timeout: REQUEST_TIMEOUT,
		}).should('be.visible')
		cy.get(REPLY_BOX_SELECTORS.ROOT).should('not.exist')

		cy.visit(`${PATHS.TRAVELLERS}/${ME()}/edit`)

		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.ROOT, {
			timeout: REQUEST_TIMEOUT,
		}).should('be.visible')
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.ROOT).should('not.exist')
	})
})

describe('Register before and after verifying', () => {
	beforeEach(() => {
		cy.resetEmulators()
	})

	it("shows the note instead of the form, then the form once I've verified", () => {
		const email = `register-${Date.now()}@example.com`
		signUp(email)

		cy.visit(PATHS.REGISTER)

		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.ROOT, {
			timeout: REQUEST_TIMEOUT,
		}).should('contain', email)
		cy.get(VERIFY_EMAIL_STRIP_SELECTORS.ROOT).should('not.exist')
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.ROOT).should('not.exist')
		cy.checkA11y()

		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.CHECK).click()
		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.MESSAGE).should('be.visible')

		verifyByLink(email)
		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.CHECK).click()

		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.ROOT, {
			timeout: REQUEST_TIMEOUT,
		}).should('be.visible')
		cy.get(VERIFY_EMAIL_NOTE_SELECTORS.ROOT).should('not.exist')
	})
})
