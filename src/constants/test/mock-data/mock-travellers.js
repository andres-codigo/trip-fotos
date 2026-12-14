import {
	TRAVELLER_REGISTRATION_CITIES,
	TRIP_TAGS,
} from '../../travellers/index.js'

import { MOCK_OTHER_USER, MOCK_USER } from './mock-user.js'

// The trip dates most fixtures use: a week in March
export const MOCK_TRIP_DATES = Object.freeze({
	START: '2025-03-12',
	END: '2025-03-19',
})

const legacyCity = (id) =>
	TRAVELLER_REGISTRATION_CITIES.find((city) => city.id === id)

// Cities as older records store them: a fixed id, labelled by the app
export const MOCK_LEGACY_CITIES = Object.freeze({
	TOKYO: legacyCity('tokyo'),
	PRAGUE: legacyCity('prague'),
	CANBERRA: legacyCity('canberra'),
})

// A short trip in early March 2024
export const MOCK_SHORT_TRIP_DATES = Object.freeze({
	START: '2024-03-05',
	END: '2024-03-11',
})

// A trip over New Year, so its dates cross into the next year
export const MOCK_NEW_YEAR_TRIP_DATES = Object.freeze({
	START: '2024-12-28',
	END: '2025-01-03',
})

// The title and description of Ada's trip
export const MOCK_TRIP_TEXT = Object.freeze({
	TITLE: 'Engines of Turin',
	DESCRIPTION: 'Loves analytical engines',
})

// Photo descriptions the upload, reorder and viewer tests share
export const MOCK_PHOTO_ALTS = Object.freeze({
	OLD_TOWN_SQUARE: 'Old Town Square',
	CHARLES_BRIDGE: 'Charles Bridge',
	CHARLES_BRIDGE_AT_SUNRISE: 'Charles Bridge at sunrise',
	PRAGUE_AT_DUSK: 'Prague at dusk',
})

export const MOCK_TRAVELLERS = {
	SAMPLE_TRAVELLER_ONE: {
		id: 'user1',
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
	SAMPLE_TRAVELLER_TWO: {
		id: 'user2',
		firstName: MOCK_OTHER_USER.FIRST_NAME,
		lastInitial: MOCK_OTHER_USER.LAST_NAME[0],
		title: 'Five days away',
		tripDescription: 'Another test description',
		// An older traveller, registered before trip dates, with only a length
		daysInCity: 5,
		cities: ['City2'],
		files: [],
		registered: '2023-01-01',
	},
	SAMPLE_TRAVELLERS: [
		{ id: 1, name: 'Test Traveller' },
		{ id: 2, name: 'Another Traveller' },
	],
	TEST_TRAVELLER: {
		id: '1',
		name: 'Test Traveller',
	},
	NEW_TRAVELLER: {
		firstName: MOCK_USER.FIRST_NAME,
		lastName: MOCK_USER.LAST_NAME,
		title: 'Four days in Tokyo',
		tripDescription: 'Traveller description',
		tripStart: MOCK_TRIP_DATES.START,
		tripEnd: '2025-03-16',
		cities: [MOCK_LEGACY_CITIES.TOKYO.id],
		files: [],
	},
	TEST_NAME: 'Test Name',
}

export const MOCK_CITIES = Object.freeze({
	TOKYO: Object.freeze({
		id: 'R1543125',
		city: 'Tokyo',
		region: '',
		country: 'Japan',
	}),
	PRAGUE: Object.freeze({
		id: 'R435514',
		city: 'Prague',
		region: '',
		country: 'Czechia',
	}),
	PARIS: Object.freeze({
		id: 'p1',
		city: 'Paris',
		region: 'IDF',
		country: 'France',
	}),
})

// How the app labels each mock city
export const MOCK_CITY_LABELS = Object.freeze({
	TOKYO: 'Tokyo, Japan',
	PRAGUE: 'Prague, Czechia',
	PARIS: 'Paris, France',
})

// The options a city select gets for a trip to Prague and Tokyo
export const MOCK_CITY_OPTIONS = Object.freeze([
	Object.freeze({
		value: MOCK_CITIES.PRAGUE.id,
		label: MOCK_CITY_LABELS.PRAGUE,
	}),
	Object.freeze({
		value: MOCK_CITIES.TOKYO.id,
		label: MOCK_CITY_LABELS.TOKYO,
	}),
])

export const MOCK_PHOTON_TOKYO_RESPONSE = Object.freeze({
	features: [
		{
			properties: {
				osm_type: 'R',
				osm_id: 1543125,
				name: 'Tokyo',
				country: 'Japan',
			},
		},
	],
})

// Open-Meteo's answer for "tok", used when Photon fails
export const MOCK_OPEN_METEO_TOKYO_RESPONSE = Object.freeze({
	results: [
		{
			id: 1850147,
			name: 'Tokyo',
			admin1: 'Tokyo',
			country: 'Japan',
			feature_code: 'PPLC',
		},
	],
})

// The seeded first traveller's trip tags, for the filter and display tests
export const MOCK_TRIP_TAGS = Object.freeze({
	whoWith: TRIP_TAGS.COUPLE.id,
	tripKinds: [TRIP_TAGS.ROAD_TRIP.id, TRIP_TAGS.HIKING.id],
	budget: TRIP_TAGS.MID_RANGE.id,
})

// The second seeded traveller went solo, so ticking Solo rules out the first traveller's other cities
export const MOCK_TRIP_TAGS_SOLO = Object.freeze({
	whoWith: TRIP_TAGS.SOLO.id,
})

// A traveller from Spain who speaks Spanish and English, in pick order
export const MOCK_TRAVELLER_PROFILE = Object.freeze({
	homeCountry: 'ES',
	languages: ['es', 'en'],
})
