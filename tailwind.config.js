// Loaded by assets/css/tailwind.css (@config): daisyUI 5 and Typography are @plugin there
module.exports = {
  plugins: [
    // Apple's Liquid Glass and frosted materials as classes (packages/tailwind-ios-glass), tinted
    // like the site's dark cards and daisyUI's dark neutral
    require('tailwind-ios-glass')({ materialTint: '35 38 42', glassTint: '42 50 60' })
  ]
}
