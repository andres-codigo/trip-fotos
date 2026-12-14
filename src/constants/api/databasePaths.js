// Realtime Database paths, with no leading slash so a root update can use them as keys; `databaseRequest` adds it. No env reads, so scripts/ can import it in plain Node
export const DATABASE_PATHS = Object.freeze({
	ROOT: '',
	TRAVELLERS: 'travellers',
	TRAVELLER: (uid) => `travellers/${uid}`,
	TRAVELLER_FIELD: (uid, field) => `travellers/${uid}/${field}`,
	// Owner-only, as a rule cannot hide one field of a record other accounts may read
	TRAVELLERS_PRIVATE: 'travellerPrivate',
	TRAVELLER_PRIVATE: (uid) => `travellerPrivate/${uid}`,
	TRAVELLER_LAST_NAME: (uid) => `travellerPrivate/${uid}/lastName`,
	PUBLIC_TRIP: (uid) => `publicTrips/${uid}`,
	PUBLIC_TRIPS: 'publicTrips',
	USER_CONVERSATIONS: (uid) => `userConversations/${uid}`,
	USER_CONVERSATION: (uid, cid) => `userConversations/${uid}/${cid}`,
	USER_CONVERSATION_FIELD: (uid, cid, field) =>
		`userConversations/${uid}/${cid}/${field}`,
	CONVERSATION: (cid) => `conversations/${cid}`,
	CONVERSATION_MESSAGES: (cid) => `conversations/${cid}/messages`,
	CONVERSATION_MESSAGE: (cid, id) => `conversations/${cid}/messages/${id}`,
	LEGACY_MESSAGES: (uid) => `legacyMessages/${uid}`,
	LEGACY_MESSAGE: (uid, id) => `legacyMessages/${uid}/${id}`,
	MESSAGE_SENT_AT: (uid) => `messageSentAt/${uid}`,
	// The inboxes before conversations, which scripts/migrate-messages-to-threads.mjs moves and removes
	INBOXES: 'messages',
	INBOX: (uid) => `messages/${uid}`,
	ALL_USER_CONVERSATIONS: 'userConversations',
})
