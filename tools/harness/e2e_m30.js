// M30 end to end: Curriculum Home and Programmes and courses (docs/milestones/M30-curriculum-home-and-catalogue.md).
//
//   node tools/harness/e2e_m30.js shots/m30
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away staff accounts, one per role.
//
//  1. The Super admin opens /curriculum: figures, Needs attention and Quick links. Every attention
//     line links to a real page.
//  2. Programmes and courses lists programmes and short courses; the Programmes tab filters; a
//     programme row opens its page; the old /curriculum/programs and /console/programs links land
//     on the hub.
//  3. New short course opens the builder; its trail goes back to Programmes and courses.
//  4. A Cohort manager sees no "New programme" and only programmes; a Curriculum designer sees
//     Home without cohort lines.
//  5. Light, dark and phone screenshots of both pages; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Cohort manager', 'Curriculum designer')))

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    const expected = (m) => /status of 401/.test(m.text()) && /\/auth\/session$|\/identity\/me$/.test(m.location()?.url ?? '')
    p.on('console', (m) => m.type() === 'error' && !expected(m) && problems.push(`console: ${m.text()} ${m.location()?.url ?? ''}`))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    // a Curriculum page must never ask for data its person may not read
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
  const path = (p) => new URL(p.url()).pathname
  const noSideScroll = async (p, where) => {
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `${where} scrolls sideways by ${over}px`)
  }

  // 1. Home
  const admin = await newPage()
  await login(admin, people.staff)
  await admin.goto(BASE + '/curriculum', { waitUntil: 'networkidle' })
  await admin.getByRole('heading', { name: 'Curriculum', level: 1 }).waitFor()
  await admin.getByText('Needs attention').waitFor()
  await admin.getByText('Quick links').waitFor()
  await admin.getByRole('region', { name: 'Curriculum figures' }).waitFor()
  const hrefs = await admin.locator('ul.divide-y a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
  for (const h of hrefs) assert.ok(/^\/curriculum\//.test(h), `attention line goes to ${h}`)
  await shot(admin, '01-home-light')
  step(`Curriculum Home: figures, ${hrefs.length} attention lines, quick links`)

  // 2. hub
  await admin.getByRole('link', { name: 'Programmes and courses' }).first().click()
  await admin.waitForURL(/\/curriculum\/catalogue/)
  await admin.getByRole('heading', { name: 'Programmes and courses', level: 1 }).waitFor()
  await admin.getByRole('tab', { name: /Programmes/ }).click()
  await admin.waitForURL(/kind=program/)
  await admin.waitForLoadState('networkidle')
  await shot(admin, '02-hub-programmes')
  const firstProgramme = admin.locator('table a[href^="/curriculum/programs/"]').first()
  if (await firstProgramme.count()) {
    await firstProgramme.click()
    await admin.waitForURL(/\/curriculum\/programs\/[0-9a-f-]+/)
    await admin.getByRole('tab', { name: 'Cohorts' }).waitFor()
  }
  for (const old of ['/curriculum/programs', '/console/programs']) {
    await admin.goto(BASE + old, { waitUntil: 'networkidle' })
    assert.strictEqual(path(admin), '/curriculum/catalogue', `${old} landed on ${path(admin)}`)
  }
  step('the hub lists and filters; old programme links land on it')

  // 3. new short course
  await admin.goto(BASE + '/curriculum/catalogue', { waitUntil: 'networkidle' })
  await admin.getByRole('button', { name: 'New short course' }).click()
  await admin.getByRole('dialog').getByLabel('Course title').fill(`E2E short course ${Date.now()}`)
  await admin.getByRole('dialog').getByRole('button', { name: 'Create and open builder' }).click()
  await admin.waitForURL(/\/curriculum\/build\//)
  await admin.getByRole('link', { name: 'Programmes and courses' }).first().waitFor()
  step('New short course opens the builder; its trail goes back to the hub')

  // 4. narrower roles
  const manager = await newPage()
  await login(manager, people['Cohort manager'])
  await manager.goto(BASE + '/curriculum/catalogue', { waitUntil: 'networkidle' })
  await manager.getByRole('heading', { name: 'Programmes and courses', level: 1 }).waitFor()
  assert.strictEqual(await manager.getByRole('button', { name: 'New programme' }).count(), 0, 'a cohort manager can create a programme')
  assert.strictEqual(await manager.getByText('Short course', { exact: true }).count(), 0, 'a cohort manager sees short courses')
  const designer = await newPage()
  await login(designer, people['Curriculum designer'])
  await designer.goto(BASE + '/curriculum', { waitUntil: 'networkidle' })
  await designer.getByText('Needs attention').waitFor()
  assert.strictEqual(await designer.getByText(/has no tutor|has no sessions planned/).count(), 0, 'a designer sees cohort lines')
  step('each role sees only its own lines and actions')

  // 5. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people.staff)
    for (const [route, name] of [
      ['/curriculum', 'home'],
      ['/curriculum/catalogue', 'hub'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `03-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M30 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
