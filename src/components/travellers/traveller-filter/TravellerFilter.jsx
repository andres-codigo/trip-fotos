import { useState } from 'react'

import PropTypes from 'prop-types'

import { cn } from '@/utils/cn'
import { TRAVELLER_FILTER } from '@/constants/test'
import {
	TRIP_TAGS_CONFIG,
	TRIP_TAG_FIELDS,
	TRAVELLER_FILTER_CONFIG,
} from '@/constants/travellers'

import BaseButton from '@/components/ui/button/BaseButton'
import ChoiceChip from '@/components/ui/choice-chip/ChoiceChip'
import FilterPill from '@/components/ui/filter-pill/FilterPill'
import Input from '@/components/ui/form/input/Input'
import BaseSheet from '@/components/ui/sheet/BaseSheet'

const TAG_FIELDS = Object.values(TRIP_TAG_FIELDS)
const NO_TAGS = Object.fromEntries(TAG_FIELDS.map((field) => [field, []]))
const SECTION_HEADING_CLASSES = 'm-0 text-[1.0625rem] leading-snug font-bold'

// Link-styled, with a 44px target; aria-disabled rather than disabled, so focus stays on it after a reset
const LINK_BUTTON_CLASSES =
	'min-h-11 px-2.5 text-accent-text underline hover:text-accent-hover active:text-accent-hover aria-disabled:cursor-default aria-disabled:text-text-muted aria-disabled:no-underline'

const FilterIcon = () => (
	<svg
		aria-hidden="true"
		width="18"
		height="18"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="2"
		strokeLinecap="round">
		<path d="M4 6h16M7 12h10M10 18h4" />
	</svg>
)

const ShowAllButton = ({ isFiltered, onShowAll, className }) => (
	<BaseButton
		type="button"
		modeType="text"
		className={cn(LINK_BUTTON_CLASSES, className)}
		aria-disabled={!isFiltered}
		onClick={() => isFiltered && onShowAll()}
		data-cy={TRAVELLER_FILTER.SHOW_ALL}>
		{TRAVELLER_FILTER_CONFIG.SHOW_ALL}
	</BaseButton>
)

ShowAllButton.propTypes = {
	isFiltered: PropTypes.bool.isRequired,
	onShowAll: PropTypes.func.isRequired,
	className: PropTypes.string,
}

// A chip the other groups' picks rule out shows 0 and is greyed out; a ticked one stays enabled so it can be unticked
const countProps = (count, isChecked) => ({
	count,
	countLabel: TRAVELLER_FILTER_CONFIG.COUNT_LABEL(count),
	disabled: count === 0 && !isChecked,
})

const CityChoices = ({ idPrefix, options, selectedIds, onToggle, inSheet }) => {
	const [query, setQuery] = useState('')

	const hasSearch = options.length > TRAVELLER_FILTER_CONFIG.SEARCH_THRESHOLD
	const term = hasSearch ? query.trim().toLowerCase() : ''
	const visible = term
		? options.filter(({ label }) => label.toLowerCase().includes(term))
		: options

	return (
		<>
			{hasSearch && (
				<div className="mb-2 w-full">
					<Input
						id={`${idPrefix}-search`}
						label={TRAVELLER_FILTER_CONFIG.SEARCH_LABEL}
						type="search"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						data-cy={TRAVELLER_FILTER.SEARCH}
					/>
				</div>
			)}
			{/* Scrollable regions must be keyboard-focusable; the padding fits a chip's 5px focus ring inside the scroll clip */}
			<div
				className={cn(
					'flex flex-wrap content-start gap-2 overflow-y-auto p-1.5',
					!inSheet && 'max-h-48',
				)}
				role="group"
				aria-label={TRAVELLER_FILTER_CONFIG.LIST_LABEL}
				tabIndex={0}
				data-cy={TRAVELLER_FILTER.LIST}>
				{visible.map(({ id, label, count }) => (
					<ChoiceChip
						key={id}
						id={`${idPrefix}-${id}`}
						label={label}
						{...countProps(count, selectedIds.includes(id))}
						checked={selectedIds.includes(id)}
						onChange={(isSelected) => onToggle(id, isSelected)}
						className="bg-bg"
						data-cy={TRAVELLER_FILTER.OPTION}
						inputDataCy={TRAVELLER_FILTER.CHECKBOX}
					/>
				))}
				{visible.length === 0 && (
					<p
						className="m-0 px-1 py-2.5 text-text-muted"
						data-cy={TRAVELLER_FILTER.EMPTY}>
						{TRAVELLER_FILTER_CONFIG.NO_MATCH(query.trim())}
					</p>
				)}
			</div>
		</>
	)
}

CityChoices.propTypes = {
	idPrefix: PropTypes.string.isRequired,
	options: PropTypes.arrayOf(
		PropTypes.shape({
			id: PropTypes.string.isRequired,
			label: PropTypes.string.isRequired,
			count: PropTypes.number.isRequired,
		}),
	).isRequired,
	selectedIds: PropTypes.arrayOf(PropTypes.string).isRequired,
	onToggle: PropTypes.func.isRequired,
	inSheet: PropTypes.bool,
}

const fieldsInUse = (tagOptions) =>
	TAG_FIELDS.filter((field) => tagOptions[field]?.length > 0)

const TagChips = ({
	idPrefix,
	field,
	tagOptions,
	selectedTags,
	onToggleTag,
}) => (
	<div className="flex flex-wrap gap-2 px-1.5">
		{tagOptions[field].map(({ id, label, count }) => (
			<ChoiceChip
				key={id}
				id={`${idPrefix}-${field}-${id}`}
				label={label}
				{...countProps(count, (selectedTags[field] ?? []).includes(id))}
				checked={(selectedTags[field] ?? []).includes(id)}
				onChange={(isSelected) => onToggleTag(field, id, isSelected)}
				className="bg-bg"
				data-cy={TRAVELLER_FILTER.TAG_OPTION}
			/>
		))}
	</div>
)

// In the sheet: only the sub-groups some trip uses; with none, no section at all
const SheetTagChoices = ({ tagOptions, ...chipProps }) => {
	const fields = fieldsInUse(tagOptions)
	if (fields.length === 0) return null

	return (
		<section
			className="mt-3.5 flex flex-col gap-3 border-t border-border pt-3.5"
			aria-labelledby="sheet-filter-tags-heading">
			<h3
				id="sheet-filter-tags-heading"
				className={SECTION_HEADING_CLASSES}>
				{TRAVELLER_FILTER_CONFIG.TAGS_HEADING}
			</h3>
			{fields.map((field) => (
				<fieldset
					key={field}
					className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
					<legend className="mb-1.5 p-0 font-medium">
						{TRIP_TAGS_CONFIG.LEGENDS[field]}
					</legend>
					<TagChips
						idPrefix="sheet-filter"
						field={field}
						tagOptions={tagOptions}
						{...chipProps}
					/>
				</fieldset>
			))}
		</section>
	)
}

const tagShape = PropTypes.objectOf(
	PropTypes.arrayOf(
		PropTypes.shape({
			id: PropTypes.string.isRequired,
			label: PropTypes.string.isRequired,
			count: PropTypes.number.isRequired,
		}),
	),
)

const selectedTagsShape = PropTypes.objectOf(
	PropTypes.arrayOf(PropTypes.string),
)

TagChips.propTypes = {
	idPrefix: PropTypes.string.isRequired,
	field: PropTypes.string.isRequired,
	tagOptions: tagShape.isRequired,
	selectedTags: selectedTagsShape.isRequired,
	onToggleTag: PropTypes.func.isRequired,
}

SheetTagChoices.propTypes = {
	tagOptions: tagShape.isRequired,
	selectedTags: selectedTagsShape.isRequired,
	onToggleTag: PropTypes.func.isRequired,
}

const TravellerFilter = ({
	options,
	selectedIds = [],
	tagOptions = NO_TAGS,
	selectedTags = NO_TAGS,
	matchCount,
	onToggle,
	onToggleTag = () => {},
	onShowAll,
	hasRefresh = false,
}) => {
	const [isSheetOpen, setIsSheetOpen] = useState(false)

	const tagCount = TAG_FIELDS.reduce(
		(count, field) => count + (selectedTags[field]?.length ?? 0),
		0,
	)
	const isFiltered = selectedIds.length > 0 || tagCount > 0
	const closeSheet = () => setIsSheetOpen(false)
	const status = TRAVELLER_FILTER_CONFIG.STATUS(selectedIds.length, tagCount)
	const tagProps = { tagOptions, selectedTags, onToggleTag }
	const tagFields = fieldsInUse(tagOptions)

	return (
		<>
			{/* One row of pills from 769px; the sheet takes over at 768px and below */}
			<fieldset
				className="m-0 my-4 min-w-0 border-0 p-0 mobile:hidden"
				data-cy={TRAVELLER_FILTER.ROOT}>
				<legend className="sr-only">
					{TRAVELLER_FILTER_CONFIG.LEGEND}
				</legend>
				{/* Keeps clear the 44px Refresh the list lays over the row's end, and the gap before it */}
				<div
					className={cn(
						'flex flex-wrap items-center gap-2',
						hasRefresh && 'pr-13',
					)}>
					<FilterPill
						label={TRAVELLER_FILTER_CONFIG.CITY_LABEL}
						count={selectedIds.length}
						onClear={() =>
							selectedIds.forEach((id) => onToggle(id, false))
						}
						panelClassName="w-95"
						data-cy={TRAVELLER_FILTER.PILL}>
						<CityChoices
							idPrefix="filter"
							options={options}
							selectedIds={selectedIds}
							onToggle={onToggle}
						/>
					</FilterPill>
					{tagFields.length > 0 && (
						<span
							aria-hidden="true"
							className="mx-1 h-7 w-px bg-border"
						/>
					)}
					{tagFields.map((field) => (
						<FilterPill
							key={field}
							label={TRIP_TAGS_CONFIG.LEGENDS[field]}
							count={selectedTags[field]?.length ?? 0}
							hint={TRAVELLER_FILTER_CONFIG.TAG_HINT}
							onClear={() =>
								selectedTags[field].forEach((id) =>
									onToggleTag(field, id, false),
								)
							}
							data-cy={TRAVELLER_FILTER.PILL}>
							<TagChips
								idPrefix="filter"
								field={field}
								{...tagProps}
							/>
						</FilterPill>
					))}
					<ShowAllButton
						isFiltered={isFiltered}
						onShowAll={onShowAll}
						className="ml-auto"
					/>
				</div>
				<p
					className="mt-2 mb-0 text-sm text-text-muted"
					aria-live="polite"
					data-cy={TRAVELLER_FILTER.STATUS}>
					{status}
				</p>
			</fieldset>
			<button
				type="button"
				className={cn(
					'my-4 hidden min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-border-strong bg-surface px-4 text-[0.9375rem] font-medium text-text mobile:flex',
					isFiltered && 'border-accent-text bg-surface-accent',
				)}
				aria-haspopup="dialog"
				aria-expanded={isSheetOpen}
				onClick={() => setIsSheetOpen(true)}
				data-cy={TRAVELLER_FILTER.TRIGGER}>
				<span className="inline-flex items-center gap-2">
					<FilterIcon />
					{TRAVELLER_FILTER_CONFIG.TRIGGER_LABEL}
				</span>
				<span
					className={cn(
						'font-normal',
						isFiltered ? 'text-text' : 'text-text-muted',
					)}>
					{TRAVELLER_FILTER_CONFIG.SUMMARY(
						selectedIds.length,
						tagCount,
					)}
				</span>
			</button>
			<BaseSheet
				show={isSheetOpen}
				title={TRAVELLER_FILTER_CONFIG.SHEET_TITLE}
				closeLabel={TRAVELLER_FILTER_CONFIG.CLOSE_LABEL}
				onClose={closeSheet}
				data-cy={TRAVELLER_FILTER.SHEET}
				footer={
					<>
						<ShowAllButton
							isFiltered={isFiltered}
							onShowAll={onShowAll}
						/>
						<BaseButton
							type="button"
							modeType="primary"
							className="ml-auto"
							onClick={closeSheet}
							data-cy={TRAVELLER_FILTER.SHOW_MATCHES}>
							{TRAVELLER_FILTER_CONFIG.SHOW_MATCHES(matchCount)}
						</BaseButton>
					</>
				}>
				<section
					className="flex flex-col gap-2"
					aria-labelledby="sheet-filter-cities-heading">
					<h3
						id="sheet-filter-cities-heading"
						className={SECTION_HEADING_CLASSES}>
						{TRAVELLER_FILTER_CONFIG.CITIES_HEADING}
					</h3>
					<CityChoices
						idPrefix="sheet-filter"
						options={options}
						selectedIds={selectedIds}
						onToggle={onToggle}
						inSheet
					/>
				</section>
				<SheetTagChoices {...tagProps} />
				<p
					className="sr-only"
					aria-live="polite">
					{status}
				</p>
			</BaseSheet>
		</>
	)
}

TravellerFilter.propTypes = {
	options: PropTypes.arrayOf(
		PropTypes.shape({
			id: PropTypes.string.isRequired,
			label: PropTypes.string.isRequired,
			count: PropTypes.number.isRequired,
		}),
	).isRequired,
	selectedIds: PropTypes.arrayOf(PropTypes.string),
	tagOptions: tagShape,
	selectedTags: PropTypes.objectOf(PropTypes.arrayOf(PropTypes.string)),
	matchCount: PropTypes.number.isRequired,
	onToggle: PropTypes.func.isRequired,
	onToggleTag: PropTypes.func,
	onShowAll: PropTypes.func.isRequired,
	hasRefresh: PropTypes.bool,
}

export default TravellerFilter
