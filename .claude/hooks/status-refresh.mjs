// Titles release-please releases from; the rest ship nothing to Recently shipped
const RELEASING = /^(feat|feature|enhancement|fix|perf)(\(.+\))?!?:/

// A non-releasing PR needs a refresh only when the README names an issue it closes (Next up, Blocked)
export const needsStatusRefresh = ({ title, closingIssues, readme }) =>
	RELEASING.test(title) ||
	closingIssues.some((number) =>
		new RegExp(`(#|/issues/)${number}\\b`).test(readme),
	)
