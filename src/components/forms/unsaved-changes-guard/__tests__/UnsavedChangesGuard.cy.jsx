import { Link } from 'react-router-dom'

import { VIEWPORTS } from '@/constants/config'
import { DISCARD_CHANGES_DIALOG_SELECTORS } from '@/constants/test'
import { DISCARD_CHANGES_CONFIG } from '@/constants/travellers'
import { PATHS } from '@/constants/ui'

import UnsavedChangesGuard from '@/components/forms/unsaved-changes-guard/UnsavedChangesGuard'

const { ROOT, KEEP, DISCARD } = DISCARD_CHANGES_DIALOG_SELECTORS

const MESSAGE = DISCARD_CHANGES_CONFIG.REGISTER_MESSAGE
const LEAVE_LABEL = 'Leave'
const DANGER = 'rgb(229, 103, 93)'
const ON_DANGER = 'rgb(20, 19, 15)'

describe('<UnsavedChangesGuard />', () => {
	it('opens on the message with Keep editing focused and Discard in danger', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		cy.createMockStore(true).then((store) =>
			cy.mountWithProviders(
				<>
					<Link to={PATHS.TRAVELLERS}>{LEAVE_LABEL}</Link>
					<UnsavedChangesGuard
						when
						message={MESSAGE}
					/>
				</>,
				store,
				{ initialEntries: [PATHS.REGISTER] },
			),
		)
		cy.contains('a', LEAVE_LABEL).click()

		cy.get(ROOT)
			.should('be.visible')
			.and('contain.text', DISCARD_CHANGES_CONFIG.TITLE)
			.and('contain.text', MESSAGE)
		cy.get(KEEP)
			.should('have.focus')
			.and('have.text', DISCARD_CHANGES_CONFIG.KEEP_LABEL)
		cy.get(DISCARD)
			.should('have.text', DISCARD_CHANGES_CONFIG.DISCARD_LABEL)
			.and('have.css', 'background-color', DANGER)
			.and('have.css', 'color', ON_DANGER)
		cy.checkA11y()
	})
})
