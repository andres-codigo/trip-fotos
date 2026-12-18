import PhotoReorder from '@/components/forms/photo-reorder/PhotoReorder'

import { PHOTO_REORDER_SELECTORS, MOCK_PHOTO_ALTS } from '@/constants/test'
import { VIEWPORTS } from '@/constants/config'
import { GLOBAL } from '@/constants/ui'

// Inline SVG data URLs, so the rows render without a network request
const photoUrl = (colour) =>
	`data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${colour}"/></svg>`,
	)}`

const LONG_NAME = 'A long description that runs past the width of the row'

const PHOTOS = [
	[MOCK_PHOTO_ALTS.CHARLES_BRIDGE_AT_SUNRISE, '#7a8f5c', false],
	[MOCK_PHOTO_ALTS.OLD_TOWN_SQUARE, '#c9a46b', false],
	[LONG_NAME, '#5c7a8f', true],
].map(([name, colour, isNew], index) => ({
	key: `photo-${index}`,
	name,
	url: photoUrl(colour),
	isNew,
}))

const mountAndOpen = (width, onApply = cy.stub()) => {
	cy.viewport(width, VIEWPORTS.PHONE.HEIGHT)
	cy.mount(
		<PhotoReorder
			photos={PHOTOS}
			onApply={onApply}
		/>,
	)
	cy.get(PHOTO_REORDER_SELECTORS.BUTTON).click()
}

// Retries, so the check waits for the re-render a drop or a move starts
const row = (index) => cy.get(PHOTO_REORDER_SELECTORS.ROW).eq(index)

describe('<PhotoReorder />', () => {
	it('opens a bottom sheet up to 768px, with no axe violations', () => {
		mountAndOpen(GLOBAL.BREAKPOINT.MOBILE)
		cy.get(PHOTO_REORDER_SELECTORS.SHEET).should(($sheet) => {
			expect($sheet[0].getBoundingClientRect().bottom).to.be.closeTo(
				VIEWPORTS.PHONE.HEIGHT,
				1,
			)
		})
		cy.get(PHOTO_REORDER_SELECTORS.DIALOG).should('not.exist')
		cy.checkA11y()
	})

	it('opens a 520px dialog from 769px, with no axe violations', () => {
		mountAndOpen(GLOBAL.BREAKPOINT.MOBILE + 1)
		cy.get(PHOTO_REORDER_SELECTORS.DIALOG).should(($dialog) => {
			expect($dialog[0].getBoundingClientRect().width).to.be.closeTo(
				520,
				1,
			)
		})
		cy.get(PHOTO_REORDER_SELECTORS.SHEET).should('not.exist')
		cy.checkA11y()
	})

	it('keeps a 44px grip and cuts a long name short on a phone', () => {
		mountAndOpen(VIEWPORTS.PHONE.WIDTH)
		// Retried, and to a hundredth of a pixel, since the sheet may still be sliding in
		cy.get(PHOTO_REORDER_SELECTORS.GRIP).should(($grips) => {
			;[...$grips].forEach((grip) => {
				const { width, height } = grip.getBoundingClientRect()
				expect(width).to.be.closeTo(44, 0.01)
				expect(height).to.be.closeTo(44, 0.01)
			})
		})
		cy.get(PHOTO_REORDER_SELECTORS.ROW)
			.last()
			.should(($row) => {
				expect($row[0].scrollWidth).to.be.at.most($row[0].clientWidth)
			})
	})

	it('lifts a dragged row and opens a gap where it will land', () => {
		mountAndOpen(VIEWPORTS.PHONE.WIDTH)
		cy.dragReorderGrip(2, -70, { release: false })
		cy.get(PHOTO_REORDER_SELECTORS.ROW)
			.eq(2)
			.should('have.class', 'shadow-overlay')
		cy.get(PHOTO_REORDER_SELECTORS.ROW)
			.eq(1)
			.should('have.attr', 'style')
			.and('match', /translateY\(\d/)
		cy.get(PHOTO_REORDER_SELECTORS.MENU).should('not.exist')
	})

	it('reorders on a drop and applies the order on Done', () => {
		const onApply = cy.stub().as('apply')
		mountAndOpen(VIEWPORTS.PHONE.WIDTH, onApply)
		cy.dragReorderGrip(2, -140)
		row(0).should('contain.text', LONG_NAME)
		row(1).should('contain.text', MOCK_PHOTO_ALTS.CHARLES_BRIDGE)
		cy.get(PHOTO_REORDER_SELECTORS.GRIP).eq(0).should('have.focus')
		cy.get(PHOTO_REORDER_SELECTORS.STATUS).should(
			'contain.text',
			'photo 1 of 3, cover',
		)
		cy.get(PHOTO_REORDER_SELECTORS.MENU).should('not.exist')
		cy.get(PHOTO_REORDER_SELECTORS.DONE).click()
		cy.get('@apply').should('have.been.calledWith', [
			'photo-2',
			'photo-0',
			'photo-1',
		])
	})

	it('drops a drag where it started on Escape, leaving the sheet open', () => {
		mountAndOpen(VIEWPORTS.PHONE.WIDTH)
		cy.dragReorderGrip(0, 140, { release: false })
		cy.document().trigger('keydown', { key: 'Escape' })
		cy.get(PHOTO_REORDER_SELECTORS.GRIP)
			.eq(0)
			.trigger('pointerup', { pointerId: 1 })
		row(0).should('contain.text', MOCK_PHOTO_ALTS.CHARLES_BRIDGE)
		cy.get(PHOTO_REORDER_SELECTORS.SHEET).should('be.visible')
	})

	it('opens the move menu on a click and moves with the keyboard', () => {
		mountAndOpen(VIEWPORTS.DESKTOP.WIDTH)
		cy.get(PHOTO_REORDER_SELECTORS.GRIP).eq(2).click()
		cy.get(PHOTO_REORDER_SELECTORS.MENU)
			.should('be.visible')
			.find('[role="menuitem"]')
			.should('have.length', 2)
		cy.checkA11y()
		cy.get(PHOTO_REORDER_SELECTORS.MAKE_COVER).click()
		row(0).should('contain.text', LONG_NAME)
		cy.get(PHOTO_REORDER_SELECTORS.GRIP)
			.eq(0)
			.should('have.focus')
			.type('{enter}')
		cy.get(PHOTO_REORDER_SELECTORS.MOVE_LATER).should('have.focus')
		cy.focused().type('{downarrow}')
		cy.get(PHOTO_REORDER_SELECTORS.MOVE_TO_END)
			.should('have.focus')
			.type('{enter}')
		row(2).should('contain.text', LONG_NAME)
	})
})
