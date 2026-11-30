// M27 end to end: an instructor's course sold to companies.
//
//   node tools/harness/e2e_m27.js shots/m27
//
// Needs the e2e branch migrated (catalog 0016, payouts 0007) and tools/harness/serve.py running.
//
//  1. An instructor turns on "Sell to companies" on their course's Pricing tab, with a
//     suggested price per seat.
//  2. Staff see it under "Suggested by instructors" in Console > Company packages, make the
//     package from it, and the packages list shows who made the course.
//  3. The instructor's card now says the course is on sale to companies.
//  4. Light, dark and phone screenshots; no sideways scroll on a phone.
// (Earnings on company payments and refunds are covered by apps/payouts/tests/test_company_sales.py.)
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')

const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')
const py = (script, ...args) => lastLine(run(script, ...args))

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    p.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && problems.push('console: ' + m.text()))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    return p
  }
  const step = (s) => console.log('✓', s)
  const shot = async (p, n) => (await p.waitForTimeout(500), p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }))
  const newPage = async (email, opts = { viewport: { width: 1440, height: 900 } }, theme = 'light') => {
    const ctx = await b.newContext(opts)
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme)
    const p = track(await ctx.newPage())
    p.setDefaultTimeout(45_000)
    global.__m27debug = p
    await p.goto(BASE + '/login', { waitUntil: 'networkidle' })
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
    await p.getByRole('button', { name: 'Log in' }).click()
    await p.waitForURL((u) => !u.pathname.startsWith('/login'))
    return p
  }
  const toast = (p, t) => p.locator('[data-sonner-toast]').filter({ hasText: t }).first().waitFor()

  const s = JSON.parse(py('e2e_m27_setup.py', NEW_USER_PASSWORD))
  const pricing = `/studio/courses/${s.course_id}/pricing`

  // ================================================================ 1. the instructor opts in
  const t = await newPage(s.teacher)
  await t.goto(BASE + pricing, { waitUntil: 'networkidle' })
  await t.getByRole('heading', { name: 'Sell to companies' }).waitFor()
  await t.getByRole('switch', { name: 'Sell to companies' }).click()
  await t.getByLabel(/Suggested price a seat/).fill('35')
  await t.getByRole('button', { name: 'Save', exact: true }).click()
  await toast(t, 'Companies can now be offered your course')
  await t.getByText('Waiting for LearnHub to put it on sale.').waitFor()
  await shot(t, 'm27-01-instructor-opt-in')
  step('1. the instructor offered the course to companies, suggesting £35 a seat')

  // ================================================================ 2. staff make the package
  const st = await newPage(s.staff)
  await st.goto(BASE + '/console/corporate', { waitUntil: 'networkidle' })
  const suggestions = st.locator('div').filter({ has: st.getByRole('heading', { name: 'Suggested by instructors' }) }).last()
  const row = st.getByRole('row').filter({ hasText: s.title })
  await row.waitFor()
  assert.ok((await row.textContent()).includes('£35'), 'the suggested price shows')
  await shot(st, 'm27-02-suggestions')
  await row.getByRole('button', { name: 'Make a package' }).click()
  const dialog = st.getByRole('dialog', { name: 'New company package' })
  await dialog.getByText('By Ina Teach.').waitFor()
  const tier = dialog.getByLabel('Price')
  const firstTier = await tier.locator('option').nth(1).getAttribute('value')
  await tier.selectOption(firstTier)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await toast(st, 'Package created')
  await st.getByRole('row').filter({ hasText: s.title }).filter({ hasText: 'By Ina Teach' }).first().waitFor()
  assert.strictEqual(await suggestions.getByRole('row').filter({ hasText: s.title }).count(), 0, 'it left the suggestions')
  await shot(st, 'm27-03-package-made')
  step('2. staff made the package from the suggestion; the list shows "By Ina Teach"')

  // ================================================================ 3. the instructor sees it on sale
  await t.reload({ waitUntil: 'networkidle' })
  await t.getByText('On sale to companies now.').waitFor()
  step('3. the instructor sees the course is on sale to companies')

  // ================================================================ 4. dark, phone
  let overflow = 0
  for (const theme of ['light', 'dark']) {
    for (const [email, route] of [[s.teacher, pricing], [s.staff, '/console/corporate']]) {
      const phone = await newPage(email, { ...devices['iPhone 13'] }, theme)
      await phone.goto(BASE + route, { waitUntil: 'networkidle' })
      await phone.waitForTimeout(700)
      await phone.screenshot({ path: `${OUT}/m27-phone-${theme}-${route.split('/')[1]}.png`, fullPage: true })
      if (await phone.evaluate(() => document.scrollingElement.scrollWidth > window.innerWidth + 1)) (overflow++, console.log('  OVERFLOW on', theme, route))
      await phone.context().close()
    }
  }
  const dark = await newPage(s.staff, { viewport: { width: 1440, height: 900 } }, 'dark')
  await dark.goto(BASE + '/console/corporate', { waitUntil: 'networkidle' })
  await shot(dark, 'm27-04-console-dark')
  const darkT = await newPage(s.teacher, { viewport: { width: 1440, height: 900 } }, 'dark')
  await darkT.goto(BASE + pricing, { waitUntil: 'networkidle' })
  await shot(darkT, 'm27-05-instructor-dark')
  assert.strictEqual(overflow, 0, 'no sideways scroll on a phone')
  step('4. light and dark screenshots; no sideways scroll on a phone')

  assert.deepStrictEqual(problems, [], problems.join('\n'))
  console.log('M27 E2E passed, no console errors or 5xx')
  await b.close()
})().catch(async (e) => {
  console.error('FAILED:', e.message)
  try {
    await global.__m27debug?.screenshot({ path: `${OUT}/m27-FAILED.png`, fullPage: true })
  } catch {}
  process.exit(1)
})
