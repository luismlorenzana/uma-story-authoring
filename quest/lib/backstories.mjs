import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const sections = [
  ['village', 'Home'], ['want', 'What she wants'], ['arc', 'Arc'], ['gift', 'Gift'],
  ['voice', 'Voice'], ['echo', 'Echo'],
]
const escape = value => String(value).replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
))

export async function readBackstories(quest, roster) {
  const input = JSON.parse(await readFile(join(quest, 'canon', 'backstories.json'), 'utf8'))
  return resolveBackstories(input, roster)
}

export function resolveBackstories(input, roster) {
  const invalid = () => { throw new Error('Invalid Quest canon backstories.') }
  if (input?.kind !== 'quest-backstories' || input.schemaVersion !== 1 || !Number.isSafeInteger(input.rosterRevision) ||
      input.rosterRevision < 2 || input.rosterRevision > roster.rosterRevision || !Array.isArray(input.dossiers)) invalid()
  const people = new Map(roster.souls.map(soul => [soul.id, soul.displayName]))
  const parties = new Map(roster.parties.flatMap(party => party.members.map(id => [id, party.number])))
  const seen = new Set()
  const dossiers = input.dossiers.map(story => {
    const { soulId, title, relationship } = story
    const name = people.get(soulId)
    if (!name || seen.has(soulId) || typeof title !== 'string' || !title.trim() ||
        !['rivalry', 'secret', 'debt', 'wrong', 'love'].includes(relationship?.kind) ||
        !/^[a-z0-9]+(?:[.-][a-z0-9]+)+$/.test(relationship?.antagonistId ?? '') ||
        typeof relationship.antagonistName !== 'string' || !relationship.antagonistName.trim() ||
        typeof relationship.line !== 'string' || !relationship.line.trim()) invalid()
    seen.add(soulId)
    const render = value => value.replaceAll('{{heroine}}', () => name)
    return {
      soulId, name, title: render(title), party: parties.get(soulId) ?? null,
      sections: sections.flatMap(([key, label]) => {
        const text = story[key]
        return typeof text === 'string' && text.trim() ? [{ label, text: render(text) }] : []
      }),
      relationship: { kind: relationship.kind, antagonistId: relationship.antagonistId,
        antagonistName: relationship.antagonistName, line: render(relationship.line) },
    }
  })
  return { kind: input.kind, schemaVersion: input.schemaVersion, rosterRevision: roster.rosterRevision, dossiers }
}

export function backstoriesPage({ dossiers }) {
  const sorted = [...dossiers].sort((a, b) => (a.party ?? Infinity) - (b.party ?? Infinity) || a.name.localeCompare(b.name))
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<title>Quest Backstories</title><style>body{font:16px system-ui;max-width:62rem;margin:2rem auto;padding:0 1rem;line-height:1.55}summary{cursor:pointer;padding:.4rem 0}dt{font-weight:bold}dd{margin:0 0 .8rem}</style>' +
    '<main><nav><a href="/quest/">Quest Story Sandbox</a> · <a href="/quest/canon-roster">Canon roster</a></nav>' +
    '<h1>Quest Backstories</h1><p>' + sorted.length + ' authored dossiers · <a href="/quest/backstories.json">Backstory JSON</a></p>' +
    sorted.map(story => '<details id="' + escape(story.soulId) + '"><summary>' +
      (Number.isInteger(story.party) ? 'Party ' + story.party + ' · ' : '') + escape(story.name) + ' · ' +
      escape(story.title) + '</summary><dl>' + story.sections.map(({ label, text }) =>
      '<dt>' + escape(label) + '</dt><dd>' + escape(text) + '</dd>').join('') + '<dt>Relationship · ' +
      escape(story.relationship.kind) + ' · ' + escape(story.relationship.antagonistName) + '</dt><dd>' +
      escape(story.relationship.line) + '</dd></dl></details>').join('') + '</main></html>'
}
