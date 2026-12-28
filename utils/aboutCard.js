// The home page's About card opens on XP when the URL is /#xp (the Bio page links there).
// The hash is outside input: only that exact value counts.
export const opensXp = hash => typeof hash === 'string' && hash.toLowerCase() === '#xp'

// config.toml [about_card] first: which side the card opens on and comes back to, "text" (plain
// English) or "json". Leave it out for "text".
// config.toml [about_card] tab: the tab the card opens on, "fact", "hobbies", "skills" or "xp".
// It doesn't move the tabs, which always read Fact, Hobbies, Skills, XP (Fact only once the coin
// has revealed a fact, so "fact" opens on Hobbies until then). Leave it out for "hobbies".
// Anything else in either fails the build.
export const ABOUT_FIRST = ['text', 'json']
export const ABOUT_TABS = ['fact', 'hobbies', 'skills', 'xp']
const DEFAULTS = { first: 'text', tab: 'hobbies' }
const known = (list, value) => typeof value === 'string' && list.includes(value)
export function aboutCardConfig(toml = {}) {
  const card = toml?.about_card ?? {}
  const config = { ...DEFAULTS }
  const problems = []
  const first = card.first ?? DEFAULTS.first
  if (known(ABOUT_FIRST, first)) config.first = first
  else problems.push('[about_card] first: "text" or "json"')
  const tab = card.tab ?? DEFAULTS.tab
  if (known(ABOUT_TABS, tab)) config.tab = tab
  else problems.push('[about_card] tab: "fact", "hobbies", "skills" or "xp"')
  return { config, problems }
}

// The card's view ids, in the order the tabs always appear (XP's view is "edu")
const VIEW = { xp: 'edu' }
export const TAB_ORDER = ABOUT_TABS.map(tab => VIEW[tab] ?? tab)
// The tabs on show, in that order: Fact only once the coin has revealed a fact
export const visibleTabs = hasFact => TAB_ORDER.filter(id => hasFact || id !== 'fact')
// The view the card opens on: the configured tab, or Hobbies if it isn't a known tab, or if it's
// Fact and there's no fact to show yet
export const openingView = (configured, hasFact = false) => {
  let tab = known(ABOUT_TABS, configured) ? configured : DEFAULTS.tab
  if (tab === 'fact' && !hasFact) tab = DEFAULTS.tab
  return VIEW[tab] ?? tab
}
