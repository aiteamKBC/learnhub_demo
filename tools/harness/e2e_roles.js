// Staff roles, the seeded programs and the page width (2026-11-28).
//
//   node tools/harness/e2e_roles.js shots/roles
//
// Needs: the e2e Neon branch with every migration (identity 0007 adds the roles), the four
// demo programs seeded there (seed_programs), and tools/harness/serve.py running.
// Throw-away accounts come from tools/harness/e2e_staff.py: one Admin plus one staff member
// per role below, all with the harness test password.
//
// Covers:
//  1. Curriculum designer: programs and courses only. No dashboard, sales, payouts,
//     people or settings in the menu; a money page shows "no access"; the studio hides
//     an instructor's Money pages from them.
//  2. The seeded programs: all four are listed; a module has a video, a quiz and a module
//     task in the studio, and no reflection.
//  3. Support: tickets, reviews and people, but no announcements or templates, and no
//     instructor earnings.
//  4. Finance: the dashboard and payouts, not courses.
//  5. Admin: every area, with the announcements tab.
//  6. Page width: 90% of the space next to the menu on a wide screen, full width on a phone.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const ROLES = ['Curriculum designer', 'Support', 'Finance']
const PROGRAMS = ['Project Controls Professional (Level 6)', 'Marketing Manager (Level 6)', 'Marketing Executive (Level 4)', 'Executive MBA']

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    // 403s are the point of this script: a refused area answers 403 and the page says so
    p.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && problems.push('console: ' + m.text()))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    return p
  }
  const step = (s) => console.log('✓', s)
  const shot = async (p, n) => (await p.waitForTimeout(400), p.screenshot({ path: `${OUT}/${n}.png` }))

  const who = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, ...ROLES)))
  console.log('  admin:', who.staff, ' roles:', ROLES.map((r) => who[r]).join(', '))

  const newPage = async (email, viewport = { width: 1440, height: 900 }, extra = {}) => {
    const ctx = await b.newContext({ viewport, ...extra })
    const p = track(await ctx.newPage())
    await p.goto(BASE + '/login')
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
    await p.getByRole('button', { name: 'Log in' }).click()
    await p.waitForURL((u) => !u.pathname.startsWith('/login'))
    global.__rolesdebug = p // the newest page is the one a failure screenshot shows
    return p
  }
  const menu = (p) => p.getByRole('navigation', { name: 'Admin' })
  // the menu fills in once the staff permissions load: let it settle before reading it
  const menuLabels = async (p) => {
    await p.waitForLoadState('networkidle')
    await menu(p).getByRole('link').first().waitFor()
    return (await menu(p).getByRole('link').allInnerTexts()).map((t) => t.trim().split('\n')[0])
  }
  const noAccess = (p) => p.getByText("You don't have access to this page").waitFor()

  // ================================================================ 1. curriculum designer
  const d = await newPage(who['Curriculum designer'])
  await d.goto(BASE + '/console')
  // /console opens the first page this person may see (the dashboard is Finance's)
  await d.waitForURL((u) => u.pathname !== '/console')
  await menu(d).waitFor()
  let labels = await menuLabels(d)
  for (const l of ['Courses', 'Approvals', 'Certificates', 'Programs']) assert(labels.includes(l), `designer menu has ${l}: ${labels}`)
  for (const l of ['Dashboard', 'Sales & orders', 'Payouts', 'Students', 'Instructors', 'Settings', 'Commissions'])
    assert(!labels.includes(l), `designer menu hides ${l}`)
  await d.goto(BASE + '/console/payouts')
  await noAccess(d)
  await shot(d, 'roles-01-designer-no-access')
  await d.goto(BASE + '/console/courses')
  await d.getByRole('heading', { name: 'Course management' }).first().waitFor()
  // the studio: no instructor money for staff who aren't instructors
  await d.goto(BASE + '/studio/revenue')
  await d.waitForURL((u) => u.pathname === '/studio')
  assert.strictEqual(await d.getByRole('link', { name: 'Sales & earnings' }).count(), 0, 'no Money menu in the studio')
  step('1. curriculum designer: programs and courses only; money pages refused; no studio Money')

  // ================================================================ 2. the seeded programs
  await d.goto(BASE + '/console/programs')
  await d.getByRole('heading', { name: 'Programs' }).first().waitFor()
  for (const t of PROGRAMS) await d.getByRole('link', { name: t, exact: true }).first().waitFor()
  await shot(d, 'roles-02-programs')
  await d.getByRole('link', { name: PROGRAMS[0], exact: true }).first().click()
  await d.getByRole('tab', { name: 'Structure' }).click()
  await d.getByText('Module 1', { exact: true }).waitFor()
  await d.getByRole('link', { name: /Edit in studio/ }).first().click()
  await d.waitForURL(/\/studio\/courses\/[^/]+\/curriculum/)
  await d.getByText('Video: The project charter').first().waitFor()
  // weeks are folded in the builder: the quiz and the module task are in the module's last week
  await d.getByText(/^Week 3: Integration and change control/).first().click()
  await d.getByText('Quiz: Project Management Professional').first().waitFor()
  await d.getByText('Module task: Project Management Professional').first().waitFor()
  assert.strictEqual(await d.getByText(/^Reflection/).count(), 0, 'no reflection components')
  await shot(d, 'roles-03-module-builder')
  step('2. four seeded programs; module 1 has a video, a quiz and the module task, no reflection')

  // ================================================================ 3. support
  const s = await newPage(who.Support)
  await s.goto(BASE + '/console')
  await s.waitForURL((u) => u.pathname !== '/console')
  labels = await menuLabels(s)
  for (const l of ['Students', 'Instructors', 'Reviews', 'Communications']) assert(labels.includes(l), `support menu has ${l}: ${labels}`)
  for (const l of ['Payouts', 'Sales & orders', 'Courses', 'Settings']) assert(!labels.includes(l), `support menu hides ${l}`)
  await s.goto(BASE + '/console/communications')
  await s.getByRole('tab', { name: /Support tickets/ }).waitFor()
  assert.strictEqual(await s.getByRole('tab', { name: /Announcements/ }).count(), 0, 'no announcements tab for Support')
  assert.strictEqual(await s.getByRole('tab', { name: /Notification templates/ }).count(), 0, 'no templates tab for Support')
  await s.goto(BASE + '/console/instructors')
  await s.getByRole('heading', { name: 'Instructor management' }).first().waitFor()
  await s.waitForLoadState('networkidle')
  assert.strictEqual(await s.getByRole('columnheader', { name: /Earn/ }).count(), 0, 'no earnings column for Support')
  await shot(s, 'roles-04-support-instructors')
  step('3. support: tickets, reviews and people; no announcements, templates or earnings')

  // ================================================================ 4. finance
  const f = await newPage(who.Finance)
  await f.goto(BASE + '/console')
  await f.getByRole('heading', { name: 'Admin dashboard' }).waitFor()
  labels = await menuLabels(f)
  for (const l of ['Dashboard', 'Sales & orders', 'Payouts', 'Pricing']) assert(labels.includes(l), `finance menu has ${l}: ${labels}`)
  for (const l of ['Courses', 'Approvals', 'Settings', 'Programs']) assert(!labels.includes(l), `finance menu hides ${l}`)
  await f.goto(BASE + '/console/courses')
  await noAccess(f)
  step('4. finance: dashboard, sales and payouts; courses refused')

  // ================================================================ 5. admin
  const a = await newPage(who.staff)
  await a.goto(BASE + '/console')
  await a.getByRole('heading', { name: 'Admin dashboard' }).waitFor()
  labels = await menuLabels(a)
  for (const l of ['Dashboard', 'Courses', 'Payouts', 'Students', 'Settings', 'Programs', 'Companies'])
    assert(labels.includes(l), `admin menu has ${l}: ${labels}`)
  await a.goto(BASE + '/console/communications')
  await a.getByRole('tab', { name: /Announcements/ }).waitFor()
  step('5. admin: every area, with announcements')

  // ================================================================ 6. page width
  await a.goto(BASE + '/console/courses')
  await a.getByRole('heading', { name: 'Course management' }).first().waitFor()
  const ratio = await a.evaluate(() => {
    const m = document.getElementById('main')
    return m.getBoundingClientRect().width / m.parentElement.getBoundingClientRect().width
  })
  assert(Math.abs(ratio - 0.9) < 0.02, `workspace content is 90% wide (got ${ratio.toFixed(3)})`)
  const pub = await newPage(who.staff)
  await pub.goto(BASE + '/courses')
  await pub.waitForLoadState('networkidle')
  const pubRatio = await pub.evaluate(() => document.querySelector('.page-width').getBoundingClientRect().width / document.documentElement.clientWidth)
  assert(Math.abs(pubRatio - 0.9) < 0.02, `public pages are 90% wide (got ${pubRatio.toFixed(3)})`)
  const phone = await newPage(who.staff, devices['iPhone 13'].viewport, { ...devices['iPhone 13'], viewport: undefined })
  await phone.goto(BASE + '/console/courses')
  await phone.getByRole('heading', { name: 'Course management' }).first().waitFor()
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert(overflow <= 0, `no horizontal scroll on a phone (${overflow}px)`)
  await shot(phone, 'roles-05-phone-courses')
  step('6. page width: 90% on a wide screen, full width and no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error('PROBLEMS:\n' + [...new Set(problems)].join('\n'))
    process.exit(1)
  }
  console.log('e2e_roles: all steps passed')
})().catch(async (e) => {
  console.error('FAILED:', e.message)
  if (global.__rolesdebug) await global.__rolesdebug.screenshot({ path: `${OUT}/roles-FAILED.png` }).catch(() => {})
  process.exit(1)
})
