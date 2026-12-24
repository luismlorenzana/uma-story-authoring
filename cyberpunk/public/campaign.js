import { D, h, reviewPanel } from './views.js'

const gallery = 'http://127.0.0.1:4323/gallery/cyberpunk'
const link = (href, text, className) => h('a', { href, text, class: className })
const heading = (title, text) => h('header', { class: 'campaign-heading' }, h('h1', { text: title }), text && h('p', { text }))
const section = (title, ...children) => h('section', { class: 'campaign-section' }, h('h2', { text: title }), children)
const message = (text) => h('p', { class: 'campaign-message', text })
const data = () => D.data.campaign ?? {}
const assignments = () => data().roster?.umas ?? []
const outline = () => data().outline
const art = () => data().art ?? {}
const legacyLink = () => link('#/story', 'Earlier story', 'campaign-link')
const outfitLook = { street: 'Street', pilot: 'Ship operating', quarters: 'Quarters', armor: 'Combat armor', 'armor-helmet': 'Helmeted armor' }
const enemyLook = { 'combat-station': 'Combat Station', 'space-body-armor': 'Space body armor', 'full-combat-armor': 'Full combat armor', 'helmeted-full-combat-armor': 'Helmeted full armor' }
const looks = (group, id) => art()[group]?.[id] ?? []
const preferred = (group, id, look) => looks(group, id).find((asset) => asset.look === look) ?? looks(group, id)[0]
const factionName = (id) => data().roster?.factions.find((faction) => faction.id === id)?.title ?? id ?? 'Unassigned'
const factionColor = (color) => /^#[a-f\d]{6}$/i.test(color) ? `--faction-color:${color}` : null
const galleryLink = (group, id) => `${gallery}/${group}/${encodeURIComponent(id)}`
const tierOne = () => outline()?.tierOne
const tierOneRows = () => assignments().filter((row) => row.tier === 'T1')

function homeOf(row) {
  const faction = outline()?.factions?.[row.faction]
  const home = faction?.homes?.[row.outfit]
  const destination = faction?.destinations?.find((entry) => entry.id === home?.destination)
  return destination ? { destination, goal: home.goal, system: faction.system, world: faction.homeworld } : null
}

function wardrobeLink(row) {
  const key = art().characterKeys?.[row.outfit]
  return key ? link(galleryLink('characters', key), 'Character gallery', 'campaign-link') : null
}

function photo(asset, label, mode = 'campaign-look') {
  if (!asset) return null
  return h('a', { class: mode, href: asset.url, 'aria-label': `Open ${label}` }, h('img', { src: asset.url, alt: label, loading: 'lazy', decoding: 'async' }))
}

function badge(text, href, className = '') {
  return href ? link(href, text, `campaign-action ${className}`) : h('span', { class: `campaign-action ${className}`, text })
}

function blocCard(faction) {
  const members = assignments().filter((row) => row.faction === faction.id)
  const cast = members.filter((row) => row.boss).length
  const plot = outline()?.factions?.[faction.id]
  return h('a', { href: `#/factions/${faction.id}`, class: 'bloc-card', style: factionColor(faction.color) },
    h('span', { class: 'bloc-name', text: faction.title }),
    h('strong', { text: plot?.system ?? 'System open' }),
    h('small', { text: [plot?.homeworld, plot?.landing].filter(Boolean).join(' · ') || 'Landing open' }),
    h('span', { class: 'bloc-count', text: `${cast} of ${members.length} boss slots filled` }))
}

export function campaignView(saveReview) {
  const draft = outline()
  const roster = data().roster
  const roadmap = D.data.bibles?.some((bible) => bible.name === 'campaign-roadmap')
  const crewPreview = tierOneRows().flatMap((row) => {
    const asset = looks('umas', row.outfit).find((look) => look.look === 'pilot')
    return asset ? [{ row, asset }] : []
  }).slice(0, 3)
  return h('div', { class: 'campaign' },
    h('section', { class: crewPreview.length ? 'campaign-hero' : 'campaign-hero text-only' },
      h('div', { class: 'hero-copy' },
        h('span', { class: 'campaign-kicker', text: 'Campaign skeleton · owner review' }),
        h('h1', { text: draft?.title ?? 'Cyberpunk campaign' }),
        h('p', { text: draft?.summary ?? 'Add a private campaign outline to begin review.' }),
        h('div', { class: 'campaign-actions' }, badge('Review the opening', '#/opening', 'primary'), badge('Browse the Ranker cast', '#/ranker'),
          roadmap ? badge('Authoring roadmap', '#/bibles/campaign-roadmap') : null)),
      crewPreview.length ? h('div', { class: 'hero-cast crew-preview' }, crewPreview.map(({ row, asset }) =>
        h('figure', {}, photo(asset, `${row.name} · ship operating`), h('figcaption', {}, link(`#/tier-one/${row.outfit}`, row.name))))) : null),
    data().warnings?.length ? h('aside', { class: 'banner' }, data().warnings.map((warning) => h('p', { text: warning }))) : null,
    section('Five faction campaigns', roster ? h('div', { class: 'bloc-grid' }, roster.factions.map(blocCard)) : message('Ranker assignments are unavailable.')),
    draft ? [section('Four pillars', h('div', { class: 'campaign-grid pillars' }, (draft.pillars ?? []).map(({ title, detail }) =>
      h('article', { class: 'campaign-panel' }, h('h3', { text: title }), h('p', { text: detail }))))),
    section('Campaign sequence', h('ol', { class: 'campaign-sequence' }, (draft.path ?? []).map(({ title, detail }) =>
      h('li', {}, h('div', {}, h('h3', { text: title }), h('p', { text: detail }))))),
      h('div', { class: 'campaign-actions' }, badge('Review the alien reveal', '#/reveal'), legacyLink())),
    section('Continuity decisions', h('div', { class: 'campaign-grid' }, (draft.continuity ?? []).map(({ title, detail }) =>
      h('article', { class: 'campaign-panel' }, h('h3', { text: title }), h('p', { text: detail })))), reviewPanel('campaign-outline.json', saveReview))] : legacyLink())
}

export function factionsView(id, saveReview) {
  const factions = data().roster?.factions ?? []
  if (!id) return h('div', { class: 'campaign' }, heading('Factions and systems', 'Each system has an early civilian landing, home destinations, and an occupied approach.'),
    factions.length ? h('div', { class: 'bloc-grid' }, factions.map(blocCard)) : message('Ranker assignments are unavailable.'))
  const faction = factions.find((entry) => entry.id === id)
  if (!faction) return message('Faction unavailable.')
  const plot = outline()?.factions?.[id]
  const lead = assignments().find((row) => row.outfit === plot?.campaignLead && row.faction === id && row.boss)
  return h('div', { class: 'campaign faction-page', style: factionColor(faction.color) }, link('#/factions', '‹ All factions', 'campaign-link'),
    heading(plot?.system ?? faction.title, plot ? [faction.title, plot.homeworld, `Civilian landing at ${plot.landing}`].filter(Boolean).join(' · ') : 'System and landing open for review.'),
    plot?.geography ? h('p', { class: 'campaign-intro', text: plot.geography }) : null,
    lead ? h('p', {}, 'Proposed case file journey · ', link(`#/ranker/${lead.outfit}`, `${lead.name} and ${lead.boss.name}`)) : null,
    tierOne()?.systems?.[id] ? badge('Review both Tier 1 journeys', `#/tier-one/${id}`) : null,
    plot ? h('div', { class: 'campaign-grid' },
      [['Occupation', plot.occupation], ['Evidence', plot.evidence], ['After liberation', plot.resolution]].map(([title, text]) =>
        h('article', { class: 'campaign-panel' }, h('h3', { text: title }), h('p', { text })))) : null,
    plot?.destinations?.length ? section('Destinations', h('div', { class: 'campaign-grid' }, plot.destinations.map((destination) =>
      h('article', { class: 'campaign-panel' }, h('span', { class: 'campaign-count', text: destination.kind }), h('h3', { text: destination.name }),
        h('p', { text: destination.detail }), h('p', { class: 'muted', text: destination.access }))))) : null,
    section('Ranker assignments and home goals', rosterTable(id)),
    section('Faction verdict', reviewPanel(`campaign/factions/${id}`, saveReview)))
}

function option(value, text) { return h('option', { value, text }) }

function rosterTable(fixedFaction = null) {
  const roster = data().roster
  if (!roster) return message('Ranker assignments are unavailable.')
  const search = h('input', { type: 'search', placeholder: 'Name or home destination', 'aria-label': 'Search the cast' })
  const tier = h('select', { 'aria-label': 'Filter by tier' }, option('', 'All tiers'), [...new Set(assignments().map((row) => row.tier))].map((tier) => option(tier, tier)))
  const faction = h('select', { 'aria-label': 'Filter by faction' }, option('', 'All factions'), roster.factions.map(({ id, title }) => option(id, title)))
  tier.value = fixedFaction ? '' : 'T1'
  const count = h('p', { role: 'status', class: 'campaign-count' })
  const list = h('div', { class: 'roster-list' })
  function render() {
    const query = search.value.trim().toLowerCase()
    const factionId = fixedFaction || faction.value
    const rows = assignments().filter((row) => (!query || [row.name, row.boss?.name, ...row.lieutenants.map((slot) => slot?.name), homeOf(row)?.destination.name].some((name) => name?.toLowerCase().includes(query))) &&
      (!tier.value || row.tier === tier.value) && (!factionId || row.faction === factionId))
    count.textContent = `${rows.length} of ${assignments().filter((row) => !fixedFaction || row.faction === fixedFaction).length} Umas`
    list.replaceChildren(...(rows.length ? rows.map(rosterRow) : [message('No matches for these filters.')]))
  }
  search.addEventListener('input', render)
  tier.addEventListener('change', render)
  faction.addEventListener('change', render)
  render()
  return h('div', {}, h('div', { class: 'roster-filters' }, search, tier, !fixedFaction && faction), count, list)
}

function rosterRow(row) {
  const href = `#/ranker/${row.outfit}`
  const home = homeOf(row)
  const portrait = preferred('umas', row.outfit, 'pilot')?.url ?? D.cast.who(row.outfit).face
  const bossArt = row.boss && preferred('bosses', row.boss.id, 'combat-station')
  const bossPortrait = bossArt?.url ?? (row.boss && D.cast.who(row.boss.id).face)
  const portraitNode = (src, approved) => src ? h('img', { class: `roster-portrait${approved ? ' approved' : ''}`, src, alt: '', loading: 'lazy' }) : null
  return h('article', { class: 'roster-row' },
    h('div', { class: 'roster-uma' }, portraitNode(portrait, looks('umas', row.outfit).length), h('div', {},
      h('span', { class: 'campaign-count', text: `${row.tier} · #${row.order} · ${factionName(row.faction)}` }),
      link(href, row.name, 'roster-name'), home ? h('small', { text: home.destination.name }) : null)),
    h('div', { class: 'roster-boss' }, portraitNode(bossPortrait, bossArt), h('div', {},
      h('span', { class: 'campaign-count', text: 'Boss' }), row.boss ? link(href, row.boss.name, 'roster-name') : h('p', { class: 'open-slot', text: 'Open' }),
      row.boss && (bossArt ? h('small', { class: 'approved-note', text: 'Approved look' }) : h('small', { text: 'Source reference' })))),
    h('div', { class: 'roster-lieutenants' }, h('span', { class: 'campaign-count', text: 'Lieutenants' }),
      row.lieutenants.some(Boolean) ? h('ul', {}, row.lieutenants.map((slot) => h('li', { text: slot?.name ?? 'Open' }))) : h('p', { class: 'open-slot', text: '3 open slots' })))
}

function artGrid(group, id, name, fallback) {
  const approved = looks(group, id)
  return approved.length ? h('div', { class: 'look-grid' }, approved.map((asset) => {
    const label = outfitLook[asset.look] ?? enemyLook[asset.look] ?? asset.title ?? asset.look
    return h('figure', {}, photo(asset, `${name} · ${label}`), h('figcaption', { text: label }))
  })) : fallback ? h('figure', { class: 'reference-image' }, h('img', { src: fallback, alt: `${name} source reference`, loading: 'lazy' }), h('figcaption', { text: 'Source reference' })) : message('See the local gallery for source references.')
}

function enemyCard(group, slot, role) {
  if (!slot) return h('article', { class: 'campaign-panel' }, h('h3', { text: role }), message('Open slot'))
  const who = D.cast.who(slot.id)
  const enemyUrls = new Set(looks(group, slot.id).map((look) => look.url))
  const distinctAllyArt = group === 'bosses' && looks('allies', slot.id).some((look) => !enemyUrls.has(look.url))
  return h('article', { class: 'campaign-panel' }, h('h3', { text: `${role} · ${slot.name}` }),
    slot.fits === false ? message('Ranker flags this slot for review.') : null,
    artGrid(group, slot.id, slot.name, who.art ?? who.face),
    distinctAllyArt ? h('details', {}, h('summary', { text: 'Approved Boss Ally looks' }), artGrid('allies', slot.id, slot.name)) : null,
    h('div', { class: 'campaign-actions' }, link(galleryLink(group, slot.id), 'Gallery and source art', 'campaign-link'),
      group === 'bosses' ? link(galleryLink('boss-allies', slot.id), 'Boss Ally gallery', 'campaign-link') : null))
}

export function rankerView(outfit, saveReview) {
  const roster = data().roster
  if (!outfit) return h('div', { class: 'campaign' }, heading('Ranker cast', roster ? `Uma board revision ${roster.boardRevision} · Cyberpunk cast revision ${roster.castRevision}` : 'The local Ranker plan is unavailable.'), rosterTable())
  const row = assignments().find((row) => String(row.outfit) === outfit)
  if (!row) return message('This Uma is absent from the Ranker plan.')
  const old = row.legacy
  const who = D.cast.who(row.outfit)
  const home = homeOf(row)
  return h('div', { class: 'campaign' }, link('#/ranker', '‹ Ranker cast', 'campaign-link'), heading(row.name, `${row.tier} · Rank ${row.order} · ${factionName(row.faction)}`),
    tierOne()?.journeys?.[outfit] ? badge('Review character journey', `#/tier-one/${outfit}`) : null,
    section('Home and liberation goal', home ? h('article', { class: 'campaign-panel' }, h('h3', { text: home.destination.name }),
      h('p', { class: 'muted', text: `${home.world} · ${home.system}` }), h('p', { text: home.goal }), link(`#/factions/${row.faction}`, 'See all system destinations', 'campaign-link')) : message('Home destination open for review.')),
    section('Uma wardrobe', artGrid('umas', row.outfit, row.name, who.art ?? who.face), wardrobeLink(row)),
    section('Boss and lieutenants', enemyCard('bosses', row.boss, 'Boss'), h('div', { class: 'campaign-grid' }, row.lieutenants.map((slot, index) => enemyCard('lieutenants', slot, `Lieutenant ${index + 1}`)))),
    old ? section('Earlier story tie', h('article', { class: 'campaign-panel' }, h('h3', { text: D.cast.name(old.foe) }),
      h('p', { text: old.title }), h('p', { text: old.why }), h('p', { text: old.turn }), link('#/ties', 'Earlier ties', 'campaign-link'))) : null,
    reviewPanel(`campaign/cast/${row.outfit}`, saveReview))
}

function journeyMember(id) {
  for (const row of tierOneRows()) {
    if (String(row.outfit) === id) return { name: row.name, outfit: row.outfit }
    const slot = [row.boss, ...row.lieutenants].find((candidate) => candidate?.id === id)
    if (slot) return { name: slot.name, outfit: row.outfit }
  }
  return { name: D.cast.name(id), outfit: null }
}

function memberLink(id) {
  const member = journeyMember(id)
  return member.outfit ? link(`#/tier-one/${member.outfit}`, member.name) : member.name
}

function edgeCard({ from, to, kind, detail }) {
  return h('article', { class: 'campaign-panel' }, h('div', { class: 'campaign-count', text: kind }),
    h('h3', {}, memberLink(from), ' ↔ ', memberLink(to)), h('p', { text: detail }))
}

function journeyCard(row) {
  const journey = tierOne()?.journeys?.[row.outfit]
  const title = journey?.title ?? 'Journey to outline'
  return h('article', { class: 'campaign-panel' },
    h('div', { class: 'campaign-count', text: `Rank ${row.order} · ${homeOf(row)?.destination.name ?? 'Home open'}` }),
    h('h3', {}, link(`#/tier-one/${row.outfit}`, title)), h('p', { text: `${row.name} and ${row.boss?.name ?? 'open boss slot'}` }),
    h('p', { class: 'muted', text: row.lieutenants.map((slot) => slot?.name ?? 'Open').join(' · ') }))
}

function journeySection(row, journey, saveReview) {
  const home = homeOf(row)
  const mismatch = journey.faction !== row.faction || journey.boss !== row.boss?.id || journey.lieutenants.some((lieutenant, i) => lieutenant.id !== row.lieutenants[i]?.id)
  const bossName = journeyMember(journey.boss).name
  const umaName = row.name
  const related = [...(tierOne().systems?.[journey.faction]?.edges ?? []), ...(tierOne().crewEdges ?? [])]
    .filter(({ from, to }) => [String(row.outfit), journey.boss].some((id) => from === id || to === id))
  const narrative = [
    ['Sign-on', journey.signOn], ['Before the occupation', journey.relationship], ['The boss’s choice and the override', journey.occupation],
    ['Liberation operation', journey.operation], ['Release and the pair’s decision', journey.recovery],
    ['The Captain’s bond', journey.captain], ['Home and ship aftermath', journey.aftermath],
  ]
  return h('div', { class: 'campaign' }, link(`#/tier-one/${journey.faction}`, '‹ System journeys', 'campaign-link'),
    heading(journey.title, `${umaName} and ${bossName} · ${home?.system ?? factionName(journey.faction)}`),
    mismatch ? h('p', { class: 'banner', text: 'The current Ranker slots differ from this skeleton. Review the cast before using these assignments.' }) : null,
    home ? h('p', { class: 'campaign-intro', text: `${home.destination.name} · ${home.goal}` }) : null,
    badge('Ranker slots and approved art', `#/ranker/${row.outfit}`),
    section('Journey', h('div', { class: 'campaign-grid' }, narrative.map(([title, text]) =>
      h('article', { class: 'campaign-panel' }, h('h3', { text: title }), h('p', { text }))))),
    section('Relationship map', h('div', { class: 'journey-pair' }, h('strong', { text: umaName }), h('span', { 'aria-hidden': 'true', text: '↔' }), h('strong', { text: bossName })),
      h('p', { class: 'muted', text: 'Each lieutenant answers to the boss and makes a choice that changes the Uma’s operation or its aftermath.' }),
      h('div', { class: 'campaign-grid' }, journey.lieutenants.map((officer) => {
        const name = journeyMember(officer.id).name
        return h('article', { class: 'campaign-panel' }, h('div', { class: 'campaign-count', text: officer.post }), h('h3', { text: name }),
          h('dl', { class: 'journey-ties' }, h('dt', { text: `With ${bossName}` }), h('dd', { text: officer.bossTie }),
            h('dt', { text: `With ${umaName}` }), h('dd', { text: officer.umaTie }), h('dt', { text: 'Her decision' }), h('dd', { text: officer.turn })))
      }))),
    section('Across the cast', h('div', { class: 'campaign-grid' }, [journey.officerEdge, ...related].filter(Boolean).map(edgeCard))),
    reviewPanel(`campaign/tier-one/${row.outfit}`, saveReview))
}

export function tierOneView(key, saveReview) {
  const draft = tierOne()
  if (!draft) return h('div', { class: 'campaign' }, heading('Tier 1 journeys'), message('Tier 1 outlines are open.'))
  const rows = tierOneRows()
  if (!rows.length) return h('div', { class: 'campaign' }, heading('Tier 1 journeys'), message('Load the local Ranker plan to review the journeys.'))
  if (key && draft.journeys[key]) {
    const row = rows.find((row) => String(row.outfit) === key)
    return row ? journeySection(row, draft.journeys[key], saveReview) : message('This journey’s Uma moved outside Tier 1. Review the Ranker for her current placement.')
  }
  if (key && !draft.systems[key]) return message('Tier 1 system unavailable.')
  const systems = Object.entries(draft.systems).filter(([id]) => !key || id === key)
  return h('div', { class: 'campaign' }, key ? link('#/tier-one', '‹ All Tier 1 journeys', 'campaign-link') : null,
    heading(key ? outline()?.factions[key]?.system ?? factionName(key) : 'Tier 1 journeys', key ? 'Both journeys in this faction' : 'Skeleton for review · 10 Umas, 10 bosses, 30 lieutenants'),
    key ? null : h('p', { class: 'campaign-intro', text: 'All ten journeys cover recruitment, liberation, recovery and release, relationship choices, and what happens at home and aboard. Each system also files one required case for the campaign investigation.' }),
    key ? null : h('div', { class: 'campaign-actions' }, systems.map(([id]) => badge(outline()?.factions[id]?.system ?? factionName(id), `#/tier-one/${id}`))),
    systems.map(([id, draftSystem]) => {
      const plot = outline()?.factions?.[id]
      return section(key ? draftSystem.authority : plot?.system ?? factionName(id),
        h('p', { text: draftSystem.rule }),
        h('div', { class: 'campaign-grid' }, rows.filter((row) => draft.journeys[row.outfit]?.faction === id).map(journeyCard)),
        key ? [section('Connections across both journeys', h('div', { class: 'campaign-grid' }, draftSystem.edges.map(edgeCard))),
          link(`#/factions/${id}`, 'Homeworld and destinations', 'campaign-link'), reviewPanel(`campaign/tier-one/${id}`, saveReview)] : link(`#/tier-one/${id}`, 'See the two commands and their connections', 'campaign-link'))
    }),
    key ? null : [section('Connections across systems', h('div', { class: 'campaign-grid' }, draft.crewEdges.map(edgeCard))),
      reviewPanel('campaign/tier-one', saveReview)])
}

export function openingView(saveReview) {
  const draft = outline()?.opening
  if (!draft) return message('Opening outline unavailable.')
  const checkpoint = draft.checkpoint
  const signOns = tierOneRows().flatMap((row) => {
    const journey = tierOne()?.journeys?.[row.outfit]
    return journey?.signOn ? [{ row, text: journey.signOn }] : []
  })
  return h('div', { class: 'campaign' }, heading('Opening and sign-ons', draft.provisional ? 'Skeleton for review' : null),
    h('p', { class: 'campaign-intro', text: draft.premise }),
    checkpoint ? section('First playable checkpoint', h('p', { class: 'campaign-intro', text: checkpoint.firstWatch }),
      h('div', { class: 'campaign-grid' }, checkpoint.recruits.map(({ outfit, landing, request, objective, storyStart }) =>
        h('article', { class: 'campaign-panel' }, h('p', { class: 'campaign-count', text: landing }),
          h('h3', {}, link(`#/tier-one/${outfit}`, journeyMember(String(outfit)).name)), h('p', { text: request }),
          h('strong', { text: objective }), h('p', { text: storyStart })))),
      h('p', { class: 'campaign-intro', text: checkpoint.playthrough }),
      h('p', { class: 'muted', text: checkpoint.art })) : null,
    section('From first watch to the roster', h('div', { class: 'campaign-grid' }, (draft.beats ?? []).map(({ title, detail }) =>
      h('article', { class: 'campaign-panel' }, h('h3', { text: title }), h('p', { text: detail }))))),
    signOns.length ? section('Tier 1 sign-on scenes', h('div', { class: 'campaign-grid' }, signOns.map(({ row, text }) =>
      h('article', { class: 'campaign-panel' }, h('h3', {}, link(`#/tier-one/${row.outfit}`, row.name)), h('p', { text }))))) : null,
    reviewPanel('campaign/opening', saveReview))
}

export function revealView(saveReview) {
  const reveal = outline()?.reveal
  if (!reveal) return message('Alien reveal outline unavailable.')
  return h('div', { class: 'campaign' }, heading(reveal.title, 'Campaign spoilers · skeleton for review'),
    section('Motive', h('p', { class: 'campaign-intro', text: reveal.detail })),
    section('What the clues establish', h('p', { class: 'campaign-intro', text: reveal.method }), h('div', { class: 'campaign-grid' },
      Object.entries(outline().factions ?? {}).map(([id, entry]) => h('article', { class: 'campaign-panel' },
        h('h3', {}, link(`#/factions/${id}`, entry.system)), h('p', { text: entry.evidence }))))),
    section('Final operation', h('p', { class: 'campaign-intro', text: reveal.finale })), reviewPanel('campaign/reveal', saveReview))
}
