import {
	DISCARD_CHANGES_DIALOG_SELECTORS,
	TAB_BAR_SELECTORS,
	TRAVELLER_REGISTRATION_FORM_SELECTORS,
	FILE_UPLOADER_SELECTORS,
	PHOTO_REORDER_SELECTORS,
} from '../../../src/constants/test/selectors/components'
import { GLOBAL } from '../../../src/constants/ui/global'
import { BASE_URL_CYPRESS, PATHS } from '../../../src/constants/ui/paths'
import {
	DISCARD_CHANGES_CONFIG,
	TRAVELLER_REGISTRATION_SUCCESS_MESSAGE,
	TRIP_TAG_FIELDS,
	TRIP_TAG_OPTIONS,
} from '../../../src/constants/travellers'
import { VIEWPORTS } from '../../../src/constants/config/viewports'
import { API_DATABASE, DATABASE_PATHS } from '../../../src/constants/api'
import {
	MOCK_CITIES,
	MOCK_TRAVELLERS,
	MOCK_TRIP_DATES,
	MOCK_LEGACY_CITIES,
	MOCK_PHOTO_ALTS,
} from '../../../src/constants/test/mock-data/mock-travellers'
import { FILE_UPLOAD, TRIP_LIMITS } from '../../../src/constants/validation'

import { TEST_USERS } from '../../../src/constants/config/users'

import { performLogin, sdkSessionOf } from '../../support/utils/authHelpers'
import { atPath } from '../../support/utils/waitForSuccess'
import { MOCK_PEOPLE } from '../../../src/constants/test/mock-data/mock-user'

const loginUrl = BASE_URL_CYPRESS + PATHS.AUTHENTICATION
const REQUEST_TIMEOUT = 10000
const PHOTO_ALT = MOCK_PHOTO_ALTS.CHARLES_BRIDGE_AT_SUNRISE
const COVER_ALT = MOCK_PHOTO_ALTS.OLD_TOWN_SQUARE

describe('Register Page', () => {
	let uploadedImageUrls = []

	beforeEach(() => {
		cy.resetEmulators()
		cy.visit(loginUrl)
		performLogin()
		cy.visit(PATHS.REGISTER)
	})

	// afterEach rather than the test body, so the image is removed even when a later assertion fails
	afterEach(() => {
		uploadedImageUrls.forEach((url) => cy.deleteStorageObject(url))
		uploadedImageUrls = []
	})

	it('has no axe violations', () => {
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.ROOT).should('be.visible')

		cy.checkA11y()
	})

	it('asks before the tab bar leaves what was entered: Keep editing keeps it, Discard leaves', () => {
		const { ROOT, KEEP, DISCARD } = DISCARD_CHANGES_DIALOG_SELECTORS
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.FIRST_NAME_INPUT).type(
			MOCK_PEOPLE.AMARA.FIRST_NAME,
		)

		cy.get(TAB_BAR_SELECTORS.TRAVELLERS).click()
		cy.get(ROOT)
			.should('be.visible')
			.and('contain.text', DISCARD_CHANGES_CONFIG.REGISTER_MESSAGE)
		cy.get(KEEP).should('have.focus').click()
		cy.get(ROOT).should('not.exist')
		cy.location('pathname').should('eq', PATHS.REGISTER)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.FIRST_NAME_INPUT).should(
			'have.value',
			MOCK_PEOPLE.AMARA.FIRST_NAME,
		)

		cy.get(TAB_BAR_SELECTORS.TRAVELLERS).click()
		cy.get(DISCARD).click()
		cy.location('pathname').should('eq', PATHS.TRAVELLERS)
	})

	it('registers a traveller with photos uploaded to Storage in the chosen order', () => {
		const {
			firstName,
			lastName,
			title,
			tripDescription,
			tripStart,
			tripEnd,
		} = MOCK_TRAVELLERS.NEW_TRAVELLER

		// A real Storage upload to the emulator (deleted in afterEach), not spied on: an intercepted upload stores an image the browser cannot show
		// The trip and its public summary are saved in one root update
		cy.intercept(API_DATABASE.PATCH, '**/.json*').as('registerTraveller')

		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.FIRST_NAME_INPUT).type(
			firstName,
		)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.LAST_NAME_INPUT).type(
			lastName,
		)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.TITLE_INPUT).type(title)
		cy.get(
			TRAVELLER_REGISTRATION_FORM_SELECTORS.TRIP_DESCRIPTION_INPUT,
		).type(tripDescription)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.TRIP_START_INPUT).type(
			tripStart,
		)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.TRIP_END_INPUT).type(
			tripEnd,
		)
		cy.selectCity()

		cy.get(FILE_UPLOADER_SELECTORS.FILE_DROP_INPUT).selectFile(
			[
				'cypress/fixtures/test-image.png',
				'cypress/fixtures/test-photo.png',
			],
			{ force: true },
		)
		cy.get(FILE_UPLOADER_SELECTORS.FILE_PREVIEW).should('have.length', 2)
		cy.get(FILE_UPLOADER_SELECTORS.FILE_PREVIEW_ALT_INPUT)
			.first()
			.type(PHOTO_ALT)
		cy.get(FILE_UPLOADER_SELECTORS.FILE_PREVIEW_ALT_INPUT)
			.eq(1)
			.type(COVER_ALT)

		// The second photo is dragged up to become the cover
		cy.get(PHOTO_REORDER_SELECTORS.BUTTON).click()
		cy.dragReorderGrip(1, -80)
		cy.get(PHOTO_REORDER_SELECTORS.DONE).click()
		cy.get(FILE_UPLOADER_SELECTORS.FILE_PREVIEW_ALT_INPUT)
			.first()
			.should('have.value', COVER_ALT)

		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.REGISTER_BUTTON).click()

		cy.wait('@registerTraveller', { timeout: REQUEST_TIMEOUT })
			.its('request.body')
			.then((update) => {
				// Only an excerpt of the description is public
				expect(
					update[DATABASE_PATHS.PUBLIC_TRIP(TEST_USERS.STANDARD.ID)],
				).to.include({
					firstName,
					title,
					tripExcerpt: tripDescription,
				})
				expect(
					update[DATABASE_PATHS.PUBLIC_TRIP(TEST_USERS.STANDARD.ID)],
				).not.to.have.property('tripDescription')
				expect(
					update[
						DATABASE_PATHS.PUBLIC_TRIP(TEST_USERS.STANDARD.ID)
					].photos.map(({ alt }) => alt),
				).to.deep.equal([COVER_ALT, PHOTO_ALT])
				// Only the owner may read the surname, so the record keeps its initial
				expect(
					update[
						DATABASE_PATHS.TRAVELLER_PRIVATE(TEST_USERS.STANDARD.ID)
					],
				).to.deep.equal({ lastName })
				return update[DATABASE_PATHS.TRAVELLER(TEST_USERS.STANDARD.ID)]
			})
			.then((body) => {
				expect(body.fileAlts).to.deep.equal([COVER_ALT, PHOTO_ALT])
				expect(body.fileDimensions).to.have.length(body.files.length)
				expect(body).not.to.have.property('lastName')
				expect(body.fileDimensions[0].width).to.be.greaterThan(0)
				expect(body.fileDimensions[0].height).to.be.greaterThan(0)
				expect(body.fileThumbnails).to.have.length(body.files.length)
				body.fileThumbnails.forEach((thumbnails) => {
					expect(thumbnails.map(({ width }) => width)).to.deep.equal([
						...GLOBAL.IMAGE_THUMBNAIL_WIDTHS,
					])
					thumbnails.forEach(({ url }) => {
						expect(url).to.include('/v0/b/')
						uploadedImageUrls.push(url)
					})
				})
				expect(body.files).to.have.length(2)
				// Stored in the chosen order: the second file chosen is first
				expect(decodeURIComponent(body.files[0])).to.include(
					'test-photo.png',
				)
				body.files.forEach((url) => {
					expect(url).to.include('/v0/b/')
					uploadedImageUrls.push(url)
				})
			})

		cy.waitForSuccess(atPath(PATHS.TRAVELLERS))
		cy.get('[role="alert"]')
			.should('be.visible')
			.and('contain', TRAVELLER_REGISTRATION_SUCCESS_MESSAGE)
		cy.assertTravellerPersisted(TEST_USERS.STANDARD.ID, {
			firstName,
			lastInitial: lastName[0],
			title,
			tripStart,
			tripEnd,
		})
	})
})

// Talks to the emulator directly, as a script could, so a pass proves the rules and not just the form
describe('Traveller database rules', () => {
	const save = (body) =>
		cy.window().then((win) =>
			cy.request({
				method: API_DATABASE.PUT,
				url: `${Cypress.expose('VITE_DATABASE_URL')}/travellers/${sdkSessionOf(win).userId}.json`,
				qs: {
					ns: Cypress.expose('VITE_DATABASE_NAMESPACE'),
					auth: sdkSessionOf(win).token,
				},
				body,
				failOnStatusCode: false,
			}),
		)
	const traveller = (fields) => ({
		firstName: 'Rules',
		lastInitial: 'T',
		title: 'Rules test',
		tripDescription: 'Checking the trip date rules.',
		cities: [MOCK_LEGACY_CITIES.TOKYO.id],
		files: ['https://example.com/photo.jpg'],
		...fields,
	})

	beforeEach(() => {
		cy.resetEmulators()
		cy.visit(loginUrl)
		performLogin()
	})

	it('accepts a start and an end on or after it, including a day trip', () => {
		save(
			traveller({
				tripStart: MOCK_TRIP_DATES.START,
				tripEnd: MOCK_TRIP_DATES.END,
			}),
		)
			.its('status')
			.should('eq', 200)
		save(traveller({ tripStart: '2025-06-14', tripEnd: '2025-06-14' }))
			.its('status')
			.should('eq', 200)
	})

	it('refuses an end date before the start date', () => {
		save(
			traveller({
				tripStart: MOCK_TRIP_DATES.END,
				tripEnd: MOCK_TRIP_DATES.START,
			}),
		)
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('refuses a date in another format', () => {
		save(
			traveller({
				tripStart: '12/03/2025',
				tripEnd: MOCK_TRIP_DATES.END,
			}),
		)
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('refuses one date without the other', () => {
		save(traveller({ tripStart: MOCK_TRIP_DATES.START }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('refuses a trip without a title', () => {
		save(traveller({ title: undefined }))
			.its('status')
			.should('be.oneOf', [401, 403])
		save(traveller({ title: '' }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts every trip-tag key the app offers and refuses any other', () => {
		const idsOf = (field) => TRIP_TAG_OPTIONS[field].map(({ id }) => id)
		// Each pick-one key in turn, and every Trip kind at once
		const { WHO_WITH, TRIP_KINDS, BUDGET } = TRIP_TAG_FIELDS
		;[
			...idsOf(WHO_WITH).map((id) => ({ [WHO_WITH]: id })),
			...idsOf(BUDGET).map((id) => ({ [BUDGET]: id })),
			{ [TRIP_KINDS]: idsOf(TRIP_KINDS) },
		].forEach((tags) =>
			save(traveller(tags)).its('status').should('eq', 200),
		)
		;[
			{ [WHO_WITH]: 'pets' },
			{ [TRIP_KINDS]: ['skiing'] },
			{ [BUDGET]: '£££' },
		].forEach((tags) =>
			save(traveller(tags)).its('status').should('be.oneOf', [401, 403]),
		)
	})

	it('refuses a field the app never writes', () => {
		save(traveller({ featured: true }))
			.its('status')
			.should('be.oneOf', [401, 403])
		// Older trips stored a length; the dates replaced it
		save(traveller({ daysInCity: 5 }))
			.its('status')
			.should('be.oneOf', [401, 403])
		// Only the owner-only node holds the surname
		save(traveller({ lastName: 'Test' }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts names, a title and a description up to their limits and refuses longer ones', () => {
		const {
			NAME_MAX_LENGTH,
			TITLE_MAX_LENGTH,
			TRIP_DESCRIPTION_MAX_LENGTH,
		} = TRIP_LIMITS
		save(
			traveller({
				firstName: 'a'.repeat(NAME_MAX_LENGTH),
				title: 'a'.repeat(TITLE_MAX_LENGTH),
				tripDescription: 'a'.repeat(TRIP_DESCRIPTION_MAX_LENGTH),
			}),
		)
			.its('status')
			.should('eq', 200)
		save(traveller({ title: 'a'.repeat(TITLE_MAX_LENGTH + 1) }))
			.its('status')
			.should('be.oneOf', [401, 403])
		save(traveller({ firstName: 'a'.repeat(NAME_MAX_LENGTH + 1) }))
			.its('status')
			.should('be.oneOf', [401, 403])
		save(
			traveller({
				tripDescription: 'a'.repeat(TRIP_DESCRIPTION_MAX_LENGTH + 1),
			}),
		)
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('keeps the surname in an owner-only node, up to the name limit', () => {
		const savePrivate = (uid, body) =>
			cy.window().then((win) =>
				cy.request({
					method: API_DATABASE.PUT,
					url: `${Cypress.expose('VITE_DATABASE_URL')}/${DATABASE_PATHS.TRAVELLER_PRIVATE(uid)}.json`,
					qs: {
						ns: Cypress.expose('VITE_DATABASE_NAMESPACE'),
						auth: sdkSessionOf(win).token,
					},
					body,
					failOnStatusCode: false,
				}),
			)
		const { NAME_MAX_LENGTH } = TRIP_LIMITS

		cy.window().then((win) => {
			const { userId } = sdkSessionOf(win)
			savePrivate(userId, { lastName: 'a'.repeat(NAME_MAX_LENGTH) })
				.its('status')
				.should('eq', 200)
			savePrivate(userId, { lastName: 'a'.repeat(NAME_MAX_LENGTH + 1) })
				.its('status')
				.should('be.oneOf', [401, 403])
			savePrivate(userId, { lastName: 'Test', email: 'x@example.com' })
				.its('status')
				.should('be.oneOf', [401, 403])
		})
		savePrivate(TEST_USERS.TRAVELLER.ID, { lastName: 'Test' })
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts up to the city limit and refuses one more', () => {
		const cities = (count) =>
			Array.from({ length: count }, (_, index) => ({
				...MOCK_CITIES.TOKYO,
				id: `city-${index}`,
			}))
		save(traveller({ cities: cities(TRIP_LIMITS.MAX_CITIES) }))
			.its('status')
			.should('eq', 200)
		save(traveller({ cities: cities(TRIP_LIMITS.MAX_CITIES + 1) }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts up to the photo limit and refuses one more', () => {
		const photos = (count) =>
			Array.from(
				{ length: count },
				(_, index) => `https://example.com/photo-${index}.jpg`,
			)
		save(traveller({ files: photos(TRIP_LIMITS.MAX_PHOTOS) }))
			.its('status')
			.should('eq', 200)
		save(traveller({ files: photos(TRIP_LIMITS.MAX_PHOTOS + 1) }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('refuses a trip with no photos', () => {
		save(
			traveller({
				tripStart: MOCK_TRIP_DATES.START,
				tripEnd: MOCK_TRIP_DATES.END,
				files: null,
			}),
		)
			.its('status')
			.should('be.oneOf', [401, 403])
	})

	it('accepts a photo description of up to 150 characters and refuses a longer one', () => {
		const dates = {
			tripStart: MOCK_TRIP_DATES.START,
			tripEnd: MOCK_TRIP_DATES.END,
		}
		save(traveller({ ...dates, fileAlts: ['a'.repeat(150)] }))
			.its('status')
			.should('eq', 200)
		save(traveller({ ...dates, fileAlts: ['a'.repeat(151)] }))
			.its('status')
			.should('be.oneOf', [401, 403])
	})
})

describe('Photo upload rules', () => {
	const upload = (
		name,
		contentType,
		body = '<svg xmlns="http://www.w3.org/2000/svg"/>',
	) =>
		cy.window().then((win) => {
			const { userId, token } = sdkSessionOf(win)
			return cy.request({
				method: 'POST',
				url: Cypress.expose('STORAGE_OBJECTS_URL'),
				qs: { name: `images/${userId}/${name}` },
				headers: {
					Authorization: `Firebase ${token}`,
					'Content-Type': contentType,
				},
				body,
				failOnStatusCode: false,
			})
		})

	beforeEach(() => {
		cy.resetEmulators()
		cy.visit(loginUrl)
		performLogin()
	})

	it('refuses a photo of 2 MB or more', () => {
		upload(
			`rules-${Date.now()}.png`,
			FILE_UPLOAD.ACCEPTED_TYPES[1],
			'x'.repeat(2 * 1024 * 1024),
		)
			.its('status')
			.should('eq', 403)
	})

	it('refuses an SVG and accepts a type the uploader offers', () => {
		upload(`rules-${Date.now()}.svg`, 'image/svg+xml')
			.its('status')
			.should('eq', 403)
		upload(`rules-${Date.now()}.png`, FILE_UPLOAD.ACCEPTED_TYPES[1]).then(
			({ status, body }) => {
				expect(status).to.eq(200)
				cy.deleteStorageObject(
					`${Cypress.expose('STORAGE_OBJECTS_URL')}/${encodeURIComponent(body.name)}`,
				)
			},
		)
	})
})
