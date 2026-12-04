// M33 end to end: Curriculum > Library (docs/milestones/M33-curriculum-library.md).
//
//   node tools/harness/e2e_m33.js shots/m33
//
// Needs tools/harness/serve.py running on the e2e database (never dev). Uses e2e_staff.py for
// throw-away accounts: a Curriculum designer and a Cohort manager.
//
//  1. The designer opens the Library: four cards.
//  2. Question bank: writes a multiple-choice question with tags, finds it by its tag.
//  3. A new programme (the builder): one module with a week (a reading and a quiz), a second module.
//     In the quiz, "Add from bank" copies the bank question; "Save to the question bank" saves one back.
//  4. The week is saved as a week template, then inserted into the second module from its menu.
//  5. Week templates lists it (used once); the detail shows its components; it is archived and restored.
//  6. KSB standards and Free courses open.
//  7. A Cohort manager sees only KSB standards in the Library (no bank, no templates).
//  8. Light, dark and phone screenshots; no sideways scroll.
const { chromium, devices } = require('playwright')
const assert = require('assert')
const fs = require('fs')
const OUT = process.argv[2] || 'shots'
fs.mkdirSync(OUT, { recursive: true })
const { BASE, py: run, lastLine, NEW_USER_PASSWORD } = require('./lib')

const people = JSON.parse(lastLine(run('e2e_staff.py', NEW_USER_PASSWORD, 'Curriculum designer', 'Cohort manager')))
const STAMP = Date.now().toString(36)
const TAG = `e2e ${STAMP}`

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
  // the builder's own endpoints, from inside the page (session cookie + CSRF), to lay out the programme quickly
  const apiCall = (p, method, path, body) =>
    p.evaluate(
      async ([m, url, data]) => {
        const r = await fetch(url, {
          method: m,
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': document.cookie.match(/csrftoken=([^;]+)/)?.[1] ?? '' },
          body: data ? JSON.stringify(data) : undefined,
        })
        return [r.status, await r.json()]
      },
      [method, '/api/v1' + path, body],
    )
  const ok = async (p, method, path, body) => {
    const [status, json] = await apiCall(p, method, path, body)
    assert.strictEqual(status, 200, `${method} ${path}: ${JSON.stringify(json)}`)
    return json
  }

  // 1. the Library
  const d = await newPage()
  await login(d, people['Curriculum designer'])
  await d.goto(BASE + '/curriculum/library', { waitUntil: 'networkidle' })
  const cards = d.getByRole('list', { name: 'Library pages' })
  for (const name of ['KSB standards', 'Week templates', 'Question bank', 'Free courses']) await cards.getByText(name, { exact: true }).waitFor()
  await shot(d, '01-library-light')
  step('the Library shows KSB standards, Week templates, Question bank and Free courses')

  // 2. question bank: a new question
  await d.goto(BASE + '/curriculum/library/questions', { waitUntil: 'networkidle' })
  await d.getByRole('button', { name: 'New question' }).click()
  await d.getByRole('menuitem', { name: /Multiple choice/ }).click()
  const dlg = d.getByRole('dialog')
  await dlg.getByLabel('Question').fill(`E2E ${STAMP}: what does OTJ stand for?`)
  await dlg.getByLabel('Option A', { exact: true }).fill('Off the job')
  await dlg.getByLabel('Option B', { exact: true }).fill('On the job')
  await dlg.getByLabel('Option C', { exact: true }).fill('Out of town')
  await dlg.getByLabel('Option A is correct').check()
  await dlg.getByLabel('Tags').fill(`${TAG}, otj`)
  const [created] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/library/questions') && r.request().method() === 'POST'), dlg.getByRole('button', { name: 'Add question' }).click()])
  assert.strictEqual(created.status(), 200, 'saving the bank question failed')
  await dlg.waitFor({ state: 'detached' })
  await d.getByLabel('Filter by tag').selectOption(TAG)
  await d.getByText(`E2E ${STAMP}: what does OTJ stand for?`).waitFor()
  await shot(d, '02-question-bank')
  step('a tagged question is written in the bank and found by its tag')

  // 3. a programme in the builder
  await d.goto(BASE + '/curriculum/catalogue', { waitUntil: 'networkidle' })
  await d.getByRole('button', { name: 'New programme' }).click()
  await d.getByRole('dialog').getByLabel('Programme name').fill(`E2E library ${STAMP}`)
  await d.getByRole('dialog').getByRole('button', { name: /Create/ }).click()
  await d.waitForURL(/\/curriculum\/build\/[0-9a-f-]+\/curriculum/)
  const pid = d.url().match(/build\/([0-9a-f-]+)/)[1]
  const v = (await ok(d, 'GET', `/studio/courses/${pid}`)).working_version.id
  const m1 = (await ok(d, 'POST', `/studio/versions/${v}/modules`, { title: 'Foundations' })).id
  await ok(d, 'POST', `/studio/versions/${v}/modules`, { title: 'Practice' })
  const week = await ok(d, 'POST', `/studio/versions/${v}/sections`, { title: 'Induction', module_id: m1 })
  await ok(d, 'POST', `/studio/sections/${week.id}/lectures`, { kind: 'article', title: 'Welcome', body: '<p>Hello</p>' })
  await ok(d, 'POST', `/studio/sections/${week.id}/lectures`, { kind: 'quiz', title: 'Check in' })
  await d.reload({ waitUntil: 'networkidle' })
  await d.getByText('Check in').first().click()
  await d.getByRole('button', { name: 'Add from bank' }).click()
  const picker = d.getByRole('dialog', { name: 'Add from the question bank' })
  await picker.getByLabel('Filter by tag').selectOption(TAG)
  await picker.getByText(`E2E ${STAMP}: what does OTJ stand for?`).click()
  const [added] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/add-to-quiz')), picker.getByRole('button', { name: /Add 1 question/ }).click()])
  assert.strictEqual(added.status(), 200, 'adding from the bank failed')
  await picker.waitFor({ state: 'detached' })
  await d.getByText(`1. E2E ${STAMP}: what does OTJ stand for?`).waitFor()
  const [saved] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/questions/from-quiz')), d.getByRole('button', { name: 'Save question 1 to the question bank' }).click()])
  assert.strictEqual(saved.status(), 200, 'saving to the bank failed')
  await shot(d, '03-builder-quiz-from-bank')
  step('in the builder, a quiz gets a copy of the bank question, and a quiz question saves back to the bank')

  // 4. save the week, insert it into the second module
  await d.getByRole('button', { name: 'More actions for week Induction' }).click()
  await d.getByRole('menuitem', { name: 'Save as week template' }).click()
  const save = d.getByRole('dialog', { name: 'Save as a week template' })
  await save.getByLabel('Template name').fill(`Induction ${STAMP}`)
  const [tpl] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/library/week-templates') && r.request().method() === 'POST'), save.getByRole('button', { name: 'Save template' }).click()])
  assert.strictEqual(tpl.status(), 200, 'saving the week template failed')
  await d.getByRole('button', { name: 'More actions for module Practice' }).click()
  await d.getByRole('menuitem', { name: 'Insert a week template' }).click()
  const ins = d.getByRole('dialog', { name: 'Insert a week template' })
  await ins.getByLabel('Search week templates').fill(STAMP)
  await ins.getByText(`Induction ${STAMP}`).click()
  const [inserted] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/insert')), ins.getByRole('button', { name: 'Insert week' }).click()])
  assert.strictEqual(inserted.status(), 200, 'inserting the week failed')
  assert.strictEqual((await inserted.json()).components, 2)
  await ins.waitFor({ state: 'detached' })
  await d.getByRole('list', { name: 'Weeks in Practice' }).getByText(`Induction ${STAMP}`).waitFor()
  await shot(d, '04-builder-week-inserted')
  step('a week saved as a template is inserted into another module with its components')

  // 5. week templates
  await d.goto(BASE + `/curriculum/library/weeks?q=${STAMP}`, { waitUntil: 'networkidle' })
  await d.getByText('Used 1 time').waitFor()
  await d.getByRole('button', { name: new RegExp(`Induction ${STAMP}`) }).click()
  const detail = d.getByRole('dialog')
  await detail.getByRole('region', { name: 'Components' }).getByText('Check in').waitFor()
  await shot(d, '05-week-template')
  await detail.getByRole('button', { name: 'Archive' }).click()
  await detail.waitFor({ state: 'detached' })
  await d.getByRole('tab', { name: 'Archived' }).click()
  await d.getByRole('button', { name: new RegExp(`Induction ${STAMP}`) }).click()
  const [restored] = await Promise.all([d.waitForResponse((r) => r.url().endsWith('/archive') && r.request().method() === 'POST'), d.getByRole('dialog').getByRole('button', { name: 'Restore' }).click()])
  assert.strictEqual(restored.status(), 200, 'restoring the template failed')
  await d.getByRole('dialog').waitFor({ state: 'detached' })
  step('the template lists its use and components, and is archived and restored')

  // 6. KSB standards and free courses
  await d.goto(BASE + '/curriculum/library/ksbs', { waitUntil: 'networkidle' })
  await d.getByRole('heading', { name: 'KSB standards', level: 1 }).waitFor()
  await d.getByText('Add an apprenticeship standard').waitFor()
  await shot(d, '06-ksbs')
  await d.goto(BASE + '/curriculum/library/free-courses', { waitUntil: 'networkidle' })
  await d.getByRole('heading', { name: 'Free courses', level: 1 }).waitFor()
  await shot(d, '07-free-courses')
  step('KSB standards and Free courses open')

  // 7. a cohort manager: KSB standards only
  const cm = await newPage()
  await login(cm, people['Cohort manager'])
  await cm.goto(BASE + '/curriculum/library', { waitUntil: 'networkidle' })
  const cmCards = cm.getByRole('list', { name: 'Library pages' })
  await cmCards.getByText('KSB standards', { exact: true }).waitFor()
  for (const name of ['Week templates', 'Question bank', 'Free courses']) assert.strictEqual(await cmCards.getByText(name, { exact: true }).count(), 0, `a cohort manager sees ${name}`)
  await cm.goto(BASE + '/curriculum/library/ksbs', { waitUntil: 'networkidle' })
  assert.strictEqual(await cm.getByText('Add an apprenticeship standard').count(), 0, 'a cohort manager can add standards')
  step('a Cohort manager sees KSB standards only, read-only')

  // 8. dark and phone
  for (const [theme, opts, tag] of [
    ['dark', { viewport: { width: 1440, height: 900 } }, 'dark'],
    ['light', devices['iPhone 13'], 'phone'],
  ]) {
    const p = await newPage(opts, theme)
    await login(p, people['Curriculum designer'])
    for (const [route, name] of [
      ['/curriculum/library', 'library'],
      ['/curriculum/library/questions', 'questions'],
      ['/curriculum/library/weeks', 'weeks'],
      ['/curriculum/library/ksbs', 'ksbs'],
      ['/curriculum/library/free-courses', 'free'],
    ]) {
      await p.goto(BASE + route, { waitUntil: 'networkidle' })
      await p.getByRole('heading', { level: 1 }).first().waitFor()
      await shot(p, `08-${name}-${tag}`)
      if (tag === 'phone') await noSideScroll(p, route)
    }
  }
  step('dark and phone screenshots; no sideways scroll on a phone')

  await b.close()
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('M33 E2E passed')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
