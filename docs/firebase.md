# Firebase

How the app uses Firebase beyond the basic [Setup](../README.md#setup): the security rules, the local emulators, the scripts that touch a live project, email links and App Check.

<a id="security-rules"></a>

## Security Rules

`firebase.json` points the Firebase CLI at [`database.rules.json`](../firebase/database.rules.json) and [`storage.rules`](../firebase/storage.rules), so the rules are versioned with the code. Edit them there, never in the Console, and use the Console's Rules Playground to try a rule before deploying it.

### Deploying

The rules deploy to the project in `.firebaserc`, which is gitignored so that a clone has no default project. Copy the example once and replace `your-project-id` with your Firebase project ID:

```bash
cp .firebaserc.example .firebaserc
npx firebase-tools login      # once
npm run firebase:rules        # firebase-tools deploy --only database,storage
```

The script deploys as the account `firebase login` signed in, never the [service-account key](#service-account-key) the dev container sets in `GOOGLE_APPLICATION_CREDENTIALS`, which lacks the permission the Storage rules deploy checks for. Deploy rule changes before the app that needs them ([Deploy order](ci-cd.md#finishing-an-issue)).

### What the database rules enforce

- **Trips:** travellers can only change their own record, and it holds only the fields the app writes, within the form's limits (names up to 50 characters, a title up to 60, a description up to 2,500, 1 to 10 cities, up to 12 photos).
- **Surnames:** a traveller's surname sits in `/travellerPrivate`, which only they can read; the record keeps its initial.
- **Public trips:** logged-out visitors read only `/publicTrips`, a summary of each trip (first name and last initial, the trip's title, the first 200 characters of the description, cities, trip dates and the first three photos). The full `/travellers` records need sign-in. The app writes both in one update, so they stay in step.
- **Verified email:** only an account with a verified email can write a trip, upload photos or send a message.
- **Messages:** messages live in `/conversations`, with a per-traveller summary in `/userConversations`. Only the two members can read a conversation. A message of up to 1,000 characters is accepted only from a signed-in traveller writing as themselves (`senderId`) with the server's time, at most one every 10 seconds (`messageSentAt`), together with both members' summaries in the same update, and is never edited. Each traveller alone sets their own `readAt` and `clearedAt`.
- **Older messages:** email-only messages from before conversations sit in `/legacyMessages` (read-only). The older `/messages` inboxes are empty and accept no new messages.

### What the Storage rules enforce

Signed-in users write only to their own `images/{uid}/` folder, and only JPEG, PNG, WebP or GIF photos under 2 MB (the app compresses each to about 1 MB first). The app signs in through the Firebase Auth SDK, so uploads carry the user's ID token.

Uploads carry `Cache-Control: public, max-age=31536000, immutable`, so a browser reuses a saved photo on revisits instead of asking Storage first: every upload path has its own id, so a URL's content never changes.

<a id="firebase-emulators"></a>

## Firebase Emulators

The Auth, Realtime Database and Storage emulators run locally against the same rules files, with no credentials: the `demo-trip-fotos` project never touches real resources. They need Java 21 and Node 24 (the emulator tools refuse a newer Node), both of which the dev container has. The commands are in [Quick Start](../README.md#quick-start).

| Emulator          | Port                           |
| ----------------- | ------------------------------ |
| Auth              | 9099                           |
| Realtime Database | 9000                           |
| Storage           | 9199                           |
| Emulator UI       | 4000 (<http://127.0.0.1:4000>) |

**Sample data:** `npm run emulators:seed` clears the emulators and loads a fixed data set. It refuses to run without the three emulator host variables, so it can never write to a live project. `firebase emulators:exec` sets them for you, and `cy.task('seedEmulators')` re-seeds from a spec. Every account's password is `seed-password-1`:

- `standard@example.com`: a standard user, not a traveller
- `one@example.com`: a traveller with four photos, all eight badge tones and three conversations (a two-sided thread with the second traveller, long enough to scroll on a phone and read up to its last two messages, a read one from a former traveller, and an older email-only message)
- `two@example.com`: a traveller with no photos

The accounts are listed in [`scripts/seed-emulators.mjs`](../scripts/seed-emulators.mjs).

**Emulator mode:** `--mode emulators` loads [`.env.emulators`](../.env.emulators), which sets `VITE_USE_FIREBASE_EMULATORS` (read by the dev server, or a build made with `--mode emulators` as the E2E runner does; a Vercel build ignores it) and `VITE_DATABASE_NAMESPACE`. The namespace is added to every Realtime Database request as `?ns=`, because the emulator serves a request without one from a namespace that has no rules. **Never set either variable in Vercel.**

<a id="live-project-scripts"></a>

## Live Project Scripts

These work on a real Firebase project. The two that change data only report what they would do until you add `--write`.

```bash
# Deploy the Realtime Database and Storage security rules
npm run firebase:rules

# Delete an account and its data on request, as Delete account does
npm run account:delete -- <email> [--write]

# Rebuild the public trip summaries from the traveller records
npm run public-trips:backfill [-- --write]

# Run the read-only live smoke spec (needs the CYPRESS_USER_* credentials in .env)
npm run cy:run:e2e:live
```

<a id="service-account-key"></a>

### Service-account key

The scripts that change live data use a Firebase service-account key, never a signed-in user.

In the Firebase Console, go to Project settings > Service accounts and generate a new private key. Save it **outside the repo**, on the host at `~/.config/trip-fotos/keys/trip-fotos-admin.json`; `.gitignore` also ignores common key file names as a safety net. The [dev container](dev-container.md) mounts that folder and sets `GOOGLE_APPLICATION_CREDENTIALS` to the key, so it survives a rebuild and the scripts need no prefix. A key saved while the container runs is picked up straight away. Outside the dev container, put `GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json` before each command. A missing key file stops each script before it reaches Firebase, with a message saying where to save it.

### Deleting an account on request

For someone who asks by email. It removes what Delete account removes in the app (the trip, its summary, the photos and the inbox, then the account last) and keeps messages the account sent.

<a id="public-trips"></a>

### Rebuilding the public trips

The app keeps `/publicTrips` in step with each trip, so the backfill is only for rebuilding the summaries. When the summary's fields change, deploy the rules that accept the new shape first, then rerun the backfill, then deploy the app.

<a id="email-links"></a>

## Email Links

To have verification and password reset emails open the app's own page, go to Authentication > "Templates" in the Firebase Console and set the action URL of both templates to `https://<your-domain>/auth/action`, then add that domain under "Settings" > "Authorised domains".

<a id="app-check"></a>

## App Check

App Check makes the database and Storage accept requests only from the app itself, not from a script holding the public Firebase config. The app attests with reCAPTCHA Enterprise; App Check is off on the emulators and wherever `VITE_APP_CHECK_SITE_KEY` is empty.

1. In the Firebase Console, open App Check, register the web app with **reCAPTCHA Enterprise** and create its site key for the production domain. Set the key as `VITE_APP_CHECK_SITE_KEY` in `.env`, in Vercel and as a repository secret.
2. Under Manage debug tokens, add one for local development and one for CI. Set them as `VITE_APP_CHECK_DEBUG_TOKEN` in your `.env` and as the CI secret: only the dev server reads it, so never set it in Vercel.
3. Deploy, then watch App Check's metrics for Realtime Database and Storage. Switch enforcement on for each only once nearly all requests show as verified: an enforced service refuses every request without a valid token. The key is set for Production only, so Vercel preview builds run without App Check and lose the database and Storage once enforcement is on; to keep them working, add the key to Preview and allow the `vercel.app` domain on the reCAPTCHA key.
4. Under Apps, open the web app's reCAPTCHA Enterprise settings and set the token time to live to 1 day (the default is 1 hour). The browser keeps the token that long, so a visitor who comes back within a day skips the reCAPTCHA wait before the first database read; a shorter time limits how long a copied token can be replayed.

The reCAPTCHA badge is hidden; the footer carries the attribution Google requires in its place.
