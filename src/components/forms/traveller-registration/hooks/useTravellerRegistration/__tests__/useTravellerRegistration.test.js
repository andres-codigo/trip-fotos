import { renderHook, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'

import {
	MOCK_CITIES,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRAVELLERS,
	MOCK_TRIP_TAGS,
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_TRIP_DATES,
	MOCK_USER,
	MOCK_TRIP_TEXT,
} from '@/constants/test'
import { TRIP_LIMITS, VALIDATION_MESSAGES } from '@/constants/validation'

import useTravellerRegistration from '@/components/forms/traveller-registration/hooks/useTravellerRegistration'
import { TRIP_TAGS } from '@/constants/travellers'

describe('useTravellerRegistration', () => {
	it('should initialise with default form state', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		expect(result.current.formData).toEqual({
			firstName: { value: '', message: '', isValid: true },
			lastName: { value: '', message: '', isValid: true },
			title: { value: '', message: '', isValid: true },
			tripDescription: { value: '', message: '', isValid: true },
			tripStart: { value: '', message: '', isValid: true },
			tripEnd: { value: '', message: '', isValid: true },
			cities: { value: [], message: '', isValid: true },
		})
	})

	it('starts from an existing traveller, for editing a trip', () => {
		const city = MOCK_CITIES.TOKYO
		const { result } = renderHook(() =>
			useTravellerRegistration({
				firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
				lastName: MOCK_PEOPLE.AMARA.LAST_NAME,
				title: 'Cherry blossom week',
				tripDescription: 'Cherry blossom season.',
				tripStart: MOCK_TRIP_DATES.START,
				tripEnd: MOCK_TRIP_DATES.END,
				cities: [city, MOCK_LEGACY_CITIES.PRAGUE.id],
			}),
		)

		expect(result.current.formData).toEqual({
			firstName: {
				value: MOCK_PEOPLE.AMARA.FIRST_NAME,
				message: '',
				isValid: true,
			},
			lastName: {
				value: MOCK_PEOPLE.AMARA.LAST_NAME,
				message: '',
				isValid: true,
			},
			title: {
				value: 'Cherry blossom week',
				message: '',
				isValid: true,
			},
			tripDescription: {
				value: 'Cherry blossom season.',
				message: '',
				isValid: true,
			},
			tripStart: {
				value: MOCK_TRIP_DATES.START,
				message: '',
				isValid: true,
			},
			tripEnd: { value: MOCK_TRIP_DATES.END, message: '', isValid: true },
			cities: {
				value: [city, MOCK_LEGACY_CITIES.PRAGUE.id],
				message: '',
				isValid: true,
			},
		})
	})

	it('leaves the trip dates empty for an older traveller who has none', () => {
		const { result } = renderHook(() =>
			useTravellerRegistration({
				firstName: MOCK_PEOPLE.KOFI.FIRST_NAME,
				cities: [MOCK_LEGACY_CITIES.PRAGUE.id],
			}),
		)

		expect(result.current.formData.tripStart.value).toBe('')
		expect(result.current.formData.tripEnd.value).toBe('')
		expect(result.current.formData.lastName.value).toBe('')
	})

	it('should handle input change and validate text fields', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleInputChange({
				target: {
					id: 'firstName',
					value: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
				},
			})
		})

		expect(result.current.formData.firstName).toEqual({
			value: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
			message: '',
			isValid: true,
		})
	})

	it('adds a selected city object and validates the field', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleCityAdd(MOCK_CITIES.TOKYO)
		})

		expect(result.current.formData.cities.value).toEqual([
			MOCK_CITIES.TOKYO,
		])
		expect(result.current.formData.cities.isValid).toBe(true)
	})

	it('ignores a city that is already selected', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleCityAdd(MOCK_CITIES.TOKYO)
		})
		act(() => {
			result.current.handleCityAdd({ ...MOCK_CITIES.TOKYO })
		})

		expect(result.current.formData.cities.value).toHaveLength(1)
	})

	const TOKYO_FALLBACK = {
		...MOCK_CITIES.TOKYO,
		id: 'om:1850147',
		region: 'Tokyo',
	}

	it.each([
		[
			'drops the same city from the other search service',
			MOCK_CITIES.TOKYO,
			TOKYO_FALLBACK,
			1,
		],
		[
			'drops a city a legacy city id already names',
			MOCK_LEGACY_CITIES.TOKYO.id,
			TOKYO_FALLBACK,
			1,
		],
		[
			'drops the same city in other letter case',
			TOKYO_FALLBACK,
			{ ...TOKYO_FALLBACK, id: 'R1', city: 'TOKYO', region: 'tokyo' },
			1,
		],
		[
			'keeps a city of the same name in another region',
			TOKYO_FALLBACK,
			{ ...TOKYO_FALLBACK, id: 'om:1', region: 'Gunma' },
			2,
		],
		[
			'keeps a city of the same name in another country',
			MOCK_CITIES.TOKYO,
			{
				...TOKYO_FALLBACK,
				id: 'om:2085290',
				country: 'Papua New Guinea',
			},
			2,
		],
	])('%s', (_, existing, added, expected) => {
		const { result } = renderHook(() =>
			useTravellerRegistration({ cities: [existing] }),
		)

		act(() => {
			result.current.handleCityAdd(added)
		})

		expect(result.current.formData.cities.value).toHaveLength(expected)
	})

	it('removes a city by id and flags the field when none remain', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleCityAdd(MOCK_CITIES.TOKYO)
		})
		act(() => {
			result.current.handleCityAdd(MOCK_CITIES.PRAGUE)
		})
		act(() => {
			result.current.handleCityRemove(MOCK_CITIES.TOKYO.id)
		})

		expect(result.current.formData.cities.value).toEqual([
			MOCK_CITIES.PRAGUE,
		])

		act(() => {
			result.current.handleCityRemove(MOCK_CITIES.PRAGUE.id)
		})

		expect(result.current.formData.cities.isValid).toBe(false)
		expect(result.current.formData.cities.message).toBe(
			VALIDATION_MESSAGES.CITIES_REQUIRED,
		)
	})

	describe('the city limit', () => {
		const cityAt = (index) => ({
			...MOCK_CITIES.TOKYO,
			id: `city-${index}`,
			city: `City ${index + 1}`,
		})
		const maxCities = Array.from(
			{ length: TRIP_LIMITS.MAX_CITIES },
			(_, index) => cityAt(index),
		)
		const tooMany = VALIDATION_MESSAGES.CITIES_TOO_MANY(
			TRIP_LIMITS.MAX_CITIES,
		)

		it('keeps the list at the limit and says why when one more is added', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			maxCities.forEach((city) => {
				act(() => {
					result.current.handleCityAdd(city)
				})
			})
			act(() => {
				result.current.handleCityAdd(cityAt(TRIP_LIMITS.MAX_CITIES))
			})

			expect(result.current.formData.cities.value).toEqual(maxCities)
			expect(result.current.formData.cities.isValid).toBe(false)
			expect(result.current.formData.cities.message).toBe(tooMany)

			act(() => {
				result.current.handleCityRemove(maxCities[0].id)
			})

			expect(result.current.formData.cities.isValid).toBe(true)
			expect(result.current.formData.cities.message).toBe('')
		})

		it('refuses to submit an older trip with more cities than the limit', () => {
			const { result } = renderHook(() =>
				useTravellerRegistration({
					...MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
					lastName: MOCK_USER.LAST_NAME,
					cities: [...maxCities, cityAt(TRIP_LIMITS.MAX_CITIES)],
				}),
			)
			const onSuccess = vi.fn()

			act(() => {
				result.current.submitHandler(onSuccess)({
					preventDefault: vi.fn(),
				})
			})

			expect(onSuccess).not.toHaveBeenCalled()
			expect(result.current.formData.cities.message).toBe(tooMany)
		})
	})

	it('should prevent default on form submission', () => {
		const { result } = renderHook(() => useTravellerRegistration())
		const mockEvent = {
			preventDefault: vi.fn(),
		}
		const mockOnSuccess = vi.fn()

		act(() => {
			// submitHandler is curried: submitHandler(onSuccess)(event)
			result.current.submitHandler(mockOnSuccess)(mockEvent)
		})

		expect(mockEvent.preventDefault).toHaveBeenCalledTimes(1)
	})

	it('should invalidate form when fields are empty on submit', () => {
		const { result } = renderHook(() => useTravellerRegistration())
		const mockEvent = { preventDefault: vi.fn() }
		const mockOnSuccess = vi.fn()

		act(() => {
			result.current.submitHandler(mockOnSuccess)(mockEvent)
		})

		expect(result.current.formData.firstName.isValid).toBe(false)
		expect(result.current.formData.firstName.message).toBe(
			VALIDATION_MESSAGES.FIRST_NAME_REQUIRED,
		)
		expect(result.current.formData.lastName.isValid).toBe(false)
		expect(result.current.formData.title).toMatchObject({
			isValid: false,
			message: VALIDATION_MESSAGES.TITLE_REQUIRED,
		})
		expect(result.current.formData.tripDescription.isValid).toBe(false)
		expect(result.current.formData.tripDescription.message).toBe(
			VALIDATION_MESSAGES.TRIP_DESCRIPTION_REQUIRED,
		)
		expect(result.current.formData.tripStart.message).toBe(
			VALIDATION_MESSAGES.TRIP_START_REQUIRED,
		)
		expect(result.current.formData.tripEnd.message).toBe(
			VALIDATION_MESSAGES.TRIP_END_REQUIRED,
		)
		expect(result.current.formData.cities.isValid).toBe(false)
		expect(mockOnSuccess).not.toHaveBeenCalled()
	})

	it('should validate successfully and call onSuccess with data', () => {
		const { result } = renderHook(() => useTravellerRegistration())
		const mockEvent = { preventDefault: vi.fn() }
		const mockOnSuccess = vi.fn()
		const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

		const { firstName, title, tripDescription, tripStart, tripEnd } =
			MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE
		const lastName = MOCK_USER.LAST_NAME

		act(() => {
			result.current.handleInputChange({
				target: { id: 'firstName', value: firstName },
			})
			result.current.handleInputChange({
				target: { id: 'lastName', value: lastName },
			})
			result.current.handleInputChange({
				target: { id: 'title', value: title },
			})
			result.current.handleInputChange({
				target: { id: 'tripDescription', value: tripDescription },
			})
			result.current.handleInputChange({
				target: { id: 'tripStart', value: tripStart },
			})
			result.current.handleInputChange({
				target: { id: 'tripEnd', value: tripEnd },
			})
			result.current.handleCityAdd(MOCK_CITIES.TOKYO)
		})

		act(() => {
			result.current.submitHandler(mockOnSuccess)(mockEvent)
		})

		expect(result.current.formData.firstName.isValid).toBe(true)
		expect(mockOnSuccess).toHaveBeenCalledWith({
			firstName,
			lastName,
			title,
			tripDescription,
			tripStart,
			tripEnd,
			cities: [MOCK_CITIES.TOKYO],
			whoWith: null,
			tripKinds: [],
			budget: null,
			homeCountry: null,
			languages: [],
			files: [],
		})

		consoleSpy.mockRestore()
	})

	it('refuses a title of only spaces on submit', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleInputChange({
				target: { id: 'title', value: '   ' },
			})
		})
		act(() => {
			result.current.submitHandler(vi.fn())({ preventDefault: vi.fn() })
		})

		expect(result.current.formData.title).toMatchObject({
			isValid: false,
			message: VALIDATION_MESSAGES.TITLE_REQUIRED,
		})
	})

	it('raises no error while typing, or when an empty or blank field is left', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.handleInputChange({
				target: { id: 'firstName', value: '' },
			})
		})
		expect(result.current.formData.firstName.isValid).toBe(true)

		act(() => {
			result.current.handleInputBlur({
				target: { id: 'firstName', value: '   ' },
			})
		})
		expect(result.current.formData.firstName.isValid).toBe(true)
	})

	it('reports empty required fields, cities included, on submit', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.submitHandler(vi.fn())({ preventDefault: vi.fn() })
		})

		expect(result.current.formData.firstName).toMatchObject({
			isValid: false,
			message: VALIDATION_MESSAGES.FIRST_NAME_REQUIRED,
		})
		expect(result.current.formData.cities).toMatchObject({
			isValid: false,
			message: VALIDATION_MESSAGES.CITIES_REQUIRED,
		})
	})

	it('clears an error as the user types the fix', () => {
		const { result } = renderHook(() => useTravellerRegistration())

		act(() => {
			result.current.submitHandler(vi.fn())({ preventDefault: vi.fn() })
		})
		expect(result.current.formData.firstName.isValid).toBe(false)

		act(() => {
			result.current.handleInputChange({
				target: {
					id: 'firstName',
					value: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
				},
			})
		})

		expect(result.current.formData.firstName).toMatchObject({
			isValid: true,
			message: '',
		})
	})

	describe('trip tags', () => {
		it('starts from the trip being edited, or empty', () => {
			const { result: edited } = renderHook(() =>
				useTravellerRegistration({ ...MOCK_TRIP_TAGS }),
			)
			const { result: blank } = renderHook(() =>
				useTravellerRegistration(),
			)

			expect(edited.current.tripTagValues).toEqual(MOCK_TRIP_TAGS)
			expect(blank.current.tripTagValues).toEqual({
				whoWith: null,
				tripKinds: [],
				budget: null,
			})
		})

		it('submits what was picked, and never blocks a submit', () => {
			const { result } = renderHook(() =>
				useTravellerRegistration({
					...MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
					lastName: MOCK_USER.LAST_NAME,
					cities: [MOCK_CITIES.TOKYO],
				}),
			)
			const onSuccess = vi.fn()

			act(() => {
				result.current.handleTripTagsChange(
					'whoWith',
					TRIP_TAGS.SOLO.id,
				)
				result.current.handleTripTagsChange('tripKinds', [
					TRIP_TAGS.HIKING.id,
				])
			})
			act(() => {
				result.current.submitHandler(onSuccess)({
					preventDefault: vi.fn(),
				})
			})

			expect(onSuccess).toHaveBeenCalledWith(
				expect.objectContaining({
					whoWith: TRIP_TAGS.SOLO.id,
					tripKinds: [TRIP_TAGS.HIKING.id],
					budget: null,
				}),
			)
		})
	})

	describe('Home country and languages', () => {
		it('starts from the trip being edited, or empty', () => {
			const { result: edited } = renderHook(() =>
				useTravellerRegistration({ ...MOCK_TRAVELLER_PROFILE }),
			)
			const { result: blank } = renderHook(() =>
				useTravellerRegistration(),
			)

			expect(edited.current.profileValues).toEqual(MOCK_TRAVELLER_PROFILE)
			expect(blank.current.profileValues).toEqual({
				homeCountry: null,
				languages: [],
			})
		})

		it('submits what was picked', () => {
			const { result } = renderHook(() =>
				useTravellerRegistration({
					...MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
					lastName: MOCK_USER.LAST_NAME,
					cities: [MOCK_CITIES.TOKYO],
				}),
			)
			const onSuccess = vi.fn()

			act(() => {
				result.current.handleProfileChange(
					'homeCountry',
					MOCK_TRAVELLER_PROFILE.homeCountry,
				)
				result.current.handleProfileChange(
					'languages',
					MOCK_TRAVELLER_PROFILE.languages,
				)
			})
			act(() => {
				result.current.submitHandler(onSuccess)({
					preventDefault: vi.fn(),
				})
			})

			expect(onSuccess).toHaveBeenCalledWith(
				expect.objectContaining(MOCK_TRAVELLER_PROFILE),
			)
		})
	})

	it('submits the files reported by the uploader', () => {
		const { result } = renderHook(() => useTravellerRegistration())
		const files = [{ id: 'a', name: 'a.png', file: {} }]
		const onSuccess = vi.fn()

		act(() => {
			result.current.handleInputChange({
				target: { id: 'firstName', value: MOCK_PEOPLE.ADA.FIRST_NAME },
			})
			result.current.handleInputChange({
				target: { id: 'lastName', value: MOCK_PEOPLE.ADA.LAST_NAME },
			})
			result.current.handleInputChange({
				target: { id: 'title', value: MOCK_TRIP_TEXT.TITLE },
			})
			result.current.handleInputChange({
				target: { id: 'tripDescription', value: 'Hi' },
			})
			result.current.handleInputChange({
				target: { id: 'tripStart', value: MOCK_TRIP_DATES.START },
			})
			result.current.handleInputChange({
				target: { id: 'tripEnd', value: '2025-03-14' },
			})
			result.current.handleCityAdd(MOCK_CITIES.TOKYO)
			result.current.handleFilesUpdated(files)
		})
		act(() => {
			result.current.submitHandler(onSuccess)({ preventDefault: vi.fn() })
		})

		expect(onSuccess).toHaveBeenCalledWith(
			expect.objectContaining({ files }),
		)
	})

	describe('trip dates', () => {
		// A date is checked once it is chosen and the field is left
		const change = (result, id, value) =>
			act(() => {
				result.current.handleInputBlur({ target: { id, value } })
			})

		beforeEach(() => {
			vi.useFakeTimers({ toFake: ['Date'] })
			vi.setSystemTime(new Date(2026, 10, 11, 12, 0))
		})
		afterEach(() => vi.useRealTimers())

		it('accepts a start and an end on or after it, up to today', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2026-11-04')
			change(result, 'tripEnd', '2026-11-11')

			expect(result.current.formData.tripStart.isValid).toBe(true)
			expect(result.current.formData.tripEnd.isValid).toBe(true)
		})

		it('accepts a day trip, with the same date twice', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2025-06-14')
			change(result, 'tripEnd', '2025-06-14')

			expect(result.current.formData.tripEnd.isValid).toBe(true)
		})

		it('flags an end date before the start date on the end date', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', MOCK_TRIP_DATES.END)
			change(result, 'tripEnd', MOCK_TRIP_DATES.START)

			expect(result.current.formData.tripStart.isValid).toBe(true)
			expect(result.current.formData.tripEnd.message).toBe(
				VALIDATION_MESSAGES.TRIP_END_BEFORE_START,
			)
		})

		it('rechecks the end date when the start date changes', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', MOCK_TRIP_DATES.END)
			change(result, 'tripEnd', MOCK_TRIP_DATES.START)
			change(result, 'tripStart', '2025-03-10')

			expect(result.current.formData.tripEnd.isValid).toBe(true)
		})

		it('leaves an untouched end date quiet when the start date is set', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2025-03-10')

			expect(result.current.formData.tripEnd).toEqual({
				value: '',
				message: '',
				isValid: true,
			})
		})

		describe('the end date following the start date', () => {
			const pick = (result, id, value) =>
				act(() => {
					result.current.handleInputChange({ target: { id, value } })
				})

			it('fills an empty end date with the start date', () => {
				const { result } = renderHook(() => useTravellerRegistration())

				pick(result, 'tripStart', '2025-03-10')

				expect(result.current.formData.tripEnd).toEqual({
					value: '2025-03-10',
					message: '',
					isValid: true,
				})
			})

			it('keeps following while the start date is typed digit by digit', () => {
				const { result } = renderHook(() => useTravellerRegistration())

				pick(result, 'tripStart', '0002-03-10')
				pick(result, 'tripStart', '2025-03-10')

				expect(result.current.formData.tripEnd.value).toBe('2025-03-10')
			})

			it('never overwrites an end date the traveller set', () => {
				const { result } = renderHook(() => useTravellerRegistration())

				pick(result, 'tripEnd', MOCK_TRIP_DATES.END)
				pick(result, 'tripStart', '2025-03-10')

				expect(result.current.formData.tripEnd.value).toBe(
					MOCK_TRIP_DATES.END,
				)
			})

			it('never overwrites the saved end date of a trip being edited', () => {
				const { result } = renderHook(() =>
					useTravellerRegistration({
						tripStart: MOCK_TRIP_DATES.START,
						tripEnd: MOCK_TRIP_DATES.END,
					}),
				)

				pick(result, 'tripStart', '2025-03-10')

				expect(result.current.formData.tripEnd.value).toBe(
					MOCK_TRIP_DATES.END,
				)
			})

			it('leaves the end date alone when the start date is cleared', () => {
				const { result } = renderHook(() => useTravellerRegistration())

				pick(result, 'tripStart', '2025-03-10')
				pick(result, 'tripStart', '')

				expect(result.current.formData.tripEnd.value).toBe('2025-03-10')
			})
		})

		it('refuses a date after today', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2026-11-12')
			change(result, 'tripEnd', '2026-11-20')

			expect(result.current.formData.tripStart.message).toBe(
				VALIDATION_MESSAGES.TRIP_DATE_IN_FUTURE,
			)
			expect(result.current.formData.tripEnd.message).toBe(
				VALIDATION_MESSAGES.TRIP_DATE_IN_FUTURE,
			)
		})

		it('does not also flag the end date when only the start date is in the future', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripEnd', '2025-03-10')
			change(result, 'tripStart', '2026-12-01')

			expect(result.current.formData.tripStart.message).toBe(
				VALIDATION_MESSAGES.TRIP_DATE_IN_FUTURE,
			)
			expect(result.current.formData.tripEnd.isValid).toBe(true)
		})

		it('refuses a trip longer than 366 days', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2024-01-01')
			change(result, 'tripEnd', '2024-12-31')
			expect(result.current.formData.tripEnd.isValid).toBe(true)

			change(result, 'tripEnd', '2025-01-01')
			expect(result.current.formData.tripEnd.message).toBe(
				VALIDATION_MESSAGES.TRIP_TOO_LONG(366),
			)
		})

		it('treats a malformed date as missing, and leaves a cleared one for submit', () => {
			const { result } = renderHook(() => useTravellerRegistration())

			change(result, 'tripStart', '2025-02-30')
			change(result, 'tripEnd', '')

			expect(result.current.formData.tripStart.message).toBe(
				VALIDATION_MESSAGES.TRIP_START_REQUIRED,
			)
			expect(result.current.formData.tripEnd.isValid).toBe(true)
		})
	})
})
