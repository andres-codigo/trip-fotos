import {
	createSlice,
	createAsyncThunk,
	createSelector,
	isAnyOf,
} from '@reduxjs/toolkit'
import { updateProfile } from 'firebase/auth'

import {
	getFirebaseAuth,
	getFirebaseStorage,
} from '@/services/firebase/firebase'

import { TRAVELLERS_ACTION_TYPES } from '@/constants/redux'
import {
	API_DATABASE,
	DATABASE_PATHS,
	API_ERROR_MESSAGE,
	REQUEST_STATUS,
} from '@/constants/api'
import { ERROR_MESSAGES } from '@/constants/errors'
import { STORAGE_CACHE_CONTROL } from '@/constants/firebase'
import { GLOBAL } from '@/constants/ui'

import {
	authActions,
	getSessionToken,
	logout,
	selectUserId,
} from './authenticationSlice'
import { deleteTravellerMessages } from './messagesSlice'

import { databaseRequest } from '@/store/databaseRequest'

import { handleApiError } from '@/utils/errorHandler'
import { measureImage } from '@/utils/measureImage'
import { byNewestTrip, lastInitialOf, toPublicTrip } from '@/utils/publicTrip'
import { thumbnailUrlsOf } from '@/utils/tripPhotos'
import { toStoredProfile } from '@/utils/travellerProfile'
import { toStoredTripTags } from '@/utils/tripTags'

// The database turns a sparse array into an object, so both shapes are read the same way
const thumbnailUrls = (fileThumbnails) =>
	Object.values(fileThumbnails ?? {}).flatMap(thumbnailUrlsOf)

// One multi-path update, so the public summary can never disagree with the trip it comes from
const saveTrip = (updates) =>
	databaseRequest(DATABASE_PATHS.ROOT, {
		method: API_DATABASE.PATCH,
		token: getSessionToken(),
		body: updates,
	})

const shouldUpdate = (state) => {
	const lastFetch = state.lastFetch
	if (!lastFetch) {
		return true
	}
	const currentTimeStamp = new Date().getTime()
	return (currentTimeStamp - lastFetch) / 1000 > 60
}

// Only Register, Edit your trip and the deletes need Storage and compression, so the travellers list loads without them
const loadStorage = async () => {
	const [sdk, storage] = await Promise.all([
		import('firebase/storage'),
		getFirebaseStorage(),
	])
	return { ...sdk, storage }
}

// Best effort: the caller's own error is the one the user needs
const removeUploads = async (uploadedRefs) => {
	if (uploadedRefs.length === 0) return
	try {
		const { deleteObject } = await loadStorage()
		await Promise.allSettled(
			uploadedRefs.map((uploadedRef) => deleteObject(uploadedRef)),
		)
	} catch {
		// Nothing more to do: an upload left behind is never shown
	}
}

// Every finished upload is pushed to uploadedRefs, so a failed save can remove the files it left behind
// An empty description is left out, so the record holds only what the traveller wrote
const altOf = (alt) => alt?.trim() || null

const uploadPhotos = async (files, { userId, dispatch, uploadedRefs }) => {
	const MAX_CONCURRENT_UPLOADS = 5
	const totalFiles = files.length
	const imageUrls = new Array(totalFiles).fill(null)
	const fractions = new Array(totalFiles).fill(0)
	let savedFiles = 0
	const fileDimensions = new Array(totalFiles).fill(null)
	const fileThumbnails = new Array(totalFiles).fill(null)
	let lastReported = ''

	if (totalFiles === 0) return { urls: [], fileDimensions, fileThumbnails }
	const [
		{
			deleteObject,
			getDownloadURL,
			ref,
			storage,
			uploadBytes,
			uploadBytesResumable,
		},
		{ default: imageCompression },
	] = await Promise.all([loadStorage(), import('browser-image-compression')])

	// Snapshots arrive many times a second, so only a change the user can see reaches the store
	const reportProgress = () => {
		const uploadedFiles = fractions.filter(
			(fraction) => fraction === 1,
		).length
		// Held below 100 until every photo and its thumbnails are saved, so 100% always means done
		const percent = Math.min(
			Math.round(
				(fractions.reduce((sum, fraction) => sum + fraction, 0) /
					totalFiles) *
					100,
			),
			savedFiles === totalFiles ? 100 : 99,
		)
		const key = `${uploadedFiles}/${percent}`
		if (key === lastReported) return
		lastReported = key
		dispatch(setUploadProgress({ uploadedFiles, totalFiles, percent }))
	}

	if (totalFiles > 0) reportProgress()

	// Best effort: a missing thumbnail only means the tile loads the full photo
	const uploadThumbnails = async (file, dimensions, pathFor, metadata) => {
		const aspect = dimensions
			? Math.max(dimensions.width, dimensions.height) /
				Math.min(dimensions.width, dimensions.height)
			: 1
		const results = await Promise.allSettled(
			GLOBAL.IMAGE_THUMBNAIL_WIDTHS.map(async (width) => {
				const thumbnail = await imageCompression(file, {
					maxWidthOrHeight: Math.round(width * aspect),
					useWebWorker: true,
				})
				const { ref: thumbnailRef } = await uploadBytes(
					ref(storage, pathFor(`${width}w-`)),
					thumbnail,
					metadata,
				)
				uploadedRefs.push(thumbnailRef)
				try {
					return {
						width,
						url: await getDownloadURL(thumbnailRef),
					}
				} catch (error) {
					// No saved URL points at it, so deleteTraveller could never remove it
					await deleteObject(thumbnailRef).catch(() => {})
					throw error
				}
			}),
		)
		return results
			.filter((result) => result.status === 'fulfilled')
			.map((result) => result.value)
	}

	const uploadImage = async (image, index) => {
		// Distinct files can share a name, and the same path would overwrite the earlier upload
		const id = crypto.randomUUID()
		const pathFor = (variant = '') =>
			`/images/${userId}/${id}-${variant}${image.name}`
		const storageRef = ref(storage, pathFor())

		const metadata = {
			cacheControl: STORAGE_CACHE_CONTROL,
			customMetadata: {
				userId: userId,
			},
		}

		const compressedFile = await imageCompression(image.file || image, {
			maxSizeMB: 1,
			maxWidthOrHeight: 1920,
			useWebWorker: true,
		})

		fileDimensions[index] = await measureImage(compressedFile)

		const thumbnailsUpload = uploadThumbnails(
			compressedFile,
			fileDimensions[index],
			pathFor,
			metadata,
		)

		const uploadTask = uploadBytesResumable(
			storageRef,
			compressedFile,
			metadata,
		)

		const photoUpload = new Promise((resolve, reject) => {
			uploadTask.on(
				'state_changed',
				(snapshot) => {
					fractions[index] =
						snapshot.bytesTransferred / (snapshot.totalBytes || 1)
					reportProgress()
				},
				() => {
					reject(new Error(`Failed to upload image: ${image.name}`))
				},
				async () => {
					uploadedRefs.push(uploadTask.snapshot.ref)
					try {
						const url = await getDownloadURL(
							uploadTask.snapshot.ref,
						)
						resolve(url)
					} catch (error) {
						reject(error)
					}
				},
			)
		})

		// Settling both means no thumbnail can land after a failed registration's cleanup
		const [photo, thumbnails] = await Promise.allSettled([
			photoUpload,
			thumbnailsUpload,
		])
		if (photo.status === 'rejected') throw photo.reason
		fileThumbnails[index] = thumbnails.value
		imageUrls[index] = photo.value
		fractions[index] = 1
		savedFiles += 1
		reportProgress()
	}

	// A rolling queue: each worker takes the next file as soon as its last one is saved
	let nextIndex = 0
	let failure = null
	const worker = async () => {
		while (!failure && nextIndex < totalFiles) {
			const index = nextIndex++
			try {
				await uploadImage(files[index], index)
			} catch (error) {
				failure ??= error
			}
		}
	}
	// Waiting for every worker means no upload can land after the caller's cleanup
	await Promise.all(
		Array.from(
			{ length: Math.min(MAX_CONCURRENT_UPLOADS, totalFiles) },
			worker,
		),
	)
	if (failure) throw failure

	return { urls: imageUrls, fileDimensions, fileThumbnails }
}

export const travellerName = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.TRAVELLER_NAME,
	async (data, { rejectWithValue, dispatch }) => {
		const fullName = `${data.first} ${data.last}`

		try {
			await updateProfile(getFirebaseAuth().currentUser, {
				displayName: fullName,
			})

			dispatch(setTravellerName(fullName))
			return fullName
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.UPDATE_TRAVELLER_NAME_CATCH}${fullName}`,
				),
			)
		}
	},
)

export const registerTraveller = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.REGISTER_TRAVELLER,
	async (data, { getState, dispatch, rejectWithValue }) => {
		const userId = selectUserId(getState())

		// Every finished upload, so a failed registration can remove the files it left behind
		const uploadedRefs = []

		try {
			const {
				urls: imageUrls,
				fileDimensions,
				fileThumbnails,
			} = await uploadPhotos(data.files || [], {
				userId,
				dispatch,
				uploadedRefs,
			})

			const travellerData = {
				firstName: data.firstName,
				lastInitial: lastInitialOf(data.lastName),
				title: data.title,
				tripDescription: data.tripDescription,
				tripStart: data.tripStart,
				tripEnd: data.tripEnd,
				cities: data.cities,
				...toStoredTripTags(data),
				...toStoredProfile(data),
				files: imageUrls,
				fileDimensions,
				fileThumbnails,
				fileAlts: (data.files || []).map(({ alt }) => altOf(alt)),
				fileCities: (data.files || []).map(
					({ cityId }) => cityId || null,
				),
				registered: new Date().toISOString(),
			}

			try {
				await saveTrip({
					[DATABASE_PATHS.TRAVELLER(userId)]: travellerData,
					[DATABASE_PATHS.TRAVELLER_PRIVATE(userId)]: {
						lastName: data.lastName,
					},
					[DATABASE_PATHS.PUBLIC_TRIP(userId)]:
						toPublicTrip(travellerData),
				})
			} catch {
				// A bad status and a dropped connection both mean the record was not saved, which is what the user needs to hear
				throw new Error(ERROR_MESSAGES.FAILED_TO_REGISTER_TRAVELLER)
			}

			// The record is already saved, so a failed name update must not report the registration as failed
			await dispatch(
				travellerName({ first: data.firstName, last: data.lastName }),
			)

			return {
				...travellerData,
				lastName: data.lastName,
				id: userId,
			}
		} catch (error) {
			// Best effort: the registration error is the one the user needs, and a retry uploads fresh copies
			await removeUploads(uploadedRefs)

			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.REGISTER_TRAVELLER_CATCH}${userId}.`,
				),
			)
		}
	},
)

export const updateTraveller = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.UPDATE_TRAVELLER,
	async (data, { getState, dispatch, rejectWithValue }) => {
		const userId = selectUserId(getState())
		// In the chosen order: saved photos as they are, new ones carrying the file to upload
		const photos = data.photos ?? []
		const newPhotos = photos.filter(({ file }) => file)
		const removedPhotos = data.removedPhotos ?? []
		const uploadedRefs = []

		try {
			const uploaded = await uploadPhotos(newPhotos, {
				userId,
				dispatch,
				uploadedRefs,
			})

			const ordered = photos.map((photo) => {
				const index = newPhotos.indexOf(photo)
				return index === -1
					? photo
					: {
							url: uploaded.urls[index],
							dimensions: uploaded.fileDimensions[index],
							thumbnails: uploaded.fileThumbnails[index],
							alt: photo.alt,
							cityId: photo.cityId,
						}
			})

			const changes = {
				firstName: data.firstName,
				lastInitial: lastInitialOf(data.lastName),
				title: data.title,
				tripDescription: data.tripDescription,
				tripStart: data.tripStart,
				tripEnd: data.tripEnd,
				// The trip dates replace the length an older record stored
				daysInCity: null,
				cities: data.cities,
				...toStoredTripTags(data),
				...toStoredProfile(data),
				files: ordered.map(({ url }) => url),
				fileDimensions: ordered.map(({ dimensions }) => dimensions),
				fileThumbnails: ordered.map(({ thumbnails }) => thumbnails),
				fileAlts: ordered.map(({ alt }) => altOf(alt)),
				fileCities: ordered.map(({ cityId }) => cityId || null),
			}

			try {
				await saveTrip({
					...Object.fromEntries(
						Object.entries(changes).map(([field, value]) => [
							DATABASE_PATHS.TRAVELLER_FIELD(userId, field),
							value,
						]),
					),
					[DATABASE_PATHS.TRAVELLER_LAST_NAME(userId)]: data.lastName,
					[DATABASE_PATHS.PUBLIC_TRIP(userId)]: toPublicTrip(changes),
				})
			} catch {
				throw new Error(ERROR_MESSAGES.FAILED_TO_SAVE_TRIP)
			}

			// Removed only once the record no longer points at them; one that fails is left behind, never shown
			if (removedPhotos.length > 0) {
				const { deleteObject, ref, storage } = await loadStorage()
				await Promise.allSettled(
					removedPhotos
						.flatMap(({ url, thumbnails }) => [
							url,
							...thumbnailUrlsOf(thumbnails),
						])
						.map((url) => deleteObject(ref(storage, url))),
				)
			}

			// The record is already saved, so a failed name update must not report the save as failed
			await dispatch(
				travellerName({ first: data.firstName, last: data.lastName }),
			)

			const saved = {
				...getState().travellers.selectedTraveller,
				...changes,
				lastName: data.lastName,
				id: userId,
			}
			delete saved.daysInCity
			return saved
		} catch (error) {
			// Best effort: the record still points at the old photos, so only this attempt's uploads go
			await removeUploads(uploadedRefs)

			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.UPDATE_TRAVELLER_CATCH}${userId}.`,
				),
			)
		}
	},
)

export const updateTravellers = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.UPDATE_TRAVELLERS,
	async (_, { getState, rejectWithValue, dispatch }) => {
		try {
			const response = await databaseRequest(DATABASE_PATHS.TRAVELLERS, {
				token: getSessionToken(),
			})

			const responseData = await response.json()

			// If responseData is falsy (null/undefined) or an empty object, return an empty array.
			if (
				!responseData ||
				(typeof responseData === 'object' &&
					Object.keys(responseData).length === 0)
			) {
				return []
			}

			const travellers = Object.keys(responseData).map((key) => ({
				id: key,
				firstName: responseData[key].firstName,
				lastInitial: responseData[key].lastInitial,
				title: responseData[key].title,
				tripDescription: responseData[key].tripDescription,
				tripStart: responseData[key].tripStart,
				tripEnd: responseData[key].tripEnd,
				daysInCity: responseData[key].daysInCity,
				cities: responseData[key].cities,
				whoWith: responseData[key].whoWith,
				tripKinds: responseData[key].tripKinds,
				budget: responseData[key].budget,
				homeCountry: responseData[key].homeCountry,
				languages: responseData[key].languages,
				files: responseData[key].files,
				fileDimensions: responseData[key].fileDimensions,
				fileThumbnails: responseData[key].fileThumbnails,
				fileAlts: responseData[key].fileAlts,
				fileCities: responseData[key].fileCities,
				registered: responseData[key].registered,
			}))

			const userId = selectUserId(getState())
			const loggedInTraveller = travellers.find(
				(traveller) => traveller.id === userId,
			)

			const filteredTravellers = travellers.filter(
				(traveller) => traveller.id !== userId,
			)

			// The nav name comes from the session and the owner-only surname, not the list
			if (loggedInTraveller) {
				filteredTravellers.unshift(loggedInTraveller)
				return filteredTravellers
			} else {
				if (userId) {
					dispatch(setTravellerName(''))
				}
				return travellers
			}
		} catch (error) {
			const isNetworkError =
				error instanceof TypeError ||
				error.message?.toLowerCase().includes('fetch') ||
				error.message?.toLowerCase().includes('network')

			if (isNetworkError) {
				return rejectWithValue(ERROR_MESSAGES.NETWORK_CONNECTION_ERROR)
			}
			if (error instanceof SyntaxError) {
				return rejectWithValue(ERROR_MESSAGES.UNEXPECTED_ERROR)
			}
			return rejectWithValue(
				handleApiError(
					error,
					API_ERROR_MESSAGE.UPDATE_TRAVELLERS_CATCH,
				),
			)
		}
	},
)

export const loadTraveller = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.LOAD_TRAVELLER,
	async (travellerId, { getState, rejectWithValue }) => {
		try {
			const token = getSessionToken()
			// Only the owner may read the surname, which Edit needs; failing to read it leaves the field empty rather than failing the trip
			const isOwn = travellerId === selectUserId(getState())
			const [response, lastName] = await Promise.all([
				databaseRequest(DATABASE_PATHS.TRAVELLER(travellerId), {
					token,
				}),
				isOwn
					? databaseRequest(
							DATABASE_PATHS.TRAVELLER_LAST_NAME(travellerId),
							{ token },
						)
							.then((lastNameResponse) => lastNameResponse.json())
							.catch(() => null)
					: undefined,
			])

			const responseData = await response.json()

			// Check if traveller exists (Firebase returns null for non-existent keys)
			if (!responseData) {
				throw new Error(ERROR_MESSAGES.DATA_NOT_FOUND)
			}

			return isOwn
				? { ...responseData, lastName, id: travellerId }
				: { ...responseData, id: travellerId }
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.LOAD_TRAVELLER_CATCH}${travellerId}.`,
				),
			)
		}
	},
)

// The Auth display name can be missing (a failed name update at registration), so the nav takes the name from the record
const loadOwnName = async (userId, token, dispatch) => {
	try {
		const [firstName, lastName] = await Promise.all(
			[
				DATABASE_PATHS.TRAVELLER_FIELD(userId, 'firstName'),
				DATABASE_PATHS.TRAVELLER_LAST_NAME(userId),
			].map(async (path) =>
				(await databaseRequest(path, { token })).json(),
			),
		)
		if (firstName && lastName) {
			dispatch(setTravellerName(`${firstName} ${lastName}`))
		}
	} catch {
		// The name is only shown in the nav, so failing to read it must not fail the traveller check
	}
}

export const checkIsTraveller = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.CHECK_IS_TRAVELLER,
	async (userId, { dispatch, rejectWithValue }) => {
		try {
			const token = getSessionToken()
			// shallow avoids downloading the whole record just to test it exists
			const response = await databaseRequest(
				DATABASE_PATHS.TRAVELLER(userId),
				{
					token,
					params: { shallow: true },
				},
			)

			const responseData = await response.json()

			if (responseData !== null) {
				await loadOwnName(userId, token, dispatch)
			}

			return responseData !== null
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.CHECK_IS_TRAVELLER_CATCH}${userId}.`,
				),
			)
		}
	},
)

export const loadTravellers = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.LOAD_TRAVELLERS,
	async (
		{ forceRefresh = false },
		{ getState, dispatch, rejectWithValue },
	) => {
		try {
			const state = getState().travellers

			// Use the shouldUpdate helper function
			if (!forceRefresh && !shouldUpdate(state)) {
				return state.travellers
			}

			const travellers = await dispatch(updateTravellers()).unwrap()
			dispatch(setFetchTimestamp())
			return travellers
		} catch (error) {
			return rejectWithValue(error)
		}
	},
)

// Logged-out visitors read the public summaries only; the full records need sign-in
export const loadPublicTrips = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.LOAD_PUBLIC_TRIPS,
	async (_, { rejectWithValue }) => {
		try {
			const response = await databaseRequest(DATABASE_PATHS.PUBLIC_TRIPS)
			const responseData = await response.json()

			return Object.entries(responseData ?? {})
				.map(([id, trip]) => ({ ...trip, id }))
				.sort(byNewestTrip)
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					API_ERROR_MESSAGE.LOAD_PUBLIC_TRIPS_CATCH,
				),
			)
		}
	},
)

export const deleteTraveller = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.DELETE_TRAVELLER,
	async (
		{ travellerId, files = [], fileThumbnails },
		{ dispatch, rejectWithValue },
	) => {
		try {
			await saveTrip({
				[DATABASE_PATHS.TRAVELLER(travellerId)]: null,
				[DATABASE_PATHS.TRAVELLER_PRIVATE(travellerId)]: null,
				[DATABASE_PATHS.PUBLIC_TRIP(travellerId)]: null,
			})

			const { deleteObject, ref, storage } = await loadStorage()
			await Promise.all(
				[...files, ...thumbnailUrls(fileThumbnails)].map(
					async (fileUrl) => {
						try {
							await deleteObject(ref(storage, fileUrl))
						} catch (error) {
							// An already-missing image is the outcome we want, so a retry after a partial failure can still succeed
							if (
								error?.code !==
								API_ERROR_MESSAGE.STORAGE_OBJECT_NOT_FOUND
							) {
								throw error
							}
						}
					},
				),
			)

			await dispatch(deleteTravellerMessages(travellerId)).unwrap()
			// Deleting your trip leaves you signed in, but no longer a traveller
			dispatch(setIsTraveller(false))
			dispatch(setTravellerName(''))
			// The record is already gone, so a failed refresh must not report the delete as failed
			await dispatch(loadTravellers({ forceRefresh: true }))

			return travellerId
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.DELETE_TRAVELLER_CATCH}${travellerId}.`,
				),
			)
		}
	},
)

// Deleting an account takes every photo under its folder, not only those its record lists, so a retry after a part-way failure, with the record already gone, still finds them
export const deleteAccountTrip = createAsyncThunk(
	TRAVELLERS_ACTION_TYPES.DELETE_ACCOUNT_TRIP,
	async (_, { getState, rejectWithValue }) => {
		const userId = selectUserId(getState())
		try {
			await saveTrip({
				[DATABASE_PATHS.TRAVELLER(userId)]: null,
				[DATABASE_PATHS.TRAVELLER_PRIVATE(userId)]: null,
				[DATABASE_PATHS.PUBLIC_TRIP(userId)]: null,
			})

			const { deleteObject, listAll, ref, storage } = await loadStorage()
			const { items } = await listAll(ref(storage, `images/${userId}`))
			await Promise.all(items.map((item) => deleteObject(item)))

			return userId
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					`${API_ERROR_MESSAGE.DELETE_ACCOUNT_TRIP_CATCH}${userId}.`,
				),
			)
		}
	},
)

const travellersSlice = createSlice({
	name: 'travellers',
	initialState: {
		travellerName: '',
		isTraveller: false,
		isTravellerCheckedFor: null,
		travellers: [],
		publicTrips: [],
		selectedTraveller: null,
		lastFetch: null,
		status: REQUEST_STATUS.IDLE,
		error: null,
		uploadProgress: null,
	},
	reducers: {
		setTravellerName(state, action) {
			state.travellerName = action.payload
		},
		setIsTraveller(state, action) {
			state.isTraveller = action.payload
		},
		setTravellers(state, action) {
			state.travellers = action.payload
		},
		setFetchTimestamp(state) {
			state.lastFetch = new Date().getTime()
		},
		setUploadProgress(state, action) {
			state.uploadProgress = action.payload
		},
	},
	extraReducers: (builder) => {
		builder
			// TRAVELLER_NAME async thunk handlers
			.addCase(travellerName.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
			})
			.addCase(travellerName.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.travellerName = action.payload
			})
			.addCase(travellerName.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.error = action.payload
			})

			// UPDATE_TRAVELLERS async thunk handlers
			.addCase(updateTravellers.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
			})
			.addCase(updateTravellers.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.travellers = action.payload
			})
			.addCase(updateTravellers.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.error = action.payload
			})

			// LOAD_TRAVELLERS async thunk handlers
			.addCase(loadTravellers.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
			})
			.addCase(loadTravellers.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.travellers = action.payload
			})
			.addCase(loadTravellers.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.error = action.payload
			})

			// LOAD_TRAVELLER async thunk handlers
			.addCase(loadTraveller.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
				state.error = null
			})
			.addCase(loadTraveller.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.selectedTraveller = action.payload
			})
			.addCase(loadTraveller.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.error = action.payload
				// The persisted copy may be of a record that no longer exists
				if (state.selectedTraveller?.id === action.meta.arg) {
					state.selectedTraveller = null
				}
			})

			// REGISTER_TRAVELLER async thunk handlers
			.addCase(registerTraveller.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
				state.uploadProgress = null
			})
			.addCase(registerTraveller.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.uploadProgress = null
				state.travellers.unshift(action.payload)
				state.isTraveller = true
				state.travellerName = `${action.payload.firstName} ${action.payload.lastName}`
			})
			.addCase(registerTraveller.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.uploadProgress = null
				state.error = action.payload
			})

			// UPDATE_TRAVELLER async thunk handlers
			.addCase(updateTraveller.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
				state.uploadProgress = null
			})
			.addCase(updateTraveller.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.uploadProgress = null
				state.selectedTraveller = action.payload
				state.travellers = state.travellers.map((traveller) =>
					traveller.id === action.payload.id
						? action.payload
						: traveller,
				)
				state.travellerName = `${action.payload.firstName} ${action.payload.lastName}`
			})
			.addCase(updateTraveller.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.uploadProgress = null
				state.error = action.payload
			})

			// DELETE_TRAVELLER async thunk handlers
			.addCase(deleteTraveller.pending, (state) => {
				state.status = REQUEST_STATUS.LOADING
				state.error = null
			})
			.addCase(deleteTraveller.fulfilled, (state, action) => {
				state.status = REQUEST_STATUS.SUCCEEDED
				state.travellers = state.travellers.filter(
					(traveller) => traveller.id !== action.payload,
				)
				if (state.selectedTraveller?.id === action.payload) {
					state.selectedTraveller = null
				}
			})
			.addCase(deleteTraveller.rejected, (state, action) => {
				state.status = REQUEST_STATUS.FAILED
				state.error = action.payload
			})

			.addCase(loadPublicTrips.fulfilled, (state, action) => {
				state.publicTrips = action.payload
			})

			// CHECK_IS_TRAVELLER async thunk handlers
			// A failed check keeps the last known value rather than hiding traveller-only features
			.addCase(checkIsTraveller.fulfilled, (state, action) => {
				state.isTraveller = action.payload
				state.isTravellerCheckedFor = action.meta.arg
				if (!action.payload) {
					state.travellerName = ''
				}
			})
			.addCase(checkIsTraveller.rejected, (state, action) => {
				state.isTravellerCheckedFor = action.meta.arg
			})

			// LOGOUT handlers
			// The flag is persisted, so it must not carry over to the next user in this browser
			.addMatcher(
				isAnyOf(
					authActions.clearUser,
					logout.fulfilled,
					logout.rejected,
				),
				(state) => {
					state.isTraveller = false
					state.isTravellerCheckedFor = null
					state.travellerName = ''
					state.selectedTraveller = null
					// The full records need sign-in, so they must not stay in this browser's storage
					state.travellers = []
					state.lastFetch = null
				},
			)
	},
})

const selectTravellersState = (state) => state.travellers

export const selectTravellers = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.travellers,
)

// One empty list, so a store persisted before publicTrips existed does not re-render every reader
const NO_PUBLIC_TRIPS = []
export const selectPublicTrips = (state) =>
	state.travellers.publicTrips ?? NO_PUBLIC_TRIPS

export const selectIsTraveller = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.isTraveller,
)

const selectIsTravellerCheckedFor = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.isTravellerCheckedFor,
)

// isTraveller starts false on a new device, so a negative answer means nothing until the login check resolves
export const selectIsTravellerKnown = createSelector(
	[selectIsTravellerCheckedFor, selectUserId],
	(isTravellerCheckedFor, userId) =>
		Boolean(userId) && isTravellerCheckedFor === userId,
)

// Register's row on Travellers: signed in until the check shows the user is a traveller, so Register appearing never pushes the page down
export const selectHasTravellersControlsRow = createSelector(
	[selectUserId, selectIsTraveller, selectIsTravellerKnown],
	(userId, isTraveller, isTravellerKnown) =>
		Boolean(userId) && !(isTravellerKnown && isTraveller),
)

export const selectTravellerName = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.travellerName,
)

export const selectSelectedTraveller = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.selectedTraveller,
)

export const selectUploadProgress = createSelector(
	[selectTravellersState],
	(travellersState) => travellersState.uploadProgress,
)

export const { setTravellerName, setIsTraveller, setTravellers } =
	travellersSlice.actions
const { setFetchTimestamp, setUploadProgress } = travellersSlice.actions
export default travellersSlice.reducer
