import configureTestStore from '@/testUtils/configureTestStore'

import TravellersPageSkeleton from '@/components/travellers/travellers-page-skeleton/TravellersPageSkeleton'
import {
	FILTER_SKELETON_SELECTORS,
	TRAVELLERS_SKELETON_SELECTORS,
	TRAVELLERS_WELCOME_SELECTORS,
	MOCK_USER,
} from '@/constants/test'
import { TRAVELLERS_LIST_CONFIG } from '@/constants/travellers'
import { GLOBAL } from '@/constants/ui'
import { VIEWPORTS } from '@/constants/config'
import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'

const mountPage = (userId = null, travellers = {}) => {
	const store = configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
		},
		preloadedState: {
			authentication: {
				...authenticationReducer(undefined, { type: '@@init' }),
				userId,
			},
			travellers: {
				...travellersReducer(undefined, { type: '@@init' }),
				...travellers,
			},
		},
	})
	cy.mountWithProviders(<TravellersPageSkeleton />, store)
}

describe('<TravellersPageSkeleton />', () => {
	// Until the traveller check is in, Register may still show, so the page's controls row holds the 44px Refresh button and the stand-in keeps a slot that size at the row's end; the title is for screen readers only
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
			.children()
			.should(($children) => {
				expect($children).to.have.length(1)
				expect($children[0]).to.match(
					TRAVELLERS_SKELETON_SELECTORS.ROOT,
				)
			})
	})

	// Without Register the page's Refresh ends the filter row, so the slot sits there and no row stands above the filters
	;[
		['a visitor', null, {}],
		[
			'a traveller',
			MOCK_USER.USER_ID,
			{
				isTraveller: true,
				isTravellerCheckedFor: MOCK_USER.USER_ID,
			},
		],
	].forEach(([who, userId, travellers]) => {
		it(`keeps the Refresh slot at the end of the filter placeholder for ${who}`, () => {
			cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
			mountPage(userId, travellers)
			cy.contains('h1', TRAVELLERS_LIST_CONFIG.TITLE)
				.next()
				.should(($area) => {
					const area = $area[0].getBoundingClientRect()
					const slot =
						$area[0].firstElementChild.getBoundingClientRect()
					const pill = $area
						.find(FILTER_SKELETON_SELECTORS.PILL)[0]
						.getBoundingClientRect()
					expect(slot.width).to.equal(44)
					expect(slot.right).to.equal(area.right)
					expect(slot.top).to.equal(pill.top)
				})
		})
	})

	it('puts the welcome line above the filter placeholder for a visitor', () => {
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
