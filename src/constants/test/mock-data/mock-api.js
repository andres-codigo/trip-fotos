import { API_DATABASE } from '../../api'
import { MOCK_KEYS, MOCK_USER } from './mock-user'
import { MOCK_TRIP_DATES } from './mock-travellers'

export const MOCK_API_RESPONSES = {
	TRAVELLERS_RESPONSE: {
		user1: {
			firstName: MOCK_USER.FIRST_NAME,
			lastInitial: MOCK_USER.LAST_NAME[0],
			title: 'A week in the city',
			tripDescription: 'Test description',
			tripStart: MOCK_TRIP_DATES.START,
			tripEnd: MOCK_TRIP_DATES.END,
			cities: ['City1'],
			files: [],
			registered: '2023-01-01',
		},
	},
}

export const MOCK_LOGIN_PAYLOAD = Object.freeze({
	mode: API_DATABASE.AUTH_LOGIN_MODE,
	email: MOCK_KEYS.EMAIL,
	password: MOCK_KEYS.PASSWORD,
})

// The emulators' owner credential, which bypasses the security rules for setup and checks
export const EMULATOR_OWNER_AUTH = 'Bearer owner'
