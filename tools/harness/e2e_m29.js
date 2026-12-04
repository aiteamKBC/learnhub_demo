// M29 end to end: the People area and staff invitations (docs/milestones/M29-people-and-staff-invites.md).
//
//   node tools/harness/e2e_m29.js shots/m29
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away accounts and e2e_staff_invite_token.py in place of opening the invitation email.
//
//  1. The Super admin opens /people: one card per section, each with its figures.
//  2. People > Staff > Invite staff: a learner's email, the Tutor role, main area Teaching. The
//     invitation is listed under Invitations.
//  3. The learner opens the link, sees the role and the area, accepts and lands in Teaching.
//  4. The Super admin finds them in the staff list, suspends them (Teaching closes for them at
//     once), then reactivates them (it opens again, same role).
//  5. A People manager can't tick Super admin in the invite dialog.
//  6. Roles and permissions shows the areas each role opens.
//  7. Light, dark and phone screenshots of /people and /people/staff; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'People manager')))

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    // "who is signed in?" may fail while signed out; a suspended tutor's staff calls may be refused
    const expected = (m) => /status of 4(01|03)/.test(m.text()) && /\/auth\/session$|\/identity\/me$|\/console\//.test(m.location()?.url ?? '')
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
  const path = (p) => new URL(p.url()).pathname
  const noSideScroll = async (p, where) => {
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `${where} scrolls sideways by ${over}px`)
  }
  const confirm = (p, name) => p.getByRole('dialog').last().getByRole('button', { name, exact: true }).last().click()

  const admin = await newPage()
  await login(admin, people.staff)

  // 1. People home
  await admin.goto(BASE + '/people', { waitUntil: 'networkidle' })
  await admin.getByRole('heading', { name: 'People', level: 1 }).waitFor()
  for (const card of ['Staff', 'Roles and permissions', 'Learners', 'Instructors', 'Companies and employers']) await admin.getByRole('heading', { name: card, level: 2 }).waitFor()
  await shot(admin, '01-people-home-light')
  step('the People home shows a card per section')

  // 2. invite
  await admin.goto(BASE + '/people/staff', { waitUntil: 'networkidle' })
  await admin.getByRole('button', { name: 'Invite staff' }).first().click()
  const dialog = admin.getByRole('dialog')
  await dialog.getByLabel('Email addresses').fill(people.learner)
  await dialog.getByLabel('Job title (optional)').fill('Tutor')
  await dialog.getByRole('checkbox', { name: /^Tutor/ }).check()
  await dialog.getByLabel('Main area').selectOption('teaching')
  await shot(admin, '02-invite-dialog')
  await dialog.getByRole('button', { name: 'Send invitation' }).click()
  await admin.getByText(`Invitation sent to ${people.learner}`).waitFor()
  await admin.getByRole('tab', { name: /Invitations/ }).click()
  await admin.getByText(people.learner).first().waitFor()
  await admin.getByText('Lands in Teaching').first().waitFor()
  step('an invitation is sent and listed')

  // 3. accept
  const token = lastLine(run('e2e_staff_invite_token.py', people.learner))
  const learner = await newPage()
  await login(learner, people.learner)
  await learner.goto(BASE + `/staff/invite/${token}`, { waitUntil: 'networkidle' })
  await learner.getByText('Tutor', { exact: true }).waitFor()
  await learner.getByText('Teaching', { exact: true }).waitFor()
  await shot(learner, '03-accept')
  await learner.getByRole('button', { name: 'Accept invitation' }).click()
  await learner.waitForURL((u) => u.pathname.startsWith('/teaching'))
  await learner.getByRole('heading', { level: 1 }).first().waitFor()
  step('the invited person accepts and lands in Teaching')

  // 4. suspend and reactivate
  await admin.getByRole('tab', { name: /^Staff/ }).click()
  await admin.getByLabel('Search staff').fill(people.learner)
  await admin.getByText(people.learner).first().click()
  await admin.getByRole('dialog').getByText('Tutor', { exact: true }).first().waitFor()
  await shot(admin, '04-staff-sheet')
  await admin.getByRole('dialog').getByRole('button', { name: 'Suspend access' }).click()
  await confirm(admin, 'Suspend access')
  await admin.getByText('Staff access suspended').waitFor()
  await learner.goto(BASE + '/teaching', { waitUntil: 'networkidle' })
  assert.ok(!path(learner).startsWith('/teaching'), `a suspended tutor is still on ${path(learner)}`)
  step('suspending closes Teaching at once')

  await admin.goto(BASE + `/people/staff?status=suspended&q=${encodeURIComponent(people.learner)}`, { waitUntil: 'networkidle' })
  await admin.getByText(people.learner).first().click()
  await admin.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click()
  await confirm(admin, 'Reactivate')
  await admin.getByText('Staff access restored').waitFor()
  await learner.goto(BASE + '/teaching', { waitUntil: 'networkidle' })
  assert.ok(path(learner).startsWith('/teaching'), `the reactivated tutor is on ${path(learner)}`)
  step('reactivating gives the same access back')

  // 5. a People manager can't give Super admin
  const pm = await newPage()
  await login(pm, people['People manager'])
  await pm.goto(BASE + '/people/staff', { waitUntil: 'networkidle' })
  await pm.getByRole('button', { name: 'Invite staff' }).first().click()
  assert.ok(await pm.getByRole('dialog').getByRole('checkbox', { name: /^Super admin/ }).isDisabled(), 'a People manager can tick Super admin')
  step('a People manager cannot give Super admin')

  // 6. roles show their areas
  await admin.goto(BASE + '/people/roles', { waitUntil: 'networkidle' })
  await admin.getByRole('heading', { name: 'Roles and permissions', level: 1 }).waitFor()
  assert.ok((await admin.getByText('Opens:').count()) > 0, 'roles show the areas they open')
  await shot(admin, '05-roles')
  step('each role shows the areas it opens')

  // 7. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people.staff)
    for (const [route, name] of [
      ['/people', 'people'],
      ['/people/staff', 'staff'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `06-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M29 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
