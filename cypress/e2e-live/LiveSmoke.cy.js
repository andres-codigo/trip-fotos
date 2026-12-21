import { DATABASE_PATHS } from '../../src/constants/api/databasePaths'
import { PAGE_SELECTORS } from '../../src/constants/test/selectors/pages'
import { TRAVELLERS_LIST_SELECTORS } from '../../src/constants/test/selectors/components'
import { PATHS } from '../../src/constants/ui/paths'

import { performLogin } from '../support/utils/authHelpers'

const REQUEST_TIMEOUT = 10000

// Read-only: catches drift the emulators cannot (keys, console settings, deployed rules, real token signing)
describe('Live smoke', () => {
	it('signs in and reads the travellers list', () => {
		performLogin()
		// After the login, so the alias cannot catch the load from performLogin's own visit, which this visit cancels when it is still in flight
		cy.intercept('GET', `**/${DATABASE_PATHS.TRAVELLERS}.json*`).as(
			'getTravellers',
		)
		cy.visit(PATHS.TRAVELLERS)

		cy.wait('@getTravellers', { timeout: REQUEST_TIMEOUT })
			.its('response.statusCode')
			.should('eq', 200)
		cy.get(PAGE_SELECTORS.TRAVELLERS_MAIN_CONTAINER).should('exist')
		cy.get(TRAVELLERS_LIST_SELECTORS.LOAD_ERROR).should('not.exist')
	})
})
