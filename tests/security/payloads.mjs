// Shared injection payloads for the security tests. Add to these whenever a new input
// surface appears, so every test file exercises it.

export const XSS_HTML = [
  '<script>alert(1)</script>',
  '<SCRIPT SRC=//evil.example/x.js></SCRIPT>',
  '<img src=x onerror=alert(1)>',
  '<img src="x" onerror="alert(1)">',
  '<svg onload=alert(1)>',
  '<svg><script>alert(1)</script></svg>',
  '<iframe src="javascript:alert(1)"></iframe>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<object data="javascript:alert(1)"></object>',
  '<embed src="javascript:alert(1)">',
  '<a href="javascript:alert(1)">click</a>',
  '<a href="JaVaScRiPt:alert(1)">click</a>',
  '<a href="&#106;avascript:alert(1)">click</a>',
  '<a href=" javascript:alert(1)">click</a>',
  '<a href="java\tscript:alert(1)">click</a>',
  '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">click</a>',
  '<a href="vbscript:msgbox(1)">click</a>',
  '<div style="background:url(javascript:alert(1))">x</div>',
  '<p onclick="alert(1)">x</p>',
  '<details open ontoggle=alert(1)>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
  '<form action="javascript:alert(1)"><button>x</button></form>',
  '<base href="https://evil.example/">',
  '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
  '<link rel=stylesheet href="https://evil.example/x.css">',
  '"><script>alert(1)</script>',
  "'><img src=x onerror=alert(1)>",
  '<!--<img src="--><img src=x onerror=alert(1)//">'
]

// Markdown that turns into dangerous HTML once rendered
export const XSS_MARKDOWN = [
  '[click](javascript:alert(1))',
  '[click](JAVASCRIPT:alert(1))',
  '[click](&#x6A;avascript:alert(1))',
  '[click](data:text/html,<script>alert(1)</script>)',
  '[click](vbscript:msgbox(1))',
  '![x](javascript:alert(1))',
  '![x](x" onerror="alert(1))',
  '[x](https://ok.example "title\\" onmouseover=\\"alert(1)")',
  '<https://ok.example/"onmouseover="alert(1)>'
]

export const UNSAFE_URLS = [
  'javascript:alert(1)',
  'JaVaScRiPt:alert(1)',
  ' javascript:alert(1)',
  '\njavascript:alert(1)',
  'java\nscript:alert(1)',
  'java\tscript:alert(1)',
  '&#106;avascript:alert(1)',
  'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
  'data:image/svg+xml,<svg onload=alert(1)>',
  'vbscript:msgbox(1)',
  'file:///etc/passwd',
  '//evil.example/x', // protocol-relative: leaves the site
  'http://', // no host
  '"><script>alert(1)</script>'
]

export const SAFE_URLS = ['https://dev.to/hansel', 'http://example.com/a?b=c#d', 'https://res.cloudinary.com/x.png', '/blog/hello-world']

export const XML_INJECTION = [
  'x</title><script>alert(1)</script>',
  ']]><evil/>',
  '<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]>',
  '&e;',
  '"\'<>&'
]

export const PATH_TRAVERSAL = [
  '../evil',
  '../../etc/passwd',
  '..%2f..%2fetc',
  '/etc/passwd',
  'a/b',
  'a\\b',
  'evil\u0000.md',
  '.hidden',
  '',
  ' ',
  'UPPER',
  'a'.repeat(300)
]

export const FRONT_MATTER_BREAKS = ['x\n---\nslug: evil', 'x\r\ndraft: true', '"\nsource: evil', 'a: b']

export const JS_BREAKOUTS = ['";process.exit(1)//', "'};globalThis.pwned=1;//", '`${globalThis.pwned=1}`', '</script><script>alert(1)</script>']

// Browser language tags (navigator.languages): read by the About card's translate link
export const HOSTILE_LANGUAGES = [
  'es&u=https://evil.example',
  'es#x',
  'es?tl=xx',
  'es/../x',
  'es x',
  'es\nx',
  'javascript:alert(1)',
  '-es',
  'es-',
  'e',
  'abcd',
  'es-' + 'x'.repeat(40)
]

export const PROTOTYPE_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', '__defineGetter__']

// The GitHub profile README: markup, markdown tricks, control characters and oversize text
export const HOSTILE_README = [
  ...XSS_HTML,
  ...XSS_MARKDOWN,
  'line one\u0000hidden\nline two',
  'bell\u0007 and escape \u001b[31m red',
  'x'.repeat(100_001)
]

// Long input for catastrophic-backtracking checks
export const REDOS = 'a'.repeat(50_000) + '!'

// Colours from config.toml [seasons], bound into the background's SVG gradient
export const HOSTILE_COLORS = [
  'red',
  '#fff',
  '#ffffff;}',
  '#12345g',
  'url(javascript:alert(1))',
  'expression(alert(1))',
  '#ffffff" onload="alert(1)',
  'var(--x)',
  ' #ffffff',
]

// The id on the social link hand-off page (/out/<id>): only known ids lead anywhere
export const OUTBOUND_IDS = [
  'https://evil.example',
  '//evil.example',
  'javascript:alert(1)',
  'mastodon/../../evil.example',
  'mastodon?x=https://evil.example',
  ' mastodon',
  'mastodon ',
  'MASTODON',
  'mastodon\u0000',
  '%6Dastodon',
  ''
]

// Gear list edits (README "Editing gear lists"): text from the editor that ends up in a JSON
// file, a commit message and a pull request on GitHub
export const GEAR_TEXT = [
  'Rope\n\nSigned-off-by: Mallory <m@evil.example>',
  'Rope\r\nCo-Authored-By: evil',
  '@everyone please merge',
  '`rm -rf /`',
  'Rope‮epoR', // right-to-left override
  'Rope​‍', // zero-width characters
  '\u0000\u0007\u001b[31mred',
  '<img src=x onerror=alert(1)>',
  '{{ constructor.constructor("alert(1)")() }}',
  'x'.repeat(10_000)
]

// POST /api/kudos bodies (netlify/functions/kudos.mjs): only a real post id counts
export const KUDOS_BODIES = [
  '',
  'null',
  '[]',
  '"post-hello-world"',
  '{"id":null}',
  '{"id":1}',
  '{"id":["post-hello-world"]}',
  '{"id":{"toString":"post-hello-world"}}',
  '{"id":"__proto__"}',
  '{"__proto__":{"id":"post-hello-world"}}',
  '{"id":"constructor"}',
  '{"id":"post-hello-world "}',
  '{"id":"POST-HELLO-WORLD"}',
  '{"id":"../counts"}',
  '{"id":"counts"}',
  '{"id":"seen/2026-10-25/x"}',
  '{"id":"<img src=x onerror=alert(1)>"}',
  '{id:"post-hello-world"}'
]

// Post ids for kudos (`post-<slug>`): only a plain slug, and only for a post the site has
export const KUDOS_POST_IDS = [
  'post-',
  'post--x',
  'post-../counts',
  'post-hello-world/../x',
  'post-hello-world/',
  'post-Hello-World',
  'post-hello world',
  'post-hello%2Fworld',
  'post-hello.world',
  'post-hello-world\u0000',
  'post-__proto__',
  `post-${'a'.repeat(300)}`,
  'POST-hello-world',
  'posthello-world'
]

// Bearer tokens for /api/gear/pending (GitHub Actions' sign-in, netlify/lib/githubOidc.mjs) that
// aren't a token at all; the ones that look right but are signed or aimed wrong are made in
// tests/security/github-oidc.test.mjs
export const BAD_BEARER_TOKENS = [
  '',
  'null',
  'Bearer',
  'a.b',
  'a.b.c.d',
  '..',
  'eyJhbGciOiJub25lIn0.eyJpc3MiOiJodHRwczovL3Rva2VuLmFjdGlvbnMuZ2l0aHVidXNlcmNvbnRlbnQuY29tIn0.',
  'not base64!.x.y',
  '<script>alert(1)</script>',
  'x'.repeat(10_000)
]

// Build-environment values that must never pass as a commit (utils/buildCommit.mjs)
export const BAD_COMMITS = [
  '',
  'main',
  'abc1234', // short hashes aren't accepted
  'g'.repeat(40),
  'a'.repeat(39),
  'a'.repeat(41),
  'a'.repeat(40) + '"><script>alert(1)</script>',
  '"><script>alert(1)</script>' + 'a'.repeat(40),
  'a'.repeat(40) + '\nX-Injected: 1',
  '../../' + 'a'.repeat(34),
  'javascript:alert(1)',
  { toString: () => 'a'.repeat(40) },
  ['a'.repeat(40)],
  null,
  undefined,
  40
]

// Visitor addresses as the kudos function might see them (netlify/functions/kudos.mjs visitorNet):
// odd, broken or hostile ones must never throw or grow the stored marker
export const KUDOS_IPS = [
  '',
  ' ',
  '::',
  ':::',
  '1::2::3',
  '12345::1',
  'g::1',
  '1:2:3:4:5:6:7:8:9',
  '999.999.999.999',
  '1.2.3',
  '::ffff:999.1.1.1',
  '[::1',
  'fe80::1%' + 'x'.repeat(500),
  '__proto__',
  '<script>alert(1)</script>',
  '../../seen',
  'x'.repeat(10_000)
]

// Blog slugs as Surprise me would turn them into a path (utils/lucky.mjs luckyPool): anything
// that could leave the site, climb out of /blog or carry markup
export const LUCKY_SLUGS = [
  '//evil.example',
  'https://evil.example',
  'javascript:alert(1)',
  '../../admin',
  '..',
  'a/b',
  'hello world',
  'x?redirect=https://evil.example',
  'x#frag',
  '%2F%2Fevil.example',
  '<img src=x onerror=alert(1)>',
  '\\\\evil.example',
  '-leading-dash',
  ''
]

// config.toml [lucky] search_engine_id goes into the cse.js script URL (components/LetMeSearch.vue)
export const BAD_SEARCH_ENGINE_IDS = [
  'abc&cx=other',
  'abc"><script>alert(1)</script>',
  'abc/../../evil.js',
  'abc?x=1',
  'abc#x',
  'abc def',
  'https://evil.example/x.js',
  'a'.repeat(65),
  42,
  true,
  ['abc'],
  { id: 'abc' }
]

// config.toml [about_card] first: only "text" or "json" (utils/aboutCard.js aboutCardConfig)
export const BAD_ABOUT_FIRST = ['JSON', 'Text', ' json', 'yaml', '', '__proto__', 'constructor', 'toString', '<script>alert(1)</script>', 1, 0, true, false, ['json'], { json: true }]
// config.toml [about_card] tab: only hobbies, fact, skills or xp (utils/aboutCard.js)
export const BAD_ABOUT_TAB = ['Hobbies', 'XP', ' xp', 'edu', 'contact', '', '__proto__', 'constructor', 'hasOwnProperty', '<img src=x onerror=alert(1)>', 1, 0, true, null, ['xp'], { xp: true }]

// POST /api/tickets bodies (netlify/functions/tickets.mjs, utils/tickets.mjs): none of these is a ticket
export const TICKET_BODIES = [
  '',
  'null',
  '[]',
  '"hug"',
  '{id:"hug"}',
  '{"type":null,"message":"hi"}',
  '{"type":1,"message":"hi"}',
  '{"type":["hug"],"message":"hi"}',
  '{"type":"__proto__","message":"hi"}',
  '{"type":"constructor","message":"hi"}',
  '{"type":"toString","message":"hi"}',
  '{"__proto__":{"type":"hug"},"message":"hi"}',
  '{"type":"HUG","message":"hi"}',
  '{"type":"hug ","message":"hi"}',
  '{"type":"../limits","message":"hi"}',
  '{"type":"hug"}',
  '{"type":"hug","message":""}',
  '{"type":"hug","message":"   \\n\\t "}',
  '{"type":"hug","message":"\\u200b\\u0000\\u202e"}',
  '{"type":"hug","message":["hi"]}',
  '{"type":"hug","message":{"toString":"hi"}}',
  '{"type":"hug","message":"hi","choices":"rough-day"}',
  '{"type":"hug","message":"hi","choices":["rough-day"]}',
  '{"type":"hug","message":"hi","choices":{"for":"rough-day"}}',
  '{"type":"hug","message":"hi","choices":{"__proto__":["rough-day"]}}',
  '{"type":"hug","message":"hi","choices":{"constructor":["rough-day"]}}',
  '{"type":"hug","message":"hi","choices":{"for":["__proto__"]}}',
  '{"type":"hug","message":"hi","choices":{"for":["cosmetic"]}}',
  '{"type":"hug","message":"hi","choices":{"severity":["cosmetic"]}}',
  '{"type":"hug","message":"hi","choices":{"for":[{"id":"rough-day"}]}}',
  '{"type":"bug","message":"hi","choices":{"severity":["cosmetic","on-fire"]}}',
  '{"type":"hug","message":"","choices":{"for":[]}}',
  '{"type":"bug","message":"","choices":{"severity":["broken"]}}',
  '{"type":"brunch","message":"hi","choices":{"what":["coffee"]}}',
  '{"type":"brunch","message":"hi","name":"Ada","email":"ada@example.com"}',
  '{"type":"brunch","message":"hi","choices":{"what":["coffee"]},"name":"Ada","email":"ada@example.com","phone":"call me"}',
  '{"type":"sidequest","message":"hi","choices":{"how":["video"],"remind":["1-day"]},"name":"Ada","email":"ada@example.com","phone":"7045550123"}',
  '{"type":"sidequest","message":"hi","fields":["x"],"choices":{"how":["video"],"remind":["1-day"]},"name":"Ada","email":"ada@example.com","phone":"7045550123"}',
  '{"type":"hug","message":"hi","signed":true}',
  '{"type":"hug","message":"hi","signed":true,"name":"Ada","email":"not an email"}',
  '{"type":"hug","message":"hi","signed":true,"name":"Ada","email":"a@b"}',
  '{"type":"hug","message":"hi","signed":true,"name":"Ada","email":"\\"<script>\\"@x.com"}',
  '{"type":"hug","message":"hi","signed":true,"name":"Ada","email":"a@b.com\\r\\nBcc: evil@x.com"}',
  '{"type":"hug","message":"hi","signed":true,"name":"   ","email":"a@b.com"}'
]

// Addresses a signed ticket refuses (header injection, markup, lists, nothing at all)
export const BAD_EMAILS = [
  '',
  'a',
  'a@b',
  '@b.com',
  'a@.com',
  'a b@c.com',
  'a@b.c',
  'a@b.com\r\nBcc: x@y.com',
  'a@b.com, c@d.com',
  'a@b.com;c@d.com',
  '<a@b.com>',
  '"a"@b.com',
  'javascript:alert(1)@b.com',
  `${'a'.repeat(250)}@b.com`
]

// Sidequest blanks (utils/tickets.mjs): each is refused, with the others filled in well
export const BAD_SIDEQUEST_FIELDS = [
  ['title', ''],
  ['title', '   '],
  ['title', ['Hike']],
  ['date', ''],
  ['date', '2026-02-30'],
  ['date', '2026-13-01'],
  ['date', '12/20/2026'],
  ['date', '2026-12-20T10:00'],
  ['date', '2020-01-01'],
  ['date', '2099-01-01'],
  ['start', '9am'],
  ['start', '24:00'],
  ['start', '09:60'],
  ['end', '06:00'],
  ['end', '06:30'],
  ['timezone', ''],
  ['timezone', 'Mars/Olympus_Mons'],
  ['timezone', '__proto__'],
  ['timezone', 'america/new_york'],
  ['location', ''],
  ['location', { toString: 'x' }]
]

// Callback numbers a sidequest or brunch refuses
export const BAD_PHONES = ['123', '555-01', 'call me', '+1 (704) 555-0123 ext 9', '7045550123\r\nX-Header: y', '<script>', '1'.repeat(16), '++17045550123', '+'.padEnd(40, '1')]

// Instagram handles a community or creator content ticket must refuse
export const BAD_INSTAGRAM = [
  '@',
  '@@ada',
  'ada climbs',
  '.ada',
  'ada.',
  'ada..climbs',
  'ada-climbs',
  'https://instagram.com/ada',
  'instagram.com/ada',
  'x'.repeat(31),
  '<script>alert(1)</script>',
  'ada\r\nBcc: victim@example.com',
  'ada"onmouseover="x',
  'ádá',
  'ada@example.com'
]
