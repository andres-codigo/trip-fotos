import {
	COMMON_SELECTORS,
	EDIT_TRIP_SELECTORS,
	FILE_UPLOADER_SELECTORS,
	TRAVELLER_DETAIL_SELECTORS,
	TRAVELLER_REGISTRATION_FORM_SELECTORS,
	TRAVELLERS_LIST_SELECTORS,
	TRIP_PHOTOS_SELECTORS,
	PHOTO_REORDER_SELECTORS,
	TRIP_TAGS_GROUP_SELECTORS,
	TRAVELLER_PROFILE_GROUP_SELECTORS,
	COMBOBOX_SELECTORS,
} from '../../../src/constants/test/selectors/components'
import { API_DATABASE, DATABASE_PATHS } from '../../../src/constants/api'
import {
	EDIT_TRIP_CONFIG,
	TRAVELLER_ITEM_CONFIG,
	TRAVELLER_PROFILE_CONFIG,
	TRIP_PHOTOS_CONFIG,
	TRIP_TAGS,
} from '../../../src/constants/travellers'
import {
	MOCK_TRAVELLER_PROFILE,
	MOCK_LEGACY_CITIES,
} from '../../../src/constants/test/mock-data/mock-travellers'
import { TEST_USERS } from '../../../src/constants/config/users'
import { PATHS } from '../../../src/constants/ui/paths'

import { performLogin } from '../../support/utils/authHelpers'
import { atPath } from '../../support/utils/waitForSuccess'
import { EMULATOR_OWNER_AUTH } from '../../../src/constants/test/mock-data/mock-api'

const REQUEST_TIMEOUT = 10000
const SEEDED_PHOTO_COUNT = 4
const TRAVELLER_ID = TEST_USERS.TRAVELLER.ID
const detailPath = `${PATHS.TRAVELLERS}/${TRAVELLER_ID}`
const editPath = `${detailPath}${TRAVELLER_ITEM_CONFIG.EDIT_PATH_SEGMENT}`

const openEditPage = () => {
	performLogin(
		TEST_USERS.TRAVELLER.EMAIL,
		TEST_USERS.TRAVELLER.PASSWORD,
		editPath,
	)
	cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.ROOT, {
		timeout: REQUEST_TIMEOUT,
	}).should('be.visible')
}

const save = () =>
	cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.REGISTER_BUTTON).click()

describe('Edit Trip page', () => {
	let uploadedImageUrls = []

	// The seed restores the record, so each test starts from the seeded traveller
	beforeEach(() => {
		cy.resetEmulators()
		// The trip and its public summary are saved in one root update
		cy.intercept(API_DATABASE.PATCH, '**/.json*').as('saveTrip')
	})

	// afterEach rather than the test body, so uploads are removed even when a later assertion fails
	afterEach(() => {
		uploadedImageUrls.forEach((url) => cy.deleteStorageObject(url))
		uploadedImageUrls = []
	})

	it('has no axe violations', () => {
		openEditPage()
		cy.get(TRIP_PHOTOS_SELECTORS.TILE).should(
			'have.length',
			SEEDED_PHOTO_COUNT,
		)

		cy.checkA11y()
	})

	it('saves edited fields and shows them on the trip with the alert', () => {
		const title = 'A slower week than planned'
		const description = 'Rewritten after the trip.'
		openEditPage()

		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.TITLE_INPUT)
			.clear()
			.type(title)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.TRIP_DESCRIPTION_INPUT)
			.clear()
			.type(description)
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
		cy.waitForSuccess(atPath(detailPath))
		cy.get(TRAVELLER_DETAIL_SELECTORS.SAVED_ALERT).should(
			'contain.text',
			EDIT_TRIP_CONFIG.SAVED_MESSAGE,
		)
		cy.get(TRAVELLER_DETAIL_SELECTORS.TITLE).should('have.text', title)
		cy.get(TRAVELLER_DETAIL_SELECTORS.TRIP_DESCRIPTION).should(
			'have.text',
			description,
		)
		cy.assertTravellerPersisted(TRAVELLER_ID, {
			title,
			tripDescription: description,
		})
	})

	// The seed gives this trip Couple, Road trip, Hiking and Mid-range, so the fold starts open on Budget
	it('saves changed trip tags and shows every tag on the trip', () => {
		const chip = (label) =>
			cy.get(TRIP_TAGS_GROUP_SELECTORS.ROOT).contains('label', label)
		openEditPage()

		chip(TRIP_TAGS.SOLO.label).click()
		chip(TRIP_TAGS.HIKING.label).click()
		chip(TRIP_TAGS.MID_RANGE.label).click()
		chip(TRIP_TAGS.COMFORT.label).click()
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
		cy.waitForSuccess(atPath(detailPath))
		cy.get(TRAVELLER_DETAIL_SELECTORS.TRIP_TAGS)
			.find('li')
			.should(($tags) =>
				expect([...$tags].map((tag) => tag.textContent)).to.deep.equal([
					TRIP_TAGS.SOLO.label,
					TRIP_TAGS.ROAD_TRIP.label,
					TRIP_TAGS.COMFORT.label,
				]),
			)
		cy.assertTravellerPersisted(TRAVELLER_ID, {
			whoWith: TRIP_TAGS.SOLO.id,
			budget: TRIP_TAGS.COMFORT.id,
		})
	})

	// The seed gives this traveller Spain, Spanish and English, so the fold starts open on them
	it('saves a changed home country and languages and shows them on the trip', () => {
		openEditPage()

		cy.get(TRAVELLER_PROFILE_GROUP_SELECTORS.COUNTRY_PILL)
			.should('contain.text', 'Spain')
			.find(TRAVELLER_PROFILE_GROUP_SELECTORS.PILL_REMOVE)
			.click()
		cy.focused().type('Fra')
		cy.contains(COMBOBOX_SELECTORS.OPTION, 'France').click()
		cy.get(TRAVELLER_PROFILE_GROUP_SELECTORS.COUNTRY_PILL).should(
			'contain.text',
			'France',
		)
		cy.contains('label', TRAVELLER_PROFILE_CONFIG.LANGUAGES_LABEL).click()
		cy.focused().type('Port{downArrow}{enter}')
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
		cy.waitForSuccess(atPath(detailPath))
		cy.get(TRAVELLER_DETAIL_SELECTORS.PROFILE_LINE).should(
			'have.text',
			'From France · Speaks Spanish, English, Portuguese',
		)
		cy.assertTravellerPersisted(TRAVELLER_ID, {
			homeCountry: 'FR',
			languages: [...MOCK_TRAVELLER_PROFILE.languages, 'pt'],
		})
	})

	it('names no photo city once the trip is down to one city, under the tiles or in the viewer', () => {
		openEditPage()

		// The seed puts the photos in four of the trip's cities; keep only the first, Vienna
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.SELECTED_CITY_REMOVE).then(
			($buttons) => {
				Cypress._.range($buttons.length - 1).forEach(() =>
					cy
						.get(
							TRAVELLER_REGISTRATION_FORM_SELECTORS.SELECTED_CITY_REMOVE,
						)
						.last()
						.click(),
				)
			},
		)
		cy.get(TRAVELLER_REGISTRATION_FORM_SELECTORS.SELECTED_CITY).should(
			'have.length',
			1,
		)
		cy.contains(TRIP_PHOTOS_CONFIG.HELP).should('be.visible')
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
		cy.waitForSuccess(atPath(detailPath))
		cy.get(COMMON_SELECTORS.BASE_IMAGE).should(
			'have.length',
			SEEDED_PHOTO_COUNT,
		)
		cy.get(COMMON_SELECTORS.BASE_IMAGE_CITY).should('not.exist')
		cy.get(COMMON_SELECTORS.BASE_IMAGE_BUTTON).first().click()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should('be.visible')
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CITY).should('not.exist')
	})

	it('adds a photo', () => {
		// Not spied on: an intercepted Storage upload stores an image the browser cannot show
		openEditPage()

		// A photo-sized image: a 1 px one declared as a 320w thumbnail renders 0 px wide, so it never shows
		cy.get(FILE_UPLOADER_SELECTORS.FILE_DROP_INPUT).selectFile(
			'cypress/fixtures/test-photo.png',
			{ force: true },
		)
		cy.get(FILE_UPLOADER_SELECTORS.FILE_PREVIEW).should('have.length', 1)
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
			.its('request.body')
			.then((body) => {
				const files =
					body[DATABASE_PATHS.TRAVELLER_FIELD(TRAVELLER_ID, 'files')]
				const fileThumbnails =
					body[
						DATABASE_PATHS.TRAVELLER_FIELD(
							TRAVELLER_ID,
							'fileThumbnails',
						)
					]
				expect(files).to.have.length(SEEDED_PHOTO_COUNT + 1)
				uploadedImageUrls.push(
					files.at(-1),
					...fileThumbnails.at(-1).map(({ url }) => url),
				)
			})

		cy.waitForSuccess(atPath(detailPath))
		cy.get(TRAVELLER_DETAIL_SELECTORS.IMAGES_LIST)
			.find(COMMON_SELECTORS.BASE_IMAGE_BUTTON)
			.should('have.length', SEEDED_PHOTO_COUNT + 1)
		// Shown, not just listed: a tile renders before its image loads or fails
		cy.get(TRAVELLER_DETAIL_SELECTORS.IMAGES_LIST)
			.find(COMMON_SELECTORS.BASE_IMAGE_BUTTON)
			.eq(SEEDED_PHOTO_COUNT)
			.find('img')
			.scrollIntoView()
			.should(($image) =>
				expect($image[0].naturalWidth).to.be.greaterThan(0),
			)
	})

	it('removes a photo after undoing a first removal', () => {
		openEditPage()

		cy.get(TRIP_PHOTOS_SELECTORS.REMOVE).first().click()
		cy.get(TRIP_PHOTOS_SELECTORS.REMOVED).should('have.length', 1)
		cy.get(TRIP_PHOTOS_SELECTORS.UNDO).click()
		cy.get(TRIP_PHOTOS_SELECTORS.REMOVED).should('not.exist')

		cy.get(TRIP_PHOTOS_SELECTORS.REMOVE).first().click()
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
			.its('request.body')
			.its(DATABASE_PATHS.TRAVELLER_FIELD(TRAVELLER_ID, 'files'))
			.should('have.length', SEEDED_PHOTO_COUNT - 1)
		cy.waitForSuccess(atPath(detailPath))
		cy.get(TRAVELLER_DETAIL_SELECTORS.IMAGES_LIST)
			.find(COMMON_SELECTORS.BASE_IMAGE_BUTTON)
			.should('have.length', SEEDED_PHOTO_COUNT - 1)
	})

	it('saves a new photo order, public summary included', () => {
		// The emulator's owner token reads the seeded order past the rules
		cy.request({
			url: `${Cypress.expose('VITE_DATABASE_URL')}/travellers/${TRAVELLER_ID}/files.json?ns=${Cypress.expose('VITE_DATABASE_NAMESPACE')}`,
			headers: { Authorization: EMULATOR_OWNER_AUTH },
		})
			.its('body')
			.as('seededFiles')
		openEditPage()

		cy.get(PHOTO_REORDER_SELECTORS.BUTTON).click()
		cy.get(PHOTO_REORDER_SELECTORS.GRIP).eq(1).click()
		cy.get(PHOTO_REORDER_SELECTORS.MAKE_COVER).click()
		cy.get(PHOTO_REORDER_SELECTORS.DONE).click()
		cy.get(TRIP_PHOTOS_SELECTORS.COUNT).should(
			'have.text',
			TRIP_PHOTOS_CONFIG.ORDER_CHANGED,
		)
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
			.its('request.body')
			.then(function (body) {
				const [first, second, ...rest] = this.seededFiles
				const files =
					body[DATABASE_PATHS.TRAVELLER_FIELD(TRAVELLER_ID, 'files')]
				expect(files).to.deep.equal([second, first, ...rest])
				expect(
					body[DATABASE_PATHS.PUBLIC_TRIP(TRAVELLER_ID)].photos[0]
						.url,
				).to.equal(second)
			})
		cy.waitForSuccess(atPath(detailPath))
	})

	it('sets a city on a photo and shows it as a caption on the trip', () => {
		openEditPage()

		// The seed puts the first photo in Prague
		cy.get(TRIP_PHOTOS_SELECTORS.CITY_SELECT)
			.first()
			.should('have.value', MOCK_LEGACY_CITIES.PRAGUE.id)
			.select('oslo')
		save()

		cy.wait('@saveTrip', { timeout: REQUEST_TIMEOUT })
			.its('request.body')
			.then((body) => {
				expect(
					body[
						DATABASE_PATHS.TRAVELLER_FIELD(
							TRAVELLER_ID,
							'fileCities',
						)
					][0],
				).to.equal('oslo')
			})
		cy.waitForSuccess(atPath(detailPath))
		cy.get(COMMON_SELECTORS.BASE_IMAGE_CITY)
			.first()
			.should('contain.text', 'Oslo')
	})

	it('deletes the trip and offers Register again', () => {
		openEditPage()

		cy.get(EDIT_TRIP_SELECTORS.DELETE).click()
		cy.get(EDIT_TRIP_SELECTORS.DELETE_DIALOG).should('be.visible')
		cy.get(EDIT_TRIP_SELECTORS.DELETE_CONFIRM).click()

		cy.waitForSuccess(atPath(PATHS.TRAVELLERS))
		cy.contains(EDIT_TRIP_CONFIG.DELETED_MESSAGE).should('be.visible')
		cy.get(TRAVELLERS_LIST_SELECTORS.REGISTER_LINK).should('be.visible')
	})
})
