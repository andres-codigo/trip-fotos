import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
	onTestFinished,
	vi,
} from 'vitest'
import configureTestStore from '@/testUtils/configureTestStore'
import { okJson, failing } from '@/testUtils/fetchResponses'

import {
	MOCK_USER,
	MOCK_TRAVELLERS,
	MOCK_TRAVELLER_PROFILE,
	MOCK_TRIP_TAGS,
	MOCK_TIME,
	MOCK_API_RESPONSES,
	MOCK_LEGACY_CITIES,
	MOCK_PEOPLE,
	MOCK_TRIP_DATES,
	MOCK_ERROR_MESSAGES,
} from '@/constants/test'

import { ERROR_MESSAGES } from '@/constants/errors'
import { API_ERROR_MESSAGE, REQUEST_STATUS } from '@/constants/api'

import {
	authActions,
	getSessionToken,
	logout,
	selectUserId,
} from './authenticationSlice'
import travellersReducer, {
	registerTraveller,
	updateTraveller,
	travellerName,
	setTravellerName,
	updateTravellers,
	loadTraveller,
	loadTravellers,
	deleteTraveller,
	deleteAccountTrip,
	checkIsTraveller,
	setIsTraveller,
	setTravellers,
	loadPublicTrips,
	selectPublicTrips,
	selectTravellers,
	selectIsTraveller,
	selectIsTravellerKnown,
	selectHasTravellersControlsRow,
	selectTravellerName,
	selectSelectedTraveller,
	selectUploadProgress,
} from './travellersSlice'

import { STORAGE_CACHE_CONTROL } from '@/constants/firebase'
import { GLOBAL } from '@/constants/ui'
import { handleApiError } from '@/utils/errorHandler'
import { updateProfile } from 'firebase/auth'
import {
	deleteObject,
	getDownloadURL,
	listAll,
	ref,
	uploadBytes,
	uploadBytesResumable,
} from 'firebase/storage'
import imageCompression from 'browser-image-compression'
import {
	getAppCheckToken,
	getFirebaseStorage,
} from '@/services/firebase/firebase'

import { setupMocks } from '@/testUtils/vitest/testingLibrarySetup'

const MOCK_AUTH_USER = { uid: 'mock-auth-user' }

vi.mock('@/services/firebase/firebase', () => ({
	getFirebaseAuth: vi.fn(() => ({ currentUser: MOCK_AUTH_USER })),
	getFirebaseStorage: vi.fn(),
	getAppCheckToken: vi.fn(() => Promise.resolve(null)),
}))

vi.mock('firebase/auth', () => ({
	updateProfile: vi.fn(() => Promise.resolve()),
}))

// Mock Firebase Storage
vi.mock('firebase/storage', () => ({
	ref: vi.fn((storage, path) => path),
	deleteObject: vi.fn(() => Promise.resolve()),
	uploadBytes: vi.fn((storageRef) => Promise.resolve({ ref: storageRef })),
	uploadBytesResumable: vi.fn(() => ({
		on: vi.fn((event, progress, error, complete) => {
			complete()
		}),
		snapshot: { ref: 'mock-ref' },
	})),
	getDownloadURL: vi.fn(() =>
		Promise.resolve('https://mock-url.com/image.jpg'),
	),
	listAll: vi.fn(() => Promise.resolve({ items: [] })),
}))

// Mock image compression
vi.mock('browser-image-compression', () => ({
	default: vi.fn((file) => Promise.resolve(file)),
}))

vi.mock('@/utils/errorHandler', () => ({
	handleApiError: vi.fn((error, message) => {
		// Handle cases where error is just a string (e.g. from rejectWithValue)
		const errorMessage = error?.message || error
		return `${message}: ${errorMessage}`
	}),
}))

// messagesSlice is imported via deleteTraveller and needs selectUserId and logout at load time
vi.mock('./authenticationSlice', async () => {
	const { createAction, createAsyncThunk } = await import('@reduxjs/toolkit')
	const { AUTHENTICATION_ACTION_TYPES } = await import('@/constants/redux')
	return {
		authActions: {
			clearUser: createAction('authentication/clearUser'),
		},
		getSessionToken: vi.fn(async () => MOCK_USER.TOKEN),
		selectUserId: vi.fn(() => MOCK_USER.USER_ID),
		logout: createAsyncThunk(
			AUTHENTICATION_ACTION_TYPES.LOGOUT,
			async () => {},
		),
	}
})

let store

const initialiseStore = () => {
	store = configureTestStore({
		reducer: {
			travellers: travellersReducer,
		},
	})
}

beforeEach(() => {
	initialiseStore()
	vi.clearAllMocks()
	// Re-establish fetch as a mock after clearing
	if (!vi.isMockFunction(global.fetch)) {
		global.fetch = vi.fn()
	}
})

setupMocks()

// Register writes the trip and its public summary in one root update
const savedUpdate = (call = -1) => JSON.parse(fetch.mock.calls.at(call)[1].body)
const savedRecord = (call = -1) =>
	savedUpdate(call)[`travellers/${MOCK_USER.USER_ID}`]

describe('travellersSlice', () => {
	describe('initial state', () => {
		describe('success scenarios', () => {
			it('should initialise with default state', () => {
				const initialState = store.getState().travellers
				expect(initialState).toEqual({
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
				})
			})
		})
	})

	describe('actions', () => {
		describe('travellerName', () => {
			describe('success scenarios', () => {
				it('should update the Auth display name and travellerName on success', async () => {
					await store.dispatch(
						travellerName({
							first: MOCK_USER.FIRST_NAME,
							last: MOCK_USER.LAST_NAME,
						}),
					)

					expect(updateProfile).toHaveBeenCalledWith(MOCK_AUTH_USER, {
						displayName: MOCK_USER.FULL_NAME,
					})
					expect(fetch).not.toHaveBeenCalled()
					const state = store.getState().travellers
					expect(state.travellerName).toBe(MOCK_USER.FULL_NAME)
					expect(state.status).toBe(REQUEST_STATUS.SUCCEEDED)
				})
			})

			describe('failure scenarios', () => {
				it('should set error and reset travellerName when the profile update fails', async () => {
					updateProfile.mockRejectedValueOnce(
						new Error(API_ERROR_MESSAGE.NETWORK_ERROR),
					)

					await store.dispatch(
						travellerName({
							first: MOCK_USER.FIRST_NAME,
							last: MOCK_USER.LAST_NAME,
						}),
					)

					const state = store.getState().travellers
					expect(state.travellerName).toBe('')
					expect(state.status).toBe(REQUEST_STATUS.FAILED)
				})

				it('should pass the profile update error and traveller name to handleApiError', async () => {
					const mockError = new Error(API_ERROR_MESSAGE.NETWORK_ERROR)
					updateProfile.mockRejectedValueOnce(mockError)

					await store.dispatch(
						travellerName({
							first: MOCK_USER.FIRST_NAME,
							last: MOCK_USER.LAST_NAME,
						}),
					)

					expect(handleApiError).toHaveBeenCalledWith(
						mockError,
						API_ERROR_MESSAGE.UPDATE_TRAVELLER_NAME_CATCH +
							MOCK_USER.FULL_NAME,
					)
				})
			})
		})
	})

	describe('loadTravellers freshness', () => {
		// A skipped fetch leaves its stubbed response queued for the next test
		afterEach(() => fetch.mockReset())

		it.each([
			['never fetched', null, true],
			[
				'fetched over 60 seconds ago',
				MOCK_TIME.SEVENTY_SECONDS_AGO,
				true,
			],
			[
				'fetched under 60 seconds ago',
				MOCK_TIME.THIRTY_SECONDS_AGO,
				false,
			],
		])('fetches only when stale: %s', async (_, ago, expected) => {
			const lastFetch = ago === null ? null : Date.now() - ago
			store = configureTestStore({
				reducer: { travellers: travellersReducer },
				preloadedState: { travellers: { travellers: [], lastFetch } },
			})
			fetch.mockResolvedValueOnce(okJson(null))

			await store.dispatch(loadTravellers({ forceRefresh: false }))

			expect(fetch).toHaveBeenCalledTimes(expected ? 1 : 0)
		})
	})

	describe('updateTravellers', () => {
		describe('success scenarios', () => {
			it('should fetch and transform travellers data successfully', async () => {
				fetch.mockResolvedValueOnce(
					okJson(MOCK_API_RESPONSES.TRAVELLERS_RESPONSE),
				)

				const result = await store.dispatch(updateTravellers())

				expect(result.payload).toEqual([
					MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
				])
				// The full records need sign-in
				expect(fetch.mock.calls[0][0]).toContain(
					`/travellers.json?auth=${MOCK_USER.TOKEN}`,
				)
			})

			// The signed-in cards show where each traveller is from and what they speak
			it('should keep the home country and languages on each traveller', async () => {
				fetch.mockResolvedValueOnce(
					okJson({
						user1: {
							...MOCK_API_RESPONSES.TRAVELLERS_RESPONSE.user1,
							...MOCK_TRAVELLER_PROFILE,
						},
					}),
				)

				const result = await store.dispatch(updateTravellers())

				expect(result.payload[0]).toMatchObject(MOCK_TRAVELLER_PROFILE)
			})

			it('asks for the App Check token while the session token is still settling', async () => {
				let settleSession
				getSessionToken.mockReturnValueOnce(
					new Promise((resolve) => {
						settleSession = resolve
					}),
				)
				fetch.mockResolvedValueOnce(
					okJson(MOCK_API_RESPONSES.TRAVELLERS_RESPONSE),
				)

				const request = store.dispatch(updateTravellers())
				await Promise.resolve()

				expect(getAppCheckToken).toHaveBeenCalled()

				settleSession(MOCK_USER.TOKEN)
				const result = await request

				expect(result.payload).toEqual([
					MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
				])
			})

			it('puts the logged-in traveller first, leaving the nav name to the session', async () => {
				const userId = 'user1'
				const loggedInTraveller = MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE
				const otherTraveller = MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO
				const responseData = {
					[userId]: loggedInTraveller,
					['user2']: otherTraveller,
				}
				fetch.mockResolvedValueOnce(okJson(responseData))

				selectUserId.mockReturnValueOnce(userId)

				store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))

				const result = await store.dispatch(updateTravellers())
				expect(result.payload[0]).toEqual(loggedInTraveller)

				const state = store.getState().travellers
				expect(state.travellerName).toBe(MOCK_USER.FULL_NAME)
			})

			it('should clear a stale travellerName when the logged-in record is missing', async () => {
				store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))
				fetch.mockResolvedValueOnce(
					okJson({
						other: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO,
					}),
				)
				selectUserId.mockReturnValueOnce('user1')

				await store.dispatch(updateTravellers())

				expect(store.getState().travellers.travellerName).toBe('')
			})

			it('should keep travellerName when nobody is logged in', async () => {
				store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))
				fetch.mockResolvedValueOnce(
					okJson({
						other: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO,
					}),
				)
				selectUserId.mockReturnValueOnce(null)

				await store.dispatch(updateTravellers())

				expect(store.getState().travellers.travellerName).toBe(
					MOCK_USER.FULL_NAME,
				)
			})

			it('should return empty array when response is null', async () => {
				fetch.mockResolvedValueOnce(okJson(null))

				const result = await store.dispatch(updateTravellers())

				expect(result.payload).toEqual([])
			})

			it('should return empty array when response is empty object', async () => {
				fetch.mockResolvedValueOnce(okJson({}))

				const result = await store.dispatch(updateTravellers())

				expect(result.payload).toEqual([])
			})
		})

		describe('error scenarios', () => {
			it.each([
				['a TypeError', TypeError],
				['a generic Error', Error],
			])(
				'should give the connection message for %s from fetch',
				async (_, ErrorType) => {
					fetch.mockRejectedValueOnce(
						new ErrorType(API_ERROR_MESSAGE.FAILED_TO_FETCH),
					)

					const result = await store.dispatch(updateTravellers())

					expect(result.payload).toBe(
						ERROR_MESSAGES.NETWORK_CONNECTION_ERROR,
					)
				},
			)
		})
	})

	describe('registerTraveller', () => {
		const mockRegistrationData = {
			firstName: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
			lastName: MOCK_USER.LAST_NAME,
			title: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.title,
			tripDescription:
				MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripDescription,
			tripStart: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripStart,
			tripEnd: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripEnd,
			cities: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.cities,
			files: [
				{
					name: 'test.jpg',
					file: new Blob(),
					alt: 'Lake Burley Griffin',
					cityId: MOCK_LEGACY_CITIES.CANBERRA.id,
				},
			],
		}

		describe('success scenarios', () => {
			it('should upload images and register traveller successfully', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				// Verify successful registration
				expect(result.meta.requestStatus).toBe('fulfilled')
				// Without the initialised app, Storage throws app/no-app
				expect(getFirebaseStorage).toHaveBeenCalled()
				expect(result.payload).toMatchObject({
					id: MOCK_USER.USER_ID,
					firstName: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
					lastName: MOCK_USER.LAST_NAME,
					title: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.title,
					tripDescription:
						MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripDescription,
					tripStart: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripStart,
					tripEnd: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripEnd,
					cities: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.cities,
					files: ['https://mock-url.com/image.jpg'],
				})
				// Trip length is worked out from the dates, so the old field is no longer written
				const savedBody = savedRecord()
				expect(savedBody.fileAlts).toEqual(['Lake Burley Griffin'])
				expect(savedBody.fileCities).toEqual([
					MOCK_LEGACY_CITIES.CANBERRA.id,
				])
				expect(savedBody).toMatchObject({
					tripStart: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripStart,
					tripEnd: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripEnd,
				})
				expect(savedBody).not.toHaveProperty('daysInCity')
				// Only the owner may read the surname, so the record keeps its initial
				expect(savedBody).not.toHaveProperty('lastName')
				expect(savedBody.lastInitial).toBe(MOCK_USER.LAST_NAME[0])
				expect(
					savedUpdate()[`travellerPrivate/${MOCK_USER.USER_ID}`],
				).toEqual({
					lastName: MOCK_USER.LAST_NAME,
				})
				// The public summary goes in the same update, with only an excerpt of the description
				const summary =
					savedUpdate()[`publicTrips/${MOCK_USER.USER_ID}`]
				expect(summary).toMatchObject({
					firstName: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
					title: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.title,
					tripExcerpt:
						MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripDescription,
					cities: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.cities,
					tripStart: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.tripStart,
					photos: [
						expect.objectContaining({
							url: 'https://mock-url.com/image.jpg',
							alt: 'Lake Burley Griffin',
						}),
					],
				})
				expect(summary).not.toHaveProperty('tripDescription')
				expect(summary).not.toHaveProperty('lastName')

				// Verify state updates
				const state = store.getState().travellers
				expect(state.isTraveller).toBe(true)
				expect(state.travellerName).toBe(
					`${MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName} ${MOCK_USER.LAST_NAME}`,
				)
				expect(state.travellers).toContainEqual(
					expect.objectContaining({
						id: MOCK_USER.USER_ID,
						firstName:
							MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName,
					}),
				)
			})

			it.each([
				['trip tags', MOCK_TRIP_TAGS],
				['home country and languages', MOCK_TRAVELLER_PROFILE],
			])(
				'should save the %s on the trip, never on the public summary',
				async (_, picked) => {
					fetch.mockResolvedValueOnce(
						okJson({ name: MOCK_USER.USER_ID }),
					)

					await store.dispatch(
						registerTraveller({
							...mockRegistrationData,
							...picked,
						}),
					)

					expect(savedRecord()).toMatchObject(picked)
					const summary =
						savedUpdate()[`publicTrips/${MOCK_USER.USER_ID}`]
					Object.keys(picked).forEach((field) =>
						expect(summary).not.toHaveProperty(field),
					)
				},
			)

			it('should store the measured dimensions of each compressed file, aligned with files', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				vi.stubGlobal(
					'createImageBitmap',
					vi.fn().mockResolvedValue({ width: 1600, height: 900 }),
				)

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				const body = savedRecord(0)
				expect(body.files).toHaveLength(1)
				expect(body.fileDimensions).toEqual([
					{ width: 1600, height: 900 },
				])
				expect(result.payload.fileDimensions).toEqual(
					body.fileDimensions,
				)
				vi.unstubAllGlobals()
			})

			it('should still upload with a null dimension when measuring fails', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				vi.stubGlobal(
					'createImageBitmap',
					vi.fn().mockRejectedValue(new Error('undecodable')),
				)

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(result.payload.files).toHaveLength(1)
				expect(result.payload.fileDimensions).toEqual([null])
				vi.unstubAllGlobals()
			})

			it('should upload a thumbnail per width next to the photo and store them aligned with files', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				vi.stubGlobal(
					'createImageBitmap',
					vi.fn().mockResolvedValue({ width: 1600, height: 800 }),
				)
				getDownloadURL.mockImplementation((path) =>
					Promise.resolve(`https://mock-url.com${path}`),
				)

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				const paths = uploadBytes.mock.calls.map(([path]) => path)
				expect(paths).toHaveLength(GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length)
				// Browsers reuse a saved photo on revisits instead of asking Storage first
				;[
					...uploadBytes.mock.calls,
					...uploadBytesResumable.mock.calls,
				].forEach(([, , metadata]) =>
					expect(metadata).toEqual(
						expect.objectContaining({
							cacheControl: STORAGE_CACHE_CONTROL,
						}),
					),
				)
				GLOBAL.IMAGE_THUMBNAIL_WIDTHS.forEach((width) => {
					expect(paths).toContainEqual(
						expect.stringMatching(
							new RegExp(
								`^/images/${MOCK_USER.USER_ID}/.+-${width}w-test\\.jpg$`,
							),
						),
					)
					// A 2:1 photo is scaled so its shortest side fills the square tile
					expect(imageCompression).toHaveBeenCalledWith(
						expect.anything(),
						expect.objectContaining({
							maxWidthOrHeight: width * 2,
						}),
					)
				})
				const body = savedRecord(0)
				expect(body.fileThumbnails).toHaveLength(body.files.length)
				expect(body.fileThumbnails[0]).toEqual(
					GLOBAL.IMAGE_THUMBNAIL_WIDTHS.map((width) => ({
						width,
						url: expect.stringContaining(`-${width}w-test.jpg`),
					})),
				)
				expect(result.payload.fileThumbnails).toEqual(
					body.fileThumbnails,
				)
				getDownloadURL.mockImplementation(() =>
					Promise.resolve('https://mock-url.com/image.jpg'),
				)
				vi.unstubAllGlobals()
			})

			it('should still register, keeping the thumbnails that uploaded, when one fails', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				uploadBytes.mockRejectedValueOnce(new Error('thumbnail failed'))

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(result.payload.files).toHaveLength(1)
				expect(result.payload.fileThumbnails[0]).toHaveLength(
					GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length - 1,
				)
				expect(deleteObject).not.toHaveBeenCalled()
			})

			describe('when a thumbnail download URL cannot be read', () => {
				const failingWidth = GLOBAL.IMAGE_THUMBNAIL_WIDTHS[0]
				const isFailingThumbnail = (path) =>
					String(path).includes(`-${failingWidth}w-`)

				beforeEach(() => {
					fetch.mockResolvedValueOnce(
						okJson({ name: MOCK_USER.USER_ID }),
					)
					getDownloadURL.mockImplementation((path) =>
						isFailingThumbnail(path)
							? Promise.reject(new Error('url failed'))
							: Promise.resolve('https://mock-url.com/image.jpg'),
					)
				})

				afterEach(() => {
					getDownloadURL.mockImplementation(() =>
						Promise.resolve('https://mock-url.com/image.jpg'),
					)
				})

				it('should delete that thumbnail, leaving no stored object behind, and still register', async () => {
					const result = await store.dispatch(
						registerTraveller(mockRegistrationData),
					)

					expect(result.meta.requestStatus).toBe('fulfilled')
					expect(result.payload.fileThumbnails[0]).toHaveLength(
						GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length - 1,
					)
					const failingPath = uploadBytes.mock.calls
						.map(([path]) => path)
						.find(isFailingThumbnail)
					expect(deleteObject).toHaveBeenCalledTimes(1)
					expect(deleteObject).toHaveBeenCalledWith(failingPath)
				})

				it('should still register when that thumbnail is already gone', async () => {
					deleteObject.mockRejectedValueOnce({
						code: 'storage/object-not-found',
					})

					const result = await store.dispatch(
						registerTraveller(mockRegistrationData),
					)

					expect(result.meta.requestStatus).toBe('fulfilled')
					expect(deleteObject).toHaveBeenCalledTimes(1)
				})
			})

			it('should set the Auth display name and the store name to the registered name', async () => {
				const fullName = `${MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName} ${MOCK_USER.LAST_NAME}`
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))

				await store.dispatch(registerTraveller(mockRegistrationData))

				expect(fetch).toHaveBeenCalledTimes(1)
				expect(updateProfile).toHaveBeenCalledWith(MOCK_AUTH_USER, {
					displayName: fullName,
				})
				expect(localStorage.setItem).not.toHaveBeenCalled()
				expect(store.getState().travellers.travellerName).toBe(fullName)
			})

			it('should still register the traveller when the name update fails', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				updateProfile.mockRejectedValueOnce(new Error('profile failed'))

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				const state = store.getState().travellers
				expect(state.isTraveller).toBe(true)
				expect(state.travellerName).toBe(
					`${MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE.firstName} ${MOCK_USER.LAST_NAME}`,
				)
			})
		})

		describe('upload progress', () => {
			const twoFiles = {
				...mockRegistrationData,
				files: [
					{ name: 'one.jpg', file: new Blob() },
					{ name: 'two.jpg', file: new Blob() },
				],
			}

			const stubUpload = ({ snapshots = [], fail = false } = {}) =>
				uploadBytesResumable.mockImplementationOnce(() => ({
					on: (event, progress, error, complete) => {
						if (fail) {
							error(new Error('boom'))
							return
						}
						snapshots.forEach((snapshot) => progress(snapshot))
						complete()
					},
					snapshot: { ref: 'mock-ref' },
				}))

			const collectProgress = () => {
				const seen = []
				store.subscribe(() => {
					const progress = selectUploadProgress(store.getState())
					if (progress) seen.push(progress)
				})
				return seen
			}

			it('should report the file count and percentage as files upload, then clear it', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				stubUpload({
					snapshots: [{ bytesTransferred: 50, totalBytes: 100 }],
				})
				stubUpload({
					snapshots: [{ bytesTransferred: 100, totalBytes: 100 }],
				})
				const seen = collectProgress()

				await store.dispatch(registerTraveller(twoFiles))

				expect(seen[0]).toEqual({
					uploadedFiles: 0,
					totalFiles: 2,
					percent: 0,
				})
				expect(seen).toContainEqual({
					uploadedFiles: 0,
					totalFiles: 2,
					percent: 25,
				})
				expect(seen.at(-1)).toEqual({
					uploadedFiles: 2,
					totalFiles: 2,
					percent: 100,
				})
				expect(selectUploadProgress(store.getState())).toBeNull()
			})

			it('should count a file once its bytes finish and hold at 99% until every file is saved', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				stubUpload({
					snapshots: [{ bytesTransferred: 100, totalBytes: 100 }],
				})
				const seen = collectProgress()

				await store.dispatch(registerTraveller(mockRegistrationData))

				expect(seen).toContainEqual({
					uploadedFiles: 1,
					totalFiles: 1,
					percent: 99,
				})
			})

			it('should never show 100% while the count trails the total', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				const tenFiles = {
					...mockRegistrationData,
					files: Array.from({ length: 10 }, (_, i) => ({
						name: `${i}.jpg`,
						file: new Blob(),
					})),
				}
				Array.from({ length: 10 }).forEach(() =>
					stubUpload({
						snapshots: [
							{ bytesTransferred: 50, totalBytes: 100 },
							{ bytesTransferred: 100, totalBytes: 100 },
						],
					}),
				)
				const seen = collectProgress()

				await store.dispatch(registerTraveller(tenFiles))

				const atFull = seen.filter(({ percent }) => percent === 100)
				expect(
					atFull.every(({ uploadedFiles }) => uploadedFiles === 10),
				).toBe(true)
				expect(
					seen.every(
						({ uploadedFiles, percent }) =>
							Math.min(uploadedFiles * 10, 99) <= percent,
					),
				).toBe(true)
				expect(seen.at(-1)).toEqual({
					uploadedFiles: 10,
					totalFiles: 10,
					percent: 100,
				})
			})

			it('should only dispatch when the visible value changes', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				stubUpload({
					snapshots: [
						{ bytesTransferred: 10, totalBytes: 100 },
						{ bytesTransferred: 10, totalBytes: 100 },
						{ bytesTransferred: 10, totalBytes: 100 },
					],
				})
				const seen = collectProgress()

				await store.dispatch(registerTraveller(mockRegistrationData))

				const tens = seen.filter(({ percent }) => percent === 10)
				expect(tens).toHaveLength(1)
			})

			it('should not report progress when there are no photos', async () => {
				fetch.mockResolvedValueOnce(okJson({ name: MOCK_USER.USER_ID }))
				const seen = collectProgress()

				await store.dispatch(
					registerTraveller({ ...mockRegistrationData, files: [] }),
				)

				expect(seen).toEqual([])
			})

			it('should clear the progress when an upload fails', async () => {
				stubUpload({ fail: true })

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('rejected')
				expect(selectUploadProgress(store.getState())).toBeNull()
			})
		})

		describe('failure scenarios', () => {
			it('should return error message when API response is not ok', async () => {
				fetch.mockResolvedValueOnce(failing())

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('rejected')
				expect(fetch).toHaveBeenCalledTimes(1)
				expect(handleApiError).toHaveBeenCalledWith(
					expect.objectContaining({
						message: ERROR_MESSAGES.FAILED_TO_REGISTER_TRAVELLER,
					}),
					`${API_ERROR_MESSAGE.REGISTER_TRAVELLER_CATCH}${MOCK_USER.USER_ID}.`,
				)

				const state = store.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.FAILED)
				expect(state.isTraveller).toBe(false)
				expect(state.travellers).toEqual([])
			})

			describe('cleaning up uploads', () => {
				const sixFiles = {
					...mockRegistrationData,
					files: Array.from({ length: 6 }, (_, i) => ({
						name: `${i}.jpg`,
						file: new Blob(),
					})),
				}

				const uploaded = (name) => ({
					on: (event, progress, error, complete) => complete(),
					snapshot: { ref: name },
				})

				it('should delete every uploaded file when the database write fails', async () => {
					fetch.mockResolvedValueOnce(failing())

					const result = await store.dispatch(
						registerTraveller(mockRegistrationData),
					)

					expect(result.meta.requestStatus).toBe('rejected')
					expect(deleteObject).toHaveBeenCalledTimes(
						1 + GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length,
					)
					expect(deleteObject).toHaveBeenCalledWith('mock-ref')
					GLOBAL.IMAGE_THUMBNAIL_WIDTHS.forEach((width) =>
						expect(deleteObject).toHaveBeenCalledWith(
							expect.stringContaining(`-${width}w-test.jpg`),
						),
					)
				})

				it('should delete every settled upload when one file fails', async () => {
					// The sixth file waits for a free upload slot and fails
					Array.from({ length: 6 }, (_, i) => `ref-${i}`).forEach(
						(name) =>
							uploadBytesResumable.mockImplementationOnce(() =>
								name === 'ref-5'
									? {
											on: (event, progress, error) =>
												error(new Error('boom')),
											snapshot: { ref: name },
										}
									: uploaded(name),
							),
					)

					const result = await store.dispatch(
						registerTraveller(sixFiles),
					)

					expect(result.meta.requestStatus).toBe('rejected')
					expect(fetch).not.toHaveBeenCalled()
					const deleted = deleteObject.mock.calls.map(
						([target]) => target,
					)
					const photos = deleted.filter((target) =>
						target.startsWith('ref-'),
					)
					expect(photos).toHaveLength(5)
					expect(new Set(photos)).toEqual(
						new Set(['ref-0', 'ref-1', 'ref-2', 'ref-3', 'ref-4']),
					)
					// The failing photo's thumbnails settle before the cleanup, so none are left behind
					expect(deleted.length - photos.length).toBe(
						6 * GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length,
					)
				})

				it('should still report the registration error when a cleanup delete fails', async () => {
					fetch.mockResolvedValueOnce(failing())
					deleteObject.mockRejectedValueOnce(new Error('denied'))

					const result = await store.dispatch(
						registerTraveller(mockRegistrationData),
					)

					expect(result.meta.requestStatus).toBe('rejected')
					expect(handleApiError).toHaveBeenCalledWith(
						expect.objectContaining({
							message:
								ERROR_MESSAGES.FAILED_TO_REGISTER_TRAVELLER,
						}),
						`${API_ERROR_MESSAGE.REGISTER_TRAVELLER_CATCH}${MOCK_USER.USER_ID}.`,
					)
				})

				it('should delete nothing when nothing was uploaded', async () => {
					fetch.mockResolvedValueOnce(failing())

					await store.dispatch(
						registerTraveller({
							...mockRegistrationData,
							files: [],
						}),
					)

					expect(deleteObject).not.toHaveBeenCalled()
				})

				it('should not delete anything after a successful registration', async () => {
					fetch.mockResolvedValueOnce(
						okJson({ name: MOCK_USER.USER_ID }),
					)

					await store.dispatch(
						registerTraveller(mockRegistrationData),
					)

					expect(deleteObject).not.toHaveBeenCalled()
				})
			})

			it('should report the registration as failed when the connection drops', async () => {
				fetch.mockRejectedValueOnce(
					new Error(API_ERROR_MESSAGE.NETWORK_ERROR),
				)

				const result = await store.dispatch(
					registerTraveller(mockRegistrationData),
				)

				expect(result.meta.requestStatus).toBe('rejected')
				expect(handleApiError).toHaveBeenCalledWith(
					expect.objectContaining({
						message: ERROR_MESSAGES.FAILED_TO_REGISTER_TRAVELLER,
					}),
					`${API_ERROR_MESSAGE.REGISTER_TRAVELLER_CATCH}${MOCK_USER.USER_ID}.`,
				)

				const state = store.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.FAILED)
				expect(state.isTraveller).toBe(false)
				expect(state.travellers).toEqual([])
			})
		})
	})

	describe('updateTraveller', () => {
		const kept = {
			url: 'https://storage.example.com/images/u/kept.jpg',
			dimensions: { width: 800, height: 600 },
			thumbnails: [
				{ width: 320, url: 'https://storage.example.com/k-320.jpg' },
			],
		}
		const removed = {
			url: 'https://storage.example.com/images/u/removed.jpg',
			dimensions: { width: 600, height: 800 },
			thumbnails: [
				{ width: 320, url: 'https://storage.example.com/r-320.jpg' },
			],
		}
		const existing = {
			...MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
			id: MOCK_USER.USER_ID,
			daysInCity: 8,
			registered: '2025-04-02T10:00:00.000Z',
			files: [kept.url, removed.url],
		}
		const edit = {
			firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
			lastName: MOCK_PEOPLE.AMARA.LAST_NAME,
			title: 'Cherry blossom week',
			tripDescription: 'Cherry blossom season.',
			tripStart: MOCK_TRIP_DATES.START,
			tripEnd: MOCK_TRIP_DATES.END,
			cities: [MOCK_LEGACY_CITIES.TOKYO.id],
			files: [],
			photos: [kept],
			removedPhotos: [removed],
		}

		const preloadStore = () =>
			configureTestStore({
				reducer: { travellers: travellersReducer },
				preloadedState: {
					travellers: {
						travellerName: '',
						isTraveller: true,
						travellers: [existing, { id: 'someone-else' }],
						selectedTraveller: existing,
						lastFetch: null,
						status: REQUEST_STATUS.IDLE,
						error: null,
						uploadProgress: null,
					},
				},
			})

		// The edit is one root update of each field plus the public summary
		const savedBody = () =>
			Object.fromEntries(
				Object.entries(savedUpdate())
					.filter(([path]) => path.startsWith('travellers/'))
					.map(([path, value]) => [path.split('/').at(-1), value]),
			)

		describe('success scenarios', () => {
			// Storage and compression are loaded on first use, so an edit that touches no photo never downloads them
			it('should not load Storage when no photo is added or removed', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())

				const result = await testStore.dispatch(
					updateTraveller({ ...edit, removedPhotos: [] }),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(getFirebaseStorage).not.toHaveBeenCalled()
				expect(deleteObject).not.toHaveBeenCalled()
			})

			it('should patch the edited fields and the kept photos, dropping the old length', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())

				const result = await testStore.dispatch(updateTraveller(edit))

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(fetch).toHaveBeenCalledWith(
					expect.stringContaining(`/.json?auth=${MOCK_USER.TOKEN}`),
					expect.objectContaining({ method: 'PATCH' }),
				)
				expect(savedBody()).toEqual({
					firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
					lastInitial: 'O',
					title: 'Cherry blossom week',
					tripDescription: 'Cherry blossom season.',
					tripStart: MOCK_TRIP_DATES.START,
					tripEnd: MOCK_TRIP_DATES.END,
					daysInCity: null,
					cities: [MOCK_LEGACY_CITIES.TOKYO.id],
					// No trip tags, home country or languages picked: null removes any the trip had
					whoWith: null,
					tripKinds: null,
					budget: null,
					homeCountry: null,
					languages: null,
					files: [kept.url],
					fileDimensions: [kept.dimensions],
					fileThumbnails: [kept.thumbnails],
					fileAlts: [null],
					fileCities: [null],
				})
				// registered is not part of an edit, so the stored date stays as it was
				expect(savedBody()).not.toHaveProperty('registered')
				expect(
					savedUpdate()[
						`travellerPrivate/${MOCK_USER.USER_ID}/lastName`
					],
				).toBe(MOCK_PEOPLE.AMARA.LAST_NAME)
				expect(result.payload.lastName).toBe(
					MOCK_PEOPLE.AMARA.LAST_NAME,
				)
				expect(
					savedUpdate()[`publicTrips/${MOCK_USER.USER_ID}`],
				).toEqual({
					firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
					lastInitial: 'O',
					title: 'Cherry blossom week',
					tripExcerpt: 'Cherry blossom season.',
					cities: [MOCK_LEGACY_CITIES.TOKYO.id],
					tripStart: MOCK_TRIP_DATES.START,
					tripEnd: MOCK_TRIP_DATES.END,
					daysInCity: null,
					photos: [
						{
							url: kept.url,
							dimensions: kept.dimensions,
							thumbnails: kept.thumbnails,
							alt: null,
						},
					],
				})
			})

			it('should delete each removed photo and its thumbnails only after the record is saved', async () => {
				const testStore = preloadStore()
				const order = []
				fetch.mockImplementationOnce(async () => {
					order.push('save')
					return okJson()
				})
				deleteObject.mockImplementation(async (target) => {
					order.push(target)
				})
				onTestFinished(() =>
					deleteObject.mockImplementation(() => Promise.resolve()),
				)

				await testStore.dispatch(updateTraveller(edit))

				expect(order).toEqual([
					'save',
					removed.url,
					removed.thumbnails[0].url,
				])
				expect(deleteObject).not.toHaveBeenCalledWith(kept.url)
			})

			it('should still save when a removed photo cannot be deleted', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())
				deleteObject
					.mockRejectedValueOnce(new Error('storage down'))
					.mockRejectedValueOnce(new Error('storage down'))

				const result = await testStore.dispatch(updateTraveller(edit))

				expect(result.meta.requestStatus).toBe('fulfilled')
			})

			it('should save new uploads in their chosen place among the kept photos', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())
				const added = {
					name: 'new.jpg',
					file: new Blob(),
					alt: 'Ueno Park',
					cityId: MOCK_LEGACY_CITIES.TOKYO.id,
				}

				await testStore.dispatch(
					updateTraveller({
						...edit,
						files: [added],
						photos: [
							added,
							{ ...kept, alt: '  Shibuya crossing ' },
						],
					}),
				)

				const body = savedBody()
				// Descriptions line up with the photos, trimmed
				expect(body.fileAlts).toEqual(['Ueno Park', 'Shibuya crossing'])
				// Cities line up the same way, a photo with none saved as null
				expect(body.fileCities).toEqual([
					MOCK_LEGACY_CITIES.TOKYO.id,
					null,
				])
				expect(body.files).toEqual([
					'https://mock-url.com/image.jpg',
					kept.url,
				])
				expect(body.fileDimensions).toEqual([
					expect.any(Object),
					kept.dimensions,
				])
				expect(body.fileThumbnails[0]).toHaveLength(
					GLOBAL.IMAGE_THUMBNAIL_WIDTHS.length,
				)
				expect(body.fileThumbnails[1]).toEqual(kept.thumbnails)
			})

			it.each([
				['trip tags', MOCK_TRIP_TAGS],
				['home country and languages', MOCK_TRAVELLER_PROFILE],
			])('should save changed %s', async (_, picked) => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())

				const result = await testStore.dispatch(
					updateTraveller({ ...edit, ...picked }),
				)

				expect(savedBody()).toMatchObject(picked)
				expect(result.payload).toMatchObject(picked)
			})

			it('should update the selected traveller, the list entry and the name', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(okJson())

				await testStore.dispatch(updateTraveller(edit))

				const state = testStore.getState().travellers
				expect(state.selectedTraveller).toMatchObject({
					id: MOCK_USER.USER_ID,
					tripDescription: 'Cherry blossom season.',
					files: [kept.url],
					registered: existing.registered,
				})
				expect(state.selectedTraveller).not.toHaveProperty(
					'daysInCity',
					8,
				)
				expect(state.travellers[0]).toMatchObject({
					firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
					files: [kept.url],
				})
				expect(state.travellers[1]).toEqual({ id: 'someone-else' })
				expect(state.travellerName).toBe(MOCK_PEOPLE.AMARA.FULL_NAME)
				expect(updateProfile).toHaveBeenCalledWith(MOCK_AUTH_USER, {
					displayName: MOCK_PEOPLE.AMARA.FULL_NAME,
				})
			})
		})

		describe('failure scenarios', () => {
			it('should reject with the save message, delete nothing kept or removed, and remove its own uploads', async () => {
				const testStore = preloadStore()
				fetch.mockResolvedValueOnce(failing())

				const result = await testStore.dispatch(
					updateTraveller({
						...edit,
						photos: [kept, { name: 'new.jpg', file: new Blob() }],
					}),
				)

				expect(result.meta.requestStatus).toBe('rejected')
				expect(result.payload).toContain(
					ERROR_MESSAGES.FAILED_TO_SAVE_TRIP,
				)
				expect(deleteObject).not.toHaveBeenCalledWith(removed.url)
				expect(deleteObject).not.toHaveBeenCalledWith(kept.url)
				expect(deleteObject).toHaveBeenCalledWith('mock-ref')

				const state = testStore.getState().travellers
				expect(state.selectedTraveller).toEqual(existing)
				expect(state.uploadProgress).toBeNull()
			})
		})
	})

	describe('loadTraveller', () => {
		const mockId = 'user123'
		const mockTravellerData = MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE

		describe('success scenarios', () => {
			it('should fetch and set selected traveller', async () => {
				fetch.mockResolvedValueOnce(okJson(mockTravellerData))

				const result = await store.dispatch(loadTraveller(mockId))

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(fetch.mock.calls[0][0]).toContain(
					`/travellers/${mockId}.json?auth=${MOCK_USER.TOKEN}`,
				)
				expect(result.payload).toEqual({
					...mockTravellerData,
					id: mockId,
				})

				const state = store.getState().travellers
				expect(state.selectedTraveller).toEqual({
					...mockTravellerData,
					id: mockId,
				})
				expect(state.status).toBe(REQUEST_STATUS.SUCCEEDED)
				// Only the owner may read the surname, so nobody else's is asked for
				expect(fetch).toHaveBeenCalledTimes(1)
			})

			it('still loads your own record when the surname cannot be read', async () => {
				fetch
					.mockResolvedValueOnce(okJson(mockTravellerData))
					.mockResolvedValueOnce(failing(401))

				const result = await store.dispatch(
					loadTraveller(MOCK_USER.USER_ID),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(result.payload).toMatchObject({
					id: MOCK_USER.USER_ID,
					lastName: null,
				})
			})

			it('adds the owner-only surname to your own record, for Edit', async () => {
				fetch
					.mockResolvedValueOnce(okJson(mockTravellerData))
					.mockResolvedValueOnce(okJson(MOCK_USER.LAST_NAME))

				const result = await store.dispatch(
					loadTraveller(MOCK_USER.USER_ID),
				)

				expect(fetch.mock.calls[1][0]).toContain(
					`/travellerPrivate/${MOCK_USER.USER_ID}/lastName.json`,
				)
				expect(result.payload).toEqual({
					...mockTravellerData,
					lastName: MOCK_USER.LAST_NAME,
					id: MOCK_USER.USER_ID,
				})
			})
		})

		describe('failure scenarios', () => {
			it.each([
				[
					'a failed response',
					() => fetch.mockResolvedValueOnce(failing(404)),
				],
				[
					'a network error',
					() =>
						fetch.mockRejectedValueOnce(
							new Error(API_ERROR_MESSAGE.NETWORK_ERROR),
						),
				],
			])('should reject on %s', async (_, arrange) => {
				arrange()

				const result = await store.dispatch(loadTraveller(mockId))

				expect(result.meta.requestStatus).toBe('rejected')
				expect(handleApiError).toHaveBeenCalled()

				const state = store.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.FAILED)
				expect(state.error).toContain(
					`${API_ERROR_MESSAGE.LOAD_TRAVELLER_CATCH}${mockId}`,
				)
			})

			it('should handle missing data (valid 200 OK but null body)', async () => {
				fetch.mockResolvedValueOnce(okJson(null))

				const result = await store.dispatch(loadTraveller(mockId))

				expect(result.meta.requestStatus).toBe('rejected')
				const state = store.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.FAILED)
			})

			it('should clear a persisted selected traveller that no longer exists', async () => {
				fetch.mockResolvedValueOnce(okJson(mockTravellerData))
				await store.dispatch(loadTraveller(mockId))
				expect(
					store.getState().travellers.selectedTraveller,
				).not.toBeNull()

				fetch.mockResolvedValueOnce(okJson(null))
				await store.dispatch(loadTraveller(mockId))

				expect(store.getState().travellers.selectedTraveller).toBeNull()
			})
		})
	})

	describe('loadTravellers', () => {
		describe('success scenarios', () => {
			it('should return cached travellers when shouldUpdate returns false', async () => {
				const recentTimestamp =
					new Date().getTime() - MOCK_TIME.THIRTY_SECONDS_AGO
				const cachedTravellers = [MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE]

				store = configureTestStore({
					reducer: {
						travellers: travellersReducer,
					},
					preloadedState: {
						travellers: {
							travellerName: '',
							isTraveller: false,
							travellers: cachedTravellers,
							lastFetch: recentTimestamp,
							status: REQUEST_STATUS.IDLE,
							error: null,
						},
					},
				})

				const fetchSpy = vi.spyOn(global, 'fetch')

				const result = await store.dispatch(
					loadTravellers({ forceRefresh: false }),
				)

				expect(result.payload).toEqual(cachedTravellers)
				expect(fetchSpy).not.toHaveBeenCalled()

				fetchSpy.mockRestore()
			})

			it('should fetch fresh data when forceRefresh is true', async () => {
				const recentTimestamp =
					new Date().getTime() - MOCK_TIME.THIRTY_SECONDS_AGO
				const cachedTravellers = [MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE]

				const testStore = configureTestStore({
					reducer: {
						travellers: travellersReducer,
					},
					preloadedState: {
						travellers: {
							travellerName: '',
							isTraveller: false,
							travellers: cachedTravellers,
							lastFetch: recentTimestamp,
							status: REQUEST_STATUS.IDLE,
							error: null,
						},
					},
				})

				const freshTravellers = [MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO]
				global.fetch.mockResolvedValueOnce(
					okJson({
						user2: MOCK_TRAVELLERS.SAMPLE_TRAVELLER_TWO,
					}),
				)

				const result = await testStore.dispatch(
					loadTravellers({ forceRefresh: true }),
				)

				expect(result.payload).toEqual(freshTravellers)
				expect(global.fetch).toHaveBeenCalled()
			})

			it('should update lastFetch timestamp after successful fetch', async () => {
				const beforeFetch = new Date().getTime()

				global.fetch.mockResolvedValueOnce(
					okJson(MOCK_API_RESPONSES.TRAVELLERS_RESPONSE),
				)

				await store.dispatch(loadTravellers({ forceRefresh: true }))

				const afterFetch = new Date().getTime()
				const state = store.getState().travellers

				expect(state.lastFetch).toBeGreaterThanOrEqual(beforeFetch)
				expect(state.lastFetch).toBeLessThanOrEqual(afterFetch)
			})
		})

		describe('error scenarios', () => {
			it.each([
				[
					'a failed response',
					() => fetch.mockResolvedValueOnce(failing()),
					`${API_ERROR_MESSAGE.UPDATE_TRAVELLERS_CATCH}: ${ERROR_MESSAGES.REQUEST_ERROR}`,
				],
				[
					'a network error',
					() =>
						fetch.mockRejectedValueOnce(
							new Error(API_ERROR_MESSAGE.NETWORK_ERROR),
						),
					ERROR_MESSAGES.NETWORK_CONNECTION_ERROR,
				],
			])(
				'should give a readable message for %s',
				async (_, arrange, expected) => {
					arrange()

					const result = await store.dispatch(
						loadTravellers({ forceRefresh: true }),
					)

					expect(result.payload).toBe(expected)
				},
			)
		})
	})

	describe('deleteTraveller', () => {
		const travellerId = 'traveller-to-delete'
		const files = [
			'https://storage.example.com/images/traveller-to-delete/one.jpg',
			'https://storage.example.com/images/traveller-to-delete/two.jpg',
		]
		const remainingTraveller = {
			...MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE,
			id: 'remaining-traveller',
		}

		const preloadStore = () =>
			configureTestStore({
				reducer: { travellers: travellersReducer },
				preloadedState: {
					travellers: {
						travellerName: '',
						isTraveller: false,
						travellers: [
							remainingTraveller,
							{ id: travellerId, files },
						],
						selectedTraveller: { id: travellerId },
						lastFetch: new Date().getTime(),
						status: REQUEST_STATUS.IDLE,
						error: null,
					},
				},
			})

		const isMessagesUpdate = (options) =>
			Object.keys(JSON.parse(options?.body ?? '{}')).some((path) =>
				path.startsWith('userConversations/'),
			)

		const messagesUpdates = () =>
			fetch.mock.calls.filter(([, options]) => isMessagesUpdate(options))

		const mockFetchByUrl = ({
			travellerOk = true,
			messagesOk = true,
		} = {}) =>
			fetch.mockImplementation(async (url, options) => {
				// The record and its public summary go in one root update, the messages in another
				if (url.includes('/.json')) {
					return {
						ok: isMessagesUpdate(options)
							? messagesOk
							: travellerOk,
					}
				}
				if (options?.method === 'GET') {
					return okJson({
						[remainingTraveller.id]: remainingTraveller,
					})
				}
				throw new Error(`Unexpected request: ${url}`)
			})

		describe('success scenarios', () => {
			it('should delete the record, images and messages, then force a list refresh', async () => {
				const testStore = preloadStore()
				mockFetchByUrl()

				const result = await testStore.dispatch(
					deleteTraveller({ travellerId, files }),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(fetch).toHaveBeenCalledWith(
					expect.stringContaining(`/.json?auth=${MOCK_USER.TOKEN}`),
					expect.objectContaining({ method: 'PATCH' }),
				)
				expect(savedUpdate(0)).toEqual({
					[`travellers/${travellerId}`]: null,
					[`travellerPrivate/${travellerId}`]: null,
					[`publicTrips/${travellerId}`]: null,
				})
				expect(getFirebaseStorage).toHaveBeenCalled()
				files.forEach((file) =>
					expect(ref).toHaveBeenCalledWith(undefined, file),
				)
				expect(deleteObject).toHaveBeenCalledTimes(files.length)
				expect(savedUpdate(1)).toEqual({
					[`userConversations/${travellerId}`]: null,
					[`legacyMessages/${travellerId}`]: null,
					[`messageSentAt/${travellerId}`]: null,
				})
				// The cache is still fresh, so a GET proves the refresh was forced
				expect(fetch).toHaveBeenCalledWith(
					expect.stringContaining('/travellers.json'),
					expect.objectContaining({ method: 'GET' }),
				)

				const state = testStore.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.SUCCEEDED)
				expect(state.travellers.map(({ id }) => id)).toEqual([
					remainingTraveller.id,
				])
				expect(state.selectedTraveller).toBeNull()
			})

			it('should stop the user being a traveller when they delete their own profile', async () => {
				const testStore = configureTestStore({
					reducer: { travellers: travellersReducer },
					preloadedState: {
						travellers: {
							travellerName: MOCK_PEOPLE.AMARA.FULL_NAME,
							isTraveller: true,
							travellers: [{ id: MOCK_USER.USER_ID, files }],
							selectedTraveller: null,
							lastFetch: new Date().getTime(),
							status: REQUEST_STATUS.IDLE,
							error: null,
						},
					},
				})
				fetch.mockImplementation(async (url, options) =>
					options?.method === 'GET' ? okJson(null) : okJson(),
				)

				const result = await testStore.dispatch(
					deleteTraveller({ travellerId: MOCK_USER.USER_ID, files }),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				const state = testStore.getState().travellers
				expect(state.isTraveller).toBe(false)
				expect(state.travellerName).toBe('')
			})

			// tripPhotos.test.js owns the index-keyed object case
			it('should delete each thumbnail too', async () => {
				const testStore = preloadStore()
				mockFetchByUrl()
				const thumbnail = (name) => ({
					width: 320,
					url: `https://storage.example.com/${name}`,
				})

				const result = await testStore.dispatch(
					deleteTraveller({
						travellerId,
						files,
						fileThumbnails: [
							[thumbnail('one-320w'), thumbnail('one-640w')],
							[thumbnail('two-320w')],
						],
					}),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(deleteObject).toHaveBeenCalledTimes(files.length + 3)
				;['one-320w', 'one-640w', 'two-320w'].forEach((name) =>
					expect(ref).toHaveBeenCalledWith(
						undefined,
						`https://storage.example.com/${name}`,
					),
				)
			})

			it('should skip Storage when the traveller has no images', async () => {
				const testStore = preloadStore()
				mockFetchByUrl()

				const result = await testStore.dispatch(
					deleteTraveller({ travellerId }),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
				expect(deleteObject).not.toHaveBeenCalled()
			})

			it('should treat an already-missing image as deleted', async () => {
				const testStore = preloadStore()
				mockFetchByUrl()
				deleteObject.mockRejectedValueOnce({
					code: API_ERROR_MESSAGE.STORAGE_OBJECT_NOT_FOUND,
				})

				const result = await testStore.dispatch(
					deleteTraveller({ travellerId, files }),
				)

				expect(result.meta.requestStatus).toBe('fulfilled')
			})
		})

		describe('failure scenarios', () => {
			it.each([
				[
					'the record delete fails, without touching Storage',
					() => mockFetchByUrl({ travellerOk: false }),
					() => expect(deleteObject).not.toHaveBeenCalled(),
				],
				[
					'an image delete fails, before the messages',
					() => {
						mockFetchByUrl()
						deleteObject.mockRejectedValueOnce({
							code: 'storage/unauthorized',
						})
					},
					() => expect(messagesUpdates()).toEqual([]),
				],
				[
					'the messages delete fails',
					() => mockFetchByUrl({ messagesOk: false }),
					() => {},
				],
				[
					'a network error',
					() =>
						fetch.mockRejectedValueOnce(
							new Error(API_ERROR_MESSAGE.NETWORK_ERROR),
						),
					() => expect(handleApiError).toHaveBeenCalled(),
				],
			])('should reject when %s', async (_, arrange, check) => {
				const testStore = preloadStore()
				arrange()

				const result = await testStore.dispatch(
					deleteTraveller({ travellerId, files }),
				)

				expect(result.meta.requestStatus).toBe('rejected')
				check()

				const state = testStore.getState().travellers
				expect(state.status).toBe(REQUEST_STATUS.FAILED)
				expect(state.error).toContain(
					`${API_ERROR_MESSAGE.DELETE_TRAVELLER_CATCH}${travellerId}`,
				)
				expect(state.travellers).toHaveLength(2)
			})
		})
	})

	describe('deleteAccountTrip', () => {
		const photos = ['photo-one', 'photo-two', 'photo-two-thumb']

		it('should remove the record and its summary, then every photo in the folder', async () => {
			fetch.mockResolvedValue({ ok: true })
			listAll.mockResolvedValueOnce({ items: photos })

			const result = await store.dispatch(deleteAccountTrip())

			expect(result.meta.requestStatus).toBe('fulfilled')
			expect(savedUpdate(0)).toEqual({
				[`travellers/${MOCK_USER.USER_ID}`]: null,
				[`travellerPrivate/${MOCK_USER.USER_ID}`]: null,
				[`publicTrips/${MOCK_USER.USER_ID}`]: null,
			})
			expect(ref).toHaveBeenCalledWith(
				undefined,
				`images/${MOCK_USER.USER_ID}`,
			)
			photos.forEach((photo) =>
				expect(deleteObject).toHaveBeenCalledWith(photo),
			)
		})

		it.each([
			[
				'the record update fails',
				() => fetch.mockResolvedValue({ ok: false }),
			],
			[
				'a photo cannot be deleted',
				() => {
					fetch.mockResolvedValue({ ok: true })
					listAll.mockResolvedValueOnce({ items: photos })
					deleteObject.mockRejectedValueOnce(new Error('denied'))
				},
			],
		])('should reject when %s', async (_, arrange) => {
			arrange()

			const result = await store.dispatch(deleteAccountTrip())

			expect(result.meta.requestStatus).toBe('rejected')
			expect(handleApiError).toHaveBeenCalledWith(
				expect.anything(),
				`${API_ERROR_MESSAGE.DELETE_ACCOUNT_TRIP_CATCH}${MOCK_USER.USER_ID}.`,
			)
		})
	})

	describe('checkIsTraveller', () => {
		it('should clear a stale travellerName when the record no longer exists', async () => {
			store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))
			global.fetch.mockResolvedValueOnce(okJson(null))

			await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

			expect(store.getState().travellers.travellerName).toBe('')
		})

		describe('success scenarios', () => {
			it('should set isTraveller to true when the traveller record exists', async () => {
				global.fetch.mockResolvedValueOnce(
					okJson({ firstName: true, lastName: true }),
				)

				await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

				expect(global.fetch).toHaveBeenCalledWith(
					expect.stringContaining(
						`/travellers/${MOCK_USER.USER_ID}.json?auth=${MOCK_USER.TOKEN}&shallow=true`,
					),
					expect.any(Object),
				)
				expect(store.getState().travellers).toMatchObject({
					isTraveller: true,
					isTravellerCheckedFor: MOCK_USER.USER_ID,
				})
			})

			it('should take travellerName from the record when the Auth display name is missing', async () => {
				const json = (value) => okJson(value)
				global.fetch
					.mockResolvedValueOnce(json({ firstName: true }))
					.mockResolvedValueOnce(json(MOCK_PEOPLE.ADA.FIRST_NAME))
					.mockResolvedValueOnce(json(MOCK_PEOPLE.ADA.LAST_NAME))

				await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

				expect(global.fetch).toHaveBeenCalledWith(
					expect.stringContaining(
						`/travellers/${MOCK_USER.USER_ID}/firstName.json`,
					),
					expect.any(Object),
				)
				expect(global.fetch).toHaveBeenCalledWith(
					expect.stringContaining(
						`/travellerPrivate/${MOCK_USER.USER_ID}/lastName.json`,
					),
					expect.any(Object),
				)
				expect(store.getState().travellers.travellerName).toBe(
					MOCK_PEOPLE.ADA.FULL_NAME,
				)
			})

			it('should still confirm the traveller, keeping the session name, when the record name cannot be read', async () => {
				store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))
				global.fetch
					.mockResolvedValueOnce(okJson({ firstName: true }))
					.mockResolvedValueOnce(failing())
					.mockResolvedValueOnce(failing())

				const result = await store.dispatch(
					checkIsTraveller(MOCK_USER.USER_ID),
				)

				expect(result.payload).toBe(true)
				expect(store.getState().travellers).toMatchObject({
					isTraveller: true,
					travellerName: MOCK_USER.FULL_NAME,
				})
			})

			it('should keep the record answer when the session is reported again after it', async () => {
				global.fetch.mockResolvedValueOnce(okJson(null))
				await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

				// The SDK reports the user again on every token renewal; a stale display name must not come back
				store.dispatch({
					type: 'authentication/setSession',
					payload: { userName: MOCK_USER.FULL_NAME },
				})

				expect(store.getState().travellers.travellerName).toBe('')
			})

			it('should set isTraveller to false when there is no traveller record', async () => {
				store.dispatch(setIsTraveller(true))
				global.fetch.mockResolvedValueOnce(okJson(null))

				await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

				expect(store.getState().travellers.isTraveller).toBe(false)
			})
		})

		describe('failure scenarios', () => {
			it('should keep the last known value when the request fails', async () => {
				store.dispatch(setIsTraveller(true))
				global.fetch.mockResolvedValueOnce(failing())

				const result = await store.dispatch(
					checkIsTraveller(MOCK_USER.USER_ID),
				)

				expect(result.payload).toBe(
					`${API_ERROR_MESSAGE.CHECK_IS_TRAVELLER_CATCH}${MOCK_USER.USER_ID}.: ${ERROR_MESSAGES.REQUEST_ERROR}`,
				)
				expect(store.getState().travellers).toMatchObject({
					isTraveller: true,
					isTravellerCheckedFor: MOCK_USER.USER_ID,
				})
			})
		})
	})

	describe('logout', () => {
		it.each([
			['clearUser', () => authActions.clearUser()],
			['logout fulfilled', () => logout.fulfilled(undefined, 'req')],
			['logout rejected', () => logout.rejected(null, 'req')],
		])(
			'should reset isTraveller, travellerName and selectedTraveller on %s',
			async (_, action) => {
				store.dispatch(
					loadTraveller.fulfilled(
						{ id: 'other', firstName: MOCK_PEOPLE.ADA.FIRST_NAME },
						'req',
						'other',
					),
				)
				store.dispatch(setTravellerName(MOCK_USER.FULL_NAME))
				global.fetch.mockResolvedValueOnce(okJson({ firstName: true }))
				await store.dispatch(checkIsTraveller(MOCK_USER.USER_ID))

				store.dispatch(action())

				expect(store.getState().travellers).toMatchObject({
					isTraveller: false,
					isTravellerCheckedFor: null,
					travellerName: '',
					selectedTraveller: null,
				})
			},
		)

		it('should drop the signed-in list, which is persisted, on logout', () => {
			store.dispatch(
				setTravellers([MOCK_TRAVELLERS.SAMPLE_TRAVELLER_ONE]),
			)

			store.dispatch(logout.fulfilled(undefined, 'req'))

			expect(store.getState().travellers).toMatchObject({
				travellers: [],
				lastFetch: null,
			})
		})
	})

	describe('loadPublicTrips', () => {
		it('should read the public summaries without a token, newest trip first', async () => {
			fetch.mockResolvedValueOnce(
				okJson({
					older: {
						firstName: MOCK_PEOPLE.KOFI.FIRST_NAME,
						tripStart: '2024-04-02',
					},
					undated: { firstName: 'Noor', daysInCity: 5 },
					newer: {
						firstName: MOCK_PEOPLE.AMARA.FIRST_NAME,
						tripStart: MOCK_TRIP_DATES.START,
					},
				}),
			)

			const result = await store.dispatch(loadPublicTrips())

			const [url, options] = fetch.mock.calls[0]
			expect(url).toContain('/publicTrips.json')
			expect(url).not.toContain('auth=')
			expect(options.method).toBe('GET')
			expect(result.payload.map(({ id }) => id)).toEqual([
				'newer',
				'older',
				'undated',
			])
			expect(selectPublicTrips(store.getState())).toEqual(result.payload)
		})

		it('should return an empty list when nobody has a trip yet', async () => {
			fetch.mockResolvedValueOnce(okJson(null))

			const result = await store.dispatch(loadPublicTrips())

			expect(result.payload).toEqual([])
		})

		it('should reject with the handled error and keep the last list', async () => {
			fetch.mockResolvedValueOnce(failing())
			handleApiError.mockReturnValueOnce(MOCK_ERROR_MESSAGES.LOAD_FAILED)

			const result = await store.dispatch(loadPublicTrips())

			expect(result.meta.requestStatus).toBe('rejected')
			expect(result.payload).toBe(MOCK_ERROR_MESSAGES.LOAD_FAILED)
			expect(selectPublicTrips(store.getState())).toEqual([])
		})
	})

	describe('reducer actions', () => {
		describe('setTravellers', () => {
			it.each([
				['some travellers', [MOCK_TRAVELLERS.TEST_TRAVELLER]],
				['no travellers', []],
			])('should set travellers for %s', (_, travellers) => {
				store.dispatch(setTravellers(travellers))

				expect(store.getState().travellers.travellers).toEqual(
					travellers,
				)
			})
		})
	})

	describe('selectors', () => {
		beforeEach(() => {
			store.dispatch(setTravellers([MOCK_TRAVELLERS.TEST_TRAVELLER]))
			store.dispatch(setIsTraveller(true))
			store.dispatch(setTravellerName(MOCK_TRAVELLERS.TEST_NAME))
		})

		it('should read the travellers, flags and name from state', () => {
			const state = store.getState()

			expect(selectTravellers(state)).toEqual([
				MOCK_TRAVELLERS.TEST_TRAVELLER,
			])
			expect(selectIsTraveller(state)).toBe(true)
			expect(selectTravellerName(state)).toBe(MOCK_TRAVELLERS.TEST_NAME)
		})

		it.each([
			[
				'the check has resolved for the current user',
				MOCK_USER.USER_ID,
				MOCK_USER.USER_ID,
				true,
			],
			['the check is still pending', null, MOCK_USER.USER_ID, false],
			[
				'the check was for a different user',
				'other-user',
				MOCK_USER.USER_ID,
				false,
			],
			['no user is logged in', null, null, false],
		])(
			'should return isTravellerKnown when %s',
			(_, isTravellerCheckedFor, userId, expected) => {
				const result = selectIsTravellerKnown({
					travellers: { isTravellerCheckedFor },
					authentication: { userId },
				})
				expect(result).toBe(expected)
			},
		)

		it.each([
			['a visitor', null, null, false, false],
			[
				'a user the check has not reached',
				MOCK_USER.USER_ID,
				null,
				false,
				true,
			],
			[
				'a known non-traveller',
				MOCK_USER.USER_ID,
				MOCK_USER.USER_ID,
				false,
				true,
			],
			[
				'a known traveller',
				MOCK_USER.USER_ID,
				MOCK_USER.USER_ID,
				true,
				false,
			],
		])(
			'should say whether %s has the Travellers controls row',
			(_, userId, isTravellerCheckedFor, isTraveller, expected) => {
				// Not Once: reselect calls its inputs twice on a first run, to check they are stable
				selectUserId.mockReturnValue(userId)
				onTestFinished(() =>
					selectUserId.mockReturnValue(MOCK_USER.USER_ID),
				)
				expect(
					selectHasTravellersControlsRow({
						travellers: { isTraveller, isTravellerCheckedFor },
						authentication: { userId },
					}),
				).toBe(expected)
			},
		)

		it('should return selectedTraveller from state', () => {
			// Manually set selectedTraveller state
			const mockState = {
				travellers: {
					selectedTraveller: MOCK_TRAVELLERS.TEST_TRAVELLER,
				},
			}
			const result = selectSelectedTraveller(mockState)
			expect(result).toEqual(MOCK_TRAVELLERS.TEST_TRAVELLER)
		})
	})
})
