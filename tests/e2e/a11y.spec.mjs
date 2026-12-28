// Accessibility (axe-core, WCAG 2.1 A and AA) on every page and on the home page's interactive
// states. A phone and a wide tablet are enough: the rules don't change per device, the layouts
// do. Same guard as android-touch.spec.mjs: the app must really be running, or a page whose
// scripts failed would be checked as plain HTML.
import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const PROJECTS = new Set(['Pixel 7', 'Galaxy Tab S9 landscape'])
const PAGES = ['/', '/bio', '/blog', '/blog/hello-world', '/blog/tuning-actions-runner-controller-flag-ratios', '/blog/feed', '/projects', '/gear', '/gear/outdoor', '/gear/camera', '/terms', '/credits', '/StayCurious', '/ticket', '/no-such-page']
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(!PROJECTS.has(testInfo.project.name), 'checked on a phone and a tablet')
  // Nothing from outside the test server: fonts, avatars and APIs would only make it flaky
  await page.route(/^https?:\/\/(?!localhost[:/])/, route => route.abort())
})

const open = async (page, path) => {
  await page.goto(path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1000)
  expect(await page.evaluate(() => Boolean(document.querySelector('#__nuxt')?.__vue_app__)), 'the app is running').toBe(true)
}

// The tab's content fades in: check once nothing is part-way through a transition (endless
// animations, like the coin's shine, don't count)
const settled = async page => {
  await page.waitForTimeout(150) // the fade starts a frame or two after the tap
  await page.waitForFunction(() =>
    document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity)
  )
  await page.waitForTimeout(100)
}

// Every violation, one line per element, so a failure says exactly what to fix
const check = async (page, what) => {
  // label-content-name-mismatch is one of axe's experimental rules (Lighthouse doesn't run it).
  // It counts the flip links' and the coin's back faces as visible text, but those are turned
  // away and aria-hidden, so the names ("GitHub", the coin's description) are what's shown.
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).disableRules(['label-content-name-mismatch']).analyze()
  const found = violations.flatMap(v =>
    v.nodes.map(n => `${v.id}: ${n.target.join(' ')} — ${(n.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 220)}`)
  )
  expect(found, `accessibility problems on ${what}`).toEqual([])
}

for (const path of PAGES) {
  test(`${path} has no accessibility violations`, async ({ page }) => {
    await open(page, path)
    await check(page, path)
  })
}

test('the About card has none on any tab, in plain English (where it starts), in JSON, or on XP', async ({ page }) => {
  await open(page, '/')
  await expect(page.locator('#about-tab-fact'), 'the Fact tab stays hidden until the coin is tapped').toHaveCount(0)
  await expect(page.locator('#about-tab-hobbies'), 'the card opens on Hobbies (config.toml [about_card] tab)').toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.about-card [data-content].prose-line'), 'the card is in plain English').toBeVisible()
  for (const tab of await page.locator('[role="tab"]').all()) {
    await tab.click()
    await settled(page)
    await check(page, `the ${(await tab.textContent()).trim()} tab`)
  }
  // JSON: alt-click the card (the desktop shortcut for press-and-hold)
  await page.locator('.about-card [role="tabpanel"]').click({ modifiers: ['Alt'] })
  // The old words fall away first (aria-hidden, fading out): check once they're gone
  await expect(page.locator('.poof-word')).toHaveCount(0, { timeout: 5000 })
  await expect(page.locator('.about-card .json').first()).toBeVisible()
  await check(page, 'the card in JSON')
})

test('the Instagram menu has none when open', async ({ page }) => {
  await open(page, '/')
  const pill = page.locator('a.flip-link[aria-label="Instagram"]')
  await pill.scrollIntoViewIfNeeded()
  await pill.click()
  await expect(page.locator('.flip-menu')).toBeVisible({ timeout: 3000 })
  await check(page, 'the open Instagram menu')
})

// Kudos on the plain-English XP list (netlify/functions/kudos.mjs, stood in for here): the
// buttons have no violations, and a tap counts without flipping the card back to JSON. The
// service worker is off so the stand-in sees the requests.
// A stand-in for /api/kudos: no counts yet, and each kudos counts as the first
const standInKudos = async (page, sent) => {
  await page.route('**/api/kudos', async route => {
    const request = route.request()
    if (request.method() === 'POST') sent.push(request.postDataJSON().id)
    const body = request.method() === 'POST' ? { id: sent.at(-1), count: 1, counted: true } : { counts: {} }
    await route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(body) })
  })
}

// A kudos button: no violations before or after a tap, and the tap counts for `id`
const checkKudosTap = async (page, button, sent, id, what) => {
  await expect(button).toBeVisible({ timeout: 5000 })
  await check(page, what)
  await button.click()
  await expect(button).toHaveClass(/kudos--given/)
  await expect(button).toContainText('1')
  expect(sent).toEqual([id])
  await settled(page)
  await check(page, `${what} after a kudos`)
}

test.describe('Kudos', () => {
  test.use({ serviceWorkers: 'block' })

  test('a blog post has a kudos button with none, and a tap counts for that post', async ({ page }) => {
    const sent = []
    await standInKudos(page, sent)
    await open(page, '/blog/hello-world')
    await checkKudosTap(page, page.locator('.post-actions .kudos'), sent, 'post-hello-world', 'a blog post with kudos')
  })

  test('each Curiosity Feed entry has a kudos button with none, and a tap counts for that entry', async ({ page }) => {
    const sent = []
    await standInKudos(page, sent)
    await open(page, '/blog/feed')
    const entry = page.locator('.entry').first()
    const slug = await entry.getAttribute('id')
    await checkKudosTap(page, entry.locator('.kudos'), sent, `post-${slug}`, 'the Curiosity Feed with kudos')
  })

  test('sharing a post copies its link where there is no share sheet, and says so', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // No share sheet, so the copy path runs the same on every device
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'share', { value: undefined }))
    await open(page, '/blog/hello-world')
    const button = page.locator('.post-actions .share__button')
    await expect(button).toHaveAttribute('aria-label', 'Share: Hello World!')
    await button.click()
    await expect(button).toContainText('Link copied')
    await expect(page.locator('.post-actions [role="status"]')).toHaveText('Link copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL('/blog/hello-world', page.url()).href)
    await settled(page)
    await check(page, 'a blog post after sharing')
  })
})

test("the 404 page has none with Surprise me's search open", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => (Math.random = () => 0.5))
  await open(page, '/no-such-page')
  await page.getByRole('button', { name: "🍀 Surprise me" }).click()
  await page.getByRole('region', { name: 'Let me search that for you' }).waitFor()
  await check(page, "Surprise me's search")
})

test("the 404 page has none while Surprise me counts down to leaving", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => (Math.random = () => 0))
  await open(page, '/no-such-page')
  await page.getByRole('button', { name: "🍀 Surprise me" }).click()
  await page.getByRole('dialog', { name: 'Leaving this page' }).waitFor()
  await check(page, "Surprise me's countdown")
})

// Halloween (config.toml [seasons.spooky]): the neon coin and the fog over the background must
// leave every page as readable as ever. Only the date is set; timers still run.
for (const path of ['/', '/blog']) {
  test(`${path} has none on Halloween, with the neon coin and the fog`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-10-31T20:00:00Z'))
    await open(page, path)
    await expect(page.locator('.fog')).toHaveCount(1)
    await check(page, `${path} on Halloween`)
  })
}

// Support tickets (/ticket, netlify/functions/tickets.mjs, stood in for here): the pads, a sheet
// being written (with its boxes, a signature and errors), and the stub left once it's sent all
// have none. Picking a pad works from the keyboard, and the motion settles before each check.
test.describe('Support tickets', () => {
  test.use({ serviceWorkers: 'block' })

  const standInTickets = async (page, sent, reply = { status: 200, body: { id: '0f8e2a4c-1111-4222-8333-944445555666', type: 'hug' } }) => {
    await page.route('**/api/tickets', async route => {
      sent.push(route.request().postDataJSON())
      await route.fulfill({ status: reply.status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(reply.body) })
    })
  }

  test('every ticket card opens its notepad from the keyboard, Back returns, and all have none', async ({ page }) => {
    await open(page, '/ticket')
    await expect(page.getByRole('heading', { level: 1, name: 'Support Tickets' })).toBeVisible()
    const cards = page.locator('button.pick-card')
    await expect(cards).toHaveCount(12)
    await check(page, 'the ticket cards')
    for (let i = 0; i < 10; i++) {
      const card = cards.nth(i)
      const label = (await card.locator('.pick-card__label').first().textContent()).trim()
      await card.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('heading', { level: 1, name: label })).toBeFocused()
      await expect(page).toHaveURL(/type=/)
      await expect(page.getByRole('form')).toBeVisible()
      await settled(page)
      await check(page, `the ${label} notepad`)
      await page.getByRole('button', { name: 'Back', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Support Tickets' })).toBeFocused()
      await expect(page).not.toHaveURL(/type=/)
    }
  })

  test('a sheet with errors, then signed, has none, and errors move focus to the field', async ({ page }) => {
    await open(page, '/ticket?type=bug')
    await expect(page.getByRole('heading', { level: 1, name: 'Report a Bug' })).toBeVisible()
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    const message = page.getByRole('textbox', { name: 'What happened?' })
    await expect(message).toBeFocused()
    await expect(message).toHaveAttribute('aria-invalid', 'true')
    await expect(message).toHaveAccessibleDescription(/Write a few words/)
    await check(page, 'a sheet with an error')

    await message.fill('The coin spins backwards')
    await page.getByRole('radio', { name: 'Annoying' }).check()
    await page.getByRole('checkbox', { name: 'Sign it, so I can write back' }).check()
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Reply to (email)' }).fill('not-an-address')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    const email = page.getByRole('textbox', { name: 'Reply to (email)' })
    await expect(email).toBeFocused()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await settled(page)
    await check(page, 'a signed sheet with an error')
  })

  test('a sent ticket tears off, leaves a stub with none, and focus lands on it', async ({ page }) => {
    const sent = []
    await standInTickets(page, sent)
    await open(page, '/ticket?type=hug')
    await page.getByRole('checkbox', { name: 'Just because' }).check()
    await page.getByRole('textbox', { name: 'A few words with it' }).fill('Have a good one')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    const heading = page.getByRole('heading', { name: 'Ticket received' })
    await expect(heading).toBeFocused({ timeout: 5000 })
    expect(sent).toEqual([{ type: 'hug', choices: { for: ['just-because'], size: [] }, message: 'Have a good one', signed: false, name: '', email: '', phone: '' }])
    await expect(page.getByText('#0F8E2A4C')).toBeVisible()
    await settled(page)
    await check(page, 'the stub of a sent ticket')

    await page.getByRole('button', { name: 'Write another' }).click()
    await expect(page.getByRole('textbox', { name: 'A few words with it' })).toBeFocused()
    await expect(page.getByRole('textbox', { name: 'A few words with it' })).toHaveValue('')
  })

  test('a refused ticket says why, in an alert, and keeps the words', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await standInTickets(page, [], { status: 429, body: { error: "That's a lot of tickets for one day. Try again tomorrow!" } })
    await open(page, '/ticket?type=compliment')
    await page.getByRole('textbox', { name: 'Citation' }).fill('Great site')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('alert')).toHaveText(/a lot of tickets/)
    await expect(page.getByRole('textbox', { name: 'Citation' })).toHaveValue('Great site')
    await check(page, 'a refused ticket')
  })

  test('an unknown pad in the address is shown as text, and none is picked', async ({ page }) => {
    await open(page, '/ticket?type=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E')
    await expect(page.getByRole('status').filter({ hasText: 'ticket, so please pick one' })).toContainText('<img src=x onerror=alert(1)>')
    await expect(page.locator('main img')).toHaveCount(0)
    await expect(page.locator('button.pick-card')).toHaveCount(12)
    await expect(page.getByRole('form')).toHaveCount(0)
    await check(page, 'an unknown pad')
  })

  test('brunch or coffee: all tick boxes, and Charlotte locals get CLT forever 💚, with none', async ({ page }) => {
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'b1', type: 'brunch' } })
    await open(page, '/ticket?type=brunch')
    // The pad needs a name to reply to, so there's no "Sign it" box: the details are just there
    await expect(page.getByRole('checkbox', { name: /Sign it/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('radio', { name: 'Coffee', exact: true })).toBeFocused()
    await check(page, 'the brunch pad with an error')

    await page.getByRole('radio', { name: 'Coffee', exact: true }).check()
    await page.getByRole('checkbox', { name: 'Weekend morning' }).check()
    const local = page.getByRole('checkbox', { name: 'Charlotte local only' })
    await local.check()
    const note = page.getByRole('group', { name: 'Where' }).locator('.note')
    await expect(note).toHaveText('CLT forever 💚', { useInnerText: true })
    await expect(note.locator('abbr.term[data-term="clt"]')).toHaveText('CLT')
    await local.uncheck()
    await expect(note).toHaveCount(0)
    await local.check()
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Reply to (email)' }).fill('ada@example.com')
    await settled(page)
    await check(page, 'the brunch pad, ticked for Charlotte')

    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({ type: 'brunch', choices: { what: ['coffee'], when: ['weekend-morning'], where: ['charlotte'] }, signed: true, name: 'Ada' })
    await expect(page.locator('.sheet--stub .note')).toHaveText('CLT forever 💚', { useInnerText: true })
    await settled(page)
    await check(page, 'the brunch stub')
  })

  test('a sidequest asks for every calendar detail, each with its own error, and has none', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-12T15:00:00Z'))
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'q1', type: 'sidequest', emailed: true, invited: true } })
    await open(page, '/ticket?type=sidequest')
    const send = () => page.getByRole('button', { name: 'Tear off and send' }).click()
    const expectError = async (name, text) => {
      await send()
      const field = page.getByLabel(name, { exact: true })
      await expect(field).toBeFocused()
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await expect(field).toHaveAccessibleDescription(text)
    }
    await expectError('Quest name', /Fill in the quest name/)
    await check(page, 'a sidequest with an error')
    await page.getByLabel('Quest name').fill('Sunrise hike')
    await expectError('Date', /Fill in the date/)
    await page.getByLabel('Date').fill('2026-12-20')
    await page.getByLabel('Start time').fill('06:30')
    await page.getByLabel('End time').fill('06:00')
    await expectError('End time', /after the start time/)
    await page.getByLabel('End time').fill('10:00')
    await expectError('Time zone', /Pick a time zone/)
    await page.getByLabel('Time zone').selectOption('America/New_York')
    await page.getByLabel(/^Location/).fill('Crowders Mountain trailhead')
    await send()
    await expect(page.getByRole('radio', { name: 'In person' })).toBeFocused()
    await page.getByRole('radio', { name: 'In person' }).check()
    await page.getByRole('radio', { name: '1 day before' }).check()
    await page.getByRole('checkbox', { name: 'Water' }).check()
    await page.getByRole('textbox', { name: /Quest details/ }).fill('Up to the pinnacle for sunrise.')
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Reply to (email)' }).fill('ada@example.com')
    await expectError('Callback number', /Add a callback number/)
    await page.getByLabel('Callback number').fill('+1 704 555 0123')
    await settled(page)
    await check(page, 'a filled-in sidequest')

    await send()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({
      type: 'sidequest',
      fields: { title: 'Sunrise hike', date: '2026-12-20', start: '06:30', end: '10:00', timezone: 'America/New_York', location: 'Crowders Mountain trailhead' },
      choices: { how: ['in-person'], remind: ['1-day'], bring: ['water'] },
      phone: '+1 704 555 0123'
    })
    await expect(page.locator('.stub__facts')).toContainText('Eastern (New York, Charlotte)')
    await expect(page.locator('.sheet--stub')).toContainText('A calendar invite is on its way to ada@example.com')
    await settled(page)
    await check(page, 'the sidequest stub')
  })

  test('ask me anything: an answer by email signs the sheet, and unsigning it says why, with none', async ({ page }) => {
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'a1', type: 'ask', emailed: true, invited: false } })
    await open(page, '/ticket?type=ask')
    await expect(page.getByRole('heading', { level: 1, name: 'Ask Me Anything' })).toBeVisible()
    await page.getByRole('textbox', { name: 'Your question' }).fill('What got you into climbing?')
    await page.getByRole('checkbox', { name: 'Climbing, hiking and running' }).check()
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('radio', { name: 'Just to me, by email' })).toBeFocused()
    await check(page, 'an Ask Me Anything sheet with an error')

    const sign = page.getByRole('checkbox', { name: 'Sign it, so I can write back' })
    await page.getByRole('radio', { name: 'Just to me, by email' }).check()
    await expect(sign).toBeChecked()
    await sign.uncheck()
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(sign).toBeFocused()
    await expect(sign).toHaveAccessibleDescription(/answer by email/)
    await settled(page)
    await check(page, 'an Ask Me Anything sheet that needs signing')

    await sign.check()
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Reply to (email)' }).fill('ada@example.com')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({ type: 'ask', choices: { about: ['outdoors'], answer: ['reply'] }, signed: true })
    await settled(page)
    await check(page, 'the Ask Me Anything stub')
  })

  test("a holiday card wears today's seasonal theme, and has none", async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-12T15:00:00Z')) // "Holiday lights" week
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'c1', type: 'holiday', emailed: true, invited: false, theme: 'Holiday lights' } })
    await open(page, '/ticket')
    const card = page.locator('button.pick-card', { hasText: 'Send a Holiday Card' })
    await expect(card).toContainText('Holiday lights')
    await expect(card).toContainText('🎄')
    expect(await card.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('rgb(34, 197, 94)')
    await card.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Send a Holiday Card' })).toBeFocused()
    await expect(page.locator('.garland span')).toHaveCount(12)
    await expect(page.getByText('This season: Holiday lights')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Warm and cozy nights' }).check()
    await page.getByRole('radio', { name: 'Cheers' }).check()
    await settled(page)
    await check(page, 'a holiday card')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({ type: 'holiday', choices: { wishing: ['cozy'], signoff: ['cheers'] } })
    await expect(page.locator('.stub__facts')).toContainText('Holiday lights')
    await settled(page)
    await check(page, 'the holiday card stub')
  })

  test('a community request can be answered on Instagram alone, and has none', async ({ page }) => {
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'k1', type: 'community', emailed: true, invited: false } })
    await open(page, '/ticket?type=community')
    await expect(page.getByRole('heading', { level: 1, name: 'Community Request' })).toBeVisible()
    const send = () => page.getByRole('button', { name: 'Tear off and send' }).click()
    await page.getByLabel('Community or organization').fill('Charlotte Climbing Club')
    await send()
    const speaking = page.getByRole('checkbox', { name: 'Speaking at a meetup or event' })
    await expect(speaking).toBeFocused()
    await expect(page.locator('#group-ask')).toContainText('Tick at least one for')
    await check(page, 'a community request with an error')
    await speaking.check()
    await page.getByRole('radio', { name: 'In person' }).check()
    await page.getByRole('textbox', { name: /^Tell me about it/ }).fill('A talk at our winter meetup?')
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    const instagram = page.getByRole('textbox', { name: /^Instagram handle/ })
    await send()
    const email = page.getByRole('textbox', { name: /^Email/ })
    await expect(email).toBeFocused()
    await expect(email).toHaveAccessibleDescription(/email address or your Instagram handle/)
    await instagram.fill('ada..climbs')
    await send()
    await expect(instagram).toBeFocused()
    await expect(instagram).toHaveAttribute('aria-invalid', 'true')
    await settled(page)
    await check(page, 'a community request with a bad handle')
    await instagram.fill('@ada.climbs')
    await send()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({ type: 'community', fields: { org: 'Charlotte Climbing Club' }, choices: { ask: ['speaking'], format: ['in-person'] }, instagram: '@ada.climbs' })
    await expect(page.locator('.sheet--stub')).toContainText("I'll reach out on Instagram at @ada.climbs")
    await settled(page)
    await check(page, 'the community request stub')
  })

  test('a creator content request takes its brief, and has none', async ({ page }) => {
    const sent = []
    await standInTickets(page, sent, { status: 200, body: { id: 'u1', type: 'ugc', emailed: true, invited: false } })
    await open(page, '/ticket?type=ugc')
    await expect(page.getByRole('heading', { level: 1, name: 'Request Creator Content' })).toBeVisible()
    await page.getByLabel('Brand or business').fill('Trail Snacks Co')
    await page.getByRole('checkbox', { name: 'Photos' }).check()
    await page.getByRole('checkbox', { name: 'Short videos or reels' }).check()
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('radio', { name: 'Organic social posts' })).toBeFocused()
    await page.getByRole('radio', { name: 'Organic social posts' }).check()
    await page.getByRole('checkbox', { name: 'Outdoors and climbing' }).check()
    await page.getByRole('radio', { name: 'Paid', exact: true }).check()
    await page.getByRole('textbox', { name: /^The brief/ }).fill('Two reels and five photos of our bars on a climb.')
    await page.getByRole('textbox', { name: 'From' }).fill('Ada')
    await page.getByRole('textbox', { name: /^Email/ }).fill('ada@example.com')
    await page.getByRole('textbox', { name: /^Instagram handle/ }).fill('ada_makes')
    await settled(page)
    await check(page, 'a filled-in creator content request')
    await page.getByRole('button', { name: 'Tear off and send' }).click()
    await expect(page.getByRole('heading', { name: 'Ticket received' })).toBeFocused({ timeout: 5000 })
    expect(sent[0]).toMatchObject({ type: 'ugc', choices: { deliverables: ['photos', 'video'], usage: ['organic'], niche: ['outdoors'], budget: ['paid'] }, email: 'ada@example.com', instagram: 'ada_makes' })
    await expect(page.locator('.sheet--stub')).toContainText("I'll write back to ada@example.com")
    await settled(page)
    await check(page, 'the creator content stub')
  })

  test('the menu links to tickets through December 31, then hides the link', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-31T23:00:00-05:00'))
    await open(page, '/bio')
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tickets' })
    await expect(link).toBeVisible()
    await link.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Support Tickets' })).toBeVisible()
    await expect(link).toHaveAttribute('aria-current', 'page')
    await settled(page)
    await check(page, 'the menu with the Tickets link')

    await page.clock.setFixedTime(new Date('2027-01-01T00:00:00-05:00'))
    await open(page, '/bio')
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Bio' })).toBeVisible()
    await expect(link).toHaveCount(0)
  })
})
