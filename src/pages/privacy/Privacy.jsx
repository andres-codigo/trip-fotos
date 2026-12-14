import { CITY_SEARCH, CITY_SEARCH_FALLBACK, RECAPTCHA } from '@/constants/api'
import { ACCESSIBILITY, GLOBAL, PRIVACY_CONFIG } from '@/constants/ui'

import BaseCard from '@/components/ui/card/BaseCard'
import { TEST_IDS } from '@/constants/test'

const LINK = 'text-text-link underline underline-offset-4'

const Privacy = () => {
	return (
		<main
			id={ACCESSIBILITY.MAIN_CONTENT_ID}
			tabIndex={-1}
			className="mainContainer cardPage mx-auto max-w-3xl"
			data-cy={TEST_IDS.MAIN_CONTAINER}
			data-cy-alt={TEST_IDS.PRIVACY.CONTAINER}>
			<title>{`${PRIVACY_CONFIG.TITLE} · ${GLOBAL.SITE_NAME}`}</title>
			<BaseCard>
				<h1 className="mt-0 mb-4 text-title font-bold">
					{PRIVACY_CONFIG.TITLE}
				</h1>
				<p>
					Trip Fotos is a learning project. This page explains what
					data the app collects, why, and where it is stored.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">Account data</h2>
				<p>
					When you sign up or log in, your email address and password
					are sent to Firebase Authentication (Google) to create and
					verify your account. Your password is never stored by Trip
					Fotos itself. If you ask to reset your password, Firebase
					Authentication emails a reset link to that address.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">
					Traveller registration
				</h2>
				<p>
					If you register as a traveller, the name, trip title, trip
					description, trip dates, cities, photos and any photo
					descriptions you provide are stored in Firebase Realtime
					Database and Cloud Storage, and are shown to other signed-in
					users, except your last name: only you can read it, and
					others see its initial. Anyone, signed in or not, can see
					your first name and the initial of your last name, your trip
					title, the first 200 characters of your trip description,
					your cities, your trip dates and your first three photos
					with their descriptions.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">Messages</h2>
				<p>
					Registered travellers can message each other. Both sides of
					a conversation are stored together, so you and the traveller
					you write to each see the whole thread: your traveller name,
					what was written and when, and whether you have read it.
					Your email address is not shared with them. Deleting a
					conversation removes it from your Messages only; the other
					traveller keeps their copy. Messages sent before
					conversations keep the email address they were sent with.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">City search</h2>
				<p>
					When you search for a city during registration, the text you
					type is sent to{' '}
					<a
						href={CITY_SEARCH.PROVIDER_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						Photon
					</a>
					, a place search service run by Komoot, to suggest matching
					cities. It is not linked to your account. City data is ©{' '}
					<a
						href={CITY_SEARCH.ATTRIBUTION_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						OpenStreetMap contributors
					</a>
					, available under the Open Database Licence.
				</p>
				<p>
					If Photon is unavailable, the text goes instead to the
					geocoding service of{' '}
					<a
						href={CITY_SEARCH_FALLBACK.PROVIDER_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						Open-Meteo
					</a>
					, which is not linked to your account either. Its city data
					comes from{' '}
					<a
						href={CITY_SEARCH_FALLBACK.DATA_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						GeoNames
					</a>
					, available under{' '}
					<a
						href={CITY_SEARCH_FALLBACK.LICENCE_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						CC BY 4.0
					</a>
					; Trip Fotos shows only each city&apos;s name, region and
					country.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">
					Data stored in your browser
				</h2>
				<p>
					The app keeps your sign-in session and loaded traveller data
					in your browser&apos;s local storage so you stay signed in
					between visits. Logging out clears your session. Trip Fotos
					sets no advertising or tracking cookies.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">
					Protection from automated abuse
				</h2>
				<p>
					Every page loads Google reCAPTCHA, which looks at your
					browser and how the page is used, and may set its own
					cookie, to tell people from scripts. The app sends its
					result with each request to Firebase, which refuses requests
					that fail it. Google&apos;s{' '}
					<a
						href={RECAPTCHA.PRIVACY_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						Privacy Policy
					</a>{' '}
					and{' '}
					<a
						href={RECAPTCHA.TERMS_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}>
						Terms of Service
					</a>{' '}
					apply.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">Analytics</h2>
				<p>
					Vercel Web Analytics and Speed Insights record anonymous,
					aggregated page views and performance measurements. They do
					not use cookies or identify individual visitors.
				</p>

				<h2 className="mt-6 mb-[1em] text-[1.17rem]">Your choices</h2>
				<p>
					You can edit your trip, or delete your traveller profile
					with its photos and your Messages inbox, from Edit trip on
					your own trip.
				</p>
				<p>
					You can delete your account from Account settings. It
					removes your account, your trip with its photos and your
					Messages inbox for good. Messages you sent stay with the
					travellers you sent them to, shown as from a former
					traveller.
				</p>
				<p>
					To ask what data is held about you, or for help removing it,
					email{' '}
					<a
						href="mailto:phones-medleys8x@icloud.com"
						className={LINK}>
						phones-medleys8x@icloud.com
					</a>{' '}
					from the address you signed up with.
				</p>
			</BaseCard>
		</main>
	)
}

export default Privacy
