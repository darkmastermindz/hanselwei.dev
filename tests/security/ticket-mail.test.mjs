// Ticket emails and calendar invites (netlify/lib/ticketMail.mjs, netlify/functions/tickets.mjs):
// every ticket reaches the owner, a sidequest's invite reaches both of them, nothing a visitor
// wrote can add lines to the invite or markup to the email, invites to one address are capped,
// and mail that fails never loses the ticket
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { INVITE_LIMIT, handleTickets } from '../../netlify/functions/tickets.mjs'
import { buildIcs, foldLine, icsText, resendMailer, ticketEmails, zonedToUtc } from '../../netlify/lib/ticketMail.mjs'
import { validateTicket } from '../../utils/tickets.mjs'
import { XSS_HTML } from './payloads.mjs'

const OWNER = 'owner@example.com'
const NOW = Date.UTC(2026, 11, 12, 15)
const SITE = 'https://www.hanselwei.dev'
const QUEST = {
  type: 'sidequest',
  fields: { title: 'Sunrise hike', date: '2026-12-20', start: '06:30', end: '10:00', timezone: 'America/New_York', location: 'Crowders Mountain, Kings Pinnacle trailhead' },
  choices: { how: ['in-person'], remind: ['1-day'], bring: ['water'] },
  message: 'Up to the pinnacle for sunrise.',
  name: 'Ada',
  email: 'ada@example.com',
  phone: '+1 704 555 0123'
}
const checked = (body = QUEST) => {
  const { ticket, error } = validateTicket(body, { now: NOW })
  assert.ok(ticket, error)
  return ticket
}
// The invite's lines, unfolded
const unfold = ics => ics.replace(/\r\n /g, '').split('\r\n').filter(Boolean)

const memoryStore = () => {
  const blobs = new Map()
  let version = 0
  return {
    blobs,
    get: async (key, { type } = {}) => (blobs.has(key) ? (type === 'json' ? JSON.parse(blobs.get(key).text) : blobs.get(key).text) : null),
    getWithMetadata: async (key, { type } = {}) =>
      blobs.has(key) ? { data: type === 'json' ? JSON.parse(blobs.get(key).text) : blobs.get(key).text, etag: blobs.get(key).etag, metadata: blobs.get(key).metadata ?? {} } : null,
    setJSON: async (key, value, { onlyIfNew, onlyIfMatch, metadata } = {}) => {
      const current = blobs.get(key)
      if ((onlyIfNew && current) || (onlyIfMatch && current?.etag !== onlyIfMatch)) return { modified: false }
      blobs.set(key, { text: JSON.stringify(value), etag: `"${++version}"`, metadata })
      return { modified: true }
    }
  }
}
const post = body => new Request(`${SITE}/api/tickets`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE, 'sec-fetch-site': 'same-origin' }, body: JSON.stringify(body) })
const fakeMailer = (ok = true) => {
  const sent = []
  const mailer = async email => {
    sent.push(email)
    if (ok instanceof Error) throw ok
    return ok
  }
  return { sent, mailer }
}

test('wall-clock times become the right UTC instants, across daylight saving', () => {
  assert.equal(new Date(zonedToUtc('2026-12-20', '06:30', 'America/New_York')).toISOString(), '2026-12-20T11:30:00.000Z')
  assert.equal(new Date(zonedToUtc('2026-07-04', '10:00', 'America/New_York')).toISOString(), '2026-07-04T14:00:00.000Z')
  assert.equal(new Date(zonedToUtc('2026-07-04', '10:00', 'America/Phoenix')).toISOString(), '2026-07-04T17:00:00.000Z')
  assert.equal(new Date(zonedToUtc('2026-03-08', '12:00', 'America/New_York')).toISOString(), '2026-03-08T16:00:00.000Z')
  assert.equal(new Date(zonedToUtc('2026-12-20', '09:00', 'Asia/Tokyo')).toISOString(), '2026-12-20T00:00:00.000Z')
  assert.equal(new Date(zonedToUtc('2026-12-20', '09:00', 'UTC')).toISOString(), '2026-12-20T09:00:00.000Z')
})

test('a sidequest invite has every detail, both of them as attendees, and a reminder', () => {
  const ics = buildIcs(checked(), { id: 'q1', owner: OWNER, now: NOW })
  assert.ok(ics.endsWith('\r\n'))
  assert.doesNotMatch(ics.replace(/\r\n/g, ''), /[\r\n]/, 'only CRLF line breaks')
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `folded: ${line}`)
  const lines = unfold(ics)
  for (const want of [
    'METHOD:REQUEST',
    'UID:sidequest-q1@hanselwei.dev',
    'DTSTART:20261220T113000Z',
    'DTEND:20261220T150000Z',
    'SUMMARY:🗺️ Sunrise hike',
    'LOCATION:Crowders Mountain\\, Kings Pinnacle trailhead',
    `ORGANIZER;CN="Hansel Wei":mailto:${OWNER}`,
    `ATTENDEE;CN="Hansel Wei";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${OWNER}`,
    'ATTENDEE;CN="Ada";ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:ada@example.com',
    'TRIGGER:-P1D'
  ]) assert.ok(lines.includes(want), want)
  const description = lines.find(l => l.startsWith('DESCRIPTION:Up'))
  assert.match(description, /Meeting: In person\\nBring: Water\\nProposed by: Ada <ada@example\.com>\\nCallback number: \+1 704 555 0123/)
})

test('nothing a visitor writes can add lines, events or attendees to the invite', () => {
  const evil = 'x\nEND:VEVENT\nBEGIN:VEVENT\nATTENDEE:mailto:evil@example.com\r\nORGANIZER:mailto:evil@example.com;a,b\\'
  const ticket = checked({
    ...QUEST,
    fields: { ...QUEST.fields, title: evil, location: evil },
    message: evil,
    name: 'Ada";ROLE=CHAIR:mailto:evil@example.com'
  })
  const lines = unfold(buildIcs(ticket, { id: 'q1"\r\nX:y', owner: OWNER, now: NOW }))
  assert.equal(lines.filter(l => l === 'BEGIN:VEVENT').length, 1)
  assert.equal(lines.filter(l => l.startsWith('ATTENDEE')).length, 2)
  assert.equal(lines.filter(l => l.startsWith('ORGANIZER')).length, 1)
  assert.ok(lines.every(l => /^[A-Z-]+[;:]/.test(l)), 'every line is a property')
  assert.ok(lines.includes('UID:sidequest-q1Xy@hanselwei.dev'))
  assert.ok(lines.some(l => l.startsWith('ATTENDEE;CN="Ada;ROLE=CHAIR:mailto:evil@example.com";ROLE=REQ-PARTICIPANT')))
  assert.equal(icsText('a;b,c\\d\ne'), String.raw`a\;b\,c\\d\ne`)
})

test('folding never splits a character', () => {
  const line = `SUMMARY:${'💚é'.repeat(60)}`
  const folded = foldLine(line)
  assert.equal(folded.replace(/\r\n /g, ''), line)
  for (const part of folded.split('\r\n')) assert.ok(Buffer.byteLength(part) <= 75)
})

test('emails: the owner gets every ticket, the visitor only a sidequest invite', () => {
  const hug = checked({ type: 'hug', choices: { for: ['big-win'] }, message: 'Congrats!' })
  const [toOwner, extra] = ticketEmails(hug, { id: 'h1', owner: OWNER, now: NOW })
  assert.equal(extra, undefined)
  assert.deepEqual(toOwner.to, [OWNER])
  assert.equal(toOwner.replyTo, undefined)
  assert.equal(toOwner.attachments, undefined)
  assert.match(toOwner.subject, /^🤗 Hug Voucher: Congrats!$/)
  assert.match(toOwner.text, /This hug is for: A big win/)

  const brunch = checked({ type: 'brunch', choices: { what: ['coffee'], where: ['charlotte'] }, message: '', name: 'Ada', email: 'ada@example.com' })
  const [brunchMail, none] = ticketEmails(brunch, { id: 'b1', owner: OWNER, now: NOW })
  assert.equal(none, undefined, 'brunch has no date, so no invite')
  assert.equal(brunchMail.replyTo, 'ada@example.com')
  assert.match(brunchMail.text, /Where: Charlotte local only, CLT forever 💚/)

  const [ownerInvite, visitorInvite] = ticketEmails(checked(), { id: 'q1', owner: OWNER, now: NOW })
  assert.deepEqual(ownerInvite.to, [OWNER])
  assert.equal(ownerInvite.replyTo, 'ada@example.com')
  assert.deepEqual(visitorInvite.to, ['ada@example.com'])
  assert.equal(visitorInvite.replyTo, OWNER)
  for (const mail of [ownerInvite, visitorInvite]) {
    assert.equal(mail.attachments.length, 1)
    assert.equal(mail.attachments[0].content_type, 'text/calendar; charset=utf-8; method=REQUEST')
    assert.match(Buffer.from(mail.attachments[0].content, 'base64').toString(), /^BEGIN:VCALENDAR\r\n/)
  }
  assert.throws(() => ticketEmails(hug, { id: 'h1', owner: '', now: NOW }))
})

test('emails show what visitors wrote as text, and subjects stay on one line', () => {
  for (const html of XSS_HTML) {
    const ticket = checked({ ...QUEST, fields: { ...QUEST.fields, title: html.slice(0, 120) || 'x' }, message: html || 'x', name: html.slice(0, 80) || 'x' })
    for (const mail of ticketEmails(ticket, { id: 'q1', owner: OWNER, now: NOW })) {
      assert.doesNotMatch(mail.html, /<(?!\/?(?:div|p|table|tr|th|td)\b)[a-z!?/]/i, html)
      assert.doesNotMatch(mail.html, /<(?:div|p|table|tr|th|td)\b[^>]*\bon\w+=/i, html)
      assert.doesNotMatch(mail.subject, /[\r\n\u2028\u2029]/, html)
    }
  }
})

test('the function sends to both for a sidequest, to the owner for the rest, and says so', async () => {
  const store = memoryStore()
  const { sent, mailer } = fakeMailer()
  const send = (body, id) => handleTickets(post(body), { store, ip: '1.1.1.1', secret: 's', now: NOW, newId: () => id, mailer, owner: OWNER })
  assert.deepEqual(await (await send(QUEST, 'q1')).json(), { id: 'q1', type: 'sidequest', emailed: true, invited: true })
  assert.deepEqual(sent.map(m => m.to[0]), [OWNER, 'ada@example.com'])
  assert.deepEqual(await (await send({ type: 'hug', choices: { for: ['big-win'] }, message: '' }, 'h1')).json(), { id: 'h1', type: 'hug', emailed: true, invited: false })
  assert.equal(sent.length, 3)
})

test(`invites to one address stop after ${INVITE_LIMIT} a day; the owner still gets every ticket`, async () => {
  const store = memoryStore()
  const { sent, mailer } = fakeMailer()
  const replies = []
  for (let i = 0; i < INVITE_LIMIT + 2; i++) {
    const ip = `10.0.0.${i}` // different visitors, the same target address
    replies.push(await (await handleTickets(post({ ...QUEST, email: i % 2 ? 'ADA@example.com' : 'ada@example.com' }), { store, ip, secret: 's', now: NOW, mailer, owner: OWNER })).json())
  }
  assert.deepEqual(replies.map(r => r.invited), [...Array(INVITE_LIMIT).fill(true), false, false])
  assert.ok(replies.every(r => r.emailed))
  assert.equal(sent.filter(m => m.to[0] === OWNER).length, INVITE_LIMIT + 2)
  assert.equal(sent.filter(m => m.to[0] !== OWNER).length, INVITE_LIMIT)
  for (const key of store.blobs.keys()) assert.doesNotMatch(key, /@|example\.com/i, 'no address in keys')
})

test('mail that fails, or no mail set up, still keeps the ticket', async () => {
  for (const [mailer, owner] of [[fakeMailer(false).mailer, OWNER], [fakeMailer(new Error('boom')).mailer, OWNER], [null, OWNER], [fakeMailer().mailer, '']]) {
    const store = memoryStore()
    const res = await handleTickets(post(QUEST), { store, ip: '1.1.1.1', now: NOW, newId: () => 'q1', mailer, owner })
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.emailed, false)
    assert.ok([...store.blobs.keys()].includes('tickets/sidequest/2026-12-12/q1'))
  }
})

test('Resend gets the message as JSON with the key in the header', async () => {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    return new Response('{"id":"x"}', { status: 200 })
  }
  const [toOwner] = ticketEmails(checked(), { id: 'q1', owner: OWNER, now: NOW })
  assert.equal(await resendMailer({ apiKey: 'k', from: 'Tickets <tickets@example.com>', fetchImpl })(toOwner), true)
  assert.equal(calls[0].url, 'https://api.resend.com/emails')
  assert.equal(calls[0].init.headers.authorization, 'Bearer k')
  const body = JSON.parse(calls[0].init.body)
  assert.deepEqual(Object.keys(body).sort(), ['attachments', 'from', 'html', 'reply_to', 'subject', 'text', 'to'])
  assert.equal(body.reply_to, 'ada@example.com')
  const refused = async () => new Response('{}', { status: 422 })
  assert.equal(await resendMailer({ apiKey: 'k', from: 'x', fetchImpl: refused })(toOwner), false)
})

test('with no TICKETS_TO, tickets go to the site owner from config.toml', async () => {
  const { ownerEmails } = await import('../../netlify/lib/owners.mjs')
  const source = (await import('node:fs')).readFileSync(new URL('../../netlify/functions/tickets.mjs', import.meta.url), 'utf8')
  assert.match(source, /owner: process\.env\.TICKETS_TO \|\| ownerEmails\(\)\[0\] \|\| ''/)
  assert.ok(ownerEmails().length >= 1)
  assert.ok(ownerEmails().every(e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e)))
})

test('a holiday card is stamped with the season it was sent in, by the server, not the page', async () => {
  const store = memoryStore()
  const { sent, mailer } = fakeMailer()
  const card = { type: 'holiday', choices: { wishing: ['cozy'], signoff: ['cheers'] }, message: 'Happy holidays!', theme: 'Spooky <b>', fields: { x: 1 } }
  const send = (at, id) => handleTickets(post(card), { store, ip: '1.1.1.1', now: at, newId: () => id, mailer, owner: OWNER })
  assert.deepEqual(await (await send(NOW, 'c1')).json(), { id: 'c1', type: 'holiday', emailed: true, invited: false, theme: 'Holiday lights' })
  const kept = await store.getWithMetadata('tickets/holiday/2026-12-12/c1', { type: 'json' })
  assert.deepEqual(kept.data.theme, { name: 'Holiday lights', emoji: '🎄' })
  assert.equal(kept.metadata.theme, 'Holiday lights')
  assert.match(sent[0].subject, /^🎄 Holiday Card \(Holiday lights\): Happy holidays!$/)
  assert.match(sent[0].text, /Season: 🎄 Holiday lights/)
  // A week later the theme has moved on; other tickets get no theme
  assert.equal((await (await send(Date.UTC(2026, 11, 19, 15), 'c2')).json()).theme, 'Holidays')
  const hug = await handleTickets(post({ type: 'hug', choices: { for: ['big-win'] }, message: '' }), { store, ip: '1.1.1.1', now: NOW, newId: () => 'h1' })
  assert.equal((await hug.json()).theme, undefined)
  assert.equal((await store.get('tickets/hug/2026-12-12/h1', { type: 'json' })).theme, undefined)
})

test('an Instagram-only ticket says where to reach them, with no reply-to address', () => {
  const { ticket } = validateTicket({
    type: 'community',
    fields: { org: 'Charlotte Climbing Club' },
    choices: { ask: ['speaking'] },
    message: 'A talk at our winter meetup?',
    name: 'Ada',
    instagram: '@ada.climbs'
  })
  const emails = ticketEmails(ticket, { id: 'c1', owner: OWNER, now: NOW })
  assert.equal(emails.length, 1, 'only the owner is emailed')
  const [mail] = emails
  assert.deepEqual(mail.to, [OWNER])
  assert.equal(mail.replyTo, undefined)
  assert.match(mail.text, /From: Ada \(@ada\.climbs\)/)
  assert.match(mail.text, /Instagram: @ada\.climbs \(https:\/\/www\.instagram\.com\/ada\.climbs\/\)/)
  assert.match(mail.text, /reach out on Instagram at @ada\.climbs/)
  assert.match(mail.text, /I'd love help with: Speaking at a meetup or event/)
  const both = ticketEmails(validateTicket({ ...ticket, instagram: 'ada', email: 'ada@example.com' }).ticket, { id: 'c2', owner: OWNER, now: NOW })
  assert.equal(both[0].replyTo, 'ada@example.com')
})
