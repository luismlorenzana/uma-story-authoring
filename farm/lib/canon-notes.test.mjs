import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveStoryNotes, storyNotesPage } from '../../src/story-notes.mjs'

const a = 'soul-00000000-0000-4000-8000-000000000001'
const b = 'soul-00000000-0000-4000-8000-000000000002'
const field = 'Saved a place for {{' + b + '}}.'
const roster = { rosterRevision: 3, souls: [{ id: a, displayName: 'Rowan' }, { id: b, displayName: 'Edda <Vale>' }],
  parties: [{ number: 1, members: [a, b] }] }
const document = { kind: 'canon-story-notes', game: 'farm', schemaVersion: 1, rosterRevision: 2,
  profiles: [{ soulId: a, sections: [{ label: 'Home', text: field }] }, { soulId: b, sections: [] }],
  relationships: [{ id: 'local-pair', members: [a, b], kind: 'friends', line: field, picks: [a] }] }

test('notes read the current canon names while preserving directed picks', () => {
  const notes = resolveStoryNotes(document, roster, 'farm')
  const [pair] = notes.relationships
  assert.equal(notes.profiles[0].sections[0].text, 'Saved a place for Edda <Vale>.')
  assert.deepEqual(pair.picks, [a])
  assert.match(storyNotesPage(notes, a), /Edda &lt;Vale&gt;/)
})

test('unverified relationships and chapter links fail validation', () => {
  for (const patch of [{ members: [a, 'legacy-ref'] }, { chapter: '../../other' }, { picks: ['outsider'] }]) {
    assert.throws(() => resolveStoryNotes({ ...document,
      relationships: [{ ...document.relationships[0], ...patch }] }, roster, 'farm'))
  }
})
