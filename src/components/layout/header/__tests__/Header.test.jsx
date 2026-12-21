import { act, render, screen } from '@testing-library/react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'

import { MOCK_USER } from '@/constants/test'
import { AUTH_FORM_CONFIG } from '@/constants/auth'
import { GLOBAL, NAVIGATION, PATHS } from '@/constants/ui'

import Header from '@/components/layout/header/Header'

vi.mock('@/components/layout/main-nav/MainNav', () => ({
	default: ({ isLoggedIn }) =>
		isLoggedIn ? (
			<nav aria-label={NAVIGATION.MAIN_LABEL}>places</nav>
		) : null,
}))

const createMockStore = (
	userId,
	awaitingVerification = false,
	sessionChecked = true,
) => {
	return configureTestStore({
		reducer: {
			authentication: (
				state = { userId, awaitingVerification, sessionChecked },
			) => state,
		},
	})
}

const renderWithProviders = (userId, awaitingVerification, sessionChecked) => {
	const store = createMockStore(userId, awaitingVerification, sessionChecked)
	return render(
		<Provider store={store}>
			<BrowserRouter>
				<Header />
			</BrowserRouter>
		</Provider>,
	)
}

describe('<Header />', () => {
	afterEach(() => {
		vi.resetModules()
	})
	describe('Behaviour tests', () => {
		// Travellers is public, so the brand leads there signed in or not
		it('routes to Travellers when signed out', async () => {
			const falsyValues = [null, undefined, '']

			for (const falsyValue of falsyValues) {
				const { unmount } = renderWithProviders(falsyValue)
				// Signed out, the lazy MainNav renders nothing to find, so flush its chunk
				await act(async () => {})
				const link = screen.getByRole('link', {
					name: GLOBAL.HOME_LINK_LABEL,
				})
				expect(link).toHaveAttribute('href', PATHS.TRAVELLERS)
				unmount()
			}
		})

		it('offers Log in to a logged-out visitor', () => {
			renderWithProviders(null)

			expect(
				screen.getByRole('link', {
					name: AUTH_FORM_CONFIG.LOGIN_TITLE,
				}),
			).toHaveAttribute('href', PATHS.AUTHENTICATION)
		})

		it('offers Sign up beside Log in, opening the sign-up form', () => {
			renderWithProviders(null)

			expect(
				screen.getByRole('link', { name: AUTH_FORM_CONFIG.SIGN_UP }),
			).toHaveAttribute('href', `${PATHS.AUTHENTICATION}?mode=signup`)
		})

		it.each([PATHS.AUTHENTICATION, PATHS.AUTH_ACTION])(
			'hides Log in and Sign up on %s, which offers its own way in',
			(path) => {
				window.history.pushState({}, '', path)
				renderWithProviders(null)

				expect(
					screen.queryByRole('link', {
						name: AUTH_FORM_CONFIG.LOGIN_TITLE,
					}),
				).not.toBeInTheDocument()
				expect(
					screen.queryByRole('link', {
						name: AUTH_FORM_CONFIG.SIGN_UP,
					}),
				).not.toBeInTheDocument()
				window.history.pushState({}, '', '/')
			},
		)

		it('offers no Log in or Sign up while a saved session is being restored', () => {
			renderWithProviders(null, false, false)

			expect(
				screen.queryByRole('link', {
					name: AUTH_FORM_CONFIG.LOGIN_TITLE,
				}),
			).not.toBeInTheDocument()
			expect(
				screen.queryByRole('link', { name: AUTH_FORM_CONFIG.SIGN_UP }),
			).not.toBeInTheDocument()
		})

		it('hides Log in and Sign up once signed in', () => {
			renderWithProviders(MOCK_USER.USER_ID)

			expect(
				screen.queryByRole('link', {
					name: AUTH_FORM_CONFIG.LOGIN_TITLE,
				}),
			).not.toBeInTheDocument()
			expect(
				screen.queryByRole('link', { name: AUTH_FORM_CONFIG.SIGN_UP }),
			).not.toBeInTheDocument()
		})

		it('routes to Travellers when signed in', () => {
			const truthyValues = [MOCK_USER.USER_ID, 'any-string']

			truthyValues.forEach((truthyValue) => {
				const { unmount } = renderWithProviders(truthyValue)
				const link = screen.getByRole('link', {
					name: GLOBAL.HOME_LINK_LABEL,
				})
				expect(link).toHaveAttribute('href', PATHS.TRAVELLERS)
				unmount()
			})
		})
	})

	it('shows no places while a new account is on Check your inbox', async () => {
		window.history.pushState({}, '', PATHS.AUTHENTICATION)
		renderWithProviders(MOCK_USER.USER_ID, true)

		await screen.findByRole('link', { name: GLOBAL.HOME_LINK_LABEL })
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(
			screen.queryByRole('navigation', { name: NAVIGATION.MAIN_LABEL }),
		).not.toBeInTheDocument()
		expect(
			screen.queryByRole('link', { name: AUTH_FORM_CONFIG.LOGIN_TITLE }),
		).not.toBeInTheDocument()
		window.history.pushState({}, '', '/')
	})
})
