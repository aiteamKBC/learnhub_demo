// M35 end to end: the Finance and Support areas, the public help centre and Admin › Integrations
// (docs/milestones/M35-finance-support.md).
//
//   node tools/harness/e2e_m35.js shots/m35
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away accounts: a Super admin, a Finance user, a Support user and a learner.
//
//  1. Finance: the overview's figures; Company billing's three tabs; Monthly plans.
//  2. Support: the home's cards; Tickets; Messages without Admin's tabs; an old Communications link.
//  3. Knowledge base: write an article, publish it; the public /help finds it and opens it; a
//     learner starting a support request sees it suggested.
//  4. Admin console: the home's health grid and integrations; the Integrations page.
//  5. Finance can't open Support or Admin; Support can't open Finance.
//  6. Light, dark and phone screenshots; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Finance', 'Support')))
const STAMP = Date.now().toString(36)
const TITLE = `Reset your password ${STAMP}`

;(async () => {
  const b = await chromium.launch()
  const problems = []
  const track = (p) => {
    p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
    const expected = (m) => /status of (401|404)/.test(m.text()) && /\/auth\/session$|\/identity\/me$|\/help\/articles\/[^/]+$/.test(m.location()?.url ?? '')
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
  const heading = (p, name) => p.getByRole('heading', { name, level: 1 }).waitFor()

  // 1. Finance
  const fin = await newPage()
  await login(fin, people['Finance'])
  await fin.goto(BASE + '/finance', { waitUntil: 'networkidle' })
  await heading(fin, 'Finance overview')
  for (const label of ['Revenue', 'Refunds', 'Payouts waiting', 'Companies still owe']) await fin.getByText(label, { exact: true }).first().waitFor()
  await fin.getByText('Revenue by stream').waitFor()
  await shot(fin, '01-finance-overview')
  await fin.goto(BASE + '/finance/company-billing', { waitUntil: 'networkidle' })
  await heading(fin, 'Company billing')
  for (const tab of ['Instalments', 'Refunds', 'Orders']) {
    await fin.getByRole('tab', { name: tab }).click()
    await fin.waitForLoadState('networkidle')
    assert.ok(new URL(fin.url()).searchParams.get('tab') === tab.toLowerCase() || tab === 'Orders', `tab ${tab} not in the address`)
  }
  await shot(fin, '02-company-billing')
  await fin.goto(BASE + '/finance/monthly-plans', { waitUntil: 'networkidle' })
  await heading(fin, 'Monthly plans')
  await shot(fin, '03-monthly-plans')
  step('Finance: overview, company billing (three tabs) and monthly plans')

  // 2. Support
  const sup = await newPage()
  await login(sup, people['Support'])
  await sup.goto(BASE + '/support-desk', { waitUntil: 'networkidle' })
  const cards = sup.getByRole('list', { name: 'Support pages' })
  for (const name of ['Tickets', 'Reviews and reports', 'Messages and announcements', 'Knowledge base']) await cards.getByText(name, { exact: true }).waitFor()
  await shot(sup, '04-support-home')
  await sup.goto(BASE + '/support-desk/tickets', { waitUntil: 'networkidle' })
  await heading(sup, 'Tickets')
  await sup.goto(BASE + '/support-desk/messages', { waitUntil: 'networkidle' })
  await heading(sup, 'Messages and announcements')
  assert.strictEqual(await sup.getByRole('tab', { name: 'Announcements' }).count(), 0, 'Support sees Admin’s announcements tab')
  await sup.goto(BASE + '/support-desk/communications?tab=notifications', { waitUntil: 'networkidle' })
  await sup.waitForURL(/\/support-desk\/messages\?tab=notifications/)
  step('Support: home cards, tickets, messages without Admin’s tabs; an old Communications link redirects')

  // 3. Knowledge base and the public help centre
  await sup.goto(BASE + '/support-desk/help', { waitUntil: 'networkidle' })
  await sup.getByRole('button', { name: 'New article' }).click()
  const dlg = sup.getByRole('dialog')
  await dlg.getByLabel('Title').fill(TITLE)
  await dlg.getByLabel('Category').selectOption('account')
  await dlg.getByLabel('Summary (optional)').fill('When you have forgotten it.')
  await dlg.getByRole('textbox', { name: 'The article' }).fill('Choose Forgot password on the sign-in page, then follow the email.')
  await waitOk(sup, (u) => u.endsWith('/help/articles'), () => dlg.getByRole('button', { name: 'Save' }).click())
  await dlg.waitFor({ state: 'detached' })
  const row = sup.getByRole('list', { name: 'Articles' }).getByRole('listitem').filter({ hasText: TITLE })
  await row.getByText('Draft').waitFor()
  await waitOk(sup, (u) => u.endsWith('/status'), () => row.getByRole('button', { name: 'Publish' }).click())
  await row.getByText('Published').waitFor()
  await shot(sup, '05-knowledge-base')

  const pub = await newPage()
  await pub.goto(BASE + '/help', { waitUntil: 'networkidle' })
  await heading(pub, 'How can we help?')
  await pub.getByLabel('Search help articles').fill(STAMP)
  await pub.getByRole('link', { name: new RegExp(TITLE) }).click()
  await pub.waitForURL(/\/help\/reset-your-password/)
  await heading(pub, TITLE)
  await pub.getByText('Choose Forgot password').waitFor()
  await shot(pub, '06-help-article')
  await pub.goto(BASE + '/help/no-such-article', { waitUntil: 'networkidle' })
  await pub.getByText("This article isn't available").waitFor()

  const learner = await newPage()
  await login(learner, people.learner)
  await learner.goto(BASE + '/support', { waitUntil: 'networkidle' })
  await learner.getByRole('button', { name: /New request|Contact support/ }).first().click()
  await learner.getByRole('dialog').getByLabel('Subject').fill(`password ${STAMP}`)
  await learner.getByRole('dialog').getByRole('link', { name: new RegExp(TITLE) }).waitFor()
  await shot(learner, '07-ticket-suggestion')
  step('Knowledge base: an article is written and published; /help finds and opens it; a learner sees it suggested')

  // 4. Admin console
  const adm = await newPage()
  await login(adm, people.staff)
  await adm.goto(BASE + '/console', { waitUntil: 'networkidle' })
  await heading(adm, 'Admin console')
  await adm.getByRole('list', { name: 'Services' }).getByRole('listitem').first().waitFor()
  await adm.getByRole('heading', { name: 'Integrations' }).first().waitFor()
  await shot(adm, '08-admin-home')
  await adm.goto(BASE + '/console/integrations', { waitUntil: 'networkidle' })
  await heading(adm, 'Integrations')
  const tiles = adm.getByRole('list', { name: 'Integrations' })
  for (const name of ['Microsoft Teams', 'Email', 'Payments (Stripe)', 'Breathe HR']) await tiles.getByText(name, { exact: true }).waitFor()
  await shot(adm, '09-integrations')
  step('Admin console: health grid, integrations summary and the Integrations page')

  // 5. areas
  await fin.goto(BASE + '/support-desk/tickets', { waitUntil: 'networkidle' })
  await fin.getByText("This area isn't part of your job").waitFor()
  await fin.goto(BASE + '/console/integrations', { waitUntil: 'networkidle' })
  await fin.getByText("This area isn't part of your job").waitFor()
  await sup.goto(BASE + '/finance/company-billing', { waitUntil: 'networkidle' })
  await sup.getByText("This area isn't part of your job").waitFor()
  step('Finance and Support each stay in their own area')

  // 6. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people.staff)
    for (const [route, name] of [
      ['/finance', 'finance'],
      ['/finance/company-billing', 'company-billing'],
      ['/finance/monthly-plans', 'monthly-plans'],
      ['/support-desk', 'support'],
      ['/support-desk/help', 'knowledge-base'],
      ['/support-desk/messages', 'messages'],
      ['/console', 'admin'],
      ['/console/integrations', 'integrations'],
      ['/help', 'help'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `10-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M35 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
