import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'

import {
	CITY_SEARCH_STATUS,
	TRIP_PHOTOS_CONFIG,
	TRAVELLER_REGISTRATION_FIELDS,
	TRAVELLER_REGISTRATION_IDS,
	TRAVELLER_REGISTRATION_TEXT,
	TRIP_DATES_CONFIG,
	TRAVELLER_ITEM_CONFIG,
} from '@/constants/travellers'
import { TRAVELLER_REGISTRATION_FORM } from '@/constants/test'
import { COLUMNS_MEDIA_QUERY, GLOBAL, PAGE_LAYOUT } from '@/constants/ui'
import { TRIP_LIMITS, VALIDATION_MESSAGES } from '@/constants/validation'

import Input from '@/components/ui/form/input/Input'
import Textarea from '@/components/ui/form/textarea/Textarea'
import Combobox from '@/components/ui/form/combobox/Combobox'
import BaseButton from '@/components/ui/button/BaseButton'
import LoadingAnnouncement from '@/components/ui/loading-announcement/LoadingAnnouncement'
import ErrorSummary from '@/components/ui/form/error-summary/ErrorSummary'
import RequiredLegend from '@/components/ui/form/required-legend/RequiredLegend'
import ErrorMessage from '@/components/ui/error-message/ErrorMessage'
import RemovablePill from '@/components/ui/removable-pill/RemovablePill'
import AddFile from '@/components/forms/file-uploader/AddFile'
import TripPhotos from '@/components/forms/trip-photos/TripPhotos'
import PhotoReorder from '@/components/forms/photo-reorder/PhotoReorder'
import TripTagFields from '@/components/forms/trip-tag-fields/TripTagFields'
import TravellerProfileFields from '@/components/forms/traveller-profile-fields/TravellerProfileFields'

import { renderVisuallyHiddenError } from '@/utils/form/errorUtils'
import { cn } from '@/utils/cn'
import { formatCity, getCityId } from '@/utils/formatCity'
import { getProfileValues } from '@/utils/travellerProfile'
import { getTripTagValues } from '@/utils/tripTags'
import { formatTripDays, getTripLength, toIsoDate } from '@/utils/tripDates'
import {
	applyOrder,
	photoNameOf,
	resolveCityId,
	toTripPhotos,
	withoutExtension,
} from '@/utils/tripPhotos'
import {
	fieldErrorClasses,
	helpTextClasses,
	labelClasses,
	requiredMarkClasses,
} from '@/components/ui/form/fieldClasses'
import useTravellerRegistration from './hooks/useTravellerRegistration'
import useCitySearch from '@/components/forms/traveller-registration/hooks/useCitySearch'

const {
	TRIP_DATES_HINT: TRIP_DATES_HINT_ID,
	PHOTOS_HELP: PHOTOS_HELP_ID,
	PHOTOS_ERROR: PHOTOS_ERROR_ID,
} = TRAVELLER_REGISTRATION_IDS
const DATA_CY = TRAVELLER_REGISTRATION_FORM

const TravellerRegistrationForm = ({
	isLoading = false,
	onSubmit,
	initialTraveller = null,
	title = TRAVELLER_REGISTRATION_TEXT.FORM_TITLE,
	submitLabel = TRAVELLER_REGISTRATION_TEXT.SUBMIT_LABEL,
	actions = null,
	backLink = null,
	focusPhotos = false,
	onDirtyChange,
}) => {
	const isEditing = Boolean(initialTraveller)
	const photos = useMemo(
		() => toTripPhotos(initialTraveller ?? {}),
		[initialTraveller],
	)
	const [removedUrls, setRemovedUrls] = useState([])
	const [alts, setAlts] = useState(() =>
		Object.fromEntries(photos.map(({ url, alt }) => [url, alt])),
	)
	// A city pick per photo: saved ones by url, new ones by file id
	const [photoCities, setPhotoCities] = useState(() =>
		Object.fromEntries(
			photos
				.filter(({ cityId }) => cityId)
				.map(({ url, cityId }) => [url, cityId]),
		),
	)
	const [photosError, setPhotosError] = useState('')
	// The keys of every photo in the chosen order, saved (by url) and new (by file id); unlisted ones follow in their own order
	const [photoOrder, setPhotoOrder] = useState([])
	const [isOrderChanged, setIsOrderChanged] = useState(false)
	const [summary, setSummary] = useState({ errors: [], focusKey: 0 })
	const photosRef = useRef(null)

	// "Add photos" lands here, so the uploader takes focus once the form is drawn
	useEffect(() => {
		if (!focusPhotos || !photosRef.current) return
		const isStacked = !window.matchMedia?.(COLUMNS_MEDIA_QUERY).matches
		if (isStacked) photosRef.current.scrollIntoView?.()
		// A phone's Photos card can be taller than the screen: scrolling down to the uploader would put the card's heading back under the header
		photosRef.current
			.querySelector('input[type="file"]')
			?.focus({ preventScroll: isStacked })
	}, [focusPhotos])

	const {
		formData,
		files,
		tripTagValues,
		profileValues,
		handleInputChange,
		handleInputBlur,
		handleCityAdd,
		handleCityRemove: removeTripCity,
		handleFilesUpdated: onFilesUpdated,
		handleTripTagsChange,
		handleProfileChange,
		submitHandler,
	} = useTravellerRegistration(initialTraveller)

	const tripCities = formData[TRAVELLER_REGISTRATION_FIELDS.CITIES].value
	const tripCityIds = tripCities.map(getCityId)

	// A city taken off the trip is cleared on its photos, and stays cleared if it is added again
	const handleCityRemove = (cityId) => {
		setPhotoCities((current) =>
			Object.fromEntries(
				Object.entries(current).filter(
					([, picked]) => picked !== cityId,
				),
			),
		)
		removeTripCity(cityId)
	}

	const cityFor = (key) => resolveCityId(photoCities[key], tripCityIds)
	const handleCityChange = (key, cityId) =>
		setPhotoCities((current) => ({ ...current, [key]: cityId }))

	// City search uses Photon (OpenStreetMap data, ODbL), then Open-Meteo (GeoNames data, CC BY 4.0) if Photon fails; the credits are on the privacy page
	const [cityQuery, setCityQuery] = useState('')
	const { results: cityResults, status: citySearchStatus } =
		useCitySearch(cityQuery)
	const { CITY_SEARCH_TEXT } = GLOBAL

	const citySearchMessage = {
		[CITY_SEARCH_STATUS.IDLE]: '',
		[CITY_SEARCH_STATUS.LOADING]: CITY_SEARCH_TEXT.LOADING,
		[CITY_SEARCH_STATUS.ERROR]: CITY_SEARCH_TEXT.ERROR,
		[CITY_SEARCH_STATUS.SUCCESS]: cityResults.length
			? CITY_SEARCH_TEXT.RESULTS(cityResults.length)
			: CITY_SEARCH_TEXT.NO_RESULTS,
	}[citySearchStatus]

	const cityOptions = cityResults.map((city) => ({
		id: city.id,
		label: formatCity(city, { withRegion: true }),
		city,
	}))

	const photoCityOptions =
		tripCityIds.length > 1
			? tripCities.map((city) => ({
					value: getCityId(city),
					label: formatCity(city),
				}))
			: []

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

	const fieldConfig = {
		[FIRST_NAME]: {
			label: TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			testId: DATA_CY.FIRST_NAME_INPUT,
			autoComplete: 'given-name',
			maxLength: TRIP_LIMITS.NAME_MAX_LENGTH,
		},
		[LAST_NAME]: {
			label: TRAVELLER_REGISTRATION_TEXT.LAST_NAME_LABEL,
			testId: DATA_CY.LAST_NAME_INPUT,
			autoComplete: 'family-name',
			maxLength: TRIP_LIMITS.NAME_MAX_LENGTH,
		},
		[TITLE]: {
			label: TRAVELLER_REGISTRATION_TEXT.TITLE_LABEL,
			testId: DATA_CY.TITLE_INPUT,
			helpText: TRAVELLER_REGISTRATION_TEXT.TITLE_HELP,
			maxLength: TRIP_LIMITS.TITLE_MAX_LENGTH,
		},
		[TRIP_DESCRIPTION]: {
			label: TRAVELLER_REGISTRATION_TEXT.TRIP_DESCRIPTION_LABEL,
			testId: DATA_CY.TRIP_DESCRIPTION_INPUT,
			maxLength: TRIP_LIMITS.TRIP_DESCRIPTION_MAX_LENGTH,
		},
		[TRIP_START]: {
			label: TRIP_DATES_CONFIG.START_LABEL,
			testId: DATA_CY.TRIP_START_INPUT,
		},
		[TRIP_END]: {
			label: TRIP_DATES_CONFIG.END_LABEL,
			testId: DATA_CY.TRIP_END_INPUT,
		},
	}

	const getInputProps = (field) => {
		const config = fieldConfig[field]
		const fieldState = formData[field]

		if (!config || !fieldState) return {}

		return {
			id: field,
			label: config.label,
			value: fieldState.value,
			onChange: handleInputChange,
			onBlur: handleInputBlur,
			isValid: fieldState.isValid,
			message: fieldState.message,
			disabled: isLoading,
			required: true,
			showRequiredMark: true,
			autoComplete: config.autoComplete,
			helpText: config.helpText,
			maxLength: config.maxLength,
			'data-cy': config.testId,
		}
	}

	const today = toIsoDate(new Date())
	const tripDatesValid =
		formData[TRIP_START].isValid && formData[TRIP_END].isValid
	const tripLength =
		tripDatesValid &&
		getTripLength(formData[TRIP_START].value, formData[TRIP_END].value)

	const tripStart = formData[TRIP_START].value
	const tripEnd = formData[TRIP_END].value
	// iOS ignores min and max in its picker, so the end-before-start error stays
	const dateBounds = {
		[TRIP_START]: { max: tripEnd && tripEnd < today ? tripEnd : today },
		[TRIP_END]: { min: tripStart || undefined, max: today },
	}

	const getDateInputProps = (field) => ({
		...getInputProps(field),
		type: 'date',
		...dateBounds[field],
		'aria-describedby': formData[field].isValid
			? TRIP_DATES_HINT_ID
			: `${TRIP_DATES_HINT_ID} ${field}-error`,
	})

	const keptPhotos = photos
		.filter(({ url }) => !removedUrls.includes(url))
		.map((photo) => ({ ...photo, alt: alts[photo.url] ?? '' }))
	const removedPhotos = photos.filter(({ url }) => removedUrls.includes(url))

	const keyOf = ({ key }) => key
	const orderedPhotos = applyOrder(
		[
			...keptPhotos.map((photo, index) => ({
				key: photo.url,
				name:
					photo.alt.trim() ||
					photoNameOf(photo.url) ||
					TRIP_PHOTOS_CONFIG.UNNAMED_PHOTO(index + 1),
				url: photo.url,
				thumbnails: photo.thumbnails,
				isNew: false,
				photo,
			})),
			...files.map((file) => ({
				key: file.id,
				name: file.alt?.trim() || withoutExtension(file.name),
				url: file.url,
				isNew: true,
				photo: file,
			})),
		],
		photoOrder,
		keyOf,
	)

	const initialCityIds = (initialTraveller?.cities ?? []).map(getCityId)
	const initialProfile = getProfileValues(initialTraveller ?? {})
	const isDirty =
		formData[FIRST_NAME].value !== (initialTraveller?.firstName ?? '') ||
		formData[LAST_NAME].value !== (initialTraveller?.lastName ?? '') ||
		formData[TITLE].value !== (initialTraveller?.title ?? '') ||
		formData[TRIP_DESCRIPTION].value !==
			(initialTraveller?.tripDescription ?? '') ||
		formData[TRIP_START].value !== (initialTraveller?.tripStart ?? '') ||
		formData[TRIP_END].value !== (initialTraveller?.tripEnd ?? '') ||
		formData[CITIES].value.map(getCityId).join() !==
			initialCityIds.join() ||
		JSON.stringify(tripTagValues) !==
			JSON.stringify(getTripTagValues(initialTraveller ?? {})) ||
		JSON.stringify(profileValues) !== JSON.stringify(initialProfile) ||
		files.length > 0 ||
		removedUrls.length > 0 ||
		photos.some(({ url, alt }) => (alts[url] ?? '') !== (alt ?? '')) ||
		photos.some(
			({ url, cityId }) =>
				(photoCities[url] ?? null) !== (cityId ?? null),
		) ||
		orderedPhotos.map(keyOf).join() !==
			[
				...keptPhotos.map(({ url }) => url),
				...files.map(({ id }) => id),
			].join()

	useEffect(() => {
		onDirtyChange?.(isDirty)
	}, [isDirty, onDirtyChange])

	const handleApplyOrder = (order) => {
		setPhotoOrder(order)
		setIsOrderChanged(true)
	}

	const handleRemovePhoto = (url) => {
		setRemovedUrls((urls) => [...urls, url])
		setPhotosError('')
		setIsOrderChanged(false)
	}

	const handleUndoPhoto = (url) => {
		setRemovedUrls((urls) => urls.filter((removed) => removed !== url))
		setIsOrderChanged(false)
	}

	const photoCount = keptPhotos.length + files.length
	// Undoing a removed photo can take a trip past the limit the uploader keeps to
	const photosProblem =
		(photoCount === 0 && VALIDATION_MESSAGES.PHOTOS_REQUIRED) ||
		(photoCount > TRIP_LIMITS.MAX_PHOTOS &&
			VALIDATION_MESSAGES.PHOTOS_TOO_MANY(TRIP_LIMITS.MAX_PHOTOS)) ||
		''

	const handleValidSubmit = (data) => {
		setPhotosError('')
		setSummary((current) => ({ ...current, errors: [] }))
		const ordered = orderedPhotos.map(({ key, photo }) => ({
			...photo,
			cityId: cityFor(key),
		}))
		onSubmit(
			isEditing
				? { ...data, photos: ordered, removedPhotos }
				: { ...data, files: ordered },
		)
	}

	// The summary lists what was wrong at the submit, in field order, until the next submit
	const handleInvalidSubmit = (data) => {
		const nextPhotosError = photosProblem
		setPhotosError(nextPhotosError)

		const errors = [
			FIRST_NAME,
			LAST_NAME,
			TITLE,
			TRIP_DESCRIPTION,
			TRIP_START,
			TRIP_END,
			CITIES,
		]
			.filter((field) => !data[field].isValid && data[field].message)
			.map((field) => ({ id: field, message: data[field].message }))
		if (nextPhotosError)
			errors.push({ id: FILES, message: nextPhotosError })

		setSummary(({ focusKey }) => ({ errors, focusKey: focusKey + 1 }))
	}

	const handleFilesUpdated = (updatedFiles) => {
		onFilesUpdated(updatedFiles)
		if (updatedFiles.length) setPhotosError('')
		if (updatedFiles.length !== files.length) setIsOrderChanged(false)
	}

	return (
		<form
			onSubmit={submitHandler(handleValidSubmit, {
				isExtraValid: !photosProblem,
				onInvalid: handleInvalidSubmit,
			})}
			noValidate
			className={PAGE_LAYOUT.PAGE_CARD}
			data-cy={DATA_CY.ROOT}
			aria-busy={isLoading}
			aria-labelledby={TRAVELLER_REGISTRATION_IDS.TITLE}>
			{backLink}
			<h1
				id={TRAVELLER_REGISTRATION_IDS.TITLE}
				className="mt-0 mb-2 text-title font-bold"
				data-cy={DATA_CY.TITLE}>
				{title}
			</h1>
			<RequiredLegend className="mb-4" />
			<ErrorSummary
				errors={summary.errors}
				focusKey={summary.focusKey}
				className="mb-4"
			/>
			<LoadingAnnouncement isLoading={isLoading} />
			{/* Trip details then Photos, each a card from 1024px; the actions come last in reading and tab order */}
			<div className={PAGE_LAYOUT.COLUMNS}>
				<div
					className={PAGE_LAYOUT.SECTION_CARD}
					data-cy={DATA_CY.TRIP_DETAILS}>
					{/* Named at every width, so the outline is the same; one card below 1024px needs no visible heading */}
					<h2 className="sr-only lg:not-sr-only lg:mt-0 lg:mb-2 lg:text-[1.25rem]">
						{TRAVELLER_REGISTRATION_TEXT.TRIP_DETAILS_HEADING}
					</h2>
					<div className="my-2">
						<Input {...getInputProps(FIRST_NAME)} />
						{renderVisuallyHiddenError(
							formData[FIRST_NAME],
							TRAVELLER_REGISTRATION_IDS.FIRST_NAME_ERROR,
							'sr-only',
						)}
					</div>

					<div className="my-2">
						<Input {...getInputProps(LAST_NAME)} />
						{renderVisuallyHiddenError(
							formData[LAST_NAME],
							TRAVELLER_REGISTRATION_IDS.LAST_NAME_ERROR,
							'sr-only',
						)}
					</div>

					<div className="my-2">
						<Input {...getInputProps(TITLE)} />
						{renderVisuallyHiddenError(
							formData[TITLE],
							TRAVELLER_REGISTRATION_IDS.TITLE_ERROR,
							'sr-only',
						)}
					</div>

					<div className="my-2">
						<Textarea
							rows={5}
							{...getInputProps(TRIP_DESCRIPTION)}
						/>
						{renderVisuallyHiddenError(
							formData[TRIP_DESCRIPTION],
							TRAVELLER_REGISTRATION_IDS.TRIP_DESCRIPTION_ERROR,
							'sr-only',
						)}
					</div>

					<fieldset className="mx-0 my-2 min-w-0 border-0 p-0">
						<legend className={labelClasses}>
							{TRIP_DATES_CONFIG.LEGEND}
						</legend>
						{/* One date's error must not push its field below the other's, so each field sits at the foot of its column; minmax(0) keeps the columns equal (iOS's own date field width is reset in tailwind.css). Below 360px two fields side by side cut off the year, so they stack */}
						<div className="grid grid-cols-1 gap-2.5 min-[22.5rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] [&>div]:flex [&>div]:flex-col [&>div>.relative]:mt-auto [&>div>input]:mt-auto">
							<Input {...getDateInputProps(TRIP_START)} />
							<Input {...getDateInputProps(TRIP_END)} />
						</div>
						{/* One live region from the start, so the length is announced when it replaces the hint */}
						<p
							id={TRIP_DATES_HINT_ID}
							role="status"
							className={cn(
								'mt-1 mb-0 text-sm',
								tripLength
									? 'text-accent-text'
									: 'text-text-muted',
							)}
							data-cy={DATA_CY.TRIP_LENGTH}>
							{tripLength
								? formatTripDays(tripLength)
								: TRIP_DATES_CONFIG.HINT}
						</p>
						{renderVisuallyHiddenError(
							formData[TRIP_START],
							TRAVELLER_REGISTRATION_IDS.TRIP_START_ERROR,
							'sr-only',
						)}
						{renderVisuallyHiddenError(
							formData[TRIP_END],
							TRAVELLER_REGISTRATION_IDS.TRIP_END_ERROR,
							'sr-only',
						)}
					</fieldset>

					<div
						className="my-2"
						data-cy={DATA_CY.CITY_SEARCH}>
						<Combobox
							id={CITIES}
							label={CITY_SEARCH_TEXT.LABEL}
							placeholder={CITY_SEARCH_TEXT.PLACEHOLDER}
							value={cityQuery}
							onChange={setCityQuery}
							options={cityOptions}
							onSelect={(option) => handleCityAdd(option.city)}
							statusMessage={citySearchMessage}
							isValid={formData[CITIES].isValid}
							message={formData[CITIES].message}
							disabled={isLoading}
							required
						/>
						{formData[CITIES].value.length > 0 && (
							<ul
								className="mt-3 mb-0 flex list-none flex-wrap gap-2 p-0"
								aria-label={CITY_SEARCH_TEXT.SELECTED_LABEL}>
								{formData[CITIES].value.map((city) => {
									const name = formatCity(city)
									return (
										<RemovablePill
											key={getCityId(city)}
											name={name}
											removeLabel={GLOBAL.REMOVE_CITY_LABEL(
												name,
											)}
											onRemove={() =>
												handleCityRemove(
													getCityId(city),
												)
											}
											disabled={isLoading}
											data-cy={DATA_CY.SELECTED_CITY}
											removeDataCy={
												DATA_CY.SELECTED_CITY_REMOVE
											}
										/>
									)
								})}
							</ul>
						)}
						{renderVisuallyHiddenError(
							formData[CITIES],
							TRAVELLER_REGISTRATION_IDS.CITIES_ERROR,
							'sr-only',
						)}
					</div>

					<TripTagFields
						value={tripTagValues}
						onChange={handleTripTagsChange}
						disabled={isLoading}
						moreFields={
							<TravellerProfileFields
								value={profileValues}
								onChange={handleProfileChange}
								disabled={isLoading}
							/>
						}
						hasMoreValues={Boolean(
							initialProfile.homeCountry ||
							initialProfile.languages.length,
						)}
						className="mt-4"
					/>
				</div>

				<div className="flex flex-col lg:gap-4">
					{/* The card is a wrapper, as a fieldset border would run through its legend */}
					<div
						ref={photosRef}
						id={TRAVELLER_ITEM_CONFIG.PHOTOS_ANCHOR}
						className={PAGE_LAYOUT.SECTION_CARD}
						data-cy={DATA_CY.PHOTOS_SECTION}>
						<fieldset
							data-cy={DATA_CY.PHOTOS}
							className="mx-0 mt-2 mb-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-4 border-0 p-0 lg:my-0 [&>:not(legend,button)]:w-full">
							{/* Floated, so the legend is a flex item and shares its row with Reorder */}
							<legend className="float-left font-bold">
								{TRIP_PHOTOS_CONFIG.LEGEND}{' '}
								<span
									aria-hidden="true"
									className={requiredMarkClasses}>
									*
								</span>
							</legend>
							<PhotoReorder
								photos={orderedPhotos}
								onApply={handleApplyOrder}
								disabled={isLoading}
							/>
							{!isEditing && isOrderChanged && (
								<p
									role="status"
									className="m-0 text-sm text-text-muted">
									{TRIP_PHOTOS_CONFIG.ORDER_CHANGED}
								</p>
							)}
							{/* 8px under the legend, as a rendered legend's margin gave, inside the group's 16px gap */}
							<p
								id={PHOTOS_HELP_ID}
								className={cn(helpTextClasses, '-mt-2 mb-0')}>
								{photoCityOptions.length
									? TRIP_PHOTOS_CONFIG.HELP_WITH_CITY
									: TRIP_PHOTOS_CONFIG.HELP}
							</p>
							{photosError && (
								<ErrorMessage
									id={PHOTOS_ERROR_ID}
									className={cn(fieldErrorClasses, 'm-0')}
									hasIcon
									data-cy={DATA_CY.PHOTOS_ERROR}>
									{photosError}
								</ErrorMessage>
							)}
							{isEditing && (
								<TripPhotos
									photos={applyOrder(
										photos,
										photoOrder,
										({ url }) => url,
									)}
									coverUrl={orderedPhotos[0]?.key}
									statusText={
										isOrderChanged
											? TRIP_PHOTOS_CONFIG.ORDER_CHANGED
											: undefined
									}
									removedUrls={removedUrls}
									newCount={files.length}
									alts={alts}
									cityOptions={photoCityOptions}
									cityIds={photoCities}
									onCityChange={handleCityChange}
									onRemove={handleRemovePhoto}
									onUndo={handleUndoPhoto}
									onAltChange={(url, alt) =>
										setAlts((current) => ({
											...current,
											[url]: alt,
										}))
									}
									disabled={isLoading}
								/>
							)}
							{/* A block wrapper, so the uploader's auto margins centre it rather than shrink it to its text */}
							<div>
								<AddFile
									id={FILES}
									onFilesUpdated={handleFilesUpdated}
									order={photoOrder}
									maxFiles={
										TRIP_LIMITS.MAX_PHOTOS -
										keptPhotos.length
									}
									cityOptions={photoCityOptions}
									cityIds={photoCities}
									onCityChange={handleCityChange}
									isInvalid={Boolean(photosError)}
									describedBy={
										photosError
											? `${PHOTOS_HELP_ID} ${PHOTOS_ERROR_ID}`
											: PHOTOS_HELP_ID
									}
								/>
							</div>
						</fieldset>
					</div>

					<div
						className={cn(
							'flex flex-wrap gap-2 lg:justify-end',
							isEditing && 'justify-end',
						)}
						data-cy={DATA_CY.ACTIONS}>
						{actions}
						<BaseButton
							id={TRAVELLER_REGISTRATION_IDS.REGISTER_BUTTON}
							type="submit"
							data-cy={DATA_CY.REGISTER_BUTTON}
							isDisabled={isLoading}>
							{submitLabel}
						</BaseButton>
					</div>
				</div>
			</div>
		</form>
	)
}

TravellerRegistrationForm.propTypes = {
	isLoading: PropTypes.bool,
	onSubmit: PropTypes.func.isRequired,
	initialTraveller: PropTypes.shape({
		firstName: PropTypes.string,
		lastName: PropTypes.string,
		title: PropTypes.string,
		tripDescription: PropTypes.string,
		tripStart: PropTypes.string,
		tripEnd: PropTypes.string,
		cities: PropTypes.array,
		files: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
		fileDimensions: PropTypes.oneOfType([
			PropTypes.array,
			PropTypes.object,
		]),
		fileThumbnails: PropTypes.oneOfType([
			PropTypes.array,
			PropTypes.object,
		]),
		fileAlts: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
		fileCities: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
		whoWith: PropTypes.string,
		tripKinds: PropTypes.oneOfType([
			PropTypes.arrayOf(PropTypes.string),
			PropTypes.object,
		]),
		budget: PropTypes.string,
		homeCountry: PropTypes.string,
		languages: PropTypes.oneOfType([
			PropTypes.arrayOf(PropTypes.string),
			PropTypes.object,
		]),
	}),
	title: PropTypes.string,
	submitLabel: PropTypes.string,
	actions: PropTypes.node,
	backLink: PropTypes.node,
	focusPhotos: PropTypes.bool,
	onDirtyChange: PropTypes.func,
}

export default TravellerRegistrationForm
