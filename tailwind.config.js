module.exports = {
  theme: {
    extend: {
      typography: {
        // prose-purple's dark-mode link colour (#a855f7) is 4.0:1 on the site's charcoal background,
        // under AA's 4.5:1; purple-400 is 5.3:1. Used by blog posts and the feed (prose-invert prose-purple).
        purple: {
          css: {
            '--tw-prose-invert-links': '#c084fc'
          }
        }
      }
    }
  },

  plugins: [
    require('@tailwindcss/typography'),
    require('daisyui'),
    // Apple's Liquid Glass and frosted materials as classes (packages/tailwind-ios-glass), tinted
    // like the site's dark cards and daisyUI's dark neutral
    require('tailwind-ios-glass')({ materialTint: '35 38 42', glassTint: '42 50 60' })
  ],

  daisyui: {
    themes: ['dark', 'night'],
  },
}
