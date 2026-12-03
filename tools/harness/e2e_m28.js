// M28 end to end: one area per staff job (docs/milestones/M28-areas-foundation.md).
//
//   node tools/harness/e2e_m28.js shots/m28
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away staff accounts, one per default role.
//
//  1. A Curriculum designer lands in Curriculum. Switch to lists Curriculum (and My learning), never
//     Finance, the Admin console or the Instructor studio. /finance says the area isn't theirs; an old
//     /console/sales link lands on the Finance page and says "no access" without loading money data.
//     An old studio builder link opens the Curriculum builder.
//  2. A Finance user lands in Finance; an old /console/payouts link opens /finance/payouts.
//  3. A Tutor lands in Teaching.
//  4. The Admin opens every area's home; /console opens Settings; old console links keep their query.
//  5. An approved marketplace instructor keeps the studio and its money pages.
//  6. Light, dark and phone screenshots of each area's first page.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Curriculum designer', 'Finance', 'Tutor')))

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    // only "who is signed in?" while signed out may fail; everything else is a problem
    const expected = (m) => /status of 401/.test(m.text()) && /\/auth\/session$|\/identity\/me$/.test(m.location()?.url ?? '')
    p.on('console', (m) => m.type() === 'error' && !expected(m) && problems.push(`console: ${m.text()} ${m.location()?.url ?? ''}`))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    // a staff page must never ask for data its person may not read
    p.on('response', (r) => r.url().includes('/api/v1/console/') && r.status() === 403 && problems.push(`403 ${r.url()}`))
    return p
  }
  const step = (s) => console.log('✓', s)
  const shot = async (p, n) => (await p.waitForTimeout(500), p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }))
  const newPage = async (opts = { viewport: { width: 1440, height: 900 } }, theme = 'light') => {
    const ctx = await b.newContext(opts)
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme)
    const p = track(await ctx.newPage())
    p.setDefaultTimeout(45_000)
    return p
  }
  const login = async (p, email) => {
    await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
    await p.getByRole('button', { name: 'Log in' }).click()
    await p.waitForURL((u) => !u.pathname.startsWith('/login'))
    await p.waitForLoadState('networkidle')
  }
  const switchTargets = async (p) => {
    await p.getByRole('button', { name: /switch|area/i }).first().click()
    const items = await p.getByRole('menuitem').allInnerTexts()
    await p.keyboard.press('Escape')
    return items.map((t) => t.split('\n')[0].trim())
  }
  const path = (p) => new URL(p.url()).pathname

  // 1. Curriculum designer
  {
    const p = await newPage()
    await login(p, people['Curriculum designer'])
    assert.ok(path(p).startsWith('/curriculum'), `designer landed on ${path(p)}`)
    await p.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(p, '01-curriculum-designer')
    const targets = await switchTargets(p)
    assert.ok(targets.includes('Curriculum'), targets.join(', '))
    for (const no of ['Finance', 'Admin console', 'Instructor studio', 'People', 'Support']) assert.ok(!targets.includes(no), `designer sees ${no}`)
    step('a curriculum designer lands in Curriculum and sees no money, people or studio')

    await p.goto(BASE + '/finance', { waitUntil: 'networkidle' })
    await p.getByText("This area isn't part of your job").waitFor()
    await p.goto(BASE + '/console/sales?range=30d', { waitUntil: 'networkidle' })
    assert.strictEqual(path(p), '/finance/sales')
    assert.ok(p.url().includes('range=30d'), 'the query is kept')
    await p.getByText("You don't have access to this page").waitFor()
    step('Finance is closed to a curriculum designer, and old money links say so without loading data')

    await p.goto(BASE + '/studio', { waitUntil: 'networkidle' })
    assert.ok(path(p).startsWith('/curriculum'), `studio sent the designer to ${path(p)}`)
    step('the Instructor studio sends staff to Curriculum')
    await p.context().close()
  }

  // 2. Finance
  {
    const p = await newPage()
    await login(p, people.Finance)
    assert.strictEqual(path(p), '/finance')
    await p.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(p, '02-finance')
    await p.goto(BASE + '/console/payouts', { waitUntil: 'networkidle' })
    assert.strictEqual(path(p), '/finance/payouts')
    const targets = await switchTargets(p)
    assert.ok(!targets.includes('Curriculum'), 'finance sees Curriculum')
    step('finance lands in Finance; an old payouts link opens the Finance page')
    await p.context().close()
  }

  // 3. Tutor
  {
    const p = await newPage()
    await login(p, people.Tutor)
    assert.strictEqual(path(p), '/teaching')
    await p.getByRole('heading', { level: 1 }).first().waitFor()
    await shot(p, '03-teaching')
    step('a tutor lands in Teaching')
    await p.context().close()
  }

  // 4. Admin: every area, and the old console addresses
  {
    const p = await newPage()
    await login(p, people.staff)
    assert.ok(path(p).startsWith('/curriculum'), `admin landed on ${path(p)}`)
    const targets = await switchTargets(p)
    for (const a of ['Curriculum', 'Teaching', 'People', 'Finance', 'Support', 'Admin console']) assert.ok(targets.includes(a), `admin misses ${a}`)
    for (const [home, n] of [['/curriculum', 'curriculum'], ['/teaching', 'teaching'], ['/people', 'people'], ['/finance', 'finance'], ['/support-desk', 'support'], ['/console', 'admin']]) {
      await p.goto(BASE + home, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `04-admin-${n}`)
    }
    await p.goto(BASE + '/console', { waitUntil: 'networkidle' })
    assert.strictEqual(path(p), '/console/settings')
    for (const [from, to] of [['/console/students', '/people/learners'], ['/console/approvals', '/curriculum/approvals'], ['/console/corporate/live', '/curriculum/live-training'], ['/console/corporate', '/finance/company-packages'], ['/console/communications', '/support-desk/communications'], ['/console/otj', '/curriculum/hours']]) {
      await p.goto(BASE + from, { waitUntil: 'networkidle' })
      assert.strictEqual(path(p), to, `${from} went to ${path(p)}`)
    }
    step('the admin opens every area, and old console addresses go to the new pages')

    // dark mode and phone
    const dark = await newPage(undefined, 'dark')
    await login(dark, people.staff)
    for (const [home, n] of [['/curriculum/programs', 'curriculum'], ['/finance', 'finance'], ['/people/learners', 'people']]) {
      await dark.goto(BASE + home, { waitUntil: 'networkidle' })
      await shot(dark, `05-dark-${n}`)
    }
    const phone = await newPage({ ...devices['iPhone 13'] })
    await login(phone, people.staff)
    for (const [home, n] of [['/curriculum/programs', 'curriculum'], ['/teaching', 'teaching'], ['/people/learners', 'people'], ['/finance', 'finance'], ['/support-desk/communications', 'support'], ['/console/settings', 'admin']]) {
      await phone.goto(BASE + home, { waitUntil: 'networkidle' })
      const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(overflow <= 1, `${home} scrolls sideways on a phone (${overflow}px)`)
      await shot(phone, `06-phone-${n}`)
    }
    step('dark mode and phone: no sideways scroll')
    await Promise.all([p, dark, phone].map((x) => x.context().close()))
  }

  // 5. marketplace instructor keeps the studio
  {
    const p = await newPage()
    await login(p, people.teacher)
    await p.goto(BASE + '/studio/revenue', { waitUntil: 'networkidle' })
    assert.strictEqual(path(p), '/studio/revenue')
    await p.getByRole('heading', { level: 1 }).first().waitFor()
    step('an approved instructor keeps the studio and its money pages')
    await p.context().close()
  }

  await b.close()
  if (problems.length) {
    console.error('Problems:\n' + problems.join('\n'))
    process.exit(1)
  }
  console.log('M28 OK')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
