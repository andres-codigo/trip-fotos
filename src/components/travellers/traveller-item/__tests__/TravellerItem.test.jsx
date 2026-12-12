import { fireEvent, render, screen, within } from '@testing-library/react'
import { useSelector } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import {
	TRAVELLER_ITEM_CONFIG,
	TRIP_TAGS,
	TRIP_TAGS_CONFIG,
} from '@/constants/travellers'
import {
	BADGE,
	IMAGE,
	MOCK_TRIP_TAGS,
	TRAVELLER_ITEM,
	MOCK_CITIES,
	MOCK_CITY_LABELS,
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_SHORT_TRIP_DATES,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRIP_TEXT,
} from '@/constants/test'

vi.mock('react-redux', async () => {
	const { createReactReduxMock } =
		await import('@/testUtils/vitest/mockReactRedux')
	return createReactReduxMock()
})

vi.mock('@/store/slices/authenticationSlice', () => ({
	selectUserId: 'selectUserId',
}))

vi.mock('@/store/slices/travellersSlice', () => ({
	selectIsTraveller: 'selectIsTraveller',
}))

import TravellerItem from '@/components/travellers/traveller-item/TravellerItem'
import { GLOBAL, PATHS } from '@/constants/ui'

const baseProps = {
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

const setup = ({ userId = 'me', isTraveller = false } = {}) => {
	const values = {
		selectUserId: userId,
		selectIsTraveller: isTraveller,
	}
	vi.mocked(useSelector).mockImplementation((selector) => values[selector])
}

const renderItem = (props = {}) =>
	render(
		<MemoryRouter>
			<ul>
				<TravellerItem
					{...baseProps}
					{...props}
				/>
			</ul>
		</MemoryRouter>,
	)

const files = (n) => Array.from({ length: n }, (_, i) => `https://img/${i}.jpg`)

describe('<TravellerItem />', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		setup()
	})

	describe('Rendering', () => {
		it('renders the title as the heading, then name, trip dates and length, and trip description', () => {
			renderItem()
			expect(
				screen.getByRole('heading', {
					level: 3,
					name: MOCK_TRIP_TEXT.TITLE,
				}),
			).toHaveAttribute('data-cy', TRAVELLER_ITEM.TITLE)
			expect(screen.getByTestId(TRAVELLER_ITEM.NAME)).toHaveTextContent(
				MOCK_PEOPLE.ADA.PUBLIC_NAME,
			)
			expect(screen.getByTestId(TRAVELLER_ITEM.TRIP)).toHaveTextContent(
				'5–11 Mar 2024',
			)
			expect(screen.getByTestId(TRAVELLER_ITEM.TRIP)).toHaveTextContent(
				'7 days',
			)
			expect(
				screen.getByTestId(TRAVELLER_ITEM.TRIP_DESCRIPTION),
			).toHaveTextContent(MOCK_TRIP_TEXT.DESCRIPTION)
		})

		it('does not show the registration date', () => {
			renderItem({ registered: '2024-04-02T10:00:00.000Z' })
			expect(screen.queryByText(/2 Apr|02 Apr/)).not.toBeInTheDocument()
		})

		it('shows only the length for an older traveller with no trip dates', () => {
			renderItem({
				tripStart: undefined,
				tripEnd: undefined,
				daysInCity: 8,
			})
			expect(screen.getByTestId(TRAVELLER_ITEM.TRIP)).toHaveTextContent(
				'Trip: 8 days',
			)
		})

		it('shows no trip line when nothing about the trip is stored', () => {
			renderItem({ tripStart: undefined, tripEnd: undefined })
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.TRIP),
			).not.toBeInTheDocument()
		})

		it.each([
			['highlights the signed-in user record', 'abc', 'true'],
			['does not highlight other records', 'me', 'false'],
		])('%s', (_, userId, own) => {
			setup({ userId })
			renderItem()
			expect(screen.getByTestId(TRAVELLER_ITEM.ROOT)).toHaveAttribute(
				'data-own',
				own,
			)
		})
	})

	describe('Trip description truncation', () => {
		it.each([
			[249, false],
			[250, true],
			[300, true],
		])('handles %i characters (truncated: %s)', (length, truncated) => {
			const tripDescription = 'a'.repeat(length)
			renderItem({ tripDescription })
			const text = screen.getByTestId(
				TRAVELLER_ITEM.TRIP_DESCRIPTION,
			).textContent
			expect(text).toBe(
				truncated ? `${'a'.repeat(250)}...` : tripDescription,
			)
		})
	})

	describe('Badges', () => {
		it('shows a badge for legacy and object cities', () => {
			renderItem()
			const badges = screen.getAllByTestId(BADGE.ID)
			expect(badges).toHaveLength(2)
			expect(badges[0]).toHaveTextContent(MOCK_LEGACY_CITIES.TOKYO.label)
			expect(badges[1]).toHaveTextContent(MOCK_CITY_LABELS.PARIS)
		})
	})

	describe('Trip tags', () => {
		it('shows Who with and the first Trip kind, never Budget', () => {
			renderItem({ ...MOCK_TRIP_TAGS })

			const tags = screen.getByRole('list', {
				name: TRIP_TAGS_CONFIG.TAGS_LABEL,
			})
			expect(
				within(tags)
					.getAllByRole('listitem')
					.map((tag) => tag.textContent),
			).toEqual([TRIP_TAGS.COUPLE.label, TRIP_TAGS.ROAD_TRIP.label])
		})

		it('shows no row for a trip without tags', () => {
			renderItem()

			expect(
				screen.queryByRole('list', {
					name: TRIP_TAGS_CONFIG.TAGS_LABEL,
				}),
			).not.toBeInTheDocument()
		})
	})

	describe('Profile line', () => {
		it('shows where the traveller is from and what they speak', () => {
			renderItem(MOCK_TRAVELLER_PROFILE)

			expect(
				screen.getByTestId(TRAVELLER_ITEM.PROFILE_LINE),
			).toHaveTextContent(/^From Spain · Speaks Spanish, English$/)
		})

		it('shows no profile line without a home country or languages', () => {
			renderItem()

			expect(
				screen.queryByTestId(TRAVELLER_ITEM.PROFILE_LINE),
			).not.toBeInTheDocument()
		})
	})

	describe('Images', () => {
		it('renders no list without files', () => {
			renderItem()
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.IMAGES_LIST),
			).not.toBeInTheDocument()
		})

		it('shows all images and no link for 5 files', () => {
			renderItem({ files: files(5) })
			expect(screen.getAllByTestId(IMAGE.ID)).toHaveLength(5)
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.SEE_ALL_LINK),
			).not.toBeInTheDocument()
		})

		it('serves each tile its stored thumbnails', () => {
			renderItem({
				files: files(2),
				fileThumbnails: [[{ width: 320, url: '/0-320w.jpg' }]],
			})
			const tiles = screen.getAllByTestId(IMAGE.THUMBNAIL)
			expect(tiles[0]).toHaveAttribute('srcset', '/0-320w.jpg 320w')
			expect(tiles[1]).not.toHaveAttribute('srcset')
		})

		it("names a photo's city in the viewer, with no caption under the thumbnail", () => {
			renderItem({
				files: files(2),
				fileCities: { 1: MOCK_CITIES.PARIS.id },
			})
			expect(screen.queryByTestId(IMAGE.CITY)).not.toBeInTheDocument()

			fireEvent.click(
				screen.getAllByRole('button', {
					name: new RegExp(
						GLOBAL.IMAGE_VIEW_LABEL(MOCK_PEOPLE.ADA.PUBLIC_NAME),
					),
				})[1],
			)
			expect(screen.getByTestId(IMAGE.LIGHTBOX_CITY)).toHaveTextContent(
				MOCK_CITY_LABELS.PARIS,
			)
		})

		it('names no city in the viewer for a one-city trip', () => {
			renderItem({
				cities: [baseProps.cities[1]],
				files: files(2),
				fileCities: {
					0: MOCK_CITIES.PARIS.id,
					1: MOCK_CITIES.PARIS.id,
				},
			})
			fireEvent.click(
				screen.getAllByRole('button', {
					name: new RegExp(
						GLOBAL.IMAGE_VIEW_LABEL(MOCK_PEOPLE.ADA.PUBLIC_NAME),
					),
				})[1],
			)
			expect(
				screen.queryByTestId(IMAGE.LIGHTBOX_CITY),
			).not.toBeInTheDocument()
		})

		it('shows all six images and no link for 6 files', () => {
			renderItem({ files: files(6) })
			expect(screen.getAllByTestId(IMAGE.ID)).toHaveLength(6)
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.SEE_ALL_LINK),
			).not.toBeInTheDocument()
		})

		it('caps at 5 images and puts the sixth photo under the see-all link for 7 files', () => {
			renderItem({
				files: files(7),
				fileThumbnails: [
					...Array(5).fill(null),
					[
						{ width: 640, url: '/5-640w.jpg' },
						{ width: 320, url: '/5-320w.jpg' },
					],
				],
			})
			expect(screen.getAllByTestId(IMAGE.ID)).toHaveLength(5)
			const link = screen.getByRole('link', { name: 'See all 7 photos' })
			expect(link).toHaveAttribute('data-cy', TRAVELLER_ITEM.SEE_ALL_LINK)
			expect(link).toHaveAttribute(
				'href',
				`${PATHS.TRAVELLERS}/abc#photos`,
			)
			expect(link).toHaveTextContent('+2See all 7')
			expect(link.previousElementSibling).toHaveAttribute(
				'src',
				'/5-320w.jpg',
			)
			expect(link.previousElementSibling).toHaveAttribute('alt', '')
		})
	})

	describe('Actions', () => {
		it('always shows the details link', () => {
			renderItem()
			expect(
				screen.getByTestId(TRAVELLER_ITEM.VIEW_TRIP),
			).toHaveAttribute('href', `${PATHS.TRAVELLERS}/abc`)
		})

		it('links Message to the conversation with another traveller when registered', () => {
			setup({ isTraveller: true })
			renderItem()
			expect(screen.getByTestId(TRAVELLER_ITEM.MESSAGE)).toHaveAttribute(
				'href',
				`${PATHS.MESSAGES}/abc_me`,
			)
		})

		it('hides contact when not a traveller', () => {
			renderItem()
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.MESSAGE),
			).not.toBeInTheDocument()
		})

		it('hides contact on own record', () => {
			setup({ userId: 'abc', isTraveller: true })
			renderItem()
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.MESSAGE),
			).not.toBeInTheDocument()
		})

		it('offers Edit trip, before View trip, on own record only', () => {
			setup({ userId: 'abc', isTraveller: true })
			renderItem()
			const edit = screen.getByTestId(TRAVELLER_ITEM.EDIT)
			expect(edit).toHaveAttribute('href', `${PATHS.TRAVELLERS}/abc/edit`)
			expect(edit).toHaveTextContent(TRAVELLER_ITEM_CONFIG.EDIT_LABEL)
			expect(
				edit.compareDocumentPosition(
					screen.getByTestId(TRAVELLER_ITEM.VIEW_TRIP),
				) & Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy()
		})

		it("does not offer Edit trip on someone else's record", () => {
			setup({ isTraveller: true })
			renderItem()
			expect(
				screen.queryByTestId(TRAVELLER_ITEM.EDIT),
			).not.toBeInTheDocument()
		})
	})
})
