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
    assert.ok(['radio', 'checkbox'].includes(type.choice.kind), type.id)
    assert.ok(type.choice.legend, type.id)
    assert.ok(type.choice.options.length >= 2, type.id)
    const options = new Set(type.choice.options.map(o => o.id))
    assert.equal(options.size, type.choice.options.length, `${type.id}: box ids are unique`)
    for (const option of type.choice.options) assert.ok(ID.test(option.id) && option.label, `${type.id}/${option.id}`)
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
    for (const ink of ['#1c1917', '#44403c', '#991b1b']) assert.ok(contrast(ink, paper) >= 4.5, `${name}: ${ink} ${contrast(ink, paper).toFixed(2)}`)
  }
})
