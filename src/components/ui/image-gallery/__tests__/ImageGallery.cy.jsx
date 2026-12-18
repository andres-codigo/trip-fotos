import { MemoryRouter } from 'react-router-dom'

import { VIEWPORTS } from '@/constants/config'
import { COMMON_SELECTORS, DIALOG } from '@/constants/test'
import { GLOBAL } from '@/constants/ui'

import { getByDataCy } from '@/testUtils/cypress/selectors'

import ImageGallery from '@/components/ui/image-gallery/ImageGallery'

const svg = (width, height) =>
	`data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"></svg>`

const landscape = svg(2400, 1200)
const portrait = svg(1200, 2400)
const landscapeAgain = svg(2400, 1201)
const HELD_URL = '/held.jpg'
const FIRST_PHOTO_ENTRY = '/?photo=1'
const CITY = 'Prague, Czechia'
const SHORT_DESCRIPTION = 'Short'

// The height limit of the phone variant in tailwind.css
const PHONE_MAX_HEIGHT = 480

// The phone layout runs to 768px inclusive and covers a phone held sideways (480px tall or less); wider, taller screens put the arrows beside the photo
const viewports = [
	['mobile', VIEWPORTS.PHONE, 'bottom'],
	['tablet', VIEWPORTS.TABLET, 'bottom'],
	['small landscape phone', VIEWPORTS.SMALL_PHONE_LANDSCAPE, 'bottom'],
	['large landscape phone', VIEWPORTS.LARGE_PHONE_LANDSCAPE, 'bottom'],
	[
		'a screen just past the phone layout',
		{ WIDTH: GLOBAL.BREAKPOINT.MOBILE + 1, HEIGHT: PHONE_MAX_HEIGHT + 1 },
		'sides',
	],
]

const mountGallery = (
	urls = [landscape, portrait, landscapeAgain],
	initialEntry = '/',
	extraProps = {},
) =>
	cy.mount(
		<MemoryRouter initialEntries={[initialEntry]}>
			<ul>
				<ImageGallery
					title="Turin by train"
					name="Ada"
					urls={urls}
					urlParam="photo"
					{...extraProps}
				/>
			</ul>
		</MemoryRouter>,
	)

const openAt = (position) =>
	cy.get(COMMON_SELECTORS.BASE_IMAGE_BUTTON).eq(position).click()

const rect = ($el) => $el[0].getBoundingClientRect()

// The open animation ends at full opacity, so layout read before then is mid-transition
const waitForOpen = () =>
	cy.get('[role="dialog"]').should('have.css', 'opacity', '1')

describe('<ImageGallery />', () => {
	;[VIEWPORTS.PHONE, VIEWPORTS.DESKTOP].forEach(
		({ WIDTH: width, HEIGHT: height }) => {
			it(`lands every photo in place when stepping with Next at ${width}px`, () => {
				cy.viewport(width, height)
				cy.intercept('GET', HELD_URL, { delay: 60000, body: '' })
				const urls = [
					svg(1600, 1200),
					svg(900, 1600),
					svg(640, 480),
					HELD_URL,
					svg(1920, 480),
					'/missing.jpg',
				]
				mountGallery(urls, FIRST_PHOTO_ENTRY)
				urls.forEach((_, position) => {
					if (position > 0)
						cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).click()
					cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should(
						'have.text',
						`${position + 1} of ${urls.length}`,
					)
					cy.get(COMMON_SELECTORS.IMAGE_GALLERY_TRACK).should(
						($track) => {
							const slide = $track[0].children[position]
							expect(
								slide.getBoundingClientRect().left,
								`photo ${position + 1} left edge`,
							).to.be.closeTo(
								$track[0].getBoundingClientRect().left,
								1,
							)
						},
					)
				})
			})
		},
	)

	it('lands on the last of several Next presses made while the track is still scrolling', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		const urls = [
			svg(1600, 1200),
			svg(900, 1600),
			svg(640, 480),
			svg(1920, 480),
			svg(1200, 1600),
		]
		mountGallery(urls, '/?photo=2')
		waitForOpen()
		Cypress._.times(3, () =>
			cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).click(),
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should(
			'have.text',
			'5 of 5',
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_TRACK).should(($track) =>
			expect(
				Math.abs($track[0].scrollLeft - 4 * $track[0].clientWidth),
			).to.be.lessThan(1),
		)
	})

	it("centres the city's name in the viewer, the pin hanging to its left", () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		mountGallery(undefined, FIRST_PHOTO_ENTRY, {
			cities: { 0: CITY },
		})
		waitForOpen()

		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CITY).then(($city) => {
			const box = rect($city)
			expect(box.left + box.width / 2).to.be.closeTo(
				VIEWPORTS.PHONE.WIDTH / 2,
				1,
			)
		})
	})

	it('keeps the photo and the counter still from one photo to the next, whatever its description and city', () => {
		const longDescription =
			'A very long description of this photo, written to run well past two lines of the caption on a phone, so the clamp has something to cut off at the end of its second line.'
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		mountGallery(undefined, FIRST_PHOTO_ENTRY, {
			alts: { 1: longDescription, 2: SHORT_DESCRIPTION },
			cities: { 1: CITY },
		})
		waitForOpen()

		const positions = []
		const read = () =>
			cy.get(COMMON_SELECTORS.IMAGE_GALLERY_TRACK).then(($track) => {
				positions.push([
					rect($track).height,
					rect(Cypress.$(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER)).top,
				])
			})

		// No description or city, then a description over two lines with a city, then a short one
		read()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).click()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CAPTION).should(
			'contain.text',
			'A very long description',
		)
		read()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CITY).should('have.text', CITY)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CAPTION).then(($caption) => {
			const lineHeight = parseFloat(
				getComputedStyle($caption[0]).lineHeight,
			)
			expect(rect($caption).height).to.be.at.most(lineHeight * 2 + 1)
		})
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).click()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_CAPTION).should(
			'have.text',
			SHORT_DESCRIPTION,
		)
		read().then(() => {
			positions.forEach(([height, counterTop]) => {
				expect(height).to.be.closeTo(positions[0][0], 0.5)
				expect(counterTop).to.be.closeTo(positions[0][1], 0.5)
			})
		})
	})

	it('keeps the open photo in place when the screen is resized or turned', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		mountGallery(
			[
				landscape,
				portrait,
				landscapeAgain,
				svg(900, 1600),
				svg(1600, 1200),
			],
			'/?photo=5',
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should(
			'have.text',
			'5 of 5',
		)
		cy.viewport(
			VIEWPORTS.PHONE_LANDSCAPE.WIDTH,
			VIEWPORTS.PHONE_LANDSCAPE.HEIGHT,
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_TRACK).should(($track) => {
			const slide = $track[0].children[4]
			expect(slide.getBoundingClientRect().left).to.be.closeTo(
				$track[0].getBoundingClientRect().left,
				1,
			)
		})
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should(
			'have.text',
			'5 of 5',
		)
	})

	it('shows the photo a swipe reaches before the scroll settles', () => {
		cy.viewport(VIEWPORTS.PHONE.WIDTH, VIEWPORTS.PHONE.HEIGHT)
		mountGallery()
		openAt(0)
		// With time frozen the settle timer never fires, so only the live scroll reading can move the counter
		cy.clock()
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_TRACK).then(($track) =>
			cy.wrap($track).scrollTo($track[0].clientWidth * 2, 0),
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).should(
			'contain',
			'3 of 3',
		)
		cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).should('be.disabled')
	})

	viewports.forEach(([name, { WIDTH: width, HEIGHT: height }, arrows]) => {
		;[
			['landscape', 0],
			['portrait', 1],
		].forEach(([orientation, position]) => {
			it(`fills the screen with a ${orientation} photo on ${name}, arrows at the ${arrows}`, () => {
				let screenWidth = width
				cy.viewport(width, height)
				mountGallery()
				openAt(position)
				waitForOpen()
				// The runner's own scrollbar takes from the window's width, so the screen is the page's client area
				cy.document().then((doc) => {
					screenWidth = doc.documentElement.clientWidth
				})
				cy.get('[role="dialog"]').then(($dialog) => {
					const dialog = rect($dialog)
					expect(dialog.left, 'full width').to.equal(0)
					expect(dialog.top, 'full height').to.equal(0)
					expect(dialog.width).to.equal(screenWidth)
					expect(dialog.height).to.equal(height)
				})
				cy.get(COMMON_SELECTORS.BASE_IMAGE_FULL)
					.should('be.visible')
					.then(($img) => {
						const image = rect($img)
						cy.get(getByDataCy(DIALOG.TITLE)).then(($title) => {
							expect(
								image.top,
								'below the top bar',
							).to.be.at.least(rect($title).bottom)
						})
						cy.get(COMMON_SELECTORS.IMAGE_GALLERY_COUNTER).then(
							($counter) => {
								expect(
									image.bottom,
									'above the counter',
								).to.be.at.most(rect($counter).top)
							},
						)
						expect(
							Math.abs(image.left - (screenWidth - image.right)),
							'horizontal centring',
						).to.be.lessThan(2)
						cy.get(COMMON_SELECTORS.IMAGE_GALLERY_PREVIOUS).then(
							($previous) => {
								const previous = rect($previous)
								if (arrows === 'bottom') {
									expect(
										previous.top,
										'previous below the photo',
									).to.be.at.least(image.bottom)
									cy.get(getByDataCy(DIALOG.TITLE)).then(
										($title) => {
											expect(
												previous.left,
												'previous under the title',
											).to.be.closeTo(
												rect($title).left,
												1,
											)
										},
									)
								} else {
									expect(
										previous.right,
										'previous left of the photo',
									).to.be.at.most(image.left)
									expect(previous.left).to.be.at.least(0)
								}
							},
						)
						cy.get(COMMON_SELECTORS.IMAGE_GALLERY_NEXT).then(
							($next) => {
								const next = rect($next)
								expect(
									next.width,
									'touch target',
								).to.be.at.least(44)
								if (arrows === 'bottom') {
									expect(
										next.top,
										'next below the photo',
									).to.be.at.least(image.bottom)
									cy.get(
										`button[aria-label="${GLOBAL.CLOSE_LABEL}"]`,
									).then(($close) => {
										expect(
											next.right,
											'next under Close',
										).to.be.closeTo(rect($close).right, 1)
									})
								} else {
									expect(
										next.left,
										'next right of the photo',
									).to.be.at.least(image.right)
									expect(next.right).to.be.at.most(
										screenWidth,
									)
								}
							},
						)
					})
			})
		})
	})

	it('locks the page scroll behind the open lightbox', () => {
		cy.viewport(VIEWPORTS.DESKTOP.WIDTH, VIEWPORTS.DESKTOP.HEIGHT)
		mountGallery()
		cy.document().then((doc) => {
			doc.body.style.minHeight = '3000px'
		})
		openAt(0)
		waitForOpen()
		cy.document().then((doc) => {
			const scroller = doc.scrollingElement
			const overflow = doc.defaultView.getComputedStyle(doc.body).overflow
			expect(overflow).to.equal('hidden')
			expect(scroller.scrollWidth).to.be.at.most(scroller.clientWidth)
		})
	})

	it('has no axe violations with the lightbox open', () => {
		mountGallery()
		openAt(0)
		waitForOpen()
		cy.checkA11y()
	})
})
