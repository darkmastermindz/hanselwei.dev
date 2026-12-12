<template>
  <main class="ticket-page min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
    <div class="w-full max-w-2xl">
      <!-- Type selection -->
      <div v-if="!type" class="animate-fadeIn">
        <div class="text-center mb-12">
          <h1 ref="pickHeading" tabindex="-1" class="text-5xl font-bold mb-2 bg-gradient-to-r from-pink-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            Support Tickets
          </h1>
          <p class="text-slate-300 text-lg">Choose what you'd like to send</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <button
            v-for="t in TICKET_TYPES"
            :key="t.id"
            type="button"
            class="pick-card group relative overflow-hidden rounded-xl p-6 transition-all duration-300 hover:scale-105 active:scale-95"
            :class="[t.seasonal && seasonStyle ? '' : `bg-gradient-to-br ${GRADIENTS[t.id]}`, 'shadow-lg hover:shadow-2xl']"
            :style="t.seasonal ? seasonStyle : undefined"
            @click="pick(t.id)"
          >
            <span class="relative z-10 block">
              <span class="block text-5xl mb-3" aria-hidden="true">{{ emojiFor(t) }}</span>
              <span class="pick-card__label block text-white font-bold text-lg">{{ t.label }}</span>
              <span v-if="t.seasonal && season" class="pick-card__label block text-white text-sm mt-1">{{ season.name }}</span>
            </span>
            <span class="absolute inset-0 opacity-0 group-hover:opacity-20 bg-white transition-opacity duration-300" aria-hidden="true"></span>
          </button>
        </div>

        <div class="text-center text-slate-400 text-sm">
          <p>Each one is a little notepad: tick some boxes, write a few words, and tear it off.</p>
          <p v-if="unknownType" class="text-red-300 mt-2" role="status">There's no “{{ unknownType }}” ticket, so please pick one.</p>
        </div>
      </div>

      <!-- The notepad for the picked ticket -->
      <div v-else class="animate-fadeIn">
        <div class="text-center mb-8">
          <div class="text-6xl mb-4" aria-hidden="true">{{ emojiFor(type) }}</div>
          <h1 ref="padHeading" tabindex="-1" class="text-3xl font-bold text-white mb-2">{{ type.label }}</h1>
          <p class="text-slate-300">Share what's on your mind</p>
        </div>

        <section class="desk" aria-label="Notepad">
          <div class="pad" :class="`paper-${type.paper}`">
            <div class="pad__binding" aria-hidden="true" :style="type.seasonal ? seasonStyle : undefined"></div>

            <Transition name="flip" mode="out-in" @after-enter="entered">
          <!-- The sheet being written -->
          <form
            v-if="stage !== 'sent'"
            :key="type.id"
            class="sheet"
            :class="{ 'sheet--tearing': stage === 'tearing' }"
            aria-labelledby="sheet-title"
            novalidate
            @submit.prevent="send"
          >
            <p v-if="type.seasonal && season" class="garland" aria-hidden="true">
              <span v-for="(e, i) in garland" :key="i" :style="{ animationDelay: `${(i % 5) * 0.4}s` }">{{ e }}</span>
            </p>
            <header class="sheet__head">
              <h2 id="sheet-title"><span aria-hidden="true">{{ emojiFor(type) }}</span> {{ type.pad }}</h2>
              <p class="sheet__tagline"><TermText :text="type.tagline" /></p>
              <p v-if="type.seasonal && season" class="sheet__tagline">This season: {{ season.name }}</p>
            </header>

            <!-- Blanks to fill in (a sidequest's calendar details) -->
            <div v-if="type.fields" class="blanks">
              <div v-for="field in type.fields" :key="field.id" class="field" :class="{ 'field--wide': field.input === 'text' }">
                <label :for="`f-${field.id}`">{{ field.label }}</label>
                <select
                  v-if="field.input === 'select'"
                  :id="`f-${field.id}`"
                  v-model="values[field.id]"
                  required
                  :aria-invalid="fieldError(`field:${field.id}`) ? 'true' : undefined"
                  :aria-describedby="fieldError(`field:${field.id}`) ? `err-f-${field.id}` : undefined"
                >
                  <option value="" disabled>Choose one…</option>
                  <option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.label }}</option>
                </select>
                <input
                  v-else
                  :id="`f-${field.id}`"
                  v-model="values[field.id]"
                  :type="field.input"
                  required
                  :maxlength="field.max"
                  :min="field.input === 'date' ? today || undefined : undefined"
                  :autocomplete="field.autocomplete"
                  :aria-invalid="fieldError(`field:${field.id}`) ? 'true' : undefined"
                  :aria-describedby="fieldError(`field:${field.id}`) ? `err-f-${field.id}` : undefined"
                />
                <p v-if="fieldError(`field:${field.id}`)" :id="`err-f-${field.id}`" class="field-error">{{ error.text }}</p>
              </div>
            </div>

            <!-- Tick boxes: pick one, or tick any -->
            <fieldset
              v-for="group in type.choices"
              :id="`group-${group.id}`"
              :key="group.id"
              class="sheet__choice"
              :aria-describedby="fieldError(`choice:${group.id}`) ? `hint-${group.id} err-${group.id}` : `hint-${group.id}`"
            >
              <legend>{{ group.legend }}</legend>
              <p :id="`hint-${group.id}`" class="sheet__hint">{{ hint(group) }}</p>
              <div class="boxes">
                <label v-for="option in group.options" :key="option.id" class="box">
                  <input
                    :type="group.kind"
                    :name="`choice-${type.id}-${group.id}`"
                    :value="option.id"
                    :checked="ticks[group.id]?.includes(option.id)"
                    @change="tick(group, option.id, $event.target.checked)"
                  />
                  <span>{{ option.label }}</span>
                </label>
              </div>
              <div class="notes" aria-live="polite">
                <p v-for="note in tickedNotes({ choices: [group] }, ticks)" :key="note" class="note"><TermText :text="note" /></p>
              </div>
              <p v-if="fieldError(`choice:${group.id}`)" :id="`err-${group.id}`" class="field-error">{{ error.text }}</p>
            </fieldset>

            <div class="field">
              <label for="ticket-message">{{ type.message.label }}</label>
              <textarea
                id="ticket-message"
                v-model="message"
                class="lined"
                rows="5"
                :required="type.message.required"
                :maxlength="LIMITS.message"
                :placeholder="type.message.placeholder"
                :aria-invalid="fieldError('message') ? 'true' : undefined"
                :aria-describedby="fieldError('message') ? 'err-message count-message' : 'count-message'"
              ></textarea>
              <p id="count-message" class="sheet__hint">
                {{ message.length }} of {{ LIMITS.message }} characters{{ type.message.required ? '' : ' (optional if you tick a box)' }}
              </p>
              <p v-if="fieldError('message')" id="err-message" class="field-error">{{ error.text }}</p>
            </div>

            <p v-if="type.contact.required" class="sign">Your details, so I can reach you</p>
            <template v-else>
              <label class="box sign">
                <input
                  id="ticket-signed"
                  v-model="signed"
                  type="checkbox"
                  :aria-invalid="fieldError('signed') ? 'true' : undefined"
                  :aria-describedby="fieldError('signed') ? 'err-signed' : undefined"
                />
                <span>Sign it, so I can write back</span>
              </label>
              <p v-if="fieldError('signed')" id="err-signed" class="field-error">{{ error.text }}</p>
            </template>

            <div v-if="isSigned" class="signature">
              <div class="field">
                <label for="ticket-name">From</label>
                <input
                  id="ticket-name"
                  v-model="name"
                  type="text"
                  autocomplete="name"
                  required
                  :maxlength="LIMITS.name"
                  :aria-invalid="fieldError('name') ? 'true' : undefined"
                  :aria-describedby="fieldError('name') ? 'err-name' : undefined"
                />
                <p v-if="fieldError('name')" id="err-name" class="field-error">{{ error.text }}</p>
              </div>
              <div class="field">
                <label for="ticket-email">{{ type.contact.instagram ? 'Email (or give your Instagram below)' : 'Reply to (email)' }}</label>
                <input
                  id="ticket-email"
                  v-model="email"
                  type="email"
                  autocomplete="email"
                  :required="!type.contact.instagram"
                  :maxlength="LIMITS.email"
                  :aria-invalid="fieldError('email') ? 'true' : undefined"
                  :aria-describedby="fieldError('email') ? 'err-email' : undefined"
                />
                <p v-if="fieldError('email')" id="err-email" class="field-error">{{ error.text }}</p>
              </div>
              <div v-if="type.contact.phone !== 'none'" class="field">
                <label for="ticket-phone">Callback number{{ type.contact.phone === 'optional' ? ' (optional)' : '' }}</label>
                <input
                  id="ticket-phone"
                  v-model="phone"
                  type="tel"
                  autocomplete="tel"
                  :required="type.contact.phone === 'required'"
                  :maxlength="LIMITS.phone"
                  :aria-invalid="fieldError('phone') ? 'true' : undefined"
                  :aria-describedby="fieldError('phone') ? 'err-phone' : undefined"
                />
                <p v-if="fieldError('phone')" id="err-phone" class="field-error">{{ error.text }}</p>
              </div>
              <div v-if="type.contact.instagram" class="field">
                <label for="ticket-instagram">Instagram handle (optional if you gave an email)</label>
                <input
                  id="ticket-instagram"
                  v-model="instagram"
                  type="text"
                  autocomplete="off"
                  autocapitalize="none"
                  spellcheck="false"
                  placeholder="@your.handle"
                  :maxlength="LIMITS.instagram"
                  :aria-invalid="fieldError('instagram') ? 'true' : undefined"
                  :aria-describedby="fieldError('instagram') ? 'err-instagram' : undefined"
                />
                <p v-if="fieldError('instagram')" id="err-instagram" class="field-error">{{ error.text }}</p>
              </div>
            </div>

            <p v-if="error && !error.field" class="form-error" role="alert">{{ error.text }}</p>

            <div class="perforation" aria-hidden="true"></div>
            <button type="submit" class="tear" :disabled="stage !== 'writing'">
              {{ stage === 'writing' ? 'Tear off and send' : 'Sending…' }}
            </button>
          </form>

          <!-- The stub that's left once it's sent -->
          <div v-else key="sent" class="sheet sheet--stub">
            <h2 ref="stubHeading" tabindex="-1">Ticket received</h2>
            <p class="stamp" aria-hidden="true">Received</p>
            <dl class="stub__facts">
              <div><dt>Ticket</dt><dd>#{{ sent.number }}</dd></div>
              <div><dt>Pad</dt><dd>{{ type.pad }}</dd></div>
              <div v-for="row in sent.rows" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
              <div><dt>Signed</dt><dd>{{ sent.name || 'No, it went in unsigned' }}</dd></div>
            </dl>
            <p v-for="note in sent.notes" :key="note" class="note"><TermText :text="note" /></p>
            <p>
              Thanks! I read every one.<template v-if="sent.invited"> A calendar invite is on its way to {{ sent.email }}, and I'll confirm or suggest another time.</template><template v-else-if="sent.email"> I'll write back to {{ sent.email }} when I can.</template><template v-else-if="sent.instagram"> I'll reach out on Instagram at @{{ sent.instagram }}.</template>
            </p>
            <button type="button" class="tear" @click="another">Write another</button>
          </div>
        </Transition>
          </div>
        </section>

        <button type="button" class="btn btn-ghost w-full mt-6 text-slate-300 hover:bg-slate-700" :disabled="stage === 'tearing'" @click="backToPick">
          Back
        </button>
      </div>
    </div>

    <!-- Says what happened for screen readers, as the sheet moves -->
    <p class="sr-only" role="status">{{ announcement }}</p>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { LIMITS, TICKET_TYPES, ticketType, tickedNotes, validateTicket } from '~/utils/tickets.mjs'

useHead({
  title: 'Support tickets · Hansel Wei',
  meta: [
    { name: 'description', content: 'Tear a ticket off a notepad: a hug, a note, a thank-you, a bug report, a wish, a compliment, brunch or coffee, or a sidequest.' },
    { name: 'robots', content: 'noindex' }
  ]
})

const route = useRoute()
const router = useRouter()

const typeId = ref(null)
const unknownType = ref('')
const stage = ref('writing') // writing → tearing → sent
const ticks = ref({}) // { group: [option, …] }
const values = ref({}) // the pad's blanks
const message = ref('')
const signed = ref(false)
const name = ref('')
const email = ref('')
const phone = ref('')
const instagram = ref('')
const error = ref(null) // { text, field }
const sent = ref(null)
const announcement = ref('')
const today = ref('') // the visitor's own date, for the date picker's earliest day
const stubHeading = ref(null)
const pickHeading = ref(null)
const padHeading = ref(null)

// The selection cards' colours, as the page has always had them
const GRADIENTS = {
  hug: 'from-pink-400 to-rose-400',
  note: 'from-blue-400 to-cyan-400',
  'thank-you': 'from-yellow-400 to-orange-400',
  bug: 'from-red-400 to-pink-400',
  feature: 'from-purple-400 to-pink-400',
  compliment: 'from-indigo-400 to-purple-400',
  ask: 'from-sky-400 to-indigo-500',
  brunch: 'from-amber-500 to-orange-600',
  sidequest: 'from-emerald-400 to-teal-500',
  community: 'from-teal-400 to-emerald-500',
  ugc: 'from-fuchsia-400 to-pink-500',
  holiday: 'from-red-500 to-green-600' // until today's theme is known (it's picked in the browser)
}

// Today's seasonal theme (config.toml [seasons]): the holiday card wears its colours and emoji
const season = useSeason()
const seasonStyle = computed(() =>
  season.value?.colors?.length === 2 ? { backgroundImage: `linear-gradient(to bottom right, ${season.value.colors[0]}, ${season.value.colors[1]})` } : null
)
const emojiFor = t => (t?.seasonal && season.value?.emoji?.[0]) || t?.emoji
const garland = computed(() => Array.from({ length: 12 }, (_, i) => season.value?.emoji?.[i % season.value.emoji.length] ?? ''))

const type = computed(() => ticketType(typeId.value))
const isSigned = computed(() => Boolean(type.value?.contact.required) || signed.value)
const fieldError = field => error.value?.field === field

const hint = group =>
  group.kind === 'checkbox' ? (group.required ? 'Tick at least one.' : 'Tick any that apply.') : group.required ? 'Pick one.' : 'Pick one (optional).'

// A radio keeps one pick; a checkbox adds or takes away its own
const tick = (group, id, on) => {
  const now = ticks.value[group.id] ?? []
  ticks.value = { ...ticks.value, [group.id]: group.kind === 'radio' ? (on ? [id] : now) : on ? [...now, id] : now.filter(x => x !== id) }
  // An answer by email needs a name and an address: open the signature for it
  if (on && group.options.find(o => o.id === id)?.needsContact) signed.value = true
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ?type=hug opens that pad; anything else is just shown back as unknown (as text)
onMounted(() => {
  const d = new Date()
  today.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const asked = Array.isArray(route.query.type) ? route.query.type[0] : route.query.type
  if (ticketType(asked)) typeId.value = asked
  else if (typeof asked === 'string' && asked) unknownType.value = asked.slice(0, 40)
})

const freshSheet = t => {
  ticks.value = Object.fromEntries((t?.choices ?? []).map(g => [g.id, []]))
  values.value = Object.fromEntries((t?.fields ?? []).map(f => [f.id, '']))
}

// A different pad: its own boxes and blanks, the same words, and the address bar says which pad it is
watch(typeId, id => {
  freshSheet(ticketType(id))
  error.value = null
  unknownType.value = ''
  if (stage.value === 'sent') {
    message.value = ''
    sent.value = null
    stage.value = 'writing'
  }
  if (id && route.query.type !== id) router.replace({ query: { ...route.query, type: id } })
  if (!id && route.query.type) {
    const { type: _, ...rest } = route.query
    router.replace({ query: rest })
  }
  if (id) announcement.value = `${ticketType(id).pad} pad`
})

// Picking a ticket opens its notepad; Back returns to the cards. Focus goes to the new heading.
const pick = async id => {
  typeId.value = id
  await nextTick()
  padHeading.value?.focus()
}

const backToPick = async () => {
  const from = typeId.value
  message.value = ''
  sent.value = null
  stage.value = 'writing'
  typeId.value = null
  await nextTick()
  pickHeading.value?.focus()
  announcement.value = ''
  if (from) document.querySelectorAll('.pick-card')[TICKET_TYPES.findIndex(t => t.id === from)]?.scrollIntoView({ block: 'nearest' })
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const focusField = async field => {
  await nextTick()
  if (!field) return
  const [kind, id] = field.split(':')
  const el =
    kind === 'choice'
      ? document.querySelector(`#group-${id} input`)
      : kind === 'field'
        ? document.getElementById(`f-${id}`)
        : document.getElementById(`ticket-${field}`)
  el?.focus()
}

// What the stub lists: the blanks, then each group's ticks, as written on the pad
const stubRows = ticket => {
  const t = ticketType(ticket.type)
  const rows = (t.fields ?? []).map(f => ({
    label: f.label.split(' (')[0],
    value: f.input === 'select' ? f.options.find(o => o.id === ticket.fields[f.id])?.label : ticket.fields[f.id]
  }))
  for (const group of t.choices) {
    const picked = group.options.filter(o => ticket.choices[group.id].includes(o.id)).map(o => o.label)
    if (picked.length) rows.push({ label: group.legend, value: picked.join(', ') })
  }
  return rows
}

const send = async () => {
  if (stage.value !== 'writing') return
  const body = {
    type: typeId.value,
    choices: ticks.value,
    ...(type.value.fields && { fields: values.value }),
    message: message.value,
    signed: isSigned.value,
    name: name.value,
    email: email.value,
    phone: phone.value,
    ...(type.value.contact.instagram && { instagram: instagram.value })
  }
  const checked = validateTicket(body)
  if (!checked.ticket) {
    error.value = { text: checked.error, field: checked.field }
    return focusField(checked.field)
  }
  error.value = null
  stage.value = 'tearing'
  announcement.value = 'Tearing off the sheet…'
  const tearing = wait(reducedMotion() ? 0 : 700)
  try {
    const res = await fetch('/api/tickets', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const reply = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(reply.error || "The ticket didn't go through. Try again in a minute."), { field: reply.field })
    await tearing
    sent.value = {
      number: String(reply.id ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase() || '1',
      rows: [...(reply.theme && typeof reply.theme === 'string' ? [{ label: 'Season', value: reply.theme.slice(0, 40) }] : []), ...stubRows(checked.ticket)],
      notes: tickedNotes(type.value, checked.ticket.choices),
      name: checked.ticket.name,
      email: checked.ticket.email,
      instagram: checked.ticket.instagram,
      invited: reply.invited === true
    }
    stage.value = 'sent'
    announcement.value = 'Ticket received.'
  } catch (err) {
    await tearing
    stage.value = 'writing'
    announcement.value = ''
    const field = typeof err.field === 'string' && /^(?:choice:[a-z0-9-]+|field:[a-z0-9-]+|message|signed|name|email|phone|instagram)$/.test(err.field) ? err.field : null
    error.value = { text: err.message || 'Something went wrong.', field }
    if (field) focusField(field)
  }
}

// Once the stub has flipped in, focus goes to it (the button that sent it is gone),
// and after "Write another", to the fresh sheet's lines
let focusOnEnter = null
const entered = () => {
  if (stage.value === 'sent') stubHeading.value?.focus()
  else if (focusOnEnter) focusField(focusOnEnter)
  focusOnEnter = null
}

const another = () => {
  message.value = ''
  freshSheet(type.value)
  sent.value = null
  stage.value = 'writing'
  announcement.value = 'A fresh sheet.'
  focusOnEnter = 'message'
}
</script>

<style scoped>
/* The selection cards: the site's heading font, and a soft shadow under white text on the light gradients */
.pick-card__label {
  font-family: "Nova Mono", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}

.pick-card:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}

h1[tabindex='-1']:focus {
  outline: none;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fadeIn {
  animation: fadeIn 0.5s ease-out;
}

/* Paper: pastel sheets with dark ink, and an accent dark enough for text on them */
.paper-rose { --paper: #ffe4e6; --accent: #9f1239; }
.paper-sun { --paper: #fef3c7; --accent: #854d0e; }
.paper-mint { --paper: #d1fae5; --accent: #065f46; }
.paper-peach { --paper: #ffedd5; --accent: #9a3412; }
.paper-lilac { --paper: #ede9fe; --accent: #5b21b6; }
.paper-sky { --paper: #e0f2fe; --accent: #075985; }
.paper-snow { --paper: #f8fafc; --accent: #166534; }
.paper-ice { --paper: #ecfeff; --accent: #155e75; }
.paper-latte { --paper: #f5ebe0; --accent: #7c2d12; }
.paper-moss { --paper: #ecfccb; --accent: #3f6212; }
.paper-teal { --paper: #ccfbf1; --accent: #115e59; }
.paper-blush { --paper: #fce7f3; --accent: #9d174d; }

/* The notepad: a binding at the top, sheets stacked under the one being written */
.desk {
  perspective: 1200px;
}

.pad {
  position: relative;
  padding-top: 1.25rem;
  color: #1c1917;
}

.pad::before,
.pad::after {
  content: '';
  position: absolute;
  inset: 1.25rem 0 0;
  background: var(--paper);
  border-radius: 0 0 0.5rem 0.5rem;
  filter: brightness(0.94);
  transform: translateY(6px);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.35);
}

.pad::after {
  filter: brightness(0.97);
  transform: translateY(3px);
  box-shadow: none;
}

.pad__binding {
  position: absolute;
  top: 0;
  left: -0.25rem;
  right: -0.25rem;
  height: 1.6rem;
  z-index: 2;
  border-radius: 0.35rem;
  background: linear-gradient(#57534e, #292524);
  box-shadow: 0 3px 4px rgba(0, 0, 0, 0.4);
}

.sheet {
  position: relative;
  z-index: 1;
  padding: 1.75rem 1.5rem 1.25rem;
  background: var(--paper);
  border-radius: 0 0 0.5rem 0.5rem;
  transform-origin: top center;
  color-scheme: light; /* paper-white boxes and fields on the pastel sheet */
}

.sheet__head {
  border-bottom: 3px double var(--accent);
  padding-bottom: 0.5rem;
  margin-bottom: 1rem;
}

.sheet__head h2,
.sheet--stub h2 {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--accent);
  letter-spacing: 0.02em;
}

.sheet__tagline,
.sheet__hint {
  font-size: 0.875rem;
  color: #44403c;
}

.sheet__choice {
  border: 0;
  padding: 0;
  margin: 0 0 1rem;
}

.sheet__choice legend {
  font-weight: 700;
  color: var(--accent);
}

.boxes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
  gap: 0.35rem 1rem;
  margin-top: 0.5rem;
}

.box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2rem;
  cursor: pointer;
}

.box input {
  width: 1.15rem;
  height: 1.15rem;
  accent-color: var(--accent);
  flex: none;
}

.field {
  margin-bottom: 1rem;
}

/* A holiday card's garland of the season's emoji, twinkling */
.garland {
  display: flex;
  justify-content: space-between;
  margin: -0.75rem 0 0.75rem;
  font-size: 1.25rem;
  overflow: hidden;
}

.garland span {
  animation: twinkle 2s ease-in-out infinite alternate;
}

@keyframes twinkle {
  from { opacity: 0.55; transform: translateY(0) scale(0.92); }
  to { opacity: 1; transform: translateY(2px) scale(1.05); }
}

/* Blanks to fill in, two to a row where there's room; text blanks take the whole row */
.blanks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 0 1rem;
  margin-bottom: 0.5rem;
}

.field--wide {
  grid-column: 1 / -1;
}

.note {
  margin-top: 0.35rem;
  font-weight: 700;
  color: #14532d;
  animation: unfold 0.25s ease-out;
}

.field label {
  display: block;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 0.25rem;
}

.field input,
.field select,
.field textarea {
  width: 100%;
  border: 0;
  border-bottom: 2px solid #57534e;
  background: transparent;
  color: #1c1917;
  font: inherit;
  padding: 0.25rem 0.1rem;
}

.field input::placeholder,
.field textarea::placeholder {
  color: #57534e;
}

/* Ruled lines under the words, one per line of text */
.field .lined {
  line-height: 1.75rem;
  resize: vertical;
  background-image: repeating-linear-gradient(transparent, transparent calc(1.75rem - 1px), rgba(28, 25, 23, 0.28) calc(1.75rem - 1px), rgba(28, 25, 23, 0.28) 1.75rem);
  background-attachment: local;
}

.field input:focus-visible,
.field select:focus-visible,
.field textarea:focus-visible,
.box input:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

[aria-invalid='true'] {
  border-bottom-color: #b91c1c !important;
}

.field-error,
.form-error {
  color: #991b1b;
  font-weight: 700;
  margin-top: 0.25rem;
}

.field-error::before,
.form-error::before {
  content: '⚠ ';
}

.sign {
  margin-bottom: 0.75rem;
  font-weight: 600;
}

.signature {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0 1rem;
  animation: unfold 0.25s ease-out;
}

.perforation {
  margin: 1.25rem -1.5rem 1rem;
  border-top: 3px dashed rgba(28, 25, 23, 0.35);
}

.tear {
  display: block;
  width: 100%;
  min-height: 2.75rem;
  border-radius: 0.4rem;
  background: #1c1917;
  color: #fef3c7;
  font-weight: 700;
  transition: transform 0.15s ease;
}

.tear:hover:not(:disabled) {
  transform: translateY(-1px);
}

.tear:active:not(:disabled) {
  transform: translateY(1px);
}

.tear:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

.tear:disabled {
  cursor: progress;
}

/* Sent: a stub with a rubber stamp */
.sheet--stub {
  text-align: center;
}

.sheet--stub h2:focus {
  outline: none;
}

.sheet--stub h2:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 4px;
}

.stamp {
  display: inline-block;
  margin: 0.75rem 0 1rem;
  padding: 0.25rem 1rem;
  border: 4px double #991b1b;
  border-radius: 0.4rem;
  color: #991b1b;
  font-size: 1.6rem;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.15em;
  transform: rotate(-8deg);
  animation: stamp 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) 0.25s both;
}

.stub__facts {
  display: grid;
  gap: 0.25rem;
  margin: 0 auto 1rem;
  max-width: 24rem;
  text-align: left;
}

.stub__facts div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px dotted rgba(28, 25, 23, 0.4);
}

.stub__facts dt {
  font-weight: 700;
  color: var(--accent);
}

.sheet--stub > p:not(.stamp) {
  margin-bottom: 1rem;
}

/* Animations: a page flips over the binding, a sent sheet is torn away */
.flip-enter-active,
.flip-leave-active {
  transition: transform 0.35s ease, opacity 0.35s ease;
}

.flip-enter-from {
  opacity: 0;
  transform: translateY(14px) rotateX(-12deg);
}

.flip-leave-to {
  opacity: 0;
  transform: rotateX(85deg) translateY(-20px);
}

.sheet--tearing {
  animation: tear 0.7s cubic-bezier(0.5, 0, 0.75, 0) forwards;
  pointer-events: none;
}

@keyframes tear {
  0% { transform: none; }
  20% { transform: translateY(4px) rotate(-1.5deg); }
  35% { transform: translateY(2px) rotate(1deg); }
  100% { transform: translate(55%, -40%) rotate(16deg); opacity: 0; }
}

@keyframes stamp {
  from { opacity: 0; transform: scale(2.4) rotate(-22deg); }
  to { opacity: 1; transform: scale(1) rotate(-8deg); }
}

@keyframes unfold {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .pick-card,
  .tear,
  .flip-enter-active,
  .flip-leave-active {
    transition: none;
  }

  .pick-card:hover,
  .pick-card:active {
    transform: none;
  }

  .animate-fadeIn,
  .garland span,
  .sheet--tearing,
  .stamp,
  .note,
  .signature {
    animation: none;
  }
}
</style>
