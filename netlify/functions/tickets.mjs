// POST /api/tickets { type, choices, fields?, message, signed, name?, email?, phone? } -> { id, type }
//
// A support ticket torn off one of the notepads at /ticket (utils/tickets.mjs has the pads and the
// rules, the same ones the page checks before sending). Tickets are kept in the "tickets" Netlify
// Blobs store, one JSON document each under tickets/<type>/<day>/<id>, so each kind can be listed
// on its own. Each carries metadata (ticketMetadata: its pad, when, what was ticked, whether it's
// signed, and a sidequest's date and times) so a list can be read without opening every ticket;
// names, addresses and words stay in the ticket itself.
//
// Once saved, it's emailed to the owner (TICKETS_TO, or the site owner's address in config.toml), and a sidequest's calendar invite goes to the
// owner and to the visitor (netlify/lib/ticketMail.mjs, through Resend). Invites to any one visitor
// address are capped at INVITE_LIMIT a day, so the form can't be used to mail strangers. Mail that
// fails doesn't lose the ticket: the reply says what was sent ({ emailed, invited }).
//
// Only the site's own pages can send one (Origin and Sec-Fetch-Site, as /api/kudos). Each visitor
// can send up to DAILY_LIMIT a day: a counter keyed by an HMAC of their network and the day (so no
// address is stored) is raised with onlyIfMatch on its ETag before the ticket is written. Nothing
// a visitor wrote is logged.
import { createHmac, randomUUID } from 'node:crypto'
import { getStore } from '@netlify/blobs'
import { ticketMetadata, ticketType, validateTicket } from '../../utils/tickets.mjs'
import { visitorNet } from './kudos.mjs'
import { isEvent, resendMailer, ticketEmails } from '../lib/ticketMail.mjs'
import { ownerEmails } from '../lib/owners.mjs'
import seasons from '../../data/seasons.generated.mjs'
import { themeFor } from '../../utils/seasons.mjs'
import { dayIn } from '../../utils/coinBubble.mjs'

const MAX_BODY = 8 * 1024
export const DAILY_LIMIT = 10
export const INVITE_LIMIT = 3
const MAX_TRIES = 6
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } })

// Raises today's count for this visitor; false once they're at the limit (or it's too busy)
const takeOne = async (store, key, limit = DAILY_LIMIT) => {
  for (let i = 0; i < MAX_TRIES; i++) {
    const current = await store.getWithMetadata(key, { type: 'json' })
    const used = Number.isSafeInteger(current?.data) && current.data > 0 ? current.data : 0
    if (used >= limit) return false
    const { modified } = await store.setJSON(key, used + 1, current ? { onlyIfMatch: current.etag } : { onlyIfNew: true })
    if (modified) return true
  }
  return false
}

// Sends the ticket's emails; never throws. Returns { emailed, invited }.
const sendMail = async ({ ticket, id, now, day, store, secret, mailer, owner }) => {
  const result = { emailed: false, invited: false }
  if (!mailer || !owner) return result
  try {
    const [toOwner, toVisitor] = ticketEmails(ticket, { id, owner, now })
    result.emailed = await mailer(toOwner).catch(() => false)
    if (toVisitor && isEvent(ticket)) {
      const who = createHmac('sha256', `ticket-invites:${secret}`).update(`${ticket.email.toLowerCase()}\n${day}`).digest('hex')
      if (await takeOne(store, `invites/${day}/${who}`, INVITE_LIMIT)) result.invited = await mailer(toVisitor).catch(() => false)
    }
  } catch (err) {
    console.error('tickets: could not send mail', err?.name ?? 'error')
  }
  if (!result.emailed) console.error(`tickets: ticket ${id} was not emailed`)
  return result
}

export const handleTickets = async (req, { store, ip = '', secret = '', now = Date.now(), origins = [], newId = randomUUID, mailer = null, owner = '' }) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, { allow: 'POST' })
  const allowed = new Set([new URL(req.url).origin, ...origins])
  const site = req.headers.get('sec-fetch-site')
  if (!allowed.has(req.headers.get('origin')) || (site && site !== 'same-origin')) return json({ error: 'Forbidden' }, 403)

  const raw = await req.text()
  if (raw.length > MAX_BODY) return json({ error: 'Too large' }, 413)
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'Bad request' }, 400)
  }
  const { ticket: checked, error, field } = validateTicket(body, { now })
  if (!checked) return json({ error, field }, 400)
  // A holiday card notes the site's seasonal theme it was sent under (Eastern time, as the site)
  const season = ticketType(checked.type).seasonal ? themeFor(seasons, dayIn(new Date(now))) : null
  const ticket = season ? { ...checked, theme: { name: season.name, emoji: season.emoji[0] ?? '' } } : checked

  const day = new Date(now).toISOString().slice(0, 10)
  const visitor = createHmac('sha256', `tickets:${secret}`).update(`${visitorNet(ip)}\n${day}`).digest('hex')
  try {
    if (!(await takeOne(store, `limits/${day}/${visitor}`))) {
      return json({ error: "That's a lot of tickets for one day. Try again tomorrow!" }, 429, { 'retry-after': '3600' })
    }
    const id = newId()
    const at = new Date(now).toISOString()
    await store.setJSON(`tickets/${ticket.type}/${day}/${id}`, { ...ticket, id, at }, { metadata: ticketMetadata(ticket, { id, at }) })
    console.log(`ticket ${id} (${ticket.type})`)
    const { emailed, invited } = await sendMail({ ticket, id, now, day, store, secret, mailer, owner })
    return json({ id, type: ticket.type, emailed, invited, ...(ticket.theme && { theme: ticket.theme.name }) })
  } catch (err) {
    console.error('tickets: could not save', err?.name ?? 'error')
    return json({ error: "The ticket didn't go through. Try again in a minute." }, 503)
  }
}

export default async (req, context) =>
  handleTickets(req, {
    store: getStore({ name: 'tickets', consistency: 'strong' }),
    ip: context?.ip ?? '',
    secret: process.env.GITHUB_CLIENT_SECRET ?? '',
    origins: [process.env.URL, process.env.DEPLOY_URL, process.env.DEPLOY_PRIME_URL].filter(Boolean).map(u => new URL(u).origin),
    // TICKETS_TO, else the site owner's address (config.toml [access.github], via access.mjs)
    owner: process.env.TICKETS_TO || ownerEmails()[0] || '',
    mailer: process.env.RESEND_API_KEY
      ? resendMailer({ apiKey: process.env.RESEND_API_KEY, from: process.env.TICKETS_FROM || 'Support Tickets <tickets@hanselwei.dev>' })
      : null
  })

export const config = { path: '/api/tickets' }
