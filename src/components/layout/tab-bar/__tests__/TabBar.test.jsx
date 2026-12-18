import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'

import { TAB_BAR, mockConversationSummary, MOCK_USER } from '@/constants/test'
import { NAVIGATION, PATHS } from '@/constants/ui'

import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'
import messagesReducer from '@/store/slices/messagesSlice'

import TabBar from '@/components/layout/tab-bar/TabBar'

const USER_ID = MOCK_USER.USER_ID
const MY_TRIP_PATH = `${PATHS.TRAVELLERS}/${USER_ID}`

const createStore = ({
	userId = USER_ID,
	awaitingVerification = false,
	isTraveller = true,
	messages = [],
} = {}) => {
	const store = configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
			messages: messagesReducer,
		},
	})
	const initial = store.getState()
	return configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
			messages: messagesReducer,
		},
		preloadedState: {
			authentication: {
				...initial.authentication,
				awaitingVerification,
				userId,
			},
			travellers: { ...initial.travellers, isTraveller },
			messages: { ...initial.messages, conversations: messages },
		},
	})
}

const renderTabBar = ({ path = PATHS.TRAVELLERS, props, ...state } = {}) =>
	render(
		<Provider store={createStore(state)}>
			<MemoryRouter initialEntries={[path]}>
				<TabBar {...props} />
			</MemoryRouter>
		</Provider>,
	)

const getNav = () =>
	screen.getByRole('navigation', { name: NAVIGATION.MAIN_LABEL })

describe('<TabBar />', () => {
	it('renders nothing when the user is not logged in', () => {
		const { container } = renderTabBar({ userId: null })

		expect(container).toBeEmptyDOMElement()
	})

	it('renders nothing while a new account is on Check your inbox', () => {
		const { container } = renderTabBar({ awaitingVerification: true })

		expect(container).toBeEmptyDOMElement()
	})

	it('shows Travellers, Messages and My trip for a traveller', () => {
		renderTabBar()

		const links = within(getNav()).getAllByRole('link')
		expect(links.map((link) => link.textContent)).toEqual([
			NAVIGATION.TRAVELLERS,
			NAVIGATION.MESSAGES,
			NAVIGATION.MY_TRIP,
		])
		expect(screen.getByTestId(TAB_BAR.TRAVELLERS)).toHaveAttribute(
			'href',
			PATHS.TRAVELLERS,
		)
		expect(screen.getByTestId(TAB_BAR.MESSAGES)).toHaveAttribute(
			'href',
			PATHS.MESSAGES,
		)
		expect(screen.getByTestId(TAB_BAR.MY_TRIP)).toHaveAttribute(
			'href',
			MY_TRIP_PATH,
		)
		expect(screen.queryByTestId(TAB_BAR.REGISTER)).not.toBeInTheDocument()
	})

	it('shows Travellers and Register for a user who is not a traveller', () => {
		renderTabBar({ isTraveller: false })

		const links = within(getNav()).getAllByRole('link')
		expect(links.map((link) => link.textContent)).toEqual([
			NAVIGATION.TRAVELLERS,
			NAVIGATION.REGISTER,
		])
		expect(screen.getByTestId(TAB_BAR.REGISTER)).toHaveAttribute(
			'href',
			PATHS.REGISTER,
		)
		expect(screen.queryByTestId(TAB_BAR.MESSAGES)).not.toBeInTheDocument()
		expect(screen.queryByTestId(TAB_BAR.MY_TRIP)).not.toBeInTheDocument()
	})

	it('lets the isTraveller prop override the store', () => {
		renderTabBar({ isTraveller: false, props: { isTraveller: true } })

		expect(screen.getByTestId(TAB_BAR.MY_TRIP)).toBeInTheDocument()
		expect(screen.queryByTestId(TAB_BAR.REGISTER)).not.toBeInTheDocument()
	})

	it('marks only the current item', () => {
		renderTabBar({ path: PATHS.MESSAGES })

		const current = within(getNav())
			.getAllByRole('link')
			.filter((link) => link.getAttribute('aria-current') === 'page')
		expect(current).toEqual([screen.getByTestId(TAB_BAR.MESSAGES)])
	})

	it('shows the unread count and names it in the Messages link', () => {
		renderTabBar({
			messages: [
				mockConversationSummary('m1', true),
				mockConversationSummary('m2', true),
				mockConversationSummary('m3', false),
			],
		})

		expect(screen.getByTestId(TAB_BAR.UNREAD)).toHaveTextContent('2')
		expect(
			screen.getByRole('link', {
				name: 'Messages, 2 unread conversations',
			}),
		).toBe(screen.getByTestId(TAB_BAR.MESSAGES))
	})

	it('shows no count and a plain name when nothing is unread', () => {
		renderTabBar({ messages: [mockConversationSummary('m1', false)] })

		expect(screen.queryByTestId(TAB_BAR.UNREAD)).not.toBeInTheDocument()
		expect(screen.getByRole('link', { name: NAVIGATION.MESSAGES })).toBe(
			screen.getByTestId(TAB_BAR.MESSAGES),
		)
	})

	describe('scroll to the top', () => {
		afterEach(() => vi.restoreAllMocks())

		it('scrolls to the top when the current tab is tapped', () => {
			const scrollTo = vi
				.spyOn(window, 'scrollTo')
				.mockImplementation(() => {})
			renderTabBar()

			fireEvent.click(
				within(getNav()).getByRole('link', {
					name: NAVIGATION.TRAVELLERS,
				}),
			)

			expect(scrollTo).toHaveBeenCalledWith(
				expect.objectContaining({ top: 0 }),
			)
		})

		it('does not scroll from the tab for another page', () => {
			const scrollTo = vi
				.spyOn(window, 'scrollTo')
				.mockImplementation(() => {})
			renderTabBar()

			fireEvent.click(
				within(getNav()).getByRole('link', {
					name: NAVIGATION.MY_TRIP,
				}),
			)

			expect(scrollTo).not.toHaveBeenCalled()
		})
	})
})
