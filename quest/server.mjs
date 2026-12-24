import { resolve } from 'node:path'
import { backstoriesPage, readBackstories } from './lib/backstories.mjs'
import { readCanonRoster } from '../src/canon-roster.mjs'
import { authoringContent } from '../workspace.mjs'

const content = resolve(process.env.UMA_QUEST_CONTENT ?? authoringContent('quest'))

function send(response, status, contentType, body) {
  response.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  })
  response.end(body)
}

export async function handle(request, response, pathname) {
  if (request.method !== 'GET') return send(response, 405, 'text/plain; charset=utf-8', 'Method not allowed')
  if (pathname === '/') {
    response.writeHead(308, { location: '/quest/backstories' })
    return response.end()
  }
  if (!['/backstories', '/backstories/', '/backstories.json'].includes(pathname)) {
    return send(response, 404, 'text/plain; charset=utf-8', 'Not found')
  }
  try {
    const book = await readBackstories(content, await readCanonRoster('quest'))
    return pathname.endsWith('.json')
      ? send(response, 200, 'application/json; charset=utf-8', JSON.stringify(book))
      : send(response, 200, 'text/html; charset=utf-8', backstoriesPage(book))
  } catch {
    return send(response, 503, 'text/plain; charset=utf-8', 'Install the current Quest canon backstories and roster.')
  }
}
