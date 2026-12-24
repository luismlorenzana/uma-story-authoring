import { createServer } from 'node:http'
import { canonRosterPage, readCanonRoster } from './src/canon-roster.mjs'
import { cyberpunkDuetPage, readStoryNotes, storyNotesPage } from './src/story-notes.mjs'

const port = Number(process.env.UMA_STORY_PORT ?? 4322)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid Story Sandbox port')

const books = new Map([
  ['cyberpunk', { name: 'Cyberpunk', load: () => import('./cyberpunk/server.ts') }],
  ['quest', { name: 'Quest', load: () => import('./quest/server.mjs') }],
])
const home = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Uma Story Sandbox</title><main><h1>Uma Story Sandbox</h1><ul>' +
  Array.from(books, ([key, { name }]) => `<li><a href="/${key}/">${name}</a></li>`).join('') + '<li><a href="/farm/story-notes">Farm canon story notes</a></li><li><a href="/canon-roster">Canon Roster</a></li></ul></main></html>'
const send = (res, code, type, text) => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
  res.end(text)
}

createServer(async (req, res) => {
  const host = req.headers.host
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) {
    return send(res, 403, 'text/plain; charset=utf-8', 'Use the loopback URL')
  }
  const { pathname, searchParams } = new URL(req.url ?? '/', `http://${host}`)
  if (pathname === '/' && req.method === 'GET') return send(res, 200, 'text/html; charset=utf-8', home)
  const rosterRoute = /^\/(?:(farm|quest|cyberpunk)\/)?canon-roster(\.json)?\/?$/.exec(pathname)
  if (rosterRoute && req.method === 'GET') {
    try {
      const roster = await readCanonRoster(rosterRoute[1])
      return rosterRoute[2] ? send(res, 200, 'application/json; charset=utf-8', JSON.stringify(roster))
        : send(res, 200, 'text/html; charset=utf-8', canonRosterPage(roster, rosterRoute[1]))
    } catch {
      return send(res, 503, 'text/plain; charset=utf-8', 'Install the current canon roster from Uma Platform.')
    }
  }
  const notesRoute = /^\/(farm|cyberpunk)\/story-notes(\.json)?\/?$/.exec(pathname)
  if (notesRoute && req.method === 'GET') {
    try {
      const notes = await readStoryNotes(notesRoute[1])
      if (notesRoute[2]) return send(res, 200, 'application/json; charset=utf-8', JSON.stringify(notes))
      const soulId = searchParams.get('soul')
      if (soulId && !notes.profiles.some(profile => profile.soulId === soulId)) {
        return send(res, 404, 'text/plain; charset=utf-8', 'This character has no canon story notes.')
      }
      res.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
      return send(res, 200, 'text/html; charset=utf-8', storyNotesPage(notes, soulId))
    } catch {
      return send(res, 503, 'text/plain; charset=utf-8', 'Install the current canon story notes for this book.')
    }
  }
  const duet = /^\/cyberpunk\/story-notes\/duets\/(ne-duet-d\d{3})$/.exec(pathname)
  if (duet && req.method === 'GET') {
    try {
      const page = await cyberpunkDuetPage(duet[1])
      if (!page) return send(res, 404, 'text/plain; charset=utf-8', 'This duet was not found.')
      res.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
      return send(res, 200, 'text/html; charset=utf-8', page)
    } catch {
      return send(res, 503, 'text/plain; charset=utf-8', 'Install the current canon story notes for this book.')
    }
  }
  const [, name, ...parts] = pathname.split('/')
  if (name === 'farm') {
    if (req.method === 'GET' && (pathname === '/farm' || pathname === '/farm/')) {
      res.writeHead(308, { location: '/farm/story-notes' })
      return res.end()
    }
    return send(res, 410, 'text/plain; charset=utf-8', 'The legacy Farm Story Sandbox is retired.')
  }
  const book = books.get(name)
  if (!book) return send(res, 404, 'text/plain; charset=utf-8', 'Choose a game from the Story Sandbox home')
  if (parts.length === 0 && req.method === 'GET') {
    res.writeHead(308, { location: `/${name}/` })
    return res.end()
  }
  try {
    const { handle } = await book.load()
    handle(req, res, '/' + parts.join('/'))
  } catch (error) {
    console.error(error.message)
    return send(res, 503, 'text/plain; charset=utf-8', 'Could not start this book. Check its local game checkout.')
  }
}).listen(port, '127.0.0.1', () => console.log(`Uma Story Sandbox: http://127.0.0.1:${port}`))
