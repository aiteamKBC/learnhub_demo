// M24 end to end: the organisation setup wizard (docs/milestones/M24-org-setup-wizard.md).
//
//   node tools/harness/e2e_m24.js shots/m24
//
// Needs the e2e branch migrated (org 0004-0005, corporate 0019-0021, engagement 0014) and
// tools/harness/serve.py running. Stripe is the harness fake: its "hosted page" sends the browser
// straight back, and e2e_stripe.py delivers the paid webhook exactly as Stripe would.
//
//  1. M26: a new owner fills the one-step company form (billing details, size, a site and a
//     department) and lands on the dashboard with "Buy training" on the checklist. In the
//     Marketplace they order 2 seats on a module and 2 on the whole programme, and pay.
//  2. On Program seats, "Invite people with a seat": two people with a module seat
//     each, one joining only; the seat card counts them.
//  3. Out of seats: the module line is full, "Add seats" tops up 1 seat (no minimum) and pays.
//  4. An invited person signs in: the invite is accepted and the held seat becomes theirs.
//  5. A colleague on the same domain asks to join from My learning; the owner approves.
//  6. Company settings show the domain; light/dark screenshots; no sideways scroll on a phone.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')
const py = (script, ...args) => lastLine(run(script, ...args))

const stamp = Date.now().toString(36)
const DOMAIN = `m24-${stamp}.example.com`
const COMPANY = `Northwind ${stamp}`
const at = (name) => `${name}@${DOMAIN}`

function readInviteToken(email, timeoutMs = 15_000) {
  const file = path.join(__dirname, 'invite.log')
  const start = Date.now()
  do {
    if (fs.existsSync(file)) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
      for (let i = lines.length - 1; i >= 0; i--) {
        const tab = lines[i].indexOf('\t')
        if (tab > -1 && lines[i].slice(0, tab) === email) return lines[i].slice(tab + 1)
      }
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
  } while (Date.now() - start < timeoutMs)
  throw new Error(`invite token for ${email} not found`)
}

;(async () => {
  const offer = JSON.parse(py('e2e_seat_offers.py'))
  const b = await chromium.launch()
  global.__m24browser = b
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    p.on('console', (m) => m.type() === 'error' && !/status of (401|403|404)/.test(m.text()) && problems.push('console: ' + m.text()))
    p.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`))
    return p
  }
  const step = (s) => console.log('✓', s)
  const shot = async (p, n) => (await p.waitForTimeout(500), p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }))
  const toast = (p, t) => p.locator('[data-sonner-toast]').filter({ hasText: t }).first().waitFor()
  const newPage = async (email, opts = { viewport: { width: 1440, height: 900 } }, theme = 'light') => {
    const ctx = await b.newContext(opts)
    await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme)
    const p = track(await ctx.newPage())
    p.setDefaultTimeout(45_000)
    global.__m24debug = p
    if (email) {
      await p.goto(BASE + '/login', { waitUntil: 'networkidle' }) // the CSRF cookie is set first
      await p.getByLabel('Email').fill(email)
      await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
      await p.getByRole('button', { name: 'Log in' }).click()
      await p.waitForURL((u) => !u.pathname.startsWith('/login'))
    }
    return p
  }
  const orgId = (p) => p.evaluate(async (name) => {
    const me = await (await fetch('/api/v1/identity/me', { credentials: 'include' })).json()
    return me.memberships.find((m) => m.name === name || m.org_name === name).org_id
  }, COMPANY)

  // ================================================================ 1. company form, dashboard, Marketplace, pay
  py('e2e_user.py', NEW_USER_PASSWORD, at('olive'), 'Olive Owner')
  const o = await newPage(at('olive'))
  await o.goto(BASE + '/business/start', { waitUntil: 'networkidle' })
  await o.getByLabel('Company name').fill(COMPANY)
  await o.getByLabel('Legal name').fill(`${COMPANY} Ltd`)
  await o.getByLabel('VAT number').fill('GB 123 4567 89')
  await o.getByLabel('Address line 1').fill('1 Market Street')
  await o.getByLabel('Town or city').fill('Leeds')
  await o.getByLabel('Postcode').fill('LS1 1AA')
  await o.getByLabel('Country').selectOption('GB')
  await o.getByRole('button', { name: /About your company/ }).click()
  await o.getByLabel('Company size').selectOption('11-50')
  await o.getByLabel('Sector').fill('Retail')
  await o.getByRole('button', { name: /Sites and departments/ }).click()
  await o.getByLabel('Sites or branches', { exact: true }).fill('Leeds branch')
  await o.getByLabel('Sites or branches', { exact: true }).press('Enter')
  await o.getByLabel('Departments', { exact: true }).fill('Finance')
  await o.getByRole('button', { name: 'Add to departments' }).click()
  await o.getByRole('button', { name: 'Remove Finance' }).waitFor()
  await o.getByRole('button', { name: /HR system/ }).click()
  await shot(o, 'm24-01-company-step')
  await o.getByRole('button', { name: 'Create company' }).click()
  await o.waitForURL((u) => u.pathname === '/business', { timeout: 90_000 })
  await o.getByText('Buy training').first().waitFor()
  await shot(o, 'm24-01b-dashboard')
  const org = await orgId(o)
  step('1a. one-step company form with a site and a department; the dashboard opens with "Buy training"')

  await o.goto(BASE + '/business/marketplace', { waitUntil: 'networkidle' })
  // the picker: "Choose modules" + tick one module, then "Whole programme"; 2 seats each
  const card = o.locator('[aria-labelledby^="seat-"]').filter({ has: o.getByRole('heading', { name: offer.program }) })
  await card.waitFor()
  await card.getByText('Choose modules', { exact: true }).click()
  await card.getByText(offer.module, { exact: true }).click()
  assert.ok(await card.getByRole('checkbox', { name: new RegExp(offer.module) }).isChecked(), 'the module is ticked')
  await shot(o, 'm24-02a-pick-module')
  await card.getByRole('spinbutton', { name: 'Seats' }).fill('2')
  await card.getByRole('button', { name: 'Add to order' }).click()
  await card.getByText('Whole programme', { exact: true }).click()
  await card.getByRole('spinbutton', { name: 'Seats' }).fill('2')
  await card.getByRole('button', { name: 'Add to order' }).click()
  await o.getByRole('list', { name: 'Order lines' }).getByRole('listitem').nth(1).waitFor()
  await shot(o, 'm24-02-order')
  await o.getByRole('tab', { name: 'Courses' }).click()
  await o.getByRole('searchbox', { name: 'Search courses' }).waitFor()
  await shot(o, 'm24-02b-marketplace-courses')
  await o.getByRole('tab', { name: 'Programmes and modules' }).click()
  await o.getByRole('button', { name: 'Pay by card' }).click()
  await o.waitForURL(/\/business\/program-seats\?paid=1/)
  py('e2e_stripe.py', 'program_seats', org)
  await o.getByRole('heading', { name: 'Invite people with a seat' }).waitFor({ timeout: 60_000 })
  step('1b. Marketplace: 2 + 2 seats ordered and paid; Program seats shows the invite form')

  // ================================================================ 2. invite people with seats
  await o.getByLabel('Email addresses').fill(`${at('ann')}, ${at('ben')}`)
  const moduleLine = new RegExp(`${offer.module.replace(/[()]/g, '.')} \\(recorded\\)`)
  const moduleOption = await o.getByLabel('Give them').locator('option').filter({ hasText: moduleLine }).first().textContent()
  await o.getByLabel('Give them').selectOption({ label: moduleOption.trim() })
  await o.getByRole('button', { name: 'Add to list' }).click()
  await o.getByLabel('Email addresses').fill(at('cara'))
  await o.getByLabel('Give them').selectOption({ label: 'No seat (join only)' })
  await o.getByRole('button', { name: 'Add to list' }).click()
  const seatsCard = o.locator('li').filter({ hasText: moduleLine }).filter({ has: o.locator('span', { hasText: /left|too many/ }) }).first()
  await seatsCard.getByText('0 left').waitFor()
  await shot(o, 'm24-03-invite-team')
  await o.getByRole('button', { name: 'Invite 3 people' }).click()
  await o.getByText(`${at('cara')}`).waitFor()
  await o.getByText('· invited').first().waitFor()
  await o.goto(BASE + '/business', { waitUntil: 'networkidle' })
  await o.getByText('Invite your team').first().waitFor()
  await shot(o, 'm24-04-ready')
  step('2. invited 3 people (2 with a module seat, 1 join only); the overview shows the checklist')

  // ================================================================ 3. out of seats: top up
  await o.goto(BASE + '/business/program-seats', { waitUntil: 'networkidle' })
  // the seat cards are named "Program: Module" (the mode is a badge)
  const moduleCard = new RegExp(`: ${offer.module.replace(/[()]/g, '.')}`)
  await o.getByRole('button', { name: moduleCard }).first().click()
  await o.getByText('2 kept for people you invited').waitFor()
  await o.getByRole('button', { name: 'Add seats' }).first().click() // the seat card's (the invite form below has one too)
  const dialog = o.getByRole('dialog', { name: "You're out of seats" })
  await dialog.getByLabel('Seats to add').fill('1')
  await dialog.getByRole('button', { name: /Add 1 seat and pay/ }).click()
  await o.waitForURL(/\/business\/program-seats\?paid=1/)
  py('e2e_stripe.py', 'program_seats', org)
  let topped = false
  for (let i = 0; i < 10 && !topped; i++) {
    await o.reload({ waitUntil: 'networkidle' })
    topped = (await o.getByRole('button', { name: moduleCard }).count()) >= 2
  }
  assert(topped, 'the top-up adds a second line for the module')
  await shot(o, 'm24-05-topped-up')
  step('3. out of seats: "Add seats" bought 1 more (no minimum on a top-up)')

  // ================================================================ 4. an invited person accepts
  py('e2e_user.py', NEW_USER_PASSWORD, at('ann'), 'Ann Able')
  const token = readInviteToken(at('ann'))
  const ann = await newPage(at('ann'))
  await ann.goto(`${BASE}/invite/${token}`)
  await toast(ann, `Welcome to ${COMPANY}`)
  await ann.waitForURL(/\/learn$/)
  let hasSeat = false
  for (let i = 0; i < 10 && !hasSeat; i++) {
    await ann.goto(BASE + '/learn', { waitUntil: 'networkidle' })
    hasSeat = (await ann.getByText(offer.program).count()) > 0
    if (!hasSeat) await ann.waitForTimeout(1000)
  }
  assert(hasSeat, 'the held seat became a real one: the program is on My learning')
  step('4. the invited person signed in; the held seat became theirs')

  // ================================================================ 5. ask to join by domain
  py('e2e_user.py', NEW_USER_PASSWORD, at('zed'), 'Zed Zane')
  const zed = await newPage(at('zed'))
  await zed.goto(BASE + '/learn', { waitUntil: 'networkidle' })
  await zed.getByText(`${COMPANY} uses LearnHub`).waitFor()
  await zed.getByRole('button', { name: 'Ask to join' }).click()
  await zed.getByText('Request sent').waitFor()
  await shot(zed, 'm24-06-ask-to-join')
  await o.goto(BASE + '/business/invites', { waitUntil: 'networkidle' })
  await o.getByText('Asking to join').waitFor()
  await shot(o, 'm24-07-join-requests')
  await o.getByRole('button', { name: 'Approve Zed Zane' }).click()
  await toast(o, 'Zed Zane joined your company')
  step('5. a colleague on the same domain asked to join; the owner approved')

  // ================================================================ 6. settings, dark, phone
  await o.goto(BASE + '/business/settings', { waitUntil: 'networkidle' })
  await o.getByText(`@${DOMAIN}`).waitFor()
  assert.strictEqual(await o.getByLabel('Legal name').inputValue(), `${COMPANY} Ltd`)
  await shot(o, 'm24-08-settings')
  await o.goto(BASE + '/business', { waitUntil: 'networkidle' })
  await o.getByText('Finish setting up').waitFor()
  await shot(o, 'm24-09-overview-checklist')
  step('6a. settings show the domain and billing details; the overview shows the checklist')

  let overflow = 0
  for (const theme of ['light', 'dark']) {
    const phone = await newPage(at('olive'), { ...devices['iPhone 13'] }, theme)
    for (const route of ['/business/marketplace', '/business/marketplace?tab=courses', '/business/invites', '/business/settings', '/business/program-seats', '/business/program-seats/buy', '/business']) {
      await phone.goto(BASE + route, { waitUntil: 'networkidle' })
      await phone.waitForTimeout(700)
      await phone.screenshot({ path: `${OUT}/m24-phone-${theme}-${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}.png`, fullPage: true })
      if (await phone.evaluate(() => document.scrollingElement.scrollWidth > window.innerWidth + 1)) (overflow++, console.log('  OVERFLOW on', theme, route))
    }
    const desk = await newPage(at('olive'), { viewport: { width: 1440, height: 900 } }, theme)
    await desk.goto(BASE + '/business', { waitUntil: 'networkidle' })
    await desk.waitForTimeout(700)
    await desk.screenshot({ path: `${OUT}/m24-desk-${theme}-overview.png`, fullPage: true })
    await desk.goto(BASE + '/business/marketplace', { waitUntil: 'networkidle' })
    await desk.waitForTimeout(700)
    await desk.screenshot({ path: `${OUT}/m24-desk-${theme}-buy.png`, fullPage: true })
  }
  assert.strictEqual(overflow, 0, 'no M24 route scrolls sideways on a phone')
  step('6b. light and dark screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.log('PROBLEMS:\n' + [...new Set(problems)].join('\n'))
    process.exit(1)
  }
  console.log('M24 E2E passed, no console errors or 5xx')
})().catch(async (e) => {
  console.error('FAILED:', e.message)
  if (global.__m24debug) await global.__m24debug.screenshot({ path: `${OUT}/m24-FAILED.png` }).catch(() => {})
  if (global.__m24browser) await global.__m24browser.close().catch(() => {})
  process.exit(1)
})
