import { Route, Routes } from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'

import {
	MESSAGE_BUBBLE_SELECTORS,
	MESSAGES_PAGE_SELECTORS,
	REPLY_BOX_SELECTORS,
	THREAD_HEADER_SELECTORS,
} from '@/constants/test'
import { MESSAGES_CONFIG } from '@/constants/travellers'
import { GLOBAL, PATHS } from '@/constants/ui'

import Messages from '@/pages/messages/Messages'
import authenticationReducer from '@/store/slices/authenticationSlice'
import messagesReducer from '@/store/slices/messagesSlice'
import { VIEWPORTS } from '@/constants/config'

const CID = 'me_other'
const NOW = Date.now()

const LIST = {
	[CID]: {
		otherId: 'other',
		lastId: 'm2',
		lastMessage: 'Fancy meeting for sunset?',
		lastSenderId: 'other',
		lastAt: NOW - 1000,
		readAt: NOW - 1000,
	},
}
const THREAD = {
	m1: {
		senderId: 'me',
		message: 'Walk up and take the tram down. Early morning is quiet.',
		createdAt: NOW - 60000,
	},
	m2: {
		senderId: 'other',
		message: 'Fancy meeting for sunset?',
		createdAt: NOW - 1000,
	},
}

describe('<Messages />', () => {
	const mountPage = (path) => {
		cy.intercept('GET', '**/userConversations/me.json*', { body: LIST }).as(
			'loadConversations',
		)
		cy.intercept('GET', '**/legacyMessages/me.json*', { body: null })
		cy.intercept('GET', `**/conversations/${CID}/messages.json*`, {
			body: THREAD,
		}).as('loadThread')
		cy.intercept('GET', '**/travellers/other.json*', {
			body: { firstName: 'Tomás', lastInitial: 'S' },
		})
		cy.intercept('PATCH', '**', { body: {} })

		const store = configureTestStore({
			reducer: {
				authentication: authenticationReducer,
				messages: messagesReducer,
			},
			preloadedState: {
				authentication: {
					...authenticationReducer(undefined, { type: '@@init' }),
					emailVerified: true,
					userId: 'me',
				},
			},
		})

		cy.mountWithProviders(
			<Routes>
				<Route
					path={`${PATHS.MESSAGES}/:conversationId?`}
					element={<Messages />}
				/>
			</Routes>,
			store,
			{ initialEntries: [path] },
		)
		cy.wait('@loadConversations')
	}

	describe('on a phone', () => {
		beforeEach(() => {
			cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		})

		// The page title is for screen readers only, so the unread summary is the first visible line above the list
		it('shows no visible title, with the summary first above the list', () => {
			mountPage(PATHS.MESSAGES)
			cy.contains('h1', MESSAGES_CONFIG.TITLE).should(($heading) => {
				const heading = $heading[0].getBoundingClientRect()
				expect(heading.width).to.be.at.most(1)
				expect(heading.height).to.be.at.most(1)
			})
			cy.get(MESSAGES_PAGE_SELECTORS.SUMMARY).then(($summary) => {
				const summary = $summary[0].getBoundingClientRect()
				cy.get(MESSAGES_PAGE_SELECTORS.LIST_CARD).should(($list) => {
					expect(summary.bottom).to.be.at.most(
						$list[0].getBoundingClientRect().top,
					)
				})
				expect(summary.top).to.be.closeTo(
					$summary[0].parentElement.getBoundingClientRect().top,
					1,
				)
			})
		})

		it('docks the reply box to the bottom edge, full width, below the thread', () => {
			mountPage(`${PATHS.MESSAGES}/${CID}`)
			cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', 2)
			cy.get(MESSAGES_PAGE_SELECTORS.LIST_CARD).should('not.be.visible')

			cy.get(REPLY_BOX_SELECTORS.ROOT).should(($box) => {
				const box = $box[0].getBoundingClientRect()
				expect(box.bottom).to.be.closeTo(VIEWPORTS.PHONE.HEIGHT, 1)
				expect(box.left).to.be.closeTo(0, 1)
				expect(box.width).to.be.closeTo(VIEWPORTS.PHONE.WIDTH, 1)
			})
			cy.get(THREAD_HEADER_SELECTORS.BACK).should('be.visible')
			cy.get(MESSAGE_BUBBLE_SELECTORS.TEXT)
				.last()
				.then(($bubble) => {
					cy.get(REPLY_BOX_SELECTORS.ROOT).should(($box) => {
						expect(
							$bubble[0].getBoundingClientRect().bottom,
						).to.be.at.most($box[0].getBoundingClientRect().top)
					})
				})
		})
	})

	describe('on a tablet', () => {
		it('keeps the thread, header and reply box to the list’s 640px column, centred', () => {
			cy.viewport(GLOBAL.BREAKPOINT.TABLET - 1, VIEWPORTS.DESKTOP.HEIGHT)
			mountPage(`${PATHS.MESSAGES}/${CID}`)
			cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', 2)

			;[
				MESSAGES_PAGE_SELECTORS.THREAD_COLUMN,
				THREAD_HEADER_SELECTORS.ROOT,
				REPLY_BOX_SELECTORS.ROOT,
			].forEach((selector) =>
				cy.get(selector).should(($element) => {
					const box = $element[0].getBoundingClientRect()
					expect(box.width).to.be.closeTo(640, 1)
					expect(box.left).to.be.closeTo(
						(GLOBAL.BREAKPOINT.TABLET - 1 - 640) / 2,
						1,
					)
				}),
			)
			cy.get(REPLY_BOX_SELECTORS.ROOT).should(($box) => {
				expect($box[0].getBoundingClientRect().bottom).to.be.closeTo(
					VIEWPORTS.DESKTOP.HEIGHT,
					1,
				)
			})
		})
	})

	describe('from 1024px', () => {
		beforeEach(() => {
			cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		})

		it('shows the list beside the open thread, with no back arrow', () => {
			mountPage(PATHS.MESSAGES)
			cy.get(MESSAGES_PAGE_SELECTORS.LIST_CARD).should('be.visible')
			cy.get(MESSAGES_PAGE_SELECTORS.THREAD_CARD).should('be.visible')
			cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', 2)
			cy.get(THREAD_HEADER_SELECTORS.BACK).should('not.be.visible')
			cy.get(MESSAGES_PAGE_SELECTORS.LIST_CARD).then(($list) => {
				cy.get(MESSAGES_PAGE_SELECTORS.THREAD_CARD).should(
					($thread) => {
						expect(
							$thread[0].getBoundingClientRect().left,
						).to.be.greaterThan(
							$list[0].getBoundingClientRect().right,
						)
					},
				)
			})
		})

		it('has no axe violations with a thread open', () => {
			mountPage(PATHS.MESSAGES)
			cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', 2)
			cy.checkA11y()
		})
	})
})
