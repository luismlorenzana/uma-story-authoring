#!/usr/bin/env node
// The Uma read guard: a PreToolUse hook that each Uma folder's .claude/settings.json runs before every file, shell
// and web tool.
//
//   1. Read only the eight Uma folders, side by side in one workspace folder (UMA_FOLDERS). Claude Code's own session
//      files stay open: the scratchpad and task output, plans, this project's transcripts and tool results, skills.
//      A git worktree of one of the eight counts as that folder, wherever it sits.
//   2. Never read commit history: git log, show, blame, reflog and the rest, old file versions, the .git folder,
//      GitHub commit lists.
//   3. Never open a Ranker folder or an owner-private folder (the authoring repos' AGENTS.md).
//
// The source is uma-platform's tools/claude-guard/guard.mjs; `node tools/claude-guard/install.mjs` copies it to every
// folder's .claude/hooks/guard.mjs. Edit the source, never a copy. A refusal is final: the session doesn't reach the
// same file or history by another route.

import { existsSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const UMA_FOLDERS = [
  'uma-farm', 'uma-quest', 'uma-cyberpunk', 'uma-platform', 'uma-canon', 'uma-story', 'uma-art-authoring', 'uma-story-authoring',
]

export const RULE = 'Read only the eight Uma folders (uma-farm, uma-quest, uma-cyberpunk, uma-platform, uma-canon, uma-story, '
  + 'uma-art-authoring, uma-story-authoring) and never read commit history. This refusal is final: do not reach the same '
  + 'thing another way.'

const PRIVATE_DIRS = new Set(['owner-private', 'owner-only', 'private-variants', 'private-art-outbox', 'art-private'])
const RANKER_DIR = /^(uma-)?ranker([-_]|$)/i
const RANKER_LAST = /^(uma-)?ranker(-handoff)?$/i

// git subcommands that read history or old objects, whatever their arguments.
const GIT_HISTORY = new Set([
  'log', 'shortlog', 'whatchanged', 'show', 'show-branch', 'blame', 'annotate', 'reflog', 'rev-list', 'cat-file',
  'diff-tree', 'range-diff', 'format-patch', 'archive', 'bundle', 'cherry', 'fast-export', 'verify-pack', 'unpack-objects',
])
// git subcommands that are fine on the working tree but read an old version when given a revision.
const GIT_AT_REVISION = new Set(['diff', 'difftool', 'grep', 'ls-tree', 'checkout', 'switch', 'restore', 'worktree'])
const GIT_OPTION_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env', '--super-prefix'])
const HISTORY_VIEWERS = new Set(['tig', 'gitk', 'git-gui', 'lazygit', 'gitui'])
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'powershell', 'pwsh', 'cmd'])
const SHELL_COMMAND_FLAG = new Set(['-c', '-lc', '-ic', '-command', '/c', '-encodedcommand'])
const CD = new Set(['cd', 'pushd', 'chdir', 'set-location', 'sl', 'push-location'])
const SKILL_SEGMENTS = new Set(['skills', 'skills-plugin', 'plugins'])

const GITHUB_HISTORY_URL = new RegExp([
  String.raw`https?://(?:www\.)?github\.com/[^/\s'"]+/[^/\s'"]+/(?:commits?|blame|compare)(?=[/?#\s'"\x60)]|$)`,
  String.raw`https?://(?:www\.)?github\.com/[^/\s'"]+/[^/\s'"]+/pull/\d+/commits`,
  String.raw`https?://(?:www\.)?github\.com/[^/\s'"]+/[^/\s'"]+/(?:blob|tree|raw)/[0-9a-f]{7,40}(?=[/?#\s'"\x60)]|$)`,
  String.raw`https?://raw\.githubusercontent\.com/[^/\s'"]+/[^/\s'"]+/[0-9a-f]{7,40}/`,
  String.raw`https?://api\.github\.com/repos/[^\s'"]*/(?:commits|git/(?:commits|trees|blobs))`,
].join('|'), 'i')

// git started from code: execSync('git log'), spawnSync('git', ['show']), subprocess.run(["git", "blame"]).
const GIT_FROM_CODE = new RegExp(String.raw`\b(?:exec|execSync|execFile|execFileSync|spawn|spawnSync|check_output|check_call|run|Popen|system|call)\s*\(\s*\[?\s*(['"\x60])git(?:\.exe)?\1?\s*,?\s*\[?\s*['"\x60]?(?:-\S+\s+)*(${[...GIT_HISTORY].join('|')})\b(?!-)`)

// A path segment that a separator follows may hold single spaces (C:/Program Files/Git); the last one may not.
const SEG = String.raw`[^\s\\/'"\x60;|&<>()*?:\[\]{},]`
const TAIL = String.raw`(?:${SEG}+(?: ${SEG}+)*[\\/]+)*${SEG}*`
const DRIVE_PATH = new RegExp(String.raw`(?<![A-Za-z0-9])[A-Za-z]:[\\/]+${TAIL}`, 'g')
const UNC_PATH = new RegExp(String.raw`(?<![\w\\])\\\\[A-Za-z0-9._$-]+\\${TAIL}`, 'g')
const POSIX_PATH = new RegExp(String.raw`(?<![\w.:/~$\\-])/(${SEG}+)(?:[\\/]+${TAIL})?`, 'g')
const RELATIVE_UP = /(?:^|[\s'"=(,])((?:\.[\\/])?\.\.(?:[\\/][^\s'"`;|&<>(),*?]*)?)(?=$|[\s'"`;|&<>(),])/g
const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1[^\n]*\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g
const HERE_STRING = /@(['"])\r?\n[\s\S]*?\r?\n\1@/g

// An old revision: HEAD~2, main^, HEAD@{1}, a commit id, or a range with one of those on a side. `main...HEAD` is the
// branch's own change, so a range of branch names passes.
const REV_SUFFIX = /^[\w./-]*(?:~\d*|\^\d*|@\{[^}]*\})+$/
const SHA = /^[0-9a-f]{7,40}$/i
const isRevision = (a) => !a.startsWith('-')
  && (REV_SUFFIX.test(a) || SHA.test(a) || (a.includes('..') && a.split(/\.\.\.?/).some((s) => REV_SUFFIX.test(s) || SHA.test(s))))

const slash = (p) => String(p).replace(/\\/g, '/')
const baseName = (w) => slash(w).split('/').pop().toLowerCase().replace(/\.exe$/, '')

/** The workspace folder: the parent of the Uma folder this script sits in (a worktree counts as its repo). */
export function workspaceOf(scriptPath) {
  let repo = slash(scriptPath).replace(/\/(\.claude\/hooks|tools\/claude-guard)\/[^/]+$/, '')
  repo = repo.replace(/\/\.claude\/worktrees\/[^/]+$/, '')
  return repo.replace(/\/[^/]+$/, '')
}

/** Split a shell command into words and separators. Quotes group; backslashes stay literal (Windows paths). */
export function words(cmd) {
  const out = []
  let cur = ''
  let has = false
  let quote = null
  const push = () => { if (has) out.push(cur); cur = ''; has = false }
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i]
    if (quote) { if (ch === quote) quote = null; else cur += ch; continue }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue }
    if (/\s/.test(ch)) { push(); if (ch === '\n') out.push({ sep: '\n' }); continue }
    if (';|&()<>`'.includes(ch) || ((ch === '{' || ch === '}') && !'@$'.includes(cmd[i - 1]))) {
      push(); out.push({ sep: ch }); continue
    }
    cur += ch
    has = true
  }
  push()
  return out
}

/** Build the judge for one machine. Every input is injectable, so the tests can play Windows on Linux. */
export function makeGuard(o) {
  const win = o.platform === 'win32'
  const env = o.env || {}
  const exists = o.exists || existsSync
  const fold = (s) => (win ? s.toLowerCase() : s)

  function abs(p, cwd) {
    let s = slash(p).trim()
    if (!s) return null
    if (win) {
      const drive = /^\/([A-Za-z])(\/.*)?$/.exec(s)
      if (drive && exists(`${drive[1]}:/`)) s = `${drive[1]}:${drive[2] || '/'}`
      else if (/^\/tmp(\/|$)/i.test(s)) s = slash(o.tmp) + s.slice(4)
      else if (s.startsWith('/') && !s.startsWith('//')) return null // a Git for Windows mount such as /usr: Git's own files
      if (!/^[A-Za-z]:\//.test(s) && !s.startsWith('//')) {
        if (!cwd) return null
        s = `${slash(cwd)}/${s}`
      }
    } else if (!s.startsWith('/')) {
      if (!cwd) return null
      s = `${slash(cwd)}/${s}`
    }
    const lead = (win ? /^([A-Za-z]:\/|\/\/)/ : /^\//).exec(s)[0]
    const parts = []
    for (const seg of s.slice(lead.length).split('/')) {
      if (!seg || seg === '.') continue
      if (seg === '..') parts.pop()
      else parts.push(seg)
    }
    return fold(lead + parts.join('/'))
  }

  const within = (p, root) => p === root || p.startsWith(root.endsWith('/') ? root : `${root}/`)
  const home = abs(o.home)
  const tmp = abs(o.tmp)
  const config = abs(env.CLAUDE_CONFIG_DIR || `${o.home}/.claude`)
  const workspace = abs(o.workspace)
  const repos = UMA_FOLDERS.map((name) => `${workspace}/${fold(name)}`)
  const projects = `${config}/projects`
  const projectNames = UMA_FOLDERS.map((name) => fold(`${o.workspace}/${name}`.replace(/[^A-Za-z0-9]/g, '-')))
  const roots = [
    ...repos,
    `${tmp}/claude`,
    ...['plans', 'skills', 'plugins', 'agents', 'commands', 'settings.json', 'keybindings.json', 'CLAUDE.md'].map((f) => `${config}/${fold(f)}`),
    ...(win
      ? [env.ProgramFiles || 'C:/Program Files', env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', env.SystemRoot || 'C:/Windows']
      : ['/dev', '/usr', '/bin', '/sbin', '/opt', '/proc', '/nix', '/System', '/Applications']).map((p) => abs(p)),
  ]
  const appRoots = [
    env.LOCALAPPDATA && `${env.LOCALAPPDATA}/Claude-Data`,
    env.LOCALAPPDATA && `${env.LOCALAPPDATA}/Claude`,
    env.APPDATA && `${env.APPDATA}/Claude`,
    !win && `${o.home}/Library/Application Support/Claude`,
  ].filter(Boolean).map((p) => abs(p))

  function umaWorktree(p) {
    let dir = p
    for (let i = 0; i < 40; i++) {
      const dotGit = `${dir}/.git`
      let stat = null
      try { stat = statSync(dotGit) } catch {}
      if (stat?.isDirectory()) return false
      if (stat?.isFile()) {
        const m = /gitdir:\s*(.+)/.exec(readFileSync(dotGit, 'utf8'))
        const gitDir = m && abs(m[1].trim(), dir)
        return Boolean(gitDir) && repos.some((r) => within(gitDir, `${r}/.git/worktrees`))
      }
      const up = dir.replace(/\/[^/]+$/, '')
      if (!up || up === dir || /^[a-z]:$/i.test(up)) return false
      dir = up
    }
    return false
  }

  function allowed(p) {
    if (roots.some((r) => within(p, r))) return true
    if (within(p, projects) && p !== projects) {
      const name = p.slice(projects.length + 1).split('/')[0]
      return projectNames.some((n) => name === n || name.startsWith(`${n}--claude-worktrees-`))
    }
    if (appRoots.some((r) => within(p, r)) && p.split('/').some((s) => SKILL_SEGMENTS.has(s.toLowerCase()))) return true
    if (win && /^\/\/\.\/(nul|con)$/i.test(p)) return true
    return umaWorktree(p)
  }

  function forbidden(p) {
    const segs = slash(p).split('/').filter(Boolean)
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i].toLowerCase()
      if (s === '.git') return `${p} is inside .git, which holds the commit history`
      if (PRIVATE_DIRS.has(s)) return `${p} is an owner-private folder (AGENTS.md)`
      if ((i < segs.length - 1 ? RANKER_DIR : RANKER_LAST).test(s)) return `${p} is a Ranker folder, which stays closed (AGENTS.md)`
    }
    if (/\.private\./i.test(segs.at(-1) || '')) return `${p} is an owner-private file (AGENTS.md)`
    return null
  }

  function checkPath(p) {
    if (!p) return null
    return forbidden(p) || (allowed(p) ? null : `${p} is outside the eight Uma folders`)
  }

  function checkGlob(pattern, base) {
    if (!pattern) return null
    const bad = forbidden(pattern.replace(/\*\*/g, ''))
    if (bad) return bad
    const fixed = slash(pattern).split(/[*?[{]/)[0].replace(/[^/]*$/, '')
    const isAbs = /^([A-Za-z]:|\/)/.test(fixed)
    return isAbs || /(^|\/)\.\.(\/|$)/.test(fixed) ? checkPath(abs(fixed || '.', base)) : null
  }

  function checkUrl(url) {
    if (typeof url !== 'string') return null
    if (GITHUB_HISTORY_URL.test(url)) return `${url} is a GitHub history page`
    const file = /^file:\/\/(?:localhost)?(\/.*)$/i.exec(url)
    if (!file) return null
    const path = decodeURIComponent(file[1])
    return checkPath(abs(/^\/[A-Za-z]:/.test(path) ? path.slice(1) : path))
  }

  function expand(text) {
    const vars = [
      [/\$env:(USERPROFILE|HOME)\b|%(USERPROFILE|HOME)%|\$\{?(HOME|USERPROFILE)\}?(?![\w])/gi, o.home],
      [/\$env:LOCALAPPDATA\b|%LOCALAPPDATA%|\$\{?LOCALAPPDATA\}?(?![\w])/gi, env.LOCALAPPDATA],
      [/\$env:APPDATA\b|%APPDATA%|\$\{?APPDATA\}?(?![\w])/gi, env.APPDATA],
      [/\$env:(TEMP|TMP)\b|%(TEMP|TMP)%|\$\{?(TEMP|TMP|TMPDIR)\}?(?![\w])/gi, o.tmp],
      [/\$env:CLAUDE_PROJECT_DIR\b|%CLAUDE_PROJECT_DIR%|\$\{?CLAUDE_PROJECT_DIR\}?(?![\w])/gi, env.CLAUDE_PROJECT_DIR],
    ]
    let out = text
    for (const [re, value] of vars) if (value) out = out.replace(re, () => slash(value))
    return out
      .replace(/(^|[\s'"(;|&])~(?=[\\/]|$|[\s'"`;|&)])/g, (_, pre) => pre + slash(o.home))
      .replace(/=~(?=[\\/])/g, () => `=${slash(o.home)}`)
  }

  function absolutePaths(text) {
    const found = []
    for (const m of text.matchAll(DRIVE_PATH)) found.push(m[0])
    for (const m of text.matchAll(UNC_PATH)) found.push(m[0])
    for (const m of text.matchAll(POSIX_PATH)) {
      if (win ? /^[A-Za-z]$/.test(m[1]) || /^tmp$/i.test(m[1]) : exists(`/${m[1]}`)) found.push(m[0])
    }
    // Drop prose punctuation after a path, but keep a trailing `..`, which climbs out.
    return found.map((p) => p.replace(/[\s,:]+$/, '').replace(/(?<=[^./\\])\.$/, '')).filter((p) => p.length > 1)
  }

  function gitHistory(args) {
    let i = 0
    while (i < args.length && args[i].startsWith('-')) i += GIT_OPTION_VALUE.has(args[i]) ? 2 : 1
    const sub = (args[i] || '').toLowerCase()
    const rest = args.slice(i + 1)
    if (GIT_HISTORY.has(sub)) return `git ${sub} reads commit history`
    if (!GIT_AT_REVISION.has(sub)) return null
    const revision = rest.find(isRevision)
    if (revision) return `git ${sub} ${revision} reads an old version`
    if (sub === 'checkout' && rest.includes('--') && rest.slice(0, rest.indexOf('--')).some((a) => !a.startsWith('-'))) {
      return 'git checkout <ref> -- <path> brings back another version of a file'
    }
    if (sub === 'restore' && rest.some((a) => /^(-s|--source)/.test(a))) return 'git restore --source brings back an old version'
    if (sub === 'switch' && rest.includes('--detach')) return 'git switch --detach checks out an old commit'
    return null
  }

  function ghHistory(args) {
    const [sub, sub2] = args
    if (sub === 'api' && args.some((a) => /\/commits\b|\/git\/(commits|trees|blobs)|\/blame\b|\b(history|blame)\s*\(/i.test(a))) {
      return 'gh api reads commit history'
    }
    if (sub === 'search' && sub2 === 'commits') return 'gh search commits reads commit history'
    if (sub === 'browse' && args.some((a) => a === '-c' || a.startsWith('--commit'))) return 'gh browse --commit opens commit history'
    if (args.some((a, j) => (a === '--json' && /\bcommits\b/.test(args[j + 1] || '')) || /^--json=.*\bcommits\b/.test(a))) {
      return 'gh --json commits reads commit history'
    }
    return null
  }

  function checkCommand(raw, cwd, shell, depth = 0) {
    if (typeof raw !== 'string' || !raw.trim() || depth > 3) return null
    const text = expand(raw)
    for (const p of absolutePaths(text)) {
      const why = checkPath(abs(p))
      if (why) return why
    }
    const url = text.match(GITHUB_HISTORY_URL)
    if (url) return `${url[0]} is a GitHub history page`
    const code = GIT_FROM_CODE.exec(text)
    if (code) return `git ${code[2]} reads commit history`

    // Words, in order: follow cd, resolve ../ paths from where the shell is, look at path segments.
    let here = cwd
    const all = words(text)
    for (let i = 0; i < all.length; i++) {
      const w = all[i]
      if (typeof w !== 'string') continue
      if (CD.has(w.toLowerCase())) {
        let j = i + 1
        while (typeof all[j] === 'string' && all[j].startsWith('-') && all[j] !== '-') j++
        const target = typeof all[j] === 'string' ? all[j] : null
        if (target === null && shell === 'Bash' && w.toLowerCase() === 'cd') {
          const why = checkPath(home)
          if (why) return why
        } else if (target && target !== '-' && !/[$%]/.test(target)) {
          const p = abs(target, here)
          const why = checkPath(p)
          if (why) return why
          if (p) here = p
        }
        continue
      }
      for (const m of w.matchAll(RELATIVE_UP)) {
        const why = checkPath(abs(m[1], here))
        if (why) return why
      }
      if (/[\\/]/.test(w) && !/:\/\//.test(w)) {
        const why = forbidden(w)
        if (why) return why
      } else if (!/[\\/]/.test(w) && (PRIVATE_DIRS.has(w.toLowerCase()) || RANKER_LAST.test(w)) && here && exists(`${here}/${w}`)) {
        return forbidden(`${here}/${w}`)
      }
    }

    // Commands: git and gh history, history viewers, and a shell or eval running another command.
    const bare = words(text.replace(HEREDOC, '<<HEREDOC').replace(HERE_STRING, "''"))
    let segment = []
    const commands = []
    for (const w of [...bare, { sep: ';' }]) {
      if (typeof w === 'string') segment.push(w)
      else if (segment.length) { commands.push(segment); segment = [] }
    }
    for (const c of commands) {
      for (let i = 0; i < c.length; i++) {
        const name = baseName(c[i])
        if (name === 'git') {
          const why = gitHistory(c.slice(i + 1))
          if (why) return why
        } else if (name === 'gh') {
          const why = ghHistory(c.slice(i + 1))
          if (why) return why
        } else if (HISTORY_VIEWERS.has(name)) {
          return `${name} shows commit history`
        } else if (SHELLS.has(name)) {
          const flag = c.findIndex((a, j) => j > i && SHELL_COMMAND_FLAG.has(a.toLowerCase()))
          if (flag > 0 && c[flag + 1]) {
            const why = checkCommand(c[flag + 1], here, shell, depth + 1)
            if (why) return why
          }
        } else if (name === 'eval' || name === 'invoke-expression' || name === 'iex') {
          const why = checkCommand(c.slice(i + 1).join(' '), here, shell, depth + 1)
          if (why) return why
        }
      }
    }
    return null
  }

  function checkMcp(input, cwd, depth = 0) {
    if (!input || typeof input !== 'object' || depth > 4) return null
    for (const [key, value] of Object.entries(input)) {
      const values = Array.isArray(value) ? value : [value]
      for (const v of values) {
        let why = null
        if (typeof v === 'string' && key === 'url') why = checkUrl(v)
        else if (typeof v === 'string' && ['path', 'paths', 'file_path', 'filePath'].includes(key)) why = checkPath(abs(v, cwd))
        else if (v && typeof v === 'object') why = checkMcp(v, cwd, depth + 1)
        if (why) return why
      }
    }
    return null
  }

  /** Why this tool call breaks the rules, or null when it may go ahead. */
  return function judge(input) {
    const tool = String(input?.tool_name || '')
    const t = input?.tool_input || {}
    const cwd = input?.cwd || o.cwd
    switch (tool) {
      case 'Read': case 'Edit': case 'Write': case 'MultiEdit': case 'NotebookEdit': case 'NotebookRead': case 'LSP':
        return checkPath(abs(t.file_path || t.notebook_path || t.filePath || '', cwd))
      case 'Grep': {
        const base = abs(t.path || cwd || '.', cwd)
        return checkPath(base) || checkGlob(t.glob, base)
      }
      case 'Glob': {
        const base = abs(t.path || cwd || '.', cwd)
        return checkPath(base) || checkGlob(t.pattern, base)
      }
      case 'Bash': case 'PowerShell':
        return checkCommand(t.command, cwd ? abs(cwd) : null, tool)
      case 'WebFetch':
        return checkUrl(t.url)
      default:
        return tool.startsWith('mcp__') ? checkMcp(t, cwd) : null
    }
  }
}

function main() {
  let input
  try { input = JSON.parse(readFileSync(0, 'utf8') || '{}') } catch { return }
  try {
    const self = fileURLToPath(import.meta.url)
    const judge = makeGuard({
      workspace: process.env.UMA_WORKSPACE || workspaceOf(self),
      home: os.homedir(),
      tmp: os.tmpdir(),
      platform: process.platform,
      env: process.env,
      cwd: process.cwd(),
    })
    const why = judge(input)
    if (why) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Uma read guard: ${why}. ${RULE}` },
      }))
    }
  } catch (error) {
    process.stderr.write(`Uma read guard failed: ${error.message}\n`)
    process.exitCode = 1
  }
}

const invoked = process.argv[1] && slash(resolve(process.argv[1])).toLowerCase() === slash(fileURLToPath(import.meta.url)).toLowerCase()
if (invoked) main()
