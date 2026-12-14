const isCypress = typeof Cypress !== 'undefined'

export const API_DATABASE = Object.freeze({
	// API
	URL:
		isCypress && Cypress.expose('API_URL')
			? Cypress.expose('API_URL')
			: import.meta.env.VITE_API_URL,
	KEY:
		isCypress && Cypress.expose('API_KEY')
			? Cypress.expose('API_KEY')
			: import.meta.env.VITE_API_KEY,
	AUTH_LOGIN_MODE: 'login',
	AUTH_SIGNUP_MODE: 'signup',
	AUTH_RESET_MODE: 'reset',

	// DATABASE
	BASE_URL:
		isCypress && Cypress.expose('VITE_DATABASE_URL')
			? Cypress.expose('VITE_DATABASE_URL')
			: import.meta.env.VITE_BACKEND_BASE_URL,
	// Set only for the Firebase emulators, which serve requests without it from a namespace with no rules
	// Not the ternary used above: an unexposed value would fall through to import.meta.env, which Cypress's bundler leaves undefined
	NAMESPACE: isCypress
		? Cypress.expose('VITE_DATABASE_NAMESPACE')
		: import.meta.env.VITE_DATABASE_NAMESPACE,
	GET: 'GET',
	POST: 'POST',
	PUT: 'PUT',
	PATCH: 'PATCH',
	DELETE: 'DELETE',
	SERVER_TIMESTAMP: Object.freeze({ '.sv': 'timestamp' }),
	// The database answers 401 both for a rule that refuses the request and for a token it cannot accept; only this text means the token was fine
	PERMISSION_DENIED: 'Permission denied',
})

export const SDK_METHOD_TYPE_URLS = {
	SIGN_IN_WITH_PASSWORD: `${API_DATABASE.URL}signInWithPassword?key=${API_DATABASE.KEY}`,
}

export const CITY_SEARCH = Object.freeze({
	URL: 'https://photon.komoot.io/api/',
	LAYER: 'city',
	LANGUAGE: 'en',
	LIMIT: 8,
	MIN_CHARACTERS: 2,
	DEBOUNCE_MS: 300,
	PROVIDER_URL: 'https://photon.komoot.io',
	ATTRIBUTION_URL: 'https://www.openstreetmap.org/copyright',
})

// Open-Meteo Geocoding (GeoNames data, CC BY 4.0), tried when Photon fails
export const CITY_SEARCH_FALLBACK = Object.freeze({
	URL: 'https://geocoding-api.open-meteo.com/v1/search',
	// More than CITY_SEARCH.LIMIT, as places that are not towns or cities are dropped
	COUNT: 20,
	FORMAT: 'json',
	// GeoNames feature codes for populated places (PPL, PPLA, PPLC…)
	FEATURE_CODE_PREFIX: 'PPL',
	// Keeps GeoNames ids apart from Photon's OpenStreetMap ids
	ID_PREFIX: 'om:',
	PROVIDER_URL: 'https://open-meteo.com/',
	DATA_URL: 'https://www.geonames.org/',
	LICENCE_URL: 'https://creativecommons.org/licenses/by/4.0/',
})

// Google requires these links wherever the reCAPTCHA badge is hidden
export const RECAPTCHA = Object.freeze({
	PRIVACY_URL: 'https://policies.google.com/privacy',
	TERMS_URL: 'https://policies.google.com/terms',
})
