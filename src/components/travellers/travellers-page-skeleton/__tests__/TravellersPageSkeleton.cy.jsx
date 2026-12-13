import configureTestStore from '@/testUtils/configureTestStore'

import TravellersPageSkeleton from '@/components/travellers/travellers-page-skeleton/TravellersPageSkeleton'
import {
	TRAVELLERS_SKELETON_SELECTORS,
	TRAVELLERS_WELCOME_SELECTORS,
	MOCK_USER,
} from '@/constants/test'
import { TRAVELLERS_LIST_CONFIG } from '@/constants/travellers'
import { GLOBAL } from '@/constants/ui'
import { VIEWPORTS } from '@/constants/config'
import authenticationReducer from '@/store/slices/authenticationSlice'

const mountPage = (userId = null) => {
	const store = configureTestStore({
		reducer: { authentication: authenticationReducer },
		preloadedState: {
			authentication: {
				...authenticationReducer(undefined, { type: '@@init' }),
				userId,
			},
		},
	})
	cy.mountWithProviders(<TravellersPageSkeleton />, store)
}

describe('<TravellersPageSkeleton />', () => {
	// From desktop the page's controls row holds the 44px Refresh button, so the stand-in keeps a slot that size at the row's end; the title is for screen readers only
	it('keeps a 44px Refresh slot at the end of the controls row above the tablet breakpoint', () => {
		cy.viewport(GLOBAL.BREAKPOINT.TABLET + 1, VIEWPORTS.DESKTOP.HEIGHT)
		mountPage(MOCK_USER.USER_ID)
		cy.contains('h1', TRAVELLERS_LIST_CONFIG.TITLE)
			.next()
			.children()
			.first()
			.should(($slot) => {
				const slot = $slot[0].getBoundingClientRect()
				const row = $slot[0].parentElement.getBoundingClientRect()
				expect(slot.width).to.equal(44)
				expect(slot.height).to.equal(44)
				expect(slot.right).to.equal(row.right)
			})
	})

	// Up to the tablet breakpoint a pull refreshes the page, which has no Refresh button, so no slot stands in for one
	it('starts the list straight under the heading at the tablet breakpoint', () => {
		cy.viewport(GLOBAL.BREAKPOINT.TABLET, VIEWPORTS.DESKTOP.HEIGHT)
		mountPage(MOCK_USER.USER_ID)
		cy.contains('h1', TRAVELLERS_LIST_CONFIG.TITLE)
			.next()
			.should('match', TRAVELLERS_SKELETON_SELECTORS.ROOT)
	})

	it('puts the welcome line above the controls row for a visitor', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mountPage()
		cy.get(TRAVELLERS_WELCOME_SELECTORS.ROOT).then(($welcome) => {
			cy.contains('h1', TRAVELLERS_LIST_CONFIG.TITLE)
				.next()
				.should(($row) => {
					expect($row[0].getBoundingClientRect().top).to.be.at.least(
						$welcome[0].getBoundingClientRect().bottom,
					)
				})
		})
	})
})
