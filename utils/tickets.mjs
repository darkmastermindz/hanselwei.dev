// Support tickets (/ticket, netlify/functions/tickets.mjs): the notepads a visitor can tear a
// ticket from, and the one set of rules both the page and the function check a ticket against.
// Each pad is a little printed form in the spirit of novelty desk notepads: a title, a tick-box
// section (pick one, or pick any) and lines to write on. Its paper colour is a pastel with dark ink,
// so the text keeps WCAG AA contrast whatever the pad.

export const TICKET_TYPES = [
  {
    id: 'hug',
    label: 'Send a hug',
    emoji: '🤗',
    pad: 'Hug Voucher',
    tagline: 'Good for one (1) hug. No expiry.',
    paper: 'rose',
    choice: {
      kind: 'checkbox',
      legend: 'This hug is for',
      options: [
        { id: 'rough-day', label: 'A rough day' },
        { id: 'big-win', label: 'A big win' },
        { id: 'too-long', label: "It's been too long" },
        { id: 'just-because', label: 'Just because' }
      ]
    },
    message: { label: 'A few words with it', placeholder: 'Sending this your way because…' }
  },
  {
    id: 'note',
    label: 'Leave a note',
    emoji: '📝',
    pad: 'While You Were Out',
    tagline: 'Someone stopped by. Here is what they said.',
    paper: 'sun',
    choice: {
      kind: 'checkbox',
      legend: 'They',
      options: [
        { id: 'stopped-by', label: 'Stopped by' },
        { id: 'please-reply', label: 'Would like a reply' },
        { id: 'will-return', label: 'Will come back' },
        { id: 'sort-of-urgent', label: 'Say it is sort of urgent' }
      ]
    },
    message: { label: 'Message', placeholder: 'Left you a note about…' }
  },
  {
    id: 'thank-you',
    label: 'Say thank you',
    emoji: '🙏',
    pad: 'Official Thank-You Slip',
    tagline: 'Gratitude, filed in triplicate.',
    paper: 'mint',
    choice: {
      kind: 'checkbox',
      legend: 'Thanks for',
      options: [
        { id: 'code', label: 'Your code' },
        { id: 'writing', label: 'Your writing' },
        { id: 'help', label: 'Your help' },
        { id: 'being-you', label: 'Being you' }
      ]
    },
    message: { label: 'What made it count', placeholder: 'Thank you for…' }
  },
  {
    id: 'bug',
    label: 'Report a bug',
    emoji: '🐛',
    pad: 'Bug Sighting Report',
    tagline: 'Please describe the critter as best you can.',
    paper: 'peach',
    choice: {
      kind: 'radio',
      legend: 'How bad is it?',
      options: [
        { id: 'cosmetic', label: 'Looks a bit off' },
        { id: 'annoying', label: 'Annoying' },
        { id: 'broken', label: 'Something is broken' },
        { id: 'on-fire', label: 'Everything is on fire' }
      ]
    },
    message: { label: 'What happened?', placeholder: 'I clicked … and expected … but saw …' }
  },
  {
    id: 'feature',
    label: 'Request a feature',
    emoji: '✨',
    pad: 'Wish List',
    tagline: 'Wishes granted on a best-effort basis.',
    paper: 'lilac',
    choice: {
      kind: 'radio',
      legend: 'How soon?',
      options: [
        { id: 'someday', label: 'Someday' },
        { id: 'soon', label: 'Soon' },
        { id: 'yesterday', label: 'Yesterday, please' }
      ]
    },
    message: { label: 'I wish this site…', placeholder: 'Had a button that…' }
  },
  {
    id: 'compliment',
    label: 'Give a compliment',
    emoji: '⭐',
    pad: 'Certificate of Awesome',
    tagline: 'Presented for outstanding achievement in:',
    paper: 'sky',
    choice: {
      kind: 'checkbox',
      legend: 'Awarded for',
      options: [
        { id: 'taste', label: 'Great taste' },
        { id: 'ideas', label: 'Clever ideas' },
        { id: 'kindness', label: 'Kind words' },
        { id: 'vibes', label: 'Excellent vibes' }
      ]
    },
    message: { label: 'Citation', placeholder: 'For being the kind of person who…' }
  }
]

export const LIMITS = { message: 2000, name: 80, email: 254 }

const BY_ID = Object.fromEntries(TICKET_TYPES.map(t => [t.id, t]))

// The pad for an id from anywhere (a URL, a request body): only a real pad's own id
export const ticketType = id => (typeof id === 'string' && Object.hasOwn(BY_ID, id) ? BY_ID[id] : null)

// Control characters (but not tabs or new lines), and zero-width and direction marks, are dropped
const UNSEEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g
export const cleanText = (value, max) => (typeof value === 'string' ? value.replace(UNSEEN, '').replace(/\r\n?/g, '\n').trim().slice(0, max) : '')

// A plain address: something@something.tld, no spaces, quotes or angle brackets
export const EMAIL = /^[^\s@<>"'()\\,;:]+@[^\s@<>"'()\\,;:]+\.[^\s@<>"'()\\,;:.]{2,}$/
export const isEmail = value => typeof value === 'string' && value.length <= LIMITS.email && EMAIL.test(value)

// Checks a ticket as sent by the page. Returns { ticket } (only the known fields, cleaned) or
// { error, field } with a message to show next to that field.
export const validateTicket = body => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Bad request', field: null }
  const type = ticketType(body.type)
  if (!type) return { error: 'Pick a notepad first.', field: 'type' }

  const picked = Array.isArray(body.options) ? body.options : []
  if (!Array.isArray(body.options) && body.options !== undefined) return { error: 'Bad request', field: 'options' }
  const known = new Set(type.choice.options.map(o => o.id))
  const options = []
  for (const id of picked) {
    if (typeof id !== 'string' || !known.has(id)) return { error: 'That box is not on this pad.', field: 'options' }
    if (!options.includes(id)) options.push(id)
  }
  if (type.choice.kind === 'radio' && options.length > 1) return { error: 'Pick just one.', field: 'options' }

  const message = cleanText(body.message, LIMITS.message)
  if (!message) return { error: 'Write a few words on the lines.', field: 'message' }

  // Unsigned unless the visitor really asked to sign it
  const signed = body.signed === true
  let name = null
  let email = null
  if (signed) {
    name = cleanText(body.name, LIMITS.name)
    if (!name) return { error: 'Add your name, or leave it unsigned.', field: 'name' }
    email = cleanText(body.email, LIMITS.email)
    if (!isEmail(email)) return { error: 'Add an email address I can reply to, like you@example.com.', field: 'email' }
  }

  return { ticket: { type: type.id, options, message, signed, name, email } }
}
