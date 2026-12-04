// M31 end to end: the Curriculum Delivery hub (docs/milestones/M31-curriculum-delivery-hub.md).
//
//   node tools/harness/e2e_m31.js shots/m31
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away staff accounts, one per role.
//
//  1. A Cohort manager opens /curriculum/delivery: cards for Cohorts, Groups, Timetables, Closures,
//     Teams, Workshops and Learner placement, and no Short-course live training card.
//  2. Cohorts lists the current cohorts; a row opens its cohort page.
//  3. Groups board: flags, the "Needs a tutor" tab, and Assign tutor saves (then put back).
//  4. Timetables: month and week views, previous and next.
//  5. Placement: an unplaced learner is placed when there's one and a group with room; Move
//     between groups moves one learner and moves them back.
//  6. A Curriculum designer reads the board without Assign buttons and has no placement entry.
//  7. Light, dark and phone screenshots; no sideways scroll.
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
    // a Delivery page must never ask for data its person may not read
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
  const noSideScroll = async (p, where) => {
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `${where} scrolls sideways by ${over}px`)
  }
  const cards = (p) => p.getByRole('list', { name: 'Delivery pages' }).locator('li').allInnerTexts()

  // 1. hub
  const m = await newPage()
  await login(m, people['Cohort manager'])
  await m.goto(BASE + '/curriculum/delivery', { waitUntil: 'networkidle' })
  await m.getByRole('heading', { name: 'Delivery', level: 1 }).waitFor()
  const seen = (await cards(m)).join('\n')
  for (const t of ['Cohorts', 'Groups', 'Timetables', 'Holiday calendars and closures', 'Teams meetings', 'Workshops', 'Learner placement', 'Hours to approve']) assert.ok(seen.includes(t), `no ${t} card`)
  // the default Cohort manager role decides seat swaps too; companies.manage it doesn't hold
  assert.ok(!seen.includes('Short-course live training'), 'a cohort manager sees Short-course live training')
  await shot(m, '01-hub-light')
  step('the hub shows the cards a cohort manager can open')

  // 2. cohorts
  await m.getByRole('list', { name: 'Delivery pages' }).getByRole('link', { name: /^Cohorts/ }).click()
  await m.waitForURL(/\/curriculum\/delivery\/cohorts/)
  await m.getByRole('heading', { name: 'Cohorts', level: 1 }).waitFor()
  await m.waitForLoadState('networkidle')
  await shot(m, '02-cohorts')
  const cohortLink = m.locator('table a[href^="/curriculum/cohorts/"]').first()
  if (await cohortLink.count()) {
    await cohortLink.click()
    await m.waitForURL(/\/curriculum\/cohorts\/[0-9a-f-]+/)
  }
  step('Cohorts lists the current cohorts; a row opens its cohort')

  // 3. groups board
  await m.goto(BASE + '/curriculum/delivery/groups', { waitUntil: 'networkidle' })
  await m.getByRole('heading', { name: 'Groups', level: 1 }).waitFor()
  await shot(m, '03-groups')
  await m.getByRole('tab', { name: 'Needs a tutor' }).click()
  await m.waitForURL(/flag=needs_tutor/)
  await m.waitForLoadState('networkidle')
  await m.getByRole('tab', { name: 'All groups' }).click()
  await m.waitForLoadState('networkidle')
  const change = m.getByRole('button', { name: /Assign tutor|Change tutor/ }).first()
  if (await change.count()) {
    await change.click()
    const dlg = m.getByRole('dialog')
    const select = dlg.getByLabel('Tutor')
    const before = await select.inputValue()
    const options = await select.locator('option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean))
    const next = options.find((v) => v !== before)
    if (next) {
      await select.selectOption(next)
      await dlg.getByRole('button', { name: 'Save' }).click()
      await m.getByText(/Tutor assigned|Tutor removed/).first().waitFor()
      await dlg.waitFor({ state: 'detached' })
      // put it back the way it was
      await m.getByRole('button', { name: /Assign tutor|Change tutor/ }).first().click()
      await m.getByRole('dialog').getByLabel('Tutor').selectOption(before)
      await m.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
      await m.getByRole('dialog').waitFor({ state: 'detached' })
    } else await m.keyboard.press('Escape')
  }
  step('the groups board filters, and a tutor can be assigned and put back')

  // 4. calendar
  await m.goto(BASE + '/curriculum/delivery/calendar', { waitUntil: 'networkidle' })
  await m.getByRole('heading', { name: 'Timetables', level: 1 }).waitFor()
  await m.getByRole('list', { name: /\d{4}/ }).waitFor()
  await shot(m, '04-calendar-month')
  await m.getByRole('button', { name: 'Next month' }).click()
  await m.waitForURL(/d=\d{4}-\d{2}-\d{2}/)
  await m.waitForLoadState('networkidle')
  await m.getByRole('tab', { name: 'Week' }).click()
  await m.waitForURL(/view=week/)
  await m.getByRole('button', { name: 'Today' }).click()
  await m.waitForLoadState('networkidle')
  await shot(m, '05-calendar-week')
  step('the calendar shows month and week views across cohorts')

  // 5. placement
  await m.goto(BASE + '/curriculum/delivery/placement', { waitUntil: 'networkidle' })
  await m.getByRole('heading', { name: 'Learner placement', level: 1 }).waitFor()
  await shot(m, '06-placement')
  const placed = () => m.waitForResponse((r) => r.url().endsWith('/console/delivery/placement') && r.request().method() === 'POST')
  // the "Into group" options load once a learner is ticked: wait for the select to be usable
  const groupChoices = async () => {
    const into = m.getByLabel('Into group')
    await m.waitForFunction(() => {
      const s = [...document.querySelectorAll('select')].find((x) => x.labels?.[0]?.textContent === 'Into group')
      return s && !s.disabled
    })
    return into.locator('option:not([disabled])').evaluateAll((os) => os.map((o) => o.value).filter(Boolean))
  }
  const firstLearner = m.getByRole('checkbox', { name: /^Select (?!every)/ }).first()
  if (await firstLearner.count()) {
    await firstLearner.check()
    const free = await groupChoices()
    if (free.length) {
      await m.getByLabel('Into group').selectOption(free[0])
      const [r] = await Promise.all([placed(), m.getByRole('button', { name: /^Place/ }).click()])
      assert.strictEqual(r.status(), 200, 'placing a learner failed')
      step('an unplaced learner was placed')
    } else step('no group with room for the unplaced learner: place skipped')
  } else step('nobody waiting for a group: place skipped')
  await m.getByRole('tab', { name: 'Move between groups' }).click()
  await m.waitForURL(/tab=move/)
  const fromSelect = m.getByLabel('From group')
  const sources = await fromSelect.locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })).filter((o) => o.v && !/\(0\)$/.test(o.t)))
  let moved = false
  for (const s of sources) {
    await fromSelect.selectOption(s.v)
    await m.waitForLoadState('networkidle')
    if (!(await m.getByLabel('Into group').count())) continue
    const targets = await groupChoices()
    if (!targets.length) continue
    const box = m.getByRole('checkbox', { name: /^Select / }).first()
    const who = (await box.getAttribute('aria-label')).replace(/^Select /, '')
    await box.check()
    await m.getByLabel('Into group').selectOption(targets[0])
    let [r] = await Promise.all([placed(), m.getByRole('button', { name: /^Move/ }).click()])
    assert.strictEqual(r.status(), 200, 'moving a learner failed')
    // and back again: the same person, found by name (members are not in a fixed order)
    await fromSelect.selectOption(targets[0])
    await m.waitForLoadState('networkidle')
    await m.getByRole('checkbox', { name: `Select ${who}`, exact: true }).check()
    await groupChoices()
    await m.getByLabel('Into group').selectOption(s.v)
    ;[r] = await Promise.all([placed(), m.getByRole('button', { name: /^Move/ }).click()])
    assert.strictEqual(r.status(), 200, 'moving the learner back failed')
    moved = true
    break
  }
  step(moved ? 'a learner moved between groups and back' : 'no two groups with room on one programme: move skipped')

  // 6. designer
  const d = await newPage()
  await login(d, people['Curriculum designer'])
  await d.goto(BASE + '/curriculum/delivery', { waitUntil: 'networkidle' })
  const dSeen = (await cards(d)).join('\n')
  assert.ok(dSeen.includes('Groups') && !dSeen.includes('Learner placement'), 'designer cards wrong')
  await d.goto(BASE + '/curriculum/delivery/groups', { waitUntil: 'networkidle' })
  await d.getByRole('heading', { name: 'Groups', level: 1 }).waitFor()
  assert.strictEqual(await d.getByRole('button', { name: /Assign tutor|Change tutor/ }).count(), 0, 'a designer can assign tutors')
  assert.strictEqual(await d.getByRole('link', { name: 'Learner placement' }).count(), 0, 'a designer sees placement in the menu')
  step('a curriculum designer reads the board but can’t change it')

  // 7. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people['Cohort manager'])
    for (const [route, name] of [
      ['/curriculum/delivery', 'hub'],
      ['/curriculum/delivery/cohorts', 'cohorts'],
      ['/curriculum/delivery/groups', 'groups'],
      ['/curriculum/delivery/calendar', 'calendar'],
      ['/curriculum/delivery/placement', 'placement'],
      ['/curriculum/delivery/closures', 'closures'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `07-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M31 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
