# Easter egg: support tickets

A hidden page at `/ticket` where visitors tear a ticket off a notepad, in the spirit of novelty
desk notepads and "friend ticket" cards. It isn't linked from the nav and isn't indexed (`noindex`).

## The notepads

Each pad is a little printed form: a title and tagline, a tick-box section, ruled lines to write on,
and a perforated edge. The pads live in `utils/tickets.mjs` (`TICKET_TYPES`); the page and the
function both read them, so a pad added there shows up and is accepted in one place.

| Pad | Title | Boxes |
| --- | --- | --- |
| 🤗 Send a hug | Hug Voucher | This hug is for (tick any) |
| 📝 Leave a note | While You Were Out | They… (tick any) |
| 🙏 Say thank you | Official Thank-You Slip | Thanks for (tick any) |
| 🐛 Report a bug | Bug Sighting Report | How bad is it? (pick one) |
| ✨ Request a feature | Wish List | How soon? (pick one) |
| ⭐ Give a compliment | Certificate of Awesome | Awarded for (tick any) |

To add a pad: add an entry to `TICKET_TYPES` (`id`, `label`, `emoji`, `pad`, `tagline`, `paper`,
`choice` with `kind: 'checkbox' | 'radio'`, and `message`). `paper` names a `.paper-<name>` rule in
`pages/ticket.vue` (a pastel `--paper` and a dark `--accent`); `tests/app/tickets.test.mjs` checks
every pad has one and that its text keeps 4.5:1 contrast.

## How it works

- **Choosing a pad**: the pads are a radio group ("Pick a notepad"), so arrow keys move between
  them. Picking one flips the sheet over the binding and sets `?type=<id>` in the address;
  `/ticket?type=hug` opens that pad. An unknown `type` is shown back as plain text and nothing is
  picked. Switching pads keeps what was written, and clears the boxes (each pad has its own).
- **Writing**: tick boxes, write on the lines, and optionally "Sign it, so I can write back"
  (then a name and an email address are needed).
- **Sending**: "Tear off and send" checks the sheet with the same `validateTicket` the function
  uses; an error goes next to its field and moves focus there. The sheet tugs at the perforation and
  flies off, then a stub with a rubber stamp flips in with the ticket number, and focus moves to it.
- **Motion**: every animation is off under `prefers-reduced-motion: reduce`.

## Accessibility

- Native radios and checkboxes inside `<fieldset>`/`<legend>`; every field has a `<label>`.
- Errors: `aria-invalid` and `aria-describedby` on the field, focus moves to it; errors from the
  server that aren't about one field are a `role="alert"`.
- A `role="status"` line says which pad is open, that the sheet is being torn off, and when it's received.
- Emoji are `aria-hidden`; the picked pad shows a tick and an outline, not just colour.
- `tests/e2e/a11y.spec.mjs` runs axe (WCAG 2.1 A and AA) on the page, on every pad (picked from the
  keyboard), on a sheet with errors, a signed sheet, a refused ticket and the sent stub.

## The function (`netlify/functions/tickets.mjs`)

`POST /api/tickets { type, options, message, signed, name?, email? }` → `{ id, type }`

- Only from the site's own pages (`Origin` and `Sec-Fetch-Site`, like `/api/kudos`); bodies over 8 KB are refused.
- `validateTicket` keeps only known fields: a real pad, only that pad's boxes (one for a pick-one
  pad), a message of up to 2000 characters with control and zero-width characters removed, and,
  only when `signed === true`, a name and a plain email address (no header-injection tricks).
- Up to 10 tickets a day per visitor: a counter keyed by an HMAC of their network and the day (no
  address stored), raised with an ETag check so tickets sent at once are all counted.
- Tickets are saved to the `tickets` Netlify Blobs store as `tickets/<day>/<id>`. Nothing a visitor
  wrote is logged, and storage errors aren't passed back to the page.

Read them with the Netlify CLI, e.g. `netlify blobs:list tickets --prefix tickets/` and
`netlify blobs:get tickets tickets/<day>/<id>`. Emailing them on is left for later (a scheduled
function reading the store would do it).

## Tests

- `tests/security/tickets.test.mjs`: hostile bodies (`TICKET_BODIES`) and addresses (`BAD_EMAILS`)
  in `tests/security/payloads.mjs`, origins, the daily limit, logging and error messages.
- `tests/app/tickets.test.mjs`: every pad is complete and readable.
- `tests/e2e/a11y.spec.mjs`: "Support tickets".
