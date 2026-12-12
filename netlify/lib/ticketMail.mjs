// Emails for support tickets (netlify/functions/tickets.mjs): every ticket goes to the owner's
// inbox (TICKETS_TO, or the site owner's address from config.toml), and a ticket that's an event (a sidequest, with a date and times) also comes
// with a calendar invite (an .ics file, RFC 5545), sent to the owner and to the visitor who
// proposed it.
//
// Mail is sent through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email)
// when RESEND_API_KEY is set; without it nothing is sent and the ticket is still
// stored. The sender (TICKETS_FROM) must be on a domain verified in Resend.
//
// Everything a visitor wrote is plain text here: escaped for HTML in the email body, escaped and
// folded for the calendar file, and kept to one line where it lands in a header (the subject).
// Addresses were checked by validateTicket (utils/tickets.mjs): no line breaks, quotes or brackets.
import { TIME_ZONES, isEmail, ticketType } from '../../utils/tickets.mjs'

const SITE = 'hanselwei.dev'
const OWNER_NAME = 'Hansel Wei'

// ---------------------------------------------------------------------------------------------
// Time: a wall-clock date and time in an IANA time zone, as a UTC instant

// How far ahead of UTC the zone is at that instant, in milliseconds
const zoneOffset = (utcMs, timeZone) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(utcMs))
      .map(p => [p.type, p.value])
  )
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second)
  return asUtc - utcMs
}

// "2026-12-20" "06:30" "America/New_York" -> the UTC instant (ms). Checked twice so a time near a
// daylight saving change lands on the right side of it.
export const zonedToUtc = (date, time, timeZone) => {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  const wall = Date.UTC(y, m - 1, d, h, min)
  let utc = wall - zoneOffset(wall, timeZone)
  utc = wall - zoneOffset(utc, timeZone)
  return utc
}

const icsTime = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

// ---------------------------------------------------------------------------------------------
// The calendar file

// TEXT values: backslash, semicolon, comma and new lines escaped (RFC 5545 3.3.11)
export const icsText = value => String(value ?? '').replace(/\r\n?/g, '\n').replace(/[\\;,]/g, c => `\\${c}`).replace(/\n/g, '\\n')
// A parameter value (a name): quoted, with no quotes or control characters left in it
const icsParam = value => `"${String(value ?? '').replace(/[\u0000-\u001f\u007f"]/g, '').slice(0, 80)}"`

// Lines longer than 75 bytes are folded: a line break and a space, never inside a character
export const foldLine = line => {
  const out = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  out.push(current)
  return out.join('\r\n ')
}

const REMINDERS = { '15-min': '-PT15M', '1-hour': '-PT1H', '1-day': '-P1D' }

const optionLabels = (type, group, ids) => type.choices.find(g => g.id === group)?.options.filter(o => ids.includes(o.id)).map(o => o.label) ?? []

// Whether a ticket is an event (it has a date and times): only those get an invite
export const isEvent = ticket => Boolean(ticket.fields?.date && ticket.fields?.start && ticket.fields?.end && ticket.fields?.timezone)

// The invite for an event ticket, from the owner (the organizer) to both of them
export const buildIcs = (ticket, { id, owner, now = Date.now() }) => {
  const type = ticketType(ticket.type)
  const { title, date, start, end, timezone, location } = ticket.fields
  const how = optionLabels(type, 'how', ticket.choices.how ?? [])
  const bring = optionLabels(type, 'bring', ticket.choices.bring ?? [])
  const description = [
    ticket.message,
    '',
    how.length ? `Meeting: ${how.join(', ')}` : null,
    bring.length ? `Bring: ${bring.join(', ')}` : null,
    `Proposed by: ${ticket.name} <${ticket.email}>`,
    ticket.phone ? `Callback number: ${ticket.phone}` : null,
    `Sidequest ticket #${id} from ${SITE}/ticket`
  ].filter(line => line !== null)
  const reminder = REMINDERS[(ticket.choices.remind ?? [])[0]]
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${SITE}//Support tickets//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:sidequest-${String(id).replace(/[^A-Za-z0-9-]/g, '')}@${SITE}`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(zonedToUtc(date, start, timezone))}`,
    `DTEND:${icsTime(zonedToUtc(date, end, timezone))}`,
    `SUMMARY:${icsText(`🗺️ ${title}`)}`,
    `LOCATION:${icsText(location)}`,
    `DESCRIPTION:${icsText(description.join('\n'))}`,
    `ORGANIZER;CN=${icsParam(OWNER_NAME)}:mailto:${owner}`,
    `ATTENDEE;CN=${icsParam(OWNER_NAME)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${owner}`,
    `ATTENDEE;CN=${icsParam(ticket.name)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${ticket.email}`,
    'STATUS:TENTATIVE',
    'SEQUENCE:0',
    ...(reminder ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`, `TRIGGER:${reminder}`, 'END:VALARM'] : []),
    'END:VEVENT',
    'END:VCALENDAR'
  ]
  return `${lines.map(foldLine).join('\r\n')}\r\n`
}

// ---------------------------------------------------------------------------------------------
// The emails

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const oneLine = (value, max = 120) => String(value ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max)

// What the ticket says, as label/value rows: the blanks, the ticks, the contact details
export const ticketRows = ticket => {
  const type = ticketType(ticket.type)
  const rows = ticket.theme ? [['Season', `${ticket.theme.emoji} ${ticket.theme.name}`.trim()]] : []
  for (const field of type.fields ?? []) {
    const value = ticket.fields[field.id]
    rows.push([field.label.split(' (')[0], field.input === 'select' ? (TIME_ZONES.find(z => z.id === value)?.label ?? value) : value])
  }
  for (const group of type.choices) {
    const ids = ticket.choices[group.id] ?? []
    const picked = optionLabels(type, group.id, ids)
    const notes = group.options.filter(o => o.note && ids.includes(o.id)).map(o => o.note)
    if (picked.length) rows.push([group.legend, [...picked, ...notes].join(', ')])
  }
  rows.push(['From', !ticket.signed ? 'Unsigned' : ticket.email ? `${ticket.name} <${ticket.email}>` : `${ticket.name} (@${ticket.instagram})`])
  if (ticket.phone) rows.push(['Callback number', ticket.phone])
  if (ticket.instagram) rows.push(['Instagram', `@${ticket.instagram} (https://www.instagram.com/${ticket.instagram}/)`])
  return rows
}

const textBody = (intro, rows, message, outro) =>
  [intro, '', ...rows.map(([k, v]) => `${k}: ${v}`), '', message ? `${message}\n` : null, outro].filter(x => x !== null).join('\n')

const htmlBody = (intro, rows, message, outro) =>
  `<div style="font-family:system-ui,sans-serif;line-height:1.5;color:#1c1917">` +
  `<p>${escapeHtml(intro)}</p>` +
  `<table cellpadding="4" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><th align="left" style="padding-right:12px">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</table>` +
  (message ? `<p style="white-space:pre-wrap;border-left:3px solid #a855f7;padding-left:12px">${escapeHtml(message)}</p>` : '') +
  `<p style="color:#57534e">${escapeHtml(outro)}</p></div>`

// The emails a ticket sends: one to the owner, and for an event, the invite to the visitor as well.
// Each is { to, subject, text, html, replyTo?, attachments? }.
export const ticketEmails = (ticket, { id, owner, now = Date.now() }) => {
  if (!isEmail(owner)) throw new Error('ticketEmails: no owner address')
  const type = ticketType(ticket.type)
  const rows = ticketRows(ticket)
  const event = isEvent(ticket)
  const invite = event
    ? [{ filename: 'sidequest.ics', content: Buffer.from(buildIcs(ticket, { id, owner, now })).toString('base64'), content_type: 'text/calendar; charset=utf-8; method=REQUEST' }]
    : undefined
  const what = event ? oneLine(ticket.fields.title) : oneLine(ticket.message, 60) || rows.find(([k]) => k !== 'From')?.[1] || 'a new ticket'
  const intro = `A new ${type.pad} ticket (#${id}) from ${SITE}/ticket.`
  const outro = !ticket.signed ? 'It was sent unsigned.' : ticket.email ? 'Reply to this email to write back.' : `No email given: reach out on Instagram at @${ticket.instagram}.`

  const emails = [
    {
      to: [owner],
      subject: oneLine(`${ticket.theme?.emoji || type.emoji} ${type.pad}${ticket.theme ? ` (${ticket.theme.name})` : ''}: ${what}`, 150),
      ...(ticket.signed && ticket.email && { replyTo: ticket.email }),
      text: textBody(intro, rows, ticket.message, outro),
      html: htmlBody(intro, rows, ticket.message, outro),
      ...(invite && { attachments: invite })
    }
  ]
  if (event) {
    const hello = `Hi ${oneLine(ticket.name, 80)}! Here's the calendar invite for the sidequest you proposed on ${SITE}. Hansel has a copy too, and will confirm or suggest another time.`
    const bye = "If you didn't propose this, you can ignore this email."
    emails.push({
      to: [ticket.email],
      subject: oneLine(`Sidequest invite: ${ticket.fields.title}`, 150),
      replyTo: owner,
      text: textBody(hello, rows, ticket.message, bye),
      html: htmlBody(hello, rows, ticket.message, bye),
      attachments: invite
    })
  }
  return emails
}

// Sends one email through Resend. Resolves true when it was accepted.
export const resendMailer =
  ({ apiKey, from, fetchImpl = fetch }) =>
  async email => {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from,
        to: email.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
        ...(email.replyTo && { reply_to: email.replyTo }),
        ...(email.attachments && { attachments: email.attachments })
      }),
      signal: AbortSignal.timeout(8000)
    })
    return res.ok
  }
