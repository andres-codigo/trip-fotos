import { SENDER_STATUS } from '../../travellers/index.js'
import { MOCK_OTHER_USER } from './mock-user.js'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

// Thread content shared by the slice tests and the emulator seed; `fromOther` and `ago` are resolved against each one's users and clock
export const MOCK_THREADS = Object.freeze({
	OTHER_ID: 'mock-sender-id',
	FORMER_ID: 'mock-former-id',
	// Both sides wrote; read up to TWO_SIDED_READ_THROUGH, and long enough to scroll on a phone, so "New" sits partway down
	TWO_SIDED: Object.freeze([
		Object.freeze({
			id: '-OSeedThread00000001',
			fromOther: true,
			message: 'Hello, I love your photos of Lisbon.',
			ago: 26 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000002',
			fromOther: false,
			message: 'Thank you! It was my favourite stop of the trip.',
			ago: 25 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000005',
			fromOther: true,
			message: 'Which neighbourhood did you stay in?',
			ago: 24 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000006',
			fromOther: false,
			message:
				'Alfama, near the castle. Steep, but the views are worth every step.',
			ago: 23 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000007',
			fromOther: false,
			message: 'Take tram 28 early in the morning, before the queues.',
			ago: 23 * HOUR - MINUTE,
		}),
		Object.freeze({
			id: '-OSeedThread00000008',
			fromOther: true,
			message: 'Noted. And the food?',
			ago: 22 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000009',
			fromOther: false,
			message:
				'Pastéis de nata in Belém, and grilled sardines anywhere with a queue of locals.',
			ago: 21 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000010',
			fromOther: true,
			message: 'Perfect, thank you!',
			ago: 20 * HOUR,
		}),
		Object.freeze({
			id: '-OSeedThread00000011',
			fromOther: true,
			message: 'I am going on to Porto after Lisbon.',
			ago: 13 * MINUTE,
		}),
		Object.freeze({
			id: '-OSeedThread00000003',
			fromOther: true,
			message: 'Any tips for a first visit to Porto?',
			ago: 12 * MINUTE,
		}),
	]),
	TWO_SIDED_READ_THROUGH: '-OSeedThread00000010',
	// From a traveller who has since deleted their card, already read
	FORMER: Object.freeze([
		Object.freeze({
			id: '-OSeedThread00000004',
			fromOther: true,
			message: 'Your Tokyo photos made me book a flight.',
			ago: 72 * HOUR,
		}),
	]),
	// Sent before messaging was travellers-only: an email and no sender, time or read flag
	LEGACY: Object.freeze({
		id: 'message-two',
		userEmail: 'sender-two@example.com',
		message: 'Any tips for visiting Porto?',
	}),
})

// The text of a short message, for the list, thread and note tests
export const MOCK_MESSAGE_TEXT = 'Hello'

// The email an older message was sent from, before senders needed an account
export const MOCK_LEGACY_SENDER_EMAIL = 'old.friend@example.com'

// A conversation summary as the list holds it; unread when the other member wrote after it was read
export const mockConversationSummary = (id, isUnread = false) =>
	Object.freeze({
		id,
		otherId: MOCK_THREADS.OTHER_ID,
		otherName: MOCK_OTHER_USER.PUBLIC_NAME,
		otherStatus: SENDER_STATUS.TRAVELLER,
		otherPlace: null,
		lastId: `${id}-last`,
		lastMessage: MOCK_MESSAGE_TEXT,
		lastSenderId: MOCK_THREADS.OTHER_ID,
		lastAt: 2,
		readAt: isUnread ? null : 3,
		clearedAt: null,
	})
