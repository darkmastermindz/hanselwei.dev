// The notepads at /ticket (utils/tickets.mjs): each has what the page needs to draw it, ids that
// are safe in a URL and as form values, and paper with an accent the page knows
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TICKET_TYPES } from '../../utils/tickets.mjs'

const page = readFileSync(new URL('../../pages/ticket.vue', import.meta.url), 'utf8')
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

test('every pad has a label, a title, a tagline, its boxes and its lines', () => {
  const ids = new Set()
  for (const type of TICKET_TYPES) {
    assert.match(type.id, ID)
    assert.ok(!ids.has(type.id), `${type.id} twice`)
    ids.add(type.id)
    assert.ok(type.label && type.emoji && type.pad && type.tagline && type.message.label && type.message.placeholder, type.id)
    assert.ok(type.choices.length >= 2, `${type.id}: more than one set of boxes, so it isn't just a write-in form`)
    assert.equal(new Set(type.choices.map(g => g.id)).size, type.choices.length, `${type.id}: group ids are unique`)
    for (const group of type.choices) {
      assert.match(group.id, ID)
      assert.ok(['radio', 'checkbox'].includes(group.kind), `${type.id}/${group.id}`)
      assert.ok(group.legend && group.options.length >= 2, `${type.id}/${group.id}`)
      assert.equal(new Set(group.options.map(o => o.id)).size, group.options.length, `${type.id}/${group.id}: box ids are unique`)
      for (const option of group.options) assert.ok(ID.test(option.id) && option.label, `${type.id}/${group.id}/${option.id}`)
    }
    for (const field of type.fields ?? []) assert.ok(ID.test(field.id) && field.label && ['text', 'date', 'time', 'select'].includes(field.input), `${type.id}/${field.id}`)
    assert.ok(typeof type.contact.required === 'boolean' && ['none', 'optional', 'required'].includes(type.contact.phone), type.id)
    assert.equal(typeof type.message.required, 'boolean', type.id)
  }
})

test('every pad’s paper has a colour on the page', () => {
  for (const type of TICKET_TYPES) assert.match(page, new RegExp(`\\.paper-${type.paper} \\{ --paper: #[0-9a-f]{6}; --accent: #[0-9a-f]{6}; \\}`), type.paper)
})

// WCAG AA (4.5:1) for the pad's ink and accent text on its paper
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('ink and accent text are readable on every paper', () => {
  for (const [, name, paper, accent] of page.matchAll(/\.paper-([a-z]+) \{ --paper: (#[0-9a-f]{6}); --accent: (#[0-9a-f]{6}); \}/g)) {
    assert.ok(contrast(accent, paper) >= 4.5, `${name}: accent ${contrast(accent, paper).toFixed(2)}`)
    for (const ink of ['#1c1917', '#44403c', '#991b1b', '#14532d']) assert.ok(contrast(ink, paper) >= 4.5, `${name}: ${ink} ${contrast(ink, paper).toFixed(2)}`)
  }
})

test('a sidequest asks for everything a calendar invite has', () => {
  const quest = TICKET_TYPES.find(t => t.id === 'sidequest')
  assert.deepEqual(quest.fields.map(f => f.id), ['title', 'date', 'start', 'end', 'timezone', 'location'])
  assert.deepEqual(quest.contact, { required: true, phone: 'required' })
  assert.ok(quest.message.required)
  assert.ok(quest.choices.find(g => g.id === 'remind').required)
})

test('brunch or coffee: Charlotte locals get "CLT forever 💚", and CLT is in the glossary', async () => {
  const brunch = TICKET_TYPES.find(t => t.id === 'brunch')
  const where = brunch.choices.find(g => g.id === 'where')
  assert.deepEqual(where.options.find(o => o.id === 'charlotte'), { id: 'charlotte', label: 'Charlotte local only', note: 'CLT forever 💚' })
  const { glossary } = await import('../../data/glossary.js')
  assert.equal(glossary.clt.term, 'CLT')
  assert.match(page, /<TermText :text="note" \/>/)
})

test('reporting a bug and requesting a feature come last on the list', () => {
  assert.deepEqual(TICKET_TYPES.slice(-2).map(t => t.id), ['bug', 'feature'])
})
