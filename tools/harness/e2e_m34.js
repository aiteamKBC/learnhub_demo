// M34 end to end: Curriculum > Quality (docs/milestones/M34-curriculum-quality.md).
//
//   node tools/harness/e2e_m34.js shots/m34
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away accounts: a Curriculum designer and a Cohort manager.
//
//  1. The designer opens Quality: its cards.
//  2. Check forms: a new two-item form run on a programme.
//  3. Quality checks: starts a check on the first programme, judges one item met and one not met,
//     adds an action, completes it and signs it off; the signed-off check is read only.
//  4. KSB coverage, Published content (a version history) and Curriculum reports open.
//  5. A Cohort manager runs checks but writes no forms and sees no Course approvals card.
//  6. Light, dark and phone screenshots; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Curriculum designer', 'Cohort manager')))
const STAMP = Date.now().toString(36)
const FORM = `E2E review ${STAMP}`

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    const expected = (m) => /status of 401/.test(m.text()) && /\/auth\/session$|\/identity\/me$/.test(m.location()?.url ?? '')
    p.on('console', (m) => m.type() === 'error' && !expected(m) && problems.push(`console: ${m.text()} ${m.location()?.url ?? ''}`))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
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
  const noSideScroll = async (p, where) => {
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `${where} scrolls sideways by ${over}px`)
  }
  const waitOk = async (p, match, click) => {
    const [r] = await Promise.all([p.waitForResponse((x) => match(x.url()) && x.request().method() !== 'GET'), click()])
    assert.strictEqual(r.status(), 200, `${r.request().method()} ${r.url()} failed`)
    return r
  }

  // 1. Quality
  const d = await newPage()
  await login(d, people['Curriculum designer'])
  await d.goto(BASE + '/curriculum/quality', { waitUntil: 'networkidle' })
  const cards = d.getByRole('list', { name: 'Quality pages' })
  for (const name of ['Quality checks', 'KSB coverage', 'Published content', 'Curriculum reports', 'Course approvals']) await cards.getByText(name, { exact: true }).waitFor()
  await shot(d, '01-quality-light')
  step('Quality shows checks, KSB coverage, published content, reports and approvals')

  // 2. a form
  await d.goto(BASE + '/curriculum/quality/forms', { waitUntil: 'networkidle' })
  await d.getByRole('button', { name: 'New form' }).click()
  const fd = d.getByRole('dialog')
  await fd.getByLabel('Name').fill(FORM)
  await fd.getByLabel('Run on').selectOption('programme')
  await fd.getByLabel('Item 1', { exact: true }).fill('Every module has a clear aim')
  await fd.getByRole('button', { name: 'Add item' }).click()
  await fd.getByLabel('Item 2', { exact: true }).fill('Assessments match the standard')
  await waitOk(d, (u) => u.endsWith('/quality/templates'), () => fd.getByRole('button', { name: 'Create form' }).click())
  await fd.waitFor({ state: 'detached' })
  await d.getByText(FORM).waitFor()
  await shot(d, '02-forms')
  step('a two-item form is written')

  // 3. a check
  await d.goto(BASE + '/curriculum/quality/checks', { waitUntil: 'networkidle' })
  await d.getByRole('button', { name: 'Start a check' }).click()
  const sd = d.getByRole('dialog', { name: 'Start a check' })
  await sd.getByLabel('Form').selectOption({ label: FORM })
  const programme = await sd.getByLabel('Programme').locator('option').nth(1).getAttribute('value')
  assert.ok(programme, 'no programme to check')
  await sd.getByLabel('Programme').selectOption(programme)
  await waitOk(d, (u) => u.endsWith('/quality/checks'), () => sd.getByRole('button', { name: 'Start check' }).click())
  await d.waitForURL(/\/curriculum\/quality\/checks\/[0-9a-f-]+$/)
  await d.getByRole('radiogroup', { name: 'Result for item 1' }).getByRole('radio', { name: 'Met', exact: true }).click()
  await d.getByRole('radiogroup', { name: 'Result for item 2' }).getByRole('radio', { name: 'Not met', exact: true }).click()
  await d.getByLabel('Note for item 2').fill('Module 2 has no assessment yet')
  await waitOk(d, (u) => u.endsWith('/results'), () => d.getByRole('button', { name: 'Save', exact: true }).click())
  await d.getByLabel('What needs doing').fill('Add an assessment to module 2')
  await d.getByLabel('Who').fill('Curriculum team')
  await waitOk(d, (u) => u.endsWith('/actions'), () => d.getByRole('button', { name: 'Add action' }).click())
  await d.getByRole('list', { name: 'Actions' }).getByText('Add an assessment to module 2').waitFor()
  await waitOk(d, (u) => u.endsWith('/complete'), () => d.getByRole('button', { name: 'Complete check' }).click())
  await d.getByText('Some not met').first().waitFor()
  await shot(d, '03-check-completed')
  await waitOk(d, (u) => u.endsWith('/sign-off'), () => d.getByRole('button', { name: 'Sign off', exact: true }).click())
  await d.getByText('Signed off').first().waitFor()
  assert.strictEqual(await d.getByRole('button', { name: 'Add action' }).count(), 0, 'a signed-off check still takes actions')
  await waitOk(d, (u) => /\/quality\/actions\/[0-9a-f-]+$/.test(u), () => d.getByLabel('Done: Add an assessment to module 2').check())
  await shot(d, '04-check-signed-off')
  step('a check is judged, gets an action, is completed and signed off; its action still closes')

  // 4. the other pages
  for (const [path, heading, name] of [
    ['/curriculum/quality/ksb-coverage', 'KSB coverage', '05-ksb-coverage'],
    ['/curriculum/quality/content', 'Published content', '06-content'],
    ['/curriculum/quality/reports', 'Curriculum reports', '07-reports'],
  ]) {
    await d.goto(BASE + path, { waitUntil: 'networkidle' })
    await d.getByRole('heading', { name: heading, level: 1 }).waitFor()
    await shot(d, name)
  }
  await d.goto(BASE + '/curriculum/quality/content', { waitUntil: 'networkidle' })
  const history = d.getByRole('button', { name: /^Version history of / }).first()
  if (await history.count()) {
    await history.click()
    await d.getByRole('dialog').getByText(/^Version \d+/).first().waitFor()
    await shot(d, '08-version-history')
    await d.keyboard.press('Escape')
  }
  step('KSB coverage, Published content (with a version history) and Curriculum reports open')

  // 5. a cohort manager
  const cm = await newPage()
  await login(cm, people['Cohort manager'])
  await cm.goto(BASE + '/curriculum/quality', { waitUntil: 'networkidle' })
  const cmCards = cm.getByRole('list', { name: 'Quality pages' })
  await cmCards.getByText('Quality checks', { exact: true }).waitFor()
  assert.strictEqual(await cmCards.getByText('Course approvals', { exact: true }).count(), 0, 'a cohort manager sees Course approvals')
  await cm.goto(BASE + '/curriculum/quality/forms', { waitUntil: 'networkidle' })
  await cm.getByText(FORM).waitFor()
  assert.strictEqual(await cm.getByRole('button', { name: 'New form' }).count(), 0, 'a cohort manager can write forms')
  step('a Cohort manager sees checks and forms but writes no forms and sees no approvals')

  // 6. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people['Curriculum designer'])
    for (const [route, name] of [
      ['/curriculum/quality', 'quality'],
      ['/curriculum/quality/checks?status=', 'checks'],
      ['/curriculum/quality/forms', 'forms'],
      ['/curriculum/quality/ksb-coverage', 'ksb'],
      ['/curriculum/quality/content', 'content'],
      ['/curriculum/quality/reports', 'reports'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `09-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
    const first = p.locator('a[href^="/curriculum/quality/checks/"]').first()
    await p.goto(BASE + '/curriculum/quality/checks?status=', { waitUntil: 'networkidle' })
    if (await first.count()) {
      await first.click()
      await p.waitForURL(/\/quality\/checks\/[0-9a-f-]+$/)
      await p.waitForLoadState('networkidle')
      await shot(p, `09-check-${tag}`)
      if (tag === 'phone') await noSideScroll(p, 'a check')
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M34 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
