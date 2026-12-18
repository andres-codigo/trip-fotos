import { DELETE_ACCOUNT_CONFIG } from '@/constants/auth'
import { VIEWPORTS } from '@/constants/config'
import {
	DELETE_ACCOUNT_DIALOG,
	DELETE_ACCOUNT_DIALOG_SELECTORS,
} from '@/constants/test'

// The shared selector group reads PASSWORD_ERROR as a data-cy, but Input puts it on data-cy-error
import { getByDataCyError } from '@/testUtils/cypress/selectors'

import DeleteAccountDialog from '@/components/forms/delete-account/DeleteAccountDialog'

const { ROOT, ITEMS, CANCEL, CONFIRM } = DELETE_ACCOUNT_DIALOG_SELECTORS
const PASSWORD_ERROR = getByDataCyError(DELETE_ACCOUNT_DIALOG.PASSWORD_ERROR)

const rect = (selector) =>
	cy.get(selector).then(($el) => $el[0].getBoundingClientRect())

describe('<DeleteAccountDialog />', () => {
	const mount = (props = {}) =>
		cy.createMockStore(true).then((store) =>
			cy.mountWithProviders(
				<DeleteAccountDialog
					show
					onClose={cy.stub()}
					onDeleted={cy.stub()}
					hasTrip
					tripPhotoCount={3}
					conversationCount={2}
					{...props}
				/>,
				store,
			),
		)

	it('at a phone width, stacks the buttons full width with Delete on top', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		mount()
		cy.get(CONFIRM).should('have.text', DELETE_ACCOUNT_CONFIG.DELETE)
		rect(CONFIRM).then((confirm) => {
			rect(CANCEL).then((cancel) => {
				expect(confirm.bottom).to.be.at.most(cancel.top)
				expect(confirm.width).to.be.closeTo(cancel.width, 1)
				expect(confirm.left).to.be.closeTo(cancel.left, 1)
			})
		})
		cy.checkA11y()
	})

	it('at a desktop width, sets the buttons side by side, right-aligned', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mount()
		rect(CONFIRM).then((confirm) => {
			rect(CANCEL).then((cancel) => {
				expect(cancel.right).to.be.at.most(confirm.left)
				expect(confirm.top).to.be.closeTo(cancel.top, 1)
				// The open animation still scales the dialog, so this checks the side rather than the exact padding
				rect(ROOT).then((dialog) => {
					expect(cancel.left).to.be.greaterThan(
						dialog.left + dialog.width / 2,
					)
					expect(dialog.right - confirm.right).to.be.lessThan(24)
				})
			})
		})
		cy.checkA11y()
	})

	it('keeps its text left-aligned, unlike other dialogs', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mount()
		cy.contains('p', DELETE_ACCOUNT_CONFIG.REMOVES).should(
			'have.css',
			'text-align',
			'left',
		)
		cy.get(ITEMS)
			.find('li')
			.first()
			.should('have.css', 'list-style-type', 'disc')
	})

	it('has no axe violations with a field error', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mount()
		cy.get(CONFIRM).click()
		cy.get(PASSWORD_ERROR).should(
			'contain.text',
			DELETE_ACCOUNT_CONFIG.PASSWORD_REQUIRED,
		)
		cy.checkA11y()
	})
})
