// Browser regression checks for auth transport errors. Every API request is intercepted;
// this script uses no database, real accounts or credentials.
// Run with Vite running: node tools/harness/auth_errors.js
const assert = require('node:assert/strict')
const { chromium } = require('playwright')

const BASE = process.env.E2E_BASE || 'http://localhost:5173'

async function main() {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/api/v1/**', (route) => {
      if (new URL(route.request().url()).pathname === '/api/v1/identity/me') {
        return route.fulfill({ status: 401, json: { error: { code: 'unauthorized', message: 'Sign in.' } } })
      }
      return route.fulfill({ json: {} })
    })
    let failure = 'gateway'
    let loginRequests = 0
    await page.route('**/_allauth/**', (route) => {
      const pathname = new URL(route.request().url()).pathname
      if (pathname.endsWith('/config')) return route.fulfill({ json: { status: 200, data: {} } })
      assert.ok(pathname.endsWith('/auth/login'), `Unexpected auth request: ${pathname}`)
      loginRequests++
      if (failure === 'network') return route.abort('connectionrefused')
      if (failure === 'gateway') return route.fulfill({ status: 502, contentType: 'text/plain', body: '' })
      if (failure === 'server') return route.fulfill({ status: 503, contentType: 'text/html', body: '<h1>Unavailable</h1>' })
      return route.fulfill({ status: 400, json: { status: 400, errors: [{ code: 'invalid_login', message: 'The email address and/or password you specified are not correct.' }] } })
    })
    await page.goto(`${BASE}/login?as=org`)
    await page.getByLabel('Email', { exact: true }).fill('transport-test@example.com')
    await page.getByLabel('Password', { exact: true }).fill('test-only-password')
    const submit = page.getByRole('button', { name: 'Log in', exact: true })
    for (const [kind, message] of [
      ['gateway', 'Sign-in is temporarily unavailable. Please try again shortly.'],
      ['server', 'Sign-in is temporarily unavailable. Please try again shortly.'],
      ['network', 'Unable to connect. Check your connection and try again.'],
      ['password', 'The email address and/or password you specified are not correct.'],
    ]) {
      failure = kind
      const response = kind === 'network'
        ? page.waitForEvent('requestfailed', (request) => request.url().endsWith('/auth/login'))
        : page.waitForResponse((response) => response.url().endsWith('/auth/login'))
      await submit.click()
      await response
      await page.getByRole('alert').filter({ hasText: message }).waitFor()
      assert.equal(await submit.isEnabled(), true, `${kind}: retry should be available`)
      assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), 'transport-test@example.com')
      assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), 'test-only-password')
      console.log(`ok  ${kind}: error shown and retry available`)
    }
    assert.equal(loginRequests, 4, 'Login mutations should not retry automatically')
    assert.deepEqual(errors, [], 'No uncaught browser errors')
  } finally {
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
