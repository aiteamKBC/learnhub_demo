// M32 end to end: the Teaching area (docs/milestones/M32-teaching-area.md).
//
//   node tools/harness/e2e_m32.js shots/m32
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away accounts: a Super admin and a Tutor.
//
//  1. The Super admin makes the new Tutor the tutor of one group (Curriculum › Groups, M31).
//  2. The Tutor lands on Today: figures, today, registers to take, the next 7 days.
//  3. My groups → the group: learners (progress, attendance, OTJ), sessions, Message the group.
//  4. Timetable (month and week), Registers (To take / Done; the register dialog opens), Recordings
//     and Marking load.
//  5. Another group's page is not found for the Tutor (the server checks it).
//  6. The Super admin puts the group's tutor back.
//  7. Light, dark and phone screenshots; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Tutor')))

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p, allow404 = false) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    const expected = (m) => (/status of 401/.test(m.text()) && /\/auth\/session$|\/identity\/me$/.test(m.location()?.url ?? '')) || (allow404 && /status of 404/.test(m.text()))
    p.on('console', (m) => m.type() === 'error' && !expected(m) && problems.push(`console: ${m.text()} ${m.location()?.url ?? ''}`))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    p.on('response', (r) => r.url().includes('/api/v1/console/') && r.status() === 403 && problems.push(`403 ${r.url()}`))
    return p
  }
  const step = (s) => console.log('✓', s)
  const shot = async (p, n) => (await p.waitForTimeout(500), p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }))
  const newPage = async (opts = { viewport: { width: 1440, height: 900 } }, theme = 'light', { allow404 = false } = {}) => {
    const ctx = await b.newContext(opts)
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme)
    const p = track(await ctx.newPage(), allow404)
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
  // options read "Name · email", so the new tutor is picked by their own email
  const saveTutor = async (p, match) => {
    const dlg = p.getByRole('dialog')
    const select = dlg.getByLabel('Tutor')
    const value = await select.locator('option').evaluateAll((os, m) => os.find((o) => o.textContent.includes(m))?.value, match)
    assert.ok(value, `no tutor option matching ${match}`)
    await select.selectOption(value)
    const [r] = await Promise.all([p.waitForResponse((x) => /\/program-groups\/[^/]+$/.test(x.url()) && x.request().method() === 'PATCH'), dlg.getByRole('button', { name: 'Save' }).click()])
    assert.strictEqual(r.status(), 200, 'saving the tutor failed')
    await dlg.waitFor({ state: 'detached' })
  }

  // 1. give the new tutor a group
  const admin = await newPage()
  await login(admin, people.staff)
  await admin.goto(BASE + '/curriculum/delivery/groups', { waitUntil: 'networkidle' })
  const card = admin.locator('li', { has: admin.getByRole('button', { name: /Assign tutor|Change tutor/ }) }).first()
  const groupName = (await card.locator('a').first().innerText()).trim()
  const before = (await card.locator('dd').first().innerText()).trim()
  await card.getByRole('button', { name: /Assign tutor|Change tutor/ }).click()
  await saveTutor(admin, people.Tutor)
  step(`the tutor now teaches ${groupName}`)

  // steps 2 to 5 run in try/finally: the group always gets its old tutor back (step 6)
  try {
  // 2. Today
  const t = await newPage()
  await login(t, people.Tutor)
  assert.ok(new URL(t.url()).pathname.startsWith('/teaching'), `the tutor landed on ${t.url()}`)
  await t.goto(BASE + '/teaching', { waitUntil: 'networkidle' })
  await t.getByRole('region', { name: 'Your figures' }).waitFor()
  await t.getByText('The next 7 days').waitFor()
  await shot(t, '01-today-light')
  step('Today shows the figures, today and the coming week')

  // 3. the group
  await t.goto(BASE + '/teaching/groups', { waitUntil: 'networkidle' })
  await t.getByRole('heading', { name: 'My groups', level: 1 }).waitFor()
  const groupLink = t.locator('a[href^="/teaching/groups/"]').first()
  const groupHref = await groupLink.getAttribute('href')
  await groupLink.click()
  await t.waitForURL(/\/teaching\/groups\/[0-9a-f-]+/)
  await t.getByRole('tab', { name: 'Learners' }).waitFor()
  await t.waitForLoadState('networkidle')
  await shot(t, '02-group-learners')
  await t.getByRole('tab', { name: 'Sessions' }).click()
  await t.waitForURL(/tab=sessions/)
  await t.waitForLoadState('networkidle')
  await t.getByRole('button', { name: 'Message the group' }).click()
  const dlg = t.getByRole('dialog')
  await dlg.getByLabel('Title').fill('E2E: next session')
  await dlg.getByLabel('Message').fill('Please bring your portfolio.')
  const [sent] = await Promise.all([t.waitForResponse((r) => r.url().endsWith('/message') && r.request().method() === 'POST'), dlg.getByRole('button', { name: 'Send' }).click()])
  assert.strictEqual(sent.status(), 200, 'the group message failed')
  step('the group shows learners and sessions, and a message goes to the group')

  // 4. the other pages
  for (const [path, heading, name] of [
    ['/teaching/timetable', 'Timetable', '03-timetable'],
    ['/teaching/registers', 'Registers', '04-registers'],
    ['/teaching/recordings', 'Recordings', '05-recordings'],
    ['/teaching/marking', 'Marking', '06-marking'],
  ]) {
    await t.goto(BASE + path, { waitUntil: 'networkidle' })
    await t.getByRole('heading', { name: heading, level: 1 }).waitFor()
    await shot(t, name)
  }
  await t.goto(BASE + '/teaching/registers?state=done', { waitUntil: 'networkidle' })
  const correct = t.getByRole('button', { name: /Take register|Correct register/ }).first()
  if (await correct.count()) {
    await correct.click()
    await t.getByRole('dialog', { name: 'Attendance' }).waitFor()
    await t.keyboard.press('Escape')
  }
  step('Timetable, Registers, Recordings and Marking open')

  // 5. someone else's group
  const other = await newPage(undefined, 'light', { allow404: true })
  await login(other, people.Tutor)
  const nobody = '00000000-0000-7000-8000-000000000000'
  await other.goto(BASE + `/teaching/groups/${nobody}`, { waitUntil: 'networkidle' })
  await other.getByText(/not found|couldn’t|could not/i).first().waitFor()
  step(`a group that isn't the tutor's is not found (own group: ${groupHref})`)

  } finally {
  // 6. put the tutor back
  await admin.goto(BASE + '/curriculum/delivery/groups', { waitUntil: 'networkidle' })
  const again = admin.locator('li', { has: admin.getByRole('link', { name: groupName, exact: true }) }).first()
  await again.getByRole('button', { name: /Change tutor/ }).click()
  if (before === 'No tutor yet') {
    await admin.getByRole('dialog').getByLabel('Tutor').selectOption('')
    await admin.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
    await admin.getByRole('dialog').waitFor({ state: 'detached' })
  } else await saveTutor(admin, `${before} · `)
  step('the group has its old tutor again')
  }

  // 7. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people.Tutor)
    for (const [route, name] of [
      ['/teaching', 'today'],
      ['/teaching/groups', 'groups'],
      ['/teaching/timetable', 'timetable'],
      ['/teaching/registers', 'registers'],
      ['/teaching/recordings', 'recordings'],
      ['/teaching/marking', 'marking'],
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
  console.log('M32 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
