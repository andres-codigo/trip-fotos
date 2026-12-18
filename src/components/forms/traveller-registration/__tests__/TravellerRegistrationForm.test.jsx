import {
	act,
	cleanup,
	render,
	fireEvent,
	screen,
	within,
} from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import TravellerRegistrationForm from '@/components/forms/traveller-registration/TravellerRegistrationForm'
import {
	ERROR_SUMMARY,
	FILE_DROP,
	MOCK_CITIES,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRAVELLERS,
	PHOTO_REORDER,
	REQUIRED_LEGEND,
	TRAVELLER_PROFILE_GROUP,
	TRAVELLER_REGISTRATION_FORM,
	TRIP_PHOTOS,
	MOCK_CITY_LABELS,
	MOCK_PEOPLE,
	MOCK_PHOTO_ALTS,
} from '@/constants/test'
import { COLUMNS_MEDIA_QUERY, GLOBAL, PATHS } from '@/constants/ui'
import {
	CITY_SEARCH_STATUS,
	EDIT_TRIP_CONFIG,
	TRAVELLER_ITEM_CONFIG,
	TRAVELLER_PROFILE_CONFIG,
	TRAVELLER_PROFILE_FIELDS,
	TRAVELLER_REGISTRATION_CITIES,
	TRAVELLER_REGISTRATION_FIELDS,
	TRAVELLER_REGISTRATION_IDS,
	TRAVELLER_REGISTRATION_TEXT,
	TRIP_DATES_CONFIG,
	TRIP_PHOTOS_CONFIG,
	TRIP_TAG_FIELDS,
	TRIP_TAGS,
	TRIP_TAGS_CONFIG,
} from '@/constants/travellers'
import { TRIP_LIMITS, VALIDATION_MESSAGES } from '@/constants/validation'

const FORM_SELECTORS = TRAVELLER_REGISTRATION_FORM
const IDS = TRAVELLER_REGISTRATION_IDS
const FIELDS = TRAVELLER_REGISTRATION_FIELDS
const TRAVELLER = MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE
const { tripStart: TRIP_START, tripEnd: TRIP_END } = TRAVELLER
// The first legacy city, stored as a bare id on older records
const [LEGACY_CITY] = TRAVELLER_REGISTRATION_CITIES
const NEW_FILE = Object.freeze({ id: 'new', name: 'new.jpg', alt: '' })
const photoUrl = (n) => `https://img/${n}.jpg`

// Mock the hook to control form state in tests
vi.mock(
	'@/components/forms/traveller-registration/hooks/useTravellerRegistration',
	() => ({
		default: vi.fn(),
	}),
)

vi.mock(
	'@/components/forms/traveller-registration/hooks/useCitySearch',
	() => ({
		default: vi.fn(() => ({
			results: [],
			status: CITY_SEARCH_STATUS.IDLE,
		})),
	}),
)

import useCitySearch from '@/components/forms/traveller-registration/hooks/useCitySearch'
import useTravellerRegistration from '@/components/forms/traveller-registration/hooks/useTravellerRegistration'

describe('<TravellerRegistrationForm />', () => {
	const mockOnSubmit = vi.fn()

	const submitWith =
		(data) =>
		(onSuccess, { isExtraValid = true, onInvalid } = {}) =>
		(e) => {
			e.preventDefault()
			if (!isExtraValid) {
				onInvalid?.(mockHookReturnValue.formData)
				return
			}
			onSuccess?.(data)
		}

	const mockHookReturnValue = {
		formData: {
			firstName: { value: '', message: '', isValid: true },
			lastName: { value: '', message: '', isValid: true },
			title: { value: '', message: '', isValid: true },
			tripDescription: { value: '', message: '', isValid: true },
			tripStart: { value: '', message: '', isValid: true },
			tripEnd: { value: '', message: '', isValid: true },
			cities: { value: [], message: '', isValid: true },
		},
		files: [],
		tripTagValues: { whoWith: null, tripKinds: [], budget: null },
		profileValues: { homeCountry: null, languages: [] },
		handleInputChange: vi.fn(),
		handleInputBlur: vi.fn(),
		handleCityAdd: vi.fn(),
		handleCityRemove: vi.fn(),
		handleFilesUpdated: vi.fn(),
		handleTripTagsChange: vi.fn(),
		handleProfileChange: vi.fn(),
		submitHandler:
			(onSuccess, { isExtraValid = true, onInvalid } = {}) =>
			(e) => {
				e.preventDefault()
				if (!isExtraValid) {
					onInvalid?.(mockHookReturnValue.formData)
					return
				}
				onSuccess?.({
					firstName: '',
					lastName: '',
					title: '',
					tripDescription: '',
					tripStart: '',
					tripEnd: '',
					cities: [],
					files: [],
				})
			},
	}

	beforeEach(() => {
		vi.clearAllMocks()
		useTravellerRegistration.mockReturnValue(mockHookReturnValue)
	})

	describe('Rendering tests', () => {
		const FIELDS = [
			FORM_SELECTORS.FIRST_NAME_INPUT,
			FORM_SELECTORS.LAST_NAME_INPUT,
			FORM_SELECTORS.TITLE_INPUT,
			FORM_SELECTORS.TRIP_DESCRIPTION_INPUT,
			FORM_SELECTORS.TRIP_START_INPUT,
			FORM_SELECTORS.TRIP_END_INPUT,
		]

		it('renders a titled, idle form whose fields are all required', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const form = screen.getByTestId(FORM_SELECTORS.ROOT)
			expect(form).toHaveAttribute('novalidate')
			expect(form).toHaveAttribute('aria-busy', 'false')
			expect(form).toHaveAttribute('aria-labelledby', IDS.TITLE)
			expect(screen.getByTestId(FORM_SELECTORS.TITLE)).toHaveTextContent(
				TRAVELLER_REGISTRATION_TEXT.FORM_TITLE,
			)
			FIELDS.forEach((field) =>
				expect(screen.getByTestId(field)).toHaveAttribute('required'),
			)
			;[
				FORM_SELECTORS.FIRST_NAME_INPUT,
				FORM_SELECTORS.LAST_NAME_INPUT,
				FORM_SELECTORS.TITLE_INPUT,
				FORM_SELECTORS.TRIP_START_INPUT,
				FORM_SELECTORS.TRIP_END_INPUT,
			].forEach((field) =>
				expect(screen.getByTestId(field)).toHaveAttribute(
					'aria-required',
					'true',
				),
			)
			expect(
				screen.getByRole('combobox', {
					name: GLOBAL.CITY_SEARCH_TEXT.LABEL,
				}),
			).toHaveAttribute('aria-required', 'true')
			expect(
				screen.getByTestId(FORM_SELECTORS.REGISTER_BUTTON),
			).toBeEnabled()
		})

		it('disables every field and the submit button, and announces the busy form, while loading', () => {
			const { container } = render(
				<TravellerRegistrationForm
					isLoading={true}
					onSubmit={mockOnSubmit}
				/>,
			)

			FIELDS.forEach((field) =>
				expect(screen.getByTestId(field)).toBeDisabled(),
			)
			expect(
				screen.getByTestId(FORM_SELECTORS.REGISTER_BUTTON),
			).toBeDisabled()
			expect(screen.getByTestId(FORM_SELECTORS.ROOT)).toHaveAttribute(
				'aria-busy',
				'true',
			)
			expect(
				container.querySelector('[aria-live="polite"]'),
			).toBeInTheDocument()
		})
	})

	describe('Event handling', () => {
		it('calls handleInputChange when input value changes', () => {
			const mockHandleInputChange = vi.fn()
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				handleInputChange: mockHandleInputChange,
				formData: {
					firstName: { value: '', message: '', isValid: true },
					lastName: { value: '', message: '', isValid: true },
					title: { value: '', message: '', isValid: true },
					tripDescription: { value: '', message: '', isValid: true },
					tripStart: { value: '', message: '', isValid: true },
					tripEnd: { value: '', message: '', isValid: true },
					cities: { value: [], message: '', isValid: true },
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const firstNameInput = screen.getByTestId(
				FORM_SELECTORS.FIRST_NAME_INPUT,
			)
			fireEvent.change(firstNameInput, {
				target: { value: TRAVELLER.firstName },
			})

			expect(mockHandleInputChange).toHaveBeenCalled()
		})

		it('adds a city chosen from the search results', () => {
			const mockHandleCityAdd = vi.fn()
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				handleCityAdd: mockHandleCityAdd,
			})
			useCitySearch.mockReturnValue({
				results: [MOCK_CITIES.TOKYO],
				status: CITY_SEARCH_STATUS.SUCCESS,
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const combobox = screen.getByRole('combobox', {
				name: GLOBAL.CITY_SEARCH_TEXT.LABEL,
			})
			fireEvent.change(combobox, { target: { value: 'tok' } })
			expect(
				screen.getByText(GLOBAL.CITY_SEARCH_TEXT.RESULTS(1)),
			).toBeInTheDocument()
			fireEvent.click(
				screen.getByRole('option', { name: MOCK_CITY_LABELS.TOKYO }),
			)

			expect(mockHandleCityAdd).toHaveBeenCalledWith(MOCK_CITIES.TOKYO)
			useCitySearch.mockReturnValue({
				results: [],
				status: CITY_SEARCH_STATUS.IDLE,
			})
		})

		it.each([
			[CITY_SEARCH_STATUS.LOADING, GLOBAL.CITY_SEARCH_TEXT.LOADING],
			[CITY_SEARCH_STATUS.ERROR, GLOBAL.CITY_SEARCH_TEXT.ERROR],
			[CITY_SEARCH_STATUS.SUCCESS, GLOBAL.CITY_SEARCH_TEXT.NO_RESULTS],
		])('shows the %s search status', (status, message) => {
			useCitySearch.mockReturnValue({ results: [], status })

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			expect(
				screen
					.getAllByRole('status')
					.some((region) => region.textContent.includes(message)),
			).toBe(true)
			useCitySearch.mockReturnValue({
				results: [],
				status: CITY_SEARCH_STATUS.IDLE,
			})
		})

		it('calls onSubmit when form is submitted', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				submitHandler: (onSuccess) => (e) => {
					e.preventDefault()
					onSuccess?.(TRAVELLER)
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const form = screen.getByTestId(FORM_SELECTORS.ROOT)
			fireEvent.submit(form)

			expect(mockOnSubmit).toHaveBeenCalled()
		})
	})

	describe('Form field configuration', () => {
		it('caps the names, the title and the trip description at the lengths the rules accept', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			expect(
				screen.getByTestId(FORM_SELECTORS.TITLE_INPUT),
			).toHaveAttribute('maxLength', String(TRIP_LIMITS.TITLE_MAX_LENGTH))

			expect(
				screen.getByTestId(FORM_SELECTORS.FIRST_NAME_INPUT),
			).toHaveAttribute('maxLength', String(TRIP_LIMITS.NAME_MAX_LENGTH))
			expect(
				screen.getByTestId(FORM_SELECTORS.LAST_NAME_INPUT),
			).toHaveAttribute('maxLength', String(TRIP_LIMITS.NAME_MAX_LENGTH))
			expect(
				screen.getByTestId(FORM_SELECTORS.TRIP_DESCRIPTION_INPUT),
			).toHaveAttribute(
				'maxLength',
				String(TRIP_LIMITS.TRIP_DESCRIPTION_MAX_LENGTH),
			)
		})

		it('asks for the trip title between Last name and About your trip, with its rule up front', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const title = screen.getByLabelText(
				TRAVELLER_REGISTRATION_TEXT.TITLE_LABEL,
				{ exact: false },
			)
			expect(title).toHaveAccessibleDescription(
				TRAVELLER_REGISTRATION_TEXT.TITLE_HELP,
			)
			const order = [
				FORM_SELECTORS.LAST_NAME_INPUT,
				FORM_SELECTORS.TITLE_INPUT,
				FORM_SELECTORS.TRIP_DESCRIPTION_INPUT,
			].map((id) => screen.getByTestId(id))
			expect(
				order[0].compareDocumentPosition(order[1]) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy()
			expect(
				order[1].compareDocumentPosition(order[2]) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy()
		})

		it('renders the trip dates as two date inputs in a "Trip dates" group, capped at today', () => {
			vi.useFakeTimers({ toFake: ['Date'] })
			vi.setSystemTime(new Date(2026, 10, 11, 12, 0))
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			vi.useRealTimers()

			const group = screen.getByRole('group', {
				name: new RegExp(TRIP_DATES_CONFIG.LEGEND),
			})
			const from = within(group).getByLabelText(
				new RegExp(`^${TRIP_DATES_CONFIG.START_LABEL}`),
			)
			const to = within(group).getByLabelText(
				new RegExp(`^${TRIP_DATES_CONFIG.END_LABEL}`),
			)

			for (const input of [from, to]) {
				expect(input).toHaveAttribute('type', 'date')
				expect(input).toHaveAttribute('max', '2026-11-11')
				expect(input).toHaveAttribute(
					'aria-describedby',
					IDS.TRIP_DATES_HINT,
				)
			}
			expect(
				screen.getByTestId(FORM_SELECTORS.TRIP_LENGTH),
			).toHaveTextContent(TRIP_DATES_CONFIG.HINT)
		})

		it('bounds To from From, and From by the earlier of To and today', () => {
			vi.useFakeTimers({ toFake: ['Date'] })
			vi.setSystemTime(new Date(2026, 10, 11, 12, 0))
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					...mockHookReturnValue.formData,
					tripStart: {
						value: TRIP_START,
						message: '',
						isValid: true,
					},
					tripEnd: {
						value: TRIP_END,
						message: '',
						isValid: true,
					},
				},
			})
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			vi.useRealTimers()

			const group = screen.getByRole('group', {
				name: new RegExp(TRIP_DATES_CONFIG.LEGEND),
			})
			const from = within(group).getByLabelText(
				new RegExp(`^${TRIP_DATES_CONFIG.START_LABEL}`),
			)
			const to = within(group).getByLabelText(
				new RegExp(`^${TRIP_DATES_CONFIG.END_LABEL}`),
			)

			expect(from).toHaveAttribute('max', TRIP_END)
			expect(from).not.toHaveAttribute('min')
			expect(to).toHaveAttribute('min', TRIP_START)
			expect(to).toHaveAttribute('max', '2026-11-11')
		})

		it('shows the trip length once both dates are valid', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					...mockHookReturnValue.formData,
					tripStart: {
						value: TRIP_START,
						message: '',
						isValid: true,
					},
					tripEnd: {
						value: TRIP_END,
						message: '',
						isValid: true,
					},
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			expect(
				screen.getByTestId(FORM_SELECTORS.TRIP_LENGTH),
			).toHaveTextContent('8 days')
		})

		it('shows the hint, not a length, and links the error while a date is invalid', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					...mockHookReturnValue.formData,
					tripStart: {
						value: TRIP_END,
						message: '',
						isValid: true,
					},
					tripEnd: {
						value: TRIP_START,
						message: VALIDATION_MESSAGES.TRIP_END_BEFORE_START,
						isValid: false,
					},
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			expect(
				screen.getByTestId(FORM_SELECTORS.TRIP_LENGTH),
			).toHaveTextContent(TRIP_DATES_CONFIG.HINT)
			const to = screen.getByTestId(FORM_SELECTORS.TRIP_END_INPUT)
			expect(to).toHaveAttribute('aria-invalid', 'true')
			expect(to).toHaveAttribute(
				'aria-describedby',
				`${IDS.TRIP_DATES_HINT} ${FIELDS.TRIP_END}-error`,
			)
			expect(
				document.getElementById(`${FIELDS.TRIP_END}-error`),
			).toHaveTextContent(VALIDATION_MESSAGES.TRIP_END_BEFORE_START)
		})

		it('labels the trip description textarea "About your trip"', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			expect(
				screen.getByLabelText(
					new RegExp(
						TRAVELLER_REGISTRATION_TEXT.TRIP_DESCRIPTION_LABEL,
					),
				),
			).toBe(screen.getByTestId(FORM_SELECTORS.TRIP_DESCRIPTION_INPUT))
		})
	})

	describe('Error message rendering', () => {
		it('renders visually hidden error for invalid first name', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					firstName: {
						value: '',
						message: VALIDATION_MESSAGES.FIRST_NAME_REQUIRED,
						isValid: false,
					},
					lastName: { value: '', message: '', isValid: true },
					title: { value: '', message: '', isValid: true },
					tripDescription: { value: '', message: '', isValid: true },
					tripStart: { value: '', message: '', isValid: true },
					tripEnd: { value: '', message: '', isValid: true },
					cities: { value: [], message: '', isValid: true },
				},
			})

			const { container } = render(
				<TravellerRegistrationForm onSubmit={mockOnSubmit} />,
			)

			const errorElement = container.querySelector(
				`[id="${IDS.FIRST_NAME_ERROR}"]`,
			)
			expect(errorElement).toBeInTheDocument()
		})

		it('renders cities error message when cities are invalid', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					firstName: { value: '', message: '', isValid: true },
					lastName: { value: '', message: '', isValid: true },
					title: { value: '', message: '', isValid: true },
					tripDescription: { value: '', message: '', isValid: true },
					tripStart: { value: '', message: '', isValid: true },
					tripEnd: { value: '', message: '', isValid: true },
					cities: {
						value: [],
						message: VALIDATION_MESSAGES.CITIES_REQUIRED,
						isValid: false,
					},
				},
			})

			const { container } = render(
				<TravellerRegistrationForm onSubmit={mockOnSubmit} />,
			)

			// Check for visible error message
			const visibleError = container.querySelector(
				`[id="${FIELDS.CITIES}-error"]`,
			)
			expect(visibleError).toBeInTheDocument()
			expect(visibleError?.textContent).toContain(
				VALIDATION_MESSAGES.CITIES_REQUIRED,
			)

			// Check for visually hidden error
			const hiddenError = container.querySelector(
				`[id="${IDS.CITIES_ERROR}"]`,
			)
			expect(hiddenError).toBeInTheDocument()
		})
	})

	describe('Selected cities', () => {
		it('lists legacy and searched cities with remove buttons', () => {
			const mockHandleCityRemove = vi.fn()
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				handleCityRemove: mockHandleCityRemove,
				formData: {
					...mockHookReturnValue.formData,
					cities: {
						value: [LEGACY_CITY.id, MOCK_CITIES.PRAGUE],
						message: '',
						isValid: true,
					},
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const list = screen.getByRole('list', {
				name: GLOBAL.CITY_SEARCH_TEXT.SELECTED_LABEL,
			})
			expect(list).toHaveTextContent(LEGACY_CITY.label)
			expect(list).toHaveTextContent(MOCK_CITY_LABELS.PRAGUE)

			fireEvent.click(
				screen.getByRole('button', {
					name: GLOBAL.REMOVE_CITY_LABEL(LEGACY_CITY.label),
				}),
			)
			expect(mockHandleCityRemove).toHaveBeenCalledWith(LEGACY_CITY.id)

			fireEvent.click(
				screen.getByRole('button', {
					name: GLOBAL.REMOVE_CITY_LABEL(MOCK_CITY_LABELS.PRAGUE),
				}),
			)
			expect(mockHandleCityRemove).toHaveBeenCalledWith(
				MOCK_CITIES.PRAGUE.id,
			)
		})

		it('shows no list before a city is chosen', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			expect(
				screen.queryByRole('list', {
					name: GLOBAL.CITY_SEARCH_TEXT.SELECTED_LABEL,
				}),
			).toBeNull()
		})

		it('links the cities error to the search input', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				formData: {
					...mockHookReturnValue.formData,
					cities: {
						value: [],
						message: VALIDATION_MESSAGES.CITIES_REQUIRED,
						isValid: false,
					},
				},
			})

			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const combobox = screen.getByRole('combobox')
			expect(combobox).toHaveAttribute('aria-invalid', 'true')
			expect(combobox.getAttribute('aria-describedby')).toContain(
				`${FIELDS.CITIES}-error`,
			)
		})
	})

	describe('Form submission', () => {
		it('prevents default form submission', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const form = screen.getByTestId(FORM_SELECTORS.ROOT)
			const submitEvent = new Event('submit', { bubbles: true })
			const preventDefaultSpy = vi.spyOn(submitEvent, 'preventDefault')

			act(() => {
				form.dispatchEvent(submitEvent)
			})
			expect(preventDefaultSpy).toHaveBeenCalled()
		})
	})

	it('renders the required photo uploader with its rule up front, in its own fieldset', () => {
		render(<TravellerRegistrationForm onSubmit={vi.fn()} />)
		const fieldset = screen.getByRole('group', {
			name: TRIP_PHOTOS_CONFIG.LEGEND,
		})
		const input = within(fieldset).getByTestId(FILE_DROP.INPUT)
		expect(input).toHaveAttribute('id', TRAVELLER_REGISTRATION_FIELDS.FILES)
		expect(input).toHaveAccessibleDescription(TRIP_PHOTOS_CONFIG.HELP)
		expect(screen.getByTestId(REQUIRED_LEGEND.ROOT)).toBeInTheDocument()
	})

	it('refuses a trip with no photo, listing every problem in a focused summary in field order', () => {
		const formData = {
			...mockHookReturnValue.formData,
			firstName: {
				value: '',
				isValid: false,
				message: VALIDATION_MESSAGES.FIRST_NAME_REQUIRED,
			},
			title: {
				value: '',
				isValid: false,
				message: VALIDATION_MESSAGES.TITLE_REQUIRED,
			},
			cities: {
				value: [],
				isValid: false,
				message: VALIDATION_MESSAGES.CITIES_REQUIRED,
			},
		}
		useTravellerRegistration.mockReturnValue({
			...mockHookReturnValue,
			formData,
			submitHandler:
				(_, { onInvalid }) =>
				(e) => {
					e.preventDefault()
					onInvalid(formData)
				},
		})
		render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

		fireEvent.submit(screen.getByTestId(FORM_SELECTORS.ROOT))

		const summary = screen.getByTestId(ERROR_SUMMARY.ROOT)
		expect(summary).toHaveFocus()
		expect(
			within(summary)
				.getAllByRole('link')
				.map((link) => [link.textContent, link.getAttribute('href')]),
		).toEqual([
			[VALIDATION_MESSAGES.FIRST_NAME_REQUIRED, `#${FIELDS.FIRST_NAME}`],
			[VALIDATION_MESSAGES.TITLE_REQUIRED, `#${FIELDS.TITLE}`],
			[VALIDATION_MESSAGES.CITIES_REQUIRED, `#${FIELDS.CITIES}`],
			[VALIDATION_MESSAGES.PHOTOS_REQUIRED, `#${FIELDS.FILES}`],
		])
		expect(screen.getByTestId(FILE_DROP.INPUT)).toHaveAttribute(
			'aria-invalid',
			'true',
		)
		expect(mockOnSubmit).not.toHaveBeenCalled()
	})

	it('keeps the submit button last in tab order', () => {
		render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
		const form = screen.getByTestId(FORM_SELECTORS.ROOT)
		const focusable = form.querySelectorAll(
			'input, button, textarea, select, a[href]',
		)
		expect(focusable[focusable.length - 1]).toBe(
			screen.getByRole('button', {
				name: TRAVELLER_REGISTRATION_TEXT.SUBMIT_LABEL,
			}),
		)
	})

	describe('Editing a trip', () => {
		const photo = (n, alt = '') => ({
			url: photoUrl(n),
			dimensions: { width: 4, height: 3 },
			thumbnails: null,
			alt,
			cityId: null,
		})
		const traveller = (count) => ({
			firstName: TRAVELLER.firstName,
			files: Array.from({ length: count }, (_, i) => photo(i).url),
			fileDimensions: Array.from(
				{ length: count },
				(_, i) => photo(i).dimensions,
			),
		})
		const fields = {
			firstName: TRAVELLER.firstName,
			lastName: '',
			title: '',
			tripDescription: '',
			tripStart: '',
			tripEnd: '',
			cities: [],
		}
		const withFiles = (files) => ({
			...mockHookReturnValue,
			files,
			submitHandler: submitWith({ ...fields, files }),
		})
		const renderEdit = (props = {}) =>
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					initialTraveller={traveller(3)}
					title={EDIT_TRIP_CONFIG.TITLE}
					submitLabel={EDIT_TRIP_CONFIG.SAVE_LABEL}
					actions={
						<a href={`${PATHS.TRAVELLERS}/me`}>
							{EDIT_TRIP_CONFIG.CANCEL_LABEL}
						</a>
					}
					{...props}
				/>,
			)
		const submit = () =>
			fireEvent.submit(screen.getByTestId(FORM_SELECTORS.ROOT))

		beforeEach(() => {
			useTravellerRegistration.mockReturnValue(withFiles([]))
		})

		it('starts the hook from the traveller', () => {
			renderEdit()
			expect(useTravellerRegistration).toHaveBeenCalledWith(
				expect.objectContaining({ firstName: TRAVELLER.firstName }),
			)
		})

		it('uses the given title, submit label and extra actions', () => {
			renderEdit()
			expect(
				screen.getByRole('heading', {
					level: 1,
					name: EDIT_TRIP_CONFIG.TITLE,
				}),
			).toBeInTheDocument()
			expect(
				screen.getByTestId(FORM_SELECTORS.REGISTER_BUTTON),
			).toHaveTextContent(EDIT_TRIP_CONFIG.SAVE_LABEL)
			expect(
				screen.getByRole('link', {
					name: EDIT_TRIP_CONFIG.CANCEL_LABEL,
				}),
			).toBeInTheDocument()
		})

		it('lists the photos already on the trip above the uploader, under "Photos"', () => {
			renderEdit()
			const fieldset = screen.getByRole('group', {
				name: TRIP_PHOTOS_CONFIG.LEGEND,
			})
			// The anchor is the section card, so a scroll shows its top edge
			expect(
				screen.getByTestId(FORM_SELECTORS.PHOTOS_SECTION),
			).toHaveAttribute('id', TRAVELLER_ITEM_CONFIG.PHOTOS_ANCHOR)
			expect(
				within(fieldset).getAllByTestId(TRIP_PHOTOS.TILE),
			).toHaveLength(3)
			expect(
				within(fieldset).getByTestId(FILE_DROP.INPUT),
			).toBeInTheDocument()
		})

		it('submits the kept and the removed photos apart', () => {
			renderEdit()
			fireEvent.click(screen.getAllByTestId(TRIP_PHOTOS.REMOVE)[1])
			submit()

			expect(mockOnSubmit).toHaveBeenCalledWith({
				...fields,
				files: [],
				photos: [photo(0), photo(2)],
				removedPhotos: [photo(1)],
			})
		})

		describe('City per photo', () => {
			const { PRAGUE, TOKYO } = MOCK_CITIES
			const cityIdOf = (city) =>
				typeof city === 'string' ? city : city.id
			const withCities = (cities, files = []) =>
				useTravellerRegistration.mockReturnValue({
					...withFiles(files),
					formData: {
						...mockHookReturnValue.formData,
						cities: { value: cities, message: '', isValid: true },
					},
				})
			const selects = () =>
				screen.queryAllByTestId(TRIP_PHOTOS.CITY_SELECT)

			it('offers the trip cities in the order added, and saves the pick', () => {
				withCities([PRAGUE, TOKYO])
				renderEdit()

				const options = within(selects()[1])
					.getAllByRole('option')
					.map((option) => option.textContent)
				expect(options).toEqual([
					GLOBAL.PHOTO_CITY.PLACEHOLDER,
					MOCK_CITY_LABELS.PRAGUE,
					MOCK_CITY_LABELS.TOKYO,
				])

				fireEvent.change(selects()[1], {
					target: { value: cityIdOf(PRAGUE) },
				})
				submit()

				expect(mockOnSubmit.mock.calls[0][0].photos).toEqual([
					photo(0),
					{ ...photo(1), cityId: cityIdOf(PRAGUE) },
					photo(2),
				])
			})

			it.each([
				['one city', [PRAGUE], TRIP_PHOTOS_CONFIG.HELP],
				[
					'two cities',
					[PRAGUE, TOKYO],
					TRIP_PHOTOS_CONFIG.HELP_WITH_CITY,
				],
			])(
				'gives the uploader the hint for a trip with %s',
				(_, cities, help) => {
					withCities(cities)
					renderEdit()
					expect(
						screen.getByTestId(FILE_DROP.INPUT),
					).toHaveAccessibleDescription(help)
				},
			)

			it('shows no select for a trip with one city and gives every photo that city', () => {
				withCities([PRAGUE])
				renderEdit()
				expect(selects()).toHaveLength(0)
				submit()

				expect(
					mockOnSubmit.mock.calls[0][0].photos.map(
						({ cityId }) => cityId,
					),
				).toEqual([
					cityIdOf(PRAGUE),
					cityIdOf(PRAGUE),
					cityIdOf(PRAGUE),
				])
			})

			it('clears the city on a photo when the trip loses it, for good', () => {
				const handleCityRemove = vi.fn()
				const initialTraveller = {
					...traveller(1),
					fileCities: [cityIdOf(PRAGUE)],
				}
				const tripWith = (cities) => ({
					...withFiles([]),
					handleCityRemove,
					formData: {
						...mockHookReturnValue.formData,
						cities: { value: cities, message: '', isValid: true },
					},
				})
				useTravellerRegistration.mockReturnValue(
					tripWith([PRAGUE, TOKYO]),
				)
				const { rerender } = renderEdit({ initialTraveller })
				expect(selects()[0]).toHaveValue(cityIdOf(PRAGUE))

				fireEvent.click(
					screen.getByRole('button', {
						name: GLOBAL.REMOVE_CITY_LABEL(MOCK_CITY_LABELS.PRAGUE),
					}),
				)
				expect(handleCityRemove).toHaveBeenCalledWith(cityIdOf(PRAGUE))

				// Added back later, the photo does not take it up again
				rerender(
					<TravellerRegistrationForm
						onSubmit={mockOnSubmit}
						initialTraveller={initialTraveller}
					/>,
				)
				expect(selects()[0]).toHaveValue('')
			})

			it("keeps each photo's city when the photos are reordered", () => {
				withCities([PRAGUE, TOKYO])
				renderEdit({
					initialTraveller: {
						...traveller(2),
						fileCities: [cityIdOf(PRAGUE), cityIdOf(TOKYO)],
					},
				})
				reorder([[PHOTO_REORDER.MOVE_LATER, 0]])
				submit()

				expect(
					mockOnSubmit.mock.calls[0][0].photos.map(
						({ url, cityId }) => [url, cityId],
					),
				).toEqual([
					[photo(1).url, cityIdOf(TOKYO)],
					[photo(0).url, cityIdOf(PRAGUE)],
				])
			})

			it('counts a changed city as an unsaved change', () => {
				const onDirtyChange = vi.fn()
				withCities([PRAGUE, TOKYO])
				renderEdit({ onDirtyChange })
				fireEvent.change(selects()[0], {
					target: { value: cityIdOf(TOKYO) },
				})

				expect(onDirtyChange).toHaveBeenLastCalledWith(true)
			})
		})

		it('puts a removed photo back on Undo', () => {
			renderEdit()
			fireEvent.click(screen.getAllByTestId(TRIP_PHOTOS.REMOVE)[0])
			fireEvent.click(screen.getByTestId(TRIP_PHOTOS.UNDO))
			submit()

			expect(mockOnSubmit).toHaveBeenCalledWith(
				expect.objectContaining({
					photos: [photo(0), photo(1), photo(2)],
					removedPhotos: [],
				}),
			)
		})

		it('refuses to save a trip left with no photos', () => {
			// One new file lets the last photo go; the file is then gone by submit
			useTravellerRegistration.mockReturnValueOnce(withFiles([NEW_FILE]))
			renderEdit({ initialTraveller: traveller(1) })
			fireEvent.click(screen.getByTestId(TRIP_PHOTOS.REMOVE))
			submit()

			expect(mockOnSubmit).not.toHaveBeenCalled()
			expect(
				screen.getByTestId(FORM_SELECTORS.PHOTOS_ERROR),
			).toHaveTextContent(VALIDATION_MESSAGES.PHOTOS_REQUIRED)
		})

		it('refuses to save an older trip with more photos than the limit', () => {
			renderEdit({
				initialTraveller: traveller(TRIP_LIMITS.MAX_PHOTOS + 1),
			})
			submit()

			expect(mockOnSubmit).not.toHaveBeenCalled()
			expect(
				screen.getByTestId(FORM_SELECTORS.PHOTOS_ERROR),
			).toHaveTextContent(
				VALIDATION_MESSAGES.PHOTOS_TOO_MANY(TRIP_LIMITS.MAX_PHOTOS),
			)
		})

		it('asks an older trip that never had photos for one before it saves', () => {
			renderEdit({
				initialTraveller: { firstName: MOCK_PEOPLE.KOFI.FIRST_NAME },
			})
			submit()

			expect(mockOnSubmit).not.toHaveBeenCalled()
			expect(screen.getByTestId(ERROR_SUMMARY.ROOT)).toHaveTextContent(
				VALIDATION_MESSAGES.PHOTOS_REQUIRED,
			)
		})

		it('saves the description written for a photo on the trip', () => {
			renderEdit()
			fireEvent.change(screen.getAllByTestId(TRIP_PHOTOS.ALT_INPUT)[1], {
				target: { value: MOCK_PHOTO_ALTS.OLD_TOWN_SQUARE },
			})
			submit()

			expect(mockOnSubmit).toHaveBeenCalledWith(
				expect.objectContaining({
					photos: [
						photo(0),
						photo(1, MOCK_PHOTO_ALTS.OLD_TOWN_SQUARE),
						photo(2),
					],
				}),
			)
		})

		const newFile = {
			id: 'new',
			name: 'Tram 22.jpg',
			alt: '',
			url: 'blob:new',
			cityId: null,
		}
		const reorder = (moves) => {
			fireEvent.click(screen.getByTestId(PHOTO_REORDER.BUTTON))
			moves.forEach(([item, row]) => {
				fireEvent.click(screen.getAllByTestId(PHOTO_REORDER.GRIP)[row])
				fireEvent.click(screen.getByTestId(item))
			})
			fireEvent.click(screen.getByTestId(PHOTO_REORDER.DONE))
		}

		it('saves saved and new photos in the order chosen in Reorder', () => {
			useTravellerRegistration.mockReturnValue(withFiles([newFile]))
			renderEdit({ initialTraveller: traveller(2) })
			reorder([
				[PHOTO_REORDER.MOVE_EARLIER, 2],
				[PHOTO_REORDER.MOVE_EARLIER, 1],
			])

			expect(screen.getByTestId(TRIP_PHOTOS.COUNT)).toHaveTextContent(
				TRIP_PHOTOS_CONFIG.ORDER_CHANGED,
			)
			submit()
			expect(mockOnSubmit).toHaveBeenCalledWith(
				expect.objectContaining({
					photos: [newFile, photo(0), photo(1)],
				}),
			)
		})

		it('shows the saved photos in their new order, the first tagged Cover', () => {
			renderEdit({ initialTraveller: traveller(2) })
			reorder([[PHOTO_REORDER.MOVE_LATER, 0]])

			const tiles = screen.getAllByTestId(TRIP_PHOTOS.TILE)
			expect(tiles[0].querySelector('img')).toHaveAttribute(
				'src',
				photo(1).url,
			)
			expect(tiles[0]).toContainElement(
				screen.getByTestId(TRIP_PHOTOS.COVER),
			)
		})

		it('leaves photos marked for removal out of Reorder, and drops the order note', () => {
			renderEdit()
			reorder([[PHOTO_REORDER.MOVE_LATER, 0]])
			fireEvent.click(screen.getAllByTestId(TRIP_PHOTOS.REMOVE)[0])
			fireEvent.click(screen.getByTestId(PHOTO_REORDER.BUTTON))

			expect(screen.getAllByTestId(PHOTO_REORDER.ROW)).toHaveLength(2)
			expect(screen.getByTestId(TRIP_PHOTOS.COUNT)).not.toHaveTextContent(
				TRIP_PHOTOS_CONFIG.ORDER_CHANGED,
			)
		})

		it('uploads Register files in the order chosen in Reorder', () => {
			const second = { ...newFile, id: 'second', name: 'Petrin.jpg' }
			useTravellerRegistration.mockReturnValue(
				withFiles([newFile, second]),
			)
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			reorder([[PHOTO_REORDER.MOVE_LATER, 0]])

			expect(
				screen.getByText(TRIP_PHOTOS_CONFIG.ORDER_CHANGED),
			).toBeInTheDocument()
			submit()
			expect(mockOnSubmit).toHaveBeenCalledWith(
				expect.objectContaining({ files: [second, newFile] }),
			)
		})

		it('focuses the uploader when opened from "Add photos"', () => {
			renderEdit({ focusPhotos: true })
			expect(screen.getByTestId(FILE_DROP.INPUT)).toHaveFocus()
		})

		it('scrolls to the photos below 1024px, keeping them there as the uploader takes focus, but not from it, where they sit at the top', () => {
			const scrollIntoView = vi.fn()
			Element.prototype.scrollIntoView = scrollIntoView
			const focus = vi.spyOn(HTMLElement.prototype, 'focus')
			// Below 1024px: jsdom's own window is 1024px wide
			vi.stubGlobal('matchMedia', () => ({ matches: false }))
			renderEdit({ focusPhotos: true })
			expect(scrollIntoView).toHaveBeenCalledTimes(1)
			expect(focus).toHaveBeenCalledWith({ preventScroll: true })

			cleanup()
			scrollIntoView.mockClear()
			focus.mockClear()
			vi.stubGlobal('matchMedia', (query) => ({
				matches: query === COLUMNS_MEDIA_QUERY,
			}))
			renderEdit({ focusPhotos: true })
			expect(scrollIntoView).not.toHaveBeenCalled()
			expect(focus).toHaveBeenCalledWith({ preventScroll: false })
			expect(screen.getByTestId(FILE_DROP.INPUT)).toHaveFocus()
			focus.mockRestore()

			vi.unstubAllGlobals()
			delete Element.prototype.scrollIntoView
		})

		it('leaves focus alone otherwise', () => {
			renderEdit()
			expect(screen.getByTestId(FILE_DROP.INPUT)).not.toHaveFocus()
		})

		it('submits Register data unchanged, with no photo lists', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				files: [NEW_FILE],
			})
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			submit()

			expect(mockOnSubmit.mock.calls[0][0]).not.toHaveProperty('photos')
		})
	})

	describe('Trip tags', () => {
		it('puts the optional group in the Trip details card and passes picks to the hook', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)

			const group = within(
				screen.getByTestId(FORM_SELECTORS.TRIP_DETAILS),
			).getByRole(TRIP_TAGS.GROUP.id, {
				name: new RegExp(TRIP_TAGS_CONFIG.GROUP_LEGEND),
			})
			fireEvent.click(
				within(group).getByRole('radio', {
					name: TRIP_TAGS.SOLO.label,
				}),
			)

			expect(
				mockHookReturnValue.handleTripTagsChange,
			).toHaveBeenCalledWith(TRIP_TAG_FIELDS.WHO_WITH, TRIP_TAGS.SOLO.id)
		})
	})

	describe('Home country and languages', () => {
		const moreButton = () =>
			screen.getByRole('button', {
				name: (name) =>
					[
						TRIP_TAGS_CONFIG.MORE_DETAILS,
						TRIP_TAGS_CONFIG.FEWER_DETAILS,
					].includes(name),
			})

		it('sits in the folded part of the group, closed on Register, and passes picks to the hook', () => {
			render(<TravellerRegistrationForm onSubmit={mockOnSubmit} />)
			expect(moreButton()).toHaveAttribute('aria-expanded', 'false')

			fireEvent.click(moreButton())
			const languages = screen.getByRole('combobox', {
				name: TRAVELLER_PROFILE_CONFIG.LANGUAGES_LABEL,
			})
			fireEvent.change(languages, { target: { value: 'Spa' } })
			fireEvent.click(screen.getByRole('option', { name: 'Spanish' }))

			expect(
				mockHookReturnValue.handleProfileChange,
			).toHaveBeenCalledWith(TRAVELLER_PROFILE_FIELDS.LANGUAGES, ['es'])
		})

		it('starts open on Edit when the trip has a home country or languages', () => {
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				profileValues: MOCK_TRAVELLER_PROFILE,
			})
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					initialTraveller={{
						...TRAVELLER,
						...MOCK_TRAVELLER_PROFILE,
					}}
				/>,
			)

			expect(moreButton()).toHaveAttribute('aria-expanded', 'true')
			expect(
				screen.getByTestId(TRAVELLER_PROFILE_GROUP.COUNTRY_PILL),
			).toBeVisible()
		})

		it('reports a picked home country as a change', () => {
			const onDirtyChange = vi.fn()
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				profileValues: {
					homeCountry: MOCK_TRAVELLER_PROFILE.homeCountry,
					languages: [],
				},
			})
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)

			expect(onDirtyChange.mock.lastCall[0]).toBe(true)
		})
	})

	describe('Unsaved changes', () => {
		const withField = (id, value) => ({
			...mockHookReturnValue,
			formData: {
				...mockHookReturnValue.formData,
				[id]: { value, message: '', isValid: true },
			},
		})
		const lastDirty = (onDirtyChange) => onDirtyChange.mock.lastCall[0]

		it('reports a Register form as clean until a field or a photo changes', () => {
			const onDirtyChange = vi.fn()
			const { rerender } = render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(false)

			useTravellerRegistration.mockReturnValue(
				withField(FIELDS.FIRST_NAME, TRAVELLER.firstName),
			)
			rerender(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(true)

			useTravellerRegistration.mockReturnValue(
				withField(FIELDS.TITLE, 'A week in Lisbon'),
			)
			rerender(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(true)

			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				files: [NEW_FILE],
			})
			rerender(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(true)
		})

		it('reports a picked trip tag as a change', () => {
			const onDirtyChange = vi.fn()
			useTravellerRegistration.mockReturnValue({
				...mockHookReturnValue,
				tripTagValues: {
					whoWith: TRIP_TAGS.SOLO.id,
					tripKinds: [],
					budget: null,
				},
			})
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					onDirtyChange={onDirtyChange}
				/>,
			)

			expect(lastDirty(onDirtyChange)).toBe(true)
		})

		it('compares an edited trip with the saved one, photos and cities included', () => {
			const city = MOCK_CITIES.TOKYO
			const saved = {
				firstName: TRAVELLER.firstName,
				cities: [city],
				files: [photoUrl(0), photoUrl(1)],
			}
			useTravellerRegistration.mockReturnValue({
				...withField(FIELDS.FIRST_NAME, TRAVELLER.firstName),
				formData: {
					...withField(FIELDS.FIRST_NAME, TRAVELLER.firstName)
						.formData,
					cities: { value: [city], message: '', isValid: true },
				},
			})
			const onDirtyChange = vi.fn()
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					initialTraveller={saved}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(false)

			fireEvent.click(screen.getAllByTestId(TRIP_PHOTOS.REMOVE)[0])
			expect(lastDirty(onDirtyChange)).toBe(true)

			fireEvent.click(screen.getByTestId(TRIP_PHOTOS.UNDO))
			expect(lastDirty(onDirtyChange)).toBe(false)

			fireEvent.click(screen.getByTestId(PHOTO_REORDER.BUTTON))
			fireEvent.click(screen.getAllByTestId(PHOTO_REORDER.GRIP)[0])
			fireEvent.click(screen.getByTestId(PHOTO_REORDER.MOVE_LATER))
			fireEvent.click(screen.getByTestId(PHOTO_REORDER.DONE))
			expect(lastDirty(onDirtyChange)).toBe(true)
		})

		it('counts a removed city as a change', () => {
			useTravellerRegistration.mockReturnValue(
				withField(FIELDS.FIRST_NAME, TRAVELLER.firstName),
			)
			const onDirtyChange = vi.fn()
			render(
				<TravellerRegistrationForm
					onSubmit={mockOnSubmit}
					initialTraveller={{
						firstName: TRAVELLER.firstName,
						cities: [MOCK_CITIES.TOKYO],
						files: [photoUrl(0)],
					}}
					onDirtyChange={onDirtyChange}
				/>,
			)
			expect(lastDirty(onDirtyChange)).toBe(true)
		})
	})
})
