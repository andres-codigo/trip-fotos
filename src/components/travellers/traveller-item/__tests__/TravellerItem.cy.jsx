import configureTestStore from '@/testUtils/configureTestStore'

import TravellerItem from '@/components/travellers/traveller-item/TravellerItem'
import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'

import {
	COMMON_SELECTORS,
	TRAVELLER_ITEM_SELECTORS,
	MOCK_CITIES,
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_SHORT_TRIP_DATES,
	MOCK_TRIP_TEXT,
} from '@/constants/test'
import { TRAVELLERS_GRID } from '@/constants/ui'
import { VIEWPORTS } from '@/constants/config'

const traveller = {
	id: 'abc',
	firstName: MOCK_PEOPLE.ADA.FIRST_NAME,
	lastInitial: 'L',
	title: MOCK_TRIP_TEXT.TITLE,
	tripDescription: MOCK_TRIP_TEXT.DESCRIPTION,
	tripStart: MOCK_SHORT_TRIP_DATES.START,
	tripEnd: MOCK_SHORT_TRIP_DATES.END,
	cities: [MOCK_LEGACY_CITIES.TOKYO.id, MOCK_CITIES.PARIS],
	files: [],
	registered: '2024-03-05T10:00:00.000Z',
}

const photos = (n) =>
	Array.from({ length: n }, (_, i) => `https://example.com/${i}.jpg`)

describe('<TravellerItem />', () => {
	const makeStore = ({ auth = {}, isTraveller = false } = {}) =>
		configureTestStore({
			reducer: {
				authentication: authenticationReducer,
				travellers: travellersReducer,
			},
			preloadedState: {
				authentication: {
					...authenticationReducer(undefined, { type: '@@init' }),
					userId: 'me',
					...auth,
				},
				travellers: {
					...travellersReducer(undefined, { type: '@@init' }),
					isTraveller,
				},
			},
		})

	const render = ({ props = {}, auth, isTraveller, width } = {}) => {
		const store = makeStore({ auth, isTraveller })

		cy.mountWithProviders(
			<ul style={width ? { width } : undefined}>
				<TravellerItem
					{...traveller}
					{...props}
				/>
			</ul>,
			store,
		)
	}

	it('outlines only your own card', () => {
		render()
		cy.get(TRAVELLER_ITEM_SELECTORS.ROOT).should(
			'have.css',
			'outline-style',
			'none',
		)

		render({ auth: { userId: traveller.id } })
		// accent-text, 2px, drawn over the card edge
		cy.get(TRAVELLER_ITEM_SELECTORS.ROOT)
			.should('have.css', 'outline-color', 'rgb(169, 201, 138)')
			.and('have.css', 'outline-width', '2px')
			.and('have.css', 'outline-offset', '-2px')
	})

	// Show more focuses the first new card through tabindex -1, which drops the ring unless the card opts back in
	;[
		['another traveller', {}],
		['your own', { userId: traveller.id }],
	].forEach(([whose, auth]) => {
		it(`rings ${whose} card when Show more focuses it`, () => {
			render({ auth })
			cy.get(TRAVELLER_ITEM_SELECTORS.ROOT)
				.invoke('attr', 'tabindex', '-1')
				.focus()
				.should('have.css', 'outline-color', 'rgb(255, 243, 196)')
				.and('have.css', 'outline-width', '3px')
				.and('have.css', 'outline-offset', '2px')
		})
	})

	// The card is narrow in the grid, so a second row of tiles sits as close as the tiles beside each other
	;[
		[VIEWPORTS.DESKTOP.WIDTH, 340],
		[VIEWPORTS.PHONE.WIDTH, 330],
	].forEach(([viewport, width]) => {
		it(`spaces photo rows like the tiles across them at ${viewport}px`, () => {
			cy.viewport(viewport, VIEWPORTS.DESKTOP.HEIGHT)
			render({ props: { files: photos(4) }, width })
			cy.get(COMMON_SELECTORS.BASE_IMAGE).should(($tiles) => {
				const [first, second] = [...$tiles].map((tile) =>
					tile.getBoundingClientRect(),
				)
				const rowTwo = [...$tiles]
					.map((tile) => tile.getBoundingClientRect())
					.find((rect) => rect.top > first.bottom)
				const across = second.left - first.right
				const down = rowTwo.top - first.bottom
				expect(Math.abs(down - across)).to.be.lessThan(6)
			})
		})
	})

	// Cards in a row share their rows: a one-line title must not leave a gap above its description, and the buttons stay under the photos
	it('keeps each description under its own title and every row level across cards', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		const titles = [
			'Rain, river and rooftops in Prague',
			'Neon Tokyo, then slow mornings in Kyoto and the hills',
			'Old souks and open dunes in Dubai',
		]
		cy.mountWithProviders(
			<ul
				className={TRAVELLERS_GRID}
				style={{ width: 1160 }}>
				{titles.map((title, index) => (
					<TravellerItem
						key={title}
						{...traveller}
						id={`trip-${index}`}
						title={title}
						files={photos(8)}
					/>
				))}
			</ul>,
			makeStore(),
		)

		const rects = (selector) =>
			cy
				.get(selector)
				.then(($els) =>
					[...$els].map((el) => el.getBoundingClientRect()),
				)

		rects(TRAVELLER_ITEM_SELECTORS.TITLE).then((titleRects) => {
			expect(titleRects[1].height).to.be.greaterThan(
				titleRects[0].height * 1.5,
			)
			rects(TRAVELLER_ITEM_SELECTORS.TRIP_DESCRIPTION).then(
				(descriptionRects) =>
					descriptionRects.forEach((description, index) =>
						expect(
							description.top - titleRects[index].bottom,
						).to.be.closeTo(14, 0.5),
					),
			)
		})
		;[
			TRAVELLER_ITEM_SELECTORS.NAME,
			TRAVELLER_ITEM_SELECTORS.BADGES,
			TRAVELLER_ITEM_SELECTORS.IMAGES_LIST,
			TRAVELLER_ITEM_SELECTORS.VIEW_TRIP,
		].forEach((selector) =>
			rects(selector).then(([first, ...others]) =>
				others.forEach((rect) =>
					expect(rect.top).to.be.closeTo(first.top, 0.5),
				),
			),
		)
		rects(TRAVELLER_ITEM_SELECTORS.IMAGES_LIST).then((lists) =>
			rects(TRAVELLER_ITEM_SELECTORS.VIEW_TRIP).then((buttons) =>
				buttons.forEach((button, index) =>
					expect(button.top).to.be.at.least(lists[index].bottom),
				),
			),
		)
	})

	it('has no axe violations', () => {
		render({ props: { files: photos(1) } })
		cy.get(COMMON_SELECTORS.BASE_IMAGE_BUTTON).should('be.visible')
		cy.checkA11y()
	})
})
