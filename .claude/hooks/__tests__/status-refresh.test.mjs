import { needsStatusRefresh } from '../status-refresh.mjs'

const README =
	'**Blocked**\n\n- [#321](https://github.com/o/r/issues/321) — ESLint 10'

describe('needsStatusRefresh', () => {
	it.each([
		'feat: add a map',
		'feature: add a map',
		'enhancement(travellers): quicker paging',
		'fix: keep the filter',
		'perf: lighter thumbnails',
	])('asks a releasing PR for a refresh: %s', (title) => {
		expect(
			needsStatusRefresh({ title, closingIssues: [1], readme: README }),
		).toBe(true)
	})

	it.each(['refactor: tidy', 'test: steadier', 'chore: bump', 'docs: trim'])(
		'lets a non-releasing PR through when the README does not name its issue: %s',
		(title) => {
			expect(
				needsStatusRefresh({
					title,
					closingIssues: [32],
					readme: README,
				}),
			).toBe(false)
		},
	)

	it('asks a non-releasing PR for a refresh when the README names its issue', () => {
		expect(
			needsStatusRefresh({
				title: 'chore: ESLint 10',
				closingIssues: [321],
				readme: README,
			}),
		).toBe(true)
	})
})
