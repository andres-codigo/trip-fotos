import { useState, useEffect, useCallback, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import PropTypes from 'prop-types'

import { cn } from '@/utils/cn'
import { handleApiError } from '@/utils/errorHandler'
import usePullToRefresh from '@/utils/usePullToRefresh'
import useViewport from '@/utils/useViewport'
import {
	PATHS,
	TRAVELLERS_FILTER_REFRESH,
	TRAVELLERS_GRID,
} from '@/constants/ui'
import {
	TRAVELLER_FILTER_CONFIG,
	TRAVELLERS_LIST_CONFIG,
} from '@/constants/travellers'

import { selectIsAuthenticated } from '@/store/slices/authenticationSlice'

import {
	loadPublicTrips,
	loadTravellers,
	selectPublicTrips,
	selectTravellers,
	selectIsTraveller,
	selectIsTravellerKnown,
	selectHasTravellersControlsRow,
} from '@/store/slices/travellersSlice'

import BaseButton from '@/components/ui/button/BaseButton'
import PullToRefreshIndicator from '@/components/ui/pull-to-refresh-indicator/PullToRefreshIndicator'

import TravellerFilter from '@/components/travellers/traveller-filter/TravellerFilter'
import PublicTravellerItem from '@/components/travellers/public-traveller-item/PublicTravellerItem'
import TravellerItem from '@/components/travellers/traveller-item/TravellerItem'
import TravellersSkeleton from '@/components/travellers/travellers-skeleton/TravellersSkeleton'
import TravellersWelcome from '@/components/travellers/travellers-welcome/TravellersWelcome'

import useCityFilter from '@/components/travellers/travellers-list/hooks/useCityFilter'
import usePaging from '@/components/travellers/travellers-list/hooks/usePaging'
import { TEST_IDS } from '@/constants/test'

const RefreshIcon = () => (
	<svg
		aria-hidden="true"
		width="22"
		height="22"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round"
		strokeLinejoin="round">
		<path d="M21 12a9 9 0 1 1-3-6.7" />
		<path d="M21 4v5h-5" />
	</svg>
)

const TravellersList = ({ initialError = false, isLoading = false }) => {
	const isLoggedIn = useSelector(selectIsAuthenticated)
	// Logged-out visitors see the public summaries; the full records need sign-in
	const travellers = useSelector(
		isLoggedIn ? selectTravellers : selectPublicTrips,
	)
	const [error, setError] = useState(initialError)
	const [shouldLoadOnMount] = useState(
		() =>
			!travellers ||
			(Array.isArray(travellers) && travellers.length === 0),
	)
	// Start in the loading state when a mount load is due, so the first paint never shows an enabled Register link that the load then disables
	const [loading, setLoading] = useState(isLoading || shouldLoadOnMount)
	const [refreshCount, setRefreshCount] = useState(0)
	const [isPullRefreshing, setIsPullRefreshing] = useState(false)
	const [refreshMessage, setRefreshMessage] = useState('')
	const hasInitialisedRef = useRef(false)
	const wasLoggedInRef = useRef(isLoggedIn)
	const listRef = useRef(null)
	const pullAreaRef = useRef(null)
	const { isDesktop } = useViewport()

	const dispatch = useDispatch()

	const isTraveller = useSelector(selectIsTraveller)
	const isTravellerKnown = useSelector(selectIsTravellerKnown)
	const hasControlsRow = useSelector(selectHasTravellersControlsRow)
	const hasTravellers = travellers?.length > 0
	const {
		options,
		selectedIds,
		tagOptions,
		selectedTags,
		isFiltered,
		toggleCity,
		toggleTag,
		showAll,
		filteredTravellers,
	} = useCityFilter(travellers)
	const {
		visibleItems,
		visibleCount,
		total,
		nextCount,
		hasMore,
		showMore,
		firstNewIndex,
	} = usePaging(filteredTravellers, {
		pageSize: TRAVELLERS_LIST_CONFIG.PAGE_SIZE,
		resetKey: `${refreshCount}|${selectedIds.join('|')}|${JSON.stringify(selectedTags)}`,
	})

	const loadTravellersHandler = useCallback(
		async (refresh = false, silent = false) => {
			try {
				if (!silent) {
					setLoading(true)
					setError(null)
				}

				const load = isLoggedIn ? loadTravellers : loadPublicTrips
				const result = await dispatch(load({ forceRefresh: refresh }))

				const isRejected = load.rejected.match(result)
				if (isRejected) {
					setError(handleApiError(result.payload))
				}
				if (!silent) {
					setLoading(false)
				}
				return !isRejected
			} catch (error) {
				setError(handleApiError(error))
				if (!silent) {
					setLoading(false)
				}
				return false
			}
		},
		[dispatch, isLoggedIn],
	)

	// A saved list paints at once and is revalidated quietly, so a returning visit does not wait on App Check and the request; only an empty one loads behind the skeleton
	useEffect(() => {
		if (!hasInitialisedRef.current) {
			hasInitialisedRef.current = true
			loadTravellersHandler(false, !shouldLoadOnMount)
		}
		// Intentionally only run on mount
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	// Logging out on this page swaps to the public list, which has to be fetched
	useEffect(() => {
		if (wasLoggedInRef.current === isLoggedIn) return
		wasLoggedInRef.current = isLoggedIn
		setRefreshCount((count) => count + 1)
		loadTravellersHandler(true)
	}, [isLoggedIn, loadTravellersHandler])

	// Keyboard and screen-reader users land on the first card that Show more added, not back at the button
	useEffect(() => {
		if (firstNewIndex === null) return
		const firstNew = listRef.current?.children[firstNewIndex]
		if (!firstNew) return
		firstNew.setAttribute('tabindex', '-1')
		firstNew.focus()
	}, [firstNewIndex])

	// A pull keeps the cards in view under the strip and goes back to the first page once the new list is in; the button swaps them for the skeleton
	const refreshTravellers = async ({ keepList = false } = {}) => {
		setRefreshMessage(TRAVELLERS_LIST_CONFIG.REFRESHING_MESSAGE)
		if (keepList) {
			setIsPullRefreshing(true)
			setError(null)
		} else {
			setRefreshCount((count) => count + 1)
		}
		const isLoaded = await loadTravellersHandler(true, keepList)
		if (keepList) {
			setRefreshCount((count) => count + 1)
			setIsPullRefreshing(false)
		}
		setRefreshMessage(
			isLoaded ? TRAVELLERS_LIST_CONFIG.REFRESHED_MESSAGE : '',
		)
	}

	const isPaged = total > TRAVELLERS_LIST_CONFIG.PAGE_SIZE
	const isPublicEmpty = !isLoggedIn && !loading && !error && !hasTravellers
	const isRefreshing = loading || isPullRefreshing
	// Below desktop a pull refreshes the list, so the button shows only where a pull cannot
	const showRefresh = isDesktop && !isPublicEmpty
	const showRegister = isLoggedIn && isTravellerKnown && !isTraveller
	const isLoadError = !loading && Boolean(error)
	// Without Register, Refresh ends the filter row rather than holding a row of its own; on a load error Try again does its job
	const showRowRefresh = showRefresh && hasControlsRow
	const showFilterRefresh = showRefresh && !hasControlsRow && !isLoadError

	const { pullDistance, isPulling, isReady } = usePullToRefresh({
		targetRef: pullAreaRef,
		onRefresh: () => refreshTravellers({ keepList: true }),
		isEnabled: !isDesktop && !loading && !isPublicEmpty,
		isRefreshing: isPullRefreshing,
	})
	const Item = isLoggedIn ? TravellerItem : PublicTravellerItem
	const refreshButton = (
		<BaseButton
			modeType="flat"
			ariaLabel={TRAVELLERS_LIST_CONFIG.REFRESH_LABEL}
			className={cn(
				'size-11 p-0 disabled:cursor-default disabled:opacity-50',
				showFilterRefresh && TRAVELLERS_FILTER_REFRESH,
			)}
			disabled={isRefreshing}
			data-cy={TEST_IDS.TRAVELLERS_LIST.REFRESH_BUTTON}
			onClick={() => refreshTravellers()}>
			<RefreshIcon />
		</BaseButton>
	)

	return (
		// A new block formatting context, so the strip's negative top margin moves the strip, not this whole area
		<div
			ref={pullAreaRef}
			className="flow-root"
			data-cy={TEST_IDS.TRAVELLERS_LIST.PULL_AREA}>
			{/* Bleeds through the page's side padding and up to the header, so the strip spans the screen as drawn; the bottom margin gives back the top one, so the closed strip moves nothing */}
			<PullToRefreshIndicator
				distance={pullDistance}
				isPulling={isPulling}
				isReady={isReady}
				isRefreshing={isPullRefreshing}
				className="-mx-5 -mt-8 mb-8 mobile:-mt-6 mobile:mb-6"
			/>
			<div
				aria-live="polite"
				className="sr-only"
				data-cy={TEST_IDS.TRAVELLERS_LIST.REFRESH_STATUS}>
				{refreshMessage}
			</div>
			{!isLoggedIn && <TravellersWelcome />}
			{/* The page title is for screen readers only; Register, and Refresh beside it, sit on their own row, right-aligned */}
			<h1 className="sr-only">{TRAVELLERS_LIST_CONFIG.TITLE}</h1>
			{(showRowRefresh || showRegister) && (
				<div
					className="mb-4 flex items-center justify-end gap-2"
					data-cy={TEST_IDS.TRAVELLERS_LIST.CONTROLS}>
					{showRowRefresh && refreshButton}
					{showRegister && (
						<BaseButton
							isLink
							to={PATHS.REGISTER}
							isDisabled={loading}
							modeType="primary"
							data-cy={TEST_IDS.TRAVELLERS_LIST.REGISTER_LINK}>
							{TRAVELLERS_LIST_CONFIG.REGISTER}
						</BaseButton>
					)}
				</div>
			)}
			<div className="relative">
				{showFilterRefresh && refreshButton}
				{!loading && error && (
					<div
						role="alert"
						className="my-4 flex flex-col items-start gap-3 rounded-lg border border-danger-text p-4"
						data-cy={TEST_IDS.TRAVELLERS_LIST.LOAD_ERROR}>
						<p className="m-0 font-bold text-danger-text">
							{TRAVELLERS_LIST_CONFIG.LOAD_ERROR_TITLE}
						</p>
						<p className="m-0">{error}</p>
						<BaseButton
							type="button"
							modeType="primary"
							onClick={() => refreshTravellers()}
							data-cy={TEST_IDS.TRAVELLERS_LIST.TRY_AGAIN}>
							{TRAVELLERS_LIST_CONFIG.TRY_AGAIN}
						</BaseButton>
					</div>
				)}
				{loading && <TravellersSkeleton isPublic={!isLoggedIn} />}
				{!loading && hasTravellers && options.length > 0 && (
					<TravellerFilter
						options={options}
						selectedIds={selectedIds}
						tagOptions={tagOptions}
						selectedTags={selectedTags}
						matchCount={filteredTravellers.length}
						onToggle={toggleCity}
						onToggleTag={toggleTag}
						onShowAll={showAll}
						hasRefresh={showFilterRefresh}
					/>
				)}
				{!loading && hasTravellers && filteredTravellers.length > 0 && (
					<>
						<ul
							ref={listRef}
							className={TRAVELLERS_GRID}
							data-cy={TEST_IDS.TRAVELLERS_LIST.LIST}>
							{visibleItems.map((traveller) => (
								<Item
									key={traveller.id}
									{...traveller}
								/>
							))}
						</ul>
						{isPaged && (
							<div className="mt-4 flex flex-col items-center gap-2">
								{hasMore && (
									<BaseButton
										type="button"
										modeType="outline"
										className="w-full"
										onClick={showMore}
										data-cy={
											TEST_IDS.TRAVELLERS_LIST.SHOW_MORE
										}>
										{TRAVELLERS_LIST_CONFIG.SHOW_MORE(
											nextCount,
										)}
									</BaseButton>
								)}
								<p
									aria-live="polite"
									className="m-0 text-sm text-text-muted"
									data-cy={
										TEST_IDS.TRAVELLERS_LIST.PAGE_STATUS
									}>
									{hasMore
										? TRAVELLERS_LIST_CONFIG.PAGE_STATUS(
												visibleCount,
												total,
												isFiltered,
											)
										: TRAVELLERS_LIST_CONFIG.ALL_SHOWN(
												total,
												isFiltered,
											)}
								</p>
							</div>
						)}
					</>
				)}
				{!loading &&
					hasTravellers &&
					filteredTravellers.length === 0 && (
						<div
							role="status"
							className="my-4 flex flex-col items-start gap-1 rounded-lg border border-border-card bg-surface p-5 shadow-card"
							data-cy={TEST_IDS.TRAVELLERS_LIST.NO_MATCHES}>
							<h2 className="m-0 text-lg font-bold">
								{TRAVELLER_FILTER_CONFIG.NO_RESULTS_TITLE}
							</h2>
							<p className="m-0 mb-3 text-text-muted">
								{TRAVELLER_FILTER_CONFIG.NO_RESULTS_TEXT}
							</p>
							<BaseButton
								type="button"
								modeType="outline"
								onClick={showAll}
								data-cy={TEST_IDS.TRAVELLERS_LIST.SHOW_ALL}>
								{TRAVELLER_FILTER_CONFIG.SHOW_ALL}
							</BaseButton>
						</div>
					)}
				{isPublicEmpty && (
					<div
						className="my-4 flex flex-col items-start gap-1 rounded-lg border border-border-card bg-surface p-5 shadow-card"
						data-cy={TEST_IDS.TRAVELLERS_LIST.NO_PUBLIC_TRIPS}>
						<h2 className="m-0 text-lg font-bold">
							{TRAVELLERS_LIST_CONFIG.NO_PUBLIC_TRIPS_TITLE}
						</h2>
						<p className="m-0 text-text-muted">
							{TRAVELLERS_LIST_CONFIG.NO_PUBLIC_TRIPS_TEXT}
						</p>
					</div>
				)}
				{isLoggedIn && !loading && !error && !hasTravellers && (
					<div className="my-20 flex min-h-15 items-center justify-center">
						<h2 className="my-[1em] text-center text-[1.17em]">
							{TRAVELLERS_LIST_CONFIG.NO_TRAVELLERS}
						</h2>
					</div>
				)}
			</div>
		</div>
	)
}

TravellersList.propTypes = {
	initialError: PropTypes.oneOfType([PropTypes.string, PropTypes.bool]),
	isLoading: PropTypes.bool,
}

export default TravellersList
