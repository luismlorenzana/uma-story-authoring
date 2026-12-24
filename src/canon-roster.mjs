import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gameRoot } from '../workspace.mjs'

const soulId = /^soul-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const worlds = Object.freeze(['farm', 'quest', 'cyberpunk'])
const html = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const unavailable = () => { throw new Error('Install the current canon roster from Uma Platform.') }

export async function readCanonRoster(world) {
  if (world !== undefined && !worlds.includes(world)) unavailable()
  const path = process.env.UMA_NEUTRAL_ROSTER ?? join(gameRoot('platform'), 'content/authoring/neutral-roster/v2.json')
  const value = JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
  return canonForBook(value, world)
}

export function canonForBook(value, world) {
  if (value?.schemaVersion !== 1 || value.rosterRevision < 2 || !Array.isArray(value.souls) ||
      !Array.isArray(value.placements) || !Array.isArray(value.relationships)) unavailable()
  const souls = value.souls.map(({ id, displayName, keywords }) => {
    if (!soulId.test(id) || typeof displayName !== 'string' || !Array.isArray(keywords) ||
        keywords.some(word => typeof word !== 'string')) unavailable()
    return { id, displayName, keywords }
  })
  const ids = new Set(souls.map(({ id }) => id))
  if (ids.size !== souls.length) unavailable()
  const placements = value.placements.map(({ soulId, group, tier, slot }) => {
    if (!ids.has(soulId) || !/^group-[1-5]$/.test(group) || ![1, 2, 3, 4].includes(tier) || !Number.isSafeInteger(slot) || slot < 1) unavailable()
    return { soulId, group, tier, slot }
  })
  const relationships = value.relationships.map(({ from, to }) => {
    if (!ids.has(from) || !ids.has(to)) unavailable()
    return { from, to }
  })
  const cast = value.gameCasts?.['uma-' + world]
  const parties = (world === undefined ? value.parties : cast)?.map(({ number, members, leader }) => {
    if (!Number.isSafeInteger(number) || !Array.isArray(members) || members.length !== 5 ||
        new Set(members).size !== 5 || members.some(id => !ids.has(id)) || (leader !== null && !members.includes(leader))) unavailable()
    return { number, members, leader }
  })
  if (!parties) unavailable()
  return { schemaVersion: 1, rosterRevision: value.rosterRevision, placementRevision: value.placementRevision,
    souls, placements, relationships, parties }
}

export function canonCharacters(roster) {
  const byId = new Map(roster.souls.map(soul => [soul.id, soul]))
  return [...roster.placements].sort((a, b) => a.group.localeCompare(b.group) || a.tier - b.tier || a.slot - b.slot)
    .map(({ soulId, group, tier, slot }) => {
      const { displayName: name, keywords } = byId.get(soulId)
      return { id: soulId, name, keywords, group, tier, slot }
    })
}

export function canonRosterPage(roster, world) {
  const byId = new Map(roster.souls.map(soul => [soul.id, soul]))
  const back = world ? ' · <a href="/' + world + '/">Return to ' + html(world) + ' book</a>' : ''
  const dossierLink = world === 'quest' ? ' · <a href="/quest/backstories">Backstories</a>' : ''
  const base = world ? '/' + world + '/canon-roster' : '/canon-roster'
  const groups = [...new Set(roster.placements.map(row => row.group))]
  const books = worlds.map(name => '<a href="/' + name + '/canon-roster">' + name[0].toUpperCase() + name.slice(1) + '</a>').join(' · ')
  const rows = (group, tier) => roster.placements.filter(row => row.group === group && row.tier === tier).map(row => {
    const soul = byId.get(row.soulId)
    return '<li id="' + soul.id + '"><strong>' + html(soul.displayName) + '</strong> · ' + soul.keywords.map(html).join(', ') +
      ' <code>' + soul.id + '</code>' + (world ? ' · <a href="http://127.0.0.1:14324/character-art/uma-' + world + '/' + group + '/' + soul.id + '">Art album</a>' : '') +
      (world === 'quest' ? ' · <a href="/quest/backstories#' + soul.id + '">Backstory</a>' :
        world ? ' · <a href="/' + world + '/story-notes?soul=' + soul.id + '">Story notes</a>' : '') + '</li>'
  }).join('')
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<title>Canon Roster · Story Sandbox</title><style>body{font:16px system-ui;max-width:68rem;margin:2rem auto;padding:0 1rem;line-height:1.55}code{font-size:.78rem;color:#4c5864}details{margin:1rem 0}summary{cursor:pointer}</style>' +
    '<main><nav><a href="/">Story Sandbox</a> · ' + books + back + dossierLink + '</nav><h1>' + (world ? html(world[0].toUpperCase() + world.slice(1)) + ' ' : '') +
    'Canon Roster</h1><p><a href="http://127.0.0.1:4327/roster.html">Canon names and adult ages</a></p><p>' + roster.souls.length + ' characters · ' + roster.parties.length + ' parties · <a href="' + base + '.json">Roster JSON</a></p>' +
    groups.map(group => '<details><summary>Group ' + group.slice(6) + '</summary>' + [1, 2, 3, 4].map(tier => '<h3>Tier ' + tier +
      '</h3><ol>' + rows(group, tier) + '</ol>').join('') + '</details>').join('') +
    '<h2 id="parties">Parties</h2><ol>' + roster.parties.map(({ number, members, leader }) => '<li value="' + number + '">' +
      members.map(id => '<a href="#' + id + '">' + html(byId.get(id).displayName) + '</a>' + (id === leader ? ' (leader)' : '')).join(', ') +
      '</li>').join('') + '</ol></main></html>'
}
