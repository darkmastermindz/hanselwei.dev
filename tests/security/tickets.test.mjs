// Support tickets (/ticket, netlify/functions/tickets.mjs, utils/tickets.mjs): only a real pad's
// boxes and cleaned words are kept, hostile bodies and addresses are refused, only the site's own
// pages can send one, each visitor can send only so many a day, and no address or message is logged
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAILY_LIMIT, handleTickets } from '../../netlify/functions/tickets.mjs'
import { LIMITS, TICKET_TYPES, cleanText, isEmail, ticketType, validateTicket } from '../../utils/tickets.mjs'
import { BAD_EMAILS, PROTOTYPE_KEYS, TICKET_BODIES, XSS_HTML } from './payloads.mjs'

// An in-memory stand-in for a Netlify Blobs store, with its conditional writes
const memoryStore = () => {
  const blobs = new Map()
  let version = 0
  const put = (key, text, { onlyIfNew, onlyIfMatch } = {}) => {
    const current = blobs.get(key)
    if (onlyIfNew && current) return { modified: false }
    if (onlyIfMatch && current?.etag !== onlyIfMatch) return { modified: false }
    const etag = `"${++version}"`
    blobs.set(key, { text, etag })
    return { modified: true, etag }
  }
  const read = (key, type) => (blobs.has(key) ? (type === 'json' ? JSON.parse(blobs.get(key).text) : blobs.get(key).text) : null)
  return {
    blobs,
    get: async (key, { type } = {}) => read(key, type),
    getWithMetadata: async (key, { type } = {}) => (blobs.has(key) ? { data: read(key, type), etag: blobs.get(key).etag, metadata: {} } : null),
    setJSON: async (key, value, options) => put(key, JSON.stringify(value), options)
  }
}

const SITE = 'https://www.hanselwei.dev'
const post = (body, headers = {}) =>
  new Request(`${SITE}/api/tickets`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'sec-fetch-site': 'same-origin', ...headers }, body })
const tickets = store => [...store.blobs.keys()].filter(k => k.startsWith('tickets/'))
const GOOD = { type: 'hug', options: ['rough-day'], message: 'Hang in there', signed: false }

test('a good ticket is kept with only its known fields', async () => {
  const store = memoryStore()
  const res = await handleTickets(post(JSON.stringify({ ...GOOD, extra: 'x', name: 'ignored when unsigned', isAdmin: true })), { store, ip: '1.1.1.1', now: Date.UTC(2026, 11, 12), newId: () => 'abc' })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { id: 'abc', type: 'hug' })
  assert.deepEqual(tickets(store), ['tickets/2026-12-12/abc'])
  const kept = await store.get('tickets/2026-12-12/abc', { type: 'json' })
  assert.deepEqual(Object.keys(kept).sort(), ['at', 'email', 'id', 'message', 'name', 'options', 'signed', 'type'])
  assert.equal(kept.name, null)
  assert.equal(kept.email, null)
})

test('hostile bodies are refused, and nothing is kept', async () => {
  const store = memoryStore()
  for (const body of TICKET_BODIES) {
    const res = await handleTickets(post(body), { store, ip: '1.1.1.1' })
    assert.equal(res.status, 400, body)
    assert.ok(typeof (await res.json()).error === 'string', body)
  }
  assert.deepEqual(tickets(store), [])
  assert.equal(Object.prototype.type, undefined)
})

test('only the site itself can send one, by POST, and not too much', async () => {
  const store = memoryStore()
  const ok = { store, ip: '1.1.1.1' }
  assert.equal((await handleTickets(post(JSON.stringify(GOOD), { origin: 'https://evil.example' }), ok)).status, 403)
  assert.equal((await handleTickets(post(JSON.stringify(GOOD), { origin: '' }), ok)).status, 403)
  assert.equal((await handleTickets(post(JSON.stringify(GOOD), { 'sec-fetch-site': 'cross-site' }), ok)).status, 403)
  assert.equal((await handleTickets(new Request(`${SITE}/api/tickets`), ok)).status, 405)
  assert.equal((await handleTickets(post(JSON.stringify({ ...GOOD, message: 'x'.repeat(9000) })), ok)).status, 413)
  // A preview deploy's own address is allowed when it's one of the site's
  assert.equal((await handleTickets(post(JSON.stringify(GOOD), { origin: 'https://deploy-preview-1--x.netlify.app' }), { ...ok, origins: ['https://deploy-preview-1--x.netlify.app'] })).status, 200)
  assert.deepEqual(tickets(store).length, 1)
})

test(`a visitor can send ${DAILY_LIMIT} a day, then waits until tomorrow; others still can`, async () => {
  const store = memoryStore()
  const now = Date.UTC(2026, 11, 12, 9)
  const send = (ip, at = now) => handleTickets(post(JSON.stringify(GOOD)), { store, ip, secret: 's', now: at })
  for (let i = 0; i < DAILY_LIMIT; i++) assert.equal((await send('1.1.1.1')).status, 200)
  const res = await send('1.1.1.1')
  assert.equal(res.status, 429)
  assert.ok(res.headers.get('retry-after'))
  assert.equal((await send('2001:db8::1')).status, 200)
  assert.equal((await send('1.1.1.1', now + 86_400_000)).status, 200)
  assert.equal(tickets(store).length, DAILY_LIMIT + 2)
  // The counters don't hold anyone's address
  for (const key of store.blobs.keys()) assert.doesNotMatch(key, /\d+\.\d+\.\d+\.\d+|2001:db8/)
})

test('tickets sent at the same moment are all counted against the limit', async () => {
  const store = memoryStore()
  const results = await Promise.all(Array.from({ length: DAILY_LIMIT + 5 }, () => handleTickets(post(JSON.stringify(GOOD)), { store, ip: '3.3.3.3' })))
  assert.ok(results.filter(r => r.status === 200).length <= DAILY_LIMIT)
  assert.ok(tickets(store).length <= DAILY_LIMIT)
})

test('a store that fails gives a plain message, not its error', async () => {
  const store = memoryStore()
  store.setJSON = async () => {
    throw new Error('secret internals at /var/blobs')
  }
  const res = await handleTickets(post(JSON.stringify(GOOD)), { store, ip: '1.1.1.1' })
  assert.equal(res.status, 503)
  assert.doesNotMatch(await res.text(), /secret|internals|blobs/)
})

test('nothing a visitor wrote, nor their address, is logged', async t => {
  const lines = []
  t.mock.method(console, 'log', (...args) => lines.push(args.join(' ')))
  t.mock.method(console, 'error', (...args) => lines.push(args.join(' ')))
  const body = { type: 'note', options: [], message: 'my secret message', signed: true, name: 'Ada Lovelace', email: 'ada@example.com' }
  assert.equal((await handleTickets(post(JSON.stringify(body)), { store: memoryStore(), ip: '9.9.9.9' })).status, 200)
  assert.doesNotMatch(lines.join('\n'), /secret message|Ada|ada@example|9\.9\.9\.9/)
})

test('pad ids from anywhere only match real pads', () => {
  for (const key of [...PROTOTYPE_KEYS, 'HUG', ' hug', '', null, undefined, 1, ['hug'], { id: 'hug' }]) assert.equal(ticketType(key), null, String(key))
  for (const type of TICKET_TYPES) assert.equal(ticketType(type.id), type)
})

test('signed tickets need a plain email address', () => {
  for (const email of BAD_EMAILS) {
    assert.equal(isEmail(email), false, JSON.stringify(email))
    const { error, field } = validateTicket({ ...GOOD, signed: true, name: 'Ada', email })
    assert.ok(error, JSON.stringify(email))
    assert.equal(field, 'email')
  }
  assert.equal(validateTicket({ ...GOOD, signed: true, name: 'Ada', email: 'ada+tickets@example.co.uk' }).ticket.email, 'ada+tickets@example.co.uk')
  // Only `true` signs it: anything else stays unsigned and drops the name and address
  for (const signed of ['true', 1, 'yes', {}, null]) {
    const { ticket } = validateTicket({ ...GOOD, signed, name: 'Ada', email: 'ada@example.com' })
    assert.deepEqual([ticket.signed, ticket.name, ticket.email], [false, null, null], String(signed))
  }
})

test('words are kept as plain text: trimmed, cut to size, without unseen characters', () => {
  assert.equal(cleanText('  hi​\u0000 there\r\n‮ ', 100), 'hi there')
  assert.equal(cleanText('a\tb\nc', 100), 'a\tb\nc')
  assert.equal(cleanText({ toString: () => 'x' }, 100), '')
  const { ticket } = validateTicket({ ...GOOD, message: 'y'.repeat(LIMITS.message + 50) })
  assert.equal(ticket.message.length, LIMITS.message)
  // Markup is just text: the page shows it with {{ }} and never as HTML
  for (const html of XSS_HTML) {
    const result = validateTicket({ ...GOOD, message: html })
    if (result.ticket) assert.equal(result.ticket.message, cleanText(html, LIMITS.message))
  }
})

test('boxes: only the pad’s own, each once, and one for a pick-one pad', () => {
  assert.deepEqual(validateTicket({ ...GOOD, options: ['rough-day', 'rough-day', 'big-win'] }).ticket.options, ['rough-day', 'big-win'])
  assert.deepEqual(validateTicket({ ...GOOD, options: undefined }).ticket.options, [])
  assert.equal(validateTicket({ type: 'bug', message: 'x', options: ['broken', 'on-fire'] }).field, 'options')
  assert.deepEqual(validateTicket({ type: 'bug', message: 'x', options: ['broken'] }).ticket.options, ['broken'])
})
