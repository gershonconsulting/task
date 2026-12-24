// npm test: the unit tests in tests/ plus the scripts/*-check fixtures.
// No database, no network, no e-mail sent.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const list = (dir, re) => readdirSync(join(root, dir)).filter(f => re.test(f)).sort().map(f => `${dir}/${f}`)
const files = [...list('tests', /\.test\.ts$/), ...list('scripts', /-check\.(ts|mjs)$/)]
const tsx = join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const env = { ...process.env, NODE_ENV: 'test' }
const r = spawnSync(process.execPath, [tsx, '--tsconfig', 'tests/tsconfig.test.json', '--test', ...files], { cwd: root, stdio: 'inherit', env })
process.exit(r.status ?? 1)
