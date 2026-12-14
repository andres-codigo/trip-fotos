import { REQUEST_STATUS } from '@/constants/api'
import {
	MESSAGE_BUBBLE_SELECTORS,
	MESSAGE_THREAD_SELECTORS,
	MOCK_PEOPLE,
} from '@/constants/test'
import { MESSAGES_CONFIG } from '@/constants/travellers'

import MessageThread from '@/components/messages/message-thread/MessageThread'

const now = Date.now()
const todayStart = new Date(now).setHours(0, 0, 0, 0)

const makeMessages = (count, start) =>
	Array.from({ length: count }, (_, index) => ({
		id: `m${index}`,
		senderId: index % 3 === 0 ? 'me' : 'other',
		message: `Message ${index} about the trip to Lisbon and the trams.`,
		createdAt: start + index * 60 * 1000,
		status: REQUEST_STATUS.SENT,
	}))

const mountThread = (props = {}) =>
	cy.mount(
		<main className="flex h-[480px] w-[390px] flex-col bg-bg">
			<MessageThread
				messages={makeMessages(20, todayStart - 10 * 60 * 1000)}
				userId="me"
				otherName={MOCK_PEOPLE.ANA.FULL_NAME}
				label={MESSAGES_CONFIG.THREAD_LABEL(MOCK_PEOPLE.ANA.FULL_NAME)}
				className="min-h-0 flex-1"
				{...props}
			/>
		</main>,
	)

const isAtBottom = (scroller) =>
	Math.abs(
		scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop,
	) < 2

describe('<MessageThread />', () => {
	it('opens scrolled to the bottom', () => {
		mountThread()

		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).should(($scroller) => {
			expect($scroller[0].scrollHeight).to.be.greaterThan(
				$scroller[0].clientHeight,
			)
			expect(isAtBottom($scroller[0])).to.equal(true)
		})
		cy.checkA11y()
	})

	// With a New divider too, so an appended message does not scroll back up to it
	it('scrolls to the bottom when a message is appended', () => {
		const messages = makeMessages(20, now - 60 * 60 * 1000)
		mountThread({ messages, newFromId: 'm5' }).then(({ rerender }) => {
			cy.get(MESSAGE_THREAD_SELECTORS.ROOT).then(($scroller) => {
				$scroller[0].scrollTop = 0
			})
			cy.then(() =>
				rerender(
					<main className="flex h-[480px] w-[390px] flex-col bg-bg">
						<MessageThread
							messages={[
								...messages,
								{
									id: 'new',
									senderId: 'me',
									message: 'Just sent',
									createdAt: now,
									status: REQUEST_STATUS.SENDING,
								},
							]}
							userId="me"
							otherName={MOCK_PEOPLE.ANA.FULL_NAME}
							newFromId="m5"
							label={MESSAGES_CONFIG.THREAD_LABEL(
								MOCK_PEOPLE.ANA.FULL_NAME,
							)}
							className="min-h-0 flex-1"
						/>
					</main>,
				),
			)
		})

		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).should(($scroller) => {
			expect(isAtBottom($scroller[0])).to.equal(true)
		})
	})

	it('scrolls the Not sent line into view when the last message fails', () => {
		const messages = makeMessages(20, now - 60 * 60 * 1000)
		const withLast = (status) => [
			...messages,
			{
				id: 'new',
				senderId: 'me',
				message: 'Just sent',
				createdAt: now,
				status,
			},
		]
		const thread = (status) => (
			<main className="flex h-[480px] w-[390px] flex-col bg-bg">
				<MessageThread
					messages={withLast(status)}
					userId="me"
					otherName={MOCK_PEOPLE.ANA.FULL_NAME}
					label={MESSAGES_CONFIG.THREAD_LABEL(
						MOCK_PEOPLE.ANA.FULL_NAME,
					)}
					className="min-h-0 flex-1"
				/>
			</main>
		)
		cy.mount(thread(REQUEST_STATUS.SENDING)).then(({ rerender }) => {
			cy.get(MESSAGE_BUBBLE_SELECTORS.SENDING).should('exist')
			cy.then(() => rerender(thread(REQUEST_STATUS.FAILED)))
		})

		cy.get(MESSAGE_BUBBLE_SELECTORS.TRY_AGAIN).should('exist')
		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).should(($scroller) => {
			expect(isAtBottom($scroller[0])).to.equal(true)
		})
	})

	it('centres the day labels and puts the New divider at the top of the view', () => {
		mountThread({ newFromId: 'm5' })

		cy.get(MESSAGE_THREAD_SELECTORS.DAY)
			.first()
			.should('have.css', 'text-align', 'center')
		cy.get(MESSAGE_THREAD_SELECTORS.NEW_DIVIDER)
			.should('have.css', 'text-transform', 'uppercase')
			.and('have.css', 'color', 'rgb(169, 201, 138)')
			.then(($divider) => {
				const scroller = Cypress.$(MESSAGE_THREAD_SELECTORS.ROOT)[0]
				expect(
					$divider[0].getBoundingClientRect().top -
						scroller.getBoundingClientRect().top,
				).to.be.closeTo(0, 2)
				expect(
					getComputedStyle($divider[0], '::before').height,
				).to.equal('1px')
			})
		cy.checkA11y()
	})

	// The Messages page sets newFromId only after the thread has loaded and rendered
	it('scrolls to the New divider when it arrives after the messages', () => {
		const messages = makeMessages(20, todayStart - 10 * 60 * 1000)
		const thread = (newFromId) => (
			<main className="flex h-[480px] w-[390px] flex-col bg-bg">
				<MessageThread
					messages={messages}
					userId="me"
					otherName={MOCK_PEOPLE.ANA.FULL_NAME}
					newFromId={newFromId}
					label={MESSAGES_CONFIG.THREAD_LABEL(
						MOCK_PEOPLE.ANA.FULL_NAME,
					)}
					className="min-h-0 flex-1"
				/>
			</main>
		)
		cy.mount(thread(null)).then(({ rerender }) => {
			cy.get(MESSAGE_THREAD_SELECTORS.ROOT).should(($scroller) => {
				expect(isAtBottom($scroller[0])).to.equal(true)
			})
			cy.then(() => rerender(thread('m5')))
		})

		cy.get(MESSAGE_THREAD_SELECTORS.NEW_DIVIDER).should(($divider) => {
			const scroller = Cypress.$(MESSAGE_THREAD_SELECTORS.ROOT)[0]
			expect(
				$divider[0].getBoundingClientRect().top -
					scroller.getBoundingClientRect().top,
			).to.be.closeTo(0, 2)
		})
	})

	// scrollIntoView would also scroll the page and leave the fixed header over the thread
	it('scrolls only the thread, not the page, to the New divider', () => {
		cy.mount(
			<>
				<div className="h-[2000px]" />
				<main className="flex h-[480px] w-[390px] flex-col bg-bg">
					<MessageThread
						messages={makeMessages(20, todayStart - 10 * 60 * 1000)}
						userId="me"
						otherName={MOCK_PEOPLE.ANA.FULL_NAME}
						newFromId="m5"
						label={MESSAGES_CONFIG.THREAD_LABEL(
							MOCK_PEOPLE.ANA.FULL_NAME,
						)}
						className="min-h-0 flex-1"
					/>
				</main>
			</>,
		)

		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).should(($scroller) => {
			expect($scroller[0].scrollTop).to.be.greaterThan(0)
		})
		cy.window().its('scrollY').should('equal', 0)
	})

	// The bubbles' screen-reader prefixes are absolute, so the thread must clip them where they scroll out of view
	it('keeps the messages scrolled out of view from stretching the page', () => {
		mountThread()
		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).then(($scroller) => {
			$scroller[0].scrollTop = 0
		})

		cy.document().should((doc) => {
			const { documentElement, defaultView } = doc
			const mainBottom =
				doc.querySelector('main').getBoundingClientRect().bottom +
				defaultView.scrollY
			expect(documentElement.scrollHeight).to.be.at.most(
				Math.max(Math.ceil(mainBottom), documentElement.clientHeight),
			)
		})
	})

	it('pushes a short thread to the bottom and can scroll a long one to its top', () => {
		mountThread({ messages: makeMessages(2, now) })

		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT)
			.last()
			.then(($bubble) => {
				const scroller = Cypress.$(MESSAGE_THREAD_SELECTORS.ROOT)[0]
				expect(
					scroller.getBoundingClientRect().bottom -
						$bubble[0].getBoundingClientRect().bottom,
				).to.be.closeTo(12, 1)
			})

		mountThread()
		cy.get(MESSAGE_THREAD_SELECTORS.ROOT).then(($scroller) => {
			$scroller[0].scrollTop = 0
		})
		cy.get(MESSAGE_THREAD_SELECTORS.DAY)
			.first()
			.then(($day) => {
				const scroller = Cypress.$(MESSAGE_THREAD_SELECTORS.ROOT)[0]
				expect($day[0].getBoundingClientRect().top).to.be.at.least(
					scroller.getBoundingClientRect().top,
				)
			})
	})

	it('centres the hello state', () => {
		mountThread({ messages: [] })

		cy.get(MESSAGE_THREAD_SELECTORS.HELLO).should(
			'have.css',
			'text-align',
			'center',
		)
		cy.checkA11y()
	})
})
