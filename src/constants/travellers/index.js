import { REQUEST_STATUS } from '../api/status.js'

// Legacy fixed cities: older records store these ids instead of { id, city, region, country }
export const TRAVELLER_REGISTRATION_CITIES = [
	{ id: 'tokyo', label: 'Tokyo, Japan' },
	{ id: 'prague', label: 'Prague, Czechia' },
	{ id: 'sydney', label: 'Sydney, Australia' },
	{ id: 'canberra', label: 'Canberra, Australia' },
]

export const TRAVELLER_AREAS = TRAVELLER_REGISTRATION_CITIES.map(({ id }) => id)

export const TRAVELLER_REGISTRATION_FIELDS = Object.freeze({
	FIRST_NAME: 'firstName',
	LAST_NAME: 'lastName',
	TITLE: 'title',
	TRIP_DESCRIPTION: 'tripDescription',
	TRIP_START: 'tripStart',
	TRIP_END: 'tripEnd',
	CITIES: 'cities',
	FILES: 'files',
})

// MAX_DAYS must match the tripEnd limit in firebase/database.rules.json
export const TRIP_DATES_CONFIG = Object.freeze({
	LEGEND: 'Trip dates',
	START_LABEL: 'From',
	END_LABEL: 'To',
	HINT: 'The day you arrived and the day you left. A day trip uses the same date twice.',
	MAX_DAYS: 366,
})

export const TRAVELLER_REGISTRATION_TEXT = Object.freeze({
	FORM_TITLE: 'Register as a traveller',
	SUBMIT_LABEL: 'Register',
	TRIP_DETAILS_HEADING: 'Trip details',
	FIRST_NAME_LABEL: 'First name',
	LAST_NAME_LABEL: 'Last name',
	TITLE_LABEL: 'Trip title',
	TITLE_HELP: 'Shown on your trip’s card.',
	TRIP_DESCRIPTION_LABEL: 'About your trip',
})

// Element ids the form's labels, hints and errors point at
export const TRAVELLER_REGISTRATION_IDS = Object.freeze({
	TITLE: 'traveller-registration-title',
	TRIP_DATES_HINT: 'trip-dates-hint',
	PHOTOS_HELP: 'photos-help',
	PHOTOS_ERROR: 'photos-error',
	REGISTER_BUTTON: 'register-button',
	FIRST_NAME_ERROR: 'first-name-error',
	LAST_NAME_ERROR: 'last-name-error',
	TITLE_ERROR: 'title-error',
	TRIP_DESCRIPTION_ERROR: 'trip-description-error',
	TRIP_START_ERROR: 'trip-start-error-hidden',
	TRIP_END_ERROR: 'trip-end-error-hidden',
	CITIES_ERROR: 'cities-error-hidden',
})

export const TRIP_TAG_FIELDS = Object.freeze({
	WHO_WITH: 'whoWith',
	TRIP_KINDS: 'tripKinds',
	BUDGET: 'budget',
})

// Every tag the app offers; the ids must match the fixed keys in firebase/database.rules.json (a test checks)
export const TRIP_TAGS = Object.freeze({
	SOLO: { id: 'solo', label: 'Solo' },
	COUPLE: { id: 'couple', label: 'Couple' },
	FAMILY: { id: 'family', label: 'Family' },
	GROUP: { id: 'group', label: 'Group' },
	BACKPACKING: { id: 'backpacking', label: 'Backpacking' },
	ROAD_TRIP: { id: 'road-trip', label: 'Road trip' },
	HIKING: { id: 'hiking', label: 'Hiking' },
	CULTURE: { id: 'culture', label: 'Culture' },
	NATURE: { id: 'nature', label: 'Nature' },
	SHOESTRING: { id: 'shoestring', label: 'Shoestring' },
	MID_RANGE: { id: 'mid-range', label: 'Mid-range' },
	COMFORT: { id: 'comfort', label: 'Comfort' },
})

export const TRIP_TAG_OPTIONS = Object.freeze({
	[TRIP_TAG_FIELDS.WHO_WITH]: [
		TRIP_TAGS.SOLO,
		TRIP_TAGS.COUPLE,
		TRIP_TAGS.FAMILY,
		TRIP_TAGS.GROUP,
	],
	[TRIP_TAG_FIELDS.TRIP_KINDS]: [
		TRIP_TAGS.BACKPACKING,
		TRIP_TAGS.ROAD_TRIP,
		TRIP_TAGS.HIKING,
		TRIP_TAGS.CULTURE,
		TRIP_TAGS.NATURE,
	],
	[TRIP_TAG_FIELDS.BUDGET]: [
		TRIP_TAGS.SHOESTRING,
		TRIP_TAGS.MID_RANGE,
		TRIP_TAGS.COMFORT,
	],
})

export const TRIP_TAGS_CONFIG = Object.freeze({
	GROUP_LEGEND: 'More about you and your trip',
	GROUP_HELP: 'Help fellow travellers find trips like yours.',
	MORE_DETAILS: 'More details',
	FEWER_DETAILS: 'Fewer details',
	LEGENDS: Object.freeze({
		[TRIP_TAG_FIELDS.WHO_WITH]: 'Who with',
		[TRIP_TAG_FIELDS.TRIP_KINDS]: 'Trip kind',
		[TRIP_TAG_FIELDS.BUDGET]: 'Budget',
	}),
	PICK_ONE: 'Pick one.',
	PICK_ANY: 'Pick any.',
	TAGS_LABEL: 'Trip tags',
	// Who with and the first Trip kind; Budget never shows on a card
	CARD_MAX_TAGS: 2,
})

export const TRAVELLER_PROFILE_FIELDS = Object.freeze({
	HOME_COUNTRY: 'homeCountry',
	LANGUAGES: 'languages',
})

// ISO 3166-1 alpha-2 codes of every inhabited country and territory, plus Kosovo; names come from Intl.DisplayNames. Must match the homeCountry rule in firebase/database.rules.json (a test checks)
export const HOME_COUNTRY_CODES = Object.freeze(
	'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(
		' ',
	),
)

// ISO 639 codes of the languages a traveller can pick; names come from Intl.DisplayNames. Must match the languages rule in firebase/database.rules.json (a test checks)
export const LANGUAGE_CODES = Object.freeze([
	'ar',
	'bn',
	'cs',
	'da',
	'de',
	'el',
	'en',
	'es',
	'fi',
	'fil',
	'fr',
	'he',
	'hi',
	'hu',
	'id',
	'it',
	'ja',
	'ko',
	'ms',
	'nl',
	'no',
	'pl',
	'pt',
	'ru',
	'sv',
	'th',
	'tr',
	'uk',
	'vi',
	'zh',
])

export const TRAVELLER_PROFILE_CONFIG = Object.freeze({
	HOME_COUNTRY_LABEL: 'Home country',
	HOME_COUNTRY_PLACEHOLDER: 'Search countries',
	LANGUAGES_LABEL: 'Languages you speak',
	LANGUAGES_PLACEHOLDER: 'Search languages',
	SELECTED_LANGUAGES_LABEL: 'Selected languages',
	NO_COUNTRIES: 'No matching countries.',
	NO_LANGUAGES: 'No matching languages.',
	COUNTRIES_FOUND: (count) =>
		`${count} ${count === 1 ? 'country' : 'countries'} found. Use the up and down arrow keys to choose one.`,
	LANGUAGES_FOUND: (count) =>
		`${count} ${count === 1 ? 'language' : 'languages'} found. Use the up and down arrow keys to choose one.`,
	REMOVE_LABEL: (name) => `Remove ${name}`,
	FROM: (country) => `From ${country}`,
	SPEAKS: (languages) => `Speaks ${languages.join(', ')}`,
	SEPARATOR: ' · ',
})

export const TRAVELLER_REGISTRATION_SUCCESS_MESSAGE =
	'You have been successfully registered as a traveller!'

export const TRAVELLER_ITEM_CONFIG = Object.freeze({
	TRIP_DESCRIPTION_MAX_LENGTH: 250,
	MAX_IMAGES: 5,
	// The sixth tile is a photo under a scrim when there are more than six, so a trip of six shows them all
	SEE_ALL_LABEL: (total) => `See all ${total} photos`,
	SEE_ALL_COUNT: (hidden) => `+${hidden}`,
	SEE_ALL_SHORT: (total) => `See all ${total}`,
	EDIT_PATH_SEGMENT: '/edit',
	EDIT_LABEL: 'Edit trip',
	VIEW_LABEL: 'View trip',
	MESSAGE_LABEL: (firstName) => `Message ${firstName}`,
	PHOTOS_ANCHOR: 'photos',
	YOU_LABEL: 'You',
})

export const TRAVELLERS_LIST_CONFIG = Object.freeze({
	TITLE: 'Travellers',
	PAGE_SIZE: 12,
	LOADING_LABEL: 'Loading travellers…',
	SHOW_MORE: (count) => `Show ${count} more`,
	PAGE_STATUS: (shown, total, isFiltered) =>
		`Showing ${shown} of ${total} ${isFiltered ? 'matching ' : ''}travellers`,
	ALL_SHOWN: (total, isFiltered) =>
		`All ${total} ${isFiltered ? 'matching ' : ''}travellers shown`,
	LOAD_ERROR_TITLE: 'Travellers could not be loaded.',
	TRY_AGAIN: 'Try again',
	REFRESH_LABEL: 'Refresh travellers',
	REFRESHING_MESSAGE: 'Refreshing travellers',
	REFRESHED_MESSAGE: 'Travellers refreshed',
	NO_PUBLIC_TRIPS_TITLE: 'No trips to show yet.',
	NO_PUBLIC_TRIPS_TEXT: 'Sign up and add the first one.',
	NO_TRAVELLERS: 'No travellers listed.',
	REGISTER: 'Register',
})

export const TRAVELLERS_WELCOME_CONFIG = Object.freeze({
	TEXT: 'Browse trips by city. Sign up to see every photo and message a traveller.',
})

const countOf = (count, one, many) => `${count} ${count === 1 ? one : many}`

export const TRAVELLER_FILTER_CONFIG = Object.freeze({
	LEGEND: 'Filter trips',
	CITY_LABEL: 'City',
	TAG_HINT: 'Pick any. Trips with any of these show.',
	SEARCH_LABEL: 'Search cities',
	SEARCH_THRESHOLD: 4,
	NO_MATCH: (query) => `No cities match “${query}”`,
	SHOW_ALL: 'Show all trips',
	LIST_LABEL: 'Cities',
	SHEET_TITLE: 'Filter',
	CITIES_HEADING: 'Cities',
	TAGS_HEADING: 'Trip tags',
	TRIGGER_LABEL: 'Filter',
	CLOSE_LABEL: 'Close filter',
	SUMMARY: (cities, tags) =>
		[
			cities && countOf(cities, 'city', 'cities'),
			tags && countOf(tags, 'tag', 'tags'),
		]
			.filter(Boolean)
			.join(' · ') || 'All trips',
	STATUS: (cities, tags) => {
		const parts = [
			cities && countOf(cities, 'city', 'cities'),
			tags && countOf(tags, 'tag', 'tags'),
		].filter(Boolean)
		return parts.length ? `${parts.join(' and ')} selected` : 'All trips'
	},
	COUNT_LABEL: (count) => countOf(count, 'traveller', 'travellers'),
	SHOW_MATCHES: (count) =>
		`Show ${count} ${count === 1 ? 'traveller' : 'travellers'}`,
	NO_RESULTS_TITLE: 'No travellers to show',
	NO_RESULTS_TEXT:
		'None of the travellers left in the list match this filter.',
})

export const TRAVELLER_DETAIL_CONFIG = Object.freeze({
	FALLBACK_TITLE: 'Traveller',
	NOT_FOUND_MESSAGE: 'Traveller not found.',
	BACK_LABEL: 'Back to travellers',
	PHOTO_PARAM: 'photo',
	PHOTOS_HEADING: 'Photos',
	PHOTO_COUNT: (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`,
	ADD_PHOTOS_LABEL: 'Add photos',
	NO_PHOTOS_MESSAGE:
		'Add at least one photo so other travellers can see your trip.',
})

const photosPhrase = (photoCount) => {
	if (!photoCount) return ''
	return photoCount === 1 ? ', your photo' : `, all ${photoCount} photos`
}

export const EDIT_TRIP_CONFIG = Object.freeze({
	TITLE: 'Edit your trip',
	BACK_LABEL: 'Back to your trip',
	SAVE_LABEL: 'Save changes',
	CANCEL_LABEL: 'Cancel',
	SAVING_TITLE: 'Saving',
	SAVED_MESSAGE: 'Your trip has been saved.',
	DELETE_HEADING: 'Delete my trip',
	DELETE_LABEL: 'Delete my trip',
	DELETE_SUMMARY: (photoCount) =>
		`Removes your trip${photosPhrase(photoCount)} and your inbox for good. Messages you sent stay with the travellers you sent them to. Your account stays, so you can register a new trip later.`,
	DELETE_DIALOG_TITLE: 'Delete your trip?',
	DELETE_DIALOG_MESSAGE: (photoCount) =>
		`This permanently removes your trip${photosPhrase(photoCount)} and your inbox. Messages you sent stay with the travellers you sent them to. Your account stays, so you can log in and register a new trip. To delete your account too, use Account settings.`,
	DELETING_MESSAGE: 'Deleting your trip…',
	DELETED_MESSAGE: 'Your trip has been deleted.',
})

// Asked on Register and Edit your trip before an in-app route leaves unsaved changes behind
export const DISCARD_CHANGES_CONFIG = Object.freeze({
	TITLE: 'Discard changes?',
	REGISTER_MESSAGE:
		"Your trip isn't registered yet. If you leave now, what you've entered and the photos you've added will be lost.",
	EDIT_MESSAGE:
		"Your changes to this trip aren't saved. If you leave now, they'll be lost.",
	KEEP_LABEL: 'Keep editing',
	DISCARD_LABEL: 'Discard',
})

export const TRIP_PHOTOS_CONFIG = Object.freeze({
	LEGEND: 'Photos',
	// A trip with one city shows no city select, so its hint does not mention one
	HELP: 'JPEG, PNG, WebP or GIF, up to 5 MB each. Description is optional.',
	HELP_WITH_CITY:
		'JPEG, PNG, WebP or GIF, up to 5 MB each. Description and city are optional.',
	LIST_LABEL: 'Photos on this trip',
	COUNT: (count) => `${count} ${count === 1 ? 'photo' : 'photos'}`,
	COUNT_AFTER_SAVE: (total, removing, adding) =>
		[
			`${total} ${total === 1 ? 'photo' : 'photos'} after saving`,
			removing && `${removing} to remove`,
			adding && `${adding} to add`,
		]
			.filter(Boolean)
			.join(' · '),
	REMOVE_LABEL: (position, total) => `Remove photo ${position} of ${total}`,
	UNDO_LABEL: (position, total) =>
		`Undo removing photo ${position} of ${total}`,
	REMOVED_LABEL: 'Will be removed',
	UNDO: 'Undo',
	LAST_PHOTO_HINT:
		'A trip needs at least one photo. Add another before removing this one.',
	EMPTY_HINT: 'No photos on this trip yet. Add some below.',
	REORDER: 'Reorder',
	REORDER_TITLE: 'Reorder photos',
	REORDER_INTRO:
		'The first photo is the cover. Cards show the first five to logged-in travellers and the first three to visitors.',
	REORDER_CLOSE: 'Close',
	REORDER_CANCEL: 'Cancel',
	REORDER_DONE: 'Done',
	REORDER_GRIP: (name) => `Reorder ${name}`,
	MAKE_COVER: 'Make cover',
	MOVE_EARLIER: 'Move earlier',
	MOVE_LATER: 'Move later',
	MOVE_TO_END: 'Move to end',
	COVER: 'Cover',
	NEW_PHOTO: 'New · uploads on Save',
	REORDER_POSITION: (name, position, total) =>
		`${name}, photo ${position} of ${total}${position === 1 ? ', cover' : ''}`,
	ORDER_CHANGED: 'Order changed. It saves when you save the trip.',
	UNNAMED_PHOTO: (position) => `Photo ${position}`,
})

// Where a message's sender name comes from: a traveller card, a removed card, a failed lookup, or an older message that stored only an email
export const SENDER_STATUS = Object.freeze({
	TRAVELLER: 'traveller',
	FORMER: 'former',
	UNKNOWN: 'unknown',
	LEGACY: 'legacy',
})

const unreadLabel = (unread) =>
	`${unread} unread conversation${unread === 1 ? '' : 's'}`

export const MESSAGES_CONFIG = Object.freeze({
	TITLE: 'Messages',
	FORMER_TRAVELLER: 'A former traveller',
	UNKNOWN_TRAVELLER: 'A traveller',
	YOU: 'You',
	YOU_PREFIX: 'You: ',
	NEW_DIVIDER: 'New',
	NEW_ROW_HIDDEN: ', new',
	TRAVELLER_SUBTITLE: (place) =>
		place ? `Traveller · ${place}` : 'Traveller',
	FORMER_SUBTITLE: 'Left Trip Fotos',
	LEGACY_SUBTITLE: 'Before travellers-only messages',
	BACK_LABEL: 'Back to messages',
	OPTIONS_LABEL: 'Conversation options',
	VIEW_CARD: 'View traveller card',
	DELETE_CONVERSATION: 'Delete conversation',
	REPLY_LABEL: (name) => `Message ${name}`,
	REPLY_PLACEHOLDER: 'Message',
	SEND: 'Send',
	SENDING: 'Sending…',
	NOT_SENT: 'Not sent.',
	TRY_AGAIN: 'Try again',
	// A name ending in an initial ("Amara O.") already ends the sentence
	SAY_HELLO: (name) =>
		`This is the start of your conversation with ${name.endsWith('.') ? name : `${name}.`} Say hello.`,
	SAY_HELLO_PREVIEW: 'Say hello',
	FORMER_NOTE_TITLE: 'This traveller has left Trip Fotos.',
	FORMER_NOTE: 'You can read this conversation but not reply.',
	LEGACY_NOTE:
		'This message was sent by email address, before messages were for travellers only.',
	REPLY_BY_EMAIL: 'Reply by email',
	REPLY_EMAIL_SUBJECT: 'Re: your message on Trip Fotos',
	THREAD_LOAD_ERROR:
		'This conversation could not be loaded. Check your connection and try again.',
	THREAD_LABEL: (name) => `Conversation with ${name}`,
	DELETED: 'Conversation deleted.',
	UNDO: 'Undo',
	UNDO_DURATION_MS: 8000,
	// Mirrors the message length limit in firebase/database.rules.json
	MAX_LENGTH: 1000,
	// Mirrors the messageSentAt gap in firebase/database.rules.json
	SEND_GAP_MS: 10000,
	NOT_SENT_TOO_SOON: 'Not sent: you can send one message every 10 seconds.',
	REPLY_MAX_LINES: 5,
	SUMMARY: (unread, total) =>
		`${unread > 0 ? `${unread} unread · ` : ''}${total} conversation${total === 1 ? '' : 's'}`,
	EMPTY_TITLE: 'No messages yet',
	EMPTY_TEXT:
		'Message a traveller from their card and your conversation appears here.',
	BROWSE_TRAVELLERS: 'Browse travellers',
	LIST_SKELETON_COUNT: 4,
	DESKTOP_LIST_SKELETON_COUNT: 5,
	// Email-only messages from before travellers-only messages have no conversation id, so their route carries this prefix
	LEGACY_ID_PREFIX: 'email-',
	UNREAD_LABEL: unreadLabel,
	NAV_LABEL: (unread) =>
		unread > 0 ? `Messages, ${unreadLabel(unread)}` : 'Messages',
})

export const CITY_SEARCH_STATUS = Object.freeze({
	IDLE: REQUEST_STATUS.IDLE,
	LOADING: REQUEST_STATUS.LOADING,
	SUCCESS: 'success',
	ERROR: 'error',
})
