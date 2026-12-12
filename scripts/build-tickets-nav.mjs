// Writes data/ticketsNav.generated.mjs from config.toml [tickets] before every build, and fails
// the build on a bad setting (same as the other config sections).
import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'smol-toml'
import { buildTicketsNavConfig, ticketsNavModule } from '../utils/ticketsNav.mjs'

const root = new URL('../', import.meta.url)
const toml = parse((await readFile(new URL('config.toml', root), 'utf8').catch(() => '')) || '')
const { config, problems } = buildTicketsNavConfig(toml)

if (problems.length) {
  console.error(`[build-tickets-nav] Can't build the tickets menu config:\n  ${problems.join('\n  ')}`)
  process.exit(1)
}

await writeFile(new URL('data/ticketsNav.generated.mjs', root), ticketsNavModule(config))
console.log(`[build-tickets-nav] menu link ${config.nav ? (config.until ? `on through ${config.until}` : 'on') : 'off'}`)
