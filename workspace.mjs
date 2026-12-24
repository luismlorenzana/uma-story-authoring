import { readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** A linked Git worktree inherits the owning checkout's ignored authoring tree. */
export function owningCheckout(checkout) {
  const gitFile = join(checkout, '.git')
  if (!statSync(gitFile, { throwIfNoEntry: false })?.isFile()) return checkout
  const marker = /^gitdir:\s*(.+)$/m.exec(readFileSync(gitFile, 'utf8'))
  if (!marker) return checkout
  const gitDir = resolve(checkout, marker[1].trim())
  const commonFile = join(gitDir, 'commondir')
  if (!statSync(commonFile, { throwIfNoEntry: false })?.isFile()) return checkout
  const common = resolve(gitDir, readFileSync(commonFile, 'utf8').trim())
  return basename(common) === '.git' ? dirname(common) : checkout
}

const owning = owningCheckout(here)
const workspace = resolve(process.env.UMA_WORKSPACE ?? join(owning, '..'))

export function gameRoot(game) {
  const override = process.env[`UMA_${game.toUpperCase()}_ROOT`]
  return resolve(override ?? join(workspace, `uma-${game}`))
}

export function authoringContent(...parts) {
  return resolve(process.env.UMA_STORY_CONTENT ?? join(owning, 'content'), ...parts)
}
