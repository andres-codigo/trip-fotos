import { mockConversationSummary, MOCK_PEOPLE } from '@/constants/test'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'

import { NAVIGATION, PATHS } from '@/constants/ui'

import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'
import messagesReducer from '@/store/slices/messagesSlice'

import MainNav from '@/components/layout/main-nav/MainNav'

const USER_ID = 'ada-uid'

const createStore = ({
	travellerName = MOCK_PEOPLE.ADA.FULL_NAME,
	messages = [],
} = {}) =>
	configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
			messages: messagesReducer,
		},
		preloadedState: {
			authentication: {
				...authenticationReducer(undefined, { type: '@@init' }),
				token: 'token',
				userId: USER_ID,
			},
			travellers: {
				...travellersReducer(undefined, { type: '@@init' }),
				travellerName,
			},
			messages: {
				...messagesReducer(undefined, { type: '@@init' }),
				conversations: messages,
			},
		},
	})

// isTraveller is passed so the nav never fetches messages; the store's messages feed the count
const renderNav = ({
	isLoggedIn = true,
	isTraveller = true,
	path = PATHS.TRAVELLERS,
	store = createStore(),
	useLogout,
} = {}) => {
	render(
		<Provider store={store}>
			<MemoryRouter initialEntries={[path]}>
				<MainNav
					isLoggedIn={isLoggedIn}
					isTraveller={isTraveller}
					{...(useLogout && { useLogout })}
				/>
				<Routes>
					<Route
						path="*"
						element={null}
					/>
				</Routes>
			</MemoryRouter>
		</Provider>,
	)
	return store
}

const mainNav = () =>
	screen.getByRole('navigation', { name: NAVIGATION.MAIN_LABEL })

describe('<MainNav />', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	describe('Rendering tests', () => {
		it('renders nothing when logged out', () => {
			renderNav({ isLoggedIn: false })

			expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
			expect(
				screen.queryByRole('button', {
					name: new RegExp(`^${NAVIGATION.ACCOUNT_FALLBACK}`),
				}),
			).not.toBeInTheDocument()
		})

		it('lists Travellers, Messages and My trip for a traveller, and no Logout', () => {
			renderNav()

			const links = within(mainNav()).getAllByRole('link')
			expect(links.map((link) => link.textContent)).toEqual([
				NAVIGATION.TRAVELLERS,
				NAVIGATION.MESSAGES,
				NAVIGATION.MY_TRIP,
			])
			expect(links[2]).toHaveAttribute(
				'href',
				`${PATHS.TRAVELLERS}/${USER_ID}`,
			)
			expect(
				within(mainNav()).queryByText(/log ?out/i),
			).not.toBeInTheDocument()
		})

		it('lists Travellers and Register for a user who is not a traveller', () => {
			renderNav({ isTraveller: false })

			const links = within(mainNav()).getAllByRole('link')
			expect(links.map((link) => link.textContent)).toEqual([
				NAVIGATION.TRAVELLERS,
				NAVIGATION.REGISTER,
			])
			expect(links[1]).toHaveAttribute('href', PATHS.REGISTER)
		})

		it('marks only the current page', () => {
			renderNav({ path: PATHS.MESSAGES })

			const marked = within(mainNav())
				.getAllByRole('link')
				.filter((link) => link.getAttribute('aria-current') === 'page')
			expect(marked).toHaveLength(1)
			expect(marked[0]).toHaveTextContent(NAVIGATION.MESSAGES)
		})

		it("marks nothing on someone else's trip", () => {
			renderNav({ path: `${PATHS.TRAVELLERS}/someone-else` })

			expect(
				within(mainNav())
					.getAllByRole('link')
					.some((link) => link.hasAttribute('aria-current')),
			).toBe(false)
		})

		it('shows the unread count on Messages', () => {
			renderNav({
				store: createStore({
					messages: [
						mockConversationSummary('m1', true),
						mockConversationSummary('m2', false),
					],
				}),
			})

			expect(
				within(mainNav()).getByRole('link', {
					name: 'Messages, 1 unread conversation',
				}),
			).toBeInTheDocument()
		})

		it('names the account button after the signed-in traveller', () => {
			renderNav()

			expect(
				screen.getByRole('button', {
					name: NAVIGATION.ACCOUNT_LABEL(MOCK_PEOPLE.ADA.FULL_NAME),
				}),
			).toHaveAttribute('aria-expanded', 'false')
		})
	})

	describe('Behaviour tests', () => {
		it('logs out from the account menu', () => {
			const handleLogOut = vi.fn()
			renderNav({ useLogout: () => handleLogOut })

			fireEvent.click(
				screen.getByRole('button', {
					name: NAVIGATION.ACCOUNT_LABEL(MOCK_PEOPLE.ADA.FULL_NAME),
				}),
			)
			fireEvent.click(
				screen.getByRole('button', { name: NAVIGATION.LOG_OUT }),
			)

			expect(handleLogOut).toHaveBeenCalledOnce()
		})
	})
})
