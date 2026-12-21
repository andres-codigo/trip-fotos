export const TEST_IDS = {
	MAIN_CONTAINER: 'main-container',
	SPINNER: {
		CONTAINER: 'base-spinner',
		ICON: 'base-spinner-icon',
		LABEL: 'base-spinner-label',
	},
	BASE_CARD: 'base-card',
	SKIP_LINK: 'skip-link',
	HEADER: {
		SITE_HEADER_TITLE_LINK: 'site-header-title-link',
		LOG_IN: 'site-header-log-in',
		SIGN_UP: 'site-header-sign-up',
	},
	FOOTER: {
		SITE_FOOTER: 'site-footer',
		PRIVACY_LINK: 'footer-privacy-link',
	},
	TOP_NAVIGATION: {
		NAV_MENU_CONTAINER: 'nav-menu-container',
		NAV_MENU_ITEMS_CONTAINER: 'nav-menu-items-container',
		// One per primary nav item, by its key: travellers, messages, my-trip or register
		NAV_MENU_ITEM: (key) => `nav-menu-item-${key}`,
		TOTAL_MESSAGES: 'total-messages',
	},
	PULL_TO_REFRESH_INDICATOR: {
		ROOT: 'pull-to-refresh-indicator',
	},
	USER_AUTH_FORM: {
		FORM: 'user-authentication-form',
		FORM_TITLE: 'user-authentication-form-title',
		EMAIL_INPUT: 'email-input',
		PASSWORD_INPUT: 'password-input',
		LOGIN_SUBMIT_BUTTON: 'login-submit-button',
		PASSWORD_ERROR_MESSAGE: 'password-error-message',
		FORGOT_PASSWORD_LINK: 'forgot-password-link',
		LOGIN_SIGNUP_TOGGLE: 'login-signup-toggle',
		LOGIN_SIGNUP_TOGGLE_LINK: 'login-signup-toggle-link',
		NOTICE: 'user-authentication-form-notice',
	},
	AUTHENTICATION: {
		CONTAINER: 'authentication-main-container',
		ERROR_DIALOG: 'authentication-error-dialog',
	},
	REGISTER: {
		CONTAINER: 'register-main-container',
		FORM: 'traveller-registration-form',
		ERROR_DIALOG: 'invalid-traveller-registration-dialog',
		REGISTERING_DIALOG: 'registering-dialog',
	},
	TRAVELLERS: {
		CONTAINER: 'travellers-main-container',
	},
	TRAVELLERS_LIST: {
		CONTROLS: 'controls',
		NO_MATCHES: 'no-matching-travellers',
		NO_PUBLIC_TRIPS: 'no-public-trips',
		SHOW_ALL: 'travellers-show-all',
		LIST: 'travellers-list',
		ITEM: 'traveller-item',
		REFRESH_BUTTON: 'refresh-button',
		REGISTER_LINK: 'register-link',
		LOADING: 'travellers-loading',
		SHOW_MORE: 'show-more-travellers',
		PAGE_STATUS: 'travellers-page-status',
		LOAD_ERROR: 'travellers-load-error',
		TRY_AGAIN: 'travellers-try-again',
		PULL_AREA: 'travellers-pull-area',
		REFRESH_STATUS: 'travellers-refresh-status',
	},
	MESSAGES: {
		CONTAINER: 'messages-main-container',
	},
	ACCOUNT: {
		CONTAINER: 'account-main-container',
	},
	PAGE_NOT_FOUND: {
		CONTAINER: 'page-not-found-main-container',
		ACTION: 'page-not-found-action',
	},
	PRIVACY: {
		CONTAINER: 'privacy-main-container',
	},
}
