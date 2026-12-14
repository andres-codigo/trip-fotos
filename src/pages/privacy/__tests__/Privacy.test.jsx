import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

import { CITY_SEARCH, CITY_SEARCH_FALLBACK, RECAPTCHA } from '@/constants/api'
import { TEST_IDS } from '@/constants/test'
import { ACCESSIBILITY, GLOBAL, PRIVACY_CONFIG } from '@/constants/ui'

import Privacy from '@/pages/privacy/Privacy'

vi.mock('@/components/ui/card/BaseCard', () => ({
	__esModule: true,
	default: ({ children }) => <div>{children}</div>,
}))

describe('Privacy', () => {
	describe('Rendering tests', () => {
		it('renders <main> as the skip link target with its class and data attributes', () => {
			render(<Privacy />)

			const main = screen.getByRole('main')

			expect(main).toHaveAttribute('id', ACCESSIBILITY.MAIN_CONTENT_ID)
			expect(main).toHaveAttribute('tabindex', '-1')
			expect(main.className).toMatch(GLOBAL.CLASS_NAMES.MAIN_CONTAINER)
			expect(main).toHaveAttribute('data-cy', TEST_IDS.MAIN_CONTAINER)
			expect(main).toHaveAttribute(
				'data-cy-alt',
				TEST_IDS.PRIVACY.CONTAINER,
			)
		})

		it('sets the document title', () => {
			render(<Privacy />)

			expect(document.title).toBe(
				`${PRIVACY_CONFIG.TITLE} · ${GLOBAL.SITE_NAME}`,
			)
		})

		it('renders the page heading and each policy section', () => {
			render(<Privacy />)

			expect(
				screen.getByRole('heading', {
					level: 1,
					name: PRIVACY_CONFIG.TITLE,
				}),
			).toBeInTheDocument()
			expect(
				screen
					.getAllByRole('heading', { level: 2 })
					.map((h) => h.textContent),
			).toEqual([
				'Account data',
				'Traveller registration',
				'Messages',
				'City search',
				'Data stored in your browser',
				'Protection from automated abuse',
				'Analytics',
				'Your choices',
			])
		})

		it("links Google's privacy policy and terms for reCAPTCHA", () => {
			render(<Privacy />)

			expect(
				screen.getByRole('link', { name: 'Privacy Policy' }),
			).toHaveAttribute('href', RECAPTCHA.PRIVACY_URL)
			expect(
				screen.getByRole('link', { name: 'Terms of Service' }),
			).toHaveAttribute('href', RECAPTCHA.TERMS_URL)
		})

		it('says what deleting an account removes and what stays', () => {
			render(<Privacy />)

			expect(
				screen.getByText(
					/You can delete your account from Account settings/,
				),
			).toHaveTextContent(
				'Messages you sent stay with the travellers you sent them to',
			)
		})

		it('credits Photon and OpenStreetMap for city search', () => {
			render(<Privacy />)

			expect(
				screen.getByRole('link', { name: 'Photon' }),
			).toHaveAttribute('href', CITY_SEARCH.PROVIDER_URL)
			expect(
				screen.getByRole('link', {
					name: 'OpenStreetMap contributors',
				}),
			).toHaveAttribute('href', CITY_SEARCH.ATTRIBUTION_URL)
		})

		it.each([
			['Open-Meteo', CITY_SEARCH_FALLBACK.PROVIDER_URL],
			['GeoNames', CITY_SEARCH_FALLBACK.DATA_URL],
			['CC BY 4.0', CITY_SEARCH_FALLBACK.LICENCE_URL],
		])('credits %s for the fallback city search', (name, href) => {
			render(<Privacy />)

			expect(screen.getByRole('link', { name })).toHaveAttribute(
				'href',
				href,
			)
		})

		it('links to the privacy contact email', () => {
			render(<Privacy />)

			expect(
				screen.getByRole('link', {
					name: 'phones-medleys8x@icloud.com',
				}),
			).toHaveAttribute('href', 'mailto:phones-medleys8x@icloud.com')
		})
	})
})
