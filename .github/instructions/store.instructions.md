---
name: redux-store-development
description: Use when creating Redux slices, async thunks, configuring state, or modifying store logic. Covers slice structure, thunk patterns, error handling, persistence, and testing requirements.
applyTo: 'src/store/**/*.{jsx,js}'
---

# Redux Store Development Guidance

## Slices & State Structure

- Redux slices are located in `src/store/slices/`.
- Each slice file should export a reducer and any associated actions, thunks and selectors.
- State is persisted using `redux-persist`; configuration is in `src/store/store.js`.

## Data Fetching Strategy

Thunks (`createAsyncThunk`) are the single standard for server data. There is no RTK Query in this app; do not add `createApi` alongside them.

- **Realtime Database** calls go through `databaseRequest` (`src/store/databaseRequest.js`) from inside a thunk. The path comes from `DATABASE_PATHS` (`@/constants/api`), never typed: its paths have no leading slash, so the same one is a root-update key. ESLint refuses a string or template literal as the path, and `databaseRequest` throws on a leading slash before any request.
- **Auth and Storage** calls use the Firebase SDK from inside a thunk (`updateProfile` for the display name, not the Identity Toolkit REST API).
- Components, hooks and pages never call the Realtime Database, Auth or Storage; they dispatch a thunk. The one exception is a third-party read-only lookup that is not app data, such as `useCitySearch` calling the Photon geocoder (and Open-Meteo when Photon fails): it keeps its results in the hook, not Redux.
- Each slice owns `status` and `error` for its thunks, set from `pending`/`fulfilled`/`rejected` extra reducers.
- **Public trip summaries:** `/travellers` needs sign-in to read. `/publicTrips`, readable by anyone, holds the summary that `toPublicTrip` (`src/utils/publicTrip`) builds: first name, last initial, cities, trip dates and the first photos. Every thunk that creates, edits or deletes a traveller writes both paths in one root update (`publicTrips/<uid>` set or `null`), so the two never disagree. Adding a field to the summary makes it public: it is a privacy decision, so ask first.

### Shared Request Helper

`databaseRequest(path, { method, token, params, body })` awaits the session `token` (a promise or a value) and the App Check token together, builds the URL (`BASE_URL` + `/` + path + `.json` + `?auth=`, `ac=` and any `params`), sets `COMMON_HEADERS.JSON`, JSON-encodes `body`, and throws `REQUEST_ERROR` when `!response.ok`. It returns the response so the thunk parses it (`await response.json()`), or ignores it for a DELETE. Never write a raw `fetch` to the database in a thunk.

### Error Handling Pattern

`databaseRequest` already throws a generic `REQUEST_ERROR` on `!response.ok`; thunks do not check the status again or perform granular status code checks, **unless specific UI behaviour depends on the status code**. Always reject with a string via `handleApiError`/`error.message`, never the error object.

```javascript
export const loadConversations = createAsyncThunk(
	MESSAGES_ACTION_TYPES.LOAD_CONVERSATIONS,
	async (_, { getState, rejectWithValue }) => {
		try {
			const userId = selectUserId(getState())
			const token = getSessionToken()

			const response = await databaseRequest(
				DATABASE_PATHS.USER_CONVERSATIONS(userId),
				{
					token,
				},
			)
			return await response.json()
		} catch (error) {
			return rejectWithValue(
				handleApiError(
					error,
					API_ERROR_MESSAGE.LOAD_CONVERSATIONS_CATCH,
				),
			)
		}
	},
)
```

Reference implementations: `loadConversations` in `src/store/slices/messagesSlice.js` (database) and `login` in `src/store/slices/authenticationSlice.js` (Firebase SDK, where `error.code` is mapped to a message).

## Constants & Error Messages

- **Strictly** use centralised constants from `src/constants` (e.g., `PATHS`, `API_DATABASE`, `DATABASE_PATHS`, `REQUEST_ERROR`). The Realtime Database base URL is `API_DATABASE.BASE_URL`.
- Every database path, in a `databaseRequest` call and as a root-update key (`[DATABASE_PATHS.PUBLIC_TRIP(userId)]: null`), comes from `DATABASE_PATHS`. A new collection or path is added to `src/constants/api/databasePaths.js` first, as a value for a fixed path or a function for one with ids, never with a leading slash.
- Do not hardcode strings for error messages, API URLs, or paths.
- When a thunk, reducer or state field is removed or renamed, remove what only it used in the same change: its action types and `extraReducers` cases, selectors, constants and error messages, persist whitelist or blacklist entries, `ignoredActionPaths` entries and a `migrate` step for a persisted key that is gone.
- **Error Constants separation**:
    - Use `API_ERROR_MESSAGE` for internal/technical log messages and logic checks (e.g., 'Failed to fetch').
    - Use `ERROR_MESSAGES` for user-facing UI strings.
    - Firebase Auth failures are mapped once, in the thunk, from the SDK `error.code` to an `ERROR_MESSAGES` string via `FIREBASE_ERRORS.SDK_ERROR_CODES`; the thunk rejects with that user-facing text and the UI shows it as is. An unmapped code or a non-SDK error becomes `ERROR_MESSAGES.LOGIN_FAILED`, never a raw `auth/*` code or technical message.
    - Use `handleApiError(error, fallback)` from `src/utils/errorHandler` wherever an error or a rejected payload (a string) becomes UI text; do not write `x || ERROR_MESSAGES...` inline. It falls back to `ERROR_MESSAGES.SOMETHING_WENT_WRONG`.
    - A user-facing message says what failed and what to do next ("We couldn't complete your registration. Please try again."), contains no ids, codes or technical wording, and ends in a full stop. Check any message you add or change against this.

## State Persistence

Persisted state is configured in `src/store/store.js`. When modifying which slices or state properties should persist, update the persist configuration accordingly.

- `travellers` persists; `authentication` and `messages` are blacklisted. A `migrate` step drops an `authentication` key saved before it was blacklisted.
- A `resetLastFetch` transform nulls `travellers.lastFetch` on rehydrate so a persisted list is always reconciled with the database.
- `src/store/storage.js` is a Vite CommonJS interop shim for `redux-persist`'s storage; import storage from it, not from `redux-persist/lib/storage`.
- Non-serialisable action arguments (e.g. `meta.arg.files`) are listed in `ignoredActionPaths` in the serialisable check; add to it rather than disabling the check.
- The Firebase Auth SDK is the only source of truth for the session; it keeps the user and refresh token in `localStorage` (`browserLocalPersistence`). The app keeps no copy of its own. `watchSession` (started once in `App.jsx`) listens with `onIdTokenChanged` and sets the user ID, name, email and `emailVerified` in Redux, or clears them; The slice starts from the user the SDK saved (`restoreSavedSession`, read from its `localStorage` key at once), so a signed-in traveller's pages render without waiting; `sessionChecked` stays `false` until the SDK confirms or clears that user, and only the protected-route redirect waits for it.
- Read the session through the selectors in `authenticationSlice.js` (`selectUserId`, `selectIsAuthenticated`, …), never `localStorage`. A REST thunk gets its token per request with `getSessionToken()` and passes the promise to `databaseRequest` unawaited, so the App Check token is fetched at the same time; it waits for the SDK to confirm a saved session and lets it renew the token when less than five minutes are left; never store a token.
- The session ends only on logout, when the SDK reports no user (revoked, disabled, signed out in another tab), or when `databaseRequest` gets a 401 whose error is not `Permission denied` (a token the database refuses), which signs out. Log out lands on a plain login page; any other end keeps a public page, signed out, and sends a protected page to the login page with a redirect back.

- Keep private data (e.g. messages) out of redux-persist, and clear it on logout — including when logout is rejected.

## Authentication

- Sign in through the Firebase Auth SDK, not the Identity Toolkit REST API — the Storage SDK needs a signed-in SDK user to authorise uploads.
- Ensure Auth is initialised before Storage is used.

## Testing

When modifying Redux slices (`src/store/slices/`) or the store configuration (`src/store/store.js`), **immediately update or create** the corresponding Vitest test file (`*.test.js`) to reflect changes in:

- Reducers
- Actions
- Thunks (especially error handling)
- Store setup and persistence

See [testing.instructions.md](./testing.instructions.md) for broader Vitest/Cypress conventions.

## Linting And Formatting

- Ensure every edited or newly created store file and related test file is ESLint-clean and Prettier-formatted before finishing work.

### Running Tests

- Unit/Integration tests: `npm run vitest:run` or `npm run vitest:watch`
- Test with coverage: `npm run vitest:coverage`

### Mocking

Use `src/testUtils` and `src/constants/test` for mocks and test data.
