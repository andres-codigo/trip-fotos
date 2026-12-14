import { useSelector } from 'react-redux'

import { cn } from '@/utils/cn'
import useViewport from '@/utils/useViewport'

import { TRAVELLERS_PAGE_SKELETON } from '@/constants/test'
import { TRAVELLERS_LIST_CONFIG } from '@/constants/travellers'
import {
	ACCESSIBILITY,
	GLOBAL,
	PAGE_LAYOUT,
	TRAVELLERS_FILTER_REFRESH,
} from '@/constants/ui'

import { selectIsAuthenticated } from '@/store/slices/authenticationSlice'
import { selectHasTravellersControlsRow } from '@/store/slices/travellersSlice'

import TravellersSkeleton from '@/components/travellers/travellers-skeleton/TravellersSkeleton'
import TravellersWelcome from '@/components/travellers/travellers-welcome/TravellersWelcome'

// The route fallback while the page's code downloads: the page as it first renders, so the page's own loading state takes over with nothing moving
const TravellersPageSkeleton = () => {
	const isLoggedIn = useSelector(selectIsAuthenticated)
	const hasControlsRow = useSelector(selectHasTravellersControlsRow)
	const { isDesktop } = useViewport()

	return (
		<main
			id={ACCESSIBILITY.MAIN_CONTENT_ID}
			tabIndex={-1}
			className="mainContainer cardPage text-left"
			data-cy={TRAVELLERS_PAGE_SKELETON.ROOT}>
			<title>{`${TRAVELLERS_LIST_CONFIG.TITLE} · ${GLOBAL.SITE_NAME}`}</title>
			<div className={PAGE_LAYOUT.GRID}>
				{!isLoggedIn && <TravellersWelcome />}
				<h1 className="sr-only">{TRAVELLERS_LIST_CONFIG.TITLE}</h1>
				{/* Keeps a 44px slot where the page's Refresh sits from desktop up: on Register's row, or else at the end of the filter row */}
				{isDesktop && hasControlsRow && (
					<div className="mb-4 flex justify-end">
						<span className="size-11" />
					</div>
				)}
				<div className="relative">
					{isDesktop && !hasControlsRow && (
						<span
							className={cn(TRAVELLERS_FILTER_REFRESH, 'size-11')}
						/>
					)}
					<TravellersSkeleton isPublic={!isLoggedIn} />
				</div>
			</div>
		</main>
	)
}

export default TravellersPageSkeleton
