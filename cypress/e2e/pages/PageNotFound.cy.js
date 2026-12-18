import { PAGE_NOT_FOUND_SELECTORS } from '../../../src/constants/test/selectors/pages'
import { BASE_URL_CYPRESS, PATHS } from '../../../src/constants/ui/paths'

describe('PageNotFound page', () => {
	it('has no axe violations and sends its action to Travellers', () => {
		cy.visit(PATHS.NON_EXISTENT_PATH, { failOnStatusCode: false })
		cy.url().should('eq', BASE_URL_CYPRESS + PATHS.PAGE_NOT_FOUND)
		cy.get(PAGE_NOT_FOUND_SELECTORS.ACTION).should('be.visible')
		cy.checkA11y()

		cy.get(PAGE_NOT_FOUND_SELECTORS.ACTION).click()
		cy.location('pathname').should('eq', PATHS.TRAVELLERS)
	})
})
