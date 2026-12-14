import { API_DATABASE, DATABASE_PATHS } from '../../../src/constants/api'
import {
	CONVERSATION_ROW_SELECTORS,
	MESSAGE_BUBBLE_SELECTORS,
	MESSAGE_THREAD_SELECTORS,
	MESSAGES_PAGE_SELECTORS,
	REPLY_BOX_SELECTORS,
	THREAD_HEADER_SELECTORS,
	TOAST_SELECTORS,
	TOP_NAVIGATION_SELECTORS,
} from '../../../src/constants/test/selectors/components'
import { PAGE_SELECTORS } from '../../../src/constants/test/selectors/pages'
import {
	MOCK_THREADS,
	MOCK_MESSAGE_TEXT,
} from '../../../src/constants/test/mock-data/mock-messages'
import { MESSAGES_CONFIG } from '../../../src/constants/travellers'
import { TEST_USERS } from '../../../src/constants/config/users'
import { PATHS } from '../../../src/constants/ui/paths'
import { conversationId } from '../../../src/utils/conversationId'

import { performLogin, sdkSessionOf } from '../../support/utils/authHelpers'
import {
	MOCK_USER,
	MOCK_OTHER_USER,
} from '../../../src/constants/test/mock-data/mock-user'
import { EMULATOR_OWNER_AUTH } from '../../../src/constants/test/mock-data/mock-api'

const REQUEST_TIMEOUT = 10000
const LIST_URL = `**/${DATABASE_PATHS.USER_CONVERSATIONS('*')}.json*`
const ENTRY_URL = `**/${DATABASE_PATHS.USER_CONVERSATION('*', '*')}.json*`
const ROOT_URL = '**/.json*'
const THREAD_URL = `**/${DATABASE_PATHS.CONVERSATION_MESSAGES('*')}.json*`

const ME = () => TEST_USERS.TRAVELLER.ID
const OTHER = () => TEST_USERS.OTHER_TRAVELLER.ID
const CID = () => conversationId(ME(), OTHER())
const ME_NAME = MOCK_USER.PUBLIC_NAME
const OTHER_NAME = MOCK_OTHER_USER.PUBLIC_NAME
const REPLY = 'Walk up and take the tram down.'
const ANSWER = 'Will do, thanks!'

const visitMessages = (path = PATHS.MESSAGES) => {
	cy.intercept(API_DATABASE.GET, LIST_URL).as('loadConversations')
	cy.visit(path)
	cy.wait('@loadConversations', { timeout: REQUEST_TIMEOUT })
}

const openOtherThread = (length = MOCK_THREADS.TWO_SIDED.length) => {
	visitMessages()
	cy.contains(CONVERSATION_ROW_SELECTORS.LINK, OTHER_NAME).click()
	cy.location('pathname').should('eq', `${PATHS.MESSAGES}/${CID()}`)
	cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', length)
}

// Signs in as the seeded traveller: a two-sided thread with its last messages unread with the other traveller, a read one from a former traveller, and one email-only message
describe('Logged in > Messages page', () => {
	beforeEach(() => {
		cy.resetEmulators()
		performLogin(TEST_USERS.TRAVELLER.EMAIL, TEST_USERS.TRAVELLER.PASSWORD)
	})

	it('lists one row per conversation, newest first, with the unread one marked', () => {
		visitMessages()

		cy.get(PAGE_SELECTORS.MESSAGES_MAIN_CONTAINER).should('be.visible')
		cy.get(MESSAGES_PAGE_SELECTORS.SUMMARY).should(
			'have.text',
			MESSAGES_CONFIG.SUMMARY(1, 3),
		)
		cy.get(CONVERSATION_ROW_SELECTORS.NAME).then(($names) => {
			expect([...$names].map((name) => name.textContent)).to.deep.equal([
				`${OTHER_NAME}${MESSAGES_CONFIG.NEW_ROW_HIDDEN}`,
				MESSAGES_CONFIG.FORMER_TRAVELLER,
				MOCK_THREADS.LEGACY.userEmail,
			])
		})
		cy.get(CONVERSATION_ROW_SELECTORS.DOT).should('have.length', 1)
	})

	it('shows both sides of a thread and marks it read, keeping "New" for the visit', () => {
		cy.intercept(API_DATABASE.PATCH, ENTRY_URL).as('markRead')
		cy.visit(PATHS.TRAVELLERS)
		cy.get(TOP_NAVIGATION_SELECTORS.TOTAL_MESSAGES, {
			timeout: REQUEST_TIMEOUT,
		}).should('have.text', '1')

		openOtherThread()
		cy.wait('@markRead', { timeout: REQUEST_TIMEOUT })
			.its('response.statusCode')
			.should('eq', 200)
		cy.get(TOP_NAVIGATION_SELECTORS.TOTAL_MESSAGES).should('not.exist')
		cy.get(MESSAGE_THREAD_SELECTORS.NEW_DIVIDER).should('be.visible')
		MOCK_THREADS.TWO_SIDED.forEach(({ message }) =>
			cy.contains(MESSAGE_BUBBLE_SELECTORS.ROOT, message),
		)

		cy.reload()
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should(
			'have.length',
			MOCK_THREADS.TWO_SIDED.length,
		)
		cy.get(MESSAGE_THREAD_SELECTORS.NEW_DIVIDER).should('not.exist')
	})

	it('lets the two travellers message back and forth, each seeing the whole thread', () => {
		const total = MOCK_THREADS.TWO_SIDED.length
		cy.intercept(API_DATABASE.PATCH, ROOT_URL).as('send')
		openOtherThread()

		cy.get(REPLY_BOX_SELECTORS.INPUT).type(REPLY)
		cy.get(REPLY_BOX_SELECTORS.SEND).click()
		cy.wait('@send', { timeout: REQUEST_TIMEOUT })
			.its('response.statusCode')
			.should('eq', 200)
		cy.get(REPLY_BOX_SELECTORS.INPUT).should('have.value', '')
		cy.contains(MESSAGE_BUBBLE_SELECTORS.ROOT, REPLY)
			.should('be.visible')
			.and('have.attr', 'data-mine')
		cy.visit(PATHS.MESSAGES)
		cy.contains(
			CONVERSATION_ROW_SELECTORS.PREVIEW,
			`${MESSAGES_CONFIG.YOU_PREFIX}${REPLY}`,
		)

		// The other traveller sees the reply unread, from the first, and answers it
		performLogin(
			TEST_USERS.OTHER_TRAVELLER.EMAIL,
			TEST_USERS.OTHER_TRAVELLER.PASSWORD,
			PATHS.TRAVELLERS,
		)
		cy.get(TOP_NAVIGATION_SELECTORS.TOTAL_MESSAGES, {
			timeout: REQUEST_TIMEOUT,
		}).should('have.text', '1')
		visitMessages()
		cy.contains(CONVERSATION_ROW_SELECTORS.PREVIEW, REPLY)
		cy.contains(CONVERSATION_ROW_SELECTORS.LINK, ME_NAME).click()
		cy.location('pathname').should('eq', `${PATHS.MESSAGES}/${CID()}`)
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', total + 1)
		cy.contains(MESSAGE_BUBBLE_SELECTORS.ROOT, REPLY).should(
			'not.have.attr',
			'data-mine',
		)
		cy.get(MESSAGE_THREAD_SELECTORS.NEW_DIVIDER).should('be.visible')
		cy.get(REPLY_BOX_SELECTORS.INPUT).type(ANSWER)
		cy.get(REPLY_BOX_SELECTORS.SEND).click()
		cy.wait('@send', { timeout: REQUEST_TIMEOUT })
			.its('response.statusCode')
			.should('eq', 200)
		cy.contains(MESSAGE_BUBBLE_SELECTORS.ROOT, ANSWER).should(
			'have.attr',
			'data-mine',
		)

		// Back as the first traveller, the answer closes the thread in order
		performLogin(
			TEST_USERS.TRAVELLER.EMAIL,
			TEST_USERS.TRAVELLER.PASSWORD,
			PATHS.TRAVELLERS,
		)
		openOtherThread(total + 2)
		// Each text starts with a screen-reader prefix (sender and time), so only the endings are compared
		cy.get(MESSAGE_BUBBLE_SELECTORS.TEXT).then(($texts) => {
			const [reply, answer] = [...$texts]
				.slice(-2)
				.map((text) => text.textContent)
			expect(reply.endsWith(REPLY), reply).to.equal(true)
			expect(answer.endsWith(ANSWER), answer).to.equal(true)
		})
		cy.contains(MESSAGE_BUBBLE_SELECTORS.ROOT, ANSWER).should(
			'not.have.attr',
			'data-mine',
		)
	})

	it('deletes a conversation for good once the toast closes, and Undo brings it back', () => {
		// Opening the thread marks it read with a PATCH to the same entry, so only the delete's own request takes the alias
		cy.intercept(API_DATABASE.PATCH, ENTRY_URL, (req) => {
			if (req.body?.clearedAt) req.alias = 'clear'
		})
		openOtherThread()

		cy.get(THREAD_HEADER_SELECTORS.MENU_BUTTON).click()
		cy.get(THREAD_HEADER_SELECTORS.DELETE).click()
		cy.location('pathname').should('eq', PATHS.MESSAGES)
		cy.get(MESSAGES_PAGE_SELECTORS.UNDO_TOAST).should('be.visible')
		cy.contains(CONVERSATION_ROW_SELECTORS.NAME, OTHER_NAME).should(
			'not.exist',
		)
		cy.checkA11y()

		cy.get(MESSAGES_PAGE_SELECTORS.UNDO_TOAST)
			.contains(MESSAGES_CONFIG.UNDO)
			.click()
		cy.contains(CONVERSATION_ROW_SELECTORS.NAME, OTHER_NAME).click()
		cy.get(THREAD_HEADER_SELECTORS.MENU_BUTTON).click()
		cy.get(THREAD_HEADER_SELECTORS.DELETE).click()
		cy.get(MESSAGES_PAGE_SELECTORS.UNDO_TOAST)
			.find(TOAST_SELECTORS.DISMISS)
			.click()
		cy.wait('@clear')
			.its('request.body')
			.should('have.keys', ['readAt', 'clearedAt'])

		cy.reload()
		cy.get(MESSAGES_PAGE_SELECTORS.SUMMARY).should(
			'have.text',
			MESSAGES_CONFIG.SUMMARY(0, 2),
		)
		cy.contains(CONVERSATION_ROW_SELECTORS.NAME, OTHER_NAME).should(
			'not.exist',
		)
	})

	it('keeps a deleted conversation cleared when the traveller is opened again, for you only', () => {
		const total = MOCK_THREADS.TWO_SIDED.length
		cy.intercept(API_DATABASE.PATCH, ENTRY_URL, (req) => {
			if (req.body?.clearedAt) req.alias = 'clear'
		})
		cy.intercept(API_DATABASE.PATCH, ROOT_URL).as('send')
		openOtherThread()
		cy.get(THREAD_HEADER_SELECTORS.MENU_BUTTON).click()
		cy.get(THREAD_HEADER_SELECTORS.DELETE).click()
		cy.get(MESSAGES_PAGE_SELECTORS.UNDO_TOAST)
			.find(TOAST_SELECTORS.DISMISS)
			.click()
		cy.wait('@clear', { timeout: REQUEST_TIMEOUT })

		// The traveller card's Message button opens this same path
		cy.intercept(API_DATABASE.GET, THREAD_URL).as('loadThread')
		visitMessages(`${PATHS.MESSAGES}/${CID()}`)
		cy.wait('@loadThread', { timeout: REQUEST_TIMEOUT })
		cy.get(REPLY_BOX_SELECTORS.INPUT).should('be.visible')
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('not.exist')

		cy.get(REPLY_BOX_SELECTORS.INPUT).type(REPLY)
		cy.get(REPLY_BOX_SELECTORS.SEND).click()
		cy.wait('@send', { timeout: REQUEST_TIMEOUT })
			.its('response.statusCode')
			.should('eq', 200)
		cy.reload()
		cy.wait('@loadThread', { timeout: REQUEST_TIMEOUT })
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT)
			.should('have.length', 1)
			.and('contain', REPLY)

		performLogin(
			TEST_USERS.OTHER_TRAVELLER.EMAIL,
			TEST_USERS.OTHER_TRAVELLER.PASSWORD,
			PATHS.TRAVELLERS,
		)
		visitMessages()
		// Straight after a fresh login the row's name can land after the list request
		cy.contains(CONVERSATION_ROW_SELECTORS.LINK, ME_NAME, {
			timeout: REQUEST_TIMEOUT,
		}).click()
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT).should('have.length', total + 1)
	})

	it('shows a former traveller’s seeded thread', () => {
		visitMessages()
		cy.contains(
			CONVERSATION_ROW_SELECTORS.LINK,
			MESSAGES_CONFIG.FORMER_TRAVELLER,
		).click()
		cy.contains(
			MESSAGE_BUBBLE_SELECTORS.ROOT,
			MOCK_THREADS.FORMER[0].message,
		).should('be.visible')
	})

	it('has no axe violations on the list and a thread', () => {
		visitMessages()
		cy.get(CONVERSATION_ROW_SELECTORS.ROOT)
		cy.checkA11y()

		cy.contains(CONVERSATION_ROW_SELECTORS.LINK, OTHER_NAME).click()
		cy.get(MESSAGE_BUBBLE_SELECTORS.ROOT)
		cy.checkA11y()
	})
})

// Talks to the emulator directly, as a script could, so a pass proves the rules and not just the UI
describe('Conversation database rules', () => {
	const url = (path) => `${Cypress.expose('VITE_DATABASE_URL')}/${path}.json`
	const write = (method, path, token, body) =>
		cy.request({
			method,
			url: url(path),
			qs: { ns: Cypress.expose('VITE_DATABASE_NAMESPACE'), auth: token },
			body,
			failOnStatusCode: false,
		})
	const read = (path, token) => write(API_DATABASE.GET, path, token)
	const signedInToken = () =>
		cy.window().then((win) => sdkSessionOf(win).token)

	// The message and both summaries in one update, field by field, as the app sends them
	const sendBody = (senderId, otherId, id, message = 'Hello from rules.') => {
		const cid = conversationId(senderId, otherId)
		const summary = {
			lastId: id,
			lastMessage: message,
			lastSenderId: senderId,
			lastAt: API_DATABASE.SERVER_TIMESTAMP,
		}
		const fieldsOf = (uid, fields) =>
			Object.fromEntries(
				Object.entries(fields).map(([key, value]) => [
					DATABASE_PATHS.USER_CONVERSATION_FIELD(uid, cid, key),
					value,
				]),
			)
		return {
			[DATABASE_PATHS.CONVERSATION_MESSAGE(cid, id)]: {
				senderId,
				message,
				createdAt: API_DATABASE.SERVER_TIMESTAMP,
			},
			...fieldsOf(senderId, { otherId, ...summary }),
			...fieldsOf(otherId, { otherId: senderId, ...summary }),
			[DATABASE_PATHS.MESSAGE_SENT_AT(senderId)]:
				API_DATABASE.SERVER_TIMESTAMP,
		}
	}
	const PUSH_ID = '-ORulesTest000000001'
	const SECOND_PUSH_ID = '-ORulesTest000000002'
	// The emulator's owner token skips the rules, so a test can set when the traveller last sent
	const lastSentAgo = (uid, ms) =>
		cy.request({
			method: API_DATABASE.PUT,
			url: url(DATABASE_PATHS.MESSAGE_SENT_AT(uid)),
			qs: { ns: Cypress.expose('VITE_DATABASE_NAMESPACE') },
			headers: { Authorization: EMULATOR_OWNER_AUTH },
			// Cypress sends only an object or a string body: a bare number crashes the runner
			body: String(Date.now() - ms),
		})

	beforeEach(() => {
		cy.resetEmulators()
	})

	it('refuses a message from a signed-in user who is not a traveller', () => {
		performLogin()
		cy.window().then((win) =>
			write(
				API_DATABASE.PATCH,
				'',
				sdkSessionOf(win).token,
				sendBody(sdkSessionOf(win).userId, OTHER(), PUSH_ID),
			)
				.its('status')
				.should('be.oneOf', [401, 403]),
		)
	})

	describe('as a traveller', () => {
		beforeEach(() => {
			performLogin(
				TEST_USERS.TRAVELLER.EMAIL,
				TEST_USERS.TRAVELLER.PASSWORD,
			)
		})

		it('accepts a message written as themselves with both summaries, and lets them read it', () => {
			signedInToken().then((token) => {
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(ME(), OTHER(), PUSH_ID),
				)
					.its('status')
					.should('eq', 200)
				read(DATABASE_PATHS.CONVERSATION_MESSAGE(CID(), PUSH_ID), token)
					.its('body.senderId')
					.should('eq', ME())
			})
		})

		it('refuses a message written as someone else', () => {
			signedInToken().then((token) =>
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(OTHER(), ME(), PUSH_ID),
				)
					.its('status')
					.should('be.oneOf', [401, 403]),
			)
		})

		it('refuses a message sent without stamping when it was sent', () => {
			signedInToken().then((token) => {
				const body = sendBody(ME(), OTHER(), PUSH_ID)
				delete body[DATABASE_PATHS.MESSAGE_SENT_AT(ME())]
				write(API_DATABASE.PATCH, '', token, body)
					.its('status')
					.should('be.oneOf', [401, 403])
			})
		})

		it('refuses a second message inside 10 seconds of the last, and accepts one after', () => {
			signedInToken().then((token) => {
				lastSentAgo(ME(), MESSAGES_CONFIG.SEND_GAP_MS / 2)
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(ME(), OTHER(), PUSH_ID),
				)
					.its('status')
					.should('be.oneOf', [401, 403])

				lastSentAgo(ME(), MESSAGES_CONFIG.SEND_GAP_MS + 1000)
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(ME(), OTHER(), SECOND_PUSH_ID),
				)
					.its('status')
					.should('eq', 200)
			})
		})

		it('accepts a message up to the length limit and refuses a longer one', () => {
			signedInToken().then((token) => {
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(
						ME(),
						OTHER(),
						PUSH_ID,
						'a'.repeat(MESSAGES_CONFIG.MAX_LENGTH + 1),
					),
				)
					.its('status')
					.should('be.oneOf', [401, 403])
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(
						ME(),
						OTHER(),
						SECOND_PUSH_ID,
						'a'.repeat(MESSAGES_CONFIG.MAX_LENGTH),
					),
				)
					.its('status')
					.should('eq', 200)
			})
		})

		it('refuses a summary written without its message', () => {
			signedInToken().then((token) => {
				const body = sendBody(ME(), OTHER(), PUSH_ID)
				delete body[DATABASE_PATHS.CONVERSATION_MESSAGE(CID(), PUSH_ID)]
				write(API_DATABASE.PATCH, '', token, body)
					.its('status')
					.should('be.oneOf', [401, 403])
			})
		})

		it('refuses to edit a message once sent', () => {
			signedInToken().then((token) => {
				write(
					API_DATABASE.PATCH,
					'',
					token,
					sendBody(ME(), OTHER(), PUSH_ID),
				)
					.its('status')
					.should('eq', 200)
				// An object, so the body is valid JSON and the request reaches the rules
				write(
					API_DATABASE.PATCH,
					DATABASE_PATHS.CONVERSATION_MESSAGE(CID(), PUSH_ID),
					token,
					{ message: 'Changed' },
				)
					.its('status')
					.should('be.oneOf', [401, 403])
			})
		})

		it('refuses to read a conversation they are not in', () => {
			signedInToken().then((token) =>
				read(
					DATABASE_PATHS.CONVERSATION_MESSAGES(
						conversationId(OTHER(), 'someone-else'),
					),
					token,
				)
					.its('status')
					.should('be.oneOf', [401, 403]),
			)
		})

		it('refuses a new message in the old inbox', () => {
			signedInToken().then((token) =>
				write(API_DATABASE.POST, DATABASE_PATHS.INBOX(OTHER()), token, {
					senderId: ME(),
					message: MOCK_MESSAGE_TEXT,
					createdAt: API_DATABASE.SERVER_TIMESTAMP,
					read: false,
				})
					.its('status')
					.should('be.oneOf', [401, 403]),
			)
		})
	})
})
