// Support tickets (/ticket, netlify/functions/tickets.mjs): the notepads a visitor can tear a
// ticket from, and the one set of rules both the page and the function check a ticket against.
// Each pad is a little printed form in the spirit of novelty desk notepads: a title, tick-box
// sections (pick one, or tick any), sometimes blanks to fill in, and lines to write on. Its paper
// colour is a pastel with dark ink, so the text keeps WCAG AA contrast whatever the pad.
//
// A pad:
//   choices  tick-box groups: { id, kind: 'radio' | 'checkbox', legend, required?, options }
//            an option is { id, label, note?, needsContact? }: a note shows on the sheet while it's
//            ticked; ticking a needsContact option means the sheet must be signed
//   fields   blanks to fill in: { id, label, input: 'text' | 'date' | 'time' | 'select', max?, options? }
//            (all required)
//   contact  { required: name and email must be given, phone: 'none' | 'optional' | 'required',
//            instagram?: an Instagram handle may stand in for the email (one of the two is needed) }
//   message  { label, placeholder, required }: when not required, a sheet needs words or a tick

export const TIME_ZONES = [
  { id: 'America/New_York', label: 'Eastern (New York, Charlotte)' },
  { id: 'America/Chicago', label: 'Central (Chicago)' },
  { id: 'America/Denver', label: 'Mountain (Denver)' },
  { id: 'America/Phoenix', label: 'Arizona (Phoenix)' },
  { id: 'America/Los_Angeles', label: 'Pacific (Los Angeles)' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Berlin', label: 'Central Europe (Berlin)' },
  { id: 'Asia/Tokyo', label: 'Japan (Tokyo)' },
  { id: 'UTC', label: 'Coordinated Universal Time' }
]

const NO_CONTACT = { required: false, phone: 'none' }

export const TICKET_TYPES = [
  {
    id: 'hug',
    label: 'Send a Hug',
    emoji: '🤗',
    pad: 'Hug Voucher',
    tagline: 'Good for one (1) hug. No expiry.',
    paper: 'rose',
    choices: [
      {
        id: 'for',
        kind: 'checkbox',
        legend: 'This hug is for',
        options: [
          { id: 'rough-day', label: 'A rough day' },
          { id: 'big-win', label: 'A big win' },
          { id: 'too-long', label: "It's been too long" },
          { id: 'just-because', label: 'Just because' }
        ]
      },
      {
        id: 'size',
        kind: 'radio',
        legend: 'Hug size',
        options: [
          { id: 'side', label: 'Side hug' },
          { id: 'bear', label: 'Bear hug' },
          { id: 'from-afar', label: 'Air hug from afar' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'A few words with it', placeholder: 'Sending this your way because…', required: false }
  },
  {
    id: 'note',
    label: 'Leave a Note',
    emoji: '📝',
    pad: 'While You Were Out',
    tagline: 'Someone stopped by. Here is what they said.',
    paper: 'sun',
    choices: [
      {
        id: 'they',
        kind: 'checkbox',
        legend: 'They',
        options: [
          { id: 'stopped-by', label: 'Stopped by' },
          { id: 'please-reply', label: 'Would like a reply' },
          { id: 'will-return', label: 'Will come back' },
          { id: 'sort-of-urgent', label: 'Say it is sort of urgent' }
        ]
      },
      {
        id: 'about',
        kind: 'checkbox',
        legend: 'About',
        options: [
          { id: 'work', label: 'Work' },
          { id: 'writing', label: 'Something you wrote' },
          { id: 'hello', label: 'Just saying hi' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'Message', placeholder: 'Left you a note about…', required: false }
  },
  {
    id: 'thank-you',
    label: 'Say Thank You',
    emoji: '🙏',
    pad: 'Official Thank-You Slip',
    tagline: 'Gratitude, filed in triplicate.',
    paper: 'mint',
    choices: [
      {
        id: 'for',
        kind: 'checkbox',
        legend: 'Thanks for',
        options: [
          { id: 'code', label: 'Your code' },
          { id: 'writing', label: 'Your writing' },
          { id: 'help', label: 'Your help' },
          { id: 'being-you', label: 'Being you' }
        ]
      },
      {
        id: 'delivered',
        kind: 'radio',
        legend: 'Delivered with',
        options: [
          { id: 'smile', label: 'A smile' },
          { id: 'high-five', label: 'A high five' },
          { id: 'dance', label: 'A small happy dance' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'What made it count', placeholder: 'Thank you for…', required: false }
  },
  {
    id: 'compliment',
    label: 'Give Compliment',
    emoji: '⭐',
    pad: 'Certificate of Awesome',
    tagline: 'Presented for outstanding achievement in:',
    paper: 'sky',
    choices: [
      {
        id: 'for',
        kind: 'checkbox',
        legend: 'Awarded for',
        options: [
          { id: 'taste', label: 'Great taste' },
          { id: 'ideas', label: 'Clever ideas' },
          { id: 'kindness', label: 'Kind words' },
          { id: 'vibes', label: 'Excellent vibes' }
        ]
      },
      {
        id: 'level',
        kind: 'radio',
        legend: 'Level',
        options: [
          { id: 'nice', label: 'Nice' },
          { id: 'great', label: 'Great' },
          { id: 'legendary', label: 'Legendary' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'Citation', placeholder: 'For being the kind of person who…', required: false }
  },
  {
    id: 'ask',
    label: 'Ask Me Anything',
    emoji: '🎤',
    pad: 'Ask Me Anything',
    tagline: 'No question too big, too small, or too weird.',
    paper: 'ice',
    choices: [
      {
        id: 'about',
        kind: 'checkbox',
        legend: "It's about",
        options: [
          { id: 'career', label: 'Code and career' },
          { id: 'outdoors', label: 'Climbing, hiking and running' },
          { id: 'making', label: 'Making things' },
          { id: 'coffee', label: 'Coffee and food' },
          { id: 'random', label: 'Something random' }
        ]
      },
      {
        id: 'answer',
        kind: 'radio',
        legend: 'Answer it',
        required: true,
        options: [
          { id: 'reply', label: 'Just to me, by email', needsContact: true },
          { id: 'feed', label: 'Out loud, on the Curiosity Feed' },
          { id: 'either', label: 'Either is fine' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'Your question', placeholder: 'What is the one thing you wish you had learned sooner?', required: true }
  },
  {
    id: 'holiday',
    label: 'Send a Holiday Card',
    emoji: '💌',
    pad: 'Holiday Card',
    tagline: "Season's greetings, from wherever you are.",
    paper: 'snow',
    // The card and the sheet take on the site's seasonal theme of the day (config.toml [seasons]);
    // the function notes which theme it was sent under
    seasonal: true,
    choices: [
      {
        id: 'wishing',
        kind: 'checkbox',
        legend: 'Wishing you',
        options: [
          { id: 'cozy', label: 'Warm and cozy nights' },
          { id: 'food', label: 'Rest and good food' },
          { id: 'year', label: 'A great year ahead' },
          { id: 'travels', label: 'Safe travels home' }
        ]
      },
      {
        id: 'signoff',
        kind: 'radio',
        legend: 'Signed with',
        options: [
          { id: 'love', label: 'Love' },
          { id: 'cheers', label: 'Cheers' },
          { id: 'warmly', label: 'Warmly' },
          { id: 'everything', label: 'Happy everything' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'Write inside the card', placeholder: 'Thinking of you this season…', required: false }
  },
  {
    id: 'brunch',
    label: 'Grab Brunch or Coffee',
    emoji: '☕',
    pad: 'Brunch & Coffee Pass',
    tagline: 'Redeemable for one (1) table and good conversation.',
    paper: 'latte',
    choices: [
      {
        id: 'what',
        kind: 'radio',
        legend: 'Make it',
        required: true,
        options: [
          { id: 'coffee', label: 'Coffee' },
          { id: 'brunch', label: 'Brunch' },
          { id: 'either', label: 'Either works' }
        ]
      },
      {
        id: 'when',
        kind: 'checkbox',
        legend: 'Good times for me',
        options: [
          { id: 'weekday-morning', label: 'Weekday morning' },
          { id: 'weekday-afternoon', label: 'Weekday afternoon' },
          { id: 'weekend-morning', label: 'Weekend morning' },
          { id: 'weekend-late', label: 'Weekend, late brunch' }
        ]
      },
      {
        id: 'where',
        kind: 'checkbox',
        legend: 'Where',
        options: [
          { id: 'charlotte', label: 'Charlotte local only', note: 'CLT forever 💚' },
          { id: 'somewhere-new', label: 'Somewhere new to both of us' },
          { id: 'video', label: 'A video call with our own mugs' }
        ]
      }
    ],
    contact: { required: true, phone: 'optional' },
    message: { label: 'Anything else?', placeholder: 'I know a place with great biscuits…', required: false }
  },
  {
    id: 'sidequest',
    label: 'Propose a Sidequest',
    emoji: '🗺️',
    pad: 'Sidequest Proposal',
    tagline: 'Fill in every blank, like a calendar invite. Adventure pending approval.',
    paper: 'moss',
    fields: [
      { id: 'title', label: 'Quest name', input: 'text', max: 120, autocomplete: 'off' },
      { id: 'date', label: 'Date', input: 'date' },
      { id: 'start', label: 'Start time', input: 'time' },
      { id: 'end', label: 'End time', input: 'time' },
      { id: 'timezone', label: 'Time zone', input: 'select', options: TIME_ZONES },
      { id: 'location', label: 'Location (an address, a place, or a video call link)', input: 'text', max: 200, autocomplete: 'off' }
    ],
    choices: [
      {
        id: 'how',
        kind: 'radio',
        legend: 'Meeting',
        required: true,
        options: [
          { id: 'in-person', label: 'In person' },
          { id: 'video', label: 'On a video call' },
          { id: 'phone', label: 'On a phone call' }
        ]
      },
      {
        id: 'remind',
        kind: 'radio',
        legend: 'Remind us',
        required: true,
        options: [
          { id: '15-min', label: '15 minutes before' },
          { id: '1-hour', label: '1 hour before' },
          { id: '1-day', label: '1 day before' }
        ]
      },
      {
        id: 'bring',
        kind: 'checkbox',
        legend: 'Bring',
        options: [
          { id: 'water', label: 'Water' },
          { id: 'snacks', label: 'Snacks' },
          { id: 'shoes', label: 'Good shoes' },
          { id: 'camera', label: 'A camera' }
        ]
      }
    ],
    contact: { required: true, phone: 'required' },
    message: { label: 'Quest details (the plan, who else is coming)', placeholder: 'We meet at the trailhead, then…', required: true }
  },
  {
    id: 'community',
    label: 'Community Request',
    emoji: '🤝',
    pad: 'Community Request Form',
    tagline: 'Meetups, mentoring, hackathons and the people who make them happen.',
    paper: 'teal',
    fields: [
      { id: 'org', label: 'Community or organization', input: 'text', max: 120, autocomplete: 'organization' }
    ],
    choices: [
      {
        id: 'ask',
        kind: 'checkbox',
        legend: "I'd love help with",
        required: true,
        options: [
          { id: 'speaking', label: 'Speaking at a meetup or event' },
          { id: 'mentoring', label: 'Mentoring or a career chat' },
          { id: 'volunteering', label: 'Volunteering or organizing' },
          { id: 'hackathon', label: 'Judging or mentoring at a hackathon' },
          { id: 'other', label: 'Something else' }
        ]
      },
      {
        id: 'format',
        kind: 'radio',
        legend: 'Where',
        options: [
          { id: 'in-person', label: 'In person' },
          { id: 'online', label: 'Online' },
          { id: 'either', label: 'Either works' }
        ]
      },
      {
        id: 'when',
        kind: 'radio',
        legend: 'Timeline',
        options: [
          { id: 'this-month', label: 'This month' },
          { id: 'few-months', label: 'In the next few months' },
          { id: 'no-rush', label: 'No rush' }
        ]
      }
    ],
    contact: { required: true, phone: 'optional', instagram: true },
    message: { label: 'Tell me about it (the group, the date, what you have in mind)', placeholder: 'We run a monthly meetup for…', required: true }
  },
  {
    id: 'ugc',
    label: 'Request Creator Content',
    emoji: '📸',
    pad: 'Creator Content Request',
    tagline: 'UGC for your brand: photos, short videos and honest reviews.',
    paper: 'blush',
    fields: [
      { id: 'brand', label: 'Brand or business', input: 'text', max: 120, autocomplete: 'organization' }
    ],
    choices: [
      {
        id: 'deliverables',
        kind: 'checkbox',
        legend: 'What you need',
        required: true,
        options: [
          { id: 'photos', label: 'Photos' },
          { id: 'video', label: 'Short videos or reels' },
          { id: 'review', label: 'A written review' },
          { id: 'unboxing', label: 'An unboxing' },
          { id: 'stories', label: 'Stories' }
        ]
      },
      {
        id: 'usage',
        kind: 'radio',
        legend: 'Where it will run',
        required: true,
        options: [
          { id: 'organic', label: 'Organic social posts' },
          { id: 'ads', label: 'Paid ads' },
          { id: 'site', label: 'Website or product page' },
          { id: 'unsure', label: 'Not sure yet' }
        ]
      },
      {
        id: 'niche',
        kind: 'checkbox',
        legend: 'The vibe',
        options: [
          { id: 'outdoors', label: 'Outdoors and climbing' },
          { id: 'coffee', label: 'Coffee' },
          { id: 'tech', label: 'Tech and gadgets' },
          { id: 'camera', label: 'Camera gear' },
          { id: 'fitness', label: 'Fitness and yoga' }
        ]
      },
      {
        id: 'budget',
        kind: 'radio',
        legend: 'Budget',
        options: [
          { id: 'gifted', label: 'Gifted product' },
          { id: 'paid', label: 'Paid' },
          { id: 'talk', label: "Let's talk" }
        ]
      }
    ],
    contact: { required: true, phone: 'optional', instagram: true },
    message: { label: 'The brief (the product, the deadline, anything I should know)', placeholder: 'We make trail snacks and…', required: true }
  },
  {
    id: 'bug',
    label: 'Report a Bug',
    emoji: '🐛',
    pad: 'Bug Sighting Report',
    tagline: 'Please describe the critter as best you can.',
    paper: 'peach',
    choices: [
      {
        id: 'severity',
        kind: 'radio',
        legend: 'How bad is it?',
        options: [
          { id: 'cosmetic', label: 'Looks a bit off' },
          { id: 'annoying', label: 'Annoying' },
          { id: 'broken', label: 'Something is broken' },
          { id: 'on-fire', label: 'Everything is on fire' }
        ]
      },
      {
        id: 'where',
        kind: 'checkbox',
        legend: 'Spotted on',
        options: [
          { id: 'home', label: 'The home page' },
          { id: 'blog', label: 'The blog' },
          { id: 'gear', label: 'The gear lists' },
          { id: 'elsewhere', label: 'Somewhere else' }
        ]
      },
      {
        id: 'device',
        kind: 'checkbox',
        legend: 'Using a',
        options: [
          { id: 'phone', label: 'Phone' },
          { id: 'tablet', label: 'Tablet' },
          { id: 'foldable', label: 'Foldable' },
          { id: 'computer', label: 'Computer' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'What happened?', placeholder: 'I tapped … and expected … but saw …', required: true }
  },
  {
    id: 'feature',
    label: 'Request Feature',
    emoji: '✨',
    pad: 'Wish List',
    tagline: 'Wishes granted on a best-effort basis.',
    paper: 'lilac',
    choices: [
      {
        id: 'about',
        kind: 'checkbox',
        legend: "It's about",
        options: [
          { id: 'looks', label: 'How it looks' },
          { id: 'speed', label: 'How fast it is' },
          { id: 'new', label: 'Something new' },
          { id: 'game', label: 'Another game' }
        ]
      },
      {
        id: 'soon',
        kind: 'radio',
        legend: 'How soon?',
        options: [
          { id: 'someday', label: 'Someday' },
          { id: 'soon', label: 'Soon' },
          { id: 'yesterday', label: 'Yesterday, please' }
        ]
      }
    ],
    contact: NO_CONTACT,
    message: { label: 'I wish this site…', placeholder: 'Had a button that…', required: false }
  }
]

export const LIMITS = { message: 2000, name: 80, email: 254, phone: 32, field: 200, instagram: 31 }

const BY_ID = Object.fromEntries(TICKET_TYPES.map(t => [t.id, t]))

// The pad for an id from anywhere (a URL, a request body): only a real pad's own id
export const ticketType = id => (typeof id === 'string' && Object.hasOwn(BY_ID, id) ? BY_ID[id] : null)

// Control characters (but not tabs or new lines), and zero-width and direction marks, are dropped
const UNSEEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g
export const cleanText = (value, max) => (typeof value === 'string' ? value.replace(UNSEEN, '').replace(/\r\n?/g, '\n').trim().slice(0, max) : '')
const cleanLine = (value, max) => cleanText(value, max).replace(/\s+/g, ' ')

// A plain address: something@something.tld, no spaces, quotes or angle brackets
export const EMAIL = /^[^\s@<>"'()\\,;:]+@[^\s@<>"'()\\,;:]+\.[^\s@<>"'()\\,;:.]{2,}$/
export const isEmail = value => typeof value === 'string' && value.length <= LIMITS.email && EMAIL.test(value)

// A phone number as people write them: digits, spaces, dashes, dots, brackets, a leading +, and
// 7 to 15 digits in all
export const isPhone = value => {
  if (typeof value !== 'string' || value.length > LIMITS.phone || !/^\+?[0-9 ().-]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '').length
  return digits >= 7 && digits <= 15
}

// An Instagram handle, with or without its @: 1 to 30 letters, digits, dots and underscores, no
// dot at either end and no two dots in a row. Returns the bare handle, or null.
export const instagramHandle = value => {
  if (typeof value !== 'string' || value.length > LIMITS.instagram) return null
  const handle = value.startsWith('@') ? value.slice(1) : value
  if (!/^[A-Za-z0-9._]{1,30}$/.test(handle) || handle.startsWith('.') || handle.endsWith('.') || handle.includes('..')) return null
  return handle
}

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/
// A real calendar day as YYYY-MM-DD
export const isDate = value =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

const DAY_MS = 86_400_000

// Each blank's own check. Dates run from yesterday (time zones differ) to a year ahead.
const checkField = (field, value, values, now) => {
  if (field.input === 'select') return field.options.some(o => o.id === value) ? null : `Pick a ${field.label.toLowerCase()}.`
  if (!value) return `Fill in the ${field.label.split(' (')[0].toLowerCase()}.`
  if (field.input === 'date') {
    if (!isDate(value)) return 'Pick a date on the calendar.'
    const at = Date.parse(`${value}T00:00:00Z`)
    if (at < now - 2 * DAY_MS) return 'That date has passed. Pick one from today on.'
    if (at > now + 366 * DAY_MS) return 'Pick a date within the next year.'
  }
  if (field.input === 'time') {
    if (!TIME.test(value)) return 'Pick a time, like 09:30.'
    if (field.id === 'end' && TIME.test(values.start ?? '') && value <= values.start) return 'The end time needs to be after the start time.'
  }
  return null
}

const bad = (error, field = null) => ({ error, field })

// Checks a ticket as sent by the page. Returns { ticket } (only the known fields, cleaned) or
// { error, field } with a message to show next to that field: 'choice:<group>', 'field:<id>',
// 'message', 'signed', 'name', 'email', 'phone' or 'instagram'.
export const validateTicket = (body, { now = Date.now() } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Bad request')
  const type = ticketType(body.type)
  if (!type) return bad('Pick a notepad first.', 'type')

  // Blanks: every one filled in, and sensible
  const fields = {}
  if (type.fields) {
    const values = body.fields && typeof body.fields === 'object' && !Array.isArray(body.fields) ? body.fields : {}
    const clean = Object.fromEntries(type.fields.map(f => [f.id, cleanLine(Object.hasOwn(values, f.id) ? values[f.id] : '', f.max ?? LIMITS.field)]))
    for (const field of type.fields) {
      const problem = checkField(field, clean[field.id], clean, now)
      if (problem) return bad(problem, `field:${field.id}`)
      fields[field.id] = clean[field.id]
    }
  }

  // Tick boxes: { group: [option, …] }, only this pad's groups and options
  const sent = body.choices ?? {}
  if (typeof sent !== 'object' || Array.isArray(sent)) return bad('Bad request', 'choices')
  for (const key of Object.keys(sent)) if (!type.choices.some(g => g.id === key)) return bad('That box is not on this pad.', 'choices')
  const choices = {}
  let ticked = 0
  for (const group of type.choices) {
    const raw = Object.hasOwn(sent, group.id) ? sent[group.id] : []
    if (!Array.isArray(raw)) return bad('Bad request', `choice:${group.id}`)
    const known = new Set(group.options.map(o => o.id))
    const picked = []
    for (const id of raw) {
      if (typeof id !== 'string' || !known.has(id)) return bad('That box is not on this pad.', `choice:${group.id}`)
      if (!picked.includes(id)) picked.push(id)
    }
    if (group.kind === 'radio' && picked.length > 1) return bad('Pick just one.', `choice:${group.id}`)
    if (group.required && !picked.length) {
      return bad(`${group.kind === 'checkbox' ? 'Tick at least one' : 'Pick one'} for “${group.legend}”.`, `choice:${group.id}`)
    }
    choices[group.id] = picked
    ticked += picked.length
  }

  const message = cleanText(body.message, LIMITS.message)
  if (!message && (type.message.required || !ticked)) {
    return bad(type.message.required ? 'Write a few words on the lines.' : 'Tick a box or write a few words.', 'message')
  }

  // Unsigned unless the visitor really asked to sign it (or the pad, or a tick, needs a name to reply to)
  const signed = type.contact.required || body.signed === true
  const needsContact = type.choices.some(g => g.options.some(o => o.needsContact && choices[g.id].includes(o.id)))
  if (needsContact && !signed) return bad('To get an answer by email, sign it with your name and email.', 'signed')
  let name = null
  let email = null
  let phone = null
  let instagram = null
  if (signed) {
    name = cleanLine(body.name, LIMITS.name)
    if (!name) return bad(type.contact.required ? 'Add your name.' : 'Add your name, or leave it unsigned.', 'name')
    email = cleanText(body.email, LIMITS.email) || null
    if (type.contact.instagram) {
      const raw = cleanText(body.instagram, LIMITS.instagram + 1)
      if (raw) {
        instagram = instagramHandle(raw)
        if (!instagram) return bad('Add an Instagram handle like @your.handle: letters, numbers, dots and underscores.', 'instagram')
      }
      if (!email && !instagram) return bad('Add an email address or your Instagram handle so I can reach you.', 'email')
    }
    if ((email || !instagram) && !isEmail(email)) return bad('Add an email address I can reply to, like you@example.com.', 'email')
    if (type.contact.phone !== 'none') {
      phone = cleanLine(body.phone, LIMITS.phone) || null
      if (phone === null && type.contact.phone === 'required') return bad('Add a callback number.', 'phone')
      if (phone !== null && !isPhone(phone)) return bad('Add a phone number with 7 to 15 digits, like +1 704 555 0123.', 'phone')
    }
  }

  return { ticket: { type: type.id, choices, fields, message, signed, name, email, phone, instagram } }
}

// The notes for what's ticked (e.g. "CLT forever 💚" for Charlotte locals)
export const tickedNotes = (type, choices) =>
  type.choices.flatMap(group => group.options.filter(o => o.note && (choices[group.id] ?? []).includes(o.id)).map(o => o.note))

// What a stored ticket says about itself, small enough for blob metadata: listable without
// opening each ticket (no names, addresses or words)
export const ticketMetadata = (ticket, { id, at }) => {
  const type = ticketType(ticket.type)
  const metadata = {
    type: ticket.type,
    pad: type.pad,
    id,
    at,
    signed: ticket.signed,
    hasPhone: Boolean(ticket.phone),
    hasInstagram: Boolean(ticket.instagram),
    ticks: Object.entries(ticket.choices).flatMap(([group, ids]) => ids.map(o => `${group}:${o}`)),
    words: ticket.message.length
  }
  if (ticket.theme) metadata.theme = ticket.theme.name
  if (ticket.fields.date) Object.assign(metadata, { date: ticket.fields.date, start: ticket.fields.start, end: ticket.fields.end, timezone: ticket.fields.timezone })
  return metadata
}
