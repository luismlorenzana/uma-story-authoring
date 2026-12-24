import { canonCharacters } from '../../src/canon-roster.mjs'

export function campaignRoster(roster) {
  const characters = canonCharacters(roster)
  const byId = new Map(characters.map(character => [character.id, character]))
  return roster.parties.map(({ number, leader, members }) => ({
    number, leader, members: members.map(id => byId.get(id)),
  }))
}
