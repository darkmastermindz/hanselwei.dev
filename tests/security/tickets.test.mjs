// Support tickets (/ticket, netlify/functions/tickets.mjs, utils/tickets.mjs): only a real pad's
// boxes and cleaned words are kept, hostile bodies and addresses are refused, only the site's own
// pages can send one, each visitor can send only so many a day, and no address or message is logged
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DAILY_LIMIT, handleTickets } from '../../netlify/functions/tickets.mjs'
import { LIMITS, TICKET_TYPES, cleanText, instagramHandle, isEmail, isPhone, ticketMetadata, tickedNotes, ticketType, validateTicket } from '../../utils/tickets.mjs'
import { BAD_EMAILS, BAD_INSTAGRAM, BAD_PHONES, BAD_SIDEQUEST_FIELDS, PROTOTYPE_KEYS, TICKET_BODIES, XSS_HTML } from './payloads.mjs'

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
    getWithMetadata: async (key, { type } = {}) => (blobs.has(key) ? { data: read(key, type), etag: blobs.get(key).etag, metadata: blobs.get(key).metadata ?? {} } : null),
    setJSON: async (key, value, options = {}) => {
      const result = put(key, JSON.stringify(value), options)
      if (result.modified) blobs.get(key).metadata = options.metadata
      return result
    }
  }
}

const SITE = 'https://www.hanselwei.dev'
const post = (body, headers = {}) =>
  new Request(`${SITE}/api/tickets`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'sec-fetch-site': 'same-origin', ...headers }, body })
const tickets = store => [...store.blobs.keys()].filter(k => k.startsWith('tickets/'))
const GOOD = { type: 'hug', choices: { for: ['rough-day'] }, message: 'Hang in there', signed: false }
const NOW = Date.UTC(2026, 11, 12, 15)
const QUEST = {
  type: 'sidequest',
  fields: { title: 'Sunrise hike', date: '2026-12-20', start: '06:30', end: '10:00', timezone: 'America/New_York', location: 'Crowders Mountain, Kings Pinnacle trailhead' },
  choices: { how: ['in-person'], remind: ['1-day'], bring: ['water', 'snacks'] },
  message: 'Up to the pinnacle for sunrise, then breakfast.',
  name: 'Ada',
  email: 'ada@example.com',
  phone: '+1 (704) 555-0123'
}

test('a good ticket is kept with only its known fields', async () => {
  const store = memoryStore()
  const res = await handleTickets(post(JSON.stringify({ ...GOOD, extra: 'x', name: 'ignored when unsigned', isAdmin: true })), { store, ip: '1.1.1.1', now: Date.UTC(2026, 11, 12), newId: () => 'abc' })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { id: 'abc', type: 'hug', emailed: false, invited: false })
  assert.deepEqual(tickets(store), ['tickets/hug/2026-12-12/abc'])
  const kept = await store.get('tickets/hug/2026-12-12/abc', { type: 'json' })
  assert.deepEqual(Object.keys(kept).sort(), ['at', 'choices', 'email', 'fields', 'id', 'instagram', 'message', 'name', 'phone', 'signed', 'type'])
  assert.deepEqual(kept.choices, { for: ['rough-day'], size: [] })
  assert.deepEqual([kept.name, kept.email, kept.phone, kept.instagram], [null, null, null, null])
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
  const body = { type: 'note', choices: {}, message: 'my secret message', signed: true, name: 'Ada Lovelace', email: 'ada@example.com' }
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

test('boxes: only the pad’s own, each once, and one for a pick-one group', () => {
  assert.deepEqual(validateTicket({ ...GOOD, choices: { for: ['rough-day', 'rough-day', 'big-win'] } }).ticket.choices.for, ['rough-day', 'big-win'])
  assert.deepEqual(validateTicket({ ...GOOD, choices: undefined }).ticket.choices, { for: [], size: [] })
  assert.equal(validateTicket({ type: 'bug', message: 'x', choices: { severity: ['broken', 'on-fire'] } }).field, 'choice:severity')
  assert.deepEqual(validateTicket({ type: 'bug', message: 'x', choices: { severity: ['broken'], device: ['foldable'] } }).ticket.choices, { severity: ['broken'], where: [], device: ['foldable'] })
})

test('a sheet can be all tick boxes, unless the pad needs words', () => {
  assert.ok(validateTicket({ type: 'compliment', choices: { for: ['vibes'], level: ['legendary'] }, message: '' }).ticket)
  assert.equal(validateTicket({ type: 'compliment', choices: {}, message: '' }).field, 'message')
  assert.equal(validateTicket({ type: 'bug', choices: { severity: ['broken'] }, message: '' }).field, 'message')
})

test('brunch and coffee: pick which, sign it, and Charlotte locals get their note', () => {
  const brunch = { type: 'brunch', choices: { what: ['coffee'], where: ['charlotte'] }, message: '', name: 'Ada', email: 'ada@example.com' }
  const { ticket } = validateTicket(brunch)
  assert.equal(ticket.signed, true)
  assert.equal(ticket.phone, null)
  assert.deepEqual(tickedNotes(ticketType('brunch'), ticket.choices), ['CLT forever 💚'])
  assert.deepEqual(tickedNotes(ticketType('brunch'), { ...ticket.choices, where: ['video'] }), [])
  assert.equal(validateTicket({ ...brunch, choices: { where: ['charlotte'] } }).field, 'choice:what')
  // Signing isn't optional here: no name, or no address, is refused even with signed: false
  assert.equal(validateTicket({ ...brunch, signed: false, name: '' }).field, 'name')
  assert.equal(validateTicket({ ...brunch, email: '' }).field, 'email')
  assert.equal(validateTicket({ ...brunch, phone: '704.555.0123' }).ticket.phone, '704.555.0123')
})

test('a sidequest needs every calendar detail, and sensible ones', () => {
  const { ticket } = validateTicket(QUEST, { now: NOW })
  assert.deepEqual(ticket.fields, QUEST.fields)
  assert.equal(ticket.phone, '+1 (704) 555-0123')
  for (const [id, value] of BAD_SIDEQUEST_FIELDS) {
    const result = validateTicket({ ...QUEST, fields: { ...QUEST.fields, [id]: value } }, { now: NOW })
    assert.equal(result.field, `field:${id}`, `${id}: ${JSON.stringify(value)}`)
  }
  const { fields, ...noFields } = QUEST
  assert.equal(validateTicket(noFields, { now: NOW }).field, 'field:title')
  assert.equal(validateTicket({ ...QUEST, phone: '' }, { now: NOW }).field, 'phone')
  assert.equal(validateTicket({ ...QUEST, choices: { how: ['video'] } }, { now: NOW }).field, 'choice:remind')
  assert.equal(validateTicket({ ...QUEST, message: '' }, { now: NOW }).field, 'message')
  // Blanks other pads don't have are dropped
  assert.deepEqual(validateTicket({ ...GOOD, fields: { title: 'x' } }).ticket.fields, {})
  // Line breaks in a blank become spaces (they're one line on an invite)
  assert.equal(validateTicket({ ...QUEST, fields: { ...QUEST.fields, location: 'Kings\r\nPinnacle' } }, { now: NOW }).ticket.fields.location, 'Kings Pinnacle')
})

test('callback numbers: 7 to 15 digits as people write them, nothing else', () => {
  for (const phone of BAD_PHONES) {
    assert.equal(isPhone(phone), false, phone)
    assert.equal(validateTicket({ ...QUEST, phone }, { now: NOW }).field, 'phone', phone)
  }
  for (const phone of ['7045550123', '+1 704 555 0123', '(704) 555-0123', '+44 20 7946 0958']) assert.equal(isPhone(phone), true, phone)
})

test('each kind of ticket is kept apart, with metadata that lists it without opening it', async () => {
  const store = memoryStore()
  const send = (body, id) => handleTickets(post(JSON.stringify(body)), { store, ip: '1.1.1.1', now: NOW, newId: () => id })
  assert.equal((await send(QUEST, 'q1')).status, 200)
  assert.equal((await send(GOOD, 'h1')).status, 200)
  assert.equal((await send({ type: 'brunch', choices: { what: ['brunch'], where: ['charlotte'] }, message: '', name: 'Ada', email: 'ada@example.com' }, 'b1')).status, 200)
  assert.deepEqual(tickets(store).sort(), ['tickets/brunch/2026-12-12/b1', 'tickets/hug/2026-12-12/h1', 'tickets/sidequest/2026-12-12/q1'])
  const { metadata } = await store.getWithMetadata('tickets/sidequest/2026-12-12/q1')
  assert.deepEqual(metadata, {
    type: 'sidequest',
    pad: 'Sidequest Proposal',
    id: 'q1',
    at: new Date(NOW).toISOString(),
    signed: true,
    hasPhone: true,
    hasInstagram: false,
    ticks: ['how:in-person', 'remind:1-day', 'bring:water', 'bring:snacks'],
    words: QUEST.message.length,
    date: '2026-12-20',
    start: '06:30',
    end: '10:00',
    timezone: 'America/New_York'
  })
  assert.deepEqual((await store.getWithMetadata('tickets/brunch/2026-12-12/b1')).metadata.ticks, ['what:brunch', 'where:charlotte'])
  // Metadata never holds who sent it or what they wrote
  for (const key of tickets(store)) {
    const text = JSON.stringify((await store.getWithMetadata(key)).metadata)
    assert.doesNotMatch(text, /Ada|example\.com|555|pinnacle|Hang in there|Crowders/i, key)
    assert.ok(text.length < 1024, `${key}: metadata stays small`)
  }
})

test('metadata is only made from a checked ticket', () => {
  const { ticket } = validateTicket(GOOD)
  assert.deepEqual(Object.keys(ticketMetadata(ticket, { id: 'x', at: 'now' })).sort(), ['at', 'hasInstagram', 'hasPhone', 'id', 'pad', 'signed', 'ticks', 'type', 'words'])
})

test('ask me anything: pick how to answer, and an answer by email needs a signature', () => {
  const ask = { type: 'ask', choices: { about: ['career'], answer: ['feed'] }, message: 'Tabs or spaces?' }
  assert.equal(validateTicket(ask).ticket.signed, false)
  assert.equal(validateTicket({ ...ask, choices: { about: ['career'] } }).field, 'choice:answer')
  assert.equal(validateTicket({ ...ask, message: '' }).field, 'message')
  const reply = { ...ask, choices: { answer: ['reply'] } }
  for (const signed of [false, undefined, 'true', 1]) assert.equal(validateTicket({ ...reply, signed, name: 'Ada', email: 'ada@example.com' }).field, 'signed', String(signed))
  assert.equal(validateTicket({ ...reply, signed: true, name: 'Ada', email: 'nope' }).field, 'email')
  assert.equal(validateTicket({ ...reply, signed: true, name: 'Ada', email: 'ada@example.com' }).ticket.email, 'ada@example.com')
})

const COMMUNITY = {
  type: 'community',
  fields: { org: 'Charlotte Climbing Club' },
  choices: { ask: ['speaking', 'mentoring'], format: ['in-person'] },
  message: 'Would you give a talk at our winter meetup?',
  name: 'Ada',
  email: '',
  instagram: '@ada.climbs'
}
const UGC = {
  type: 'ugc',
  fields: { brand: 'Trail Snacks Co' },
  choices: { deliverables: ['photos', 'video'], usage: ['organic'], niche: ['outdoors'], budget: ['paid'] },
  message: 'Two reels and five photos of our bars on a climb.',
  name: 'Ada',
  email: 'ada@example.com'
}

test('community and creator content: an Instagram handle can stand in for the email', () => {
  const community = validateTicket(COMMUNITY).ticket
  assert.equal(community.instagram, 'ada.climbs', 'the @ is dropped')
  assert.equal(community.email, null)
  assert.equal(community.signed, true)
  const ugc = validateTicket(UGC).ticket
  assert.deepEqual([ugc.email, ugc.instagram], ['ada@example.com', null])
  assert.deepEqual(validateTicket({ ...UGC, instagram: 'ada_makes' }).ticket.instagram, 'ada_makes')
  // One of the two is needed, and an email that's given must be a real one
  assert.equal(validateTicket({ ...COMMUNITY, instagram: '' }).field, 'email')
  assert.equal(validateTicket({ ...COMMUNITY, instagram: '   ' }).field, 'email')
  assert.equal(validateTicket({ ...COMMUNITY, email: 'nope' }).field, 'email')
  // Other pads have no Instagram: it's dropped, and the email is still needed
  assert.equal(validateTicket({ ...QUEST, instagram: 'ada' }, { now: NOW }).ticket.instagram, null)
  assert.equal(validateTicket({ ...QUEST, email: '', instagram: 'ada' }, { now: NOW }).field, 'email')
  // The required boxes and blanks
  assert.equal(validateTicket({ ...COMMUNITY, choices: { format: ['online'] } }).field, 'choice:ask')
  assert.match(validateTicket({ ...COMMUNITY, choices: {} }).error, /^Tick at least one for/)
  assert.equal(validateTicket({ ...UGC, choices: { deliverables: ['photos'] } }).field, 'choice:usage')
  assert.match(validateTicket({ ...UGC, choices: { deliverables: ['photos'] } }).error, /^Pick one for/)
  assert.equal(validateTicket({ ...UGC, fields: {} }).field, 'field:brand')
  assert.equal(validateTicket({ ...COMMUNITY, fields: { org: ' ' } }).field, 'field:org')
  assert.equal(validateTicket({ ...UGC, message: '' }).field, 'message')
})

test('Instagram handles: letters, digits, dots and underscores, nothing else', () => {
  for (const handle of BAD_INSTAGRAM) {
    assert.equal(instagramHandle(handle), null, handle)
    assert.equal(validateTicket({ ...COMMUNITY, instagram: handle }).field, 'instagram', handle)
  }
  for (const handle of ['ada', '@ada', 'ada.climbs', '_ada_', 'a1.b2_c3', 'x'.repeat(30), `@${'x'.repeat(30)}`]) assert.ok(instagramHandle(handle), handle)
})

test('an Instagram-only ticket is kept and listed without the handle', async () => {
  const store = memoryStore()
  const res = await handleTickets(post(JSON.stringify(COMMUNITY)), { store, ip: '1.1.1.1', now: NOW, newId: () => 'c1' })
  assert.equal(res.status, 200)
  const { data, metadata } = await store.getWithMetadata('tickets/community/2026-12-12/c1', { type: 'json' })
  assert.deepEqual([data.instagram, data.email], ['ada.climbs', null])
  assert.equal(metadata.hasInstagram, true)
  assert.doesNotMatch(JSON.stringify(metadata), /ada|climbs|Charlotte/i)
})
