export const MOCK_USER = Object.freeze({
	TOKEN: 'mock-token',
	USER_ID: 'mock-user-id',
	USER_NAME: 'mock-user-name',
	USER_EMAIL: 'mock-user-email',
	FIRST_NAME: 'John',
	LAST_NAME: 'Doe',
	FULL_NAME: 'John Doe',
	PUBLIC_NAME: 'John D.',
})

export const MOCK_KEYS = Object.freeze({
	EMAIL: 'test@example.com',
	EMAIL_INVALID: 'test@example',
	PASSWORD: 'password123',
	LOCAL_ID: 'mock-local-id',
})

// The traveller on the other side of a conversation
export const MOCK_OTHER_USER = Object.freeze({
	FIRST_NAME: 'Jane',
	LAST_NAME: 'Smith',
	FULL_NAME: 'Jane Smith',
	PUBLIC_NAME: 'Jane S.',
})

// A traveller's account and a standard (non-traveller) account, for the session tests
export const MOCK_ACCOUNT_EMAILS = Object.freeze({
	TRAVELLER: 'traveller@example.com',
	STANDARD: 'standard@example.com',
})

// Sample travellers the component, page and slice tests share
export const MOCK_PEOPLE = Object.freeze({
	ADA: Object.freeze({
		FIRST_NAME: 'Ada',
		LAST_NAME: 'Lovelace',
		FULL_NAME: 'Ada Lovelace',
		PUBLIC_NAME: 'Ada L.',
		EMAIL: 'ada@example.com',
	}),
	ANA: Object.freeze({
		FULL_NAME: 'Ana Lopes',
		EMAIL: 'ana@example.com',
	}),
	AMARA: Object.freeze({
		FIRST_NAME: 'Amara',
		LAST_NAME: 'Okafor',
		FULL_NAME: 'Amara Okafor',
	}),
	GRACE: Object.freeze({ FIRST_NAME: 'Grace' }),
	KOFI: Object.freeze({ FIRST_NAME: 'Kofi' }),
})
