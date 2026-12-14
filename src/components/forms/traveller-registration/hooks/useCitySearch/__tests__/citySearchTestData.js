export const PHOTON_RESPONSE = Object.freeze({
	features: [
		{
			properties: {
				osm_type: 'R',
				osm_id: 5750005,
				name: 'Sydney',
				state: 'New South Wales',
				country: 'Australia',
			},
		},
		{
			properties: {
				osm_type: 'R',
				osm_id: 5750005,
				name: 'Sydney',
				state: 'New South Wales',
				country: 'Australia',
			},
		},
		{
			properties: {
				osm_type: 'N',
				osm_id: 1234,
				name: 'Sydney',
				state: 'Nova Scotia',
				country: 'Canada',
			},
		},
		{ properties: { osm_type: 'N', osm_id: 99, name: 'No country' } },
	],
})

export const SYDNEY_NSW = Object.freeze({
	id: 'R5750005',
	city: 'Sydney',
	region: 'New South Wales',
	country: 'Australia',
})

export const OPEN_METEO_RESPONSE = Object.freeze({
	results: [
		{
			id: 2147714,
			name: 'Sydney',
			admin1: 'New South Wales',
			country: 'Australia',
			feature_code: 'PPLA',
		},
		{
			id: 2147714,
			name: 'Sydney',
			admin1: 'New South Wales',
			country: 'Australia',
			feature_code: 'PPLA',
		},
		{
			id: 6354908,
			name: 'Sydney',
			admin1: 'Nova Scotia',
			country: 'Canada',
			feature_code: 'PPL',
		},
		{
			id: 2147720,
			name: 'Sydney Harbour',
			admin1: 'New South Wales',
			country: 'Australia',
			feature_code: 'BAY',
		},
		{ id: 99, name: 'No country', feature_code: 'PPL' },
	],
})

export const SYDNEY_NSW_FALLBACK = Object.freeze({
	...SYDNEY_NSW,
	id: 'om:2147714',
})
