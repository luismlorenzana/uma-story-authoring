import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { authoringContent } from '../workspace.mjs'
import { readCanonRoster } from './canon-roster.mjs'

const read = async (...parts) => JSON.parse((await readFile(authoringContent(...parts), 'utf8')).replace(/^\uFEFF/, ''))
const validKey = /^[a-z0-9][a-z0-9-]{0,99}$/i

for (const game of ['farm', 'quest', 'cyberpunk']) {
  const [roster, register] = await Promise.all([
    readCanonRoster(game), read(game, 'book', 'registers', 'heroines.json'),
  ])
  const names = new Map(roster.souls.map(({ id, displayName }) => [id, displayName]))
  const seen = new Set()
  const manuscriptKeys = new Map(register.heroines.filter(row => row.key).map(row => [row.key, row.soulId]))
  let cyberNotes, cyberNames
  if (game === 'cyberpunk') {
    const [notes, casting, scaffold] = await Promise.all([
      read(game, 'book', 'relationships', 'authoring.json'), read(game, 'book', 'stories', 'casting.json'),
      read(game, 'book', 'relationships', 'scaffold.json'),
    ])
    cyberNotes = new Map(Object.values(notes.seats).map(row => [row.soulId, row]))
    const castKeys = new Set([...casting.leads.map(row => row.outfit), ...casting.heroines.map(row => row.board)].map(String))
    cyberNames = new Map()
    for (const row of scaffold.seats) {
      for (const key of [row.seat, row.speaker]) manuscriptKeys.set(String(key), row.soulId)
      const speaker = [row.seat, row.speaker].map(String).find(key => castKeys.has(key))
      assert.ok(speaker, 'Cyberpunk manuscript seat')
      cyberNames.set(row.soulId, casting.labels[speaker])
    }
  }
  assert.equal(register.rosterRevision, roster.rosterRevision, game + ' register revision')
  for (const row of register.heroines) {
    assert.ok(names.has(row.soulId) && !seen.has(row.soulId), game + ' register identity')
    assert.equal(row.name, names.get(row.soulId), game + ' register name')
    seen.add(row.soulId)
    if (game === 'farm') {
      assert.match(row.key, validKey)
      const home = await read(game, 'book', 'text', 'home', row.key + '.json')
      assert.deepEqual([home.soulId, home.name], [row.soulId, row.name], 'Farm Home identity')
    } else if (game === 'quest') {
      assert.match(row.key, validKey)
      const dossier = await read(game, 'book', 'text', 'heroines', row.key + '.json')
      assert.deepEqual([dossier.header.soulId, dossier.header.name], [row.soulId, row.name], 'Quest dossier identity')
      assert.equal(dossier.thread.soulId, row.soulId, 'Quest thread identity')
    } else {
      assert.equal(cyberNotes.get(row.soulId)?.name, row.name, 'Cyberpunk relationship profile identity')
      assert.equal(cyberNames.get(row.soulId), row.name, 'Cyberpunk speaker label')
    }
  }
  assert.equal(seen.size, names.size, game + ' manuscript and register coverage')
  if (game !== 'quest') {
    const pairs = (await read(game, 'book', 'registers', game === 'farm' ? 'relationships.json' : 'duets.json')).pairs
    for (const pair of pairs) {
      const keys = pair.members ?? [pair.a, pair.b]
      const people = keys.map(key => manuscriptKeys.get(String(key)))
      assert.ok(people.length === 2 && people.every(id => names.has(id)), game + ' relationship identity')
      assert.deepEqual(pair.soulIds, people, game + ' relationship Soul IDs')
      assert.deepEqual(pair.names, people.map(id => names.get(id)), game + ' relationship names')
    }
  }
  console.log(game + ': ' + seen.size + ' canon names verified in the working manuscript and register')
}
