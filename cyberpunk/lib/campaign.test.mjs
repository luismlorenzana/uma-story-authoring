import assert from 'node:assert/strict'
import { test } from 'node:test'
import { campaignRoster } from './campaign.mjs'

test('the campaign uses neutral placements and preserves party order and the explicit leader', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  const roster = {
    souls: ids.map(id => ({ id, displayName: id.toUpperCase(), keywords: ['inventive'], source: 'private metadata' })),
    placements: ids.map((soulId, i) => ({ soulId, group: 'group-' + (i + 1), tier: 2, slot: 4 })),
    parties: [{ number: 3, members: [...ids].reverse(), leader: 'b' }],
  }
  const [party] = campaignRoster(roster)
  assert.deepEqual([party.number, party.leader, party.members.map(member => member.id)], [3, 'b', ['e', 'd', 'c', 'b', 'a']])
  assert.deepEqual(party.members[3], { id: 'b', name: 'B', keywords: ['inventive'], group: 'group-2', tier: 2, slot: 4 })
})
