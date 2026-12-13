import configureTestStore from '@/testUtils/configureTestStore'

import {
	COMMON_SELECTORS,
	PULL_TO_REFRESH_INDICATOR_SELECTORS,
	TRAVELLER_ITEM_SELECTORS,
	TRAVELLERS_LIST_SELECTORS,
	TRAVELLER_FILTER_SELECTORS,
	FILTER_SKELETON_SELECTORS,
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_TRIP_TEXT,
} from '@/constants/test'

import TravellersList from '@/components/travellers/travellers-list/TravellersList'
import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'
import { VIEWPORTS } from '@/constants/config'
import { GLOBAL } from '@/constants/ui'

const USER_ID = 'me'

const record = (firstName, cities) => ({
	firstName,
	lastInitial: 'L',
	tripDescription: MOCK_TRIP_TEXT.DESCRIPTION,
	daysInCity: 7,
	cities,
	files: [],
	registered: '2024-03-05T10:00:00.000Z',
})

const onServer = {
	ada: record(MOCK_PEOPLE.ADA.FIRST_NAME, [MOCK_LEGACY_CITIES.TOKYO.id]),
	grace: record(MOCK_PEOPLE.GRACE.FIRST_NAME, [MOCK_LEGACY_CITIES.PRAGUE.id]),
}

const listed = Object.entries(onServer).map(([id, traveller]) => ({
	id,
	...traveller,
}))

const mountList = ({ travellers = {}, props = {} } = {}) => {
	const store = configureTestStore({
		reducer: {
			authentication: authenticationReducer,
			travellers: travellersReducer,
		},
		preloadedState: {
			authentication: {
				...authenticationReducer(undefined, { type: '@@init' }),
				userId: USER_ID,
			},
			travellers: {
				...travellersReducer(undefined, { type: '@@init' }),
				...travellers,
			},
		},
	})

	cy.mountWithProviders(<TravellersList {...props} />, store)
}

// A list fetched moments ago is shown straight away and not reloaded on mount
const alreadyLoaded = (overrides = {}) => ({
	travellers: listed,
	lastFetch: Date.now(),
	...overrides,
})

// Six travellers, one with a long description, so a row has cards of different natural heights
const gridTravellers = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => ({
	id,
	...record(`Traveller ${id.toUpperCase()}`, [MOCK_LEGACY_CITIES.TOKYO.id]),
	tripDescription:
		index === 0
			? 'A long trip description that runs over several lines so this card is naturally taller than the others in its row. '.repeat(
					2,
				)
			: 'Short.',
}))

const columnCount = ($items) =>
	new Set(
		[...$items].map((item) =>
			Math.round(item.getBoundingClientRect().left),
		),
	).size

describe('<TravellersList />', () => {
	it('has no axe violations', () => {
		mountList({ travellers: alreadyLoaded() })

		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should('exist')
		cy.checkA11y()
	})

	// 1 column under 640px, 2 from 640px, 3 from 1024px (the maximum)
	;[
		[GLOBAL.BREAKPOINT.SMALL - 1, 1],
		[GLOBAL.BREAKPOINT.SMALL, 2],
		[GLOBAL.BREAKPOINT.TABLET - 1, 2],
		[GLOBAL.BREAKPOINT.TABLET, 3],
	].forEach(([width, columns]) => {
		it(`shows ${columns} column${columns === 1 ? '' : 's'} at ${width}px`, () => {
			cy.viewport(width, VIEWPORTS.DESKTOP.HEIGHT)
			mountList({
				travellers: alreadyLoaded({ travellers: gridTravellers }),
			})

			cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
				($items) => {
					expect($items).to.have.length(6)
					expect(columnCount($items)).to.equal(columns)
				},
			)
		})
	})

	// Up to the tablet breakpoint a pull refreshes the list, so there is no Refresh button and no controls row
	it('has no controls row at the tablet breakpoint', () => {
		cy.viewport(GLOBAL.BREAKPOINT.TABLET, VIEWPORTS.DESKTOP.HEIGHT)
		mountList({ travellers: alreadyLoaded() })

		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLERS_LIST).should('be.visible')
		cy.get(TRAVELLERS_LIST_SELECTORS.CONTROLS).should('not.exist')
	})

	// The page title is for screen readers only, so Refresh sits alone at the row's right edge
	;[GLOBAL.BREAKPOINT.TABLET + 1, VIEWPORTS.DESKTOP.WIDTH].forEach(
		(width) => {
			it(`puts Refresh at the right edge of the list at ${width}px`, () => {
				cy.viewport(width, VIEWPORTS.DESKTOP.HEIGHT)
				mountList({ travellers: alreadyLoaded() })

				cy.get(TRAVELLERS_LIST_SELECTORS.PULL_AREA).then(($area) => {
					const area = $area[0].getBoundingClientRect()
					cy.get(TRAVELLERS_LIST_SELECTORS.REFRESH_BUTTON).should(
						($button) => {
							const button = $button[0].getBoundingClientRect()
							expect(button.right).to.equal(area.right)
							expect(button.top).to.equal(area.top)
						},
					)
				})
			})
		},
	)

	// A traveller has no Register, so Refresh ends the filter row rather than holding a row of its own
	const asTraveller = (overrides = {}) =>
		alreadyLoaded({
			isTraveller: true,
			isTravellerCheckedFor: USER_ID,
			...overrides,
		})

	const expectRefreshEndsRow = (firstPillSelector) =>
		cy.get(TRAVELLERS_LIST_SELECTORS.PULL_AREA).should(($area) => {
			const area = $area[0].getBoundingClientRect()
			const button = $area
				.find(TRAVELLERS_LIST_SELECTORS.REFRESH_BUTTON)[0]
				.getBoundingClientRect()
			const pill = $area
				.find(firstPillSelector)[0]
				.getBoundingClientRect()
			expect(button.right).to.equal(area.right)
			expect(button.top).to.equal(pill.top)
			expect(button.height).to.equal(pill.height)
		})

	;[GLOBAL.BREAKPOINT.TABLET + 1, VIEWPORTS.DESKTOP.WIDTH].forEach(
		(width) => {
			it(`ends the filter row with a lone Refresh, clear of Show all trips, at ${width}px`, () => {
				cy.viewport(width, VIEWPORTS.DESKTOP.HEIGHT)
				mountList({ travellers: asTraveller() })

				cy.get(TRAVELLERS_LIST_SELECTORS.CONTROLS).should('not.exist')
				expectRefreshEndsRow(TRAVELLER_FILTER_SELECTORS.PILL)
				cy.get(TRAVELLER_FILTER_SELECTORS.SHOW_ALL).should(
					($showAll) => {
						const button = Cypress.$(
							TRAVELLERS_LIST_SELECTORS.REFRESH_BUTTON,
						)[0].getBoundingClientRect()
						expect(
							$showAll[0].getBoundingClientRect().right,
						).to.equal(button.left - 8)
					},
				)
			})
		},
	)

	// The button stays where it is while the skeleton stands in for the filters, so nothing moves
	it('keeps a lone Refresh at the end of the filter placeholder while loading', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mountList({ travellers: asTraveller(), props: { isLoading: true } })

		cy.get(TRAVELLERS_LIST_SELECTORS.REFRESH_BUTTON).should('be.disabled')
		expectRefreshEndsRow(FILTER_SKELETON_SELECTORS.PILL)
	})

	// The page pads 1.25rem at the sides and 1.5rem (2rem above 768px) under the header
	;[
		[VIEWPORTS.PHONE.WIDTH, 24],
		[VIEWPORTS.TABLET.WIDTH, 24],
		[GLOBAL.BREAKPOINT.TABLET, 32],
	].forEach(([width, gap]) => {
		it(`opens the pull strip across the page padding up to the header at ${width}px, moving nothing while closed`, () => {
			cy.viewport(width, VIEWPORTS.DESKTOP.HEIGHT)
			mountList({ travellers: alreadyLoaded() })
			const top = (selector) =>
				cy
					.get(selector)
					.then(($el) => $el[0].getBoundingClientRect().top)

			top(TRAVELLERS_LIST_SELECTORS.PULL_AREA).then((areaTop) => {
				// Up to the tablet breakpoint there is no controls row, so the first visible content starts the area
				cy.get(TRAVELLERS_LIST_SELECTORS.PULL_AREA).should(($area) => {
					const first = [...$area[0].children].find(
						(child) => child.getBoundingClientRect().height > 1,
					)
					expect(first.getBoundingClientRect().top).to.equal(areaTop)
				})
				cy.get(TRAVELLERS_LIST_SELECTORS.PULL_AREA)
					.trigger('touchstart', {
						touches: [{ clientX: 50, clientY: 0 }],
					})
					.trigger('touchmove', {
						touches: [{ clientX: 50, clientY: 200 }],
					})
				cy.get(PULL_TO_REFRESH_INDICATOR_SELECTORS.ROOT).should(
					($strip) => {
						const strip = $strip[0].getBoundingClientRect()
						const area =
							$strip[0].parentElement.getBoundingClientRect()
						expect(strip.top).to.equal(areaTop - gap)
						expect(strip.left).to.equal(area.left - 20)
						expect(strip.width).to.equal(area.width + 40)
					},
				)
			})
		})
	})

	it('makes the cards in a row equal height, with their actions at the foot', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mountList({ travellers: alreadyLoaded({ travellers: gridTravellers }) })

		cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(($items) => {
			const row = [...$items].slice(0, 3)
			const heights = row.map(
				(item) => item.getBoundingClientRect().height,
			)
			expect(Math.max(...heights) - Math.min(...heights)).to.be.lessThan(
				1,
			)

			const actionBottoms = row.map((item) =>
				Math.round(
					item
						.querySelector(TRAVELLER_ITEM_SELECTORS.VIEW_TRIP)
						.getBoundingClientRect().bottom,
				),
			)
			expect(new Set(actionBottoms).size).to.equal(1)
		})
	})

	// Two rows of photos beside one, under tags that wrap beside tags that do not: each part still starts level across the row
	it('starts the tags and photo rows of cards side by side at the same height', () => {
		const photos = (count) =>
			Array.from(
				{ length: count },
				(_, index) =>
					`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"></svg>#${index}`,
			)
		const alignedTravellers = gridTravellers.map((traveller, index) => ({
			...traveller,
			cities:
				index === 1
					? [
							MOCK_LEGACY_CITIES.TOKYO.id,
							MOCK_LEGACY_CITIES.PRAGUE.id,
							'vienna',
							'krakow',
							'lisbon',
							'rome',
						]
					: [MOCK_LEGACY_CITIES.TOKYO.id],
			files: photos(index === 2 ? 6 : 1),
		}))
		const tops = (row, selector) =>
			row.map((item) =>
				Math.round(
					item.querySelector(selector).getBoundingClientRect().top,
				),
			)
		;[
			[VIEWPORTS.DESKTOP.WIDTH, 3],
			[VIEWPORTS.TABLET.WIDTH, 2],
		].forEach(([width, columns]) => {
			cy.viewport(width, VIEWPORTS.DESKTOP.HEIGHT)
			mountList({
				travellers: alreadyLoaded({ travellers: alignedTravellers }),
			})

			cy.get(TRAVELLERS_LIST_SELECTORS.TRAVELLER_ITEM).should(
				($items) => {
					const row = [...$items].slice(0, columns)
					expect(
						new Set(tops(row, TRAVELLER_ITEM_SELECTORS.BADGES))
							.size,
					).to.equal(1)
					// A shorter tag row must not stretch its tags to its neighbour's height
					row.forEach((item) =>
						item
							.querySelectorAll(COMMON_SELECTORS.BASE_BADGE)
							.forEach((badge) =>
								expect(
									badge.getBoundingClientRect().height,
								).to.equal(28),
							),
					)
					expect(
						new Set(tops(row, TRAVELLER_ITEM_SELECTORS.IMAGES_LIST))
							.size,
					).to.equal(1)
				},
			)
		})
	})
})
