import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backstoriesPage, resolveBackstories } from './backstories.mjs'

const soulId = 'soul-01010101-0101-4101-8101-010101010101'
const roster = { rosterRevision: 3, souls: [{ id: soulId, displayName: 'Nova <Vale>' }],
  parties: [{ number: 2, members: [soulId] }] }
const dossier = { soulId, title: 'The Watcher', village: '{{heroine}} keeps the bank.',
  relationship: { kind: 'debt', antagonistId: 'court.inner.herald-1', antagonistName: 'Bren',
    line: 'Bren owes {{heroine}} a crossing.' } }
const payload = { kind: 'quest-backstories', schemaVersion: 1, rosterRevision: 2, dossiers: [dossier] }

test('canon backstories resolve the live identity and keep the distinct antagonist slot', () => {
  const book = resolveBackstories(payload, roster)
  const [entry] = book.dossiers
  assert.equal(entry.soulId, soulId)
  assert.equal(entry.party, 2)
  assert.equal(entry.relationship.line, 'Bren owes Nova <Vale> a crossing.')
  assert.equal(entry.relationship.antagonistId, 'court.inner.herald-1')
  assert.match(backstoriesPage(book), /Nova &lt;Vale&gt;/)
})

test('canon backstories reject unknown and duplicated heroine IDs', () => {
  assert.throws(() => resolveBackstories({ ...payload, dossiers: [{ ...dossier, soulId: 'legacy-id' }] }, roster))
  assert.throws(() => resolveBackstories({ ...payload, dossiers: [dossier, dossier] }, roster))
})
