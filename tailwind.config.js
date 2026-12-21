// Loaded by assets/css/tailwind.css (@config): daisyUI 5 and Typography are @plugin there
module.exports = {
  theme: {
    extend: {
      typography: {
        // prose-purple's dark-mode link colour (#a855f7) is 4.0:1 on the site's charcoal background,
        // under AA's 4.5:1; purple-400 is 5.3:1. Blog posts and the feed use prose-invert prose-purple,
        // but daisyUI's theme sets .prose link colours (#a6adbb) over this, so it only applies where
        // daisyUI's prose colours don't (#308).
        purple: {
          css: {
            '--tw-prose-invert-links': '#c084fc'
          }
        }
      }
    }
  },

  plugins: [
    // Apple's Liquid Glass and frosted materials as classes (packages/tailwind-ios-glass), tinted
    // like the site's dark cards and daisyUI's dark neutral
    require('tailwind-ios-glass')({ materialTint: '35 38 42', glassTint: '42 50 60' })
  ]
}
