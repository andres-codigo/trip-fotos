import { BASE_URL_CYPRESS, PATHS } from '../../../src/constants/ui/paths'
import { PAGE_SELECTORS } from '../../../src/constants/test/selectors/pages'
import {
	TRAVELLERS_LIST_SELECTORS,
	ACCOUNT_MENU_SELECTORS,
	TRAVELLER_DETAIL_SELECTORS,
} from '../../../src/constants/test/selectors/components'

import { performLogin } from '../../support/utils/authHelpers'
import { REQUEST_STATUS } from '../../../src/constants/api/status'

const REQUEST_TIMEOUT = 10000

const STALE_ID = 'stale-traveller-that-is-not-in-the-database'
const STALE_NAME = 'Stale Traveller'

const STALE_TRAVELLER = {
	id: STALE_ID,
	firstName: 'Stale',
	lastInitial: 'T',
	title: 'Left behind',
	tripDescription: 'Left behind in localStorage',
	daysInCity: '3',
	cities: ['Nowhere'],
	registered: '2020-01-01T00:00:00.000Z',
}

// Persisted state from a signed-in browser whose traveller was later deleted from the database
const seedStalePersistedStore = (win) => {
	win.localStorage.setItem(
		'persist:root',
		JSON.stringify({
			travellers: JSON.stringify({
				travellerName: STALE_NAME,
				isTraveller: true,
				travellers: [STALE_TRAVELLER],
				selectedTraveller: STALE_TRAVELLER,
				lastFetch: Date.now(),
				status: REQUEST_STATUS.SUCCEEDED,
				error: null,
				isTravellerCheckedFor: null,
			}),
			_persist: JSON.stringify({ version: -1, rehydrated: true }),
		}),
	)
}

describe('Stale persisted store', () => {
	beforeEach(() => {
		performLogin()
	})

	it('drops a traveller that is no longer in the database once the saved list is revalidated', () => {
		cy.intercept('GET', '**/travellers.json*').as('travellers')
		cy.visit(BASE_URL_CYPRESS + PATHS.TRAVELLERS, {
			onBeforeLoad: seedStalePersistedStore,
		})

		// The saved list paints at once and is revalidated quietly, so the stale card goes when the request returns
		cy.wait('@travellers', { timeout: REQUEST_TIMEOUT })
		cy.get(PAGE_SELECTORS.TRAVELLERS_MAIN_CONTAINER).should('exist')
		cy.get(TRAVELLERS_LIST_SELECTORS.LOADING).should('not.exist')
		cy.contains(STALE_TRAVELLER.title).should('not.exist')
	})

	it('does not show a stale traveller name on the account button', () => {
		cy.visit(BASE_URL_CYPRESS + PATHS.TRAVELLERS, {
			onBeforeLoad: seedStalePersistedStore,
		})

		cy.get(PAGE_SELECTORS.TRAVELLERS_MAIN_CONTAINER, {
			timeout: REQUEST_TIMEOUT,
		}).should('exist')
		cy.get(ACCOUNT_MENU_SELECTORS.BUTTON, {
			timeout: REQUEST_TIMEOUT,
		})
			.should('have.attr', 'aria-label')
			.and('not.contain', STALE_NAME)
	})

	it('shows not found, and clears the stored copy, for a deleted traveller', () => {
		cy.visit(`${BASE_URL_CYPRESS}${PATHS.TRAVELLERS}/${STALE_ID}`, {
			onBeforeLoad: seedStalePersistedStore,
		})

		cy.get(TRAVELLER_DETAIL_SELECTORS.NOT_FOUND, {
			timeout: REQUEST_TIMEOUT,
		}).should('be.visible')
		cy.contains(STALE_TRAVELLER.title).should('not.exist')

		cy.window().should((win) => {
			const persisted = JSON.parse(
				win.localStorage.getItem('persist:root'),
			)
			expect(JSON.parse(persisted.travellers).selectedTraveller).to.equal(
				null,
			)
		})
	})
})
