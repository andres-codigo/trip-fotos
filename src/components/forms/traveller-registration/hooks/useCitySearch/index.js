import { useEffect, useState } from 'react'

import { CITY_SEARCH, CITY_SEARCH_FALLBACK } from '@/constants/api'
import { CITY_SEARCH_STATUS } from '@/constants/travellers'

const fromPhoton = ({ properties = {} } = {}) => {
	const {
		osm_type: osmType,
		osm_id: osmId,
		name,
		state,
		country,
	} = properties
	if (!name || !country || !osmId) return null
	return {
		id: `${osmType ?? ''}${osmId}`,
		city: name,
		region: state ?? '',
		country,
	}
}

const fromOpenMeteo = ({
	id,
	name,
	admin1,
	country,
	feature_code: featureCode,
} = {}) => {
	if (!name || !country || !id) return null
	if (!featureCode?.startsWith(CITY_SEARCH_FALLBACK.FEATURE_CODE_PREFIX)) {
		return null
	}
	return {
		id: `${CITY_SEARCH_FALLBACK.ID_PREFIX}${id}`,
		city: name,
		region: admin1 ?? '',
		country,
	}
}

const PROVIDERS = [
	{
		url: CITY_SEARCH.URL,
		params: (term) => ({
			q: term,
			layer: CITY_SEARCH.LAYER,
			lang: CITY_SEARCH.LANGUAGE,
			limit: String(CITY_SEARCH.LIMIT),
		}),
		toCities: (data) => (data.features ?? []).map(fromPhoton),
	},
	{
		url: CITY_SEARCH_FALLBACK.URL,
		params: (term) => ({
			name: term,
			count: String(CITY_SEARCH_FALLBACK.COUNT),
			language: CITY_SEARCH.LANGUAGE,
			format: CITY_SEARCH_FALLBACK.FORMAT,
		}),
		// Open-Meteo leaves out `results` when nothing matches
		toCities: (data) => (data.results ?? []).map(fromOpenMeteo),
	},
]

const fetchCities = async ({ url, params, toCities }, term, signal) => {
	const response = await fetch(
		`${url}?${new URLSearchParams(params(term))}`,
		{
			signal,
		},
	)
	if (!response.ok) throw new Error(String(response.status))

	const seen = new Set()
	return toCities(await response.json())
		.filter((city) => {
			if (!city || seen.has(city.id)) return false
			seen.add(city.id)
			return true
		})
		.slice(0, CITY_SEARCH.LIMIT)
}

const searchCities = async (term, signal) => {
	const [primary, fallback] = PROVIDERS
	try {
		return await fetchCities(primary, term, signal)
	} catch (error) {
		if (error.name === 'AbortError') throw error
		return fetchCities(fallback, term, signal)
	}
}

const useCitySearch = (query) => {
	const [search, setSearch] = useState({
		term: '',
		results: [],
		status: CITY_SEARCH_STATUS.IDLE,
	})

	const term = query.trim()
	const isSearchable = term.length >= CITY_SEARCH.MIN_CHARACTERS

	useEffect(() => {
		if (!isSearchable) return undefined

		const controller = new AbortController()
		const timeout = setTimeout(async () => {
			setSearch({ term, results: [], status: CITY_SEARCH_STATUS.LOADING })

			try {
				const results = await searchCities(term, controller.signal)
				setSearch({ term, results, status: CITY_SEARCH_STATUS.SUCCESS })
			} catch (error) {
				if (error.name === 'AbortError') return
				setSearch({
					term,
					results: [],
					status: CITY_SEARCH_STATUS.ERROR,
				})
			}
		}, CITY_SEARCH.DEBOUNCE_MS)

		return () => {
			clearTimeout(timeout)
			controller.abort()
		}
	}, [term, isSearchable])

	if (!isSearchable) {
		return { results: [], status: CITY_SEARCH_STATUS.IDLE }
	}

	// Results belong to the term that produced them, so a newer query never shows stale cities
	if (search.term !== term) {
		return { results: [], status: CITY_SEARCH_STATUS.LOADING }
	}

	return { results: search.results, status: search.status }
}

export default useCitySearch
