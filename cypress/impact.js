// Which /ui-check captures and E2E specs a change can affect, read by
// .claude/skills/ui-check/affected.mjs and /verify. A src/ file no area claims
// (shared UI, layout, styles, the store, services, constants) affects them all.
// affected.mjs first drops the changes that reach no existing capture (see its narrow.mjs)

const AREAS = {
	authentication: [
		'src/pages/authentication/',
		'src/components/forms/user-authentication/',
		'src/components/forms/verify-email/',
		'src/components/forms/new-password/',
		'src/pages/auth-action/',
		'src/store/slices/authenticationSlice.js',
	],
	account: [
		'src/pages/account/',
		'src/components/forms/change-password/',
		'src/components/ui/verified-chip/',
		'src/components/forms/delete-account/',
		'src/store/slices/authenticationSlice.js',
	],
	privacy: ['src/pages/privacy/'],
	notFound: ['src/pages/page-not-found/'],
	// Shown in place of the whole app, so neither the header nor the page that failed is on screen
	appError: [
		'src/components/common/app-error-screen/',
		'src/utils/reloadOnStalePage/',
		'src/utils/lazyPage/',
	],
	travellers: ['src/pages/travellers/', 'src/components/travellers/'],
	detail: ['src/pages/traveller-detail/'],
	register: [
		'src/pages/register/',
		'src/components/forms/traveller-registration/',
		'src/components/forms/file-uploader/',
		'src/components/forms/photo-reorder/',
	],
	edit: [
		'src/pages/edit-trip/',
		'src/components/forms/trip-photos/',
		'src/components/forms/photo-reorder/',
		// The edit page reuses the registration fields and the uploader
		'src/components/forms/traveller-registration/',
		'src/components/forms/file-uploader/',
	],
	messages: [
		'src/pages/messages/',
		'src/components/messages/',
		'src/store/slices/messagesSlice.js',
	],
	trips: ['src/store/slices/travellersSlice.js', 'src/utils/tripPhotos/'],
	verifyGate: [
		'src/components/layout/verify-email-strip/',
		'src/components/forms/verify-email-note/',
		'src/utils/useVerifyEmail/',
	],
}

// Captures only: the header, main nav and tab bar show on every page, so the
// captures that show them logged out and signed in stand for the rest. E2E keeps
// reading them as shared, as a spec can sign in or out through them
const CAPTURE_AREAS = {
	...AREAS,
	header: [
		'src/components/layout/header/',
		'src/components/layout/main-nav/',
		'src/components/layout/tab-bar/',
	],
}

// Files that change how every capture is taken
const CAPTURE_TOOLING = [
	'cypress/ui-check/',
	'cypress/support/',
	'cypress.config.js',
	'scripts/seed-emulators.mjs',
]

// Files every E2E spec runs through
const E2E_TOOLING = [
	'cypress/support/',
	'cypress.config.js',
	'scripts/seed-emulators.mjs',
	'.claude/skills/verify/run-e2e.mjs',
]

// Keyed by the id capture.cy.js passes to capture(); the id is what UI_CHECK_ONLY and UI_CHECK_WIDTHS name
export const CAPTURES = {
	'public-pages': {
		title: 'captures the authentication, privacy and 404 pages',
		areas: ['authentication', 'privacy', 'notFound', 'header'],
	},
	'error-screen': {
		title: 'captures the error screen for a page that will not load',
		areas: ['appError'],
	},
	'auth-form-states': {
		title: 'captures the log in, sign up and password reset forms in their error, sent and email typo hint states, and the error dialog after a refused login',
		areas: ['authentication'],
	},
	'verify-inbox': {
		title: 'captures Check your inbox after sign-up, sent, refused, not yet verified, resent and checking',
		areas: ['authentication'],
	},
	'verify-gate': {
		title: 'captures the verify strip in every state and the notes in place of Register, Edit trip and the reply box for an unverified account',
		areas: [
			'verifyGate',
			'authentication',
			'register',
			'edit',
			'messages',
			'travellers',
		],
	},
	'account-settings': {
		title: 'captures Account settings verified and not, sending the link, the account menu unverified, and the change password form open, invalid, refused, saving and saved',
		areas: ['account'],
	},
	'change-email': {
		title: 'captures the change email form open, with the typo hint, invalid, refused, sending and sent, with send it again resting and refused',
		areas: ['account'],
	},
	'auth-action-email-change': {
		title: 'captures the email-link page for a changed email and one changed back',
		areas: ['authentication'],
	},
	'auth-action': {
		title: 'captures the email-link page: verified, already verified, expired, invalid, network, loading and the password reset states',
		areas: ['authentication'],
	},
	'travellers-detail': {
		title: 'captures the travellers list, a failing image and the detail page',
		areas: ['travellers', 'detail', 'trips'],
	},
	'public-travellers': {
		title: 'captures the logged-out Travellers preview: rest, loading, error, empty, broken photo, many trips, filter, focus and Log in from a trip',
		areas: ['travellers', 'authentication', 'trips'],
	},
	'city-filter-many': {
		title: 'captures the city filter with many cities, searched, empty and focused',
		areas: ['travellers'],
	},
	'photo-states': {
		title: 'captures every photo tile state, the source each one loads and the photo dialog',
		areas: ['travellers', 'detail', 'trips'],
	},
	'photo-tiles-cold-load': {
		title: 'captures the Travellers photo tiles loading on a cold visit with Storage held, logged out and signed in, at the start and middle of the pulse',
		areas: ['travellers'],
	},
	'travellers-loading': {
		title: 'captures the travellers list while it loads',
		areas: ['travellers'],
	},
	'public-travellers-fallback': {
		title: 'captures the logged-out Travellers route fallback while its code loads, then the loading state it hands over to',
		areas: ['travellers'],
	},
	'travellers-fallback': {
		title: 'captures the Travellers route fallback while its code loads, then the loading state it hands over to',
		areas: ['travellers'],
	},
	'travellers-paging': {
		title: 'captures Travellers paging: first page, the focused new card, the last page',
		areas: ['travellers'],
	},
	'travellers-load-error': {
		title: 'captures the inline load error when the list fails to load',
		areas: ['travellers'],
	},
	'travellers-pull-refresh': {
		title: 'captures pull to refresh on a touch screen: pulling, ready to release, refreshing with the cards kept, and refreshed',
		areas: ['travellers'],
		// Pull to refresh works only at 768px and below
		maxWidth: 768,
	},
	'travellers-refresh-error': {
		title: 'captures a failed Refresh, which keeps the cards',
		areas: ['travellers'],
	},
	'hover-focus': {
		title: 'captures real hover and keyboard focus on the interactive controls',
		areas: ['travellers'],
	},
	'register-errors': {
		title: 'captures the register error summary and the photo rows with alt text at each width',
		areas: ['register'],
	},
	'register-discard': {
		title: 'captures the discard changes dialog on Register, Keep editing and Discard focused',
		areas: ['register'],
	},
	'register-files': {
		title: 'captures the register file list with previews and a rejected file at each width',
		areas: ['register'],
	},
	'register-photo-city': {
		title: 'captures the city select on a new photo row on Register',
		areas: ['register'],
	},
	'register-city-fallback': {
		title: 'captures the city search on Register falling back to Open-Meteo when Photon fails, and both failing',
		areas: ['register'],
	},
	'register-profile': {
		title: 'captures the home country search and the picked country and language pills on Register',
		areas: ['register'],
	},
	'register-reorder': {
		title: 'captures reordering new files on the register page',
		areas: ['register'],
	},
	'register-dates': {
		title: 'captures the register trip dates states at each width',
		areas: ['register'],
	},
	'register-upload': {
		title: 'captures the register page, previews, the remove buttons and a real upload',
		areas: ['register', 'trips'],
	},
	'message-button': {
		title: 'captures the travellers list and a profile with the Message button',
		areas: ['travellers', 'detail'],
	},
	'messages-states': {
		title: 'captures the messages list and threads in every state, a real send and a real delete',
		areas: ['messages', 'travellers'],
	},
	'messages-fallback': {
		title: 'captures the Messages route fallback while its code loads, then the loading state it hands over to',
		areas: ['messages'],
	},
	'messages-empty': {
		title: 'captures Messages when empty and a first message saying hello',
		areas: ['messages'],
	},
	'account-menu': {
		title: 'captures the open account menu, the tab bar, the foot of the page and the signed-in 404',
		areas: ['travellers', 'detail', 'notFound', 'header'],
	},
	'photo-text-states': {
		title: 'captures photo alt text on the edit page and in the dialog, and an own trip with no photos',
		areas: ['detail', 'edit', 'trips'],
	},
	'edit-city-fallback': {
		title: 'captures the city search on the edit page falling back to Open-Meteo when Photon fails, and both failing',
		areas: ['edit', 'trips'],
	},
	'edit-city-limit': {
		title: 'captures the edit page refusing an eleventh city',
		areas: ['edit', 'trips'],
	},
	'message-too-soon': {
		title: 'captures a message sent inside the 10-second gap',
		areas: ['messages'],
	},
	'register-photo-limit': {
		title: 'captures the uploader refusing a thirteenth photo',
		areas: ['register'],
	},
	'own-trip': {
		title: 'captures your own trip and the edit page at each width',
		areas: ['detail', 'edit', 'trips'],
	},
	'landscape-phones': {
		title: 'captures Travellers, Messages, your trip, the edit page and the Account forms on phones held sideways',
		areas: [
			'travellers',
			'detail',
			'edit',
			'messages',
			'account',
			'header',
			'trips',
		],
	},
	'edit-states': {
		title: 'captures the edit page photo and field states',
		areas: ['edit', 'trips'],
	},
	'edit-discard': {
		title: 'captures the discard changes dialog on Edit your trip, Keep editing and Discard focused',
		areas: ['edit', 'trips'],
	},
	'edit-photo-count': {
		title: 'captures a trip with one photo and with none',
		areas: ['detail', 'edit', 'trips'],
	},
	'edit-reorder': {
		title: 'captures reordering photos on the edit page: the sheet or dialog, moves, Done, and saved and new together',
		areas: ['edit', 'trips'],
	},
	'detail-states': {
		title: 'captures the detail page loading, not found, saved and with a long name',
		areas: ['detail', 'edit', 'trips', 'travellers'],
	},
	'edit-save': {
		title: 'captures saving, a failed save and a real save',
		areas: ['detail', 'edit', 'trips'],
	},
	'delete-profile': {
		title: 'captures deleting your own profile, failed and for real',
		areas: ['travellers', 'edit', 'trips'],
	},
	'delete-account': {
		title: 'captures the delete account dialog, its password errors, failed part-way, deleting, and Travellers once deleted',
		areas: ['account', 'travellers'],
	},
	'city-filter-three': {
		title: 'captures the city filter with three cities',
		areas: ['travellers'],
	},
	'filter-counts': {
		title: 'captures the filter counts with Solo ticked, in the City pill and the sheet, and the sheet mid-swipe and swiped closed',
		areas: ['travellers'],
	},
}

export const E2E_SPECS = {
	'cypress/e2e/app/AppRoutes.cy.js': [
		'authentication',
		'travellers',
		'detail',
	],
	'cypress/e2e/app/EmailVerification.cy.js': [
		'verifyGate',
		'authentication',
		'register',
		'edit',
		'messages',
	],
	'cypress/e2e/app/StalePageReload.cy.js': ['appError', 'privacy'],
	'cypress/e2e/app/StalePersistedStore.cy.js': [
		'authentication',
		'travellers',
	],
	'cypress/e2e/components/Navigation.cy.js': [
		'authentication',
		'messages',
		'travellers',
		'detail',
		'privacy',
	],
	'cypress/e2e/pages/Account.cy.js': ['account', 'header'],
	'cypress/e2e/pages/Authentication.cy.js': ['authentication'],
	'cypress/e2e/pages/EditTrip.cy.js': ['edit', 'detail', 'trips'],
	'cypress/e2e/pages/Messages.cy.js': ['messages'],
	'cypress/e2e/pages/PageNotFound.cy.js': ['notFound'],
	'cypress/e2e/pages/Privacy.cy.js': ['privacy'],
	'cypress/e2e/pages/Register.cy.js': ['register', 'trips'],
	'cypress/e2e/pages/TravellerDetail.cy.js': ['detail', 'trips'],
	'cypress/e2e/pages/Travellers.cy.js': ['travellers', 'trips'],
}

const ALL = 'all'

// Tests, test ids, Vitest helpers and docs change no page; the specs read src/testUtils/cypress/
const isAppFile = (file) =>
	file.startsWith('src/') &&
	!/(\/__tests__\/|\.(test|cy)\.jsx?$|\.md$|^src\/constants\/test\/|^src\/testUtils\/(?!cypress\/))/.test(
		file,
	)

// Inside the tooling folders, but no E2E run or capture loads them: their own tests and the component-test entry
const isUnusedTooling = (file) =>
	/(\/__tests__\/|^cypress\/support\/component(\.js|-index\.html)$)/.test(
		file,
	)

const startsWithAny = (file, prefixes) =>
	prefixes.some((prefix) => file.startsWith(prefix))

// The areas the changed files touch, or 'all' when one could touch every page
const affectedAreas = (files, tooling = [], claims = AREAS) => {
	const areas = new Set()
	for (const file of files) {
		if (startsWithAny(file, tooling) && !isUnusedTooling(file)) return ALL
		if (!isAppFile(file)) continue
		const matched = Object.entries(claims).filter(([, prefixes]) =>
			startsWithAny(file, prefixes),
		)
		if (!matched.length) return ALL
		matched.forEach(([area]) => areas.add(area))
	}
	return areas
}

const touches = (areas, covered) =>
	areas === ALL || covered.some((area) => areas.has(area))

export const affectedCaptures = (files) => {
	const areas = affectedAreas(files, CAPTURE_TOOLING, CAPTURE_AREAS)
	return Object.keys(CAPTURES).filter((id) =>
		touches(areas, CAPTURES[id].areas),
	)
}

// A changed spec runs too, even when no app file changed
export const affectedSpecs = (files) => {
	const areas = affectedAreas(files, E2E_TOOLING)
	return Object.keys(E2E_SPECS).filter(
		(spec) => files.includes(spec) || touches(areas, E2E_SPECS[spec]),
	)
}
