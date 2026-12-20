// tailwind.config.js: every plugin must actually produce CSS with the Tailwind version the site
// builds with. daisyUI 5 is a Tailwind 4 plugin: under Tailwind 3 it loaded as an empty module
// and silently dropped every daisyUI class (the nav's buttons, badges, the theme).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'

const require = createRequire(import.meta.url)
const config = require('../../tailwind.config.js')

const build = async html => {
  const result = await postcss([tailwindcss({ ...config, content: [{ raw: html }] })]).process(
    '@tailwind base;\n@tailwind components;\n@tailwind utilities;',
    { from: undefined }
  )
  return result.css
}

test('every plugin in tailwind.config.js is a Tailwind plugin', () => {
  for (const plugin of config.plugins) {
    const ok = typeof plugin === 'function' || typeof plugin?.handler === 'function'
    assert.ok(ok, `not a Tailwind plugin (an ES module wrapper?): ${JSON.stringify(Object.keys(plugin ?? {}))}`)
  }
})

test('daisyUI classes used by the nav and pages are generated', async () => {
  const css = await build('<a class="btn btn-ghost btn-sm md:btn-md"></a><span class="badge"></span>')
  for (const cls of ['.btn', '.btn-ghost', '.btn-sm', '.badge']) {
    assert.ok(css.includes(`${cls} `) || css.includes(`${cls}{`) || css.includes(`${cls}:`), `${cls} missing`)
  }
  assert.match(css, /\[data-theme=dark\]|:root/, 'daisyUI theme variables missing')
})
