// M25 end to end: who sees what (docs/milestones/M25-who-sees-what.md).
//
//   node tools/harness/e2e_m25.js shots/m25
//
// Needs the e2e branch migrated (identity 0008) and tools/harness/serve.py running.
//
//  1. Organisation sign-up through the real page makes a COMPANY account: the confirmation
//     screen's button opens the focused setup page (and logging in later, even on the Learner
//     side, lands there too: step 6), with no
//     learner sidebar, no Courses/Plans/cart and no shop items in the account menu.
//  2. A company account can't reach the shop: /wallet goes to the workspace; the API says
//     "company_account" for the cart.
//  3. A LEARNER invite on a new account keeps the full marketplace (V2).
//  4. A MANAGER invite on a new account makes a company account (V5).
//  5. "Also learn for yourself" turns the shop on (V6). Light, dark and phone screenshots.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')
const py = (script, ...args) => lastLine(run(script, ...args))

const stamp = Date.now().toString(36)
const at = (name) => `${name}@m25-${stamp}.example.com`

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
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    // only the failures this script expects: "who is signed in?" while signed out, and sign-up
    // answering "confirm your email first" (401); the cart this script asks for on a company
    // account on purpose (403); and compliance figures for the new manager nobody has given a
    // team yet (403 no_units, shown as "You don't manage a team yet"). Anything else is a problem.
    const expected = (m) => {
      const url = m.location()?.url ?? ''
      const status = m.text().match(/status of (\d{3})/)?.[1]
      if (status === '401') return /\/auth\/session$|\/identity\/me$|\/auth\/signup$/.test(url)
      return status === '403' && /\/commerce\/cart$|\/compliance\/(dashboard|summary)(\?|$)/.test(url)
    }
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
    global.__m25debug = p
    return p
  }
  const login = async (p, email) => {
    await p.goto(BASE + '/login', { waitUntil: 'networkidle' }) // the CSRF cookie is set first
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
    await p.getByRole('button', { name: 'Log in' }).click()
    await p.waitForURL((u) => !u.pathname.startsWith('/login'))
  }
  /** sign up on the real page, then confirm the address through the real confirmation screen */
  const signUp = async (p, email, url) => {
    await p.goto(BASE + url, { waitUntil: 'networkidle' })
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password', { exact: true }).fill(NEW_USER_PASSWORD)
    await p.getByLabel('Confirm password').fill(NEW_USER_PASSWORD)
    await p.getByRole('button', { name: 'Create account' }).click()
    await p.getByText('We sent a confirmation link to').waitFor()
    await p.goto(`${BASE}/account/verify-email/${py('e2e_verify_key.py', email)}`)
    await p.getByRole('button', { name: 'Confirm email address' }).click()
    await p.getByText('Your email is confirmed.').waitFor()
  }
  const me = (p) => p.evaluate(async () => (await fetch('/api/v1/identity/me', { credentials: 'include' })).json())
  const menuItems = async (p) => {
    await p.getByRole('button', { name: 'Account menu' }).click()
    const items = (await p.getByRole('menuitem').allInnerTexts()).map((t) => t.trim())
    await p.keyboard.press('Escape')
    return items
  }
  const SHOP = ['Token wallet', 'Unlimited plan', 'Packages', 'Wishlist', 'Purchase history', 'Teach on LearnHub']

  // ================================================================ 1. organisation sign-up
  const boss = at('boss')
  const o = await newPage()
  await signUp(o, boss, '/signup?as=org')
  // confirming the email signs you in; the button carries a company account on to its set-up
  await o.getByRole('link', { name: 'Set up your company' }).click()
  await o.waitForURL(/\/business\/start/)
  assert.strictEqual((await me(o)).account_kind, 'company', 'organisation sign-up makes a company account')
  await o.getByLabel('Company name').waitFor()
  assert.strictEqual(await o.getByRole('navigation', { name: 'My learning' }).count(), 0, 'no learner sidebar on the setup page')
  for (const name of ['Courses', 'Plans']) assert.strictEqual(await o.getByRole('link', { name, exact: true }).count(), 0, `no ${name} link`)
  assert.strictEqual(await o.getByRole('link', { name: /^Cart/ }).count(), 0, 'no cart')
  let items = await menuItems(o)
  for (const s of SHOP) assert(!items.some((i) => i.includes(s)), `company menu hides ${s}: ${items}`)
  assert(items.some((i) => i.includes('Set up your company')), `menu offers setup: ${items}`)
  assert(items.some((i) => i.includes('Also learn for yourself')), `menu offers personal learning: ${items}`)
  await shot(o, 'm25-01-focused-setup')
  step('1. organisation sign-up: a company account on the focused setup page, no shop anywhere')

  // ================================================================ 2. the shop is closed
  await o.goto(BASE + '/wallet')
  await o.waitForURL((u) => !u.pathname.startsWith('/wallet'))
  const cart = await o.evaluate(async () => {
    const r = await fetch('/api/v1/commerce/cart', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? '' },
      body: JSON.stringify({ course_id: '00000000-0000-0000-0000-000000000000' }),
    })
    return [r.status, (await r.json()).error?.code]
  })
  assert.deepStrictEqual(cart, [403, 'company_account'])
  await o.goto(BASE + '/plans')
  await o.waitForURL((u) => !u.pathname.startsWith('/plans'))
  // a course page offers no buying: "Also learn for yourself" in place of cart, wishlist and unlock
  const slug = await o.evaluate(async () => (await (await fetch('/api/v1/catalog/courses?limit=1', { credentials: 'include' })).json()).items[0].slug)
  await o.goto(`${BASE}/courses/${slug}`, { waitUntil: 'networkidle' })
  await o.getByRole('button', { name: 'Also learn for yourself' }).waitFor()
  for (const name of ['Add to cart', 'Buy now', 'Save to wishlist']) assert.strictEqual(await o.getByRole('button', { name }).count(), 0, `no ${name} on a course page`)
  await shot(o, 'm25-01b-course-page-company')
  step('2. /wallet and /plans go to the workspace; course pages offer no buying; the API refuses the cart')

  // ================================================================ 3 and 4. invites
  const org = JSON.parse(py('e2e_org.py', NEW_USER_PASSWORD))
  const admin = await newPage()
  await login(admin, org.admin)
  const invite = (email, role) => admin.evaluate(async ({ email, role, orgId }) => {
    const r = await fetch('/api/v1/org/invites', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Org-Id': orgId, 'X-CSRFToken': document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? '' },
      body: JSON.stringify({ email, role }),
    })
    return r.status
  }, { email, role, orgId: org.org_id })
  const lea = at('lea')
  const max = at('max')
  assert.strictEqual(await invite(lea, 'learner'), 200)
  assert.strictEqual(await invite(max, 'manager'), 200)

  const joinByInvite = async (email) => {
    const p = await newPage()
    const token = readInviteToken(email)
    await p.goto(`${BASE}/invite/${token}`, { waitUntil: 'networkidle' })
    await p.getByRole('link', { name: 'Create an account' }).click()
    await p.waitForURL(/\/signup/)
    await signUp(p, email, new URL(p.url()).pathname + new URL(p.url()).search)
    await p.getByRole('link', { name: 'Continue to your invitation' }).click()
    await p.waitForURL((u) => !u.pathname.startsWith('/invite'))
    return p
  }
  const lp = await joinByInvite(lea)
  assert.strictEqual((await me(lp)).account_kind, 'personal', 'a learner invite keeps a personal account')
  items = await menuItems(lp)
  assert(items.some((i) => i.includes('Token wallet')), `company learner keeps the marketplace: ${items}`)
  step('3. a learner invite on a new account keeps the full marketplace')

  const mp = await joinByInvite(max)
  assert.strictEqual((await me(mp)).account_kind, 'company', 'a manager invite on a new account is a company account')
  items = await menuItems(mp)
  assert(!items.some((i) => i.includes('Token wallet')), `company manager has no shop: ${items}`)
  step('4. a manager invite on a new account makes a company account')

  // ================================================================ 5. also learn for yourself
  await o.getByRole('button', { name: 'Account menu' }).click()
  await o.getByRole('menuitem', { name: 'Also learn for yourself' }).click()
  await o.getByRole('button', { name: 'Turn it on' }).click()
  await o.locator('[data-sonner-toast]').filter({ hasText: 'buy courses for yourself' }).first().waitFor()
  assert.strictEqual((await me(o)).account_kind, 'personal')
  items = await menuItems(o)
  assert(items.some((i) => i.includes('Token wallet')), `the shop is on now: ${items}`)
  step('5. "Also learn for yourself" turns the shop on')

  // screenshots: dark focused setup, and a phone with no sideways scroll
  const d = await newPage({ viewport: { width: 1440, height: 900 } }, 'dark')
  const darkBoss = at('dana')
  await signUp(d, darkBoss, '/signup?as=org')
  await d.getByRole('link', { name: 'Set up your company' }).click()
  await d.waitForURL(/\/business\/start/)
  await d.getByLabel('Company name').waitFor()
  await shot(d, 'm25-02-focused-setup-dark')
  const phone = await newPage({ ...devices['iPhone 13'] })
  await login(phone, darkBoss)
  await phone.waitForURL(/\/business\/start/)
  await phone.getByLabel('Company name').waitFor()
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert(overflow <= 1, `no sideways scroll on a phone (${overflow}px)`)
  await shot(phone, 'm25-03-phone-setup')
  await shot(mp, 'm25-04-company-manager')
  step('6. light, dark and phone screenshots; no sideways scroll')

  assert.deepStrictEqual(problems, [], problems.join('\n'))
  console.log('M25 E2E passed, no console errors or 5xx')
  await b.close()
})().catch(async (e) => {
  console.error('FAILED:', e.message)
  try {
    await global.__m25debug?.screenshot({ path: `${OUT}/m25-FAILED.png`, fullPage: true })
  } catch {}
  process.exit(1)
})
