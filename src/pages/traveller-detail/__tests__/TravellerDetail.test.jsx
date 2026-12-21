import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react'
import { API_ERROR_MESSAGE } from '@/constants/api'
import { COLUMNS_MEDIA_QUERY, GLOBAL, NAVIGATION, PATHS } from '@/constants/ui'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import {
	EDIT_TRIP_CONFIG,
	TRAVELLER_DETAIL_CONFIG,
	TRAVELLER_ITEM_CONFIG,
	TRIP_TAGS,
	TRIP_TAGS_CONFIG,
} from '@/constants/travellers'
import {
	BADGE,
	COMMON_SELECTORS,
	IMAGE,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRIP_TAGS,
	TRAVELLER_DETAIL,
	MOCK_CITIES,
	MOCK_CITY_LABELS,
	MOCK_LEGACY_CITIES,
	MOCK_NEW_YEAR_TRIP_DATES,
	MOCK_PEOPLE,
	MOCK_TRIP_TEXT,
} from '@/constants/test'

import TravellerDetail from '@/pages/traveller-detail/TravellerDetail'
import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'

const traveller = {
	firstName: MOCK_PEOPLE.ADA.FIRST_NAME,
	lastInitial: 'L',
	title: MOCK_TRIP_TEXT.TITLE,
	tripDescription: 'a'.repeat(300),
	tripStart: MOCK_NEW_YEAR_TRIP_DATES.START,
	tripEnd: MOCK_NEW_YEAR_TRIP_DATES.END,
	registered: '2025-01-10T09:00:00.000Z',
	cities: [MOCK_LEGACY_CITIES.TOKYO.id, MOCK_CITIES.PARIS],
	files: Array.from({ length: 7 }, (_, i) => `https://img/${i}.jpg`),
}

const stubFetch = ({ data = traveller, ok = true } = {}) =>
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue({ ok, json: async () => data }),
	)

const renderPage = ({
	id = 'abc',
	userId = 'me',
	isTraveller = false,
	search = '',
	hash = '',
	state = null,
} = {}) => {
	const store = configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
		},
		preloadedState: {
			authentication: {
				...authenticationReducer(undefined, { type: '@@init' }),
				userId,
			},
			travellers: {
				...travellersReducer(undefined, { type: '@@init' }),
				isTraveller,
			},
		},
	})

	return render(
		<Provider store={store}>
			<MemoryRouter
				initialEntries={[
					{
						pathname: `${PATHS.TRAVELLERS}/${id}`,
						search,
						hash,
						state,
					},
				]}>
				<Routes>
					<Route
						path={PATHS.TRAVELLER_DETAIL}
						element={<TravellerDetail />}
					/>
				</Routes>
			</MemoryRouter>
		</Provider>,
	)
}

describe('<TravellerDetail />', () => {
	beforeEach(() => stubFetch())
	afterEach(() => vi.unstubAllGlobals())

	it('shows a spinner and a placeholder heading while loading', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() => new Promise(() => {})),
		)
		renderPage()
		await act(async () => {})
		expect(screen.getByTestId(TRAVELLER_DETAIL.SPINNER)).toBeInTheDocument()
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
			TRAVELLER_DETAIL_CONFIG.FALLBACK_TITLE,
		)
	})

	it('ignores a load that settles after the page has gone', async () => {
		let respond
		vi.stubGlobal(
			'fetch',
			vi.fn(
				() =>
					new Promise((resolve) => {
						respond = resolve
					}),
			),
		)
		const { unmount } = renderPage()
		await waitFor(() => expect(fetch).toHaveBeenCalledOnce())
		unmount()

		await act(async () => {
			respond({ ok: true, json: async () => traveller })
		})
	})

	it('tags your own trip "You" after the name, and nobody else\'s', async () => {
		const { unmount } = renderPage({ userId: 'abc' })
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		expect(screen.getByTestId(TRAVELLER_DETAIL.NAME)).toHaveTextContent(
			new RegExp(`^${MOCK_PEOPLE.ADA.PUBLIC_NAME}You$`),
		)
		unmount()

		renderPage({ userId: 'someone-else' })
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		expect(
			screen.queryByText(TRAVELLER_ITEM_CONFIG.YOU_LABEL),
		).not.toBeInTheDocument()
	})

	it('renders the full profile, headed by the trip title, and all photos', async () => {
		renderPage()
		expect(
			await screen.findByRole('heading', {
				level: 1,
				name: MOCK_TRIP_TEXT.TITLE,
			}),
		).toBeInTheDocument()
		expect(document.title).toBe(
			`${MOCK_TRIP_TEXT.TITLE} · ${GLOBAL.SITE_NAME}`,
		)
		expect(screen.getByTestId(TRAVELLER_DETAIL.NAME)).toHaveTextContent(
			new RegExp(`^${MOCK_PEOPLE.ADA.PUBLIC_NAME}$`),
		)
		expect(
			screen.getByTestId(TRAVELLER_DETAIL.TRIP_DESCRIPTION).textContent,
		).toBe('a'.repeat(300))
		const trip = screen.getByTestId(TRAVELLER_DETAIL.TRIP)
		expect(trip).toHaveTextContent('28 Dec 2024 – 3 Jan 2025')
		expect(trip).toHaveTextContent('7 days')
		expect(
			screen.queryByText(/Registered|10 Jan 2025/),
		).not.toBeInTheDocument()
		expect(screen.getAllByTestId(IMAGE.ID)).toHaveLength(7)
		expect(
			screen.getByRole('heading', {
				level: 2,
				name: TRAVELLER_DETAIL_CONFIG.PHOTOS_HEADING,
			}),
		).toBeInTheDocument()
		expect(screen.getByText('7 photos')).toBeInTheDocument()
		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.SPINNER),
		).not.toBeInTheDocument()
	})

	it('shows only the length for an older traveller with no trip dates', async () => {
		stubFetch({
			data: {
				...traveller,
				tripStart: undefined,
				tripEnd: undefined,
				daysInCity: '5',
			},
		})
		renderPage()
		expect(
			await screen.findByTestId(TRAVELLER_DETAIL.TRIP),
		).toHaveTextContent('Trip: 5 days')
	})

	describe('Photos anchor', () => {
		const scrollIntoView = vi.fn()

		beforeEach(() => {
			scrollIntoView.mockClear()
			Element.prototype.scrollIntoView = scrollIntoView
			// Below 1024px unless a test says otherwise: jsdom's window is 1024px wide
			vi.stubGlobal('matchMedia', () => ({ matches: false }))
		})

		afterEach(() => {
			delete Element.prototype.scrollIntoView
			vi.unstubAllGlobals()
		})

		it('does not scroll from 1024px, where the photos sit at the top beside the profile', async () => {
			vi.stubGlobal('matchMedia', (query) => ({
				matches: query === COLUMNS_MEDIA_QUERY,
			}))
			renderPage({ hash: '#photos' })
			await screen.findByTestId(TRAVELLER_DETAIL.IMAGES_LIST)
			expect(scrollIntoView).not.toHaveBeenCalled()
		})

		it('scrolls to the photos once the traveller has loaded', async () => {
			renderPage({ hash: '#photos' })
			const heading = await screen.findByTestId(
				TRAVELLER_DETAIL.PHOTOS_HEADING,
			)
			const anchor = heading.closest('#photos')
			expect(anchor).toContainElement(
				screen.getByTestId(TRAVELLER_DETAIL.IMAGES_LIST),
			)
			// The scroll runs in an effect, which can flush after the list appears
			await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
			expect(scrollIntoView.mock.contexts[0]).toBe(anchor)
		})

		it.each([
			['without a hash', undefined],
			['for an unrelated hash', '#other'],
		])('does not scroll %s', async (_, hash) => {
			renderPage({ hash })
			await screen.findByTestId(TRAVELLER_DETAIL.IMAGES_LIST)
			expect(scrollIntoView).not.toHaveBeenCalled()
		})
	})

	it('serves the stored thumbnails to the photo tiles', async () => {
		stubFetch({
			data: {
				...traveller,
				fileThumbnails: [
					[{ width: 320, url: 'https://img/0-320w.jpg' }],
				],
			},
		})
		renderPage()
		const tiles = await screen.findAllByTestId(IMAGE.THUMBNAIL)
		expect(tiles[0]).toHaveAttribute(
			'srcset',
			'https://img/0-320w.jpg 320w',
		)
		expect(tiles[1]).toHaveAttribute('src', 'https://img/1.jpg')
	})

	it('describes a photo with its saved alt text', async () => {
		stubFetch({
			data: {
				...traveller,
				fileAlts: { 1: 'Shibuya crossing at night' },
			},
		})
		renderPage()
		const tiles = await screen.findAllByTestId(IMAGE.THUMBNAIL)

		expect(tiles[1]).toHaveAttribute('alt', 'Shibuya crossing at night')
		expect(tiles[0]).toHaveAttribute(
			'alt',
			GLOBAL.IMAGE_ALT(MOCK_PEOPLE.ADA.PUBLIC_NAME),
		)
	})

	it('captions a photo with its city, and none without one or for a city the trip dropped', async () => {
		stubFetch({
			data: {
				...traveller,
				fileCities: { 0: MOCK_CITIES.PARIS.id, 1: 'rome' },
			},
		})
		renderPage()
		const captions = await screen.findAllByTestId(IMAGE.CITY)

		expect(captions).toHaveLength(1)
		expect(captions[0]).toHaveTextContent(MOCK_CITY_LABELS.PARIS)
	})

	it('names no photo city on a one-city trip, under the tiles or in the viewer', async () => {
		stubFetch({
			data: {
				...traveller,
				cities: [traveller.cities[1]],
				fileCities: {
					0: MOCK_CITIES.PARIS.id,
					1: MOCK_CITIES.PARIS.id,
				},
			},
		})
		renderPage()
		const tiles = await screen.findAllByTestId(IMAGE.THUMBNAIL)
		expect(screen.queryByTestId(IMAGE.CITY)).not.toBeInTheDocument()

		expect(tiles).toHaveLength(traveller.files.length)

		fireEvent.click(screen.getAllByTestId(IMAGE.BUTTON)[0])
		expect(await screen.findByTestId(IMAGE.COUNTER)).toBeInTheDocument()
		expect(
			screen.queryByTestId(IMAGE.LIGHTBOX_CITY),
		).not.toBeInTheDocument()
	})

	it('omits the photo list without files', async () => {
		stubFetch({ data: { ...traveller, files: [] } })
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.IMAGES_LIST),
		).not.toBeInTheDocument()
	})

	it('renders cities as City, Country including legacy ids', async () => {
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		const badges = screen.getAllByTestId(BADGE.ID)
		expect(badges).toHaveLength(2)
		expect(badges[0]).toHaveTextContent(MOCK_LEGACY_CITIES.TOKYO.label)
		expect(badges[1]).toHaveTextContent(MOCK_CITY_LABELS.PARIS)
	})

	it('shows every trip tag, Budget included', async () => {
		stubFetch({ data: { ...traveller, ...MOCK_TRIP_TAGS } })
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

		const tags = screen.getByRole('list', {
			name: TRIP_TAGS_CONFIG.TAGS_LABEL,
		})
		expect(
			within(tags)
				.getAllByRole('listitem')
				.map((tag) => tag.textContent),
		).toEqual([
			TRIP_TAGS.COUPLE.label,
			TRIP_TAGS.ROAD_TRIP.label,
			TRIP_TAGS.HIKING.label,
			TRIP_TAGS.MID_RANGE.label,
		])
	})

	it.each([
		[
			'both',
			MOCK_TRAVELLER_PROFILE,
			'From Spain · Speaks Spanish, English',
		],
		[
			'a home country only',
			{ homeCountry: MOCK_TRAVELLER_PROFILE.homeCountry },
			'From Spain',
		],
		[
			'languages only',
			{ languages: MOCK_TRAVELLER_PROFILE.languages },
			'Speaks Spanish, English',
		],
	])("shows %s as the byline's third line", async (_, profile, line) => {
		stubFetch({ data: { ...traveller, ...profile } })
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

		expect(
			screen.getByTestId(TRAVELLER_DETAIL.PROFILE_LINE),
		).toHaveTextContent(new RegExp(`^${line}$`))
	})

	it('shows no third byline line without a home country or languages', async () => {
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.PROFILE_LINE),
		).not.toBeInTheDocument()
	})

	it('shows no tag row without trip tags', async () => {
		renderPage()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

		expect(
			screen.queryByRole('list', { name: TRIP_TAGS_CONFIG.TAGS_LABEL }),
		).not.toBeInTheDocument()
	})

	it('offers Message {first name} in the profile for a traveller viewing someone else', async () => {
		renderPage({ isTraveller: true })
		const profile = await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		const message = screen.getByRole('link', {
			name: TRAVELLER_ITEM_CONFIG.MESSAGE_LABEL(
				MOCK_PEOPLE.ADA.FIRST_NAME,
			),
		})
		expect(profile).toContainElement(message)
		expect(message).toHaveAttribute('href', `${PATHS.MESSAGES}/abc_me`)
	})

	it('hides the Message icon from assistive technology', async () => {
		renderPage({ isTraveller: true })
		const message = await screen.findByRole('link', {
			name: TRAVELLER_ITEM_CONFIG.MESSAGE_LABEL(
				MOCK_PEOPLE.ADA.FIRST_NAME,
			),
		})
		expect(message.querySelector('svg')).toHaveAttribute(
			'aria-hidden',
			'true',
		)
	})

	it('opens the photo named in the URL', async () => {
		renderPage({ search: '?photo=3' })
		await screen.findByRole('dialog')
		expect(screen.getByTestId(IMAGE.COUNTER)).toHaveTextContent('3 of 7')
		expect(screen.getByTestId(IMAGE.FULL)).toHaveAttribute(
			'src',
			'https://img/2.jpg',
		)
	})

	it.each([
		['on the own record', { userId: 'abc', isTraveller: true }],
		['for non-travellers', {}],
	])('hides Message %s', async (_, options) => {
		renderPage(options)
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.MESSAGE),
		).not.toBeInTheDocument()
	})

	it('links back to Travellers above the profile', async () => {
		renderPage()
		const profile = await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		const back = screen.getByRole('link', {
			name: TRAVELLER_DETAIL_CONFIG.BACK_LABEL,
		})
		expect(back).toHaveAttribute('href', PATHS.TRAVELLERS)
		expect(
			back.compareDocumentPosition(profile) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy()
	})

	it.each([
		['your own trip from My trip', 'abc', NAVIGATION.MY_TRIP_STATE, false],
		['your own trip from your card', 'abc', null, true],
		[
			"someone else's trip with the nav flag",
			'me',
			NAVIGATION.MY_TRIP_STATE,
			true,
		],
	])('on %s, shows the back link: %s', async (_, userId, state, shown) => {
		renderPage({ userId, state })
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.BACK_TO_TRAVELLERS) !== null,
		).toBe(shown)
	})

	it('shows no back link while loading', async () => {
		renderPage()
		expect(
			screen.queryByTestId(TRAVELLER_DETAIL.BACK_TO_TRAVELLERS),
		).not.toBeInTheDocument()
		await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)
	})

	describe('Own trip actions', () => {
		it('offers Edit trip and Add photos on the own record', async () => {
			renderPage({ userId: 'abc' })
			await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

			expect(screen.getByTestId(TRAVELLER_DETAIL.EDIT)).toHaveAttribute(
				'href',
				`${PATHS.TRAVELLERS}/abc/edit`,
			)
			expect(
				screen.getByTestId(TRAVELLER_DETAIL.ADD_PHOTOS),
			).toHaveAttribute('href', `${PATHS.TRAVELLERS}/abc/edit#photos`)
		})

		it("offers neither on someone else's record", async () => {
			renderPage({ isTraveller: true })
			await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

			expect(
				screen.queryByTestId(TRAVELLER_DETAIL.EDIT),
			).not.toBeInTheDocument()
			expect(
				screen.queryByTestId(TRAVELLER_DETAIL.ADD_PHOTOS),
			).not.toBeInTheDocument()
		})

		it('shows an own trip with no photos as such, with its own Add photos', async () => {
			stubFetch({ data: { ...traveller, files: undefined } })
			renderPage({ userId: 'abc' })
			const empty = await screen.findByTestId(TRAVELLER_DETAIL.NO_PHOTOS)

			expect(empty).toHaveTextContent(
				TRAVELLER_DETAIL_CONFIG.NO_PHOTOS_MESSAGE,
			)
			expect(
				screen.getByRole('heading', {
					level: 2,
					name: TRAVELLER_DETAIL_CONFIG.PHOTOS_HEADING,
				}),
			).toBeInTheDocument()
			expect(
				screen.getAllByRole('link', {
					name: TRAVELLER_DETAIL_CONFIG.ADD_PHOTOS_LABEL,
				}),
			).toHaveLength(2)
			expect(
				within(empty).getByRole('link', {
					name: TRAVELLER_DETAIL_CONFIG.ADD_PHOTOS_LABEL,
				}),
			).toBeInTheDocument()
		})

		it("says nothing about missing photos on someone else's trip", async () => {
			stubFetch({ data: { ...traveller, files: undefined } })
			renderPage()
			await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

			expect(
				screen.queryByTestId(TRAVELLER_DETAIL.NO_PHOTOS),
			).not.toBeInTheDocument()
		})

		it('shows the saved alert it was sent with', async () => {
			renderPage({
				userId: 'abc',
				state: { alertMessage: EDIT_TRIP_CONFIG.SAVED_MESSAGE },
			})

			const alert = await screen.findByTestId(
				TRAVELLER_DETAIL.SAVED_ALERT,
			)
			expect(alert).toHaveTextContent(EDIT_TRIP_CONFIG.SAVED_MESSAGE)
			// Inside the profile card, as on Travellers, so it is no wider than the cards
			expect(alert.closest(COMMON_SELECTORS.BASE_CARD)).toContainElement(
				screen.getByTestId(TRAVELLER_DETAIL.PROFILE),
			)
		})

		it('shows no alert on a plain visit', async () => {
			renderPage({ userId: 'abc' })
			await screen.findByTestId(TRAVELLER_DETAIL.PROFILE)

			expect(
				screen.queryByTestId(TRAVELLER_DETAIL.SAVED_ALERT),
			).not.toBeInTheDocument()
		})
	})

	// There is no separate error view yet, so a failed load shares the not-found state
	describe('when the traveller cannot be shown', () => {
		it.each([
			['an unknown id', () => stubFetch({ data: null }), { id: 'nope' }],
			['a server error', () => stubFetch({ ok: false, data: {} })],
			[
				'a network failure',
				() =>
					vi.stubGlobal(
						'fetch',
						vi
							.fn()
							.mockRejectedValue(
								new TypeError(
									API_ERROR_MESSAGE.FAILED_TO_FETCH,
								),
							),
					),
			],
		])(
			'shows the not-found state with a way back after %s',
			async (_, arrange, options = {}) => {
				arrange()
				renderPage(options)

				expect(
					await screen.findByTestId(TRAVELLER_DETAIL.NOT_FOUND),
				).toHaveTextContent(TRAVELLER_DETAIL_CONFIG.NOT_FOUND_MESSAGE)
				expect(
					screen.getByTestId(TRAVELLER_DETAIL.BACK_TO_TRAVELLERS),
				).toHaveAttribute('href', PATHS.TRAVELLERS)
				expect(
					screen.getByRole('heading', { level: 1 }),
				).toHaveTextContent(TRAVELLER_DETAIL_CONFIG.FALLBACK_TITLE)
				expect(
					screen.queryByTestId(TRAVELLER_DETAIL.PROFILE),
				).not.toBeInTheDocument()
				expect(
					screen.queryByTestId(TRAVELLER_DETAIL.SPINNER),
				).not.toBeInTheDocument()
			},
		)
	})
})
