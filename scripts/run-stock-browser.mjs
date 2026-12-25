// Install the built companion with the published DSH CLI, in an empty profile.
// No sibling checkout, user sessions, model credentials or real tasks.
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { admits } from './dsh-range.mjs'

const exec = promisify(execFile)
const plugin = resolve(import.meta.dirname, '..')
// DSH_TEST_ROOT points at a separate npm install of another stock DSH (and its mock
// server); without it the plugin's own dev dependency is the host.
const hostRoot = process.env.DSH_TEST_ROOT ? resolve(process.env.DSH_TEST_ROOT) : plugin
const host = join(hostRoot, 'node_modules/@deepseek-ai/dsh')
const hostRequire = createRequire(join(hostRoot, 'package.json'))
const { startMockLlmServer } = await import(pathToFileURL(hostRequire.resolve('@deepseek-ai/dsh-llm-mock-server')).href)
const cli = join(host, 'lib/bin.js')
const manifest = JSON.parse(await readFile(join(plugin, 'package.json')))
const version = JSON.parse(await readFile(join(host, 'package.json'))).version
assert.ok(admits(manifest.engines.dsh, version), `DSH ${version} is outside engines.dsh ${manifest.engines.dsh}`)
const root = await mkdtemp(join(tmpdir(), 'dsh-stock-'))
const cwd = join(root, 'project')
const key = 'local-test-only'
const reply = 'Synthetic stock answer 834'
let mock, server, browser
let stage = 'setup'

try {
  await mkdir(cwd)
  mock = await startMockLlmServer({
    sequence: ['reasoning_success'], repeatLast: true, apiKey: key,
    reasoningText: 'Synthetic reasoning', successText: reply,
  })
  assert.equal(new URL(mock.baseURL).hostname, '127.0.0.1')
  const env = {
    HOME: root, TMPDIR: root, PATH: process.env.PATH, LANG: 'en_US.UTF-8', CI: '1',
    DSH_HOME: join(root, '.dsh'), DSH_TELEMETRY_DISABLED: '1',
    DEEPSEEK_BASE_URL: mock.baseURL, DEEPSEEK_API_KEY: key,
  }
  const run = (...args) => exec(process.execPath, [cli, ...args], { cwd, env, timeout: 60_000 })
  stage = 'pack and install'
  const packed = await exec('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', root], {
    cwd: plugin, env, timeout: 30_000,
  })
  const [{ filename }] = JSON.parse(packed.stdout)
  await run('plugin', '--profile', 'web', 'add', join(root, filename), '--ignore-scripts')
  stage = 'installed package and profile'
  const profile = join(root, '.dsh/profiles/web')
  const readProfile = async () => JSON.parse(await readFile(join(profile, 'package.json')))
  const installed = JSON.parse(await readFile(join(profile, 'node_modules', manifest.name, 'package.json')))
  assert.equal(installed.name, manifest.name)
  assert.equal(installed.version, manifest.version)
  assert.equal(installed.engines.dsh, manifest.engines.dsh)
  assert.deepEqual(installed.peerDependencies, manifest.peerDependencies)
  const peers = Object.entries(installed.peerDependencies).filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
  assert.ok(peers.length)
  for (const [, spec] of peers) assert.equal(spec, manifest.engines.dsh)
  const added = await readProfile()
  assert.ok(added.dependencies?.[manifest.name])
  assert.ok(added.dsh?.profile?.bundles?.includes(manifest.name))
  stage = 'synthetic task'
  const seed = await run('headless', 'Synthetic stock question 834')
  assert.ok(seed.stdout.includes(reply))
  const overlay = join(root, 'offline.yml')
  await writeFile(overlay, [
    '- id: session-log-deepseek', '  config: {enabled: false}',
    '- id: ui-plugin-manager', '  config: {registryProbeEnabled: false}',
    '- id: session-telemetry-otel', '  disabled: true', '',
  ].join('\n'))
  stage = 'loopback web server'
  server = spawn(process.execPath, [
    cli, '--profile', 'web', '--patch', overlay, '--no-open', '--port', '0', '--host', '127.0.0.1',
  ], { cwd, env })
  let output = ''
  // DSH prints a private login URL on startup. Never forward logs to CI.
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', chunk => { output = (output + chunk).slice(-16_384) })
  }
  let url
  for (let i = 0; i < 300 && server.exitCode === null; i++) {
    url = output.match(/dsh web: (http:\/\/127\.0\.0\.1:\d+\/\S*)/)?.[1]
    if (url) break
    await sleep(200)
  }
  assert.ok(url)
  stage = 'browser startup'
  browser = await chromium.launch()
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1440, height: 1000 } })
  page.setDefaultTimeout(12_000)
  await page.route('**/*', route => new URL(route.request().url()).origin === new URL(url).origin
    ? route.continue() : route.abort())
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  const by = (role, name) => page.getByRole(role, { name, exact: true })
  const button = name => by('button', name)
  const press = key => page.keyboard.press(key)
  const focused = locator => locator.evaluate(el => el === document.activeElement)
  async function tabTo(locator) {
    await locator.waitFor()
    for (let i = 0; i < 80; i++) {
      if (await focused(locator)) return
      await press('Tab')
    }
    assert.fail('Unreachable by Tab')
  }

  stage = 'first run'
  for (const name of ['Continue', 'Configure later']) {
    const prompt = button(name)
    await prompt.waitFor({ timeout: 4000 }).catch(() => {})
    if (await prompt.isVisible()) await prompt.press('Enter')
  }
  stage = 'diagnostic practice'
  await button('Account menu').press('Enter')
  await by('menuitem', 'Settings').press('Enter')
  await button('Accessibility').press('Enter')
  await by('heading', 'Accessibility and screen readers').waitFor()
  await button('Run synthetic diagnostic practice').press('Enter')
  await page.getByText('1 of 17 checks need attention.', { exact: true }).waitFor()
  await press('Escape')
  await button('Run synthetic diagnostic practice').waitFor({ state: 'hidden' })

  stage = 'keyboard access to picker'
  const launcher = button('Choose a session')
  const dialog = by('dialog', 'Choose a session')
  const list = by('listbox', 'Unarchived main sessions')
  await tabTo(launcher)
  await press('Enter')
  await dialog.waitFor()
  await list.waitFor()
  assert.ok(await focused(list))
  await press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(await focused(launcher))
  stage = 'keyboard session selection'
  await press('Enter')
  await list.waitFor()
  await list.getByRole('option', { name: /Synthetic stock/ }).first().waitFor()
  await press('Home')
  await press('Tab')
  assert.ok(await focused(button('Open session')))
  await press('Enter')
  await dialog.waitFor({ state: 'hidden' })
  stage = 'keyboard access to reading view'
  const tab = by('tab', 'Accessible view')
  await tabTo(tab)
  await press('Enter')
  const records = by('list', 'Conversation records in source order')
  const load = button('Load reading view')
  await tabTo(load)
  assert.equal(await records.count(), 0)
  stage = 'opt-in reading'
  await press('Enter')
  await records.getByText(reply, { exact: true }).first().waitFor()
  assert.ok(await focused(by('heading', 'Accessible reading view')))
  stage = 'jump to completed reply'
  await tabTo(button('Jump to latest completed assistant response'))
  await press('Enter')
  assert.ok(await focused(records.getByRole('heading', { name: /Assistant response$/ }).last()))
  stage = 'clear and restore focus'
  await tabTo(button('Clear reading view and return'))
  await press('Enter')
  await load.waitFor()
  assert.ok(await focused(load))
  assert.equal(await records.count(), 0)
  stage = 'shutdown and uninstall'
  await browser.close()
  const closed = once(server, 'close')
  server.kill('SIGTERM')
  await Promise.race([
    closed,
    sleep(6000, undefined, { ref: false }).then(() => { throw new Error('Shutdown timed out') }),
  ])
  await run('plugin', '--profile', 'web', 'remove', manifest.name)
  const removed = await readProfile()
  assert.ok(!removed.dsh?.profile?.bundles?.includes(manifest.name))
  assert.ok(!removed.dependencies?.[manifest.name])
  console.log(`PASS stock DSH ${version} + ${manifest.version} • packaged install, diagnostics, keyboard picker, reading, jump, clear, focus and uninstall`)
} catch {
  console.error(`FAIL stock DSH ${version} during ${stage}`)
  process.exitCode = 1
} finally {
  await browser?.close().catch(() => {})
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill('SIGTERM')
    await Promise.race([once(server, 'close'), sleep(3000, undefined, { ref: false })])
    if (server.exitCode === null && server.signalCode === null) server.kill('SIGKILL')
  }
  await mock?.close()
  await rm(root, { recursive: true, force: true, maxRetries: 4 })
}
