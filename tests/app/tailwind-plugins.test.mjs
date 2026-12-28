// assets/css/tailwind.css (Tailwind CSS 4, daisyUI 5, Typography, tachyons) and tailwind.config.js:
// every plugin must actually produce CSS with the Tailwind version the site builds with. daisyUI 5
// under Tailwind 3 loaded as an empty module and silently dropped every daisyUI class (the nav's
// buttons, badges, the theme), so this builds the site's real stylesheet and looks for them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from '@tailwindcss/node'

const require = createRequire(import.meta.url)
const config = require('../../tailwind.config.js')
const cssDir = join(dirname(fileURLToPath(import.meta.url)), '../../assets/css')
const entry = readFileSync(join(cssDir, 'tailwind.css'), 'utf8')

// Classes the nav, the gear lists and the forms use
const CANDIDATES = ['btn', 'btn-ghost', 'btn-sm', 'md:btn-md', 'badge', 'badge-success', 'input', 'input-sm', 'prose', 'liquid-glass', 'list', 'status']

const build = async () => {
  const compiler = await compile(entry, { base: cssDir, onDependency: () => {} })
  return compiler.build(CANDIDATES)
}

test('every plugin in tailwind.config.js is a Tailwind plugin', () => {
  for (const plugin of config.plugins) {
    const ok = typeof plugin === 'function' || typeof plugin?.handler === 'function'
    assert.ok(ok, `not a Tailwind plugin (an ES module wrapper?): ${JSON.stringify(Object.keys(plugin ?? {}))}`)
  }
})

test('daisyUI, Typography and tailwind-ios-glass classes used by the site are generated', async () => {
  const css = await build()
  for (const cls of ['.btn', '.btn-ghost', '.btn-sm', '.badge', '.badge-success', '.input', '.input-sm', '.prose', '.liquid-glass']) {
    assert.ok(new RegExp(`\\${cls}[\\s{:,.]`).test(css), `${cls} missing`)
  }
})

test("the dark theme keeps daisyUI 3's colours", async () => {
  const css = await build()
  assert.match(css, /--color-base-content: #a6adbb/)
  assert.match(css, /--color-base-100: #1d232a/)
})

test("daisyUI's list and status components stay out of the site's own .list and .status", async () => {
  const css = await build()
  assert.doesNotMatch(css, /\.list\s*\{[^}]*flex-direction/)
  assert.doesNotMatch(css, /\.status\s*\{[^}]*aspect-ratio/)
})

test('tachyons sits below daisyUI, and its colour classes above it', async () => {
  const css = await build()
  assert.match(css, /@layer theme, base, tachyons, components, utilities, tachyons-colors;/)
  assert.match(css, /@layer tachyons\s*\{[\s\S]*normalize\.css/)
  assert.match(css, /@layer tachyons-colors\s*\{[\s\S]*\.white\s*\{/)
})
