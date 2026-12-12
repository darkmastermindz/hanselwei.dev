// The 🎫 Tickets menu link (config.toml [tickets], utils/ticketsNav.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse } from 'smol-toml'
import { TICKETS_NAV_DEFAULTS, buildTicketsNavConfig, ticketsNavShown } from '../../utils/ticketsNav.mjs'

const ON = { nav: true, until: '2026-12-31' }

test('the link shows through the last day, in Eastern time, then hides itself', () => {
  assert.equal(ticketsNavShown(ON, new Date('2026-12-12T15:00:00Z')), true)
  // 11:59 pm on New Year's Eve in Charlotte (EST, UTC−5) is already January 1 in UTC
  assert.equal(ticketsNavShown(ON, new Date('2027-01-01T04:59:00Z')), true)
  assert.equal(ticketsNavShown(ON, new Date('2027-01-01T05:00:00Z')), false)
})

test('nav = false hides it; with no end date it stays on', () => {
  const now = new Date('2026-12-12T15:00:00Z')
  assert.equal(ticketsNavShown({ ...ON, nav: false }, now), false)
  assert.equal(ticketsNavShown({ nav: true, until: null }, new Date('2030-01-01T00:00:00Z')), true)
  assert.equal(ticketsNavShown(undefined, now), false)
  assert.deepEqual(buildTicketsNavConfig({}).config, TICKETS_NAV_DEFAULTS)
})

test('bad settings fail the build', () => {
  assert.deepEqual(buildTicketsNavConfig({ tickets: { nav: 'yes' } }).problems, ['[tickets] nav must be true or false'])
  assert.deepEqual(buildTicketsNavConfig({ tickets: { nav: true, nav_until: '2026-02-30' } }).problems, ['[tickets] nav_until must be a date, like 2026-12-31'])
  assert.deepEqual(buildTicketsNavConfig({ tickets: { show: true } }).problems, ['[tickets] "show" isn\'t a setting'])
  assert.deepEqual(buildTicketsNavConfig({ tickets: [] }).problems, ['[tickets] must be a table of settings'])
})

test("config.toml's [tickets] is valid", async () => {
  const toml = parse(await readFile(new URL('../../config.toml', import.meta.url), 'utf8'))
  const { config, problems } = buildTicketsNavConfig(toml)
  assert.deepEqual(problems, [])
  assert.equal(typeof config.nav, 'boolean')
})
