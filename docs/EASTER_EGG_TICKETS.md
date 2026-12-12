# Easter egg: support tickets

A hidden page at `/ticket` where visitors tear a ticket off a notepad, in the spirit of novelty
desk notepads and "friend ticket" cards. It isn't linked from the nav and isn't indexed (`noindex`).

## The notepads

Each pad is a little printed form: a title and tagline, two or three tick-box groups (so a sheet
can be all ticks), sometimes blanks to fill in, ruled lines to write on, and a perforated edge. The
pads live in `utils/tickets.mjs` (`TICKET_TYPES`); the page and the function both read them, so a
pad added there shows up and is accepted in one place.

| Pad | Title | Tick boxes | Words | Contact |
| --- | --- | --- | --- | --- |
| 🤗 Send a Hug | Hug Voucher | This hug is for · Hug size | or a tick | optional |
| 📝 Leave a Note | While You Were Out | They… · About | or a tick | optional |
| 🙏 Say Thank You | Official Thank-You Slip | Thanks for · Delivered with | or a tick | optional |
| ⭐ Give Compliment | Certificate of Awesome | Awarded for · Level | or a tick | optional |
| 🎤 Ask Me Anything | Ask Me Anything | It's about · Answer it (required: by email, on the Curiosity Feed, or either) | required | optional; required for an answer by email |
| 💌 Send a Holiday Card | Holiday Card | Wishing you · Signed with | or a tick | optional |
| ☕ Grab Brunch or Coffee | Brunch & Coffee Pass | Make it (required) · Good times for me · Where | or a tick | name + email, phone optional |
| 🗺️ Propose a Sidequest | Sidequest Proposal | Meeting (required) · Remind us (required) · Bring | required | name + email + callback number |
| 🤝 Community Request | Community Request Form | Organization (blank) · I'd love help with (required, tick at least one) · Where · Timeline | required | name + email **or** Instagram, phone optional |
| 📸 Request Creator Content | Creator Content Request | Brand (blank) · What you need (required) · Where it will run (required) · The vibe · Budget | required | name + email **or** Instagram, phone optional |
| 🐛 Report a Bug | Bug Sighting Report | How bad is it? · Spotted on · Using a | required | optional |
| ✨ Request Feature | Wish List | It's about · How soon? | or a tick | optional |

- **Charlotte locals**: ticking "Charlotte local only" on the brunch pad shows **CLT forever 💚**
  under it (and on the stub). An option's `note` is shown while it's ticked, announced politely,
  and its terms are marked from the glossary (`clt` in `data/glossary.js`).
- **Holiday card** (`seasonal: true`): wears the site's seasonal theme of the day (config.toml
  `[seasons]`, Eastern time, the same one that drifts emoji over every page): the card takes the
  theme's two colours and first emoji and shows its name, and the sheet gets a twinkling garland
  of the theme's emoji and its theme-coloured binding. The function stamps the theme it was sent
  under (`theme: { name, emoji }`, worked out on the server, never taken from the page) into the
  ticket, its metadata (`theme`) and the email's subject.
- **Ask Me Anything**: the question is required, and so is how to answer it. Choosing "Just to me,
  by email" (an option with `needsContact`) ticks "Sign it" for the visitor; sending it unsigned
  is refused with an error on that box.
- **Community Request** and **Creator Content** (UGC, in `data/glossary.js`): a blank for the
  community or brand, required tick boxes, and the details. Either an email or an Instagram handle
  will do for a callback (`contact.instagram`): `@` optional, 1 to 30 letters, digits, dots and
  underscores, no dot at either end or two in a row (`instagramHandle`). The handle is kept as
  `instagram`, metadata says only `hasInstagram`, and the email shows it with a profile link. With
  no email there's no reply-to, and the stub says I'll reach out on Instagram.
- **Sidequest**: every blank of a calendar invite is required: quest name, date (today to a year
  ahead), start and end time (end after start), time zone (from `TIME_ZONES`), and location (an
  address, a place or a video call link), plus how you're meeting, a reminder, the plan, and your
  name, email and callback number.

A pad: `choices` (groups of `{ id, kind: 'radio' | 'checkbox', legend, required?, options }`, an
option `{ id, label, note? }`), optional `fields` (`{ id, label, input: 'text' | 'date' | 'time' |
'select' }`, all required), `contact` (`{ required, phone: 'none' | 'optional' | 'required' }`),
and `message` (`{ label, placeholder, required }`; when not required, a sheet needs words or a
tick). `paper` names a `.paper-<name>` rule in `pages/ticket.vue`; `tests/app/tickets.test.mjs`
checks every pad has one, at least two tick-box groups, and text that keeps 4.5:1 contrast.

## How it works

- **Look**: the page keeps its original theme: the slate-to-purple gradient, the gradient
  "Support Tickets" title, and a coloured gradient card per ticket (`GRADIENTS` in
  `pages/ticket.vue`). Only the writing step is a notepad.
- **Choosing a ticket**: the cards are buttons. One opens that ticket's notepad (and sets
  `?type=<id>`; `/ticket?type=hug` opens it directly); Back returns to the cards. Focus moves to the
  new heading each way. An unknown `type` is shown back as plain text and the cards stay.
- **Writing**: fill in any blanks, tick boxes, write on the lines, and optionally "Sign it, so I
  can write back" (then a name and an email address are needed). Pads that need to reach you
  (brunch, sidequest) ask for your details without the box.
- **Sending**: "Tear off and send" checks the sheet with the same `validateTicket` the function
  uses; an error goes next to its field and moves focus there. The sheet tugs at the perforation and
  flies off, then a stub with a rubber stamp flips in with the ticket number, and focus moves to it.
- **Motion**: every animation is off under `prefers-reduced-motion: reduce`.

## Accessibility

- Native radios and checkboxes inside `<fieldset>`/`<legend>`; every field has a `<label>`.
- Errors: `aria-invalid` and `aria-describedby` on the field, focus moves to it; errors from the
  server that aren't about one field are a `role="alert"`.
- A `role="status"` line says which pad is open, that the sheet is being torn off, and when it's received.
- Emoji are `aria-hidden`. White card labels have a soft text shadow to help them stand out on the lighter gradients.
- `tests/e2e/a11y.spec.mjs` runs axe (WCAG 2.1 A and AA) on the page, on every pad (picked from the
  keyboard), on a sheet with errors, a signed sheet, a refused ticket and the sent stub.

## The function (`netlify/functions/tickets.mjs`)

`POST /api/tickets { type, choices: { group: [option] }, fields?, message, signed, name?, email?, phone? }` → `{ id, type }`

- Only from the site's own pages (`Origin` and `Sec-Fetch-Site`, like `/api/kudos`); bodies over 8 KB are refused.
- `validateTicket` keeps only known fields: a real pad, only that pad's groups and boxes (one for a
  pick-one group, and one for each required group), that pad's blanks (checked as dates, times and
  a known time zone), a message of up to 2000 characters with control and zero-width characters
  removed, and, when signed (or the pad needs it), a name, a plain email address and a phone
  number of 7 to 15 digits (no header-injection tricks).
- Up to 10 tickets a day per visitor: a counter keyed by an HMAC of their network and the day (no
  address stored), raised with an ETag check so tickets sent at once are all counted.
- Tickets are saved to the `tickets` Netlify Blobs store as `tickets/<type>/<day>/<id>`, so each
  kind lists on its own. Each blob carries metadata (`ticketMetadata`): `type`, `pad`, `id`, `at`,
  `signed`, `hasPhone`, `hasInstagram`, `ticks` (`group:option`, e.g. `where:charlotte`), `words` (how long the
  message is) and, for a sidequest, `date`, `start`, `end` and `timezone`. No names, addresses or
  words go in metadata. Nothing a visitor wrote is logged, and storage errors aren't passed back
  to the page.

## Email and calendar invites (`netlify/lib/ticketMail.mjs`)

Once a ticket is saved, it's emailed:

- **Every ticket** goes to the owner's inbox: `TICKETS_TO`, or else the site owner's address from
  `config.toml` (`[access.github]`, the same one that signs in), with every blank and tick, the
  message, and Reply-To set to the visitor when they signed it.
- **Events** (a sidequest: it has a date, start, end and time zone) also carry a calendar invite,
  `sidequest.ics` (`METHOD:REQUEST`), sent to **both** the owner and the visitor. The owner is the
  organizer; both are attendees (`RSVP=TRUE`), so either can accept from their calendar. It has
  the title, location, start and end in UTC (converted from the chosen time zone, daylight saving
  included), the plan, meeting type, what to bring, the callback number and the chosen reminder.
- Invites to any one visitor address are capped at `INVITE_LIMIT` (3) a day, keyed by an HMAC of
  the address (no address stored), so the form can't be used to send mail to strangers.
- Mail that fails, or isn't set up, never loses the ticket: the reply says `{ emailed, invited }`,
  and the stub only says an invite is on its way when one was sent.

### Setting it up

Mail goes through [Resend](https://resend.com):

1. Create a Resend account, add the `hanselwei.dev` domain, and add the DNS records it shows (SPF
   and DKIM) so mail from the domain is trusted.
2. Create an API key that can send email.
3. In Netlify, Site configuration, Environment variables, add:
   - `RESEND_API_KEY`: the key (mark it secret)
   - `TICKETS_TO` (optional): another inbox for tickets; by default they go to the site owner's
     address in `config.toml`
   - `TICKETS_FROM` (optional): the sender, default `Support Tickets <tickets@hanselwei.dev>`;
     it must be on the verified domain
4. Redeploy. Without `RESEND_API_KEY`, tickets are stored but not emailed.

Read them with the Netlify CLI, e.g. `netlify blobs:list tickets --prefix tickets/sidequest/` and
`netlify blobs:get tickets tickets/sidequest/<day>/<id>`, or with `store.list({ prefix })` and
`store.getMetadata(key)` from `@netlify/blobs`. 

## Menu link

The main menu (`components/AppNav.vue`) has a 🎫 **Tickets** link after Bio, set in `config.toml`:

```toml
[tickets]
nav = true             # false hides the link right away
nav_until = 2026-12-31 # shows through the end of that day (Eastern time), then hides itself
```

`scripts/build-tickets-nav.mjs` checks it (a bad setting fails the build) and writes
`data/ticketsNav.generated.mjs`. The prerendered menu has the link if it's on at build time, and
the browser drops it once `nav_until` has passed, so no redeploy is needed. Leave out `nav_until`
to keep it on. `/ticket` always works, linked or not. Tests: `tests/app/tickets-nav.test.mjs`, and
the menu case in `tests/e2e/a11y.spec.mjs`.

## Tests

- `tests/security/tickets.test.mjs`: hostile bodies (`TICKET_BODIES`), addresses (`BAD_EMAILS`),
  phone numbers (`BAD_PHONES`), Instagram handles (`BAD_INSTAGRAM`) and sidequest blanks (`BAD_SIDEQUEST_FIELDS`) in
  `tests/security/payloads.mjs`; origins, the daily limit, keys and metadata, logging and error messages.
- `tests/security/ticket-mail.test.mjs`: time zone conversion (with daylight saving), the invite's
  lines and folding, invite and email injection, who gets what, the invite cap, mail failures, and
  the Resend request.
- `tests/app/tickets.test.mjs`: every pad is complete and readable.
- `tests/e2e/a11y.spec.mjs`: "Support tickets", including the brunch pad (with the Charlotte note) a whole sidequest, and the community (Instagram only) and creator content pads.
