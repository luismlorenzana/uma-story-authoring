// The reader's content index. Derive every name, story and assignment from private
// source data; this module also works with synthetic fixtures in the tests.
export const array = value => Array.isArray(value) ? value : []
export function* storySteps(steps) {
 for (const step of array(steps)) {
  yield step
  if (step.kind === 'choice' || step.kind === 'captain') for (const option of array(step.options)) yield* storySteps(option.then)
  if (step.kind === 'path') { yield* storySteps(step.trust); yield* storySteps(step.heart) }
 }
}
export const titleOf = id => String(id ?? '').replace(/^cy\d+-\d+-/, '').replace(/^cy\d+-/, '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
export const scriptText = steps => [...storySteps(steps)].flatMap(s => [s.text, s.fallback, ...Object.values(s.lines ?? {}), ...array(s.options).map(o => o.text)]).filter(Boolean).join(' ')
export function chapterSection(chapter) {
 if (/^cy50-/.test(chapter.id)) return 'relationships'
 if (/^cy53-/.test(chapter.id)) return 'ship'
 if (/^cy56-/.test(chapter.id)) return 'ship-combat'
 if (/^cy63-/.test(chapter.id)) return 'tactics'
 return 'campaign'
}
export function tierOf(chapter, profiles = []) {
 const number = chapter.number
 if (number < 7) return 'T1'
 if (number < 9) return 'T2'
 if (number < 11) return 'T3'
 if (number < 13) return 'T4'
 if (number < 20) return 'T5'
 return profiles.find(p => p.outfit === chapter.leads?.[0])?.tier ?? null
}
export function documentSection(id) {
 if (/release-review$|coverage$/.test(id)) return 'history'
 if (id === 'editorial-review' || /roadmap|four-pillar|continuity-review/.test(id)) return 'review'
 if (/^tier-/.test(id) || ['paired-systems','civilian-routes'].includes(id)) return 'campaign'
 if (['homestretch','after-the-accord'].includes(id)) return 'ship'
 return 'world'
}
export function localStoryLink(raw) {
 if (typeof raw !== 'string') return null
 if (raw.startsWith('#/')) return raw
 const match = /^http:\/\/(?:127\.0\.0\.1|localhost):4322\/cyberpunk\/(#\/[^\s]*)$/.exec(raw)
 return match?.[1] ?? null
}
export function buildLibrary(data) {
 const pack = data.pack ?? {}, guide = data.library ?? {}, roster = array(data.campaign?.roster?.umas)
 const profiles = array(guide.characters).length ? guide.characters : roster.filter(r => array(pack.casting?.leads).some(l => l.outfit === r.outfit))
 const meta = new Map(array(guide.scenes).map(s => [s.id,s]))
 const chapters = Object.values(pack.chapters ?? {}).map(c => ({...c, section:chapterSection(c), tier:tierOf(c,profiles), title:titleOf(c.id), text:array(c.scenes).map(s => scriptText(s.steps)).join(' ')})).sort((a,b) => a.number-b.number || a.id.localeCompare(b.id))
 const chapterMap = new Map(chapters.map(c => [c.id,c]))
 const scenes = chapters.flatMap(c => array(c.scenes).map((s,i) => ({...s, chapter:c.id, section:c.section, tier:c.tier, index:i, title:titleOf(s.id), meta:meta.get(s.id) ?? {}, text:scriptText(s.steps)})))
 const sceneMap = new Map(scenes.map(s => [s.id,s]))
 const appearances = new Map()
 for (const s of scenes) for (const who of new Set([...storySteps(s.steps)].flatMap(step => step.speaker != null ? [String(step.speaker)] : step.actor != null ? [String(step.actor)] : []))) {
  if (!appearances.has(who)) appearances.set(who,[])
  appearances.get(who).push(s.id)
 }
 const people = new Map()
 for (const p of profiles) {
  const row = roster.find(r => r.outfit === p.outfit)
  people.set(String(p.outfit),{...p,id:String(p.outfit),role:'officer',owner:p.outfit,sceneIds:appearances.get(String(p.outfit)) ?? []})
  if (p.boss ?? row?.boss?.id) {const boss = typeof p.boss === 'string' ? p.boss : p.boss?.id ?? row.boss.id; people.set(boss,{id:boss,name:p.bossName ?? p.boss?.name ?? row?.boss?.name ?? pack.casting?.labels?.[boss] ?? boss,role:'boss',owner:p.outfit,tier:p.tier,world:p.world,opposition:p.opposition,sceneIds:appearances.get(boss) ?? []})}
  for (const lt of array(p.lieutenants ?? row?.lieutenants).filter(Boolean)) people.set(lt.id,{...lt,id:lt.id,role:'lieutenant',owner:p.outfit,tier:p.tier,world:p.world,sceneIds:appearances.get(lt.id) ?? []})
 }
 for (const id of array(pack.casting?.minor)) if (!people.has(id)) people.set(id,{id,name:pack.casting?.labels?.[id] ?? titleOf(id),role:'support',sceneIds:appearances.get(id) ?? []})
 const documents = array(data.bibles).map(b => ({...b,id:b.name,title:b.text.split('\n')[0].replace(/^#+\s*/,''),section:documentSection(b.name)}))
 const topics = Object.values(pack.bonds ?? {}).flatMap(b => Object.entries(b.talk ?? {}).map(([topic,lines]) => ({id:`${b.outfit}-${topic}`,outfit:b.outfit,topic,lines,text:array(lines).join(' ')})))
 const search = [
  ...[...people.values()].map(p => ({kind:'character',id:p.id,title:p.name,detail:[p.tier,p.role].filter(Boolean).join(' · '),text:[p.name,p.background,p.opposition,p.personal?.home].filter(Boolean).join(' '),href:`#/characters/${encodeURIComponent(p.id)}`})),
  ...documents.map(d => ({kind:'bible',id:d.id,title:d.title,detail:'World-building and authoring',text:d.text,href:`#/bibles/${d.id}`})),
  ...chapters.map(c => ({kind:'chapter',id:c.id,title:c.title,detail:[c.tier,c.section,'Complete chapter'].join(' · '),text:c.id,href:`#/read/${c.id}`})),
  ...scenes.map(s => ({kind:'scene',id:s.id,title:s.title,detail:[s.tier,s.section,chapterMap.get(s.chapter)?.title].join(' · '),text:s.text,href:`#/read/${s.chapter}/${s.id}`})),
  ...topics.map(t => ({kind:'topic',id:t.id,title:`${people.get(String(t.outfit))?.name ?? t.outfit} · ${titleOf(t.topic)}`,detail:'Daily conversation',text:t.text,href:`#/life/${t.outfit}/topics`})),
  ...['files','calls','events'].flatMap(group => Object.values(pack[group] ?? {}).map(d => ({kind:group,id:d.id,title:d.title ?? d.question ?? titleOf(d.id),detail:'Evidence, calls and events',text:JSON.stringify(d),href:`#/lore/${group}/${d.id}`}))),
 ]
 return {profiles,people,chapters,chapterMap,scenes,sceneMap,documents,topics,search,meta,tiers:array(guide.tiers),revision:guide.revision,report:guide.report}
}
export function findContent(library,query,kind='all') {
 const terms=String(query).toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
 if(!terms.length)return []
 return library.search.filter(r => (kind==='all'||r.kind===kind)&&terms.every(t => `${r.title} ${r.id} ${r.text}`.toLocaleLowerCase().includes(t))).map(r => ({...r,score:terms.reduce((n,t)=>n+(r.title.toLocaleLowerCase().includes(t)?10:0)+(r.id.includes(t)?3:0),0)})).sort((a,b)=>b.score-a.score)
}
