import { useCallback, useState } from 'react'

import { TRIP_LIMITS, VALIDATION_MESSAGES } from '@/constants/validation'
import {
	TRAVELLER_REGISTRATION_FIELDS,
	TRIP_DATES_CONFIG,
} from '@/constants/travellers'

import { formatCity, getCityId } from '@/utils/formatCity'
import { getProfileValues } from '@/utils/travellerProfile'
import { getTripTagValues } from '@/utils/tripTags'
import { getTripLength, parseIsoDate, toIsoDate } from '@/utils/tripDates'

const VALID = { isValid: true, message: '' }
const invalid = (message) => ({ isValid: false, message })

const validateTripDate = (value, requiredMessage, today) => {
	if (!parseIsoDate(value)) return invalid(requiredMessage)
	// ISO dates compare correctly as text
	if (value > today) return invalid(VALIDATION_MESSAGES.TRIP_DATE_IN_FUTURE)
	return VALID
}

const validateTripEnd = (tripEnd, tripStart, today) => {
	const endState = validateTripDate(
		tripEnd,
		VALIDATION_MESSAGES.TRIP_END_REQUIRED,
		today,
	)
	// The order is only worth checking against a start date that is itself valid, or one mistake shows two errors
	if (!endState.isValid || !parseIsoDate(tripStart) || tripStart > today) {
		return endState
	}

	const days = getTripLength(tripStart, tripEnd)
	if (!days) return invalid(VALIDATION_MESSAGES.TRIP_END_BEFORE_START)
	if (days > TRIP_DATES_CONFIG.MAX_DAYS) {
		return invalid(
			VALIDATION_MESSAGES.TRIP_TOO_LONG(TRIP_DATES_CONFIG.MAX_DAYS),
		)
	}
	return VALID
}

const field = (value) => ({ value, message: '', isValid: true })

const sameText = (a = '', b = '') =>
	a.localeCompare(b, 'en-GB', { sensitivity: 'base' }) === 0

// Photon and Open-Meteo give the same city different ids, so a city also matches by name and country; an empty region matches any
const isSameCity = (existing, city) => {
	if (getCityId(existing) === city.id) return true
	// A legacy city is only an id, so it matches by its label ("Tokyo, Japan")
	if (typeof existing === 'string') {
		return sameText(formatCity(existing), formatCity(city))
	}
	return (
		sameText(existing.city, city.city) &&
		sameText(existing.country, city.country) &&
		(!existing.region ||
			!city.region ||
			sameText(existing.region, city.region))
	)
}

const useTravellerRegistration = (initialTraveller = null) => {
	const {
		FIRST_NAME,
		LAST_NAME,
		TITLE,
		TRIP_DESCRIPTION,
		TRIP_START,
		TRIP_END,
		CITIES,
		FILES,
	} = TRAVELLER_REGISTRATION_FIELDS

	const [formData, setFormData] = useState(() => ({
		[FIRST_NAME]: field(initialTraveller?.firstName ?? ''),
		[LAST_NAME]: field(initialTraveller?.lastName ?? ''),
		[TITLE]: field(initialTraveller?.title ?? ''),
		[TRIP_DESCRIPTION]: field(initialTraveller?.tripDescription ?? ''),
		[TRIP_START]: field(initialTraveller?.tripStart ?? ''),
		[TRIP_END]: field(initialTraveller?.tripEnd ?? ''),
		[CITIES]: field(initialTraveller?.cities ?? []),
	}))
	const [files, setFiles] = useState([])
	// Optional and never an error, so it is kept apart from the validated fields
	const [tripTagValues, setTripTagValues] = useState(() =>
		getTripTagValues(initialTraveller ?? {}),
	)
	const [profileValues, setProfileValues] = useState(() =>
		getProfileValues(initialTraveller ?? {}),
	)
	// The end date follows the start date until the traveller sets it, so typing a year digit by digit still lands
	const [isEndSet, setIsEndSet] = useState(Boolean(initialTraveller?.tripEnd))

	const handleTripTagsChange = useCallback((field, value) => {
		setTripTagValues((current) => ({ ...current, [field]: value }))
	}, [])

	const handleProfileChange = useCallback((field, value) => {
		setProfileValues((current) => ({ ...current, [field]: value }))
	}, [])

	const handleFilesUpdated = useCallback((updatedFiles) => {
		setFiles(updatedFiles)
	}, [])

	const validateField = (id, value, data = formData) => {
		const today = toIsoDate(new Date())

		if (id === TRIP_START) {
			return validateTripDate(
				value,
				VALIDATION_MESSAGES.TRIP_START_REQUIRED,
				today,
			)
		}

		if (id === TRIP_END) {
			return validateTripEnd(value, data[TRIP_START].value, today)
		}

		if (id === FIRST_NAME && value.trim() === '') {
			return {
				isValid: false,
				message: VALIDATION_MESSAGES.FIRST_NAME_REQUIRED,
			}
		}

		if (id === LAST_NAME && value.trim() === '') {
			return {
				isValid: false,
				message: VALIDATION_MESSAGES.LAST_NAME_REQUIRED,
			}
		}

		if (id === TITLE && value.trim() === '') {
			return {
				isValid: false,
				message: VALIDATION_MESSAGES.TITLE_REQUIRED,
			}
		}

		if (id === TRIP_DESCRIPTION && value.trim() === '') {
			return {
				isValid: false,
				message: VALIDATION_MESSAGES.TRIP_DESCRIPTION_REQUIRED,
			}
		}

		if (id === CITIES && value.length === 0) {
			return {
				isValid: false,
				message: VALIDATION_MESSAGES.CITIES_REQUIRED,
			}
		}

		// An older trip can hold more than the rules now accept, so it must lose some before it saves
		if (id === CITIES && value.length > TRIP_LIMITS.MAX_CITIES) {
			return invalid(
				VALIDATION_MESSAGES.CITIES_TOO_MANY(TRIP_LIMITS.MAX_CITIES),
			)
		}

		return {
			isValid: true,
			message: '',
		}
	}

	const applyField = (prev, id, value) => {
		const next = {
			...prev,
			[id]: { ...prev[id], value, ...validateField(id, value, prev) },
		}

		// A new start date can make or clear an end-date error, but an untouched end date stays quiet
		if (id === TRIP_START && prev[TRIP_END].value) {
			next[TRIP_END] = {
				...prev[TRIP_END],
				...validateField(TRIP_END, prev[TRIP_END].value, next),
			}
		}

		return next
	}

	// Typing never raises a new error; it only clears or updates one the field already shows
	const changeField = (prev, id, value) =>
		prev[id].isValid
			? { ...prev, [id]: { ...prev[id], value } }
			: applyField(prev, id, value)

	const handleInputChange = (e) => {
		const { id, value } = e.target

		if (id === TRIP_END) setIsEndSet(true)
		const endFollows = id === TRIP_START && !isEndSet && parseIsoDate(value)

		setFormData((prev) => {
			const next = changeField(prev, id, value)
			return endFollows ? changeField(next, TRIP_END, value) : next
		})
	}

	// Leaving an empty field raises nothing: required fields are reported on submit, so tabbing or clicking past one stays quiet
	const handleInputBlur = (e) => {
		const { id, value } = e.target
		if (!value.trim()) return

		setFormData((prev) => applyField(prev, id, value))
	}

	const updateCities = (getNextCities) => {
		setFormData((prev) => {
			const current = prev[CITIES].value
			const nextCities = getNextCities(current)
			// Adding past the limit keeps the list and says why, as the rules would refuse the whole trip
			const isAddPastLimit =
				nextCities.length > current.length &&
				nextCities.length > TRIP_LIMITS.MAX_CITIES
			const newCities = isAddPastLimit ? current : nextCities
			const { isValid, message } = isAddPastLimit
				? invalid(
						VALIDATION_MESSAGES.CITIES_TOO_MANY(
							TRIP_LIMITS.MAX_CITIES,
						),
					)
				: validateField(CITIES, newCities, prev)

			return {
				...prev,
				[CITIES]: {
					...prev[CITIES],
					value: newCities,
					isValid,
					message,
				},
			}
		})
	}

	const handleCityAdd = (city) => {
		updateCities((cities) =>
			cities.some((existing) => isSameCity(existing, city))
				? cities
				: [...cities, city],
		)
	}

	const handleCityRemove = (cityId) => {
		updateCities((cities) =>
			cities.filter((city) => getCityId(city) !== cityId),
		)
	}

	const validateForm = () => {
		let isFormValid = true
		const newFormData = { ...formData }

		Object.keys(newFormData).forEach((key) => {
			const { value } = newFormData[key]
			const { isValid, message } = validateField(key, value, formData)

			if (!isValid) isFormValid = false
			// A valid field still takes the result, so a city-limit notice left from adding goes
			newFormData[key] = { ...newFormData[key], isValid, message }
		})

		setFormData(newFormData)
		return { isValid: isFormValid, data: newFormData }
	}

	const submitHandler =
		(onSubmitSuccess, { isExtraValid = true, onInvalid } = {}) =>
		(e) => {
			e.preventDefault()

			const { isValid, data } = validateForm()
			if (!isValid || !isExtraValid) {
				onInvalid?.(data)
				return
			}

			const dataToSubmit = {
				[FIRST_NAME]: formData[FIRST_NAME].value,
				[LAST_NAME]: formData[LAST_NAME].value,
				[TITLE]: formData[TITLE].value,
				[TRIP_DESCRIPTION]: formData[TRIP_DESCRIPTION].value,
				[TRIP_START]: formData[TRIP_START].value,
				[TRIP_END]: formData[TRIP_END].value,
				[CITIES]: formData[CITIES].value,
				...tripTagValues,
				...profileValues,
				[FILES]: files,
			}

			if (onSubmitSuccess) {
				onSubmitSuccess(dataToSubmit)
			}
		}

	return {
		formData,
		files,
		tripTagValues,
		profileValues,
		handleInputChange,
		handleInputBlur,
		handleCityAdd,
		handleCityRemove,
		handleFilesUpdated,
		handleTripTagsChange,
		handleProfileChange,
		submitHandler,
	}
}

export default useTravellerRegistration
