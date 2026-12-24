import { readFile } from 'node:fs/promises'
import { authoringContent } from '../workspace.mjs'
import { readCanonRoster } from './canon-roster.mjs'

const escape = value => String(value).replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
))
const nonempty = value => typeof value === 'string' && value.trim().length > 0
const chapters = /^[a-z0-9][a-z0-9-]{0,110}$/
const soulToken = /\{\{(soul-[a-z0-9-]+)\}\}/g

export async function readStoryNotes(world) {
  const [raw, roster] = await Promise.all([
    readFile(authoringContent(world, 'canon', 'story-notes.json'), 'utf8'),
    readCanonRoster(world),
  ])
  return resolveStoryNotes(JSON.parse(raw), roster, world)
}

export function resolveStoryNotes(input, roster, world) {
  const invalid = () => { throw new Error('Invalid canon story notes.') }
  if (input?.kind !== 'canon-story-notes' || input.game !== world || input.schemaVersion !== 1 ||
      !Number.isSafeInteger(input.rosterRevision) || input.rosterRevision < 2 ||
      input.rosterRevision > roster.rosterRevision || !Array.isArray(input.profiles) || !Array.isArray(input.relationships)) invalid()
  const byId = new Map(roster.souls.map(soul => [soul.id, soul.displayName]))
  const parties = new Map(roster.parties.flatMap(party => party.members.map(id => [id, party.number])))
  const render = text => text.replace(soulToken, (_match, id) => byId.get(id) ?? invalid())
  const profileIds = new Set(), pairIds = new Set()
  const profiles = input.profiles.map(({ soulId, sections }) => {
    if (!byId.has(soulId) || profileIds.has(soulId) || !Array.isArray(sections)) invalid()
    profileIds.add(soulId)
    return { soulId, name: byId.get(soulId), party: parties.get(soulId) ?? null,
      sections: sections.map(({ label, text }) => {
        if (!nonempty(label) || !nonempty(text)) invalid()
        return { label, text: render(text) }
      }) }
  })
  const relationships = input.relationships.map(({ id, members, kind, line, chapter, picks }) => {
    if (!nonempty(id) || pairIds.has(id) || !Array.isArray(members) || members.length !== 2 || members[0] === members[1] ||
        members.some(soulId => !profileIds.has(soulId)) || !nonempty(kind) ||
        (chapter !== undefined && (typeof chapter !== 'string' || !chapters.test(chapter))) ||
        (line !== undefined && !nonempty(line)) ||
        (picks !== undefined && (!Array.isArray(picks) || new Set(picks).size !== picks.length || picks.some(soulId => !members.includes(soulId))))) invalid()
    pairIds.add(id)
    return { id, members, names: members.map(soulId => byId.get(soulId)), kind,
      ...(line === undefined ? {} : { line: render(line) }), ...(chapter === undefined ? {} : { chapter }),
      ...(picks === undefined ? {} : { picks }) }
  })
  return { kind: input.kind, game: world, schemaVersion: input.schemaVersion, rosterRevision: roster.rosterRevision,
    profiles, relationships, canonPicks: roster.relationships ?? [] }
}

export function storyNotesPage(notes, soulId) {
  const world = notes.game
  const name = world === 'farm' ? 'Farm' : 'Cyberpunk'
  const path = '/' + world + '/story-notes'
  const sort = [...notes.profiles].sort((a, b) => (a.party ?? Infinity) - (b.party ?? Infinity) || a.name.localeCompare(b.name))
  const anchor = id => path + '?soul=' + encodeURIComponent(id)
  const profile = sort.find(row => row.soulId === soulId)
  const links = profile ? notes.relationships.filter(pair => pair.members.includes(profile.soulId)) : []
  const picks = profile ? notes.canonPicks.filter(edge => edge.from === profile.soulId).map(edge =>
    '<li><a href="' + anchor(edge.to) + '">' + escape(sort.find(row => row.soulId === edge.to)?.name ?? edge.to) + '</a></li>') : []
  const body = profile ? '<p><a href="' + path + '">All characters</a></p><h2>' + escape(profile.name) + '</h2><dl>' +
    profile.sections.map(({ label, text }) => '<dt>' + escape(label) + '</dt><dd>' + escape(text) + '</dd>').join('') +
    '</dl><h2>Relationships</h2><ul>' + links.map(pair => {
      const other = pair.members.findIndex(id => id !== profile.soulId)
      return '<li><a href="' + anchor(pair.members[other]) + '">' + escape(pair.names[other]) + '</a> · ' + escape(pair.kind) +
        (pair.line ? '<p>' + escape(pair.line) + '</p>' : '') +
        (pair.chapter ? ' · <a href="/cyberpunk/story-notes/duets/' + encodeURIComponent(pair.chapter) + '">Read chapter</a>' : '') + '</li>'
    }).join('') + '</ul>' + (picks.length ? '<h2>Ranker picks</h2><ul>' + picks.join('') + '</ul>' : '') :
    '<p>' + sort.length + ' characters · ' + notes.relationships.length + ' connections</p><ol class="cast">' +
    sort.map(row => '<li><a href="' + anchor(row.soulId) + '">' + escape(row.name) + '</a>' +
      (row.party ? ' · Party ' + row.party : '') + '</li>').join('') + '</ol>'
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<title>' + name + ' Story Notes</title><style>body{font:16px system-ui;max-width:68rem;margin:2rem auto;padding:0 1rem;line-height:1.55}.cast{columns:3 14rem}dt{font-weight:bold}dd{margin:0 0 .8rem}li p{margin:.25rem 0 .8rem}</style>' +
    '<main><nav><a href="/' + world + '/">' + name + ' Story Sandbox</a> · <a href="/' + world + '/canon-roster">Canon roster</a> · ' +
    '<a href="' + path + '.json">Story notes JSON</a></nav><h1>' + name + ' Story Notes</h1>' + body + '</main></html>'
}

export async function cyberpunkDuetPage(chapter) {
  const notes = await readStoryNotes('cyberpunk')
  const pair = notes.relationships.find(row => row.chapter === chapter)
  if (!pair) return null
  const data = JSON.parse(await readFile(authoringContent('cyberpunk', 'canon', 'duets.json'), 'utf8'))
  const scenes = data.schemaVersion === 1 ? data.chapters[chapter] : null
  if (!Array.isArray(scenes)) return null
  const names = new Map(notes.profiles.map(row => [row.soulId, row.name]))
  const speech = ({ speaker, voice, text }) => '<p>' +
    (speaker || voice ? '<strong>' + escape(names.get(speaker) ?? voice ?? 'Supporting voice') + '</strong> · ' : '') +
    escape(text.replace(soulToken, (_, id) => names.get(id) ?? 'her companion')) + '</p>'
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<title>Cyberpunk Duet</title><style>body{font:16px system-ui;max-width:58rem;margin:2rem auto;padding:0 1rem;line-height:1.55}</style>' +
    '<main><nav><a href="/cyberpunk/story-notes">Cyberpunk story notes</a></nav><h1>' +
    pair.names.map(escape).join(' and ') + '</h1>' + scenes.map((steps, i) =>
      '<section><h2>Scene ' + (i + 1) + '</h2>' + steps.map(speech).join('') + '</section>').join('') + '</main></html>'
}
