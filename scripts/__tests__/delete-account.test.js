import { describe, expect, it, vi } from 'vitest'

import {
	accountDataPaths,
	deleteAccountData,
	photoFolder,
} from '../delete-account.mjs'

const fakes = () => {
	const calls = []
	const update = vi.fn(async (updates) => calls.push(['update', updates]))
	return {
		calls,
		update,
		db: { ref: () => ({ update }) },
		bucket: {
			deleteFiles: vi.fn(async (options) =>
				calls.push(['deleteFiles', options]),
			),
		},
		auth: {
			deleteUser: vi.fn(async (uid) => calls.push(['deleteUser', uid])),
		},
	}
}

describe('deleteAccountData', () => {
	it('removes the data and photos, then the account last', async () => {
		const { calls, db, bucket, auth } = fakes()

		await deleteAccountData({ uid: 'u1', db, bucket, auth })

		expect(calls).toEqual([
			[
				'update',
				{
					'travellers/u1': null,
					'travellerPrivate/u1': null,
					'publicTrips/u1': null,
					'userConversations/u1': null,
					'legacyMessages/u1': null,
					'messageSentAt/u1': null,
				},
			],
			['deleteFiles', { prefix: 'images/u1/' }],
			['deleteUser', 'u1'],
		])
	})

	it('keeps the account when the data cannot be removed', async () => {
		const { db, bucket, auth, update } = fakes()
		update.mockRejectedValueOnce(new Error('denied'))

		await expect(
			deleteAccountData({ uid: 'u1', db, bucket, auth }),
		).rejects.toThrow('denied')
		expect(auth.deleteUser).not.toHaveBeenCalled()
	})

	it('names no conversation path, so messages the account sent stay', () => {
		expect(
			accountDataPaths('u1').some((path) =>
				path.startsWith('conversations/'),
			),
		).toBe(false)
		expect(photoFolder('u1')).toBe('images/u1/')
	})
})
