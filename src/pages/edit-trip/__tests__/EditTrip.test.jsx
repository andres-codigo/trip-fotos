import { useEffect, useState } from 'react'
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react'
import { Provider } from 'react-redux'
import {
	createMemoryRouter,
	RouterProvider,
	useLocation,
} from 'react-router-dom'
import configureTestStore from '@/testUtils/configureTestStore'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import {
	DISCARD_CHANGES_DIALOG,
	EDIT_TRIP,
	TRAVELLER_DETAIL,
	VERIFY_EMAIL_NOTE,
	MOCK_LEGACY_CITIES,
	MOCK_NEW_YEAR_TRIP_DATES,
	MOCK_PEOPLE,
} from '@/constants/test'
import { ERROR_MESSAGES } from '@/constants/errors'
import { GLOBAL, PATHS } from '@/constants/ui'
import {
	DISCARD_CHANGES_CONFIG,
	EDIT_TRIP_CONFIG,
	TRAVELLER_DETAIL_CONFIG,
	TRAVELLER_REGISTRATION_TEXT,
	TRIP_PHOTOS_CONFIG,
} from '@/constants/travellers'

import EditTrip from '@/pages/edit-trip/EditTrip'
import authenticationReducer from '@/store/slices/authenticationSlice'
import travellersReducer from '@/store/slices/travellersSlice'
import { VERIFY_EMAIL_PROMPT_CONFIG } from '@/constants/auth'

const MOCK_FORM_ID = 'mock-form'
const PROBE_ID = 'probe'

const { mockUpdate, mockDelete } = vi.hoisted(() => ({
	mockUpdate: vi.fn(),
	mockDelete: vi.fn(),
}))

vi.mock('@/store/slices/travellersSlice', async (importOriginal) => {
	const actual = await importOriginal()
	const { createAsyncThunk } = await import('@reduxjs/toolkit')
	const settle =
		(fn) =>
		async (arg, { rejectWithValue }) => {
			try {
				return await fn(arg)
			} catch (error) {
				return rejectWithValue(error)
			}
		}
	return {
		...actual,
		updateTraveller: createAsyncThunk('test/update', settle(mockUpdate)),
		deleteTraveller: createAsyncThunk('test/delete', settle(mockDelete)),
	}
})

// The real form is covered by its own tests; this stand-in keeps local edits so a remount would show
vi.mock(
	'@/components/forms/traveller-registration/TravellerRegistrationForm',
	() => ({
		default: function MockForm({
			isLoading,
			onSubmit,
			initialTraveller,
			title,
			submitLabel,
			actions,
			backLink,
			focusPhotos,
			onDirtyChange,
		}) {
			const [firstName, setFirstName] = useState(
				initialTraveller.firstName,
			)
			const isDirty = firstName !== initialTraveller.firstName
			useEffect(() => {
				onDirtyChange(isDirty)
			}, [isDirty, onDirtyChange])
			return (
				<form
					data-cy={MOCK_FORM_ID}
					data-loading={String(Boolean(isLoading))}
					onSubmit={(event) => {
						event.preventDefault()
						onSubmit({ firstName })
					}}>
					{backLink}
					<h1>{title}</h1>
					<label>
						{TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL}
						<input
							value={firstName}
							onChange={(event) =>
								setFirstName(event.target.value)
							}
						/>
					</label>
					<label>
						{TRIP_PHOTOS_CONFIG.LEGEND}
						{/* The real form focuses its uploader the same way */}
						<input
							type="file"
							autoFocus={focusPhotos}
						/>
					</label>
					{actions}
					<button type="submit">{submitLabel}</button>
				</form>
			)
		},
	}),
)

const traveller = {
	firstName: MOCK_PEOPLE.ADA.FIRST_NAME,
	lastName: MOCK_PEOPLE.ADA.LAST_NAME,
	tripDescription: 'A long trip.',
	tripStart: MOCK_NEW_YEAR_TRIP_DATES.START,
	tripEnd: MOCK_NEW_YEAR_TRIP_DATES.END,
	cities: [MOCK_LEGACY_CITIES.TOKYO.id],
	files: ['https://img/0.jpg', 'https://img/1.jpg'],
	fileThumbnails: [{ url: 'https://img/0-t.jpg' }],
}

const stubFetch = ({ data = traveller } = {}) =>
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue({ ok: true, json: async () => data }),
	)

const LocationProbe = () => {
	const location = useLocation()
	return (
		<div data-cy={PROBE_ID}>
			{location.pathname}|{location.state?.alertMessage ?? ''}
		</div>
	)
}

const renderPage = ({
	id = 'me',
	userId = 'me',
	hash = '',
	emailVerified = true,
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
				emailVerified,
			},
		},
	})

	return render(
		<Provider store={store}>
			<RouterProvider
				router={createMemoryRouter(
					[
						{ path: PATHS.EDIT_TRAVELLER, element: <EditTrip /> },
						{
							path: PATHS.TRAVELLER_DETAIL,
							element: <LocationProbe />,
						},
						{ path: PATHS.TRAVELLERS, element: <LocationProbe /> },
					],
					{
						initialEntries: [
							`${PATHS.TRAVELLERS}/${id}/edit${hash}`,
						],
					},
				)}
			/>
		</Provider>,
	)
}

const openDeleteDialog = async () => {
	fireEvent.click(await screen.findByTestId(EDIT_TRIP.DELETE))
	return screen.findByTestId(EDIT_TRIP.DELETE_DIALOG)
}

describe('<EditTrip />', () => {
	beforeEach(() => {
		stubFetch()
		mockUpdate.mockReset()
		mockDelete.mockReset()
	})
	afterEach(() => vi.unstubAllGlobals())

	it("redirects to the traveller's detail page for another user's id", async () => {
		renderPage({ id: 'someone-else' })
		expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
			`${PATHS.TRAVELLERS}/someone-else|`,
		)
		expect(fetch).not.toHaveBeenCalled()
	})

	it('shows a spinner while loading', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() => new Promise(() => {})),
		)
		renderPage()
		await act(async () => {})
		expect(screen.getByTestId(TRAVELLER_DETAIL.SPINNER)).toBeInTheDocument()
		expect(screen.queryByTestId(MOCK_FORM_ID)).not.toBeInTheDocument()
	})

	it('shows the not-found card when the record is missing', async () => {
		stubFetch({ data: null })
		renderPage()
		expect(
			await screen.findByTestId(TRAVELLER_DETAIL.NOT_FOUND),
		).toHaveTextContent(TRAVELLER_DETAIL_CONFIG.NOT_FOUND_MESSAGE)
		expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
		expect(screen.queryByTestId(MOCK_FORM_ID)).not.toBeInTheDocument()
	})

	it('prefills the form, links back to the trip and has one h1', async () => {
		renderPage()
		expect(
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			),
		).toHaveValue(MOCK_PEOPLE.ADA.FIRST_NAME)
		expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
			EDIT_TRIP_CONFIG.TITLE,
		)
		expect(screen.getByTestId(EDIT_TRIP.BACK_TO_TRIP)).toHaveAttribute(
			'href',
			`${PATHS.TRAVELLERS}/me`,
		)
		expect(screen.getByTestId(EDIT_TRIP.CANCEL)).toHaveAttribute(
			'href',
			`${PATHS.TRAVELLERS}/me`,
		)
		expect(
			screen.getByLabelText(TRIP_PHOTOS_CONFIG.LEGEND),
		).not.toHaveFocus()
		expect(screen.getByTestId(EDIT_TRIP.DELETE_SECTION)).toHaveTextContent(
			EDIT_TRIP_CONFIG.DELETE_SUMMARY(2),
		)
	})

	it('shows the verify note in place of the form for an unverified account, keeping Delete', async () => {
		renderPage({ emailVerified: false })
		expect(
			await screen.findByTestId(VERIFY_EMAIL_NOTE.ROOT),
		).toHaveTextContent(VERIFY_EMAIL_PROMPT_CONFIG.EDIT_NOTE)
		expect(screen.queryByTestId(MOCK_FORM_ID)).not.toBeInTheDocument()
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
			EDIT_TRIP_CONFIG.TITLE,
		)
		expect(screen.getByTestId(EDIT_TRIP.DELETE_SECTION)).toBeInTheDocument()
	})

	it('focuses the photos field for the photos anchor', async () => {
		renderPage({ hash: '#photos' })
		expect(
			await screen.findByLabelText(TRIP_PHOTOS_CONFIG.LEGEND),
		).toHaveFocus()
	})

	it('saves and returns to the trip with the saved alert', async () => {
		let resolve
		mockUpdate.mockReturnValue(
			new Promise((r) => {
				resolve = r
			}),
		)
		renderPage()
		fireEvent.change(
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			),
			{
				target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
			},
		)
		fireEvent.click(screen.getByText(EDIT_TRIP_CONFIG.SAVE_LABEL))

		expect(
			await screen.findByTestId(EDIT_TRIP.SAVING_DIALOG),
		).toHaveTextContent(
			`${GLOBAL.SAVING_DIALOG.MESSAGE}${GLOBAL.SAVING_DIALOG.SAVING}`,
		)
		expect(mockUpdate).toHaveBeenCalledWith({
			firstName: MOCK_PEOPLE.GRACE.FIRST_NAME,
		})

		resolve({
			...traveller,
			id: 'me',
			firstName: MOCK_PEOPLE.GRACE.FIRST_NAME,
		})
		expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
			`${PATHS.TRAVELLERS}/me|${EDIT_TRIP_CONFIG.SAVED_MESSAGE}`,
		)
	})

	it('shows the error dialog on a failed save and keeps the edits', async () => {
		mockUpdate.mockRejectedValue('Upload failed.')
		renderPage()
		fireEvent.change(
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			),
			{
				target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
			},
		)
		fireEvent.click(screen.getByText(EDIT_TRIP_CONFIG.SAVE_LABEL))

		expect(
			await screen.findByTestId(EDIT_TRIP.ERROR_DIALOG),
		).toHaveTextContent('Upload failed.')
		expect(
			screen.queryByTestId(EDIT_TRIP.SAVING_DIALOG),
		).not.toBeInTheDocument()
		expect(
			screen.getByLabelText(TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL),
		).toHaveValue(MOCK_PEOPLE.GRACE.FIRST_NAME)
	})

	it('falls back to the save error message for an unknown failure', async () => {
		mockUpdate.mockRejectedValue(null)
		renderPage()
		fireEvent.click(await screen.findByText(EDIT_TRIP_CONFIG.SAVE_LABEL))

		expect(
			await screen.findByTestId(EDIT_TRIP.ERROR_DIALOG),
		).toHaveTextContent(ERROR_MESSAGES.FAILED_TO_SAVE_TRIP)
	})

	it('opens the delete dialog with Cancel focused and returns focus on cancel', async () => {
		renderPage()
		const dialog = await openDeleteDialog()

		expect(dialog).toHaveTextContent(EDIT_TRIP_CONFIG.DELETE_DIALOG_TITLE)
		expect(dialog).toHaveTextContent(
			EDIT_TRIP_CONFIG.DELETE_DIALOG_MESSAGE(2),
		)
		const cancel = within(dialog).getByTestId(EDIT_TRIP.DELETE_CANCEL)
		await waitFor(() => expect(cancel).toHaveFocus())

		fireEvent.click(cancel)
		await waitFor(() =>
			expect(
				screen.queryByTestId(EDIT_TRIP.DELETE_DIALOG),
			).not.toBeInTheDocument(),
		)
		await waitFor(() =>
			expect(screen.getByTestId(EDIT_TRIP.DELETE)).toHaveFocus(),
		)
		expect(mockDelete).not.toHaveBeenCalled()
	})

	it('deletes the trip and goes to Travellers with the deleted alert', async () => {
		let resolve
		mockDelete.mockReturnValue(
			new Promise((r) => {
				resolve = r
			}),
		)
		renderPage()
		fireEvent.change(
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			),
			{
				target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
			},
		)
		const dialog = await openDeleteDialog()
		fireEvent.click(within(dialog).getByTestId(EDIT_TRIP.DELETE_CONFIRM))

		expect(await screen.findByTestId(EDIT_TRIP.DELETING)).toHaveTextContent(
			EDIT_TRIP_CONFIG.DELETING_MESSAGE,
		)
		expect(mockDelete).toHaveBeenCalledWith({
			travellerId: 'me',
			files: traveller.files,
			fileThumbnails: traveller.fileThumbnails,
		})

		resolve('me')
		expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
			`${PATHS.TRAVELLERS}|${EDIT_TRIP_CONFIG.DELETED_MESSAGE}`,
		)
	})

	it('shows the error dialog on a failed delete and returns focus to the button', async () => {
		// The thunk rejects with its request message, which says nothing about the trip
		mockDelete.mockRejectedValue(ERROR_MESSAGES.REQUEST_ERROR)
		renderPage()
		fireEvent.change(
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			),
			{
				target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
			},
		)
		const dialog = await openDeleteDialog()
		fireEvent.click(within(dialog).getByTestId(EDIT_TRIP.DELETE_CONFIRM))

		const error = await screen.findByTestId(EDIT_TRIP.ERROR_DIALOG)
		expect(error).toHaveTextContent(ERROR_MESSAGES.FAILED_TO_DELETE_TRIP)
		expect(error).not.toHaveTextContent(ERROR_MESSAGES.REQUEST_ERROR)
		expect(screen.queryByTestId(EDIT_TRIP.DELETING)).not.toBeInTheDocument()
		expect(
			screen.getByLabelText(TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL),
		).toHaveValue(MOCK_PEOPLE.GRACE.FIRST_NAME)

		fireEvent.click(within(error).getByRole('button'))
		await waitFor(() =>
			expect(
				screen.queryByTestId(EDIT_TRIP.ERROR_DIALOG),
			).not.toBeInTheDocument(),
		)
		await waitFor(() =>
			expect(screen.getByTestId(EDIT_TRIP.DELETE)).toHaveFocus(),
		)
	})

	describe('Unsaved changes', () => {
		const leave = () =>
			fireEvent.click(screen.getByTestId(EDIT_TRIP.BACK_TO_TRIP))

		it('leaves at once when nothing has changed', async () => {
			renderPage()
			await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			)
			leave()

			expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
				`${PATHS.TRAVELLERS}/me|`,
			)
			expect(
				screen.queryByTestId(DISCARD_CHANGES_DIALOG.ROOT),
			).not.toBeInTheDocument()
		})

		it('asks before leaving with changes; Keep editing stays with them, Discard leaves', async () => {
			renderPage()
			const firstName = await screen.findByLabelText(
				TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
			)
			fireEvent.change(firstName, {
				target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
			})
			leave()

			const dialog = await screen.findByTestId(
				DISCARD_CHANGES_DIALOG.ROOT,
			)
			expect(dialog).toHaveTextContent(
				DISCARD_CHANGES_CONFIG.EDIT_MESSAGE,
			)
			expect(
				within(dialog).getByTestId(DISCARD_CHANGES_DIALOG.KEEP),
			).toHaveFocus()

			fireEvent.click(
				within(dialog).getByTestId(DISCARD_CHANGES_DIALOG.KEEP),
			)
			await waitFor(() =>
				expect(
					screen.queryByTestId(DISCARD_CHANGES_DIALOG.ROOT),
				).not.toBeInTheDocument(),
			)
			expect(
				screen.getByLabelText(
					TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
				),
			).toHaveValue(MOCK_PEOPLE.GRACE.FIRST_NAME)
			expect(screen.queryByTestId(PROBE_ID)).not.toBeInTheDocument()

			leave()
			fireEvent.click(
				await screen.findByTestId(DISCARD_CHANGES_DIALOG.DISCARD),
			)
			expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
				`${PATHS.TRAVELLERS}/me|`,
			)
		})

		it('does not ask after a save', async () => {
			mockUpdate.mockResolvedValue({ ...traveller, id: 'me' })
			renderPage()
			fireEvent.change(
				await screen.findByLabelText(
					TRAVELLER_REGISTRATION_TEXT.FIRST_NAME_LABEL,
				),
				{
					target: { value: MOCK_PEOPLE.GRACE.FIRST_NAME },
				},
			)
			fireEvent.click(screen.getByText(EDIT_TRIP_CONFIG.SAVE_LABEL))

			expect(await screen.findByTestId(PROBE_ID)).toHaveTextContent(
				`${PATHS.TRAVELLERS}/me|${EDIT_TRIP_CONFIG.SAVED_MESSAGE}`,
			)
			expect(
				screen.queryByTestId(DISCARD_CHANGES_DIALOG.ROOT),
			).not.toBeInTheDocument()
		})
	})
})
