import TravellersSkeleton from '@/components/travellers/travellers-skeleton/TravellersSkeleton'
import {
	TRAVELLER_SKELETON_SELECTORS,
	TRAVELLERS_SKELETON_SELECTORS,
} from '@/constants/test'
import { VIEWPORTS } from '@/constants/config'
import { GLOBAL } from '@/constants/ui'

describe('<TravellersSkeleton />', () => {
	// The grid class is TravellersList's, whose spec checks every breakpoint
	it('lays the card skeletons out 3 across from the desktop breakpoint', () => {
		cy.viewport(GLOBAL.BREAKPOINT.TABLET, VIEWPORTS.DESKTOP.HEIGHT)
		cy.mount(<TravellersSkeleton />)
		cy.get(TRAVELLERS_SKELETON_SELECTORS.LIST).should('be.visible')
		cy.get(TRAVELLER_SKELETON_SELECTORS.ROOT).should(($cards) => {
			const firstRow = [...$cards].filter(
				(card) =>
					card.getBoundingClientRect().top ===
					$cards[0].getBoundingClientRect().top,
			)
			expect(firstRow).to.have.length(3)
		})
	})

	it('takes no visible space for the status line', () => {
		cy.mount(<TravellersSkeleton />)
		cy.get(TRAVELLERS_SKELETON_SELECTORS.LOADING).should(($status) =>
			expect($status).to.have.css('position', 'absolute'),
		)
	})
})
