// config.toml [about_card] first picks whether the home page's About card opens in plain English
// or JSON, and tab picks the tab it opens on (utils/aboutCard.js). Only the
// known values pass; anything else fails the build.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'smol-toml'
import { aboutCardConfig, openingView, TAB_ORDER, visibleTabs } from '../../utils/aboutCard.js'
import { BAD_ABOUT_FIRST, BAD_ABOUT_TAB } from './payloads.mjs'

test('"text" and "json" are the only values, and leaving it out means "text"', () => {
  assert.deepEqual(aboutCardConfig({ about_card: { first: 'text' } }), { config: { first: 'text', tab: 'hobbies' }, problems: [] })
  assert.deepEqual(aboutCardConfig({ about_card: { first: 'json' } }), { config: { first: 'json', tab: 'hobbies' }, problems: [] })
  assert.deepEqual(aboutCardConfig({}), { config: { first: 'text', tab: 'hobbies' }, problems: [] })
  assert.deepEqual(aboutCardConfig(), { config: { first: 'text', tab: 'hobbies' }, problems: [] })
})

test('anything else fails the build and falls back to plain English', () => {
  for (const first of BAD_ABOUT_FIRST) {
    const { config, problems } = aboutCardConfig({ about_card: { first } })
    assert.equal(problems.length, 1, JSON.stringify(first))
    assert.equal(config.first, 'text')
  }
})

test('tab: fact, hobbies, skills or xp, and leaving it out means hobbies', () => {
  for (const tab of ['fact', 'hobbies', 'skills', 'xp']) {
    assert.deepEqual(aboutCardConfig({ about_card: { tab } }), { config: { first: 'text', tab }, problems: [] })
  }
})

test('any other tab fails the build and falls back to hobbies', () => {
  for (const tab of BAD_ABOUT_TAB) {
    // null reads as left out in TOML terms, so it's the default rather than a problem
    if (tab === null) continue
    const { config, problems } = aboutCardConfig({ about_card: { tab } })
    assert.equal(problems.length, 1, JSON.stringify(tab))
    assert.equal(config.tab, 'hobbies')
  }
})

test('the tabs always read Fact, Hobbies, Skills, XP; tab only picks where the card opens', () => {
  assert.deepEqual(TAB_ORDER, ['fact', 'hobbies', 'skills', 'edu'])
  assert.equal(openingView('fact', true), 'fact')
  assert.equal(openingView('hobbies'), 'hobbies')
  assert.equal(openingView('skills'), 'skills')
  assert.equal(openingView('xp'), 'edu')
  for (const tab of BAD_ABOUT_TAB) assert.equal(openingView(tab), 'hobbies', JSON.stringify(tab))
})

test('the Fact tab stays hidden until the coin has revealed a fact', () => {
  assert.deepEqual(visibleTabs(false), ['hobbies', 'skills', 'edu'])
  assert.deepEqual(visibleTabs(true), ['fact', 'hobbies', 'skills', 'edu'])
  // tab = "fact" with no fact yet opens on Hobbies, the next tab along
  assert.equal(openingView('fact'), 'hobbies')
  assert.equal(openingView('fact', false), 'hobbies')
  for (const tab of BAD_ABOUT_TAB) assert.equal(openingView(tab, true), 'hobbies', JSON.stringify(tab))
})

test('the site config passes', () => {
  const toml = parse(readFileSync(new URL('../../config.toml', import.meta.url), 'utf8'))
  assert.deepEqual(aboutCardConfig(toml).problems, [])
})
