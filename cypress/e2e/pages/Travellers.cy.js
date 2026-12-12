import { API_DATABASE, DATABASE_PATHS } from '../../../src/constants/api'
import { AUTH_FORM_CONFIG } from '../../../src/constants/auth'
import {
	AUTHENTICATION_FORM_SELECTORS,
	COMMON_SELECTORS,
	HEADER_SELECTORS,
	PUBLIC_TRAVELLER_ITEM_SELECTORS,
	TRAVELLERS_LIST_SELECTORS,
	FILTER_PILL_SELECTORS,
	TRAVELLERS_WELCOME_SELECTORS,
	TRAVELLER_FILTER_SELECTORS,
	TRAVELLER_ITEM_SELECTORS,
	SHEET_SELECTORS,
} from '../../../src/constants/test/selectors/components'
import { PAGE_SELECTORS } from '../../../src/constants/test/selectors/pages'
import { BASE_URL_CYPRESS, PATHS } from '../../../src/constants/ui/paths'

import {
	MOCK_TRAVELLERS,
	MOCK_TRIP_DATES,
	MOCK_LEGACY_CITIES,
} from '../../../src/constants/test/mock-data/mock-travellers'
import { MOCK_USER } from '../../../src/constants/test/mock-data/mock-user'
import { TEST_USERS } from '../../../src/constants/config/users'
import { VIEWPORTS } from '../../../src/constants/config/viewports'
import {
	TRAVELLER_FILTER_CONFIG,
	TRAVELLERS_LIST_CONFIG,
	TRIP_TAGS,
	TRIP_TAGS_CONFIG,
} from '../../../src/constants/travellers'

import { performLogin, sdkSessionOf } from '../../support/utils/authHelpers'

const loginUrl = BASE_URL_CYPRESS + PATHS.AUTHENTICATION
const REQUEST_TIMEOUT = 10000
describe('Travellers page', () => {
	beforeEach(() => {
		cy.resetEmulators()
		cy.visit(loginUrl)
	})

	describe('Basic Rendering', () => {
		it('has no axe violations', () => {
			performLogin()
			cy.get(PAGE_SELECTORS.TRAVELLERS_MAIN_CONTAINER).should('exist')
			cy.get(TRAVELLERS_LIST_SELECTORS.LOADING, {
				timeout: REQUEST_TIMEOUT,
			}).should('not.exist')

			cy.checkA11y()
		})
	})

	describe('Authentication & User States', () => {
		it('should not show register link when user is logged in and is a traveller', () => {
			performLogin(
				TEST_USERS.TRAVELLER.EMAIL,
				TEST_USERS.TRAVELLER.PASSWORD,
			)

			cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLERS_LIST).should(
				'be.visible',
			)
			cy.get(TRAVELLERS_LIST_SELECTORS.REGISTER_LINK).should('not.exist')
		})

		it('should navigate to register page when register link is clicked', () => {
			performLogin()

			// Wait for initial loading to complete so button is enabled
			cy.get(TRAVELLERS_LIST_SELECTORS.LOADING, {
				timeout: REQUEST_TIMEOUT,
			}).should('not.exist')

			// Ensure the link is enabled (not aria-disabled) before clicking
			cy.get(TRAVELLERS_LIST_SELECTORS.REGISTER_LINK)
				.should('not.have.attr', 'aria-disabled', 'true')
				.click()

			// Wait for redirect
			cy.url({ timeout: REQUEST_TIMEOUT }).should(
				'include',
				PATHS.REGISTER,
			)
		})
	})
})

describe('Travellers page > city filter', () => {
	const { SAMPLE_TRAVELLER_ONE: FIRST, SAMPLE_TRAVELLER_TWO: SECOND } =
		MOCK_TRAVELLERS

	beforeEach(() => {
		cy.resetEmulators()
		performLogin()
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
			'have.length',
			2,
		)
	})

	// The seed gives the first traveller eight cities, Prague and Tokyo among them, and the second only Tokyo
	// From 769px each group sits in a pill's panel; the checkbox is visually hidden inside the chip, so tick it the way a person does, by the chip
	const openPill = (label) =>
		cy
			.contains(TRAVELLER_FILTER_SELECTORS.PILL, label)
			.find(FILTER_PILL_SELECTORS.BUTTON)
			.click()
	const tick = (city) =>
		cy.contains(TRAVELLER_FILTER_SELECTORS.OPTION, city).click()

	it('starts with nothing ticked, narrows to a ticked city and widens again on Show all trips', () => {
		openPill(TRAVELLER_FILTER_CONFIG.CITY_LABEL)
		cy.get(TRAVELLER_FILTER_SELECTORS.CHECKBOX).should('not.be.checked')
		cy.get(TRAVELLER_FILTER_SELECTORS.SHOW_ALL).should(
			'have.attr',
			'aria-disabled',
			'true',
		)

		tick('Prague')
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
			'have.length',
			1,
		)
		cy.contains(FIRST.firstName).should('exist')
		cy.contains(SECOND.firstName).should('not.exist')

		cy.get(TRAVELLER_FILTER_SELECTORS.SHOW_ALL).click()
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
			'have.length',
			2,
		)
		cy.get(TRAVELLER_FILTER_SELECTORS.STATUS).should(
			'have.text',
			'All trips',
		)
	})

	// The seed puts the first traveller's first photo in Prague; the card's thumbnail stays bare and only the viewer names the city
	it("names a photo's city in the viewer opened from a card, with no caption under the thumbnail", () => {
		openPill(TRAVELLER_FILTER_CONFIG.CITY_LABEL)
		tick('Prague')
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
			'have.length',
			1,
		)

		cy.get(COMMON_SELECTORS.BASE_IMAGE_CITY).should('not.exist')
		cy.get(COMMON_SELECTORS.BASE_IMAGE_BUTTON).first().click()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CITY).should(
			'contain.text',
			'Prague',
		)
	})

	// The seed tags the first traveller's trip Couple, Road trip, Hiking and Mid-range, and the second's Solo
	it('narrows to a trip tag, each with its trip count, and shows two tags on the card', () => {
		openPill(TRIP_TAGS_CONFIG.LEGENDS.whoWith)
		cy.contains(
			TRAVELLER_FILTER_SELECTORS.TAG_OPTION,
			`${TRIP_TAGS.COUPLE.label} · 1`,
		).click()

		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM)
			.should('have.length', 1)
			.and('contain.text', FIRST.firstName)
		cy.get(TRAVELLER_ITEM_SELECTORS.TRIP_TAGS)
			.find('li')
			.should(($tags) =>
				expect([...$tags].map((tag) => tag.textContent)).to.deep.equal([
					TRIP_TAGS.COUPLE.label,
					TRIP_TAGS.ROAD_TRIP.label,
				]),
			)
		cy.get(TRAVELLER_FILTER_SELECTORS.STATUS).should(
			'have.text',
			'1 tag selected',
		)

		cy.get(TRAVELLER_FILTER_SELECTORS.SHOW_ALL).click()
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
			'have.length',
			2,
		)
	})

	// Solo leaves only the second traveller, who went to Tokyo alone: the first traveller's other cities fall to 0
	const cityChip = (scope, city) =>
		cy.get(scope).contains(TRAVELLER_FILTER_SELECTORS.OPTION, city)
	const assertSoloCounts = (scope) => {
		cityChip(scope, 'Prague')
			.should('contain.text', '· 0')
			.find('input')
			.should('be.disabled')
		cityChip(scope, 'Tokyo')
			.should('contain.text', '· 1')
			.find('input')
			.should('be.enabled')
	}

	it('greys out the cities a ticked tag rules out in the City pill', () => {
		openPill(TRIP_TAGS_CONFIG.LEGENDS.whoWith)
		cy.contains(
			TRAVELLER_FILTER_SELECTORS.TAG_OPTION,
			TRIP_TAGS.SOLO.label,
		).click()
		openPill(TRAVELLER_FILTER_CONFIG.CITY_LABEL)

		assertSoloCounts(TRAVELLER_FILTER_SELECTORS.LIST)
	})

	it('on a phone, greys out the same cities in the sheet and closes it on a swipe down', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		cy.get(TRAVELLER_FILTER_SELECTORS.TRIGGER).click()
		cy.get(TRAVELLER_FILTER_SELECTORS.SHEET)
			.contains(
				TRAVELLER_FILTER_SELECTORS.TAG_OPTION,
				TRIP_TAGS.SOLO.label,
			)
			.click()

		assertSoloCounts(TRAVELLER_FILTER_SELECTORS.SHEET)
		cy.get(TRAVELLER_FILTER_SELECTORS.SHOW_MATCHES).should(
			'have.text',
			TRAVELLER_FILTER_CONFIG.SHOW_MATCHES(1),
		)

		const touch = (clientY) => {
			const point = { identifier: 0, clientX: 100, clientY }
			return {
				scrollBehavior: false,
				touches: [point],
				changedTouches: [point],
			}
		}
		cy.get(TRAVELLER_FILTER_SELECTORS.SHEET)
			.find(SHEET_SELECTORS.DRAG_HANDLE)
			.trigger('touchstart', touch(300))
			.trigger('touchmove', touch(500))
			.trigger('touchend', { ...touch(500), touches: [] })

		cy.get(TRAVELLER_FILTER_SELECTORS.SHEET).should('not.exist')
		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM)
			.should('have.length', 1)
			.and('contain.text', SECOND.firstName)
	})
})

describe('Travellers page > logged out', () => {
	const { SAMPLE_TRAVELLER_ONE: FIRST, SAMPLE_TRAVELLER_TWO: SECOND } =
		MOCK_TRAVELLERS

	beforeEach(() => {
		cy.resetEmulators()
		cy.clearAllLocalStorage()
		cy.visit(BASE_URL_CYPRESS + PATHS.TRAVELLERS)
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.ROOT, {
			timeout: REQUEST_TIMEOUT,
		}).should('have.length', 2)
	})

	it('has no axe violations', () => {
		cy.checkA11y()
	})

	it('shows each trip as a preview, newest first, with a description excerpt but no full name', () => {
		cy.get(TRAVELLERS_WELCOME_SELECTORS.ROOT).should('be.visible')
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.NAME)
			.first()
			.should('have.text', `${FIRST.firstName} ${FIRST.lastInitial}.`)
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.TITLE)
			.first()
			.should('have.text', FIRST.title)
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.NAME)
			.last()
			.should('have.text', `${SECOND.firstName} ${SECOND.lastInitial}.`)
		// The seeded first traveller has four photos; only the first three are public
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.ROOT)
			.first()
			.find('img')
			.should('have.length', 3)
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.EXCERPT)
			.first()
			.should('have.text', FIRST.tripDescription)
		cy.contains(MOCK_USER.LAST_NAME).should('not.exist')
		cy.get(TRAVELLERS_LIST_SELECTORS.REGISTER_LINK).should('not.exist')
	})

	it('refreshes the list on a touch pull from the top of a phone screen, without reloading the page', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		cy.intercept('GET', `**/${DATABASE_PATHS.PUBLIC_TRIPS}.json*`).as(
			'publicTrips',
		)
		// A full page reload would drop this marker
		cy.window().then((win) => {
			win.notReloaded = true
		})

		// The page holds off the browser's own pull reload once the gesture is on at this width
		cy.document()
			.its('documentElement.style.overscrollBehaviorY')
			.should('equal', 'contain')

		// The pull starts only with the page at the top, so the area is not scrolled under the header first
		const touch = { scrollBehavior: false }
		cy.get(TRAVELLERS_LIST_SELECTORS.PULL_AREA)
			.trigger('touchstart', {
				...touch,
				touches: [{ clientX: 100, clientY: 0 }],
			})
			.trigger('touchmove', {
				...touch,
				touches: [{ clientX: 100, clientY: 200 }],
			})
			.trigger('touchend', {
				...touch,
				changedTouches: [{ clientX: 100, clientY: 200 }],
			})

		cy.wait('@publicTrips')
		cy.get(TRAVELLERS_LIST_SELECTORS.REFRESH_STATUS).should(
			'have.text',
			TRAVELLERS_LIST_CONFIG.REFRESHED_MESSAGE,
		)
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.ROOT).should('have.length', 2)
		cy.window().its('notReloaded').should('equal', true)
	})

	it('sends View trip to Log in, which names the trip and returns to it', () => {
		cy.get(PUBLIC_TRAVELLER_ITEM_SELECTORS.VIEW_TRIP).first().click()

		cy.location('pathname').should('eq', PATHS.AUTHENTICATION)
		cy.get(AUTHENTICATION_FORM_SELECTORS.NOTICE).should(
			'have.text',
			`Log in or create an account to see ${FIRST.firstName}'s trip.`,
		)

		cy.get(AUTHENTICATION_FORM_SELECTORS.EMAIL_INPUT).type(
			TEST_USERS.TRAVELLER.EMAIL,
		)
		cy.get(AUTHENTICATION_FORM_SELECTORS.PASSWORD_INPUT).type(
			TEST_USERS.TRAVELLER.PASSWORD,
			{ log: false },
		)
		cy.get(AUTHENTICATION_FORM_SELECTORS.LOGIN_SIGNUP_SUBMIT_BUTTON).click()

		cy.location('pathname', { timeout: REQUEST_TIMEOUT }).should(
			'eq',
			`${PATHS.TRAVELLERS}/${TEST_USERS.TRAVELLER.ID}`,
		)
		cy.contains(FIRST.tripDescription).should('be.visible')
	})

	it('opens the sign-up form from Sign up in the header', () => {
		cy.get(HEADER_SELECTORS.SIGN_UP).click()
		cy.location('pathname').should('eq', PATHS.AUTHENTICATION)
		cy.get('h1').should('have.text', AUTH_FORM_CONFIG.SIGNUP_TITLE)
	})
})

// Talks to the emulator directly, as a script could, so a pass proves the rules and not just the page
describe('Public trips database rules', () => {
	const PUBLIC_FIELDS = [
		'firstName',
		'lastInitial',
		'title',
		'tripExcerpt',
		'cities',
		'tripStart',
		'tripEnd',
		'daysInCity',
		'photos',
	]
	const database = (path, { auth, ...options } = {}) =>
		cy.request({
			url: `${Cypress.expose('VITE_DATABASE_URL')}/${path}.json`,
			qs: {
				ns: Cypress.expose('VITE_DATABASE_NAMESPACE'),
				...(auth && { auth }),
			},
			failOnStatusCode: false,
			...options,
		})
	const signedIn = (path, options) =>
		cy.window().then((win) =>
			database(path, {
				auth: sdkSessionOf(win).token,
				...options,
			}),
		)
	const summary = (fields) => ({
		firstName: 'Rules',
		lastInitial: 'T',
		title: 'Rules test',
		cities: [MOCK_LEGACY_CITIES.TOKYO.id],
		...fields,
	})

	beforeEach(() => {
		cy.resetEmulators()
	})

	it('keeps full traveller records from logged-out visitors', () => {
		database(DATABASE_PATHS.TRAVELLERS)
			.its('status')
			.should('be.oneOf', [401, 403])
		database(DATABASE_PATHS.TRAVELLER(TEST_USERS.TRAVELLER.ID))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('lets anyone read the public summaries, which hold only the public fields', () => {
		database(DATABASE_PATHS.PUBLIC_TRIPS).then(({ status, body }) => {
			expect(status).to.eq(200)
			expect(body).to.have.property(TEST_USERS.TRAVELLER.ID)
			Object.values(body).forEach((trip) => {
				expect(PUBLIC_FIELDS).to.include.members(Object.keys(trip))
				Object.values(trip.photos ?? {}).forEach((photo) => {
					expect(Object.keys(photo)).to.include.members(['url'])
				})
				expect(
					Object.keys(trip.photos ?? {}),
				).to.have.length.of.at.most(3)
			})
		})
	})

	it('lets a signed-in user read the full records', () => {
		cy.visit(loginUrl)
		performLogin()
		signedIn(DATABASE_PATHS.TRAVELLERS).its('status').should('eq', 200)
	})

	it("keeps another traveller's surname from a signed-in user", () => {
		cy.visit(loginUrl)
		performLogin()
		signedIn(DATABASE_PATHS.TRAVELLERS).then(({ body }) => {
			Object.values(body).forEach((traveller) =>
				expect(traveller).not.to.have.property('lastName'),
			)
		})
		signedIn(DATABASE_PATHS.TRAVELLER_PRIVATE(TEST_USERS.TRAVELLER.ID))
			.its('status')
			.should('be.oneOf', [401, 403])
		signedIn(DATABASE_PATHS.TRAVELLER_LAST_NAME(TEST_USERS.TRAVELLER.ID))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts a summary with only the public fields from its own traveller', () => {
		cy.visit(loginUrl)
		performLogin()
		cy.window().then((win) =>
			signedIn(DATABASE_PATHS.PUBLIC_TRIP(sdkSessionOf(win).userId), {
				method: API_DATABASE.PUT,
				body: summary({
					tripExcerpt: 'Eight slow days in Prague.',
					tripStart: MOCK_TRIP_DATES.START,
					tripEnd: MOCK_TRIP_DATES.END,
					photos: [1, 2, 3].map((n) => ({
						url: `https://example.com/photo-${n}.jpg`,
						alt: 'Tokyo',
					})),
				}),
			})
				.its('status')
				.should('eq', 200),
		)
	})

	it('refuses a summary carrying a private field', () => {
		cy.visit(loginUrl)
		performLogin()
		cy.window().then((win) => {
			const path = DATABASE_PATHS.PUBLIC_TRIP(sdkSessionOf(win).userId)
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({ tripDescription: 'Private words.' }),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({ lastName: 'Test' }),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({
					photos: [{ url: 'https://example.com/a.jpg', extra: 'x' }],
				}),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
			// The legacy single cover gave way to photos in 0.27.2
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({ cover: { url: 'https://example.com/a.jpg' } }),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
			// An excerpt past the limit would show more of the description than the card allows
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({ tripExcerpt: 'a'.repeat(201) }),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
			// A fourth photo would show more than the public preview allows
			signedIn(path, {
				method: API_DATABASE.PUT,
				body: summary({
					photos: [1, 2, 3, 4].map((n) => ({
						url: `https://example.com/photo-${n}.jpg`,
					})),
				}),
			})
				.its('status')
				.should('be.oneOf', [401, 403])
		})
	})

	it("refuses a summary written for someone else's trip", () => {
		cy.visit(loginUrl)
		performLogin()
		signedIn(DATABASE_PATHS.PUBLIC_TRIP(TEST_USERS.TRAVELLER.ID), {
			method: API_DATABASE.PUT,
			body: summary(),
		})
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('refuses any write from a logged-out visitor', () => {
		database(DATABASE_PATHS.PUBLIC_TRIP(TEST_USERS.TRAVELLER.ID), {
			method: API_DATABASE.PUT,
			body: summary(),
		})
			.its('status')
			.should('be.oneOf', [401, 403])
	})
})
