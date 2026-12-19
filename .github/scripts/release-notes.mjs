// Writes the notes of the release on stdout, in the format of the previous
// releases, from the commits since the previous tag:
//
//   feat (Tween): accept a function as easing   ->   **Features:**
//                                                     - Tween: accept a function as easing
//
// Only feat, fix, perf and test commits are listed; docs, chore, ci... are left out.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })

const
    version = process.argv[2] || JSON.parse(readFileSync('package.json', 'utf8')).version,
    // tags are bare versions (5.3.1); the newest one reachable from HEAD,
    // other than the version being released, is the previous release
    previous = git('tag', '--merged', 'HEAD', '--sort=-v:refname')
        .split('\n')
        .find(tag => tag && tag !== version),
    subjects = git('log', '--no-merges', '--reverse', '--format=%s', previous ? previous + '..HEAD' : 'HEAD')
        .split('\n')
        .filter(Boolean),
    sections = [
        ['feat', 'Features'],
        ['fix', 'Fix'],
        ['perf', 'Performance'],
        ['test', 'Tests']
    ],
    entries = {}

for (const subject of subjects) {
    // "type (Scope): message", "type(Scope): message" or "type: message"
    const match = subject.match(/^(\w+)\s*(?:\(([^)]+)\))?\s*!?:\s*(.+)$/)

    if (match) {
        const [, type, scope, message] = match;
        (entries[type] = entries[type] || []).push('- ' + (scope ? scope + ': ' : '') + message)
    }
}

const notes = sections
    .filter(([type]) => entries[type])
    .map(([type, title]) => `**${ title }:**\n${ entries[type].join('\n') }`)
    .join('\n\n')

process.stdout.write((notes || 'Maintenance release.') + '\n')
