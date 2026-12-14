import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import PropTypes from 'prop-types'

import { cn } from '@/utils/cn'
import { TRAVELLER_ITEM } from '@/constants/test'
import { TRAVELLER_ITEM_CONFIG } from '@/constants/travellers'
import { CARD_PHOTOS, GLOBAL, PATHS } from '@/constants/ui'

import { formatCity, getCityId } from '@/utils/formatCity'
import { conversationId } from '@/utils/conversationId'
import { toPhotoCityNames } from '@/utils/tripPhotos'
import { formatProfileLine } from '@/utils/travellerProfile'
import { getTripTags } from '@/utils/tripTags'
import { publicName } from '@/utils/publicTrip'

import { selectUserId } from '@/store/slices/authenticationSlice'
import { selectIsTraveller } from '@/store/slices/travellersSlice'

import BaseBadge from '@/components/ui/badge/BaseBadge'
import BaseButton from '@/components/ui/button/BaseButton'
import ImageGallery from '@/components/ui/image-gallery/ImageGallery'
import TravellerCardHead from '@/components/travellers/traveller-card-head/TravellerCardHead'
import TripTags from '@/components/travellers/trip-tags/TripTags'

const shortenTripDescription = (tripDescription = '') =>
	tripDescription.length >= TRAVELLER_ITEM_CONFIG.TRIP_DESCRIPTION_MAX_LENGTH
		? `${tripDescription.slice(0, TRAVELLER_ITEM_CONFIG.TRIP_DESCRIPTION_MAX_LENGTH)}...`
		: tripDescription

const TravellerItem = ({
	id,
	firstName,
	lastInitial,
	title,
	tripDescription,
	tripStart,
	tripEnd,
	daysInCity,
	cities = [],
	whoWith,
	tripKinds,
	files = [],
	fileDimensions,
	fileThumbnails,
	fileAlts,
	fileCities,
	homeCountry,
	languages,
}) => {
	const userId = useSelector(selectUserId)
	const isTraveller = useSelector(selectIsTraveller)

	const name = publicName({ firstName, lastInitial })
	const detailsLink = `${PATHS.TRAVELLERS}/${id}`
	const photosLink = `${detailsLink}#${TRAVELLER_ITEM_CONFIG.PHOTOS_ANCHOR}`
	const editLink = `${detailsLink}${TRAVELLER_ITEM_CONFIG.EDIT_PATH_SEGMENT}`
	const isOwnRecord = id === userId
	const hasSeeAll = files.length > TRAVELLER_ITEM_CONFIG.MAX_IMAGES + 1
	const shownCount = hasSeeAll
		? TRAVELLER_ITEM_CONFIG.MAX_IMAGES
		: files.length
	// The See all tile only needs the smallest thumbnail of the photo under its scrim
	const seeAllThumbnails = fileThumbnails?.[shownCount]
	const seeAllPhoto = seeAllThumbnails?.length
		? [...seeAllThumbnails].sort((a, b) => a.width - b.width)[0].url
		: files[shownCount]
	const canContact = !isOwnRecord && isTraveller
	const messageLink = canContact
		? `${PATHS.MESSAGES}/${conversationId(userId, id)}`
		: null

	return (
		<li
			className={cn(
				'traveller-card focus-ring',
				isOwnRecord &&
					'outline-2 -outline-offset-2 outline-accent-text',
			)}
			data-own={isOwnRecord}
			data-cy={TRAVELLER_ITEM.ROOT}>
			<TravellerCardHead
				name={name}
				title={title}
				isOwn={isOwnRecord}
				tripStart={tripStart}
				tripEnd={tripEnd}
				daysInCity={daysInCity}
				profileLine={formatProfileLine({ homeCountry, languages })}
				nameDataCy={TRAVELLER_ITEM.NAME}
				titleDataCy={TRAVELLER_ITEM.TITLE}
				tripDataCy={TRAVELLER_ITEM.TRIP}
				profileDataCy={TRAVELLER_ITEM.PROFILE_LINE}>
				<p
					className="mt-3.5 mb-3 italic"
					data-cy={TRAVELLER_ITEM.TRIP_DESCRIPTION}>
					{shortenTripDescription(tripDescription)}
				</p>
			</TravellerCardHead>
			{/* One grid row for both tag rows, so the card keeps its subgrid rows */}
			<div className="flex flex-col gap-2 self-start">
				<div
					className="flex flex-wrap gap-2"
					data-cy={TRAVELLER_ITEM.BADGES}>
					{cities.map((city) => (
						<BaseBadge
							key={getCityId(city)}
							type={getCityId(city)}
							title={formatCity(city)}
						/>
					))}
				</div>
				<TripTags
					tags={getTripTags(
						{ whoWith, tripKinds },
						{ forCard: true },
					)}
					data-cy={TRAVELLER_ITEM.TRIP_TAGS}
				/>
			</div>
			{/* The photo row is always there, empty without photos, so the actions stay in the card's last row */}
			<div className="pt-3.5">
				{files.length > 0 && (
					<ul
						className={CARD_PHOTOS.LIST}
						data-cy={TRAVELLER_ITEM.IMAGES_LIST}>
						<ImageGallery
							title={title}
							name={name}
							dimensions={fileDimensions}
							thumbnails={fileThumbnails}
							alts={fileAlts}
							cities={toPhotoCityNames(files, fileCities, cities)}
							showCaptions={false}
							sizes={GLOBAL.IMAGE_CARD_THUMBNAIL_SIZES}
							urls={files.slice(0, shownCount)}
						/>
						{hasSeeAll && (
							<li
								className={cn(
									'relative aspect-square overflow-hidden bg-skeleton tile-focus-ring',
									CARD_PHOTOS.TILE_WIDTH,
								)}>
								<img
									src={seeAllPhoto}
									alt=""
									loading="lazy"
									className="absolute inset-0 block h-full w-full object-cover"
								/>
								<Link
									className="group absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-scrim p-2 text-center text-text transition-colors duration-200 ease-out hover:bg-scrim-hover active:translate-y-px motion-reduce:transition-none"
									to={photosLink}
									aria-label={TRAVELLER_ITEM_CONFIG.SEE_ALL_LABEL(
										files.length,
									)}
									data-cy={TRAVELLER_ITEM.SEE_ALL_LINK}>
									<span
										aria-hidden="true"
										className="text-2xl leading-tight font-bold">
										{TRAVELLER_ITEM_CONFIG.SEE_ALL_COUNT(
											files.length - shownCount,
										)}
									</span>
									<span
										aria-hidden="true"
										className="text-[0.8125rem] leading-snug font-medium underline-offset-3 group-hover:underline">
										{TRAVELLER_ITEM_CONFIG.SEE_ALL_SHORT(
											files.length,
										)}
									</span>
								</Link>
							</li>
						)}
					</ul>
				)}
			</div>
			<div className="flex flex-wrap items-center justify-end gap-2 self-end">
				{canContact && (
					<BaseButton
						isLink
						to={messageLink}
						modeType="outline"
						data-cy={TRAVELLER_ITEM.MESSAGE}>
						{TRAVELLER_ITEM_CONFIG.MESSAGE_LABEL(firstName)}
					</BaseButton>
				)}
				{isOwnRecord && (
					<BaseButton
						isLink
						to={editLink}
						modeType="outline"
						data-cy={TRAVELLER_ITEM.EDIT}>
						{TRAVELLER_ITEM_CONFIG.EDIT_LABEL}
					</BaseButton>
				)}
				<BaseButton
					isLink
					to={detailsLink}
					modeType="primary"
					data-cy={TRAVELLER_ITEM.VIEW_TRIP}>
					{TRAVELLER_ITEM_CONFIG.VIEW_LABEL}
				</BaseButton>
			</div>
		</li>
	)
}

TravellerItem.propTypes = {
	id: PropTypes.string.isRequired,
	firstName: PropTypes.string,
	lastInitial: PropTypes.string,
	title: PropTypes.string.isRequired,
	tripDescription: PropTypes.string,
	tripStart: PropTypes.string,
	tripEnd: PropTypes.string,
	daysInCity: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
	cities: PropTypes.arrayOf(
		PropTypes.oneOfType([
			PropTypes.string,
			PropTypes.shape({
				id: PropTypes.string,
				city: PropTypes.string,
				region: PropTypes.string,
				country: PropTypes.string,
			}),
		]),
	),
	files: PropTypes.arrayOf(PropTypes.string),
	fileDimensions: PropTypes.oneOfType([
		PropTypes.arrayOf(PropTypes.object),
		PropTypes.object,
	]),
	fileThumbnails: PropTypes.oneOfType([
		PropTypes.arrayOf(PropTypes.array),
		PropTypes.object,
	]),
	whoWith: PropTypes.string,
	tripKinds: PropTypes.oneOfType([
		PropTypes.arrayOf(PropTypes.string),
		PropTypes.object,
	]),
	fileAlts: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
	fileCities: PropTypes.oneOfType([PropTypes.array, PropTypes.object]),
	homeCountry: PropTypes.string,
	languages: PropTypes.oneOfType([
		PropTypes.arrayOf(PropTypes.string),
		PropTypes.object,
	]),
}

export default TravellerItem
